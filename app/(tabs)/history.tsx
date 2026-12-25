import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAppTheme, rounded } from "../../src/theme";
import { useTabBarClearance } from "../../src/hooks/useTabBarClearance";
import { useHistoryRecords } from "../../src/hooks/useHistoryRecords";
import { TabHeader, useTabHeaderHeight } from "../../src/components/TabHeader";
import { RecordRow } from "../../src/components/history/RecordRow";
import { DropdownMenu } from "../../src/components/DropdownMenu";
import {
  formatDay,
  getYears,
  groupByMonth,
  type HistoryItem,
  type HistorySection,
} from "../../src/utils/historyItems";

const PAGE_PADDING = 16;
const ALL_YEARS = "all";
/** Keeps the last record clear of the add button. */
const ADD_BUTTON_SPACE = 72;

const keyOf = (item: HistoryItem) => item.key;

export default function HistoryScreen() {
  const { t, i18n } = useTranslation();
  const { colors } = useAppTheme();
  const router = useRouter();
  const headerHeight = useTabHeaderHeight();
  const barClearance = useTabBarClearance();
  const { data, items, describe, openItem, canEdit, error, reload } =
    useHistoryRecords();
  const list = useRef<SectionList<HistoryItem, HistorySection>>(null);

  const years = useMemo(() => getYears(items), [items]);
  const [year, setYear] = useState<string | null>(null);
  // Its last record may be deleted or the profile switched; with a single year
  // left there is nothing to change the choice with.
  if (year !== null && (years.length < 2 || !years.includes(year))) {
    setYear(null);
  }

  const sections = useMemo(() => groupByMonth(items, year), [items, year]);

  const selectYear = (next: string | null) => {
    setYear(next);
    list.current?.getScrollResponder()?.scrollTo({ y: 0, animated: false });
  };

  const { months, monthsShort } = useMemo(
    () => ({
      months: t("history.months", { returnObjects: true }) as string[],
      monthsShort: t("history.monthsShort", {
        returnObjects: true,
      }) as string[],
    }),
    [t],
  );

  const renderItem = useCallback(
    ({ item }: { item: HistoryItem }) => (
      <View style={styles.row}>
        <RecordRow
          {...describe(item)}
          item={item}
          date={formatDay(item.dayKey, i18n.language, monthsShort, "short")}
          onPress={openItem}
        />
      </View>
    ),
    [describe, openItem, i18n.language, monthsShort],
  );

  const renderSectionHeader = useCallback(
    ({ section: { key } }: { section: HistorySection }) => (
      <Text
        style={[
          styles.month,
          // The heading stays on top while its rows scroll under it.
          { color: colors.text, backgroundColor: colors.bg },
        ]}
        accessibilityRole="header"
      >
        {key
          ? `${months[Number(key.slice(5)) - 1]} ${key.slice(0, 4)}`
          : t("history.noDate")}
      </Text>
    ),
    [colors, months, t],
  );

  const openAdd = () => router.push("/add-record");

  const empty = data ? (
    <View style={styles.empty}>
      <Ionicons
        name="document-text-outline"
        size={48}
        color={colors.textTertiary}
      />
      <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
        {t("history.empty")}
      </Text>
      {canEdit && (
        <Pressable
          style={({ pressed }) => [
            styles.emptyAdd,
            { backgroundColor: colors.accent },
            pressed && styles.pressed,
          ]}
          onPress={openAdd}
          accessibilityRole="button"
        >
          <Ionicons name="add" size={20} color={colors.onAccent} />
          <Text style={[styles.action, { color: colors.onAccent }]}>
            {t("tooth.addRecord")}
          </Text>
        </Pressable>
      )}
    </View>
  ) : error ? (
    <View style={styles.empty}>
      <Ionicons
        name="cloud-offline-outline"
        size={48}
        color={colors.textTertiary}
      />
      <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
        {t("history.loadError")}
      </Text>
      <Pressable
        onPress={() => reload()}
        style={styles.retry}
        accessibilityRole="button"
      >
        <Text style={[styles.action, { color: colors.accent }]}>
          {t("history.retry")}
        </Text>
      </Pressable>
    </View>
  ) : (
    <ActivityIndicator
      size="large"
      color={colors.accent}
      style={styles.empty}
    />
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <SectionList
        ref={list}
        // Starts below the header, so the pinned month is not hidden by it.
        style={{ marginTop: headerHeight }}
        sections={sections}
        keyExtractor={keyOf}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        stickySectionHeadersEnabled
        ListEmptyComponent={empty}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: barClearance + ADD_BUTTON_SPACE },
        ]}
        showsVerticalScrollIndicator={false}
      />

      <TabHeader title={t("tabs.history")}>
        {years.length > 1 && (
          <DropdownMenu
            label={year ?? t("history.all")}
            hint={t("history.yearHint")}
            iosIcon="calendar"
            androidIcon="calendar-outline"
            sections={[
              {
                items: [
                  { key: ALL_YEARS, label: t("history.all") },
                  ...years.map((key) => ({ key, label: key })),
                ],
              },
            ]}
            selectedKey={year ?? ALL_YEARS}
            onSelect={(key) => selectYear(key === ALL_YEARS ? null : key)}
          />
        )}
      </TabHeader>

      {/* The empty state has its own button. */}
      {canEdit && items.length > 0 && (
        <Pressable
          style={({ pressed }) => [
            styles.fab,
            {
              bottom: barClearance,
              backgroundColor: colors.accent,
              shadowColor: colors.shadow,
            },
            pressed && styles.fabPressed,
          ]}
          onPress={openAdd}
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
  root: { flex: 1 },
  content: { paddingTop: 6 },
  row: { paddingHorizontal: PAGE_PADDING },
  month: {
    paddingHorizontal: PAGE_PADDING,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: "700",
  },
  empty: {
    alignItems: "center",
    paddingTop: 72,
    paddingHorizontal: PAGE_PADDING,
    gap: 12,
  },
  emptyText: { fontSize: 15, lineHeight: 21, textAlign: "center" },
  emptyAdd: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    marginTop: 4,
    paddingVertical: 11,
    paddingHorizontal: 20,
    ...rounded(16),
  },
  retry: { minHeight: 44, justifyContent: "center", paddingHorizontal: 16 },
  action: { fontSize: 15, fontWeight: "600" },
  pressed: { opacity: 0.6 },
  fab: {
    position: "absolute",
    right: 20,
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
