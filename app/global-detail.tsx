import React, { useMemo } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { RecordPlaceholder } from "../src/components/RecordForm";
import { useProfileData } from "../src/hooks/useProfileData";
import { useStableHeaderHeight } from "../src/hooks/useStableHeaderHeight";
import { useAppTheme } from "../src/theme";
import type { GlobalProcedure } from "../src/types";
import { formatShortDateTime } from "../src/utils/recordForm";

export default function GlobalDetailScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const headerHeight = useStableHeaderHeight();
  const { colors } = useAppTheme();
  const { data, canEdit, loading, error, reload, globalCategoryMaps } =
    useProfileData();

  const procedures = useMemo(
    () =>
      [...(data?.globalProcedures ?? [])].sort((a, b) =>
        b.date.localeCompare(a.date),
      ),
    [data?.globalProcedures],
  );

  const openAdd = () => router.push("/add-record");

  const renderItem = ({ item: p }: { item: GlobalProcedure }) => (
    <Pressable
      style={({ pressed }) => [
        styles.recordCard,
        { backgroundColor: colors.card, shadowColor: colors.shadow },
        pressed && { opacity: 0.7 },
      ]}
      onPress={() => router.push(`/edit-global?id=${p.id}`)}
      accessibilityRole="button"
    >
      <View style={styles.recordCardTop}>
        <Text
          style={[styles.recordTitle, { color: colors.text }]}
          numberOfLines={2}
        >
          {p.title}
        </Text>
        <View style={styles.recordMeta}>
          <View
            style={[
              styles.recordStatusBadge,
              { backgroundColor: colors.accentBg },
            ]}
          >
            <Text style={[styles.recordStatusText, { color: colors.accent }]}>
              {globalCategoryMaps.labels[p.type] ??
                t("statuses.deletedCategory")}
            </Text>
          </View>
          <Text style={[styles.recordDate, { color: colors.textTertiary }]}>
            {formatShortDateTime(p.date, i18n.language)}
          </Text>
        </View>
      </View>
      {p.notes ? (
        <Text
          style={[styles.recordNotes, { color: colors.textSecondary }]}
          numberOfLines={3}
        >
          {p.notes}
        </Text>
      ) : null}
    </Pressable>
  );

  const header = (
    <>
      <View
        style={[
          styles.infoCard,
          { backgroundColor: colors.card, shadowColor: colors.shadow },
        ]}
      >
        <View style={[styles.infoIcon, { backgroundColor: colors.accentBg }]}>
          <Ionicons name="medical-outline" size={24} color={colors.accent} />
        </View>
        <Text style={[styles.infoTitle, { color: colors.text }]}>
          {t("global.sectionTitle")}
        </Text>
        <Text style={[styles.infoHint, { color: colors.textSecondary }]}>
          {t("global.sectionHint")}
        </Text>
        <View style={[styles.infoBadge, { backgroundColor: colors.accentBg }]}>
          <Text style={[styles.infoBadgeText, { color: colors.accent }]}>
            {t("global.recordsCount", { n: procedures.length })}
          </Text>
        </View>
      </View>
      <Text style={[styles.sectionLabel, { color: colors.textTertiary }]}>
        {t("global.proceduresHistory")}
      </Text>
    </>
  );

  const empty = (
    <View
      style={[
        styles.emptyState,
        { backgroundColor: colors.cardSecondary, shadowColor: colors.shadow },
      ]}
    >
      <Ionicons
        name="document-text-outline"
        size={40}
        color={colors.textTertiary}
      />
      <Text style={[styles.emptyTitle, { color: colors.text }]}>
        {t("tooth.noRecords")}
      </Text>
      {canEdit && (
        <>
          <Text style={[styles.emptyHint, { color: colors.textSecondary }]}>
            {t("global.emptyHint")}
          </Text>
          <Pressable
            style={[styles.emptyCta, { backgroundColor: colors.accent }]}
            onPress={openAdd}
            accessibilityRole="button"
          >
            <Ionicons name="add" size={20} color={colors.onAccent} />
            <Text style={[styles.emptyCtaText, { color: colors.onAccent }]}>
              {t("tooth.addRecord")}
            </Text>
          </Pressable>
        </>
      )}
    </View>
  );

  return (
    <>
      <Stack.Screen
        options={{
          title: t("nav.globalDetail"),
          headerRight: canEdit
            ? () => (
                <Pressable
                  onPress={openAdd}
                  hitSlop={8}
                  style={styles.headerAddBtn}
                  accessibilityRole="button"
                  accessibilityLabel={t("tooth.addRecord")}
                >
                  <Ionicons name="add" size={26} color={colors.text} />
                </Pressable>
              )
            : undefined,
        }}
      />
      {data ? (
        <FlatList
          style={{ backgroundColor: colors.bg }}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: headerHeight + 12,
              paddingBottom: insets.bottom + 24,
            },
          ]}
          showsVerticalScrollIndicator={false}
          data={procedures}
          keyExtractor={(p) => p.id}
          renderItem={renderItem}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
        />
      ) : (
        <RecordPlaceholder loading={loading} error={error} onRetry={reload} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  scrollContent: { paddingHorizontal: 20 },
  headerAddBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },

  infoCard: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    alignItems: "center",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  infoIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 4,
  },
  infoHint: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
  },
  infoBadge: {
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
  },
  infoBadgeText: {
    fontSize: 13,
    fontWeight: "600",
  },

  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 10,
  },

  emptyState: {
    borderRadius: 20,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: "center",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "700",
    marginTop: 12,
  },
  emptyHint: {
    fontSize: 14,
    marginTop: 4,
    textAlign: "center",
  },
  emptyCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 20,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 18,
  },
  emptyCtaText: {
    fontSize: 15,
    fontWeight: "600",
  },

  recordCard: {
    borderRadius: 20,
    padding: 18,
    marginBottom: 12,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  recordCardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  recordTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: "700",
    lineHeight: 22,
  },
  recordMeta: {
    alignItems: "flex-end",
    gap: 6,
  },
  recordStatusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  recordStatusText: {
    fontSize: 12,
    fontWeight: "600",
  },
  recordDate: {
    fontSize: 12,
    fontWeight: "500",
  },
  recordNotes: {
    fontSize: 14,
    marginTop: 8,
    lineHeight: 20,
  },
});
