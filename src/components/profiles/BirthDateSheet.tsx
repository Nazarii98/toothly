import React, { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useBusy } from "../../hooks/useBusy";
import { useAppTheme } from "../../theme";
import { Sheet } from "../Sheet";
import { SheetButton, SheetLink } from "../SheetButton";
import { BirthDateRow } from "./BirthDateRow";

type Props = {
  visible: boolean;
  onClose: () => void;
  /** YYYY-MM-DD */
  initial: string | null;
  /** Removing the date then changes the chart, so it is confirmed. */
  hasMilkTeeth: boolean;
  /** Null removes the date. Resolves to whether the sheet may close. */
  onSubmit: (birthDate: string | null) => Promise<boolean>;
};

/** Sets, changes or removes the birth date of a profile. */
export function BirthDateSheet({
  visible,
  onClose,
  initial,
  hasMilkTeeth,
  onSubmit,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [value, setValue] = useState(initial);
  const [openings, setOpenings] = useState(0);
  const [busy, run] = useBusy();

  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setOpenings(openings + 1);
      setValue(initial);
    }
  }

  const submit = (next: string | null) =>
    run(async () => {
      if (next === initial || (await onSubmit(next))) onClose();
    });

  const confirmRemoval = () =>
    Alert.alert(
      t("profiles.birthDateRemoveTitle"),
      t("profiles.birthDateRemoveMessage"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("profiles.birthDateRemove"),
          style: "destructive",
          onPress: () => submit(null),
        },
      ],
    );

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t("profiles.birthDate")}
      locked={busy}
    >
      <View style={styles.content}>
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          {t("profiles.birthDateHint")}
        </Text>
        <BirthDateRow
          // Closes the wheel left open the last time.
          key={openings}
          value={value}
          onChange={setValue}
          disabled={busy}
        />
        <SheetButton
          label={t("common.save")}
          busy={busy}
          disabled={!value}
          onPress={() => submit(value)}
        />
        {initial && (
          <SheetLink
            label={t("profiles.birthDateRemove")}
            destructive
            disabled={busy}
            onPress={hasMilkTeeth ? confirmRemoval : () => submit(null)}
          />
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, gap: 14 },
  hint: { fontSize: 15, lineHeight: 21, marginHorizontal: 4 },
});
