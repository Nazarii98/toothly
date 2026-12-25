import { useTranslation } from "react-i18next";
import type { ChartTopBarProps } from "../components/ChartTopBar.types";
import type { DropdownMenuProps } from "../components/DropdownMenu.types";
import { isOwnProfile, type Profile } from "../store/profileStore";

const toItem = ({ id, name }: Profile) => ({ key: id, label: name });

/** The menu that switches between the profiles, opens the page of the current
 * one and adds a new one. */
export function useProfileMenu({
  profiles,
  currentProfileId,
  profileName,
  onSelectProfile,
  onOpenProfile,
  onAddProfile,
}: ChartTopBarProps): DropdownMenuProps {
  const { t } = useTranslation();
  const shared = profiles.filter((p) => !isOwnProfile(p)).map(toItem);
  return {
    label: profileName,
    hint: t("chart.profileButton"),
    iosIcon: "person.circle",
    androidIcon: "person-circle-outline",
    sections: [
      { items: profiles.filter(isOwnProfile).map(toItem) },
      ...(shared.length > 0
        ? [{ title: t("profiles.sharedProfiles"), items: shared }]
        : []),
    ],
    selectedKey: currentProfileId,
    onSelect: onSelectProfile,
    actions: [
      {
        label: t("chart.profileSettings"),
        iosIcon: "gearshape",
        androidIcon: "settings-outline",
        onPress: onOpenProfile,
      },
      {
        label: t("profiles.addProfileButton"),
        iosIcon: "plus",
        androidIcon: "add",
        onPress: onAddProfile,
      },
    ],
  };
}
