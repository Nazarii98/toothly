import React, { Children } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { cardSurface, useAppTheme, rounded } from "../../theme";

const ROW_PADDING = 16;
const ICON_SIZE = 22;
const ICON_GAP = 14;
/** With larger text the value goes below the label. */
const STACK_FONT_SCALE = 1.3;

/** Rows that belong together, on one card. */
export function SettingsSection({ children }: { children: React.ReactNode }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.card, cardSurface(colors)]}>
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
  );
}

type RowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  /** What is chosen now. */
  value?: string;
  /** Without a handler the row only shows information. */
  onPress?: () => void;
  /** "screen" opens something in the app, "link" leaves it, "action" acts at
   * once. */
  kind?: "screen" | "link" | "action";
  destructive?: boolean;
};

export function SettingsRow({
  icon,
  label,
  value,
  onPress,
  kind = "screen",
  destructive = false,
}: RowProps) {
  const { colors } = useAppTheme();
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale > STACK_FONT_SCALE;
  return (
    <Pressable
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: colors.statusOptionBg },
      ]}
      onPress={onPress}
      disabled={!onPress}
      accessible
      accessibilityRole={
        !onPress ? "text" : kind === "link" ? "link" : "button"
      }
      accessibilityState={{ disabled: false }}
      accessibilityLabel={value ? `${label}, ${value}` : label}
    >
      <Ionicons
        name={icon}
        size={ICON_SIZE}
        color={destructive ? colors.destructive : colors.accent}
      />
      <View style={[styles.body, !stacked && styles.bodyInline]}>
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
            style={[
              styles.value,
              !stacked && styles.valueInline,
              { color: colors.textSecondary },
            ]}
            numberOfLines={1}
            ellipsizeMode="middle"
          >
            {value}
          </Text>
        )}
      </View>
      {onPress && kind !== "action" && (
        <Ionicons
          name={kind === "link" ? "open-outline" : "chevron-forward"}
          size={16}
          color={colors.chevron}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { ...rounded(20), overflow: "hidden", marginBottom: 16 },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: ROW_PADDING + ICON_SIZE + ICON_GAP,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: ICON_GAP,
    minHeight: 54,
    paddingVertical: 14,
    paddingHorizontal: ROW_PADDING,
  },
  body: { flex: 1, gap: 2 },
  bodyInline: { flexDirection: "row", alignItems: "center", gap: 12 },
  label: { fontSize: 16, fontWeight: "500" },
  value: { fontSize: 15 },
  valueInline: { flex: 1, textAlign: "right" },
});
