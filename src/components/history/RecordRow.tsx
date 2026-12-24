import React, { memo } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { cardSurface, useAppTheme } from "../../theme";
import type { HistoryItem } from "../../utils/historyItems";
import type { RecordSummary } from "../../utils/toothRecords";
import { StatusDot } from "../StatusDot";

const TITLE_LINE = 20;
/** The badge has a fixed size, so its number grows only so far. */
const BADGE_FONT_SCALE = 1.3;
/** With larger text the date needs a line of its own. */
const STACK_FONT_SCALE = 1.3;

type Props = RecordSummary & {
  item: HistoryItem;
  date: string;
  /** Email, when somebody else made the record. */
  author?: string;
  /** Off on the screen of one tooth, where all records are about it. */
  showPlace?: boolean;
  onPress: (item: HistoryItem) => void;
};

/** A record, the same on every screen. */
export const RecordRow = memo(function RecordRow({
  item,
  title,
  color,
  detail,
  notes,
  date,
  author,
  showPlace = true,
  onPress,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { fontScale } = useWindowDimensions();
  const toothId = item.type === "tooth" ? item.toothId : undefined;
  const place = toothId
    ? t(`toothNames.${toothId[1]}`)
    : t("history.wholeMouth");
  const stacked = fontScale > STACK_FONT_SCALE;

  const dateText = (
    <Text style={[styles.date, { color: colors.textTertiary }]}>{date}</Text>
  );

  return (
    <Pressable
      style={({ pressed }) => [
        styles.row,
        cardSurface(colors),
        pressed && styles.pressed,
      ]}
      onPress={() => onPress(item)}
      accessibilityRole="button"
      accessibilityLabel={[
        showPlace && toothId && t("tooth.title", { id: toothId }),
        showPlace && place,
        color ? `${t("chart.status")}: ${title}` : title,
        detail,
        notes,
        author,
        date,
      ]
        .filter(Boolean)
        .join(", ")}
    >
      {showPlace && (
        <View
          style={[
            styles.badge,
            { backgroundColor: toothId ? colors.accent : colors.accentBg },
          ]}
        >
          {toothId ? (
            <Text
              style={[styles.badgeText, { color: colors.onAccent }]}
              maxFontSizeMultiplier={BADGE_FONT_SCALE}
            >
              {toothId}
            </Text>
          ) : (
            <Ionicons name="medical-outline" size={18} color={colors.accent} />
          )}
        </View>
      )}
      {/* The badge already marks a whole-mouth procedure. */}
      {toothId && (
        <View style={[styles.mark, { height: TITLE_LINE * fontScale }]}>
          {color ? (
            <StatusDot color={color} />
          ) : (
            <Ionicons
              name="document-text-outline"
              size={16}
              color={colors.textTertiary}
            />
          )}
        </View>
      )}
      <View style={styles.content}>
        <View style={!stacked && styles.titleLine}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          {dateText}
        </View>
        {showPlace && (
          <Text style={[styles.small, { color: colors.textTertiary }]}>
            {place}
          </Text>
        )}
        {[detail, notes].map((text, i) =>
          text ? (
            <Text
              key={i}
              style={[styles.text, { color: colors.textSecondary }]}
              numberOfLines={2}
            >
              {text}
            </Text>
          ) : null,
        )}
        {author && (
          <Text
            style={[styles.small, { color: colors.textTertiary }]}
            numberOfLines={1}
          >
            {author}
          </Text>
        )}
      </View>
      <Ionicons
        name="chevron-forward"
        size={16}
        color={colors.chevron}
        style={styles.chevron}
      />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginBottom: 8,
  },
  pressed: { opacity: 0.6 },
  badge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontSize: 12, fontWeight: "700" },
  mark: { width: 16, alignItems: "center", justifyContent: "center" },
  content: { flex: 1, gap: 2 },
  titleLine: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  title: {
    flexGrow: 1,
    flexShrink: 1,
    fontSize: 15,
    lineHeight: TITLE_LINE,
    fontWeight: "600",
  },
  date: { fontSize: 12, lineHeight: 16 },
  text: { fontSize: 13, lineHeight: 18 },
  small: { fontSize: 12, lineHeight: 16 },
  chevron: { alignSelf: "center" },
});
