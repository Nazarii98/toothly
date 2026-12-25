import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useBusy } from "../../hooks/useBusy";
import { useAppTheme } from "../../theme";
import { Sheet } from "../Sheet";
import { SheetButton } from "../SheetButton";
import { TextField } from "../TextField";

type Props = {
  visible: boolean;
  onClose: () => void;
  title: string;
  hint?: string;
  submitLabel: string;
  initialName?: string;
  /**
   * Called with a trimmed, non-empty and changed name. Resolves to whether the
   * sheet may close; shows its own errors.
   */
  onSubmit: (name: string) => Promise<boolean>;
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
  onSubmit,
  footer,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [name, setName] = useState(initialName);
  const [busy, run] = useBusy();
  const trimmed = name.trim();

  // Every opening starts from the current name.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setName(initialName);
  }

  const submit = () =>
    run(async () => {
      if (!trimmed) return;
      if (trimmed === initialName || (await onSubmit(trimmed))) onClose();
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
  hint: { fontSize: 15, lineHeight: 21, marginHorizontal: 4 },
});
