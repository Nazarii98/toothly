import React, { memo, useEffect, useMemo, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { TOOTH_POSITIONS, type ToothDef } from "../toothPositions";
import type { ToothId } from "../types";
import { useReduceMotion } from "./ChartHistoryMotion";

// All sizes below are in percent of the chart width, on both axes.
const ARROW_WIDTH = 6.4;
const ARROW_LENGTH = 10;
const TOOTH_GAP = 1;
const TOUCH_SIZE_PCT = 8;

/** Ellipses that follow the two dental arches; arrows run along their normals. */
const ARCH_CENTER_X = 50;
const ARCH_RADIUS_X = 31;
const ARCH_RADIUS_Y = 47;
const UPPER_CENTER_Y = 60;
const LOWER_CENTER_Y = 90;

export type ToothArrow = {
  id: ToothId;
  /** Where the tip rests, next to the inner edge of the tooth. */
  x: number;
  y: number;
  /** Unit vector from the inside of the arch to the tooth. */
  dx: number;
  dy: number;
};

function arrowFor(def: ToothDef, aspect: number): ToothArrow {
  const x = def.x;
  const y = def.y / aspect;
  const isUpper = def.id[0] === "1" || def.id[0] === "2";
  const nx = (x - ARCH_CENTER_X) / ARCH_RADIUS_X ** 2;
  const ny =
    (y - (isUpper ? UPPER_CENTER_Y : LOWER_CENTER_Y)) / ARCH_RADIUS_Y ** 2;
  // Front arrows are turned towards the midline less than the arch is, so that
  // they do not crowd together there.
  const normalX = nx / Math.hypot(nx, ny);
  const dx = normalX * (0.4 + 0.6 * Math.abs(normalX));
  const dy = Math.sign(ny) * Math.sqrt(1 - dx * dx);
  // Distance from the middle of the tooth to its edge in this direction.
  const halfWidth = (def.w ?? TOUCH_SIZE_PCT) / 2;
  const halfHeight = (def.h ?? TOUCH_SIZE_PCT) / aspect / 2;
  const edge = 1 / Math.hypot(dx / halfWidth, dy / halfHeight);
  const offset = edge + TOOTH_GAP;
  return { id: def.id, x: x - dx * offset, y: y - dy * offset, dx, dy };
}

/**
 * Arrows for the given teeth and one scale for all of them: neighbours lean
 * towards each other inside the arch, so a crowded group gets smaller arrows.
 */
export function getToothArrows(
  teeth: ToothId[],
  aspect: number,
): { arrows: ToothArrow[]; scale: number } {
  const marked = new Set(teeth);
  const arrows = TOOTH_POSITIONS.filter((def) => marked.has(def.id)).map(
    (def) => arrowFor(def, aspect),
  );
  let scale = 1;
  for (let i = 0; i < arrows.length; i++) {
    for (let j = i + 1; j < arrows.length; j++) {
      const a = arrows[i];
      const b = arrows[j];
      // Compared where the heads are widest.
      const back = ARROW_LENGTH * 0.4;
      const distance = Math.hypot(
        a.x - a.dx * back - (b.x - b.dx * back),
        a.y - a.dy * back - (b.y - b.dy * back),
      );
      scale = Math.min(scale, distance / (ARROW_WIDTH * 1.12));
    }
  }
  return { arrows, scale: Math.max(scale, 0.65) };
}

// Points up, with the tip at the top of a 32 x 50 box.
const ARROW_PATH =
  "M16 4 L27 18 Q28 20.5 25.5 20.5 L19.4 20.5 L17.6 44 Q16 47 14.4 44 L12.6 20.5 L6.5 20.5 Q4 20.5 5 18 Z";

type Props = {
  teeth: ToothId[];
  width: number;
  /** Width of the chart divided by its height. */
  aspect: number;
};

let lastRun = 0;

/** Points at teeth from inside the arch, where nothing else is drawn. */
export const ToothArrows = memo(function ToothArrows(props: Props) {
  // A new list is a new day: the arrows start over with their own animation,
  // which is safer than rewinding one that may still be running.
  const run = useMemo(() => ++lastRun, [props.teeth]);
  return <Arrows key={run} {...props} />;
});

function Arrows({ teeth, width, aspect }: Props) {
  const still = useReduceMotion();
  const { arrows, scale } = useMemo(
    () => getToothArrows(teeth, aspect),
    [teeth, aspect],
  );
  const [progress] = useState(() => new Animated.Value(still ? 1 : 0));

  useEffect(() => {
    if (still) {
      progress.setValue(1);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 620,
      easing: Easing.out(Easing.back(2.2)),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [still, progress]);

  const unit = width / 100;
  const arrowWidth = ARROW_WIDTH * scale * unit;
  const arrowLength = ARROW_LENGTH * scale * unit;
  const motion = {
    opacity: progress.interpolate({
      inputRange: [0, 0.5],
      outputRange: [0, 1],
      extrapolate: "clamp",
    }),
    // Along the arrow, because the view around it is already rotated.
    transform: [
      {
        translateY: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [arrowLength * 0.45, 0],
        }),
      },
    ],
  };

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {arrows.map(({ id, x, y, dx, dy }) => (
        <View
          key={id}
          style={{
            position: "absolute",
            width: arrowWidth,
            height: arrowLength,
            // Rotation is around the middle of the arrow, not its tip.
            left: x * unit - (dx * arrowLength) / 2 - arrowWidth / 2,
            top: y * unit - (dy * arrowLength) / 2 - arrowLength / 2,
            transform: [{ rotate: `${Math.atan2(dx, -dy)}rad` }],
          }}
        >
          <Animated.View style={motion}>
            <Svg width={arrowWidth} height={arrowLength} viewBox="0 0 32 50">
              {/* Two wide faint strokes make a soft shadow on both platforms. */}
              <Path
                d={ARROW_PATH}
                stroke="#5c1a1a"
                strokeOpacity={0.16}
                strokeWidth={7}
                strokeLinejoin="round"
              />
              <Path
                d={ARROW_PATH}
                fill="#fff"
                stroke="#5c1a1a"
                strokeOpacity={0.45}
                strokeWidth={2.5}
                strokeLinejoin="round"
              />
              <Path d={ARROW_PATH} fill="#fff" />
            </Svg>
          </Animated.View>
        </View>
      ))}
    </View>
  );
}
