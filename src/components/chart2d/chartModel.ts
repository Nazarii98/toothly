import { ALL_TOOTH_IDS, type ToothId } from "../../types";
import type { Dentition, PlaceState } from "../../utils/dentition";
import { milkToothOf, placeOf, type PlaceId } from "../../utils/teeth";
import {
  ANCHORS,
  ARCHES,
  DIRECTION_STEPS,
  MILK_SHAPES,
  NUMBER_GAP,
  SPARE_SHARES,
  type ArchShape,
} from "./childShapes";
import { GUMS, TOOTH_SHAPES, type ToothShape as CrownShape } from "./shapes";

export type Jaw = "upper" | "lower";

export const jawOf = (id: ToothId): Jaw =>
  placeOf(id)[0] <= "2" ? "upper" : "lower";

export interface ToothShape extends CrownShape {
  /** Moves `pits`, `grooves` and `raised`, if they are not in place already. */
  transform?: string;
  /** Nothing is here yet, or no longer: the outline of the tooth to come. */
  empty?: boolean;
}

export interface JawModel {
  teeth: ToothShape[];
  /** Outlines of all teeth that are out, for the shade around them. */
  shade: string;
  /** Outlines from the edge inwards. */
  gum: string[];
  palate: string[];
  /** Moves the folds of the palate from where they are in an adult. */
  folds?: string;
}

export type ChartModel = Record<Jaw, JawModel>;

type Point = [number, number];

const outlinesOf = (teeth: ToothShape[]) =>
  teeth
    .filter((tooth) => !tooth.empty)
    .map((tooth) => tooth.outline)
    .join("");

function adultJaw(jaw: Jaw): JawModel {
  const teeth = TOOTH_SHAPES.filter((tooth) => jawOf(tooth.id) === jaw);
  return {
    teeth,
    shade: outlinesOf(teeth),
    gum: GUMS[jaw],
    palate: jaw === "upper" ? GUMS.palate : [],
  };
}

export const ADULT_CHART: ChartModel = {
  upper: adultJaw("upper"),
  lower: adultJaw("lower"),
};

const CROWNS = new Map(
  [...TOOTH_SHAPES, ...MILK_SHAPES].map((shape) => [shape.id, shape]),
);

/** Turns, scales and shifts: x' = ax - by + dx, y' = bx + ay + dy. */
type Move = { a: number; b: number; dx: number; dy: number };

const movePoint = ({ a, b, dx, dy }: Move, [x, y]: Point): Point => [
  a * x - b * y + dx,
  b * x + a * y + dy,
];

function moveOutline(move: Move, outline: string) {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  const path = outline.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, px, py) => {
    const [x, y] = movePoint(move, [Number(px), Number(py)]);
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  });
  const box: ToothShape["box"] = [left, top, right - left, bottom - top];
  return { path, box };
}

/** The right half; before the midline it goes on as its mirror image. */
function pointOn({ points, step, middle }: ArchShape, s: number): Point {
  const at = Math.abs(s) / step;
  const i = Math.min(Math.floor(at), points.length - 2);
  const [from, to] = [points[i], points[i + 1]];
  const x = from[0] + (to[0] - from[0]) * (at - i);
  const y = from[1] + (to[1] - from[1]) * (at - i);
  return [s < 0 ? 2 * middle - x : x, y];
}

/** Puts a crown on an arch, at a length from the midline to either side. */
function placeCrown(
  crown: CrownShape,
  arch: ArchShape,
  jaw: Jaw,
  isLeft: boolean,
  s: number,
  size: number,
): ToothShape {
  const point = pointOn(arch, s);
  const before = pointOn(arch, s - DIRECTION_STEPS * arch.step);
  const after = pointOn(arch, s + DIRECTION_STEPS * arch.step);
  const length = Math.hypot(after[0] - before[0], after[1] - before[1]);
  const turn = (jaw === "upper" ? 1 : -1) / length;
  const out: Point = [
    (after[1] - before[1]) * turn,
    (before[0] - after[0]) * turn,
  ];
  if (isLeft) {
    point[0] = 2 * arch.middle - point[0];
    out[0] = -out[0];
  }

  const [x, y, outX, outY] = ANCHORS[crown.id];
  const a = size * (outX * out[0] + outY * out[1]);
  const b = size * (outX * out[1] - outY * out[0]);
  const move: Move = {
    a,
    b,
    dx: point[0] - a * x + b * y,
    dy: point[1] - b * x - a * y,
  };
  const { path, box } = moveOutline(move, crown.outline);
  const center = movePoint(move, crown.center);
  const outward: Point = [
    (a * crown.outward[0] - b * crown.outward[1]) / size,
    (b * crown.outward[0] + a * crown.outward[1]) / size,
  ];
  const reach = crown.reach * size;
  const clearOfGum =
    arch.points[Math.round(s / arch.step)][2] -
    (center[0] - point[0]) * out[0] -
    (center[1] - point[1]) * out[1];
  const toNumber = Math.max(reach + NUMBER_GAP, clearOfGum);
  return {
    ...crown,
    outline: path,
    transform: `matrix(${[a, b, -b, a, move.dx, move.dy].map((n) => n.toFixed(4)).join(" ")})`,
    box,
    center,
    outward,
    reach,
    number: [
      center[0] + outward[0] * toNumber,
      center[1] + outward[1] * toNumber,
    ],
  };
}

/** A baby's empty place shows the milk tooth to come. */
type DrawnState = PlaceState | "milkToCome";

const isMilk = (state: DrawnState | undefined) =>
  state === "milk" || state === "milkToCome";

/** The teeth of one side, from the midline to the back. */
function placeSide(
  arch: ArchShape,
  jaw: Jaw,
  isLeft: boolean,
  states: (DrawnState | undefined)[],
): ToothShape[] {
  const quadrant = jaw === "upper" ? (isLeft ? 1 : 2) : isLeft ? 4 : 3;
  const side = isLeft ? 0 : 1;
  // An empty place is as wide as the tooth to come.
  const row = states.map((state) => (isMilk(state) ? 0 : 1));
  const steps = arch.room[side].map(
    (room, i) => room[2 * (row[i - 1] ?? 1) + (row[i] ?? 1)],
  );
  const needed = steps.reduce((sum, step) => sum + step, 0);
  // A full row is drawn a little smaller. Spare room stays beside the teeth that
  // are narrower than their place may be, so that the others do not move.
  const spare = Math.max(0, arch.lengths[side] - needed);
  const shrink = Math.min(1, arch.lengths[side] / needed);
  const shares = steps.map(
    (step, i) => Math.max(...arch.room[side][i]) - step + SPARE_SHARES[i],
  );
  const allShares = shares.reduce((sum, share) => sum + share, 0);

  let s = 0;
  return states.flatMap((state, i) => {
    s += steps[i] * shrink + (spare * shares[i]) / allShares;
    if (!state) return [];
    const place = `${quadrant}${i + 1}`;
    const id = (isMilk(state) && milkToothOf(place)) || place;
    const crown = CROWNS.get(id);
    if (!crown) return [];
    const size = arch.scale * shrink;
    const tooth = placeCrown(crown, arch, jaw, isLeft, s, size);
    return state === "empty" || state === "milkToCome"
      ? { ...tooth, empty: true }
      : tooth;
  });
}

const FIRST_ARCH = 5;

function childJaw(
  jaw: Jaw,
  dentition: Dentition,
  milkToCome: PlaceId[],
): JawModel {
  const last = Math.max(
    FIRST_ARCH,
    ...ALL_TOOTH_IDS.filter((id) => jawOf(id) === jaw && dentition[id]).map(
      (id) => Number(id[1]),
    ),
  );
  const [left, right] = jaw === "upper" ? [1, 2] : [4, 3];
  const statesOf = (quadrant: number) =>
    Array.from({ length: last }, (_, i): DrawnState | undefined => {
      const place = `${quadrant}${i + 1}`;
      return milkToCome.includes(place) ? "milkToCome" : dentition[place];
    });
  const states = [statesOf(left), statesOf(right)];

  const key = [jaw, ...states.flat()].join();
  const known = childJaws.get(key);
  if (known) return known;

  const arch = ARCHES[jaw][last];
  const teeth = [
    ...placeSide(arch, jaw, true, states[0]).reverse(),
    ...placeSide(arch, jaw, false, states[1]),
  ];
  const { gum, palate } = ADULT_CHART[jaw];
  const model: JawModel = {
    teeth,
    shade: outlinesOf(teeth),
    gum: arch.gum ?? gum,
    palate: arch.palate ?? palate,
    folds: arch.folds && `matrix(${arch.folds.join(" ")})`,
  };
  childJaws.set(key, model);
  return model;
}

/** Kept, because looking through the history shows the same rows repeatedly. */
const childJaws = new Map<string, JawModel>();

/** The chart for the given teeth, or that of an adult with all 32. */
export const chartOf = (
  dentition: Dentition | null | undefined,
  milkToCome: PlaceId[] = [],
): ChartModel =>
  dentition
    ? {
        upper: childJaw("upper", dentition, milkToCome),
        lower: childJaw("lower", dentition, milkToCome),
      }
    : ADULT_CHART;
