import React, { useEffect, useMemo } from "react";
import {
  AccessibilityInfo,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import {
  getDayChanges,
  type ChartHistory,
  type DayChange,
} from "../chartHistory";
import { cardSurface, useAppTheme, rounded } from "../theme";
import { hexToRgba } from "../types";
import { outlineColor, UNKNOWN_COLOR } from "../utils/colors";
import { formatLongDate } from "../utils/recordForm";
import { FadeIn } from "./ChartHistoryMotion";
import { ChartHistoryTimeline } from "./ChartHistoryTimeline";
import { StatusDot } from "./StatusDot";

/** The slot under the chart has a fixed height, so its text grows only so far. */
const MAX_FONT_SCALE = 1.3;
const PANEL_HEIGHT = 138;

type Props = {
  history: ChartHistory;
  statusLabels: Record<string, string>;
  /** Solid status colours, the same on every screen. */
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

  const speakDay = (index: number) =>
    getDayChanges(history, days[index])
      .map(({ status, teeth }) =>
        t(teeth.length > 1 ? "chart.teethChange" : "chart.toothChange", {
          teeth: teeth.join(", "),
          status: statusLabels[status] ?? t("statuses.deletedStatus"),
        }),
      )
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

  const renderChanges = (index: number, centered: boolean) => (
    <DayChanges
      changes={getDayChanges(history, days[index])}
      spoken={speakDay(index)}
      statusLabels={statusLabels}
      statusColors={statusColors}
      centered={centered}
    />
  );

  const cardStyle = [styles.card, cardSurface(colors)];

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
            {renderChanges(lastIndex, false)}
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
          <View style={[styles.icon, { backgroundColor: colors.accentBg }]}>
            <Ionicons name="time-outline" size={19} color={colors.accent} />
          </View>
          <View style={styles.titleTexts}>
            <Text
              style={[styles.caption, { color: colors.textSecondary }]}
              numberOfLines={1}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
            >
              {t("chart.stateOn")}
            </Text>
            <Text
              style={[styles.date, { color: colors.text }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
            >
              {longDates[dayIndex]}
            </Text>
          </View>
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
        <FadeIn key={days[dayIndex]}>{renderChanges(dayIndex, true)}</FadeIn>
      </View>
    </FadeIn>
  );
}

/** One pill per status set that day; they scroll when there are many. */
function DayChanges({
  changes,
  spoken,
  statusLabels,
  statusColors,
  centered,
}: {
  changes: DayChange[];
  spoken: string;
  statusLabels: Record<string, string>;
  statusColors: Record<string, string>;
  /** In the middle of the card, with space at both ends when it scrolls. */
  centered: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      alwaysBounceHorizontal={false}
      style={styles.changes}
      contentContainerStyle={[
        styles.changesContent,
        centered && styles.changesCentered,
      ]}
    >
      <View
        style={styles.changesContent}
        accessible
        accessibilityLabel={spoken}
      >
        {changes.map(({ status, teeth }) => {
          const color = statusColors[status] ?? UNKNOWN_COLOR;
          return (
            <View
              key={status}
              style={[
                styles.change,
                {
                  backgroundColor: hexToRgba(color, 0.16),
                  borderColor: hexToRgba(outlineColor(color, colors), 0.45),
                },
              ]}
            >
              <StatusDot color={color} size={8} />
              <Text
                style={[styles.changeText, { color: colors.text }]}
                maxFontSizeMultiplier={MAX_FONT_SCALE}
              >
                <Text style={styles.changeTeeth}>{teeth.join(", ")}</Text>
                {`  ${statusLabels[status] ?? t("statuses.deletedStatus")}`}
              </Text>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  card: { marginHorizontal: 16, ...rounded(20) },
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
  past: { flex: 1, paddingTop: 10, paddingBottom: 12 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    marginBottom: 5,
  },
  title: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  icon: {
    width: 36,
    height: 36,
    ...rounded(12),
    alignItems: "center",
    justifyContent: "center",
  },
  titleTexts: { flex: 1 },
  caption: { fontSize: 12, lineHeight: 15 },
  date: { fontSize: 17, lineHeight: 21, fontWeight: "700" },
  close: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  footer: { flex: 1, justifyContent: "flex-end" },
  changes: { flexGrow: 0 },
  changesContent: { flexDirection: "row", gap: 6 },
  changesCentered: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  change: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  changeText: { fontSize: 13, lineHeight: 17, fontWeight: "500" },
  changeTeeth: { fontWeight: "700", fontVariant: ["tabular-nums"] },
});
