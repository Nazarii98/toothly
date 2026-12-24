import React, { Children } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "../../theme";

export function SettingsSection({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  const { colors } = useAppTheme();
  return (
    <>
      {title && (
        <Text
          style={[styles.sectionLabel, { color: colors.textTertiary }]}
          accessibilityRole="header"
        >
          {title}
        </Text>
      )}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, shadowColor: colors.shadow },
        ]}
      >
        {Children.toArray(children).map((child, i) => (
          <React.Fragment key={i}>
            {i > 0 && (
              <View
                style={[styles.separator, { backgroundColor: colors.border }]}
              />
            )}
            {child}
          </React.Fragment>
        ))}
      </View>
    </>
  );
}

type RowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string;
  destructive?: boolean;
  /** Without a handler the row only shows information. */
  onPress?: () => void;
  role?: "button" | "link";
};

export function SettingsRow({
  icon,
  label,
  value,
  destructive,
  onPress,
  role = "button",
}: RowProps) {
  const { colors } = useAppTheme();
  const tint = destructive ? colors.destructive : colors.accent;
  return (
    <Pressable
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: colors.statusOptionBg },
      ]}
      onPress={onPress}
      disabled={!onPress}
      accessible
      accessibilityRole={onPress ? role : "text"}
      accessibilityState={{ disabled: false }}
      accessibilityLabel={value ? `${label}, ${value}` : label}
    >
      <View
        style={[
          styles.icon,
          {
            backgroundColor: destructive
              ? colors.destructive + "1f"
              : colors.accentBg,
          },
        ]}
      >
        <Ionicons name={icon} size={22} color={tint} />
      </View>
      <View style={styles.body}>
        <Text
          style={[
            styles.label,
            { color: destructive ? colors.destructive : colors.text },
          ]}
        >
          {label}
        </Text>
        {value && (
          <Text
            style={[styles.value, { color: colors.textTertiary }]}
            numberOfLines={1}
          >
            {value}
          </Text>
        )}
      </View>
      {onPress && !destructive && (
        <Ionicons name="chevron-forward" size={20} color={colors.chevron} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: 24,
    marginBottom: 10,
  },
  card: {
    borderRadius: 20,
    overflow: "hidden",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 70 },
  row: { flexDirection: "row", alignItems: "center", padding: 16 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  body: { flex: 1 },
  label: { fontSize: 17, fontWeight: "600" },
  value: { fontSize: 13, marginTop: 1 },
});
