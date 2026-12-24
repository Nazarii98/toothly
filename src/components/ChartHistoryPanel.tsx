import React, { useCallback, useEffect, useMemo } from "react";
import {
  AccessibilityInfo,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import {
  getDayChanges,
  limitDayChanges,
  type ChartHistory,
} from "../chartHistory";
import { useAppTheme } from "../theme";
import { formatLongDate } from "../utils/recordForm";
import { FadeIn } from "./ChartHistoryMotion";
import { ChartHistoryTimeline } from "./ChartHistoryTimeline";

/** The slot under the chart has a fixed height, so its text grows only so far. */
const MAX_FONT_SCALE = 1.3;
const PANEL_HEIGHT = 120;
const MAX_TEETH_SHOWN = 4;
/** Custom statuses can have long names, which would push the others out. */
const MAX_LABEL_LENGTH = 20;

type Props = {
  history: ChartHistory;
  statusLabels: Record<string, string>;
  /** Solid status colours, the same as in the legend. */
  statusColors: Record<string, string>;
  /** Index of the viewed day, or null for today. */
  dayIndex: number | null;
  onChangeDay: (index: number | null) => void;
};

/**
 * Takes the same height whatever it shows: the chart above gets the rest of the
 * screen and would be resized otherwise.
 */
export function useHistoryPanelHeight(): number {
  const { fontScale } = useWindowDimensions();
  return Math.round(
    PANEL_HEIGHT * Math.min(Math.max(fontScale, 1), MAX_FONT_SCALE),
  );
}

export function ChartHistoryPanel({
  history,
  statusLabels,
  statusColors,
  dayIndex,
  onChangeDay,
}: Props) {
  const { t, i18n } = useTranslation();
  const { colors } = useAppTheme();
  const { days } = history;
  const lastIndex = days.length - 1;

  const describeDay = useCallback(
    (index: number, full: boolean) => {
      const { shown, hiddenCount } = limitDayChanges(
        getDayChanges(history, days[index]),
        full ? Infinity : MAX_TEETH_SHOWN,
      );
      const parts = shown.map(({ status, teeth }) => {
        const label = statusLabels[status] ?? t("statuses.deletedStatus");
        return {
          key: status,
          color: statusColors[status] ?? "#999",
          text: t(
            teeth.length > 1 ? "chart.teethChange" : "chart.toothChange",
            {
              teeth: teeth.join(", "),
              status:
                full || label.length <= MAX_LABEL_LENGTH
                  ? label
                  : `${label.slice(0, MAX_LABEL_LENGTH - 1).trimEnd()}…`,
            },
          ),
        };
      });
      const more =
        hiddenCount > 0 ? t("chart.moreTeeth", { n: hiddenCount }) : "";
      return { parts, more };
    },
    [history, days, statusLabels, statusColors, t],
  );
  const speakDay = (index: number) =>
    describeDay(index, true)
      .parts.map((part) => part.text)
      .join("; ");

  const longDates = useMemo(
    () => days.map((day) => formatLongDate(new Date(day), i18n.language, t)),
    [days, i18n.language, t],
  );

  const title =
    dayIndex === null
      ? ""
      : t("chart.viewingPast", { date: longDates[dayIndex] });
  const spoken = dayIndex === null ? "" : `${title}. ${speakDay(dayIndex)}`;

  // The chart changes far from the control that was used, so say what is shown.
  useEffect(() => {
    if (spoken) AccessibilityInfo.announceForAccessibility(spoken);
  }, [spoken]);

  // One line of text rather than a row of views, so that it is cut only once.
  const renderChanges = (index: number, lines: number) => {
    const { parts, more } = describeDay(index, false);
    return (
      <Text
        style={[styles.changes, { color: colors.text }]}
        numberOfLines={lines}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        accessibilityLabel={speakDay(index)}
      >
        {parts.map((part, i) => (
          <Text key={part.key}>
            {i > 0 && "    "}
            <Text style={[styles.dot, { color: part.color }]}>{"●  "}</Text>
            {part.text}
          </Text>
        ))}
        {more !== "" && (
          <Text style={{ color: colors.textSecondary }}>{`    ${more}`}</Text>
        )}
      </Text>
    );
  };

  const cardStyle = [
    styles.card,
    { backgroundColor: colors.card, shadowColor: colors.shadow },
  ];

  if (dayIndex === null) {
    const lastChange = t("chart.lastChange", { date: longDates[lastIndex] });
    const icon = (
      <View style={[styles.entryIcon, { backgroundColor: colors.accentBg }]}>
        <Ionicons name="time-outline" size={22} color={colors.accent} />
      </View>
    );
    // With a single day there is nothing earlier to go back to.
    if (days.length < 2) {
      return (
        <View style={[cardStyle, styles.entry]}>
          {icon}
          <View style={styles.entryText}>
            <Text
              style={[styles.entrySubtitle, { color: colors.textSecondary }]}
              numberOfLines={1}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
            >
              {lastChange}
            </Text>
            {renderChanges(lastIndex, 2)}
          </View>
        </View>
      );
    }
    return (
      <FadeIn>
        <Pressable
          onPress={() => onChangeDay(lastIndex)}
          accessibilityRole="button"
          accessibilityLabel={`${t("chart.viewHistory")}. ${lastChange}`}
          style={({ pressed }) => [
            cardStyle,
            styles.entry,
            pressed && styles.pressed,
          ]}
        >
          {icon}
          <View style={styles.entryText}>
            <Text
              style={[styles.entryTitle, { color: colors.text }]}
              numberOfLines={2}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
            >
              {t("chart.viewHistory")}
            </Text>
            <Text
              style={[styles.entrySubtitle, { color: colors.textSecondary }]}
              numberOfLines={1}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
            >
              {lastChange}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.chevron} />
        </Pressable>
      </FadeIn>
    );
  }

  return (
    <FadeIn style={[cardStyle, styles.past]}>
      <View style={styles.header}>
        {/* Steps through the days with a swipe up or down in a screen reader,
          instead of going over every chip. */}
        <View
          style={styles.title}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={title}
          accessibilityActions={[
            { name: "increment", label: t("chart.nextDate") },
            { name: "decrement", label: t("chart.previousDate") },
          ]}
          onAccessibilityAction={({ nativeEvent }) => {
            const next =
              dayIndex + (nativeEvent.actionName === "increment" ? 1 : -1);
            if (next >= 0 && next <= lastIndex) onChangeDay(next);
          }}
        >
          <Ionicons name="time-outline" size={18} color={colors.accent} />
          <Text
            style={[styles.titleText, { color: colors.accent }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            {title}
          </Text>
        </View>
        <Pressable
          onPress={() => onChangeDay(null)}
          hitSlop={{ top: 10, bottom: 6, left: 12, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel={t("common.close")}
          style={({ pressed }) => [
            styles.close,
            { backgroundColor: colors.accentBg },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="close" size={18} color={colors.accent} />
        </Pressable>
      </View>

      <ChartHistoryTimeline
        days={days}
        longDates={longDates}
        index={dayIndex}
        maxFontScale={MAX_FONT_SCALE}
        onChange={onChangeDay}
      />

      <View style={styles.footer}>
        <FadeIn key={days[dayIndex]}>{renderChanges(dayIndex, 2)}</FadeIn>
      </View>
    </FadeIn>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  // The same surface as the hint card below.
  card: {
    marginHorizontal: 16,
    borderRadius: 14,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  entry: {
    minHeight: 64,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  entryIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  entryText: { flex: 1, gap: 2 },
  entryTitle: { fontSize: 15, lineHeight: 19, fontWeight: "600" },
  entrySubtitle: { fontSize: 13, lineHeight: 17 },
  past: { flex: 1, paddingTop: 9, paddingBottom: 8 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingLeft: 14,
    paddingRight: 10,
  },
  title: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  titleText: { flex: 1, fontSize: 16, lineHeight: 20, fontWeight: "700" },
  close: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  footer: { flex: 1, justifyContent: "center", paddingHorizontal: 14 },
  changes: { fontSize: 13, lineHeight: 17, fontWeight: "600" },
  dot: { fontSize: 10 },
});
