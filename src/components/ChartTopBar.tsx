import React from "react";
import { StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { ProfileDropdown } from "./ProfileDropdown";
import { SegmentedSwitch } from "./SegmentedSwitch";
import {
  CHART_VIEW_LABELS,
  CHART_VIEW_WIDTH,
  CHART_VIEWS,
  type ChartTopBarProps,
} from "./ChartTopBar.types";

/** Android and web version; iOS uses SwiftUI glass buttons (.ios.tsx). */
export function ChartTopBar({
  profiles,
  currentProfileId,
  profileName,
  view,
  onSelectProfile,
  onManageProfiles,
  onChangeView,
}: ChartTopBarProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.bar}>
      {profileName ? (
        <ProfileDropdown
          profiles={profiles}
          currentProfileId={currentProfileId}
          profileName={profileName}
          onSelectProfile={onSelectProfile}
          onManageProfiles={onManageProfiles}
        />
      ) : (
        <View />
      )}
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
