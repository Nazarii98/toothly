import React, { useMemo, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { rounded, useAppTheme } from "../theme";
import { ChoiceChip } from "./ChoiceChip";
import { DentalChart } from "./DentalChart";
import type { PresetName } from "./dental3d/engine/pose";
import { Sheet } from "./Sheet";
import { SheetOption } from "./SheetOption";
import { buildChartHistory, getStatusesAt } from "../chartHistory";
import type { AppData, StatusMaps, ToothId } from "../types";
import { milkPlaces, teethOffChart } from "../utils/childTeeth";
import { dentitionAt, toothToCome, type ChildTeeth } from "../utils/dentition";
import { toothTitle } from "../utils/recordForm";

/** Height of the canvas for its width. */
const CHART_RATIO = 1.5;
/** The rest of the sheet, so that the whole chart fits without scrolling. */
const AROUND_CHART = 190;
/** Shows that there are more teeth below the chart. */
const OFF_CHART_ROW = 80;
const MIN_CHART_HEIGHT = 280;

type ChartProps = {
  /** `null` is the whole oral cavity. */
  selected: ToothId | null;
  onSelect: (target: ToothId | null) => void;
  teeth: AppData["teeth"];
  child: ChildTeeth | undefined;
  statusMaps: StatusMaps;
};

type Props = ChartProps & {
  visible: boolean;
  onClose: () => void;
};

export function ToothTargetPicker({ visible, onClose, ...chart }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={t("record.binding")}>
      <SheetOption
        label={t("record.oralCavity")}
        selected={chart.selected === null}
        onPress={() => chart.onSelect(null)}
        leading={<Ionicons name="medical" size={18} color={colors.accent} />}
      />
      <TargetChart {...chart} />
    </Sheet>
  );
}

function TargetChart({
  selected,
  onSelect,
  teeth,
  child,
  statusMaps,
}: ChartProps) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Close to the measured width, so that the sheet opens at its full height.
  const [width, setWidth] = useState(() => Math.min(window.width, 520) - 48);
  const [preset, setPreset] = useState<PresetName>("both");

  const statuses = useMemo(
    () => getStatusesAt(buildChartHistory(teeth), null),
    [teeth],
  );
  const dentition = useMemo(
    () => dentitionAt(teeth, child, null),
    [teeth, child],
  );
  const milkToCome = useMemo(
    () =>
      child && dentition
        ? milkPlaces(
            dentition,
            (place) => toothToCome(place, teeth, child, null) !== place,
          )
        : undefined,
    [teeth, child, dentition],
  );
  const offChart = useMemo(() => teethOffChart(teeth, child), [teeth, child]);

  const room =
    window.height -
    insets.top -
    insets.bottom -
    AROUND_CHART -
    (offChart.length > 0 ? OFF_CHART_ROW : 0);
  const height = Math.min(
    width * CHART_RATIO,
    Math.max(MIN_CHART_HEIGHT, room),
  );

  return (
    <>
      <View
        style={[styles.chart, { height, backgroundColor: colors.bg }]}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        <DentalChart
          maxWidth={width}
          maxHeight={height}
          teethStatuses={statuses}
          statusLabels={statusMaps.labels}
          statusColors={statusMaps.borderColors}
          selectedTooth={selected}
          onSelectTooth={(id) => id && onSelect(id)}
          dentition={dentition}
          milkToCome={milkToCome}
          touchHint={t("record.chooseToothHint")}
          preset={preset}
          onChangePreset={setPreset}
        />
      </View>
      {offChart.length > 0 && (
        <View style={styles.offChart}>
          <Text
            style={[styles.offChartTitle, { color: colors.textSecondary }]}
            accessibilityRole="header"
          >
            {t("record.offChart")}
          </Text>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {offChart.map((id) => (
              <ChoiceChip
                key={id}
                label={id}
                accessibilityLabel={toothTitle(id, t)}
                checked={id === selected}
                onPress={() => onSelect(id)}
              />
            ))}
          </View>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  chart: { ...rounded(24), marginTop: 6, marginHorizontal: 16 },
  offChart: { marginTop: 16, marginHorizontal: 24 },
  offChartTitle: { fontSize: 13, fontWeight: "600", marginBottom: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", columnGap: 8 },
});
