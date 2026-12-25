import React, { memo } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { ToothId } from "../types";
import { ADULT_CHART, type ChartModel } from "./chart2d/chartModel";
import { CHART_HEIGHT, CHART_WIDTH } from "./chart2d/geometry";

const percent = (value: number, whole: number) =>
  `${(value / whole) * 100}%` as const;

type Props = {
  /** All 32 teeth unless given. */
  chart?: ChartModel;
  /** Spoken description of every tooth. */
  labels: Record<ToothId, string>;
  selectedTooth: ToothId | null;
  /** What a touch does, if not opening the tooth card. */
  touchHint?: string;
  onSelectTooth: (toothId: ToothId) => void;
};

/**
 * Invisible buttons for screen readers, which cannot see into the canvas. They
 * lie where the 2D chart has its teeth and let every touch through.
 */
export const AccessibleTeeth = memo(function AccessibleTeeth({
  chart = ADULT_CHART,
  labels,
  selectedTooth,
  touchHint,
  onSelectTooth,
}: Props) {
  const { t } = useTranslation();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {[...chart.upper.teeth, ...chart.lower.teeth].map(
        ({ id, box: [left, top, width, height] }) => (
          <View
            key={id}
            accessible
            accessibilityRole="button"
            accessibilityLabel={labels[id]}
            accessibilityHint={
              touchHint ??
              t(
                id === selectedTooth
                  ? "chart.closeToothHint"
                  : "chart.selectToothHint",
              )
            }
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
        ),
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  tooth: {
    position: "absolute",
  },
});
