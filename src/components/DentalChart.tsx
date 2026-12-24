import React, { memo } from "react";
import {
  View,
  Image,
  StyleSheet,
  Pressable,
  Text,
  type GestureResponderEvent,
} from "react-native";
import type { ToothId, ToothStatus } from "../types";
import { TOOTH_POSITIONS, type ToothDef } from "../toothPositions";
import { useAppTheme } from "../theme";
import { useTranslation } from "react-i18next";
import { ToothArrows } from "./ToothArrows";

const IMAGE_ASPECT = 399 / 600;
const TOUCH_SIZE_PCT = 8;
const MAX_WIDTH = 640;
/** Farthest from a tooth or its number that a touch still counts as one on it. */
const NEAR_TOOTH_PT = 22;
const RING_WIDTH = 3;
const RING_GAP = 2;

type Props = {
  /** Space available for the chart; it is scaled to fit inside. */
  maxWidth: number;
  maxHeight: number;
  teethStatuses: Record<ToothId, ToothStatus | undefined>;
  statusLabels: Record<string, string>;
  statusColors: Record<string, string>;
  statusBorderColors: Record<string, string>;
  /** Teeth to point at with arrows: those changed on the viewed day. */
  markedTeeth?: ToothId[];
  selectedTooth: ToothId | null;
  /** Reports the touched tooth, or null for the space between the teeth. */
  onSelectTooth: (toothId: ToothId | null) => void;
};

type ToothProps = {
  def: ToothDef;
  imgWidth: number;
  imgHeight: number;
  textColor: string;
  fillColor?: string;
  borderColor?: string;
  label: string;
  hint: string;
  selected: boolean;
  onSelectTooth: Props["onSelectTooth"];
};

/** Position, size and corners of a tooth in points. */
function toothFrame(def: ToothDef, imgWidth: number, imgHeight: number) {
  const { x, y, w, h, r, rtl, rtr, rbl, rbr } = def;
  const pctX = (value: number) => (imgWidth * value) / 100;
  const pctY = (value: number) => (imgHeight * value) / 100;
  const width = pctX(w ?? TOUCH_SIZE_PCT);
  const height = pctY(h ?? TOUCH_SIZE_PCT);
  const radius = r != null ? pctX(r) : width / 2;
  const corner = (value?: number) => (value != null ? pctX(value) : radius);
  return {
    left: pctX(x) - width / 2,
    top: pctY(y) - height / 2,
    width,
    height,
    borderTopLeftRadius: corner(rtl),
    borderTopRightRadius: corner(rtr),
    borderBottomLeftRadius: corner(rbl),
    borderBottomRightRadius: corner(rbr),
  };
}

const numberSize = (imgWidth: number) => Math.max(9, imgWidth * 0.024);

/** The front teeth are smaller than a finger, so a near miss counts too. */
function nearestTooth(
  px: number,
  py: number,
  imgWidth: number,
  imgHeight: number,
): ToothId | null {
  const half = numberSize(imgWidth) * 0.6;
  let nearest: ToothId | null = null;
  let best = NEAR_TOOTH_PT;
  for (const { id, x, y, nx, ny } of TOOTH_POSITIONS) {
    const distance = Math.min(
      Math.hypot((imgWidth * x) / 100 - px, (imgHeight * y) / 100 - py),
      Math.hypot(
        (imgWidth * nx) / 100 + half - px,
        (imgHeight * ny) / 100 + half - py,
      ),
    );
    if (distance < best) {
      best = distance;
      nearest = id;
    }
  }
  return nearest;
}

const Tooth = memo(function Tooth({
  def,
  imgWidth,
  imgHeight,
  textColor,
  fillColor,
  borderColor,
  label,
  hint,
  selected,
  onSelectTooth,
}: ToothProps) {
  const { id, nx, ny } = def;

  return (
    <>
      <Text
        style={[
          styles.toothNum,
          {
            left: (imgWidth * nx) / 100,
            top: (imgHeight * ny) / 100,
            fontSize: numberSize(imgWidth),
            color: textColor,
          },
        ]}
        pointerEvents="none"
        allowFontScaling={false}
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no"
      >
        {id}
      </Text>
      <Pressable
        onPress={() => onSelectTooth(id)}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={hint}
        accessibilityState={{ selected }}
        style={({ pressed }) => [
          styles.touchArea,
          toothFrame(def, imgWidth, imgHeight),
          fillColor != null && {
            backgroundColor: fillColor,
            borderWidth: 2,
            borderColor,
          },
          pressed && styles.pressed,
        ]}
      />
    </>
  );
});

/** A ring around the tooth and its number as a badge: more than just a colour. */
function Selection({
  id,
  imgWidth,
  imgHeight,
}: {
  id: ToothId;
  imgWidth: number;
  imgHeight: number;
}) {
  const { colors } = useAppTheme();
  const def = TOOTH_POSITIONS.find((item) => item.id === id);
  if (!def) return null;

  const frame = toothFrame(def, imgWidth, imgHeight);
  const grown = (by: number) => ({
    left: frame.left - by,
    top: frame.top - by,
    width: frame.width + by * 2,
    height: frame.height + by * 2,
    borderTopLeftRadius: frame.borderTopLeftRadius + by,
    borderTopRightRadius: frame.borderTopRightRadius + by,
    borderBottomLeftRadius: frame.borderBottomLeftRadius + by,
    borderBottomRightRadius: frame.borderBottomRightRadius + by,
  });
  const fontSize = numberSize(imgWidth) * 1.25;

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {/* The gap keeps the ring visible next to a status of the same colour. */}
      <View
        style={[
          styles.ring,
          grown(RING_GAP),
          { borderWidth: RING_GAP, borderColor: colors.bg },
        ]}
      />
      <View
        style={[
          styles.ring,
          grown(RING_GAP + RING_WIDTH),
          { borderWidth: RING_WIDTH, borderColor: colors.accent },
        ]}
      />
      <Text
        style={[
          styles.badge,
          {
            // Grows evenly around the plain number it covers.
            left:
              (imgWidth * def.nx) / 100 + numberSize(imgWidth) * 0.6 - fontSize,
            top:
              (imgHeight * def.ny) / 100 +
              numberSize(imgWidth) * 0.6 -
              fontSize * 0.8,
            width: fontSize * 2,
            borderRadius: fontSize * 0.8,
            fontSize,
            lineHeight: fontSize * 1.6,
            color: colors.onAccent,
            backgroundColor: colors.accent,
          },
        ]}
        allowFontScaling={false}
      >
        {id}
      </Text>
    </View>
  );
}

export const DentalChart = memo(function DentalChart({
  maxWidth,
  maxHeight,
  teethStatuses,
  statusLabels,
  statusColors,
  statusBorderColors,
  markedTeeth,
  selectedTooth,
  onSelectTooth,
}: Props) {
  const { colors } = useAppTheme();
  const { t } = useTranslation();
  const imgWidth = Math.floor(
    Math.min(maxWidth, maxHeight * IMAGE_ASPECT, MAX_WIDTH),
  );
  const imgHeight = imgWidth / IMAGE_ASPECT;
  const sideStyle = {
    top: imgHeight * 0.48,
    fontSize: Math.min(20, imgWidth * 0.053),
    color: colors.text,
  };

  const handleSpacePress = ({ nativeEvent }: GestureResponderEvent) =>
    onSelectTooth(
      nearestTooth(
        nativeEvent.locationX,
        nativeEvent.locationY,
        imgWidth,
        imgHeight,
      ),
    );

  if (imgWidth <= 0) return null;

  return (
    <View style={{ width: imgWidth, height: imgHeight }}>
      <Image
        source={require("../../assets/teeth-chart.png")}
        style={{ width: imgWidth, height: imgHeight }}
        resizeMode="contain"
        accessible={false}
      />
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={handleSpacePress}
        accessible={false}
      />
      {/* The patient's right side is on the left of the chart. */}
      <Text
        style={[styles.helpText, sideStyle, styles.sideStart]}
        allowFontScaling={false}
        pointerEvents="none"
      >
        {t("chart.sideRight")}
      </Text>
      <Text
        style={[styles.helpText, sideStyle, styles.sideEnd]}
        allowFontScaling={false}
        pointerEvents="none"
      >
        {t("chart.sideLeft")}
      </Text>

      {TOOTH_POSITIONS.map((def) => {
        const status = teethStatuses[def.id];
        const name = t(`toothNames.${def.id[1]}`);
        const statusName = status
          ? (statusLabels[status] ?? t("statuses.deletedStatus"))
          : t("tooth.noStatus");
        const statusLabel = markedTeeth?.includes(def.id)
          ? t("chart.changedThisDay", { status: statusName })
          : statusName;
        const selected = def.id === selectedTooth;
        return (
          <Tooth
            key={def.id}
            def={def}
            imgWidth={imgWidth}
            imgHeight={imgHeight}
            textColor={colors.text}
            fillColor={
              status ? (statusColors[status] ?? "#99999966") : undefined
            }
            borderColor={
              status ? (statusBorderColors[status] ?? "#999") : undefined
            }
            label={`${t("tooth.title", { id: def.id })}, ${name}, ${statusLabel}`}
            hint={t(
              selected ? "chart.closeToothHint" : "chart.selectToothHint",
            )}
            selected={selected}
            onSelectTooth={onSelectTooth}
          />
        );
      })}

      {selectedTooth !== null && (
        <Selection
          id={selectedTooth}
          imgWidth={imgWidth}
          imgHeight={imgHeight}
        />
      )}

      {markedTeeth && markedTeeth.length > 0 && (
        <ToothArrows
          teeth={markedTeeth}
          width={imgWidth}
          aspect={IMAGE_ASPECT}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  touchArea: {
    position: "absolute",
    backgroundColor: "transparent",
  },
  pressed: {
    opacity: 0.65,
  },
  helpText: {
    position: "absolute",
    fontWeight: "bold",
  },
  sideStart: {
    left: 10,
  },
  sideEnd: {
    right: 10,
  },
  ring: {
    position: "absolute",
  },
  badge: {
    position: "absolute",
    overflow: "hidden",
    fontWeight: "700",
    textAlign: "center",
  },
  toothNum: {
    position: "absolute",
    fontWeight: "600",
    textAlign: "center",
  },
});
