import React, { useEffect, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../../theme";
import { useBusy } from "../../hooks/useBusy";
import type { Profile } from "../../store/profileStore";
import { loadDataForProfile } from "../../store/teethStore";
import type { ExportedProfile } from "../../types";
import { encryptProfileJson } from "../../utils/profileCrypto";
import {
  cleanUpExportFiles,
  exportFileName,
  exportJsonFile,
} from "../../utils/profileExportFile";
import { EXPORT_VERSION } from "../../utils/profileImport";
import { GlassModal } from "../GlassModal";
import { PasswordInput } from "../PasswordInput";
import { ModalActions } from "./ModalActions";

type Props = {
  /** The modal is open while a profile is set. */
  profile: Profile | null;
  onClose: () => void;
};

export function ExportProfileModal({ profile, onClose }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [password, setPassword] = useState("");
  const [busy, run] = useBusy();

  // A file can be left behind if the app was closed while sharing.
  useEffect(cleanUpExportFiles, []);

  const close = () => {
    setPassword("");
    onClose();
  };

  const buildJson = async (target: Profile, date: Date): Promise<string> => {
    const payload: ExportedProfile = {
      version: EXPORT_VERSION,
      profileName: target.name,
      exportedAt: date.toISOString(),
      data: await loadDataForProfile(target.id),
    };
    const secret = password.trim();
    return secret
      ? JSON.stringify({
          version: 1,
          encrypted: true,
          cipher: encryptProfileJson(JSON.stringify(payload), secret),
        })
      : JSON.stringify(payload, null, 2);
  };

  const share = async (target: Profile, json: string, asText: boolean) => {
    if (asText) {
      const title = t(
        password.trim()
          ? "profiles.exportedTitleEncrypted"
          : "profiles.exportedTitle",
        { name: target.name },
      );
      const result = await Share.share({ message: json, title });
      if (result.action !== Share.dismissedAction) close();
      return;
    }
    const file = exportFileName(target.name, new Date());
    if (!(await exportJsonFile(file, json))) return;
    close();
    // The Android folder picker gives no confirmation of its own.
    if (Platform.OS === "android") {
      Alert.alert(t("common.done"), t("profiles.exportSaved", { file }));
    }
  };

  const doExport = (asText: boolean) =>
    run(async () => {
      if (!profile) return;
      const showError = () =>
        Alert.alert(t("common.error"), t("profiles.exportError"));
      try {
        const json = await buildJson(profile, new Date());
        // Not awaited: iOS does not always report a cancelled share, and the
        // modal must not stay busy because of that.
        share(profile, json, asText).catch(showError);
      } catch {
        showError();
      }
    });

  const handleExport = (asText: boolean) => {
    if (password.trim()) {
      doExport(asText);
      return;
    }
    Alert.alert(
      t("profiles.exportUnencryptedTitle"),
      t("profiles.exportUnencryptedMessage"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("profiles.exportUnencryptedConfirm"),
          style: "destructive",
          onPress: () => doExport(asText),
        },
      ],
    );
  };

  return (
    <GlassModal visible={!!profile} onClose={close} cardStyle={styles.card}>
      <Text
        style={[styles.title, { color: colors.text }]}
        accessibilityRole="header"
      >
        {t("profiles.exportTitle")}
      </Text>
      <Text style={[styles.hint, { color: colors.textTertiary }]}>
        {t("profiles.exportHint")}
      </Text>
      <PasswordInput
        kind="none"
        containerStyle={styles.password}
        placeholder={t("profiles.exportPasswordPlaceholder")}
        value={password}
        onChangeText={setPassword}
      />
      {!!password.trim() && (
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          {t("profiles.exportPasswordHint")}
        </Text>
      )}
      <Pressable
        onPress={() => handleExport(true)}
        disabled={busy}
        style={styles.asText}
        accessibilityRole="button"
      >
        <Text style={[styles.asTextLabel, { color: colors.accent }]}>
          {t("profiles.exportAsText")}
        </Text>
      </Pressable>
      <ModalActions
        confirmLabel={t("profiles.exportButton")}
        busy={busy}
        onCancel={close}
        onConfirm={() => handleExport(false)}
      />
    </GlassModal>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20, maxHeight: "80%" },
  title: { fontSize: 18, fontWeight: "700", marginBottom: 4 },
  hint: { fontSize: 13, marginBottom: 12 },
  password: { borderRadius: 16, marginBottom: 12 },
  asText: { alignSelf: "flex-start", paddingVertical: 12, marginBottom: 4 },
  asTextLabel: { fontSize: 15, fontWeight: "600" },
});
