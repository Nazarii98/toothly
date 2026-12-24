/**
 * Turns one user action into the smallest possible Firestore update, so that people
 * editing a shared profile do not overwrite each other.
 *
 * Trade-off: a transaction would detect every conflict, but transactions fail offline.
 * Instead entries are added with arrayUnion and removed with arrayRemove. Both are
 * queued offline and applied by the server to whatever the array holds by then, so
 * entries added by someone else survive. What remains is editing the SAME entry at the
 * same time: then both versions end up in the array, reading keeps the later one, and
 * the next edit or deletion of that entry removes both.
 */
import type {
  AppData,
  CustomCategory,
  GlobalProcedure,
  ToothEvent,
  ToothId,
} from "../types";
import { countCustomUsage, type CustomKind } from "../types";
import {
  fromSnakeAppData,
  fromSnakeEvent,
  isLegacyTooth,
  newestFirst,
  toSnakeAppData,
  toSnakeCustom,
  toSnakeEvent,
  toSnakeProcedure,
  toSnakeTooth,
  type RawDoc,
} from "./serialization";

export interface FieldWrite {
  path: string[];
  op: "set" | "union" | "remove";
  /** The value for "set", the array elements otherwise */
  value: any;
}

/** Updates of one document, applied in order and atomically */
export type WritePlan = FieldWrite[][];

/** A user action. Must be idempotent: it is re-applied on top of incoming snapshots. */
export interface Change {
  /** Returns the same object when there is nothing to change */
  apply: (data: AppData) => AppData;
  /** `raw` is the stored document as last seen, `before` the data shown to the user */
  plan: (raw: RawDoc, before: AppData, after: AppData) => WritePlan;
}

/** Replaces the entry `id` of a stored array with `next`, or removes it when null */
function planEntry(
  path: string[],
  stored: any,
  id: string,
  before: RawDoc | undefined,
  next: RawDoc | null,
  extra: FieldWrite[] = [],
): WritePlan {
  // arrayRemove needs exact elements: the stored one(s), plus our own last version in
  // case its snapshot has not come back yet
  const old: RawDoc[] = (Array.isArray(stored) ? stored : []).filter(
    (e: any) => e && String(e.id) === id,
  );
  if (before) old.push(before);

  const plan: WritePlan = [];
  if (old.length) plan.push([{ path, op: "remove", value: old }]);
  if (next) plan.push([{ path, op: "union", value: [next] }]);
  plan[plan.length - 1]?.push(...extra);
  return plan;
}

// --------------- Tooth events ---------------

export function toothEventChange(
  toothId: ToothId,
  eventId: string,
  update: (current: ToothEvent | undefined) => ToothEvent | null | undefined,
): Change {
  const lastUpdated = new Date().toISOString();
  const find = (data: AppData) =>
    data.teeth[toothId]?.events.find((e) => e.id === eventId);
  return {
    apply: (data) => {
      const current = find(data);
      const next = update(current);
      if (next === undefined || (next === null && !current)) return data;
      const others = (data.teeth[toothId]?.events ?? []).filter(
        (e) => e.id !== eventId,
      );
      return {
        ...data,
        teeth: {
          ...data.teeth,
          [toothId]: {
            toothId,
            // The round trip drops undefined values, as the stored version will
            events: next
              ? newestFirst([...others, fromSnakeEvent(toSnakeEvent(next))])
              : others,
            lastUpdated,
          },
        },
      };
    },
    plan: (raw, before, after) => {
      const base = ["teeth", toothId];
      // A legacy record is converted as a whole on its first change
      if (isLegacyTooth(raw.teeth?.[toothId])) {
        return [
          [
            {
              path: base,
              op: "set",
              value: toSnakeTooth(after.teeth[toothId]),
            },
          ],
        ];
      }
      const old = find(before);
      const next = find(after);
      return planEntry(
        [...base, "events"],
        raw.teeth?.[toothId]?.events,
        eventId,
        old && toSnakeEvent(old),
        next ? toSnakeEvent(next) : null,
        [
          { path: [...base, "tooth_id"], op: "set", value: toothId },
          { path: [...base, "last_updated"], op: "set", value: lastUpdated },
        ],
      );
    },
  };
}

// --------------- Top-level lists ---------------

type ListKey = Exclude<keyof AppData, "teeth">;

const LIST_FIELDS: Record<ListKey, string> = {
  globalProcedures: "global_procedures",
  customStatuses: "custom_statuses",
  customToothCategories: "custom_tooth_categories",
  customGlobalCategories: "custom_global_categories",
};

function listChange<T extends { id: string }>(
  key: ListKey,
  id: string,
  toSnake: (item: T) => RawDoc,
  insert: (list: T[], item: T, index: number) => T[],
  update: (current: T | undefined, data: AppData) => T | null | undefined,
): Change {
  const field = LIST_FIELDS[key];
  const listOf = (data: AppData) => data[key] as unknown as T[];
  const find = (data: AppData) => listOf(data).find((i) => i.id === id);
  // Same normalization as when the stored version is read back
  const normalize = (item: T): T =>
    (fromSnakeAppData({ [field]: [toSnake(item)] })[key] as unknown as T[])[0];
  return {
    apply: (data) => {
      const current = find(data);
      const next = update(current, data);
      if (next === undefined || (next === null && !current)) return data;
      const list = listOf(data);
      const others = list.filter((i) => i.id !== id);
      const index = current ? list.indexOf(current) : list.length;
      return {
        ...data,
        [key]: next ? insert(others, normalize(next), index) : others,
      };
    },
    plan: (raw, before, after) => {
      // Stored under the old camelCase name: move the whole list
      if (!Array.isArray(raw[field]) && Array.isArray(raw[key])) {
        return [
          [{ path: [field], op: "set", value: toSnakeAppData(after)[field] }],
        ];
      }
      const old = find(before);
      const next = find(after);
      return planEntry(
        [field],
        raw[field],
        id,
        old && toSnake(old),
        next ? toSnake(next) : null,
      );
    },
  };
}

export function procedureChange(
  id: string,
  update: (
    current: GlobalProcedure | undefined,
  ) => GlobalProcedure | null | undefined,
): Change {
  return listChange<GlobalProcedure>(
    "globalProcedures",
    id,
    toSnakeProcedure,
    (list, item) => newestFirst([...list, item]),
    update,
  );
}

const CUSTOM_LISTS: Record<CustomKind, ListKey> = {
  status: "customStatuses",
  toothCategory: "customToothCategories",
  globalCategory: "customGlobalCategories",
};

function customChange(
  kind: CustomKind,
  id: string,
  update: (
    current: CustomCategory | undefined,
    data: AppData,
  ) => CustomCategory | null | undefined,
): Change {
  return listChange<CustomCategory>(
    CUSTOM_LISTS[kind],
    id,
    toSnakeCustom,
    (list, item, index) => [
      ...list.slice(0, index),
      item,
      ...list.slice(index),
    ],
    update,
  );
}

export function addCustomChange(
  kind: CustomKind,
  item: CustomCategory,
): Change {
  return customChange(kind, item.id, () => item);
}

/** Removes an unused item; one that is in use is archived so history keeps its label */
export function deleteCustomChange(kind: CustomKind, id: string): Change {
  return customChange(kind, id, (current, data) => {
    if (!current) return undefined;
    return countCustomUsage(data, kind, id) > 0
      ? { ...current, archived: true }
      : null;
  });
}
