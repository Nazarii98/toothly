// FDI World Dental Federation: перша цифра — квадрант (1–4), друга — зуб у квадранті (1–8)
export type ToothId = string; // "11" | "12" | ... | "48"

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
  /** Deleted while still in use: keeps its label in history, no longer offered in pickers */
  archived?: boolean;
}

/** Custom item for tooth-record categories or global-procedure categories */
export interface CustomCategory {
  id: string;
  label: string;
  color: string; // hex
  /** Deleted while still in use: keeps its label in history, no longer offered in pickers */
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
  return status === HEALTHY_STATUS ? undefined : status;
}

export type CustomKind = "status" | "toothCategory" | "globalCategory";

/** How many events/procedures reference a custom status or category */
export function countCustomUsage(
  data: AppData,
  kind: CustomKind,
  id: string,
): number {
  if (kind === "globalCategory") {
    return data.globalProcedures.filter((p) => p.type === id).length;
  }
  let count = 0;
  for (const record of Object.values(data.teeth)) {
    for (const e of record.events) {
      if ((kind === "status" ? e.statusAfter : e.category) === id) count++;
    }
  }
  return count;
}

/** Format for exported profile (backup/restore) */
export interface ExportedProfile {
  version: number;
  profileName: string;
  exportedAt: string; // ISO
  data: AppData;
}

export function hexToRgba(hex: string, alpha: number): string {
  const short = hex.replace("#", "");
  const h = short.length === 3 ? [...short].map((c) => c + c).join("") : short;
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export interface StatusMaps {
  labels: Record<string, string>;
  colors: Record<string, string>;
  borderColors: Record<string, string>;
  options: [string, string][];
}

/** Picker options: archived custom items keep their label but are not offered */
function activeOptions(
  labels: Record<string, string>,
  custom: { id: string; archived?: boolean }[],
): [string, string][] {
  const archived = new Set(custom.filter((c) => c.archived).map((c) => c.id));
  return Object.entries(labels).filter(([id]) => !archived.has(id));
}

/** Tooth status maps */
export function buildStatusMaps(
  customStatuses: CustomStatus[] = [],
  localizedLabels?: Record<string, string>,
): StatusMaps {
  const labels = { ...STATUS_LABELS, ...localizedLabels };
  const colors = { ...STATUS_COLORS };
  const borderColors = { ...STATUS_BORDER_COLORS };
  for (const cs of customStatuses) {
    labels[cs.id] = cs.label;
    colors[cs.id] = hexToRgba(cs.color, 0.4);
    borderColors[cs.id] = cs.color;
  }
  return {
    labels,
    colors,
    borderColors,
    options: activeOptions(labels, customStatuses).filter(
      ([id]) => id !== HEALTHY_STATUS,
    ),
  };
}

/** Tooth record category maps (for ToothEvent.category) */
export function buildToothCategoryMaps(
  custom: CustomCategory[] = [],
  localizedLabels?: Record<string, string>,
): StatusMaps {
  const labels = { ...TOOTH_CATEGORY_LABELS, ...localizedLabels };
  const colors = { ...TOOTH_CATEGORY_COLORS };
  const borderColors = { ...TOOTH_CATEGORY_BORDER_COLORS };
  for (const c of custom) {
    labels[c.id] = c.label;
    colors[c.id] = hexToRgba(c.color, 0.4);
    borderColors[c.id] = c.color;
  }
  return {
    labels,
    colors,
    borderColors,
    options: activeOptions(labels, custom),
  };
}

/** Global procedure category maps (for GlobalProcedure.type) */
export function buildGlobalCategoryMaps(
  custom: CustomCategory[] = [],
  localizedLabels?: Record<string, string>,
): StatusMaps {
  const labels = { ...GLOBAL_PROCEDURE_TYPES, ...localizedLabels };
  const colors = { ...GLOBAL_CATEGORY_COLORS };
  const borderColors = { ...GLOBAL_CATEGORY_BORDER_COLORS };
  for (const c of custom) {
    labels[c.id] = c.label;
    colors[c.id] = hexToRgba(c.color, 0.4);
    borderColors[c.id] = c.color;
  }
  return {
    labels,
    colors,
    borderColors,
    options: activeOptions(labels, custom),
  };
}

// ── Tooth statuses ──────────────────────────────────────────────────────────

export const STATUS_LABELS: Record<string, string> = {
  healthy: "Здоровий",
  treatment: "Лікування",
  cavity: "Карієс",
  filled: "Пломба",
  extracted: "Видалений",
  crown: "Коронка",
  other: "Інше",
};

const STATUS_COLORS: Record<string, string> = {
  healthy: "rgba(255, 253, 248, 0.4)",
  treatment: "rgba(229, 57, 53, 0.4)",
  cavity: "rgba(93, 46, 12, 0.45)",
  filled: "rgba(33, 150, 243, 0.4)",
  extracted: "rgba(158, 158, 158, 0.35)",
  crown: "rgba(200, 160, 0, 0.4)",
  other: "rgba(96, 125, 139, 0.35)",
};

const STATUS_BORDER_COLORS: Record<string, string> = {
  // White, like a tooth without a state on the chart.
  healthy: "#fffdf8",
  treatment: "#E53935",
  cavity: "#5D2E0C",
  filled: "#2196F3",
  extracted: "#9E9E9E",
  crown: "#C8A000",
  other: "#607D8B",
};

// ── Tooth record categories (ToothEvent.category) ────────────────────────────

export const TOOTH_CATEGORY_LABELS: Record<string, string> = {
  checkup: "Огляд",
  treatment: "Лікування",
  filling: "Пломбування",
  extraction: "Видалення",
  xray: "Знімок",
  cleaning: "Чистка",
  other: "Інше",
};

const TOOTH_CATEGORY_COLORS: Record<string, string> = {
  checkup: "rgba(33, 150, 243, 0.4)",
  treatment: "rgba(255, 152, 0, 0.45)",
  filling: "rgba(156, 39, 176, 0.4)",
  extraction: "rgba(244, 67, 54, 0.4)",
  xray: "rgba(96, 125, 139, 0.4)",
  cleaning: "rgba(76, 175, 80, 0.4)",
  other: "rgba(158, 158, 158, 0.3)",
};

const TOOTH_CATEGORY_BORDER_COLORS: Record<string, string> = {
  checkup: "#2196F3",
  treatment: "#FF9800",
  filling: "#9C27B0",
  extraction: "#F44336",
  xray: "#607D8B",
  cleaning: "#4CAF50",
  other: "#9E9E9E",
};

// ── Global procedure categories (GlobalProcedure.type) ────────────────────────

export const GLOBAL_PROCEDURE_TYPES: Record<string, string> = {
  cleaning: "Чистка",
  whitening: "Відбілювання",
  fluoride: "Фторування",
  checkup: "Огляд",
  other: "Інше",
};

const GLOBAL_CATEGORY_COLORS: Record<string, string> = {
  cleaning: "rgba(76, 175, 80, 0.4)",
  whitening: "rgba(255, 193, 7, 0.4)",
  fluoride: "rgba(0, 188, 212, 0.4)",
  checkup: "rgba(33, 150, 243, 0.4)",
  other: "rgba(158, 158, 158, 0.3)",
};

const GLOBAL_CATEGORY_BORDER_COLORS: Record<string, string> = {
  cleaning: "#4CAF50",
  whitening: "#FFC107",
  fluoride: "#00BCD4",
  checkup: "#2196F3",
  other: "#9E9E9E",
};

// Усі 32 зуби за FDI
export const ALL_TOOTH_IDS: ToothId[] = (() => {
  const ids: ToothId[] = [];
  for (const q of ["1", "2", "3", "4"]) {
    for (let t = 1; t <= 8; t++) ids.push(`${q}${t}`);
  }
  return ids;
})();
