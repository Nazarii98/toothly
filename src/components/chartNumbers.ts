/** Tooth numbers as pen strokes, the same in the 2D and the 3D chart. */

export type Point = [number, number];

const DIGIT_WIDTH = 0.6;
const GAP = 0.2;
/** Height of a digit in points; everything else here is a share of it. */
export const NUMBER_SIZE = 10.5;
export const NUMBER_STROKE = 0.13;
export const NUMBER_HALO = 0.13;
/** Digits on a badge are bolder, to stay readable on a colour. */
export const BADGE_STROKE = 0.17;
/** Half the height of a badge, without and with its halo. */
export const BADGE_RADIUS = 0.88;
export const BADGE_HALO_RADIUS = 1.02;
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

const textWidth = (text: string) =>
  text.length * DIGIT_WIDTH + (text.length - 1) * GAP;

/** The strokes of all digits, centred on the origin, Y up. */
export const layOut = (text: string): Point[][] =>
  [...text].flatMap((digit, place) =>
    (STROKES[digit] ?? []).map((stroke) =>
      stroke.map(([x, y]): Point => [
        x + place * (DIGIT_WIDTH + GAP) - textWidth(text) / 2,
        y - 0.5,
      ]),
    ),
  );

/** Half the length of the line that a badge is the thick stroke of. */
export const badgeReach = (text: string) => (textWidth(text) - DIGIT_WIDTH) / 2;
