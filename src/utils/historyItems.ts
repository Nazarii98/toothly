import type { AppData, GlobalProcedure, ToothEvent } from "../types";

interface HistoryItemBase {
  /** Unique across teeth and global procedures. */
  key: string;
  /** Local calendar day, "YYYY-MM-DD"; empty when the stored date is invalid. */
  dayKey: string;
  time: number;
}

export type HistoryItem =
  | (HistoryItemBase & { type: "tooth"; data: ToothEvent; toothId: string })
  | (HistoryItemBase & { type: "global"; data: GlobalProcedure });

const pad = (n: number) => String(n).padStart(2, "0");

/** month is 0-based */
export function toMonthKey(year: number, month: number): string {
  return `${year}-${pad(month + 1)}`;
}

/** Day key in the device time zone. */
export function toDayKey(d: Date): string {
  return Number.isNaN(d.getTime())
    ? ""
    : `${toMonthKey(d.getFullYear(), d.getMonth())}-${pad(d.getDate())}`;
}

export function parseDayKey(
  key: string | undefined,
): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(key ?? "");
  if (!m) return null;
  const month = Number(m[2]) - 1;
  if (month < 0 || month > 11) return null;
  return { year: Number(m[1]), month, day: m[3] ? Number(m[3]) : 1 };
}

/** All records, newest first. Plain status changes are not records. */
export function buildHistoryItems(data: AppData | null): HistoryItem[] {
  if (!data) return [];
  const items: HistoryItem[] = [];
  const base = (key: string, date: string): HistoryItemBase => {
    const d = new Date(date);
    return { key, dayKey: toDayKey(d), time: d.getTime() || 0 };
  };
  for (const [toothId, record] of Object.entries(data.teeth)) {
    for (const e of record.events) {
      if (!e.category && !e.title && !e.notes) continue;
      items.push({
        ...base(`${toothId}:${e.id}`, e.date),
        type: "tooth",
        data: e,
        toothId,
      });
    }
  }
  for (const p of data.globalProcedures) {
    items.push({ ...base(`global:${p.id}`, p.date), type: "global", data: p });
  }
  return items.sort((a, b) => b.time - a.time);
}

export function groupByDay(
  items: HistoryItem[],
): { dayKey: string; data: HistoryItem[] }[] {
  const map = new Map<string, HistoryItem[]>();
  for (const item of items) {
    const list = map.get(item.dayKey);
    if (list) list.push(item);
    else map.set(item.dayKey, [item]);
  }
  return Array.from(map, ([dayKey, data]) => ({ dayKey, data }));
}

/** Weeks start on Monday; always 6 rows so the calendar height is stable. */
export function getCalendarWeeks(
  year: number,
  month: number,
): (number | null)[][] {
  const lastDay = new Date(year, month + 1, 0).getDate();
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  return Array.from({ length: 6 }, (_, row) =>
    Array.from({ length: 7 }, (_, col) => {
      const day = row * 7 + col - offset + 1;
      return day >= 1 && day <= lastDay ? day : null;
    }),
  );
}

// Latin has no Intl locale data, so its dates are built from translated months.
const INTL_LOCALES: Record<string, string> = { uk: "uk-UA", en: "en-GB" };
const formatters = new Map<string, Intl.DateTimeFormat>();

function getFormatter(
  locale: string,
  name: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = `${locale}|${name}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, options);
    formatters.set(key, f);
  }
  return f;
}

export function formatDay(
  dayKey: string,
  language: string,
  months: string[],
  style: "long" | "short" = "long",
): string {
  const p = parseDayKey(dayKey);
  if (!p) return "—";
  const locale = INTL_LOCALES[language];
  if (!locale) {
    const text = `${p.day} ${months[p.month]}`;
    return style === "long" ? `${text} ${p.year}` : text;
  }
  return getFormatter(
    locale,
    style,
    style === "long"
      ? { day: "numeric", month: "long", year: "numeric" }
      : { day: "numeric", month: "short" },
  ).format(new Date(p.year, p.month, p.day, 12));
}

/** 24-hour local time, the same in every app language. */
export function formatTime(time: number): string {
  if (!time) return "";
  const d = new Date(time);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
