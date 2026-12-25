import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { rounded, useAppTheme } from "../theme";

type Props = {
  label: string;
  /** Shown while busy instead of the label. */
  busyLabel?: string;
  busy: boolean;
  disabled?: boolean;
  destructive?: boolean;
  onPress: () => void;
};

/** The main action of a `Sheet`. */
export function SheetButton({
  label,
  busyLabel = label,
  busy,
  disabled = false,
  destructive,
  onPress,
}: Props) {
  const { colors } = useAppTheme();
  const inactive = busy || disabled;
  return (
    <Pressable
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: destructive ? colors.destructive : colors.accent,
          opacity: inactive ? 0.6 : pressed ? 0.8 : 1,
        },
      ]}
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy }}
    >
      {busy && <ActivityIndicator size="small" color={colors.onAccent} />}
      <Text style={[styles.text, { color: colors.onAccent }]}>
        {busy ? busyLabel : label}
      </Text>
    </Pressable>
  );
}

/** A less important action, below the button. */
export function SheetLink({
  label,
  destructive,
  disabled = false,
  onPress,
}: Pick<Props, "label" | "destructive" | "disabled" | "onPress">) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      style={({ pressed }) => [
        styles.link,
        { opacity: disabled || pressed ? 0.6 : 1 },
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
    >
      <Text
        style={[
          styles.linkText,
          { color: destructive ? colors.destructive : colors.accent },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    ...rounded(18),
    minHeight: 52,
    paddingHorizontal: 16,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { fontSize: 17, fontWeight: "600" },
  link: {
    alignSelf: "center",
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 16,
    marginTop: 8,
  },
  linkText: { fontSize: 16, fontWeight: "600" },
});
