import { ALL_TOOTH_IDS, ERUPTED_STATUS, SHED_STATUS } from "../types";
import type { AppData, ToothId, ToothRecord, ToothStatus } from "../types";
import { isToothId, milkToothOf, type PlaceId } from "./teeth";

/** What stands in a place: nothing yet, or no longer, is "empty". */
export type PlaceState = "milk" | "permanent" | "empty";

/**
 * Which teeth a child has. Places that are missing here are behind the end of
 * the row and are not shown at all.
 */
export type Dentition = Partial<Record<PlaceId, PlaceState>>;

/** The teeth a child had when the chart was set up, as the user confirmed. */
export interface StartTeeth {
  /** ISO */
  date: string;
  teeth: ToothId[];
}

/** What a profile knows about a child's teeth; without it all 32 are shown. */
export interface ChildTeeth {
  /** YYYY-MM-DD */
  birthDate: string;
  start: StartTeeth;
}

/** Of anyone; `start` only if there are, or were, milk teeth to show. */
export interface Birth {
  /** YYYY-MM-DD */
  birthDate: string;
  start?: StartTeeth;
}

export const childOf = (birth: Birth | null): ChildTeeth | undefined =>
  birth?.start && { birthDate: birth.birthDate, start: birth.start };

type Jaw = "upper" | "lower";

/**
 * Ages in months at which a tooth usually comes out, by place from the middle:
 * the midpoints of the ranges published by the American Dental Association.
 */
const MILK_FROM: Record<Jaw, number[]> = {
  upper: [10, 11, 19, 16, 29],
  lower: [8, 13, 20, 16, 27],
};
const PERMANENT_FROM: Record<Jaw, number[]> = {
  upper: [90, 102, 138, 126, 132, 78, 150, 228],
  lower: [78, 90, 114, 132, 138, 78, 144, 228],
};

/** Places 1-5 are always shown. */
const SHORTEST_ROW = 5;
/** A place is shown this long before its tooth is due, so it can be marked. */
const SHOWN_AHEAD_MONTHS = 24;
/** No permanent tooth comes out this long before it is usual. */
const PERMANENT_EARLY_MONTHS = 36;
/** A milk tooth that is later than this is taken for one that was lost. */
const MILK_LATE_MONTHS = 18;

const jawOf = (place: PlaceId): Jaw => (place[0] <= "2" ? "upper" : "lower");

const localDay = (birthDate: string) => new Date(`${birthDate}T00:00:00`);

/** Completed months; negative before the birth. */
function ageInMonths(birthDate: string, at: Date): number {
  const born = localDay(birthDate);
  const months =
    (at.getFullYear() - born.getFullYear()) * 12 +
    at.getMonth() -
    born.getMonth();
  return at.getDate() < born.getDate() ? months - 1 : months;
}

function usualState(place: PlaceId, months: number): PlaceState {
  const index = Number(place[1]) - 1;
  if (months >= PERMANENT_FROM[jawOf(place)][index]) return "permanent";
  return months >= MILK_FROM[jawOf(place)][index] ? "milk" : "empty";
}

/** Leaves out the places behind the end of the row, the same on both sides. */
function cutRows(
  states: Record<PlaceId, PlaceState>,
  months: number,
): Dentition {
  const length: Record<Jaw, number> = {
    upper: SHORTEST_ROW,
    lower: SHORTEST_ROW,
  };
  for (const place of ALL_TOOTH_IDS) {
    const jaw = jawOf(place);
    const number = Number(place[1]);
    const due = PERMANENT_FROM[jaw][number - 1] - SHOWN_AHEAD_MONTHS;
    if (states[place] !== "empty" || months >= due) {
      length[jaw] = Math.max(length[jaw], number);
    }
  }
  return Object.fromEntries(
    Object.entries(states).filter(
      ([place]) => Number(place[1]) <= length[jawOf(place)],
    ),
  );
}

const forEachPlace = (state: (place: PlaceId) => PlaceState) =>
  Object.fromEntries(ALL_TOOTH_IDS.map((place) => [place, state(place)]));

/** The teeth usual at an age, to be corrected by the user. */
export function suggestDentition(birthDate: string, at: Date): Dentition {
  const months = ageInMonths(birthDate, at);
  return cutRows(
    forEachPlace((place) => usualState(place, months)),
    months,
  );
}

/** Numbers of the teeth that are there. */
export function teethIn(dentition: Dentition): ToothId[] {
  return ALL_TOOTH_IDS.flatMap((place) => {
    const milk = milkToothOf(place);
    if (dentition[place] === "permanent") return [place];
    return dentition[place] === "milk" && milk ? [milk] : [];
  });
}

type StatusChange = { at: number; status: ToothStatus };

/** The status changes of a tooth on both sides of a moment. */
function changesAround(
  record: ToothRecord | undefined,
  at: number,
): { last?: StatusChange; next?: StatusChange } {
  let last: StatusChange | undefined;
  let next: StatusChange | undefined;
  for (const { date, statusAfter: status } of record?.events ?? []) {
    const ms = Date.parse(date);
    if (!status || Number.isNaN(ms)) continue;
    // On equal dates the event listed first is the newer one.
    if (ms <= at) {
      if (!last || ms > last.at) last = { at: ms, status };
    } else if (!next || ms <= next.at) {
      next = { at: ms, status };
    }
  }
  return { last, next };
}

const isGone = (status: ToothStatus) =>
  status === SHED_STATUS || status === "extracted";

/** At a moment in time, or now when `atMs` is null. Null for an adult chart. */
export function dentitionAt(
  teeth: AppData["teeth"],
  child: ChildTeeth | undefined,
  atMs: number | null,
): Dentition | null {
  if (!child) return null;
  const { birthDate, start } = child;
  // Like the statuses, "now" includes every record.
  const at = atMs ?? Infinity;
  const months = ageInMonths(birthDate, new Date(atMs ?? Date.now()));
  const startMs = Date.parse(start.date);
  const started = at >= startMs;

  const stateOf = (place: PlaceId): PlaceState => {
    const milkTooth = milkToothOf(place);
    const permanent = changesAround(teeth[place], at);
    if (permanent.last) return "permanent";

    const milk = changesAround(milkTooth ? teeth[milkTooth] : undefined, at);
    const milkOrEmpty = milkTooth ? "milk" : "empty";
    const comesLater = permanent.next?.status === ERUPTED_STATUS;
    const hadPermanent = start.teeth.includes(place);
    const hadMilk = !!milkTooth && start.teeth.includes(milkTooth);

    if (started && hadPermanent && !comesLater) return "permanent";
    if (milk.last) {
      if (isGone(milk.last.status)) return "empty";
      // The teeth confirmed at the start are newer than an earlier record.
      if (!started || milk.last.at >= startMs) return "milk";
    }

    const usual = usualState(place, months);
    if (milk.next) {
      if (milk.next.status === ERUPTED_STATUS) return "empty";
      // It was there before it was recorded, but not from birth.
      return (started && hadMilk) || usual !== "empty" ? "milk" : "empty";
    }
    if (started) {
      return hadMilk || hadPermanent ? milkOrEmpty : "empty";
    }
    // Before the start a place cannot have been further than it was then.
    return usual === "permanent" && (!hadPermanent || comesLater)
      ? milkOrEmpty
      : usual;
  };
  return cutRows(forEachPlace(stateOf), months);
}

/** Whether the permanent tooth of a place can be out at this age. */
export const canBePermanent = (
  place: PlaceId,
  birthDate: string,
  at: Date,
): boolean =>
  ageInMonths(birthDate, at) >=
  PERMANENT_FROM[jawOf(place)][Number(place[1]) - 1] - PERMANENT_EARLY_MONTHS;

/** The tooth an empty place is waiting for: in a baby still the milk tooth. */
export function toothToCome(
  place: PlaceId,
  teeth: AppData["teeth"],
  { birthDate, start }: ChildTeeth,
  atMs: number | null,
): ToothId {
  const milkTooth = milkToothOf(place);
  if (!milkTooth || start.teeth.includes(milkTooth)) return place;
  const { last } = changesAround(teeth[milkTooth], atMs ?? Infinity);
  if (last && isGone(last.status)) return place;
  const months = ageInMonths(birthDate, new Date(atMs ?? Date.now()));
  const due = MILK_FROM[jawOf(place)][Number(place[1]) - 1];
  return months < due + MILK_LATE_MONTHS ? milkTooth : place;
}

export const isBirthDate = (value: unknown): value is string =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  // "2020-02-31" would become a day in March.
  localDay(value).getDate() === Number(value.slice(8));

/** Reads stored or imported data; undefined unless it can be used. */
export function parseChildTeeth(
  birthDate: unknown,
  start: unknown,
): ChildTeeth | undefined {
  if (!isBirthDate(birthDate)) return undefined;
  const { date, teeth } = (start ?? {}) as Record<string, unknown>;
  if (typeof date !== "string" || Number.isNaN(Date.parse(date))) {
    return undefined;
  }
  if (!Array.isArray(teeth)) return undefined;
  return {
    birthDate,
    start: { date, teeth: [...new Set(teeth)].filter(isToothId) },
  };
}
