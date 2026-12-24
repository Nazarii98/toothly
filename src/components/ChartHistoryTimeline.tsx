import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../theme";
import { hexToRgba } from "../types";
import { formatDay, toDayKey } from "../utils/historyItems";
import { useReduceMotion } from "./ChartHistoryMotion";

const ROW_HEIGHT = 42;
const CHIP_WIDTH = 70;
const YEAR_WIDTH = 42;
const GAP = 6;
const FADE_WIDTH = 28;

type Props = {
  /** Oldest first. */
  days: number[];
  /** Full dates of the same days, for screen readers. */
  longDates: string[];
  index: number;
  maxFontScale: number;
  onChange: (index: number) => void;
};

type ChipProps = {
  index: number;
  label: string;
  longDate: string;
  selected: boolean;
  left: number;
  width: number;
  maxFontScale: number;
  onPress: (index: number) => void;
};

const Chip = memo(function Chip({
  index,
  label,
  longDate,
  selected,
  left,
  width,
  maxFontScale,
  onPress,
}: ChipProps) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={() => onPress(index)}
      accessibilityRole="button"
      accessibilityLabel={longDate}
      accessibilityState={{ selected }}
      style={[styles.chipArea, { left, width }]}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.chip,
            {
              backgroundColor: selected ? colors.accent : colors.statusOptionBg,
            },
            pressed && styles.pressed,
          ]}
        >
          <Text
            style={[
              styles.chipText,
              { color: selected ? colors.onAccent : colors.textSecondary },
              selected && styles.chipTextSelected,
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={maxFontScale}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
});

/** Some themes shorten white to three digits. */
function toLongHex(hex: string): string {
  return hex.length === 4
    ? `#${[...hex.slice(1)].map((c) => c + c).join("")}`
    : hex;
}

/** Days with changes, one chip each, with the year shown where it changes. */
export function ChartHistoryTimeline({
  days,
  longDates,
  index,
  maxFontScale,
  onChange,
}: Props) {
  const { t, i18n } = useTranslation();
  const { colors } = useAppTheme();
  const { fontScale } = useWindowDimensions();
  const scale = Math.min(Math.max(fontScale, 1), maxFontScale);
  const chipWidth = CHIP_WIDTH * scale;
  const yearWidth = YEAR_WIDTH * scale;
  const scroller = useRef<ScrollView>(null);
  const [viewport, setViewport] = useState(0);

  // Positions are computed, not measured, so the list can open on any day.
  const { chips, years, contentWidth } = useMemo(() => {
    const months = t("history.monthsShort", {
      returnObjects: true,
    }) as string[];
    const yearLabels: { year: number; left: number }[] = [];
    let x = 0;
    const items = days.map((day) => {
      const date = new Date(day);
      const year = date.getFullYear();
      if (yearLabels[yearLabels.length - 1]?.year !== year) {
        yearLabels.push({ year, left: x });
        x += yearWidth;
      }
      const left = x;
      x += chipWidth + GAP;
      return {
        day,
        left,
        label: formatDay(toDayKey(date), i18n.language, months, "short"),
      };
    });
    return { chips: items, years: yearLabels, contentWidth: x - GAP };
  }, [days, chipWidth, yearWidth, i18n.language, t]);

  // Half a viewport of space on both sides lets every day be centred, the first
  // and the last included, so the selected chip is never cut.
  const side = Math.max(0, (viewport - chipWidth) / 2);
  const offset = chips[index].left;

  const still = useReduceMotion();
  const scrolledOnce = useRef(false);
  useEffect(() => {
    if (viewport === 0) return;
    scroller.current?.scrollTo({
      x: offset,
      animated: scrolledOnce.current && !still,
    });
    scrolledOnce.current = true;
    // A setting changed later is no reason to scroll, hence no `still` below.
  }, [offset, viewport]);

  // Keeps the chips' handler stable, so only the two affected ones re-render.
  const latestOnChange = useRef(onChange);
  useEffect(() => {
    latestOnChange.current = onChange;
  }, [onChange]);
  const selectDay = useCallback((i: number) => latestOnChange.current(i), []);

  const solid = colors.card;
  const clear = hexToRgba(toLongHex(colors.card), 0);

  return (
    <View style={[styles.row, { height: ROW_HEIGHT * scale }]}>
      <ScrollView
        ref={scroller}
        horizontal
        style={styles.list}
        showsHorizontalScrollIndicator={false}
        onLayout={(e) => setViewport(e.nativeEvent.layout.width)}
        contentContainerStyle={{ width: contentWidth + side * 2 }}
      >
        {/* Mounted once the width is known, already scrolled to the day. */}
        {viewport > 0 && (
          <>
            {years.map(({ year, left }) => (
              <View
                key={year}
                style={[styles.year, { left: side + left, width: yearWidth }]}
              >
                <Text
                  style={[styles.yearText, { color: colors.textTertiary }]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={maxFontScale}
                >
                  {year}
                </Text>
              </View>
            ))}
            {chips.map((chip, i) => (
              <Chip
                key={chip.day}
                index={i}
                label={chip.label}
                longDate={longDates[i]}
                selected={i === index}
                left={side + chip.left}
                width={chipWidth}
                maxFontScale={maxFontScale}
                onPress={selectDay}
              />
            ))}
          </>
        )}
      </ScrollView>
      <LinearGradient
        colors={[solid, clear]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.fade, styles.fadeStart]}
        pointerEvents="none"
      />
      <LinearGradient
        colors={[clear, solid]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.fade, styles.fadeEnd]}
        pointerEvents="none"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  list: { flex: 1 },
  fade: { position: "absolute", top: 0, bottom: 0, width: FADE_WIDTH },
  fadeStart: { left: 0 },
  fadeEnd: { right: 0 },
  pressed: { opacity: 0.6 },
  year: {
    position: "absolute",
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
  yearText: { fontSize: 12, fontWeight: "600" },
  // The whole row height is touchable, the pill inside it is smaller.
  chipArea: {
    position: "absolute",
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
  chip: {
    height: "72%",
    borderRadius: 999,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  chipText: { fontSize: 13, fontWeight: "500" },
  chipTextSelected: { fontWeight: "700" },
});
