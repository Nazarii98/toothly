type Point = [number, number];

const WIDTH = 0.6;
const GAP = 0.2;
const DEG = Math.PI / 180;

/** Points on an ellipse arc, angles in degrees, counterclockwise from +X. */
const arc = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  from: number,
  to: number,
): Point[] => {
  const steps = Math.max(2, Math.ceil(Math.abs(to - from) / 18));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (from + ((to - from) * i) / steps) * DEG;
    return [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)];
  });
};

/** Pen strokes of the digits FDI numbers use, one unit tall. */
const STROKES: Record<string, Point[][]> = {
  // prettier-ignore
  "1": [[[0.1, 0.78], [0.36, 1], [0.36, 0]]],
  "2": [[...arc(0.3, 0.72, 0.27, 0.28, 165, -38), [0.03, 0], [0.6, 0]]],
  "3": [
    [
      ...arc(0.28, 0.75, 0.24, 0.25, 150, -80),
      ...arc(0.28, 0.27, 0.29, 0.27, 80, -150),
    ],
  ],
  // prettier-ignore
  "4": [[[0.46, 0], [0.46, 1], [0, 0.3], [0.63, 0.3]]],
  // prettier-ignore
  "5": [[[0.53, 1], [0.12, 1], [0.07, 0.54], ...arc(0.28, 0.32, 0.29, 0.32, 125, -145)]],
  "6": [
    [[0.46, 1], ...arc(0.42, 0.34, 0.41, 0.55, 130, 180)],
    arc(0.3, 0.3, 0.29, 0.3, 0, 360),
  ],
  // prettier-ignore
  "7": [[[0.02, 1], [0.58, 1], [0.2, 0]]],
  "8": [arc(0.3, 0.76, 0.23, 0.24, 0, 360), arc(0.3, 0.26, 0.29, 0.26, 0, 360)],
};

/** Arrow one unit long with its tip at the origin, pointing up. */
const ARROW: Point[][] = [
  // prettier-ignore
  [[0, -1], [0, -0.08]],
  // prettier-ignore
  [[-0.34, -0.42], [0, -0.06], [0.34, -0.42]],
];

/**
 * Flat round-capped outline of a tooth number, centred on the origin. Numbers
 * are drawn as geometry, because text textures need a 2D canvas. The third
 * coordinate marks the halo (0) and the digit itself (1).
 */
export function buildNumber(
  text: string,
  strokeWidth: number,
  haloWidth: number,
): FlatShape {
  const shape = createShape();
  addStrokes(shape, layOut(text), strokeWidth / 2 + haloWidth, 0);
  addStrokes(shape, layOut(text), strokeWidth / 2, 1);
  return shape;
}

/** A number cut out of a filled pill, in the same units as `buildNumber`. */
export function buildBadge(text: string, strokeWidth: number): FlatShape {
  const reach = (textWidth(text) - WIDTH) / 2;
  const pill: Point[][] = [
    // prettier-ignore
    [[-reach, 0], [reach, 0]],
  ];
  const shape = createShape();
  addStrokes(shape, pill, 1.02, 0, 40);
  addStrokes(shape, pill, 0.88, 1, 40);
  addStrokes(shape, layOut(text), strokeWidth / 2, 0);
  return shape;
}

const textWidth = (text: string) =>
  text.length * WIDTH + (text.length - 1) * GAP;

/** The strokes of all digits, centred on the origin. */
const layOut = (text: string): Point[][] =>
  [...text].flatMap((digit, place) =>
    (STROKES[digit] ?? []).map((stroke) =>
      stroke.map(([x, y]): Point => [
        x + place * (WIDTH + GAP) - textWidth(text) / 2,
        y - 0.5,
      ]),
    ),
  );

/** An arrow in the style of the numbers. */
export function buildArrow(strokeWidth: number, haloWidth: number): FlatShape {
  const shape = createShape();
  addStrokes(shape, ARROW, strokeWidth / 2 + haloWidth, 0);
  addStrokes(shape, ARROW, strokeWidth / 2, 1);
  return shape;
}

export interface FlatShape {
  positions: number[];
  indices: number[];
}

const createShape = (): FlatShape => ({ positions: [], indices: [] });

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
