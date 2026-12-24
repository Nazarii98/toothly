import React, { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../theme";
import type { StatusMaps, ToothId, ToothStatus } from "../types";
import { useReduceMotion } from "./ChartHistoryMotion";
import { ToothStatusChips } from "./ToothStatusChips";

/** The card has a fixed height, so its text grows only so far. */
const MAX_FONT_SCALE = 1.3;

type Props = {
  toothId: ToothId;
  /** Fixed by the screen, so that the chart above never moves. */
  height: number;
  /** Status shown on the chart: today's, or that of the viewed day. */
  status: ToothStatus | undefined;
  statusMaps: StatusMaps;
  recordCount: number;
  /** Date of the viewed day, or null for today. */
  pastDate: string | null;
  canEdit: boolean;
  canUndo: boolean;
  onChangeStatus: (status: ToothStatus) => void;
  onUndo: () => void;
  onManageStatuses: () => void;
  onOpenRecords: () => void;
  onAddRecord: () => void;
  onClose: () => void;
};

/** Everything about the selected tooth, and all that can be done with it. */
export function ToothCard({
  toothId,
  height,
  status,
  statusMaps,
  recordCount,
  pastDate,
  canEdit,
  canUndo,
  onChangeStatus,
  onUndo,
  onManageStatuses,
  onOpenRecords,
  onAddRecord,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const title = useRef<View>(null);

  const still = useReduceMotion();
  const [progress] = useState(() => new Animated.Value(still ? 1 : 0));
  useEffect(() => {
    if (still) {
      progress.setValue(1);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [still, progress]);

  const focusTitle = () => {
    if (title.current) {
      AccessibilityInfo.sendAccessibilityEvent(title.current, "focus");
    }
  };
  // The card is far from the tooth that was touched.
  useEffect(focusTitle, [toothId]);

  const name = t(`toothNames.${toothId[1]}`);
  const statusLabel = status
    ? (statusMaps.labels[status] ?? t("statuses.deletedStatus"))
    : t("tooth.noStatus");
  const editable = canEdit && pastDate === null;
  const caption = pastDate
    ? t("chart.viewingPast", { date: pastDate })
    : editable && !status
      ? t("chart.noStatusPick")
      : t("chart.status");

  return (
    <Animated.View
      style={[
        styles.card,
        {
          height,
          backgroundColor: colors.card,
          shadowColor: colors.shadow,
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [12, 0],
              }),
            },
          ],
        },
      ]}
    >
      <View style={styles.header}>
        <View
          ref={title}
          style={styles.title}
          accessible
          accessibilityRole="header"
          accessibilityLabel={`${t("tooth.title", { id: toothId })}, ${name}, ${statusLabel}`}
        >
          <Text
            style={[styles.titleText, { color: colors.text }]}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            {t("tooth.title", { id: toothId })}
          </Text>
          <Text
            style={[styles.name, { color: colors.textSecondary }]}
            numberOfLines={1}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            {name}
          </Text>
        </View>
        {/* Takes its place from the name, so nothing else moves. */}
        {canUndo && (
          <Pressable
            onPress={() => {
              onUndo();
              focusTitle();
            }}
            hitSlop={{ top: 9, bottom: 7, left: 8, right: 2 }}
            accessibilityRole="button"
            accessibilityLabel={t("chart.undoLabel")}
            style={({ pressed }) => [
              styles.undo,
              { backgroundColor: colors.accentBg },
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="arrow-undo" size={14} color={colors.accent} />
            <Text
              style={[styles.undoText, { color: colors.accent }]}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
            >
              {t("chart.undo")}
            </Text>
          </Pressable>
        )}
        <Pressable
          onPress={onClose}
          hitSlop={{ top: 9, bottom: 7, left: 8, right: 10 }}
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

      <Text
        style={[
          styles.caption,
          { color: colors.textSecondary },
          pastDate !== null && [styles.captionPast, { color: colors.accent }],
        ]}
        numberOfLines={1}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
      >
        {caption}
      </Text>

      {editable ? (
        <ToothStatusChips
          maps={statusMaps}
          selected={status}
          maxFontScale={MAX_FONT_SCALE}
          onSelect={onChangeStatus}
          onManage={onManageStatuses}
        />
      ) : (
        <View style={styles.statusRow}>
          <View
            style={[
              styles.statusDot,
              status
                ? { backgroundColor: statusMaps.borderColors[status] ?? "#999" }
                : [styles.noStatusDot, { borderColor: colors.textTertiary }],
            ]}
          />
          <Text
            style={[styles.statusText, { color: colors.text }]}
            numberOfLines={1}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            {statusLabel}
          </Text>
        </View>
      )}

      <View style={styles.actions}>
        <Action
          icon="list"
          label={t("chart.records")}
          count={recordCount}
          onPress={onOpenRecords}
        />
        {canEdit && (
          <Action
            icon="add"
            label={t("tooth.addRecord")}
            onPress={onAddRecord}
          />
        )}
      </View>
    </Animated.View>
  );
}

function Action({
  icon,
  label,
  count,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  count?: number;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: 2, bottom: 6 }}
      accessibilityRole="button"
      accessibilityLabel={count === undefined ? label : `${label}: ${count}`}
      style={({ pressed }) => [
        styles.action,
        { backgroundColor: colors.accentBg },
        pressed && styles.pressed,
      ]}
    >
      <Ionicons name={icon} size={18} color={colors.accent} />
      <Text
        style={[styles.actionText, { color: colors.accent }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
      >
        {label}
        {count !== undefined && ` · ${count}`}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  // The same surface as the history panel it covers.
  card: {
    marginHorizontal: 16,
    borderRadius: 14,
    paddingTop: 9,
    paddingBottom: 9,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingLeft: 14,
    paddingRight: 10,
  },
  title: { flex: 1, flexDirection: "row", alignItems: "baseline", gap: 8 },
  titleText: { fontSize: 17, lineHeight: 22, fontWeight: "700" },
  name: { flex: 1, fontSize: 14, lineHeight: 18 },
  undo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 28,
    borderRadius: 14,
    paddingHorizontal: 11,
  },
  undoText: { fontSize: 13, fontWeight: "700" },
  close: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  caption: {
    marginTop: 3,
    paddingHorizontal: 14,
    fontSize: 12,
    lineHeight: 16,
  },
  captionPast: { fontSize: 13, fontWeight: "700" },
  statusRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
  },
  statusDot: { width: 14, height: 14, borderRadius: 7 },
  noStatusDot: { borderWidth: 1.5 },
  statusText: { flex: 1, fontSize: 16, fontWeight: "600" },
  actions: { flexDirection: "row", gap: 8, paddingHorizontal: 14 },
  action: {
    flex: 1,
    height: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  actionText: { flexShrink: 1, fontSize: 14, fontWeight: "600" },
});
