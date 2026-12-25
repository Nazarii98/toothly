import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useBusy } from "../../hooks/useBusy";
import { useAppTheme } from "../../theme";
import { Sheet } from "../Sheet";
import { SheetButton } from "../SheetButton";
import { TextField } from "../TextField";
import { BirthDateRow } from "./BirthDateRow";

type Props = {
  visible: boolean;
  onClose: () => void;
  title: string;
  hint?: string;
  submitLabel: string;
  initialName?: string;
  /** Also asks for an optional date of birth. */
  withBirthDate?: boolean;
  /**
   * Called with a trimmed, non-empty and changed name, and with the date of
   * birth (YYYY-MM-DD) if there is one. Resolves to whether the sheet may
   * close; shows its own errors.
   */
  onSubmit: (name: string, birthDate: string | null) => Promise<boolean>;
  /** Another way to do the same, below the button. */
  footer?: React.ReactNode;
};

/** Asks for the name of a new profile, or for another name of an old one. */
export function ProfileNameSheet({
  visible,
  onClose,
  title,
  hint,
  submitLabel,
  initialName = "",
  withBirthDate = false,
  onSubmit,
  footer,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [name, setName] = useState(initialName);
  const [birthDate, setBirthDate] = useState<string | null>(null);
  const [openings, setOpenings] = useState(0);
  const [busy, run] = useBusy();
  const trimmed = name.trim();

  // Every opening starts from the current name.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setOpenings(openings + 1);
      setName(initialName);
      setBirthDate(null);
    }
  }

  const submit = () =>
    run(async () => {
      if (!trimmed) return;
      if (trimmed === initialName || (await onSubmit(trimmed, birthDate))) {
        onClose();
      }
    });

  return (
    <Sheet visible={visible} onClose={onClose} title={title} locked={busy}>
      <View style={styles.content}>
        {hint && (
          <Text style={[styles.hint, { color: colors.textSecondary }]}>
            {hint}
          </Text>
        )}
        <TextField
          value={name}
          onChangeText={setName}
          placeholder={t("profiles.namePlaceholder")}
          maxLength={60}
          autoFocus
          editable={!busy}
          returnKeyType="done"
          submitBehavior="submit"
          onSubmitEditing={submit}
        />
        {withBirthDate && (
          <View style={styles.birthDate}>
            <BirthDateRow
              // Closes the wheel left open the last time.
              key={openings}
              value={birthDate}
              onChange={setBirthDate}
              clearable
              disabled={busy}
            />
            <Text style={[styles.note, { color: colors.textSecondary }]}>
              {t("profiles.birthDateHint")}
            </Text>
          </View>
        )}
        <SheetButton
          label={submitLabel}
          busy={busy}
          disabled={!trimmed}
          onPress={submit}
        />
        {footer}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, gap: 14 },
  birthDate: { gap: 6 },
  note: { fontSize: 13, lineHeight: 18, marginHorizontal: 4 },
  hint: { fontSize: 15, lineHeight: 21, marginHorizontal: 4 },
});
