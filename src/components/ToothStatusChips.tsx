import React, { useCallback, useEffect, useRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../theme";
import { hexToRgba, type StatusMaps, type ToothStatus } from "../types";
import { UNKNOWN_COLOR } from "../utils/colors";
import { useReduceMotion } from "./ChartHistoryMotion";
import { ChoiceChip } from "./ChoiceChip";

const SIDE = 14;
/** How much of the next chip shows, so that the row looks scrollable. */
const PEEK = 36;

type Props = {
  maps: StatusMaps;
  selected: ToothStatus | undefined;
  /** Beside the chips, as the card has no height for a line above them. */
  label: string;
  maxFontScale: number;
  onSelect: (status: ToothStatus) => void;
  onManage: () => void;
};

/** All statuses in one row, always in the same order, the current one filled. */
export function ToothStatusChips({
  maps,
  selected,
  label: rowLabel,
  maxFontScale,
  onSelect,
  onManage,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const still = useReduceMotion();
  const scroller = useRef<ScrollView>(null);
  const layouts = useRef<Record<string, { x: number; width: number }>>({});
  const viewport = useRef(0);
  const offset = useRef(0);
  const placed = useRef(false);

  // A deleted status is not offered any more, but the tooth may still have it.
  const options =
    selected && !maps.options.some(([id]) => id === selected)
      ? [
          [selected, maps.labels[selected] ?? t("statuses.deletedStatus")],
          ...maps.options,
        ]
      : maps.options;

  /** Scrolls only as needed: chips that stay put are easier to hit again. */
  const reveal = useCallback(() => {
    const chip = selected ? layouts.current[selected] : { x: 0, width: 0 };
    if (!chip || viewport.current === 0) return;
    const start = chip.x - PEEK;
    const end = chip.x + chip.width + PEEK;
    let x = offset.current;
    if (end > x + viewport.current) x = end - viewport.current;
    if (start < x) x = Math.max(0, start);
    if (x !== offset.current) {
      offset.current = x;
      scroller.current?.scrollTo({ x, animated: placed.current && !still });
    }
    placed.current = true;
  }, [selected, still]);

  useEffect(reveal, [reveal]);

  return (
    <View style={styles.row}>
      <Text
        style={[styles.rowLabel, { color: colors.textSecondary }]}
        numberOfLines={2}
        maxFontSizeMultiplier={maxFontScale}
      >
        {rowLabel}
      </Text>
      <View style={styles.chips}>
        <ScrollView
          ref={scroller}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.content}
          accessibilityRole="radiogroup"
          scrollEventThrottle={32}
          onScroll={(e) => {
            offset.current = e.nativeEvent.contentOffset.x;
          }}
          onLayout={(e) => {
            viewport.current = e.nativeEvent.layout.width;
            reveal();
          }}
        >
          {options.map(([id, label]) => {
            const checked = id === selected;
            return (
              <ChoiceChip
                key={id}
                label={label}
                color={maps.borderColors[id] ?? UNKNOWN_COLOR}
                checked={checked}
                maxFontScale={maxFontScale}
                accessibilityHint={checked ? undefined : t("chart.addsRecord")}
                onPress={() => onSelect(id)}
                onLayout={(e) => {
                  const { x, width } = e.nativeEvent.layout;
                  layouts.current[id] = { x, width };
                  if (checked) reveal();
                }}
              />
            );
          })}
          <Pressable
            onPress={onManage}
            accessibilityRole="button"
            style={styles.manage}
          >
            {({ pressed }) => (
              <View style={[styles.manageContent, pressed && styles.pressed]}>
                <Ionicons
                  name="settings-outline"
                  size={15}
                  color={colors.textSecondary}
                />
                <Text
                  style={[styles.manageText, { color: colors.textSecondary }]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={maxFontScale}
                >
                  {t("tooth.manageStatuses")}
                </Text>
              </View>
            )}
          </Pressable>
        </ScrollView>
        <Fade side="left" color={colors.card} />
        <Fade side="right" color={colors.card} />
      </View>
    </View>
  );
}

function Fade({ side, color }: { side: "left" | "right"; color: string }) {
  const clear = hexToRgba(color, 0);
  return (
    <LinearGradient
      colors={side === "left" ? [color, clear] : [clear, color]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={[styles.fade, side === "left" ? styles.left : styles.right]}
      pointerEvents="none"
    />
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center" },
  rowLabel: {
    maxWidth: 88,
    paddingLeft: SIDE,
    fontSize: 12,
    lineHeight: 15,
    fontWeight: "600",
  },
  chips: { flex: 1, alignSelf: "stretch" },
  content: { paddingHorizontal: SIDE, gap: 8 },
  manage: { justifyContent: "center", minHeight: 44 },
  manageContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
  },
  manageText: { fontSize: 14, fontWeight: "500" },
  pressed: { opacity: 0.6 },
  fade: { position: "absolute", top: 0, bottom: 0, width: SIDE },
  left: { left: 0 },
  right: { right: 0 },
});
