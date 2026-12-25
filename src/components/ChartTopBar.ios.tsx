import React from "react";
import { StyleSheet } from "react-native";
import { Host, HStack, Spacer } from "@expo/ui/swift-ui";
import { useTranslation } from "react-i18next";
import { useProfileMenu } from "../hooks/useProfileMenu";
import { useAppTheme } from "../theme";
import { GlassMenu } from "./DropdownMenu.ios";
import { SegmentedPicker } from "./SegmentedSwitch.ios";
import {
  CHART_VIEW_LABELS,
  CHART_VIEW_WIDTH,
  CHART_VIEWS,
  type ChartTopBarProps,
} from "./ChartTopBar.types";

export function ChartTopBar(props: ChartTopBarProps) {
  const { profileName, view, onChangeView } = props;
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const menu = useProfileMenu(props);

  return (
    <Host colorScheme={colors.isDark ? "dark" : "light"} style={styles.bar}>
      <HStack alignment="center">
        {profileName ? <GlassMenu {...menu} /> : null}
        <Spacer />
        {view ? (
          <SegmentedPicker
            label={t("chart.viewMode")}
            options={CHART_VIEW_LABELS}
            selectedIndex={CHART_VIEWS.indexOf(view)}
            onSelect={(i) => onChangeView(CHART_VIEWS[i])}
            width={CHART_VIEW_WIDTH}
          />
        ) : null}
      </HStack>
    </Host>
  );
}

const styles = StyleSheet.create({
  bar: {
    marginHorizontal: 16,
    height: 46,
  },
});
