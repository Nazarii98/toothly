import React, { memo, useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../../theme";
import { getCalendarWeeks, toMonthKey } from "../../utils/historyItems";

type Props = {
  year: number;
  month: number;
  /** Set only for the month that contains today. */
  todayKey?: string;
  recordsCount: number;
  countByDay: Map<string, number>;
  onPress: (month: number) => void;
};

/** One month of the year overview. */
export const MiniMonth = memo(function MiniMonth({
  year,
  month,
  todayKey,
  recordsCount,
  countByDay,
  onPress,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const months = t("history.months", { returnObjects: true }) as string[];
  const shortMonths = t("history.monthsShort", {
    returnObjects: true,
  }) as string[];
  const weeks = useMemo(() => getCalendarWeeks(year, month), [year, month]);
  const monthKey = toMonthKey(year, month);

  return (
    <Pressable
      style={[
        styles.root,
        { backgroundColor: colors.card },
        !!todayKey && { borderColor: colors.accent, borderWidth: 1.5 },
      ]}
      onPress={() => onPress(month)}
      accessibilityRole="button"
      accessibilityLabel={`${months[month]} ${year}, ${t("history.recordsCount", { n: recordsCount })}`}
    >
      <View style={styles.header}>
        <Text
          style={[
            styles.name,
            { color: todayKey ? colors.accent : colors.text },
          ]}
        >
          {shortMonths[month]}
        </Text>
        {recordsCount > 0 && (
          <Text style={[styles.count, { color: colors.accent }]}>
            {recordsCount}
          </Text>
        )}
      </View>
      <View style={styles.grid}>
        {weeks.map((week, row) => (
          <View key={row} style={styles.week}>
            {week.map((day, col) => {
              if (day === null)
                return <View key={`e${col}`} style={styles.day} />;
              const dayKey = `${monthKey}-${String(day).padStart(2, "0")}`;
              const count = countByDay.get(dayKey) ?? 0;
              const isEmptyToday = dayKey === todayKey && count === 0;
              return (
                <View
                  key={day}
                  style={[
                    styles.day,
                    count === 1 && { backgroundColor: colors.accentBg },
                    count >= 2 && { backgroundColor: colors.accent },
                    isEmptyToday && {
                      borderWidth: 1,
                      borderColor: colors.accent,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.dayText,
                      { color: colors.textTertiary },
                      count === 1 && {
                        color: colors.accent,
                        fontWeight: "600",
                      },
                      count >= 2 && {
                        color: colors.onAccent,
                        fontWeight: "700",
                      },
                      isEmptyToday && {
                        color: colors.accent,
                        fontWeight: "700",
                      },
                    ]}
                    allowFontScaling={false}
                  >
                    {day}
                  </Text>
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1, borderRadius: 14, padding: 6 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  name: { fontSize: 12, fontWeight: "700" },
  count: { fontSize: 10, fontWeight: "700" },
  grid: { gap: 2 },
  week: { flexDirection: "row", gap: 2 },
  day: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  dayText: { fontSize: 8, textAlign: "center" },
});
