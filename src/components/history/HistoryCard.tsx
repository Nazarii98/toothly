import React, { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../../theme";
import { formatTime, type HistoryItem } from "../../utils/historyItems";

type Props = {
  item: HistoryItem;
  title: string;
  /** Category of a global procedure. */
  typeLabel?: string;
  onPress: (item: HistoryItem) => void;
};

/** Detailed record card of the history list. */
export const HistoryCard = memo(function HistoryCard({
  item,
  title,
  typeLabel,
  onPress,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const isGlobal = item.type === "global";
  const subtitle = isGlobal
    ? typeLabel
    : [
        t(`toothNames.${item.toothId[1]}`),
        t(`quadrantLabels.${item.toothId[0]}`),
      ].join(" · ");
  // Old records could have their own title in addition to the category.
  const ownTitle = item.data.title !== title ? item.data.title : undefined;

  return (
    <Pressable
      style={[
        styles.card,
        {
          backgroundColor: isGlobal ? colors.cardSecondary : colors.card,
          borderColor: colors.border,
        },
      ]}
      onPress={() => onPress(item)}
      accessibilityRole="button"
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
      <View style={styles.content}>
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        {!!subtitle && subtitle !== title && (
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {subtitle}
          </Text>
        )}
        {[ownTitle, item.data.notes].map((text, i) =>
          text ? (
            <Text
              key={i}
              style={[styles.notes, { color: colors.textSecondary }]}
              numberOfLines={2}
            >
              {text}
            </Text>
          ) : null,
        )}
      </View>
      <Text style={[styles.time, { color: colors.textTertiary }]}>
        {formatTime(item.time)}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
  },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  badgeText: { fontSize: 12, fontWeight: "700" },
  content: { flex: 1 },
  title: { fontSize: 16, fontWeight: "600" },
  subtitle: { fontSize: 12, marginTop: 2 },
  notes: { fontSize: 13, marginTop: 6 },
  time: { fontSize: 12 },
});
