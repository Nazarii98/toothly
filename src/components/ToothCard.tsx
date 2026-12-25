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
import { cardSurface, useAppTheme, rounded } from "../theme";
import {
  ERUPTED_STATUS,
  SHED_STATUS,
  type StatusMaps,
  type ToothId,
  type ToothStatus,
} from "../types";
import { toothName } from "../utils/teeth";
import { describeState } from "../utils/toothState";
import { useReduceMotion } from "./ChartHistoryMotion";
import { StatusDot } from "./StatusDot";
import { ToothStatusChips } from "./ToothStatusChips";

/** The card has a fixed height, so its text grows only so far. */
const MAX_FONT_SCALE = 1.3;

type Props = {
  toothId: ToothId;
  /** The tooth whose records are opened: in an empty place, the former one. */
  recordsToothId: ToothId;
  /** A child's tooth that is not there yet. */
  isEmptyPlace: boolean;
  /** A child's milk tooth. */
  canFallOut: boolean;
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
  /** A state was set just now: what is added belongs to its record. */
  addsNote: boolean;
  onChangeStatus: (status: ToothStatus) => void;
  onUndo: () => void;
  onOpenRecords: () => void;
  onAddRecord: () => void;
  onClose: () => void;
};

/** Everything about the selected tooth, and all that can be done with it. */
export function ToothCard({
  toothId,
  recordsToothId,
  isEmptyPlace,
  canFallOut,
  height,
  status,
  statusMaps,
  recordCount,
  pastDate,
  canEdit,
  canUndo,
  addsNote,
  onChangeStatus,
  onUndo,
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

  const name = toothName(toothId, t);
  const state = isEmptyPlace
    ? { label: t("tooth.notYet"), color: undefined }
    : describeState(status, statusMaps, t);
  const chipMaps: StatusMaps = canFallOut
    ? {
        ...statusMaps,
        options: [
          [SHED_STATUS, statusMaps.labels[SHED_STATUS]],
          ...statusMaps.options,
        ],
      }
    : statusMaps;
  const editable = canEdit && pastDate === null;
  const caption = pastDate
    ? t("chart.viewingPast", { date: pastDate })
    : t("chart.status");

  return (
    <Animated.View
      style={[
        styles.card,
        cardSurface(colors),
        {
          height,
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
          accessibilityLabel={`${t("tooth.title", { id: toothId })}, ${name}, ${state.label}`}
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

      {/* The chips have their own label beside them, as the card is low. */}
      {(pastDate !== null || (!editable && !isEmptyPlace)) && (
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
      )}

      {editable && !isEmptyPlace ? (
        <ToothStatusChips
          maps={chipMaps}
          selected={status}
          label={t("tooth.stateToday")}
          maxFontScale={MAX_FONT_SCALE}
          onSelect={onChangeStatus}
        />
      ) : (
        <View style={styles.statusRow}>
          <StatusDot color={state.color} size={14} />
          <Text
            style={[styles.statusText, { color: colors.text }]}
            numberOfLines={1}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            {state.label}
          </Text>
        </View>
      )}

      <View style={styles.actions}>
        {recordCount > 0 && (
          <Action
            icon="list"
            label={
              recordsToothId === toothId
                ? t("tooth.history")
                : t("tooth.historyOf", { id: recordsToothId })
            }
            count={recordsToothId === toothId ? recordCount : undefined}
            onPress={onOpenRecords}
          />
        )}
        {editable && isEmptyPlace && (
          <Action
            icon="arrow-up"
            label={statusMaps.labels[ERUPTED_STATUS]}
            primary
            onPress={() => onChangeStatus(ERUPTED_STATUS)}
          />
        )}
        {editable && !isEmptyPlace && (
          <Action
            icon="add"
            label={t(addsNote ? "tooth.addNote" : "tooth.addRecord")}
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
  primary = false,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  count?: number;
  /** The main action, filled. */
  primary?: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  const color = primary ? colors.onAccent : colors.accent;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: 2, bottom: 6 }}
      accessibilityRole="button"
      accessibilityLabel={count === undefined ? label : `${label}: ${count}`}
      style={({ pressed }) => [
        styles.action,
        { backgroundColor: primary ? colors.accent : colors.accentBg },
        pressed && styles.pressed,
      ]}
    >
      <Ionicons name={icon} size={18} color={color} />
      <Text
        style={[styles.actionText, { color }]}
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
    ...rounded(20),
    paddingTop: 9,
    paddingBottom: 9,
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
    ...rounded(14),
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
    ...rounded(12),
  },
  actionText: { flexShrink: 1, fontSize: 14, fontWeight: "600" },
});
