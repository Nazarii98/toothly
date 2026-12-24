import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../../src/theme";
import { useHistoryRecords } from "../../src/hooks/useHistoryRecords";
import { SegmentedSwitch } from "../../src/components/SegmentedSwitch";
import { HistoryRow } from "../../src/components/history/HistoryRow";
import { MiniMonth } from "../../src/components/history/MiniMonth";
import { MonthCalendar } from "../../src/components/history/MonthCalendar";
import {
  formatDay,
  parseDayKey,
  toDayKey,
  toMonthKey,
} from "../../src/utils/historyItems";

type ViewMode = "month" | "year";

const RECENT_LIMIT = 5;

export default function HistoryScreen() {
  const { t, i18n } = useTranslation();
  const months = t("history.months", { returnObjects: true }) as string[];
  const { colors } = useAppTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { items, getTitle, openItem, canEdit, loading, error, reload } =
    useHistoryRecords();

  const [todayKey, setTodayKey] = useState(() => toDayKey(new Date()));
  const today = parseDayKey(todayKey)!;
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [{ year, month }, setPeriod] = useState({
    year: today.year,
    month: today.month,
  });

  // The tab stays mounted, so "today" can become yesterday.
  useFocusEffect(
    useCallback(() => {
      setTodayKey(toDayKey(new Date()));
    }, []),
  );

  const { countByDay, countByMonth } = useMemo(() => {
    const byDay = new Map<string, number>();
    const byMonth = new Map<string, number>();
    for (const { dayKey } of items) {
      const monthKey = dayKey.slice(0, 7);
      byDay.set(dayKey, (byDay.get(dayKey) ?? 0) + 1);
      byMonth.set(monthKey, (byMonth.get(monthKey) ?? 0) + 1);
    }
    return { countByDay: byDay, countByMonth: byMonth };
  }, [items]);

  const monthKey = toMonthKey(year, month);
  const monthCount = countByMonth.get(monthKey) ?? 0;
  const recentItems = useMemo(
    () =>
      items.filter((i) => i.dayKey.startsWith(monthKey)).slice(0, RECENT_LIMIT),
    [items, monthKey],
  );

  const shift = (direction: -1 | 1) =>
    setPeriod((p) => {
      if (viewMode === "year") return { ...p, year: p.year + direction };
      const d = new Date(p.year, p.month + direction, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  const openDay = useCallback(
    (dayKey: string) =>
      router.push({ pathname: "/history-list", params: { date: dayKey } }),
    [router],
  );

  const openMonth = useCallback((m: number) => {
    setPeriod((p) => ({ ...p, month: m }));
    setViewMode("month");
  }, []);

  return (
    // SafeAreaView gets its inset only after the first frame and jumps.
    <View
      style={[
        styles.safe,
        { backgroundColor: colors.bg, paddingTop: insets.top },
      ]}
    >
      <View style={styles.toggleRow}>
        <SegmentedSwitch
          label={t("history.period")}
          options={[t("history.month"), t("history.year")]}
          selectedIndex={viewMode === "month" ? 0 : 1}
          onSelect={(i) => setViewMode(i === 0 ? "month" : "year")}
          width={200}
        />
      </View>

      <View style={styles.header}>
        <Pressable
          onPress={() => shift(-1)}
          hitSlop={8}
          style={styles.navBtn}
          accessibilityRole="button"
          accessibilityLabel={t("common.previous")}
        >
          <Ionicons name="chevron-back" size={22} color={colors.accent} />
        </Pressable>
        <Pressable
          onPress={() => setPeriod({ year: today.year, month: today.month })}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityHint={t("history.goToToday")}
        >
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {viewMode === "month" ? `${months[month]} ${year}` : `${year}`}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => shift(1)}
          hitSlop={8}
          style={styles.navBtn}
          accessibilityRole="button"
          accessibilityLabel={t("common.next")}
        >
          <Ionicons name="chevron-forward" size={22} color={colors.accent} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {viewMode === "month" ? (
          <>
            <MonthCalendar
              year={year}
              month={month}
              todayKey={todayKey}
              countByDay={countByDay}
              onDayPress={openDay}
            />
            <View style={styles.recentSection}>
              <View style={styles.recentHeader}>
                <Text
                  style={[styles.recentTitle, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {t("history.recordsCount", { n: monthCount })}
                </Text>
                {items.length > 0 && (
                  <Pressable
                    onPress={() =>
                      monthCount > 0
                        ? router.push({
                            pathname: "/history-list",
                            params: { date: monthKey },
                          })
                        : router.push("/history-list")
                    }
                    hitSlop={12}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.showAll, { color: colors.accent }]}>
                      {t("history.all")}
                    </Text>
                  </Pressable>
                )}
              </View>
              {loading ? (
                <ActivityIndicator color={colors.accent} style={styles.state} />
              ) : error && items.length === 0 ? (
                <Pressable
                  onPress={reload}
                  style={styles.state}
                  accessibilityRole="button"
                >
                  <Text
                    style={[styles.emptyHint, { color: colors.textSecondary }]}
                  >
                    {t("history.loadError")}
                  </Text>
                  <Text style={[styles.showAll, { color: colors.accent }]}>
                    {t("history.retry")}
                  </Text>
                </Pressable>
              ) : recentItems.length === 0 ? (
                <Text
                  style={[
                    styles.state,
                    styles.emptyHint,
                    { color: colors.textTertiary },
                  ]}
                >
                  {t("history.empty")}
                </Text>
              ) : (
                recentItems.map((item) => (
                  <HistoryRow
                    key={item.key}
                    item={item}
                    title={getTitle(item)}
                    date={formatDay(
                      item.dayKey,
                      i18n.language,
                      months,
                      "short",
                    )}
                    onPress={openItem}
                  />
                ))
              )}
            </View>
          </>
        ) : (
          <View style={styles.yearGrid}>
            {[0, 3, 6, 9].map((start) => (
              <View key={start} style={styles.yearRow}>
                {[start, start + 1, start + 2].map((m) => (
                  <MiniMonth
                    key={m}
                    year={year}
                    month={m}
                    todayKey={
                      todayKey.startsWith(toMonthKey(year, m))
                        ? todayKey
                        : undefined
                    }
                    recordsCount={countByMonth.get(toMonthKey(year, m)) ?? 0}
                    countByDay={countByDay}
                    onPress={openMonth}
                  />
                ))}
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {canEdit && (
        <Pressable
          style={({ pressed }) => [
            styles.fab,
            { backgroundColor: colors.accent, shadowColor: colors.shadow },
            pressed && styles.fabPressed,
          ]}
          onPress={() => router.push("/add-record")}
          accessibilityRole="button"
          accessibilityLabel={t("tooth.addRecord")}
        >
          <Ionicons name="add" size={28} color={colors.onAccent} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  toggleRow: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
    alignItems: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  navBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
  },
  headerTitle: { fontSize: 18, fontWeight: "700" },
  // Leaves room for the tab bar and the add button.
  content: { paddingBottom: 172 },
  yearGrid: { paddingHorizontal: 10, gap: 6 },
  yearRow: { flexDirection: "row", gap: 6 },
  recentSection: { marginTop: 16, paddingHorizontal: 16 },
  recentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  recentTitle: { flex: 1, fontSize: 15, fontWeight: "700", marginRight: 8 },
  showAll: { fontSize: 14, fontWeight: "600" },
  state: { paddingVertical: 12, alignItems: "center", gap: 6 },
  emptyHint: { fontSize: 14, textAlign: "center" },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 100,
    width: 56,
    height: 56,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  fabPressed: { opacity: 0.85, transform: [{ scale: 0.95 }] },
});
