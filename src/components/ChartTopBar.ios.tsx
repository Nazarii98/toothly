import React from "react";
import { StyleSheet } from "react-native";
import {
  Button,
  ContextMenu,
  Host,
  HStack,
  Label,
  Section,
  Spacer,
} from "@expo/ui/swift-ui";
import {
  accessibilityHint,
  accessibilityLabel,
  buttonStyle,
  foregroundStyle,
  padding,
} from "@expo/ui/swift-ui/modifiers";
import { useTranslation } from "react-i18next";
import { isOwnProfile, type Profile } from "../store/profileStore";
import { useAppTheme } from "../theme";
import { SegmentedPicker } from "./SegmentedSwitch.ios";
import {
  CHART_VIEW_LABELS,
  CHART_VIEW_WIDTH,
  CHART_VIEWS,
  type ChartTopBarProps,
} from "./ChartTopBar.types";

const MAX_NAME_LENGTH = 18;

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
  const { colors } = useAppTheme();
  // SwiftUI would wrap a long name and push the second button off screen.
  const shortName =
    profileName.length > MAX_NAME_LENGTH
      ? `${profileName.slice(0, MAX_NAME_LENGTH - 1).trimEnd()}…`
      : profileName;

  const own = profiles.filter(isOwnProfile);
  const shared = profiles.filter((p) => !isOwnProfile(p));

  const renderProfile = (p: Profile) => (
    <Button
      key={p.id}
      systemImage={p.id === currentProfileId ? "checkmark" : undefined}
      onPress={() => onSelectProfile(p.id)}
    >
      {p.name}
    </Button>
  );

  return (
    <Host colorScheme={colors.isDark ? "dark" : "light"} style={styles.bar}>
      <HStack alignment="center">
        {profileName ? (
          // The glass belongs to the menu itself. A glass button inside the
          // trigger is cut to a rectangle after the menu has closed.
          <ContextMenu
            modifiers={[
              buttonStyle("glass"),
              accessibilityLabel(profileName),
              accessibilityHint(t("chart.profileButton")),
            ]}
          >
            <ContextMenu.Trigger>
              <Label
                title={shortName}
                systemImage="person.circle"
                color={colors.accent}
                modifiers={[
                  foregroundStyle(colors.accent),
                  padding({ horizontal: 4, vertical: 5 }),
                ]}
              />
            </ContextMenu.Trigger>
            <ContextMenu.Items>
              {own.map(renderProfile)}
              {shared.length > 0 ? (
                <Section title={t("profiles.sharedProfiles")}>
                  {shared.map(renderProfile)}
                </Section>
              ) : null}
              <Section>
                <Button systemImage="gearshape" onPress={onManageProfiles}>
                  {t("chart.manageProfiles")}
                </Button>
              </Section>
            </ContextMenu.Items>
          </ContextMenu>
        ) : null}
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
    height: 44,
  },
});
