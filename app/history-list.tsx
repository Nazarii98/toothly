import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useStableHeaderHeight } from "../src/hooks/useStableHeaderHeight";
import { useHistoryRecords } from "../src/hooks/useHistoryRecords";
import { SegmentedSwitch } from "../src/components/SegmentedSwitch";
import { HistoryCard } from "../src/components/history/HistoryCard";
import { useAppTheme } from "../src/theme";
import {
  formatDay,
  groupByDay,
  parseDayKey,
  toMonthKey,
  type HistoryItem,
} from "../src/utils/historyItems";

type Filter = "month" | "year" | "all";

const FILTERS: Filter[] = ["month", "year", "all"];

export default function HistoryListScreen() {
  const { t, i18n } = useTranslation();
  const months = t("history.months", { returnObjects: true }) as string[];
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const headerHeight = useStableHeaderHeight();
  const {
    items,
    getTitle,
    openItem,
    globalCategoryMaps,
    loading,
    error,
    reload,
  } = useHistoryRecords();

  // "YYYY-MM-DD" opens one day, "YYYY-MM" a month, no date everything.
  const params = useLocalSearchParams<{ date?: string }>();
  const initial = parseDayKey(params.date);

  const [filter, setFilter] = useState<Filter>(initial ? "month" : "all");
  const [{ year, month }, setPeriod] = useState(() => {
    const now = new Date();
    return {
      year: initial?.year ?? now.getFullYear(),
      month: initial?.month ?? now.getMonth(),
    };
  });
  const [dayKey, setDayKey] = useState<string | null>(
    initial && params.date?.length === 10 ? params.date : null,
  );

  const sections = useMemo(() => {
    const prefix =
      dayKey ??
      (filter === "month"
        ? toMonthKey(year, month)
        : filter === "year"
          ? `${year}-`
          : "");
    return groupByDay(
      prefix ? items.filter((i) => i.dayKey.startsWith(prefix)) : items,
    );
  }, [items, dayKey, filter, year, month]);

  const shift = (direction: -1 | 1) =>
    setPeriod((p) => {
      if (filter === "year") return { ...p, year: p.year + direction };
      const d = new Date(p.year, p.month + direction, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  const goToCurrentPeriod = () => {
    const now = new Date();
    setPeriod({ year: now.getFullYear(), month: now.getMonth() });
  };

  const renderItem = useCallback(
    ({ item }: { item: HistoryItem }) => (
      <HistoryCard
        item={item}
        title={getTitle(item)}
        typeLabel={
          item.type === "global"
            ? (globalCategoryMaps.labels[item.data.type] ?? item.data.type)
            : undefined
        }
        onPress={openItem}
      />
    ),
    [getTitle, openItem, globalCategoryMaps],
  );

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: colors.bg, paddingTop: headerHeight + 12 },
      ]}
    >
      <View style={styles.filtersRow}>
        <SegmentedSwitch
          label={t("history.period")}
          options={FILTERS.map((f) => t(`history.${f}`))}
          selectedIndex={FILTERS.indexOf(filter)}
          onSelect={(i) => {
            setDayKey(null);
            setFilter(FILTERS[i]);
          }}
          width={280}
        />
      </View>

      {dayKey ? (
        <Pressable
          onPress={() => setDayKey(null)}
          style={styles.dayRow}
          accessibilityRole="button"
        >
          <Text style={[styles.dayLink, { color: colors.accent }]}>
            {t("history.showWholeMonth")}
          </Text>
        </Pressable>
      ) : filter !== "all" ? (
        <View style={styles.navRow}>
          <Pressable
            onPress={() => shift(-1)}
            hitSlop={8}
            style={styles.navArrow}
            accessibilityRole="button"
            accessibilityLabel={t("common.previous")}
          >
            <Ionicons name="chevron-back" size={20} color={colors.accent} />
          </Pressable>
          <Pressable
            onPress={goToCurrentPeriod}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityHint={t("history.goToToday")}
          >
            <Text style={[styles.navLabel, { color: colors.text }]}>
              {filter === "month"
                ? `${months[month]} ${year}`
                : t("history.yearLabel", { year })}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => shift(1)}
            hitSlop={8}
            style={styles.navArrow}
            accessibilityRole="button"
            accessibilityLabel={t("common.next")}
          >
            <Ionicons name="chevron-forward" size={20} color={colors.accent} />
          </Pressable>
        </View>
      ) : null}

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.key}
        renderItem={renderItem}
        renderSectionHeader={({ section }) => (
          <Text
            style={[
              styles.sectionHeader,
              { color: colors.text, backgroundColor: colors.bg },
            ]}
            accessibilityRole="header"
          >
            {formatDay(section.dayKey, i18n.language, months)}
          </Text>
        )}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: insets.bottom + 40 },
        ]}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator
              size="large"
              color={colors.accent}
              style={styles.emptyWrap}
            />
          ) : (
            <View style={styles.emptyWrap}>
              <Ionicons
                name={error ? "cloud-offline-outline" : "document-text-outline"}
                size={48}
                color={colors.textTertiary}
              />
              <Text style={[styles.emptyText, { color: colors.textTertiary }]}>
                {error
                  ? t("history.loadError")
                  : items.length === 0
                    ? t("common.noRecords")
                    : t("history.empty")}
              </Text>
              {error && (
                <Pressable
                  onPress={reload}
                  hitSlop={12}
                  accessibilityRole="button"
                >
                  <Text style={[styles.dayLink, { color: colors.accent }]}>
                    {t("history.retry")}
                  </Text>
                </Pressable>
              )}
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  filtersRow: { alignItems: "center", paddingVertical: 10 },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  navArrow: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
  },
  navLabel: { fontSize: 15, fontWeight: "600" },
  dayRow: { alignSelf: "center", paddingVertical: 12, paddingHorizontal: 16 },
  dayLink: { fontSize: 15, fontWeight: "600" },
  listContent: { paddingHorizontal: 16 },
  sectionHeader: { fontSize: 15, fontWeight: "700", paddingVertical: 10 },
  emptyWrap: { alignItems: "center", paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 15, textAlign: "center" },
});
