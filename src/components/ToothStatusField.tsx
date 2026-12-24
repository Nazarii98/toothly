import React, { useMemo, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../theme";
import { FormCard, PickerField } from "./RecordForm";
import { StatusPickerModal } from "./StatusPickerModal";
import type { StatusMaps, ToothEvent } from "../types";

type Props = {
  /** `undefined` means the record does not change the tooth status. */
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  maps: StatusMaps;
  /** Other events of the same tooth, to tell when a later status wins. */
  otherEvents: ToothEvent[];
  date: Date;
  disabled?: boolean;
  onManage: () => void;
};

/** Optional "this record also changed the tooth status" choice. */
export function ToothStatusField({
  value,
  onChange,
  maps,
  otherEvents,
  date,
  disabled,
  onManage,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [open, setOpen] = useState(false);

  const label = t("record.statusAfterLabel");
  const pickerMaps = useMemo<StatusMaps>(
    () => ({
      ...maps,
      options: [["", t("record.statusNoChange")], ...maps.options],
    }),
    [maps, t],
  );
  const hasNewerStatus =
    !!value &&
    otherEvents.some(
      (e) => !!e.statusAfter && new Date(e.date).getTime() > date.getTime(),
    );

  return (
    <FormCard title={label}>
      <PickerField
        label={label}
        value={
          value
            ? (maps.labels[value] ?? t("statuses.deletedStatus"))
            : t("record.statusNoChange")
        }
        color={value ? maps.borderColors[value] : undefined}
        disabled={disabled}
        onPress={() => setOpen(true)}
      />
      {hasNewerStatus && (
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          {t("record.statusOlderHint")}
        </Text>
      )}
      <StatusPickerModal
        visible={open}
        onClose={() => setOpen(false)}
        title={t("tooth.pickStatus")}
        selected={value ?? ""}
        maps={pickerMaps}
        onSelect={(v) => {
          onChange(v || undefined);
          setOpen(false);
        }}
        onManage={() => {
          setOpen(false);
          onManage();
        }}
        manageLabel={t("tooth.manageStatuses")}
        showEmpty={false}
      />
    </FormCard>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: 13, lineHeight: 18, marginTop: 10 },
});
