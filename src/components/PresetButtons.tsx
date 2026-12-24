import React, { memo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useAppTheme } from "../theme";
import type { PresetName } from "./dental3d/engine/pose";

/** Jaw outlines on a 24x24 grid, as seen in the matching view. */
const ICONS: Record<PresetName, string> = {
  both: "M6 10.5C6 5 8.5 3 12 3s6 2 6 7.500M6 13.500C6 19 8.500 21 12 21s6-2 6-7.500",
  upper: "M5 18C5 9.500 7.500 6 12 6s7 3.500 7 12",
  lower: "M5 6C5 14.500 7.500 18 12 18s7-3.500 7-12",
  front: "M3 8.500C6 17.500 18 17.500 21 8.500C15 11.200 9 11.200 3 8.500Z",
};

const EDGE = 14;

/** The bottom corners are the only places the arches leave free in every view. */
const CORNERS = [
  { side: "left", presets: ["front", "both"] },
  { side: "right", presets: ["upper", "lower"] },
] as const;

type Props = {
  /** The chart is flat and has no front view. */
  flat?: boolean;
  /** Stays on while the model is turned by hand: it is still the same view. */
  active: PresetName;
  onSelect: (preset: PresetName) => void;
};

/**
 * Shortcuts to views that are slow to reach by dragging. Hidden from screen
 * readers, which get every tooth as a button whatever the camera shows.
 */
export const PresetButtons = memo(function PresetButtons({
  flat = false,
  active,
  onSelect,
}: Props) {
  const { colors } = useAppTheme();
  return CORNERS.map(({ side, presets }) => (
    <View
      key={side}
      style={[styles.corner, { [side]: EDGE }]}
      pointerEvents="box-none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {presets.map((preset) =>
        flat && preset === "front" ? null : (
          <Pressable
            key={preset}
            testID={`chart-${preset}`}
            onPress={() => onSelect(preset)}
            hitSlop={4}
            style={({ pressed }) => [
              styles.button,
              preset === active
                ? { backgroundColor: colors.accent, borderColor: colors.accent }
                : { backgroundColor: colors.card, borderColor: colors.border },
              pressed && styles.pressed,
            ]}
          >
            <Svg width={20} height={20} viewBox="0 0 24 24">
              <Path
                d={ICONS[preset]}
                stroke={preset === active ? colors.onAccent : colors.accent}
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </Svg>
          </Pressable>
        ),
      )}
    </View>
  ));
});

const styles = StyleSheet.create({
  corner: {
    position: "absolute",
    bottom: EDGE,
    gap: 8,
  },
  button: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.6,
  },
});
