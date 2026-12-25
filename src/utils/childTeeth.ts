import {
  ALL_TOOTH_IDS,
  ERUPTED_STATUS,
  SHED_STATUS,
  type AppData,
  type StatusMaps,
  type ToothId,
} from "../types";
import {
  canBePermanent,
  dentitionAt,
  suggestDentition,
  teethIn,
  toothToCome,
  type ChildTeeth,
  type Dentition,
  type PlaceState,
} from "./dentition";
import { toDayKey } from "./historyItems";
import { isMilkTooth, milkToothOf, placeOf, type PlaceId } from "./teeth";

type Teeth = AppData["teeth"];

const ADULT_AGE = 18;

/** Noon, so that no time zone moves the day. */
export const parseBirthDate = (birthDate: string): Date =>
  new Date(`${birthDate}T12:00:00`);

export function yearsAgo(years: number): Date {
  const date = new Date();
  date.setFullYear(date.getFullYear() - years);
  return date;
}

export const isChild = (birthDate: string): boolean =>
  birthDate > toDayKey(yearsAgo(ADULT_AGE));

/** What is stored for a child until the user corrects it. */
export function usualTeeth(birthDate: string, at: Date): ChildTeeth {
  return {
    birthDate,
    start: {
      date: at.toISOString(),
      teeth: teethIn(suggestDentition(birthDate, at)),
    },
  };
}

/** The tooth that stands in a place, if any. */
export function toothIn(dentition: Dentition, place: PlaceId): ToothId | null {
  const state = dentition[place];
  if (state === "milk") return milkToothOf(place);
  return state === "permanent" ? place : null;
}

/** Adds the state that only a child's teeth have: "fell out" or "came out". */
export function statusMapsFor(
  toothId: ToothId,
  maps: StatusMaps,
  teeth: Teeth,
  child: ChildTeeth | undefined,
): StatusMaps {
  const dentition = dentitionAt(teeth, child, null);
  if (!child || !dentition) return maps;
  const place = placeOf(toothId);
  const comes =
    !isMilkTooth(toothId) ||
    (dentition[place] !== "milk" &&
      toothToCome(place, teeth, child, null) === toothId);
  const status = comes ? ERUPTED_STATUS : SHED_STATUS;
  return {
    ...maps,
    options: [[status, maps.labels[status]], ...maps.options],
  };
}

export type OfferedTooth = { id: ToothId; notYet: boolean };

/** Teeth a new record can be about, in the order of their places. */
export function offeredTeeth(
  teeth: Teeth,
  child: ChildTeeth | undefined,
): OfferedTooth[] {
  const dentition = dentitionAt(teeth, child, null);
  if (!child || !dentition) {
    return ALL_TOOTH_IDS.map((id) => ({ id, notYet: false }));
  }
  return ALL_TOOTH_IDS.flatMap((place) => {
    const standing = toothIn(dentition, place);
    const previous = `${place[0]}${Number(place[1]) - 1}`;
    // A tooth may come out before its place is shown.
    const isNext = !dentition[place] && !!dentition[previous];
    const coming =
      !standing && (dentition[place] || isNext)
        ? toothToCome(place, teeth, child, null)
        : null;
    const first = standing ?? coming;
    const others = [milkToothOf(place), place].filter(
      (id): id is ToothId =>
        id !== null && id !== first && !!teeth[id]?.events.length,
    );
    return [
      ...(first ? [{ id: first, notYet: !standing }] : []),
      ...others.map((id) => ({ id, notYet: false })),
    ];
  });
}

/** The present teeth for editing, and the places that records decide about. */
export function openDentition(
  teeth: Teeth,
  child: ChildTeeth,
): { dentition: Dentition; locked: PlaceId[] } {
  const dentition = { ...dentitionAt(teeth, child, null) };
  const usual = suggestDentition(child.birthDate, new Date());
  for (const place of Object.keys(usual)) dentition[place] ??= "empty";
  const hasState = (id: ToothId | null) =>
    !!id && !!teeth[id]?.events.some((e) => e.statusAfter);
  return {
    dentition,
    locked: ALL_TOOTH_IDS.filter(
      (place) => hasState(place) || hasState(milkToothOf(place)),
    ),
  };
}

/** What a touch changes a place to; only what is possible at the age. */
export function nextState(
  place: PlaceId,
  state: PlaceState,
  birthDate: string,
  at: Date,
): PlaceState {
  if (state === "milk") return "empty";
  if (!milkToothOf(place)) return state === "empty" ? "permanent" : "empty";
  return state === "empty" && canBePermanent(place, birthDate, at)
    ? "permanent"
    : "milk";
}

/** Empty places in which the milk tooth has yet to come out. */
export const milkPlaces = (
  dentition: Dentition,
  awaitsMilk: (place: PlaceId) => boolean,
): PlaceId[] =>
  Object.keys(dentition).filter(
    (place) =>
      dentition[place] === "empty" && !!milkToothOf(place) && awaitsMilk(place),
  );

/** Records decide about locked places, so what was there at the start stays. */
export function correctStart(
  child: ChildTeeth,
  dentition: Dentition,
  locked: PlaceId[],
): ChildTeeth {
  const isLocked = (id: ToothId) => locked.includes(placeOf(id));
  return {
    ...child,
    start: {
      ...child.start,
      teeth: [
        ...child.start.teeth.filter(isLocked),
        ...teethIn(dentition).filter((id) => !isLocked(id)),
      ],
    },
  };
}
