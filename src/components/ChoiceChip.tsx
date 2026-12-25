import React from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { useAppTheme, rounded } from "../theme";
import { StatusDot } from "./StatusDot";

type Props = {
  label: string;
  /** Colour of the dot before the label, for states of a tooth. */
  color?: string;
  checked: boolean;
  disabled?: boolean;
  /** For a row of fixed height: the label stays on one line and grows only so far. */
  maxFontScale?: number;
  /** When the label alone does not say enough. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  onPress: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
};

/** One of several choices, filled when chosen. Belongs in a "radiogroup". */
export function ChoiceChip({
  label,
  color,
  checked,
  disabled = false,
  maxFontScale,
  accessibilityLabel = label,
  accessibilityHint,
  onPress,
  onLayout,
}: Props) {
  const { colors } = useAppTheme();
  const singleLine = maxFontScale !== undefined;
  return (
    <Pressable
      onPress={onPress}
      onLayout={onLayout}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked, disabled }}
      accessibilityHint={accessibilityHint}
      style={styles.touch}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.chip,
            singleLine && styles.singleLine,
            {
              backgroundColor: checked ? colors.accent : colors.statusOptionBg,
            },
            pressed && styles.pressed,
          ]}
        >
          {color && (
            <StatusDot
              color={color}
              // Keeps the dot apart from an accent of a similar colour.
              ring={checked ? colors.onAccent : undefined}
            />
          )}
          <Text
            style={[
              styles.label,
              { color: checked ? colors.onAccent : colors.text },
              checked && styles.labelChecked,
            ]}
            numberOfLines={singleLine ? 1 : undefined}
            maxFontSizeMultiplier={maxFontScale}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The pill is smaller than the touch area, which also spaces wrapped rows.
  touch: {
    justifyContent: "center",
    minHeight: 44,
    minWidth: 44,
    maxWidth: "100%",
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    minHeight: 34,
    marginVertical: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    ...rounded(18),
  },
  singleLine: { maxWidth: 230 },
  label: { flexShrink: 1, fontSize: 14, fontWeight: "500" },
  labelChecked: { fontWeight: "700" },
  pressed: { opacity: 0.6 },
});
