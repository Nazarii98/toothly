import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../../theme";

type Props = {
  confirmLabel: string;
  busy: boolean;
  disabled?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ModalActions({
  confirmLabel,
  busy,
  disabled,
  onCancel,
  onConfirm,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const inactive = busy || disabled;
  return (
    <View style={styles.row}>
      <Pressable
        style={[styles.cancel, busy && { opacity: 0.4 }]}
        onPress={onCancel}
        disabled={busy}
        accessibilityRole="button"
      >
        <Text style={[styles.text, { color: colors.textSecondary }]}>
          {t("common.cancel")}
        </Text>
      </Pressable>
      <Pressable
        style={[
          styles.confirm,
          { backgroundColor: colors.accent, opacity: inactive ? 0.6 : 1 },
        ]}
        onPress={onConfirm}
        disabled={inactive}
        accessibilityRole="button"
        accessibilityLabel={confirmLabel}
        accessibilityState={{ disabled: inactive, busy }}
      >
        {busy ? (
          <ActivityIndicator size="small" color={colors.onAccent} />
        ) : (
          <Text style={[styles.text, { color: colors.onAccent }]}>
            {confirmLabel}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12, justifyContent: "flex-end" },
  cancel: { paddingVertical: 12, paddingHorizontal: 20 },
  confirm: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 16,
    minWidth: 120,
    alignItems: "center",
  },
  text: { fontSize: 16, fontWeight: "600" },
});
