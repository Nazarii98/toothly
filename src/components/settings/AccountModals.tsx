import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../AuthProvider";
import { useAppTheme } from "../../theme";
import { useBusy } from "../../hooks/useBusy";
import { authErrorMessage, isWrongPasswordError } from "../../utils/authErrors";
import { PasswordInput } from "../PasswordInput";
import { SettingsModal } from "./SettingsModal";

type Props = { visible: boolean; onClose: () => void };

function SubmitButton({
  label,
  busyLabel,
  busy,
  destructive,
  onPress,
}: {
  label: string;
  busyLabel: string;
  busy: boolean;
  destructive?: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  const textColor = destructive ? colors.white : colors.onAccent;
  return (
    <Pressable
      style={[
        styles.submit,
        {
          backgroundColor: destructive ? colors.destructive : colors.accent,
          opacity: busy ? 0.7 : 1,
        },
      ]}
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ disabled: busy, busy }}
    >
      {busy && <ActivityIndicator size="small" color={textColor} />}
      <Text style={[styles.submitText, { color: textColor }]}>
        {busy ? busyLabel : label}
      </Text>
    </Pressable>
  );
}

export function ChangePasswordModal({ visible, onClose }: Props) {
  const { t } = useTranslation();
  const { changePassword } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, run] = useBusy();

  const close = () => {
    setCurrent("");
    setNext("");
    setConfirm("");
    onClose();
  };

  const showError = (message: string) =>
    Alert.alert(t("common.error"), message);

  const submit = () =>
    run(async () => {
      if (!current || !next || !confirm) {
        return showError(t("common.fillAllFields"));
      }
      if (next.length < 6) return showError(t("settings.passwordMinLength"));
      if (next !== confirm) return showError(t("settings.passwordMismatch"));
      if (next === current) return showError(t("settings.passwordSameAsOld"));
      try {
        await changePassword(current, next);
        close();
        Alert.alert(t("common.done"), t("settings.passwordChanged"));
      } catch (e) {
        showError(
          isWrongPasswordError(e)
            ? t("settings.wrongCurrentPassword")
            : authErrorMessage(e, t, "settings.changePasswordError"),
        );
      }
    });

  return (
    <SettingsModal
      visible={visible}
      title={t("settings.changePassword")}
      closeLabel="cancel"
      locked={busy}
      onClose={close}
    >
      <View style={styles.content}>
        <PasswordInput
          placeholder={t("settings.currentPassword")}
          value={current}
          onChangeText={setCurrent}
        />
        <PasswordInput
          kind="new"
          placeholder={t("settings.newPassword")}
          value={next}
          onChangeText={setNext}
        />
        <PasswordInput
          kind="new"
          placeholder={t("settings.confirmNewPassword")}
          value={confirm}
          onChangeText={setConfirm}
          returnKeyType="done"
        />
        <SubmitButton
          label={t("settings.changePassword")}
          busyLabel={t("settings.changing")}
          busy={busy}
          onPress={submit}
        />
      </View>
    </SettingsModal>
  );
}

export function DeleteAccountModal({ visible, onClose }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { deleteAccount } = useAuth();
  const [password, setPassword] = useState("");
  const [busy, run] = useBusy();

  const close = () => {
    setPassword("");
    onClose();
  };

  const submit = () =>
    run(async () => {
      if (!password) {
        Alert.alert(t("common.error"), t("settings.enterPassword"));
        return;
      }
      try {
        await deleteAccount(password);
      } catch (e) {
        Alert.alert(
          t("common.error"),
          isWrongPasswordError(e)
            ? t("settings.wrongPassword")
            : authErrorMessage(e, t, "settings.deleteError"),
        );
      }
    });

  return (
    <SettingsModal
      visible={visible}
      title={t("settings.deleteAccount")}
      destructive
      closeLabel="cancel"
      locked={busy}
      onClose={close}
    >
      <View style={styles.content}>
        <Text style={[styles.warning, { color: colors.textSecondary }]}>
          {t("settings.deleteWarning")}
        </Text>
        <PasswordInput
          placeholder={t("settings.passwordLabel")}
          value={password}
          onChangeText={setPassword}
          returnKeyType="done"
        />
        <SubmitButton
          label={t("settings.deleteForever")}
          busyLabel={t("settings.deleting")}
          busy={busy}
          destructive
          onPress={submit}
        />
      </View>
    </SettingsModal>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 14 },
  warning: { fontSize: 15, lineHeight: 21 },
  submit: {
    height: 48,
    borderRadius: 12,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  submitText: { fontSize: 16, fontWeight: "700" },
});
