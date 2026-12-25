import React from "react";
import { StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useProfileMenu } from "../hooks/useProfileMenu";
import { DropdownMenu } from "./DropdownMenu";
import { SegmentedSwitch } from "./SegmentedSwitch";
import {
  CHART_VIEW_LABELS,
  CHART_VIEW_WIDTH,
  CHART_VIEWS,
  type ChartTopBarProps,
} from "./ChartTopBar.types";

/** Android and web version; iOS uses SwiftUI glass buttons (.ios.tsx). */
export function ChartTopBar(props: ChartTopBarProps) {
  const { profileName, view, onChangeView } = props;
  const { t } = useTranslation();
  const menu = useProfileMenu(props);

  return (
    <View style={styles.bar}>
      {profileName ? <DropdownMenu {...menu} /> : <View />}
      {view && (
        <SegmentedSwitch
          label={t("chart.viewMode")}
          options={CHART_VIEW_LABELS}
          selectedIndex={CHART_VIEWS.indexOf(view)}
          onSelect={(i) => onChangeView(CHART_VIEWS[i])}
          width={CHART_VIEW_WIDTH}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    marginHorizontal: 16,
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
});
