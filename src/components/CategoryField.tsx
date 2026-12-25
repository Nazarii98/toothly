import React from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { FormCard } from "./RecordForm";
import { TypeChips } from "./TypeChips";
import { optionsWith, type StatusMaps } from "../types";

type Props = {
  value: string;
  /** The type the edited procedure is saved with; offered whatever it is. */
  stored?: string;
  onChange: (value: string) => void;
  maps: StatusMaps;
  disabled?: boolean;
};

/** Type of a whole-mouth procedure. */
export function CategoryField({
  value,
  stored,
  onChange,
  maps,
  disabled,
}: Props) {
  const { t } = useTranslation();
  return (
    <FormCard>
      <View accessibilityRole="radiogroup">
        <TypeChips
          title={t("global.typeLabel")}
          options={optionsWith(maps, stored, t("statuses.deletedCategory"))}
          selected={value}
          disabled={disabled}
          onChange={onChange}
        />
      </View>
    </FormCard>
  );
}
