import React, {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
} from "react-native";
import Svg, { Defs, Path, RadialGradient, Stop } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import { useToothLabels } from "../hooks/useToothLabels";
import { useAppTheme } from "../theme";
import { hexToRgba, type ToothId, type ToothStatus } from "../types";
import { UNKNOWN_COLOR } from "../utils/colors";
import type { Dentition } from "../utils/dentition";
import { placeOf, type PlaceId } from "../utils/teeth";
import { AccessibleTeeth } from "./AccessibleTeeth";
import {
  chartOf,
  type ChartModel,
  type JawModel,
  type ToothShape,
} from "./chart2d/chartModel";
import { ChartBackdrop } from "./chart2d/ChartBackdrop";
import {
  CHART_HEIGHT,
  CHART_WIDTH,
  findTooth,
  JAW_BORDER,
  numberScale,
  placeChart,
  type ChartView,
  type Jaw,
  type Placement,
} from "./chart2d/geometry";
import { ToothDrawing, type ToothKind } from "./chart2d/ToothDrawing";
import { ToothNumbers } from "./chart2d/ToothNumbers";
import { useReduceMotion } from "./ChartHistoryMotion";
import { NUMBER_SIZE } from "./chartNumbers";
import type { PresetName } from "./dental3d/engine/pose";
import { PresetButtons } from "./PresetButtons";
import { ToothArrows } from "./ToothArrows";

const ZOOM_MS = 360;

type Props = {
  /** Space available for the chart; it is scaled to fit inside. */
  maxWidth: number;
  maxHeight: number;
  teethStatuses: Record<ToothId, ToothStatus | undefined>;
  statusLabels: Record<string, string>;
  /** Solid status colours, the same on every screen. */
  statusColors: Record<string, string>;
  /** Teeth to point at with arrows: those changed on the viewed day. */
  markedTeeth?: ToothId[];
  selectedTooth: ToothId | null;
  /**
   * A child's teeth, or null for all 32. Then a touch reports the tooth that is
   * there, or the one to come if the place is empty.
   */
  dentition?: Dentition | null;
  /** Empty places that wait for a milk tooth, not for the permanent one. */
  milkToCome?: PlaceId[];
  /** For screen readers: what a touch does, if not opening the tooth card. */
  touchHint?: string;
  /** The part of the mouth in view, shared with the 3D chart. */
  preset: PresetName;
  onChangePreset: (preset: PresetName) => void;
  /** Reports the touched tooth, or null for the space between the teeth. */
  onSelectTooth: (toothId: ToothId | null) => void;
};

const kindOf = (status: ToothStatus | undefined): ToothKind =>
  status === "extracted" ? "socket" : status === "crown" ? "metal" : "enamel";

type JawProps = Pick<
  Props,
  "teethStatuses" | "statusColors" | "markedTeeth" | "selectedTooth"
> & {
  jaw: Jaw;
  model: JawModel;
  /** Points per unit of the canvas. */
  unit: number;
  /** Height of the tooth numbers in points. */
  numberSize: number;
  pressedTooth: ToothId | null;
};

/** One jaw with its numbers and arrows, at its place on the whole canvas. */
const JawDrawing = memo(function JawDrawing({
  jaw,
  model,
  unit,
  numberSize,
  teethStatuses,
  statusColors,
  markedTeeth,
  selectedTooth,
  pressedTooth,
}: JawProps) {
  const { colors } = useAppTheme();
  const shapes = model.teeth;
  const top = jaw === "upper" ? 0 : JAW_BORDER;
  const tall = jaw === "upper" ? JAW_BORDER : CHART_HEIGHT - JAW_BORDER;
  const marked = useMemo(
    () =>
      shapes.filter((tooth) =>
        // The tooth that fell out on this day has left an empty place.
        markedTeeth?.some((id) => placeOf(id) === placeOf(tooth.id)),
      ),
    [markedTeeth, shapes],
  );

  const colorOf = (status: ToothStatus) =>
    statusColors[status] ?? UNKNOWN_COLOR;
  const usedStatuses = [...new Set(Object.values(teethStatuses))].filter(
    (status): status is ToothStatus =>
      status !== undefined && kindOf(status) !== "socket",
  );
  // Status ids may contain characters that a reference to a gradient may not.
  const tintIds = new Map(
    usedStatuses.map((status, i) => [status, `status${i}`]),
  );

  const selected = shapes.find((tooth) => tooth.id === selectedTooth);
  // Neighbours cover the outline of a tooth to come, never the other way round.
  const others = [
    ...shapes.filter((tooth) => tooth.empty),
    ...shapes.filter((tooth) => !tooth.empty),
  ].filter((tooth) => tooth !== selected);

  const drawTooth = (shape: ToothShape) => {
    const status = teethStatuses[shape.id];
    return (
      <ToothDrawing
        key={shape.id}
        shape={shape}
        kind={kindOf(status)}
        tintId={status && tintIds.get(status)}
        tintColor={status && colorOf(status)}
        pressed={shape.id === pressedTooth}
      />
    );
  };

  return (
    <>
      <Svg
        style={{ position: "absolute", top: top * unit }}
        width={CHART_WIDTH * unit}
        height={tall * unit}
        viewBox={`0 ${top} ${CHART_WIDTH} ${tall}`}
      >
        <Defs>
          {usedStatuses.map((status) => {
            const solid = kindOf(status) === "metal";
            return (
              <RadialGradient
                key={status}
                id={tintIds.get(status)}
                cx="0.5"
                cy="0.48"
                r="0.62"
              >
                {/* The enamel shows through towards the edge. */}
                <Stop
                  offset="0"
                  stopColor={colorOf(status)}
                  stopOpacity={solid ? 0.9 : 0.72}
                />
                <Stop
                  offset="0.55"
                  stopColor={colorOf(status)}
                  stopOpacity={solid ? 0.85 : 0.5}
                />
                <Stop
                  offset="1"
                  stopColor={colorOf(status)}
                  stopOpacity={solid ? 0.8 : 0.12}
                />
              </RadialGradient>
            );
          })}
        </Defs>
        <ChartBackdrop jaw={model} />
        {others.map(drawTooth)}
        {/* Last, so that the neighbours do not cover its ring. */}
        {selected && (
          <>
            <Path
              d={selected.outline}
              stroke={colors.accent}
              strokeWidth={4}
              strokeLinejoin="round"
            />
            {/* The gap keeps the ring visible around a similar colour. */}
            <Path
              d={selected.outline}
              stroke={colors.bg}
              strokeWidth={1.8}
              strokeLinejoin="round"
            />
            {selected.empty && <Path d={selected.outline} fill="url(#gum)" />}
            {drawTooth(selected)}
          </>
        )}
      </Svg>
      {marked.length > 0 && <ToothArrows teeth={marked} unit={unit} />}
      <ToothNumbers
        teeth={shapes}
        marked={marked}
        selected={selected?.id}
        unit={unit}
        size={numberSize}
        width={CHART_WIDTH * unit}
        height={CHART_HEIGHT * unit}
      />
    </>
  );
});

type Motion = Record<"x" | "y" | "scale" | Jaw | "edges", Animated.Value>;

/**
 * The canvas is laid out once, as large as it gets, and only moved and scaled
 * after that: drawing it again for every view would delay the movement.
 */
function getMotion(place: Placement, unit: number, view: ChartView) {
  return {
    // Scaling is around the middle of the canvas.
    x: place.left + ((place.unit - unit) * CHART_WIDTH) / 2,
    y: place.top + ((place.unit - unit) * CHART_HEIGHT) / 2,
    scale: place.unit / unit,
    upper: view === "lower" ? 0 : 1,
    lower: view === "upper" ? 0 : 1,
  };
}

const glide = (value: Animated.Value, toValue: number) =>
  Animated.timing(value, {
    toValue,
    duration: ZOOM_MS,
    easing: Easing.inOut(Easing.cubic),
    useNativeDriver: true,
  });

/** A jaw goes early and comes late, away from the edge of the chart. */
const fade = (value: Animated.Value, toValue: number, wait: boolean) =>
  Animated.timing(value, {
    toValue,
    delay: wait && toValue === 1 ? ZOOM_MS * 0.35 : 0,
    duration: ZOOM_MS * 0.6,
    easing: Easing.inOut(Easing.quad),
    useNativeDriver: true,
  });

const fadeEdges = (value: Animated.Value, toValue: number) =>
  Animated.timing(value, { toValue, duration: 60, useNativeDriver: true });

export const DentalChart = memo(function DentalChart({
  maxWidth,
  maxHeight,
  teethStatuses,
  statusLabels,
  statusColors,
  markedTeeth,
  selectedTooth,
  dentition,
  milkToCome,
  touchHint,
  onSelectTooth,
  preset,
  onChangePreset,
  hidden = false,
}: Props & {
  /** Kept ready behind the 3D chart; the view then changes without moving. */
  hidden?: boolean;
}) {
  const still = useReduceMotion();
  const chart = useMemo(
    () => chartOf(dentition, milkToCome),
    [dentition, milkToCome],
  );
  const shown = useMemo(
    () => [...chart.upper.teeth, ...chart.lower.teeth],
    [chart],
  );
  const labels = useToothLabels(
    teethStatuses,
    statusLabels,
    markedTeeth,
    shown,
  );
  const [pressedTooth, setPressedTooth] = useState<ToothId | null>(null);
  // The flat chart has no front view.
  const view: ChartView = preset === "front" ? "both" : preset;

  const width = Math.floor(maxWidth);
  const height = Math.floor(maxHeight);
  const place = placeChart(view, width, height);
  const bothUnit = placeChart("both", width, height).unit;
  const unit = Math.max(
    placeChart("upper", width, height).unit,
    placeChart("lower", width, height).unit,
    bothUnit,
  );

  const [motion] = useState<Motion>(() => {
    const at = getMotion(place, unit, view);
    return {
      x: new Animated.Value(at.x),
      y: new Animated.Value(at.y),
      scale: new Animated.Value(at.scale),
      upper: new Animated.Value(at.upper),
      lower: new Animated.Value(at.lower),
      edges: new Animated.Value(0),
    };
  });
  const running = useRef<Animated.CompositeAnimation | null>(null);

  const jump = (to: ReturnType<typeof getMotion>) => {
    running.current?.stop();
    running.current = null;
    motion.x.setValue(to.x);
    motion.y.setValue(to.y);
    motion.scale.setValue(to.scale);
    motion.upper.setValue(to.upper);
    motion.lower.setValue(to.lower);
    motion.edges.setValue(0);
  };

  const moveTo = (to: ReturnType<typeof getMotion>) => {
    // Every value goes on from where it is, also in the middle of a move.
    // Then both jaws may be faint already, and the next one comes at once.
    const resting = running.current === null;
    running.current?.stop();
    const animation = Animated.parallel([
      glide(motion.x, to.x),
      glide(motion.y, to.y),
      glide(motion.scale, to.scale),
      fade(motion.upper, to.upper, resting),
      fade(motion.lower, to.lower, resting),
      Animated.sequence([
        fadeEdges(motion.edges, 1),
        Animated.delay(ZOOM_MS - 120),
        fadeEdges(motion.edges, 0),
      ]),
    ]);
    running.current = animation;
    animation.start(({ finished }) => {
      if (finished && running.current === animation) running.current = null;
    });
  };

  const last = useRef({ width, height, view, hidden });
  useLayoutEffect(() => {
    const before = last.current;
    last.current = { width, height, view, hidden };
    // Another space, e.g. after the device was turned.
    const resized = width !== before.width || height !== before.height;
    // Not on mounting: an animation started before the space is known can end
    // after the chart was placed and leave it with no size.
    if (!resized && view === before.view && hidden === before.hidden) return;
    const to = getMotion(place, unit, view);
    if (still || resized || hidden || before.hidden) jump(to);
    else moveTo(to);
  }, [width, height, view, hidden]);

  useEffect(() => () => running.current?.stop(), []);

  if (width <= 0 || height <= 0) return null;

  const touchedTooth = ({ nativeEvent }: GestureResponderEvent) =>
    findTooth(
      chart,
      (nativeEvent.locationX - place.left) / place.unit,
      (nativeEvent.locationY - place.top) / place.unit,
      view,
    );

  return (
    <View style={[styles.frame, { width, height }]}>
      <Canvas
        motion={motion}
        unit={unit}
        // In the smaller view of both jaws the numbers get their normal size.
        numberSize={(NUMBER_SIZE * numberScale(bothUnit) * unit) / bothUnit}
        chart={chart}
        labels={labels}
        touchHint={touchHint}
        teethStatuses={teethStatuses}
        statusColors={statusColors}
        markedTeeth={markedTeeth}
        selectedTooth={selectedTooth}
        pressedTooth={pressedTooth}
        onSelectTooth={onSelectTooth}
      />

      <Pressable
        style={StyleSheet.absoluteFill}
        onPressIn={(event) => setPressedTooth(touchedTooth(event))}
        onPressOut={() => setPressedTooth(null)}
        onPress={(event) => onSelectTooth(touchedTooth(event))}
        accessible={false}
      />

      <PresetButtons flat active={view} onSelect={onChangePreset} />
    </View>
  );
});

type CanvasProps = Omit<JawProps, "jaw" | "model"> & {
  motion: Motion;
  chart: ChartModel;
  labels: Record<ToothId, string>;
  touchHint?: string;
  onSelectTooth: Props["onSelectTooth"];
};

/** Everything that moves. Does not render again when only the view changes. */
const Canvas = memo(function Canvas({
  motion,
  chart,
  labels,
  touchHint,
  onSelectTooth,
  ...drawing
}: CanvasProps) {
  const { colors } = useAppTheme();
  const { unit, selectedTooth } = drawing;
  return (
    <>
      <Animated.View
        style={[
          styles.canvas,
          {
            width: CHART_WIDTH * unit,
            height: CHART_HEIGHT * unit,
            transform: [
              { translateX: motion.x },
              { translateY: motion.y },
              { scale: motion.scale },
            ],
          },
        ]}
        pointerEvents="none"
      >
        {(["upper", "lower"] as const).map((jaw) => (
          <Animated.View
            key={jaw}
            style={[StyleSheet.absoluteFill, { opacity: motion[jaw] }]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <JawDrawing jaw={jaw} model={chart[jaw]} {...drawing} />
          </Animated.View>
        ))}
        <AccessibleTeeth
          chart={chart}
          labels={labels}
          selectedTooth={selectedTooth}
          touchHint={touchHint}
          onSelectTooth={onSelectTooth}
        />
      </Animated.View>

      {/* While the chart moves it runs over the edges; this softens the cut. */}
      {(["top", "bottom"] as const).map((edge) => (
        <Animated.View
          key={edge}
          style={[styles.edge, { [edge]: 0, opacity: motion.edges }]}
          pointerEvents="none"
        >
          <LinearGradient
            colors={
              edge === "top"
                ? [colors.bg, hexToRgba(colors.bg, 0)]
                : [hexToRgba(colors.bg, 0), colors.bg]
            }
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ))}
    </>
  );
});

const styles = StyleSheet.create({
  // A jaw on its way out must not cover the rest of the screen.
  frame: { overflow: "hidden" },
  edge: { position: "absolute", left: 0, right: 0, height: 56 },
  canvas: { position: "absolute", left: 0, top: 0 },
});
