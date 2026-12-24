import React, { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "../../theme";
import type { HistoryItem } from "../../utils/historyItems";

type Props = {
  item: HistoryItem;
  title: string;
  date: string;
  onPress: (item: HistoryItem) => void;
};

/** Compact record row under the calendar. */
export const HistoryRow = memo(function HistoryRow({
  item,
  title,
  date,
  onPress,
}: Props) {
  const { colors } = useAppTheme();
  const isGlobal = item.type === "global";
  return (
    <Pressable
      style={[styles.row, { backgroundColor: colors.card }]}
      onPress={() => onPress(item)}
      accessibilityRole="button"
      accessibilityLabel={[isGlobal ? "" : item.toothId, title, date]
        .filter(Boolean)
        .join(", ")}
    >
      <View
        style={[
          styles.badge,
          { backgroundColor: isGlobal ? colors.textSecondary : colors.accent },
        ]}
      >
        <Text
          style={[
            styles.badgeText,
            { color: isGlobal ? colors.bg : colors.onAccent },
          ]}
        >
          {isGlobal ? "GP" : item.toothId}
        </Text>
      </View>
      <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
        {title}
      </Text>
      <Text style={[styles.date, { color: colors.textTertiary }]}>{date}</Text>
      <Ionicons name="chevron-forward" size={16} color={colors.chevron} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 50,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    marginBottom: 6,
    gap: 10,
  },
  badge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontSize: 10, fontWeight: "700" },
  title: { flex: 1, fontSize: 14, fontWeight: "500" },
  date: { fontSize: 12 },
});
