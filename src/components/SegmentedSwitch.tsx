import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAppTheme, rounded } from "../theme";
import type { SegmentedSwitchProps } from "./SegmentedSwitch.types";

/** Android and web version; iOS uses a SwiftUI glass picker (.ios.tsx). */
export function SegmentedSwitch({
  options,
  selectedIndex,
  onSelect,
  label,
  width,
}: SegmentedSwitchProps) {
  const { colors } = useAppTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[
        styles.switch,
        { width, backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      {options.map((option, i) => {
        const selected = i === selectedIndex;
        return (
          <Pressable
            key={option}
            onPress={() => onSelect(i)}
            hitSlop={{ top: 4, bottom: 4 }}
            accessibilityRole="radio"
            accessibilityLabel={option}
            accessibilityState={{ checked: selected }}
            style={({ pressed }) => [
              styles.segment,
              selected && { backgroundColor: colors.accent },
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                { color: selected ? colors.onAccent : colors.text },
              ]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.3}
            >
              {option}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  switch: {
    height: 44,
    ...rounded(22),
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "center",
    padding: 4,
  },
  segment: {
    flex: 1,
    height: "100%",
    ...rounded(18),
    alignItems: "center",
    justifyContent: "center",
  },
  segmentText: {
    fontSize: 15,
    fontWeight: "600",
  },
  pressed: {
    opacity: 0.6,
  },
});
