import React, { memo } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { ToothId } from "../types";
import { CHART_HEIGHT, CHART_WIDTH, TOOTH_SHAPES } from "./chart2d/geometry";

const percent = (value: number, whole: number) =>
  `${(value / whole) * 100}%` as const;

type Props = {
  /** Spoken description of every tooth. */
  labels: Record<ToothId, string>;
  selectedTooth: ToothId | null;
  onSelectTooth: (toothId: ToothId) => void;
};

/**
 * Invisible buttons for screen readers, which cannot see into the canvas. They
 * lie where the 2D chart has its teeth and let every touch through.
 */
export const AccessibleTeeth = memo(function AccessibleTeeth({
  labels,
  selectedTooth,
  onSelectTooth,
}: Props) {
  const { t } = useTranslation();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {TOOTH_SHAPES.map(({ id, box: [left, top, width, height] }) => (
        <View
          key={id}
          accessible
          accessibilityRole="button"
          accessibilityLabel={labels[id]}
          accessibilityHint={t(
            id === selectedTooth
              ? "chart.closeToothHint"
              : "chart.selectToothHint",
          )}
          accessibilityState={{ selected: id === selectedTooth }}
          accessibilityActions={[{ name: "activate" }]}
          onAccessibilityAction={() => onSelectTooth(id)}
          style={[
            styles.tooth,
            {
              left: percent(left, CHART_WIDTH),
              top: percent(top, CHART_HEIGHT),
              width: percent(width, CHART_WIDTH),
              height: percent(height, CHART_HEIGHT),
            },
          ]}
        />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  tooth: {
    position: "absolute",
  },
});
