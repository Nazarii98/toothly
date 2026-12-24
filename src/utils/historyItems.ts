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

/** Day key in the device time zone; empty for a date that makes no sense. */
export function toDayKey(d: Date): string {
  const year = d.getFullYear();
  // Also false for an invalid date, whose year is NaN.
  return year >= 1000 && year <= 9999
    ? `${year}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    : "";
}

function parseDayKey(
  key: string,
): { year: number; month: number; day: number } | null {
  const [year, month, day] = key.split("-").map(Number);
  return day ? { year, month: month - 1, day } : null;
}

/** All records, newest first; those without a valid date come last. */
export function buildHistoryItems(data: AppData | null): HistoryItem[] {
  if (!data) return [];
  const items: HistoryItem[] = [];
  const base = (key: string, date: string): HistoryItemBase => {
    const d = new Date(date);
    const dayKey = toDayKey(d);
    return { key, dayKey, time: dayKey ? d.getTime() : -Infinity };
  };
  for (const [toothId, record] of Object.entries(data.teeth)) {
    for (const e of record.events) {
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
  // Two undated records give NaN, which must count as equal.
  return items.sort((a, b) => b.time - a.time || 0);
}

/** Years that have records, in the order of the items: newest first. */
export function getYears(items: HistoryItem[]): string[] {
  const years = new Set(items.map((i) => i.dayKey.slice(0, 4)));
  years.delete("");
  return [...years];
}

export type HistorySection = {
  /** "YYYY-MM"; empty for records without a valid date. */
  key: string;
  data: HistoryItem[];
};

/** Items of one year, or all when it is null, by month in the same order. */
export function groupByMonth(
  items: HistoryItem[],
  year: string | null,
): HistorySection[] {
  const sections = new Map<string, HistoryItem[]>();
  for (const item of items) {
    if (year && !item.dayKey.startsWith(year)) continue;
    const key = item.dayKey.slice(0, 7);
    const list = sections.get(key);
    if (list) list.push(item);
    else sections.set(key, [item]);
  }
  return Array.from(sections, ([key, data]) => ({ key, data }));
}

// Latin has no Intl locale data, so its dates are built from translated months.
const INTL_LOCALES: Record<string, string> = { uk: "uk-UA", en: "en-GB" };
const DAY_STYLES = {
  medium: { day: "numeric", month: "short", year: "numeric" },
  short: { day: "numeric", month: "short" },
} satisfies Record<string, Intl.DateTimeFormatOptions>;
type DayStyle = keyof typeof DAY_STYLES;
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
  style: DayStyle,
): string {
  const p = parseDayKey(dayKey);
  if (!p) return "—";
  const locale = INTL_LOCALES[language];
  if (!locale) {
    const text = `${p.day} ${months[p.month]}`;
    return style === "short" ? text : `${text} ${p.year}`;
  }
  return getFormatter(locale, style, DAY_STYLES[style]).format(
    new Date(p.year, p.month, p.day, 12),
  );
}
