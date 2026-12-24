import React, { memo, useEffect, useMemo, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useAppTheme } from "../theme";
import type { ToothId } from "../types";
import { useReduceMotion } from "./ChartHistoryMotion";
import {
  ARROW_LENGTH,
  arrowTip,
  type ToothShape,
  TOOTH_SHAPES,
} from "./chart2d/geometry";

const ARROW_WIDTH = ARROW_LENGTH * 0.64;
/** Points up, with the tip at the top of a 32 x 50 box. */
const ARROW_PATH =
  "M16 4 L27 18 Q28 20.5 25.5 20.5 L19.4 20.5 L17.6 44 Q16 47 14.4 44 L12.6 20.5 L6.5 20.5 Q4 20.5 5 18 Z";

type Props = {
  teeth: ToothId[];
  /** Points per unit of the chart's canvas. */
  unit: number;
};

let lastRun = 0;

/** Arrows from the numbers of the given teeth to their crowns. */
export const ToothArrows = memo(function ToothArrows(props: Props) {
  // A new list is a new day: the arrows start over with their own animation,
  // which is safer than rewinding one that may still be running.
  const run = useMemo(() => ++lastRun, [props.teeth]);
  return <Arrows key={run} {...props} />;
});

function Arrows({ teeth, unit }: Props) {
  const { colors } = useAppTheme();
  const still = useReduceMotion();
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

  const width = ARROW_WIDTH * unit;
  const length = ARROW_LENGTH * unit;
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
          outputRange: [length * 0.45, 0],
        }),
      },
    ],
  };

  const place = (tooth: ToothShape) => {
    const [x, y] = arrowTip(tooth);
    const [dx, dy] = tooth.outward;
    return {
      width,
      height: length,
      // Rotation is around the middle of the arrow, not its tip.
      left: x * unit + (dx * length) / 2 - width / 2,
      top: y * unit + (dy * length) / 2 - length / 2,
      transform: [{ rotate: `${Math.atan2(-dx, dy)}rad` }],
    };
  };

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {TOOTH_SHAPES.filter((tooth) => teeth.includes(tooth.id)).map((tooth) => (
        <View key={tooth.id} style={[styles.arrow, place(tooth)]}>
          <Animated.View style={motion}>
            <Svg width={width} height={length} viewBox="0 0 32 50">
              {/* The outline keeps the arrow visible on any status colour. */}
              <Path
                d={ARROW_PATH}
                fill={colors.accent}
                stroke={colors.bg}
                strokeWidth={6}
                strokeLinejoin="round"
              />
              <Path d={ARROW_PATH} fill={colors.accent} />
            </Svg>
          </Animated.View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  arrow: { position: "absolute" },
});
