import React from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import type { AccessRole } from "../../store/firestoreService";
import { SheetOption } from "../SheetOption";

/** The owner's role cannot be given to anyone. */
export type AssignableRole = Exclude<AccessRole, "owner">;

type Props = {
  selected: AccessRole;
  onSelect: (role: AssignableRole) => void;
};

/** What a person may do in a profile, as a choice in a `Sheet`. */
export function RoleOptions({ selected, onSelect }: Props) {
  const { t } = useTranslation();
  return (
    <View accessibilityRole="radiogroup">
      <SheetOption
        label={t("profiles.editorBadge")}
        description={t("profileAccess.roleHintEditor")}
        selected={selected === "editor"}
        onPress={() => onSelect("editor")}
      />
      <SheetOption
        label={t("profiles.viewerBadge")}
        description={t("profileAccess.roleHintViewer")}
        selected={selected === "viewer"}
        onPress={() => onSelect("viewer")}
      />
    </View>
  );
}
