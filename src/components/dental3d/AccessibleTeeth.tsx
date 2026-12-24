import React, { memo } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { TOOTH_POSITIONS } from "../../toothPositions";
import type { ToothId } from "../../types";

const SIZE_PCT = 9;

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
      {TOOTH_POSITIONS.map(({ id, x, y }) => (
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
              left: `${x - SIZE_PCT / 2}%`,
              top: `${y - SIZE_PCT / 2}%`,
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
    width: `${SIZE_PCT}%`,
    height: `${SIZE_PCT}%`,
  },
});
