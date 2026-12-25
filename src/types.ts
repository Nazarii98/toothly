import type { ChildTeeth } from "./utils/dentition";

// FDI World Dental Federation: перша цифра — квадрант (1–4), друга — зуб у квадранті (1–8);
// молочні зуби мають квадранти 5–8 і номери 1–5
export type ToothId = string; // "11" | "12" | ... | "48", "51" | ... | "85"

export type ToothStatus = string;

/**
 * Єдина подія у хронологічному списку зуба.
 * Може бути: зміна статусу, запис процедури, або обидва разом.
 *
 * - Тільки statusAfter → швидка зміна статусу з головного екрану
 * - Тільки title      → запис без зміни статусу
 * - statusAfter + title → запис, який одночасно змінює статус
 */
export interface ToothEvent {
  id: string;
  date: string; // ISO

  // Поля зміни статусу (необов'язково)
  statusAfter?: ToothStatus;
  changedBy?: string; // UID користувача
  changedByEmail?: string;

  // Поля запису процедури (необов'язково)
  title?: string;
  notes?: string;
  imageUri?: string;
  category?: string; // id категорії запису (tooth category id)
}

export interface ToothRecord {
  toothId: ToothId;
  events: ToothEvent[];
  lastUpdated?: string;
}

export interface GlobalProcedure {
  id: string;
  date: string;
  title: string;
  notes?: string;
  type: string; // global procedure category id
}

export interface CustomStatus {
  id: string;
  label: string;
  color: string; // hex, e.g. "#E91E63"
  /** From the time when the user could delete it; kept as stored. */
  archived?: boolean;
}

/** The user's own type of a visit or a procedure; can no longer be added. */
export interface CustomCategory {
  id: string;
  label: string;
  color: string; // hex
  /** From the time when the user could delete it; kept as stored. */
  archived?: boolean;
}

export interface AppData {
  teeth: Record<ToothId, ToothRecord>;
  globalProcedures: GlobalProcedure[];
  customStatuses: CustomStatus[];
  customToothCategories: CustomCategory[];
  customGlobalCategories: CustomCategory[];
}

/**
 * No longer offered: a healthy tooth is simply one without a status. Older
 * records may still have it, and then it clears the status set before.
 */
export const HEALTHY_STATUS: ToothStatus = "healthy";

/** A child's milk tooth fell out. */
export const SHED_STATUS: ToothStatus = "shed";
/** A child's tooth came out; from then on it is there and healthy. */
export const ERUPTED_STATUS: ToothStatus = "erupted";

/** Whether a tooth looks healthy after a change to this status. */
export const clearsState = (status: ToothStatus | undefined): boolean =>
  status === HEALTHY_STATUS || status === ERUPTED_STATUS;

/**
 * Tooth status at a moment in time: the latest `statusAfter` at or before `atMs`,
 * or the latest one overall when `atMs` is omitted. Does not depend on event order,
 * except that on equal dates the event listed first wins (lists are newest first).
 */
export function getCurrentStatus(
  record: ToothRecord | undefined,
  atMs?: number,
): ToothStatus | undefined {
  let status: ToothStatus | undefined;
  let latest = -Infinity;
  for (const e of record?.events ?? []) {
    if (!e.statusAfter) continue;
    const ms = Date.parse(e.date);
    if (Number.isNaN(ms) || ms <= latest) continue;
    if (atMs !== undefined && ms > atMs) continue;
    latest = ms;
    status = e.statusAfter;
  }
  return clearsState(status) ? undefined : status;
}

/** Format for exported profile (backup/restore) */
export interface ExportedProfile {
  version: number;
  profileName: string;
  exportedAt: string; // ISO
  data: AppData;
  child?: ChildTeeth;
  /** YYYY-MM-DD; for a child also in `child`. */
  birthDate?: string;
}

export function hexToRgba(hex: string, alpha: number): string {
  const short = hex.replace("#", "");
  const h = short.length === 3 ? [...short].map((c) => c + c).join("") : short;
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Names and colours of one list of types: states, visits or procedures. */
export interface StatusMaps {
  /** Of every type a record may have, also one that is no longer offered. */
  labels: Record<string, string>;
  borderColors: Record<string, string>;
  /** What can be chosen for a new record, as [id, label]. */
  options: [string, string][];
}

const OTHER = "other";

/**
 * The lists are the same for everyone. Users could add types of their own
 * before (`custom`): older records keep their names and colours.
 */
function buildMaps(
  offered: readonly string[],
  retired: readonly string[],
  custom: CustomCategory[],
  label: (id: string) => string,
  colors: Record<string, string> = {},
): StatusMaps {
  const options = offered.map((id): [string, string] => [id, label(id)]);
  const labels = Object.fromEntries([
    ...options,
    ...retired.map((id) => [id, label(id)]),
  ]);
  const borderColors = { ...colors };
  // "Other" was a built-in state too, until it was retired.
  const builtIn = [...options, [OTHER, label(OTHER)]];
  for (const c of custom) {
    labels[c.id] = c.label;
    // One that has become built-in since looks like the built-in one.
    const same = builtIn.find(([, name]) => isSameLabel(name, c.label));
    borderColors[c.id] = (same && colors[same[0]]) ?? c.color;
  }
  return { labels, borderColors, options };
}

const isSameLabel = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The choices for a record that already has a type: that one stays among them
 * even when it is no longer offered.
 */
export function optionsWith(
  maps: StatusMaps,
  stored: string | undefined,
  unknownLabel: string,
): [string, string][] {
  if (!stored || maps.options.some(([id]) => id === stored)) {
    return maps.options;
  }
  const label = maps.labels[stored] ?? unknownLabel;
  const own: [string, string] = [stored, label];
  // Takes the place of a built-in one with the same name.
  return maps.options.some(([, name]) => isSameLabel(name, label))
    ? maps.options.map((o) => (isSameLabel(o[1], label) ? own : o))
    : [own, ...maps.options];
}

type Label = (id: string) => string;

/** States of a tooth (ToothEvent.statusAfter), from a problem to its solution. */
const STATUSES = [
  "pain",
  "cavity",
  "chipped",
  "treatment",
  "filled",
  "crown",
  "implant",
  "extracted",
];

const STATUS_COLORS: Record<string, string> = {
  // White, like a tooth without a state on the chart.
  healthy: "#fffdf8",
  pain: "#FF7A00",
  cavity: "#5D2E0C",
  chipped: "#D85A9E",
  treatment: "#E53935",
  filled: "#2196F3",
  crown: "#C8A000",
  implant: "#3E9B4F",
  extracted: "#9E9E9E",
  other: "#607D8B",
  shed: "#A3B1B8",
  erupted: "#fffdf8",
};

export const buildStatusMaps = (custom: CustomStatus[] = [], label: Label) =>
  buildMaps(
    STATUSES,
    [HEALTHY_STATUS, SHED_STATUS, ERUPTED_STATUS, OTHER],
    custom,
    label,
    STATUS_COLORS,
  );

/**
 * Visits that leave the state of the tooth as it was (ToothEvent.category). The
 * retired ones repeat a state ("Filling" and "Filled") or are never about a
 * single tooth ("Cleaning"); "other" is given to a note without a type.
 */
export const buildToothCategoryMaps = (
  custom: CustomCategory[] = [],
  label: Label,
) =>
  buildMaps(
    ["checkup", "xray"],
    ["cleaning", "treatment", "filling", "extraction", "rootCanal", OTHER],
    custom,
    label,
  );

/** Procedures for the whole mouth (GlobalProcedure.type). */
export const buildGlobalCategoryMaps = (
  custom: CustomCategory[] = [],
  label: Label,
) =>
  buildMaps(
    [
      "checkup",
      "cleaning",
      "xray",
      "gums",
      "braces",
      "whitening",
      "fluoride",
      "other",
    ],
    [],
    custom,
    label,
  );

// Усі 32 постійні зуби за FDI; молочні — у utils/teeth.ts
export const ALL_TOOTH_IDS: ToothId[] = (() => {
  const ids: ToothId[] = [];
  for (const q of ["1", "2", "3", "4"]) {
    for (let t = 1; t <= 8; t++) ids.push(`${q}${t}`);
  }
  return ids;
})();
