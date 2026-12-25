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
import { cardSurface, useAppTheme, rounded } from "../../theme";
import type { HistoryItem } from "../../utils/historyItems";
import type { RecordSummary } from "../../utils/toothRecords";
import { markColorOn, outlineColor } from "../../utils/colors";
import { toothName } from "../../utils/teeth";
import { RecordDetails } from "./RecordDetails";

/** The badge has a fixed size, so its number grows only so far. */
const BADGE_FONT_SCALE = 1.3;
/** With larger text the date needs a line of its own. */
const STACK_FONT_SCALE = 1.3;

type Props = RecordSummary & {
  item: HistoryItem;
  date: string;
  /** Email, when somebody else made the record. */
  author?: string;
  onPress: (item: HistoryItem) => void;
};

/** A record in the history of the whole mouth. */
export const RecordRow = memo(function RecordRow({
  item,
  title,
  color,
  detail,
  notes,
  date,
  author,
  onPress,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { fontScale } = useWindowDimensions();
  const toothId = item.type === "tooth" ? item.toothId : undefined;
  const place = toothId ? toothName(toothId, t) : t("history.wholeMouth");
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
        toothId && t("tooth.title", { id: toothId }),
        place,
        color ? `${t("chart.status")}: ${title}` : title,
        detail,
        notes,
        author,
        date,
      ]
        .filter(Boolean)
        .join(", ")}
    >
      <View
        style={[
          styles.badge,
          // The status is the colour of the badge, as it is on the chart.
          color
            ? {
                backgroundColor: color,
                borderColor: outlineColor(color, colors),
              }
            : {
                backgroundColor: colors.accentBg,
                borderColor: colors.accentBg,
              },
        ]}
      >
        {toothId ? (
          <Text
            style={[
              styles.badgeText,
              { color: color ? markColorOn(color) : colors.accent },
            ]}
            maxFontSizeMultiplier={BADGE_FONT_SCALE}
          >
            {toothId}
          </Text>
        ) : (
          <Ionicons name="medical-outline" size={18} color={colors.accent} />
        )}
      </View>
      <View style={styles.content}>
        <View style={!stacked && styles.titleLine}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          {dateText}
        </View>
        <Text style={[styles.place, { color: colors.textTertiary }]}>
          {place}
        </Text>
        <RecordDetails detail={detail} notes={notes} author={author} />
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
    ...rounded(16),
    marginBottom: 8,
  },
  pressed: { opacity: 0.6 },
  badge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontSize: 13, fontWeight: "700" },
  content: { flex: 1, gap: 2 },
  titleLine: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  title: {
    flexGrow: 1,
    flexShrink: 1,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "600",
  },
  date: { fontSize: 12, lineHeight: 16 },
  place: { fontSize: 12, lineHeight: 16 },
  chevron: { alignSelf: "center" },
});
