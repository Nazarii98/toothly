import type { ToothId } from "../../types";
import {
  CHART_HEIGHT,
  CHART_WIDTH,
  TOOTH_SHAPES,
  type ToothShape,
} from "./shapes";

export {
  CHART_HEIGHT,
  CHART_WIDTH,
  TOOTH_SHAPES,
  type ToothShape,
} from "./shapes";

// Everything below is in units of the canvas.
export const ARROW_LENGTH = 9.5;
/** How far into the crown an arrow points, as a share of `reach`. */
const ARROW_DEPTH = 0.4;
/** From the end of an arrow to the middle of the number behind it. */
const NUMBER_BEHIND_ARROW = 3;
/** From the top or bottom of the canvas to the middle of a number. */
const NUMBER_MARGIN = 2.8;
/** Farthest from a crown or its number that a touch still counts as one on it. */
const NEAR_TOOTH = 4;

export type Jaw = "upper" | "lower";
export type ChartView = "both" | Jaw;

export const jawOf = (id: ToothId): Jaw =>
  id[0] === "1" || id[0] === "2" ? "upper" : "lower";

/** Height at which the canvas is divided between the jaws. */
export const JAW_BORDER = 74.8;
/** A single jaw is drawn larger, without the empty space at its sides. */
const JAW_LEFT = 0.5;
const JAW_WIDTH = CHART_WIDTH - 2 * JAW_LEFT;
const MAX_WIDTH_PT = 640;
/** Keeps the numbers at the arrows clear of the edge, which clips. */
const MARGIN_PT = 3;
/** The upper jaw is widest at its end, where the buttons are. */
const BUTTONS_HEIGHT_PT = 86;

/** Where the canvas lies in the space for the chart, in points. */
export type Placement = { unit: number; left: number; top: number };

export function placeChart(
  view: ChartView,
  width: number,
  height: number,
): Placement {
  if (view === "both") {
    const unit = Math.min(
      width / CHART_WIDTH,
      (height - 2 * MARGIN_PT) / CHART_HEIGHT,
      MAX_WIDTH_PT / CHART_WIDTH,
    );
    return {
      unit,
      left: (width - CHART_WIDTH * unit) / 2,
      top: (height - CHART_HEIGHT * unit) / 2,
    };
  }
  const start = view === "upper" ? 0 : JAW_BORDER;
  const tall = view === "upper" ? JAW_BORDER : CHART_HEIGHT - JAW_BORDER;
  const free = view === "upper" ? height - BUTTONS_HEIGHT_PT : height;
  const unit = Math.min(
    width / JAW_WIDTH,
    free / tall,
    MAX_WIDTH_PT / JAW_WIDTH,
  );
  const top = (free - tall * unit) / 2;
  return {
    unit,
    left: (width - CHART_WIDTH * unit) / 2,
    top: top - start * unit,
  };
}

type Point = [number, number];

const alongOutward = (
  { center, outward }: ToothShape,
  distance: number,
): Point => [
  center[0] + outward[0] * distance,
  center[1] + outward[1] * distance,
];

/**
 * Tip of an arrow and the number behind it. At the front teeth there is little
 * room above or below, so there both move further into the crown.
 */
function placeArrow(tooth: ToothShape): { tip: Point; number: Point } {
  const { center, outward, reach } = tooth;
  const tip = reach * (1 - ARROW_DEPTH);
  const behind = ARROW_LENGTH + NUMBER_BEHIND_ARROW;
  const y = center[1] + outward[1] * (tip + behind);
  const beyond = Math.max(NUMBER_MARGIN - y, y - CHART_HEIGHT + NUMBER_MARGIN);
  const back = beyond > 0 ? beyond / Math.abs(outward[1]) : 0;
  return {
    tip: alongOutward(tooth, tip - back),
    number: alongOutward(tooth, tip - back + behind),
  };
}

export const arrowTip = (tooth: ToothShape): Point => placeArrow(tooth).tip;

/** The number of a tooth with an arrow makes room for it. */
export const numberPosition = (tooth: ToothShape, hasArrow: boolean): Point =>
  hasArrow ? placeArrow(tooth).number : tooth.number;

/** Numbers grow with the chart, but slower. */
export const numberScale = (unit: number) =>
  Math.min(1.5, Math.max(0.85, Math.sqrt(unit / 3.3)));

/** The front teeth are smaller than a finger, so a near miss counts too. */
export function findTooth(
  x: number,
  y: number,
  view: ChartView,
): ToothId | null {
  let nearest: ToothId | null = null;
  let best = NEAR_TOOTH;
  for (const tooth of TOOTH_SHAPES) {
    if (view !== "both" && jawOf(tooth.id) !== view) continue;
    const [cx, cy] = tooth.center;
    const [, , width, height] = tooth.box;
    const fromCenter = Math.hypot(x - cx, y - cy);
    // Crowns are close to ellipses; negative inside.
    const share = Math.hypot((x - cx) / (width / 2), (y - cy) / (height / 2));
    const toCrown =
      share > 0 ? fromCenter * (1 - 1 / share) : -Math.min(width, height) / 2;
    const toNumber =
      Math.hypot(x - tooth.number[0], y - tooth.number[1]) - NEAR_TOOTH / 2;
    const distance = Math.min(toCrown, toNumber);
    if (distance < best) {
      best = distance;
      nearest = tooth.id;
    }
  }
  return nearest;
}
