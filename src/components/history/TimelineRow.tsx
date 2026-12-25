import React from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../../theme";
import type { HistoryItem } from "../../utils/historyItems";
import type { RecordSummary } from "../../utils/toothRecords";
import { StatusDot } from "../StatusDot";
import { RecordDetails } from "./RecordDetails";

const PADDING_VERTICAL = 11;
const DATE_LINE = 18;
const DOT_SIZE = 14;

type Props = RecordSummary & {
  item: HistoryItem;
  date: string;
  author?: string;
  /** The line of time starts at the first record and ends at the last. */
  isFirst: boolean;
  isLast: boolean;
  onPress: (item: HistoryItem) => void;
};

/** A record on the timeline of one tooth; the rows share a card. */
export function TimelineRow({
  item,
  title,
  color,
  detail,
  notes,
  date,
  author,
  isFirst,
  isLast,
  onPress,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { fontScale } = useWindowDimensions();
  // The dot stands level with the date.
  const dotCenter = PADDING_VERTICAL + (DATE_LINE * fontScale) / 2;

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={() => onPress(item)}
      accessibilityRole="button"
      accessibilityLabel={[
        date,
        color ? `${t("chart.status")}: ${title}` : title,
        detail,
        notes,
        author,
      ]
        .filter(Boolean)
        .join(", ")}
    >
      <View style={styles.rail}>
        {!(isFirst && isLast) && (
          <View
            style={[
              styles.line,
              { backgroundColor: colors.border, top: isFirst ? dotCenter : 0 },
              isLast ? { height: dotCenter } : { bottom: 0 },
            ]}
          />
        )}
        <StatusDot
          color={color}
          size={DOT_SIZE}
          style={[
            { marginTop: dotCenter - DOT_SIZE / 2 },
            // Hides the line inside an empty ring.
            !color && { backgroundColor: colors.card },
          ]}
        />
      </View>
      <View style={styles.content}>
        <Text style={[styles.date, { color: colors.textSecondary }]}>
          {date}
        </Text>
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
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
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12, paddingHorizontal: 16 },
  pressed: { opacity: 0.6 },
  rail: { width: DOT_SIZE, alignItems: "center" },
  line: { position: "absolute", width: 2 },
  content: { flex: 1, gap: 2, paddingVertical: PADDING_VERTICAL },
  date: { fontSize: 13, lineHeight: DATE_LINE },
  title: { fontSize: 16, lineHeight: 21, fontWeight: "600" },
  chevron: { alignSelf: "center" },
});
