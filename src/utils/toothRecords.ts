import type { TFunction } from "i18next";
import type { StatusMaps, ToothEvent } from "../types";
import { UNKNOWN_COLOR } from "./colors";

/**
 * Everything that happens to a tooth is one kind of thing: a record. It has one
 * type, which is either a state of the tooth ("status": colours the chart) or a
 * visit that leaves the state as it was ("category": checkup, X-ray...).
 *
 * They are stored in separate fields, `statusAfter` and `category`. Older records
 * may have both; the state is then the type and the category an extra detail.
 */
export type RecordType = { kind: "status" | "category"; id: string };

/**
 * Built-in categories that repeat a state ("Filling" and "Filled"). Not offered
 * any more, but older records keep them.
 */
const REPLACED_BY_STATUS = new Set(["treatment", "filling", "extraction"]);

/** Categories that can be chosen for a new record, as [id, label]. */
export function offeredCategories(maps: StatusMaps): [string, string][] {
  return maps.options.filter(([id]) => !REPLACED_BY_STATUS.has(id));
}

export function getRecordType(event: ToothEvent): RecordType | undefined {
  if (event.statusAfter) return { kind: "status", id: event.statusAfter };
  if (event.category) return { kind: "category", id: event.category };
  return undefined;
}

/** The fields to store for a chosen type; clears the one that is not used. */
export function recordTypeFields(
  type: RecordType,
): Pick<ToothEvent, "statusAfter" | "category"> {
  return type.kind === "status"
    ? { statusAfter: type.id, category: undefined }
    : { statusAfter: undefined, category: type.id };
}

export type RecordSummary = {
  title: string;
  /** Only for records that set a state: colour always means the tooth's state. */
  color?: string;
  /** Category or title of an older record, when it adds something. */
  detail?: string;
  notes?: string;
};

/** How a tooth record is shown, the same on every screen. */
export function describeRecord(
  event: ToothEvent,
  statusMaps: StatusMaps,
  categoryMaps: StatusMaps,
  t: TFunction,
): RecordSummary {
  const { statusAfter, category } = event;
  const parts = [
    statusAfter &&
      (statusMaps.labels[statusAfter] ?? t("statuses.deletedStatus")),
    category &&
      (categoryMaps.labels[category] ?? t("statuses.deletedCategory")),
    event.title,
  ].filter((part): part is string => !!part);
  const [title = t("common.details"), ...rest] = [...new Set(parts)];
  return {
    title,
    color:
      statusAfter && (statusMaps.borderColors[statusAfter] ?? UNKNOWN_COLOR),
    detail: rest.join(" · ") || undefined,
    notes: event.notes || undefined,
  };
}
