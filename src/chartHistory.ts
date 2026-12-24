import type { AppData, ToothId, ToothStatus } from "./types";

type StatusChange = { at: number; status: ToothStatus };

export type ToothStatuses = Record<ToothId, ToothStatus | undefined>;

export type ChartHistory = {
  /** End of every local calendar day with a status change, oldest first. */
  days: number[];
  /** Status changes per tooth, newest first. */
  changes: Record<ToothId, StatusChange[]>;
};

function endOfDay(ms: number): number {
  return new Date(ms).setHours(23, 59, 59, 999);
}

export function buildChartHistory(teeth: AppData["teeth"]): ChartHistory {
  const days = new Set<number>();
  const changes: ChartHistory["changes"] = {};
  for (const [toothId, record] of Object.entries(teeth)) {
    const list: StatusChange[] = [];
    for (const event of record.events) {
      if (!event.statusAfter) continue;
      const at = new Date(event.date).getTime();
      if (Number.isNaN(at)) continue;
      list.push({ at, status: event.statusAfter });
      days.add(endOfDay(at));
    }
    if (list.length > 0) {
      changes[toothId] = list.sort((a, b) => b.at - a.at);
    }
  }
  return { days: [...days].sort((a, b) => a - b), changes };
}

/** Statuses as they were at `atMs`, or the latest ones when it is null. */
export function getStatusesAt(
  history: ChartHistory,
  atMs: number | null,
): ToothStatuses {
  const result: ToothStatuses = {};
  for (const [toothId, list] of Object.entries(history.changes)) {
    const change =
      atMs === null ? list[0] : list.find((item) => item.at <= atMs);
    if (change) result[toothId] = change.status;
  }
  return result;
}

export type DayChange = { status: ToothStatus; teeth: ToothId[] };

/**
 * Statuses set on the day that ends at `day`, grouped by status, teeth in
 * number order. A tooth changed twice that day counts with its last status,
 * the one the chart shows.
 */
export function getDayChanges(history: ChartHistory, day: number): DayChange[] {
  const dayStart = new Date(day).setHours(0, 0, 0, 0);
  const groups = new Map<ToothStatus, ToothId[]>();
  for (const toothId of Object.keys(history.changes).sort()) {
    const change = history.changes[toothId].find((item) => item.at <= day);
    if (!change || change.at < dayStart) continue;
    const teeth = groups.get(change.status);
    if (teeth) teeth.push(toothId);
    else groups.set(change.status, [toothId]);
  }
  return Array.from(groups, ([status, teeth]) => ({ status, teeth }));
}

/** Keeps the first `max` teeth, so the summary fits on one line. */
export function limitDayChanges(
  changes: DayChange[],
  max: number,
): { shown: DayChange[]; hiddenCount: number } {
  const shown: DayChange[] = [];
  let left = max;
  let hiddenCount = 0;
  for (const { status, teeth } of changes) {
    const visible = teeth.slice(0, left);
    if (visible.length > 0) shown.push({ status, teeth: visible });
    left -= visible.length;
    hiddenCount += teeth.length - visible.length;
  }
  return { shown, hiddenCount };
}

/**
 * Index of the day to show for a selected one. A day disappears when its only
 * change is deleted; the closest earlier day, or else the first, replaces it.
 */
export function findDayIndex(days: number[], selected: number): number {
  for (let i = days.length - 1; i > 0; i--) {
    if (days[i] <= selected) return i;
  }
  return days.length > 0 ? 0 : -1;
}
