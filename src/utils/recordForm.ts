import type { TFunction } from "i18next";
import i18n, { LANGUAGES } from "../i18n";
import type { StatusMaps, ToothId } from "../types";
import { toothName } from "./teeth";

/** Route params may arrive repeated (`?id=1&id=2`) or be missing entirely. */
export function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** Stored dates can be malformed (old imports); never let them crash a form. */
export function parseDate(iso: string): Date {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? new Date() : d;
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** The picker keeps the original time of day, which may still be ahead today. */
export function toPastISO(d: Date): string {
  return new Date(Math.min(d.getTime(), Date.now())).toISOString();
}

// Intl has no reliable Latin locale, so Latin month names come from our own strings.
export function formatLongDate(
  d: Date,
  language: string,
  t: TFunction,
): string {
  if (language === "la") {
    const months = t("history.months", { returnObjects: true }) as string[];
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }
  return d.toLocaleDateString(language, {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

const numericLocale = (language: string) =>
  language === "en" || language === "la" ? "en-GB" : language;

export const formatShortDate = (d: Date, language: string): string =>
  d.toLocaleDateString(numericLocale(language), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

/**
 * A custom item picked in an open form can be deleted before saving (on the
 * manage screen or another device); saving it would leave a dangling id.
 */
export function pickOffered<T extends string | undefined>(
  maps: StatusMaps,
  chosen: string | undefined,
  fallback: T,
): string | T {
  return chosen !== undefined && maps.options.some(([id]) => id === chosen)
    ? chosen
    : fallback;
}

/** Header of the forms that belong to one tooth: "Tooth 47 · Second molar". */
export function toothTitle(toothId: ToothId, t: TFunction): string {
  return [`${t("common.tooth")} ${toothId}`, toothName(toothId, t)]
    .filter(Boolean)
    .join(" · ");
}

/** Whether a procedure is only called by the name of its type, in any language. */
export function isTypeName(
  title: string,
  type: string,
  { labels }: StatusMaps,
): boolean {
  return [
    labels[type],
    ...LANGUAGES.map(({ code }) =>
      i18n.t(`globalProcedureTypes.${type}`, { lng: code }),
    ),
  ].includes(title.trim());
}
