import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useStableHeaderHeight } from "../../src/hooks/useStableHeaderHeight";
import { useHistoryRecords } from "../../src/hooks/useHistoryRecords";
import { cardSurface, useAppTheme, rounded } from "../../src/theme";
import { useAuth } from "../../src/AuthProvider";
import { TimelineRow } from "../../src/components/history/TimelineRow";
import { StatusDot } from "../../src/components/StatusDot";
import { StatusPickerModal } from "../../src/components/StatusPickerModal";
import { setToothStatus } from "../../src/store/teethStore";
import { formatDay } from "../../src/utils/historyItems";
import { firstParam } from "../../src/utils/recordForm";
import { saveInBackground } from "../../src/utils/saveInBackground";
import { describeState } from "../../src/utils/toothState";
import { statusMapsFor, toothIn } from "../../src/utils/childTeeth";
import { dentitionAt } from "../../src/utils/dentition";
import {
  isMilkTooth,
  isToothId,
  placeOf,
  quadrantName,
  toothName,
} from "../../src/utils/teeth";
import { ERUPTED_STATUS, getCurrentStatus, SHED_STATUS } from "../../src/types";
import type { ToothStatus } from "../../src/types";

export default function ToothDetailScreen() {
  const { t, i18n } = useTranslation();
  const months = t("history.months", { returnObjects: true }) as string[];
  const toothId = firstParam(useLocalSearchParams<{ id: string }>().id);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const headerHeight = useStableHeaderHeight();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const {
    data,
    items,
    canEdit,
    child,
    statusMaps,
    describe,
    openItem,
    error,
    reload,
  } = useHistoryRecords();
  const [pickerVisible, setPickerVisible] = useState(false);

  const records = useMemo(
    () => items.filter((i) => i.type === "tooth" && i.toothId === toothId),
    [items, toothId],
  );

  if (!isToothId(toothId)) {
    return (
      <>
        <Stack.Screen options={{ title: t("common.tooth") }} />
        <View style={[styles.centered, { backgroundColor: colors.bg }]}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            {t("tooth.notFound")}
          </Text>
          <Pressable
            style={[styles.emptyCta, { backgroundColor: colors.accent }]}
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/")
            }
            accessibilityRole="button"
          >
            <Text style={[styles.emptyCtaText, { color: colors.onAccent }]}>
              {t("common.back")}
            </Text>
          </Pressable>
        </View>
      </>
    );
  }

  const teeth = data?.teeth ?? {};
  const currentStatus = getCurrentStatus(teeth[toothId]);
  const dentition = dentitionAt(teeth, child, null);
  const isThere =
    !dentition || toothIn(dentition, placeOf(toothId)) === toothId;
  const childMaps = statusMapsFor(toothId, statusMaps, teeth, child);
  const canStillCome = childMaps.options[0][0] === ERUPTED_STATUS;
  // A permanent tooth that is there cannot come out again.
  const pickerMaps = isThere && !isMilkTooth(toothId) ? statusMaps : childMaps;
  // Without a record of its own, a missing tooth must not look healthy.
  const state =
    isThere || currentStatus
      ? describeState(currentStatus, statusMaps, t)
      : {
          label: canStillCome
            ? t("tooth.notYet")
            : statusMaps.labels[SHED_STATUS],
          color: undefined,
        };

  const handleStatusChange = (status: ToothStatus) => {
    setPickerVisible(false);
    if (status === currentStatus) return;
    saveInBackground(
      setToothStatus(toothId, status, user?.uid ?? "", user?.email ?? ""),
    );
  };

  const openAdd = () => router.push(`/add-record?toothId=${toothId}`);

  return (
    <>
      <Stack.Screen options={{ title: t("tooth.title", { id: toothId }) }} />
      <View style={[styles.safe, { backgroundColor: colors.bg }]}>
        <ScrollView
          style={styles.container}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: headerHeight + 12,
              // Keeps the last row clear of the floating button.
              paddingBottom: insets.bottom + 96,
            },
          ]}
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical={false}
        >
          <Text style={[styles.toothName, { color: colors.textSecondary }]}>
            {`${toothName(toothId, t)} · ${quadrantName(toothId, t)}`}
          </Text>

          {!data ? (
            <View style={styles.loading}>
              {error ? (
                <>
                  <Text style={[styles.emptyHint, { color: colors.text }]}>
                    {t("chart.loadError")}
                  </Text>
                  <Pressable
                    onPress={() => reload().catch(() => {})}
                    hitSlop={12}
                    accessibilityRole="button"
                  >
                    <Text
                      style={[styles.emptyCtaText, { color: colors.accent }]}
                    >
                      {t("chart.retry")}
                    </Text>
                  </Pressable>
                </>
              ) : (
                <ActivityIndicator color={colors.accent} />
              )}
            </View>
          ) : (
            <>
              <View style={[styles.statusCard, cardSurface(colors)]}>
                <Text
                  style={[styles.sectionLabel, { color: colors.textTertiary }]}
                >
                  {t("tooth.currentStatus")}
                </Text>
                <Pressable
                  style={[
                    styles.statusTrigger,
                    { backgroundColor: colors.inputBg },
                  ]}
                  onPress={() => setPickerVisible(true)}
                  disabled={!canEdit}
                  accessibilityRole={canEdit ? "button" : "text"}
                  accessibilityLabel={`${t("tooth.currentStatus")}: ${state.label}`}
                  accessibilityHint={
                    canEdit ? t("chart.addsRecord") : undefined
                  }
                >
                  <StatusDot color={state.color} />
                  <Text
                    style={[styles.statusTriggerText, { color: colors.text }]}
                  >
                    {state.label}
                  </Text>
                  {canEdit && (
                    <Ionicons
                      name="chevron-down"
                      size={18}
                      color={colors.chevron}
                    />
                  )}
                </Pressable>
              </View>

              {records.length > 0 ? (
                <>
                  <Text
                    style={[
                      styles.sectionLabel,
                      styles.listLabel,
                      { color: colors.textTertiary },
                    ]}
                    accessibilityRole="header"
                  >
                    {t("tooth.history")}
                  </Text>
                  <View style={[styles.timeline, cardSurface(colors)]}>
                    {records.map((item, i) => (
                      <TimelineRow
                        key={item.key}
                        {...describe(item)}
                        item={item}
                        date={formatDay(
                          item.dayKey,
                          i18n.language,
                          months,
                          "medium",
                        )}
                        isFirst={i === 0}
                        isLast={i === records.length - 1}
                        onPress={openItem}
                      />
                    ))}
                  </View>
                </>
              ) : (
                <View style={[styles.emptyState, cardSurface(colors)]}>
                  <Ionicons
                    name="document-text-outline"
                    size={36}
                    color={colors.textTertiary}
                  />
                  <Text style={[styles.emptyTitle, { color: colors.text }]}>
                    {t("tooth.noRecords")}
                  </Text>
                  {canEdit && (
                    <>
                      <Text
                        style={[
                          styles.emptyHint,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {t("tooth.noRecordsHint")}
                      </Text>
                      <Pressable
                        style={[
                          styles.emptyCta,
                          { backgroundColor: colors.accent },
                        ]}
                        onPress={openAdd}
                        accessibilityRole="button"
                      >
                        <Ionicons
                          name="add"
                          size={20}
                          color={colors.onAccent}
                        />
                        <Text
                          style={[
                            styles.emptyCtaText,
                            { color: colors.onAccent },
                          ]}
                        >
                          {t("tooth.addRecord")}
                        </Text>
                      </Pressable>
                    </>
                  )}
                </View>
              )}
            </>
          )}
        </ScrollView>
      </View>

      <StatusPickerModal
        visible={pickerVisible}
        onClose={() => setPickerVisible(false)}
        title={t("tooth.stateToday")}
        selected={currentStatus}
        maps={pickerMaps}
        onSelect={handleStatusChange}
      />

      {/* The empty state has its own button. */}
      {canEdit && records.length > 0 && (
        <Pressable
          style={({ pressed }) => [
            styles.fab,
            {
              bottom: insets.bottom + 16,
              backgroundColor: colors.accent,
              shadowColor: colors.shadow,
            },
            pressed && styles.fabPressed,
          ]}
          onPress={openAdd}
          accessibilityRole="button"
        >
          <Ionicons name="add" size={24} color={colors.onAccent} />
          <Text style={[styles.fabText, { color: colors.onAccent }]}>
            {t("tooth.addRecord")}
          </Text>
        </Pressable>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 16 },
  fab: {
    position: "absolute",
    right: 20,
    height: 52,
    paddingLeft: 14,
    paddingRight: 20,
    ...rounded(26),
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  fabPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.95 }],
  },
  fabText: {
    fontSize: 16,
    fontWeight: "600",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  timeline: { ...rounded(20), paddingVertical: 4 },
  toothName: {
    fontSize: 14,
    marginBottom: 12,
    marginHorizontal: 4,
  },
  loading: {
    paddingVertical: 48,
    alignItems: "center",
    gap: 12,
  },
  statusCard: {
    ...rounded(20),
    padding: 16,
    marginBottom: 20,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  listLabel: { marginHorizontal: 4 },
  statusTrigger: {
    flexDirection: "row",
    alignItems: "center",
    ...rounded(18),
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 12,
  },
  statusTriggerText: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
  },
  emptyState: {
    ...rounded(20),
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: 4,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginTop: 8,
  },
  emptyHint: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
  },
  emptyCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 16,
    paddingVertical: 11,
    paddingHorizontal: 20,
    ...rounded(16),
  },
  emptyCtaText: {
    fontSize: 15,
    fontWeight: "600",
  },
});
