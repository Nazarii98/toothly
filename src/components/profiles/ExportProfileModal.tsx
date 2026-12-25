import React, { useEffect, useRef, useState } from "react";
import { Alert, Platform, StyleSheet, Text, View } from "react-native";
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
import { exportVersion } from "../../utils/profileImport";
import { Sheet } from "../Sheet";
import { SheetButton } from "../SheetButton";
import { PasswordInput } from "../PasswordInput";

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
  const secret = password.trim();

  // A file can be left behind if the app was closed while sharing.
  useEffect(cleanUpExportFiles, []);

  // Every opening starts without a password. It is not cleared on closing, so
  // that the content does not jump while the sheet slides away.
  const visible = !!profile;
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setPassword("");
  }

  const openId = useRef<string | null>(null);
  useEffect(() => {
    openId.current = profile?.id ?? null;
    return () => {
      openId.current = null;
    };
  }, [profile?.id]);

  const buildJson = async (target: Profile): Promise<string> => {
    const data = await loadDataForProfile(target.id);
    const payload: ExportedProfile = {
      version: exportVersion(data, target.child),
      profileName: target.name,
      exportedAt: new Date().toISOString(),
      data,
      child: target.child,
      birthDate: target.birthDate,
    };
    return secret
      ? JSON.stringify({
          version: 1,
          encrypted: true,
          cipher: encryptProfileJson(JSON.stringify(payload), secret),
        })
      : JSON.stringify(payload, null, 2);
  };

  const saveFile = async (target: Profile, json: string) => {
    const file = exportFileName(target.name, new Date());
    if (!(await exportJsonFile(file, json))) return;
    onClose();
    // The Android folder picker gives no confirmation of its own.
    if (Platform.OS === "android") {
      Alert.alert(t("common.done"), t("profiles.exportSaved", { file }));
    }
  };

  const save = () =>
    run(async () => {
      if (!profile) return;
      const showError = () =>
        Alert.alert(t("common.error"), t("profiles.exportError"));
      try {
        const json = await buildJson(profile);
        // The sheet was closed while the records were loading.
        if (openId.current !== profile.id) return;
        // Not awaited: iOS does not always report a cancelled share, and the
        // modal must not stay busy because of that.
        saveFile(profile, json).catch(showError);
      } catch {
        if (openId.current === profile.id) showError();
      }
    });

  const handleSave = () => {
    if (secret) {
      save();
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
          onPress: save,
        },
      ],
    );
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t("profiles.exportTitle")}
    >
      <View style={styles.content}>
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          {t("profiles.exportHint")}
        </Text>
        <PasswordInput
          kind="none"
          placeholder={t("profiles.exportPasswordPlaceholder")}
          value={password}
          onChangeText={setPassword}
          editable={!busy}
        />
        {!!secret && (
          <Text style={[styles.hint, { color: colors.textSecondary }]}>
            {t("profiles.exportPasswordHint")}
          </Text>
        )}
        <SheetButton
          label={t("profiles.exportButton")}
          busy={busy}
          onPress={handleSave}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, gap: 14 },
  hint: { fontSize: 15, lineHeight: 21, marginHorizontal: 4 },
});
