import type { TFunction } from "i18next";
import { ALL_TOOTH_IDS, type ToothId } from "../types";

/**
 * A place in the mouth is named after its permanent tooth ("14"). In a child a
 * milk tooth ("54") stands there first; places 6-8 never have one.
 */
export type PlaceId = ToothId;

const MILK_PLACES = 5;

export const isMilkTooth = (id: ToothId): boolean => id[0] >= "5";

/** "54" -> "14"; a permanent tooth is its own place. */
export const placeOf = (id: ToothId): PlaceId =>
  isMilkTooth(id) ? `${Number(id[0]) - 4}${id[1]}` : id;

/** "14" -> "54", or null where there is never a milk tooth. */
export const milkToothOf = (place: PlaceId): ToothId | null =>
  Number(place[1]) <= MILK_PLACES ? `${Number(place[0]) + 4}${place[1]}` : null;

export const MILK_TOOTH_IDS: ToothId[] = ALL_TOOTH_IDS.map(milkToothOf).filter(
  (id) => id !== null,
);

export const isToothId = (id: string): boolean =>
  ALL_TOOTH_IDS.includes(id) || MILK_TOOTH_IDS.includes(id);

export const toothName = (id: ToothId, t: TFunction): string =>
  t(`${isMilkTooth(id) ? "milkToothNames" : "toothNames"}.${id[1]}`, {
    defaultValue: "",
  });

/** Jaw and side, as the patient sees them. */
export const quadrantName = (id: ToothId, t: TFunction): string =>
  t(`quadrantLabels.${placeOf(id)[0]}`);
