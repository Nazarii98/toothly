import React, { useMemo, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../../theme";
import { useBusy } from "../../hooks/useBusy";
import {
  decryptProfileJson,
  isEncryptedPayload,
} from "../../utils/profileCrypto";
import { readPickedFile } from "../../utils/profileExportFile";
import {
  parseExportedProfile,
  type ParsedProfile,
} from "../../utils/profileImport";
import { GlassModal } from "../GlassModal";
import { PasswordInput } from "../PasswordInput";
import { ModalActions } from "./ModalActions";

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Resolves when the profile is created, rejects when it is not. */
  onImport: (parsed: ParsedProfile) => Promise<void>;
};

export function ImportProfileModal({ visible, onClose, onImport }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [busy, run] = useBusy();

  const json = useMemo(() => text.replace(/^\uFEFF/, "").trim(), [text]);
  const encrypted = useMemo(() => !!json && isEncryptedPayload(json), [json]);

  const changeText = (value: string, file: string | null = null) => {
    setText(value);
    setFileName(file);
    setPassword("");
  };

  const close = () => {
    if (busy) return;
    changeText("");
    onClose();
  };

  const showError = (key: string) => Alert.alert(t("common.error"), t(key));

  const pickFile = () =>
    run(async () => {
      try {
        const result = await DocumentPicker.getDocumentAsync({
          // Android often does not know the type of .json files, and exports
          // shared as text are usually saved as .txt.
          type:
            Platform.OS === "android"
              ? "*/*"
              : ["application/json", "text/plain"],
          copyToCacheDirectory: true,
        });
        if (result.canceled) return;
        const { uri, name } = result.assets[0];
        changeText(await readPickedFile(uri), name);
      } catch {
        showError("profiles.openFileError");
      }
    });

  const apply = () =>
    run(async () => {
      let source = json;
      if (encrypted) {
        const secret = password.trim();
        if (!secret) return showError("profiles.importPasswordRequired");
        const { cipher } = JSON.parse(json) as { cipher: string };
        const decrypted = decryptProfileJson(cipher, secret);
        if (!decrypted) return showError("profiles.wrongPasswordOrCorrupted");
        source = decrypted;
      }
      const parsed = parseExportedProfile(source);
      if (!parsed) {
        // A wrong password can also decrypt to meaningless text.
        return showError(
          encrypted
            ? "profiles.wrongPasswordOrCorrupted"
            : "profiles.invalidDataFormat",
        );
      }
      try {
        await onImport(parsed);
        changeText("");
        onClose();
      } catch {
        showError("profiles.importError");
      }
    });

  return (
    <GlassModal visible={visible} onClose={close} cardStyle={styles.card}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text
          style={[styles.title, { color: colors.text }]}
          accessibilityRole="header"
        >
          {t("profiles.importTitle")}
        </Text>
        <Text style={[styles.hint, { color: colors.textTertiary }]}>
          {t("profiles.importHint")}
        </Text>
        <View style={[styles.file, { backgroundColor: colors.accentBg }]}>
          <Pressable
            style={styles.filePick}
            onPress={pickFile}
            disabled={busy}
            accessibilityRole="button"
          >
            <Ionicons name="document-outline" size={20} color={colors.accent} />
            <Text
              style={[styles.fileText, { color: colors.accent }]}
              numberOfLines={1}
              ellipsizeMode="middle"
            >
              {fileName ?? t("profiles.importPickFile")}
            </Text>
          </Pressable>
          {fileName !== null && (
            <Pressable
              onPress={() => changeText("")}
              disabled={busy}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={t("profiles.importRemoveFile")}
            >
              <Ionicons name="close-circle" size={20} color={colors.accent} />
            </Pressable>
          )}
        </View>
        {/* The content of a file is not shown: large texts freeze the input. */}
        {fileName === null && (
          <TextInput
            style={[
              styles.input,
              { backgroundColor: colors.inputBg, color: colors.text },
            ]}
            value={text}
            onChangeText={(value) => changeText(value)}
            placeholder='{"version":1,"profileName":"...","data":{...}}'
            accessibilityLabel={t("profiles.importHint")}
            placeholderTextColor={colors.textTertiary}
            autoCapitalize="none"
            autoCorrect={false}
            smartInsertDelete={false}
            spellCheck={false}
            multiline
          />
        )}
        {encrypted && (
          <PasswordInput
            kind="none"
            containerStyle={styles.password}
            placeholder={t("profiles.importDecryptPasswordPlaceholder")}
            value={password}
            onChangeText={setPassword}
          />
        )}
        <ModalActions
          confirmLabel={t("profiles.importButton")}
          busy={busy}
          disabled={!json}
          onCancel={close}
          onConfirm={apply}
        />
      </ScrollView>
    </GlassModal>
  );
}

const styles = StyleSheet.create({
  card: { maxHeight: "80%" },
  content: { padding: 20 },
  title: { fontSize: 18, fontWeight: "700", marginBottom: 4 },
  hint: { fontSize: 13, marginBottom: 12 },
  file: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  filePick: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
  },
  fileText: { flexShrink: 1, fontSize: 15, fontWeight: "600" },
  password: { borderRadius: 16, marginBottom: 16 },
  input: {
    borderRadius: 16,
    padding: 12,
    fontSize: 13,
    minHeight: 120,
    maxHeight: 200,
    textAlignVertical: "top",
    marginBottom: 16,
  },
});
