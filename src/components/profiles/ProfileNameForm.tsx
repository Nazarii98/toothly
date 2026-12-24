import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../../theme";
import { useBusy } from "../../hooks/useBusy";

type Props = {
  initialName?: string;
  placeholder: string;
  confirmLabel: string;
  /** Only called with a trimmed, non-empty and changed name. */
  onSubmit: (name: string) => Promise<void>;
  onClose: () => void;
};

/** Inline name field for adding and renaming a profile. */
export function ProfileNameForm({
  initialName = "",
  placeholder,
  confirmLabel,
  onSubmit,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [name, setName] = useState(initialName);
  const [busy, run] = useBusy();
  const trimmed = name.trim();
  const inactive = busy || !trimmed;

  const submit = () =>
    run(async () => {
      if (!trimmed) return;
      if (trimmed === initialName) onClose();
      else await onSubmit(trimmed);
    });

  return (
    <View style={styles.row}>
      <TextInput
        style={[
          styles.input,
          { backgroundColor: colors.inputBg, color: colors.text },
        ]}
        value={name}
        onChangeText={setName}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={colors.textTertiary}
        maxLength={60}
        autoFocus
        editable={!busy}
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <Pressable
        onPress={submit}
        disabled={inactive}
        hitSlop={4}
        style={[
          styles.button,
          { backgroundColor: colors.accent, opacity: inactive ? 0.5 : 1 },
        ]}
        accessibilityRole="button"
        accessibilityLabel={confirmLabel}
        accessibilityState={{ disabled: inactive, busy }}
      >
        {busy ? (
          <ActivityIndicator size="small" color={colors.onAccent} />
        ) : (
          <Ionicons name="checkmark" size={20} color={colors.onAccent} />
        )}
      </Pressable>
      <Pressable
        onPress={onClose}
        disabled={busy}
        hitSlop={4}
        style={[styles.button, { backgroundColor: colors.border }]}
        accessibilityRole="button"
        accessibilityLabel={t("common.cancel")}
      >
        <Ionicons name="close" size={20} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  input: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
});
