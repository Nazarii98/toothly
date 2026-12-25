import React, { memo } from "react";
import Svg, { G, Path } from "react-native-svg";
import { useAppTheme } from "../../theme";
import type { ToothId } from "../../types";
import {
  BADGE_HALO_RADIUS,
  BADGE_RADIUS,
  BADGE_STROKE,
  badgeReach,
  layOut,
  NUMBER_HALO,
  NUMBER_STROKE,
} from "../chartNumbers";
import { numberPosition, type ToothShape } from "./geometry";

/** Room around the canvas for numbers that arrows have pushed outwards. */
const PADDING = 32;

/** The digits as one path, one unit tall around the origin. */
const toPath = (id: ToothId) =>
  layOut(id)
    .map(
      (stroke) =>
        `M${stroke.map(([x, y]) => `${x.toFixed(3)} ${(-y).toFixed(3)}`).join("L")}`,
    )
    .join("");
const paths = new Map<ToothId, string>();
const pathOf = (id: ToothId) => {
  const path = paths.get(id) ?? toPath(id);
  paths.set(id, path);
  return path;
};

type Props = {
  teeth: ToothShape[];
  /** Teeth with an arrow between them and their number. */
  marked: ToothShape[];
  selected?: ToothId;
  /** Points per unit of the chart's canvas. */
  unit: number;
  /** Height of a digit in points. */
  size: number;
  /** Size of the canvas in points. */
  width: number;
  height: number;
};

/** Tooth numbers, drawn with the same strokes as those of the 3D chart. */
export const ToothNumbers = memo(function ToothNumbers({
  teeth,
  marked,
  selected,
  unit,
  size,
  width,
  height,
}: Props) {
  const { colors } = useAppTheme();
  return (
    <Svg
      style={{ position: "absolute", left: -PADDING, top: -PADDING }}
      width={width + 2 * PADDING}
      height={height + 2 * PADDING}
      pointerEvents="none"
    >
      {teeth.map((tooth) => {
        const { id } = tooth;
        const hasArrow = marked.includes(tooth);
        const badge = hasArrow || id === selected;
        if (tooth.empty && !badge) return null;
        const [x, y] = numberPosition(tooth, hasArrow);
        const reach = badgeReach(id);
        const pill = `M${-reach} 0H${reach}`;
        const digits = pathOf(id);
        return (
          <G
            key={id}
            transform={`translate(${x * unit + PADDING} ${y * unit + PADDING}) scale(${size})`}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {badge ? (
              <>
                <Path
                  d={pill}
                  stroke={colors.bg}
                  strokeWidth={2 * BADGE_HALO_RADIUS}
                />
                <Path
                  d={pill}
                  stroke={colors.accent}
                  strokeWidth={2 * BADGE_RADIUS}
                />
              </>
            ) : (
              <Path
                d={digits}
                stroke={colors.bg}
                strokeWidth={NUMBER_STROKE + 2 * NUMBER_HALO}
              />
            )}
            <Path
              d={digits}
              stroke={badge ? colors.onAccent : colors.text}
              strokeWidth={badge ? BADGE_STROKE : NUMBER_STROKE}
            />
          </G>
        );
      })}
    </Svg>
  );
});
