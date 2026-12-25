import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { rounded, useAppTheme } from "../theme";

type Props = {
  label: string;
  /** Explains the choice in a second line. */
  description?: string;
  selected: boolean;
  onPress: () => void;
  /** An icon, a colour dot or a number before the label. */
  leading?: React.ReactNode;
  accessibilityLabel?: string;
};

/** One choice of a list in a `Sheet`. */
export function SheetOption({
  label,
  description,
  selected,
  onPress,
  leading,
  accessibilityLabel = description ? `${label}. ${description}` : label,
}: Props) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      style={({ pressed }) => [
        styles.option,
        selected && { backgroundColor: colors.accentBg },
        pressed && { backgroundColor: colors.statusOptionBg },
      ]}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={accessibilityLabel}
    >
      {leading}
      <View style={styles.texts}>
        <Text
          style={[
            styles.label,
            { color: colors.text },
            selected && styles.labelSelected,
          ]}
        >
          {label}
        </Text>
        {description && (
          <Text style={[styles.description, { color: colors.textSecondary }]}>
            {description}
          </Text>
        )}
      </View>
      {selected && (
        <Ionicons name="checkmark" size={22} color={colors.accent} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: {
    ...rounded(18),
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 52,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginHorizontal: 10,
    marginBottom: 2,
  },
  texts: { flex: 1, gap: 2 },
  label: { fontSize: 16 },
  labelSelected: { fontWeight: "600" },
  description: { fontSize: 14, lineHeight: 19 },
});
