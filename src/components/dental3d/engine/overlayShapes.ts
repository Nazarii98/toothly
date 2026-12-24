import {
  BADGE_HALO_RADIUS,
  BADGE_RADIUS,
  BADGE_STROKE,
  badgeReach,
  layOut,
  NUMBER_HALO,
  NUMBER_STROKE,
  type Point,
} from "../../chartNumbers";

/**
 * Arrow one unit long with its tip at the origin, pointing up: a wide head and
 * a shaft that narrows to the end, like ARROW_PATH of the 2D chart. Rounding
 * adds ARROW_ROUNDING on every side.
 */
const ARROW_ROUNDING = 0.035;
const ARROW_HALO = 0.075;
const ARROW_HEAD: Point[] = [
  [0, -0.045],
  [0.24, -0.36],
  [-0.24, -0.36],
];
const ARROW_SHAFT: Point[] = [
  [0.055, -0.36],
  [0.02, -0.965],
  [-0.02, -0.965],
  [-0.055, -0.36],
];

/**
 * Flat round-capped outline of a tooth number, centred on the origin. Numbers
 * are drawn as geometry, because text textures need a 2D canvas. The third
 * coordinate marks the halo (0) and the digit itself (1).
 */
export function buildNumber(text: string): FlatShape {
  const shape = createShape();
  addStrokes(shape, layOut(text), NUMBER_STROKE / 2 + NUMBER_HALO, 0);
  addStrokes(shape, layOut(text), NUMBER_STROKE / 2, 1);
  return shape;
}

/** A number cut out of a filled pill, in the same units as `buildNumber`. */
export function buildBadge(text: string): FlatShape {
  const reach = badgeReach(text);
  const pill: Point[][] = [
    // prettier-ignore
    [[-reach, 0], [reach, 0]],
  ];
  const shape = createShape();
  addStrokes(shape, pill, BADGE_HALO_RADIUS, 0, 40);
  addStrokes(shape, pill, BADGE_RADIUS, 1, 40);
  addStrokes(shape, layOut(text), BADGE_STROKE / 2, 0);
  return shape;
}

export function buildArrow(): FlatShape {
  const shape = createShape();
  const outlines = [ARROW_HEAD, ARROW_SHAFT];
  for (const [radius, layer] of [
    [ARROW_ROUNDING + ARROW_HALO, 0],
    [ARROW_ROUNDING, 1],
  ]) {
    for (const outline of outlines) {
      addPolygon(shape, outline, layer);
      addStrokes(shape, [[...outline, outline[0]]], radius, layer, 20);
    }
  }
  return shape;
}

export interface FlatShape {
  positions: number[];
  indices: number[];
}

const createShape = (): FlatShape => ({ positions: [], indices: [] });

/** Fills a convex outline. */
function addPolygon(
  { positions, indices }: FlatShape,
  outline: Point[],
  layer: number,
) {
  const first = positions.length / 3;
  outline.forEach(([x, y], i) => {
    positions.push(x, y, layer);
    if (i > 1) indices.push(first, first + i - 1, first + i);
  });
}

/** Draws round-capped strokes over what the shape already contains. */
function addStrokes(
  { positions, indices }: FlatShape,
  strokes: Point[][],
  radius: number,
  layer: number,
  sides = 10,
) {
  const addDisc = ([x, y]: Point) => {
    const center = positions.length / 3;
    positions.push(x, y, layer);
    for (let i = 0; i < sides; i++) {
      const angle = (i / sides) * 2 * Math.PI;
      positions.push(
        x + radius * Math.cos(angle),
        y + radius * Math.sin(angle),
        layer,
      );
      indices.push(center, center + 1 + i, center + 1 + ((i + 1) % sides));
    }
  };

  const addSegment = ([ax, ay]: Point, [bx, by]: Point) => {
    const length = Math.hypot(bx - ax, by - ay) || 1;
    const nx = (-(by - ay) / length) * radius;
    const ny = ((bx - ax) / length) * radius;
    const first = positions.length / 3;
    // prettier-ignore
    positions.push(
      ax - nx, ay - ny, layer, bx - nx, by - ny, layer,
      bx + nx, by + ny, layer, ax + nx, ay + ny, layer,
    );
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };

  for (const stroke of strokes) {
    stroke.forEach((point, i) => {
      addDisc(point);
      if (i > 0) addSegment(stroke[i - 1], point);
    });
  }
}
