import React, { useCallback, useEffect, useRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../theme";
import { hexToRgba, type StatusMaps, type ToothStatus } from "../types";
import { useReduceMotion } from "./ChartHistoryMotion";

const SIDE = 14;
/** How much of the next chip shows, so that the row looks scrollable. */
const PEEK = 36;

type Props = {
  maps: StatusMaps;
  selected: ToothStatus | undefined;
  maxFontScale: number;
  onSelect: (status: ToothStatus) => void;
  onManage: () => void;
};

/** All statuses in one row, always in the same order, the current one filled. */
export function ToothStatusChips({
  maps,
  selected,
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
            <Pressable
              key={id}
              onPress={() => onSelect(id)}
              onLayout={(e) => {
                const { x, width } = e.nativeEvent.layout;
                layouts.current[id] = { x, width };
                if (checked) reveal();
              }}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked }}
              style={styles.touch}
            >
              {({ pressed }) => (
                <View
                  style={[
                    styles.chip,
                    {
                      backgroundColor: checked
                        ? colors.accent
                        : colors.statusOptionBg,
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: maps.borderColors[id] ?? "#999" },
                      // Keeps the dot apart from an accent of a similar colour.
                      checked && {
                        borderWidth: 1.5,
                        borderColor: colors.onAccent,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.label,
                      { color: checked ? colors.onAccent : colors.text },
                      checked && styles.labelChecked,
                    ]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={maxFontScale}
                  >
                    {label}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
        <Pressable
          onPress={onManage}
          accessibilityRole="button"
          style={styles.touch}
        >
          {({ pressed }) => (
            <View style={[styles.chip, pressed && styles.pressed]}>
              <Ionicons
                name="settings-outline"
                size={15}
                color={colors.textSecondary}
              />
              <Text
                style={[styles.label, { color: colors.textSecondary }]}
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
  );
}

function Fade({ side, color }: { side: "left" | "right"; color: string }) {
  // Some themes shorten white to three digits.
  const hex =
    color.length === 4
      ? `#${[...color.slice(1)].map((c) => c + c).join("")}`
      : color;
  const clear = hexToRgba(hex, 0);
  return (
    <LinearGradient
      colors={side === "left" ? [hex, clear] : [clear, hex]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={[styles.fade, side === "left" ? styles.left : styles.right]}
      pointerEvents="none"
    />
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, minHeight: 44 },
  content: { paddingHorizontal: SIDE, gap: 8 },
  // The whole row height is touchable, the pill inside it is smaller.
  touch: { justifyContent: "center", minHeight: 44 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    minHeight: 34,
    maxWidth: 230,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  label: { flexShrink: 1, fontSize: 14, fontWeight: "500" },
  labelChecked: { fontWeight: "700" },
  pressed: { opacity: 0.6 },
  fade: { position: "absolute", top: 0, bottom: 0, width: SIDE },
  left: { left: 0 },
  right: { right: 0 },
});
