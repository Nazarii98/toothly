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
/** With the year. */
const LONG_CHIP_WIDTH = 104;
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
              backgroundColor: selected ? colors.accent : undefined,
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

/** Days with changes, one chip each. Days of other years also name the year. */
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
  const scroller = useRef<ScrollView>(null);
  const [viewport, setViewport] = useState(0);

  // Positions are computed, not measured, so the list can open on any day.
  const { chips, contentWidth } = useMemo(() => {
    const months = t("history.monthsShort", {
      returnObjects: true,
    }) as string[];
    const currentYear = new Date().getFullYear();
    let x = 0;
    const items = days.map((day) => {
      const date = new Date(day);
      const year = date.getFullYear();
      const label = formatDay(toDayKey(date), i18n.language, months, "short");
      const isCurrent = year === currentYear;
      const left = x;
      const width = (isCurrent ? CHIP_WIDTH : LONG_CHIP_WIDTH) * scale;
      x += width + GAP;
      return {
        day,
        left,
        width,
        label: isCurrent ? label : `${label} ${year}`,
      };
    });
    return { chips: items, contentWidth: x - GAP };
  }, [days, scale, i18n.language, t]);

  // Half a viewport of space on both sides lets every day be centred, the first
  // and the last included, so the selected chip is never cut.
  const sideFor = (width: number) => Math.max(0, (viewport - width) / 2);
  const start = sideFor(chips[0].width);
  const end = sideFor(chips[chips.length - 1].width);
  const current = chips[index];
  const offset = start + current.left - sideFor(current.width);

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

  const solid = colors.statusOptionBg;
  const clear = hexToRgba(solid, 0);

  return (
    <View style={[styles.row, { height: ROW_HEIGHT * scale }]}>
      <View style={[styles.track, { backgroundColor: solid }]} />
      <ScrollView
        ref={scroller}
        horizontal
        style={styles.list}
        showsHorizontalScrollIndicator={false}
        onLayout={(e) => setViewport(e.nativeEvent.layout.width)}
        contentContainerStyle={{ width: start + contentWidth + end }}
      >
        {/* Mounted once the width is known, already scrolled to the day. */}
        {viewport > 0 && (
          <>
            {chips.map((chip, i) => (
              <Chip
                key={chip.day}
                index={i}
                label={chip.label}
                longDate={longDates[i]}
                selected={i === index}
                left={start + chip.left}
                width={chip.width}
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
  row: { flexDirection: "row", marginHorizontal: 12 },
  // Lower than the row, which is all touchable.
  track: {
    position: "absolute",
    top: "10%",
    bottom: "10%",
    left: 0,
    right: 0,
    borderRadius: 999,
  },
  list: { flex: 1, borderRadius: 999 },
  fade: {
    position: "absolute",
    top: "10%",
    bottom: "10%",
    width: FADE_WIDTH,
  },
  fadeStart: {
    left: 0,
    borderTopLeftRadius: 999,
    borderBottomLeftRadius: 999,
  },
  fadeEnd: {
    right: 0,
    borderTopRightRadius: 999,
    borderBottomRightRadius: 999,
  },
  pressed: { opacity: 0.6 },
  // The whole row height is touchable, the pill inside it is smaller.
  chipArea: {
    position: "absolute",
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
  chip: {
    height: "66%",
    borderRadius: 999,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  chipText: { fontSize: 13, fontWeight: "500" },
  chipTextSelected: { fontWeight: "700" },
});
