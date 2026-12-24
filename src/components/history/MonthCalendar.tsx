import React, { memo, useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../../theme";
import {
  formatDay,
  getCalendarWeeks,
  toMonthKey,
} from "../../utils/historyItems";

type Props = {
  year: number;
  month: number;
  todayKey: string;
  countByDay: Map<string, number>;
  onDayPress: (dayKey: string) => void;
};

export const MonthCalendar = memo(function MonthCalendar({
  year,
  month,
  todayKey,
  countByDay,
  onDayPress,
}: Props) {
  const { t, i18n } = useTranslation();
  const { colors } = useAppTheme();
  const weekdays = t("history.weekdays", { returnObjects: true }) as string[];
  const months = t("history.months", { returnObjects: true }) as string[];
  const weeks = useMemo(() => getCalendarWeeks(year, month), [year, month]);
  const monthKey = toMonthKey(year, month);

  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={styles.week} accessible={false}>
        {weekdays.map((d) => (
          <Text
            key={d}
            style={[styles.weekday, { color: colors.textTertiary }]}
          >
            {d}
          </Text>
        ))}
      </View>
      {weeks.map((week, row) => (
        <View key={row} style={styles.week}>
          {week.map((day, col) => {
            if (day === null)
              return <View key={`e${col}`} style={styles.day} />;
            const dayKey = `${monthKey}-${String(day).padStart(2, "0")}`;
            const count = countByDay.get(dayKey) ?? 0;
            const isToday = dayKey === todayKey;
            const markColor = isToday ? colors.onAccent : colors.accent;
            return (
              <Pressable
                key={day}
                style={[
                  styles.day,
                  count > 0 && { backgroundColor: colors.accentBg },
                  isToday && { backgroundColor: colors.accent },
                ]}
                onPress={() => onDayPress(dayKey)}
                disabled={count === 0}
                accessibilityRole={count > 0 ? "button" : "text"}
                accessibilityState={{ selected: isToday }}
                accessibilityLabel={[
                  formatDay(dayKey, i18n.language, months),
                  count > 0 ? t("history.recordsCount", { n: count }) : "",
                ]
                  .filter(Boolean)
                  .join(", ")}
              >
                <Text
                  style={[
                    styles.dayText,
                    { color: colors.text },
                    count > 0 && { color: colors.accent, fontWeight: "600" },
                    isToday && { color: colors.onAccent, fontWeight: "700" },
                  ]}
                >
                  {day}
                </Text>
                {count > 0 && (
                  <View style={[styles.dot, { backgroundColor: markColor }]} />
                )}
                {count > 1 && (
                  <Text style={[styles.count, { color: markColor }]}>
                    {count}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  week: { flexDirection: "row" },
  weekday: {
    flex: 1,
    textAlign: "center",
    fontSize: 11,
    fontWeight: "600",
    paddingBottom: 6,
  },
  day: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
    borderRadius: 10,
    minHeight: 40,
  },
  dayText: { fontSize: 14 },
  dot: { width: 4, height: 4, borderRadius: 2, marginTop: 1 },
  count: {
    fontSize: 9,
    fontWeight: "700",
    position: "absolute",
    top: 2,
    right: 5,
  },
});
