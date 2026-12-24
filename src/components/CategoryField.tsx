import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { FormCard, PickerField } from "./RecordForm";
import { StatusPickerModal } from "./StatusPickerModal";
import type { StatusMaps } from "../types";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maps: StatusMaps;
  disabled?: boolean;
  onManage: () => void;
};

/** Type of a whole-mouth procedure: a card with its picker. */
export function CategoryField({
  label,
  value,
  onChange,
  maps,
  disabled,
  onManage,
}: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <FormCard title={label}>
      <PickerField
        label={label}
        value={maps.labels[value] ?? t("statuses.deletedCategory")}
        disabled={disabled}
        onPress={() => setOpen(true)}
      />
      <StatusPickerModal
        visible={open}
        onClose={() => setOpen(false)}
        title={label}
        selected={value}
        maps={maps}
        onSelect={(v) => {
          onChange(v);
          setOpen(false);
        }}
        onManage={() => {
          setOpen(false);
          onManage();
        }}
        manageLabel={t("common.manageTypes")}
        showColors={false}
      />
    </FormCard>
  );
}
