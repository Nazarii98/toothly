import type { ColorTokens } from "../theme";

/** Shown for a status or category whose colour is not known. */
export const UNKNOWN_COLOR = "#999999";

/** Lowest contrast at which a small shape is still easy to see. */
const MIN_SHAPE_CONTRAST = 3;

/** Red, green and blue of "#rgb" or "#rrggbb", 0-255. */
function parseHex(hex: string): number[] {
  const h = hex.replace("#", "");
  const long = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
  return [0, 2, 4].map((i) => parseInt(long.slice(i, i + 2), 16));
}

/** The colour seen when `top` with this opacity lies on `base`. */
export function mixColors(top: string, base: string, opacity: number): string {
  const over = parseHex(top);
  const mixed = parseHex(base).map((v, i) =>
    Math.round(v + (over[i] - v) * opacity),
  );
  return `#${mixed.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((value) => {
    const v = value / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast, from 1 to 21. */
function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/**
 * A colour for the outline of a status mark on a card. Colours that fade into
 * the card, e.g. brown on a dark one, are moved towards the text colour.
 */
export function outlineColor(
  color: string,
  { card, text }: ColorTokens,
): string {
  if (!(contrast(color, card) < MIN_SHAPE_CONTRAST)) return color;
  return mixColors(text, color, 0.35);
}

/** White or black, for a mark on top of any colour. */
export function markColorOn(color: string): string {
  return contrast(color, "#ffffff") < MIN_SHAPE_CONTRAST
    ? "#000000"
    : "#ffffff";
}
