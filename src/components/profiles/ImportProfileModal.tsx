import React, { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useAppTheme, rounded } from "../../theme";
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
import { Sheet } from "../Sheet";
import { SheetButton } from "../SheetButton";
import { PasswordInput } from "../PasswordInput";

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Resolves when the profile is created, rejects when it is not. */
  onImport: (parsed: ParsedProfile) => Promise<void>;
};

type Content =
  | { encrypted: false; parsed: ParsedProfile }
  | { encrypted: true; cipher: string };

/** "Salted__" in base64: everything encrypted by the app starts with it. */
const CIPHER_PREFIX = "U2FsdGVkX1";

/** Finds out all that can be known without a password; null for a wrong file. */
function readContent(text: string): Content | null {
  const json = text.replace(/^\uFEFF/, "").trim();
  if (isEncryptedPayload(json)) {
    const { cipher } = JSON.parse(json) as { cipher: string };
    return cipher.startsWith(CIPHER_PREFIX)
      ? { encrypted: true, cipher }
      : null;
  }
  const parsed = parseExportedProfile(json);
  return parsed && { encrypted: false, parsed };
}

export function ImportProfileModal({ visible, onClose, onImport }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [file, setFile] = useState<{ name: string; content: Content } | null>(
    null,
  );
  const [password, setPassword] = useState("");
  const [busy, run] = useBusy();

  const changeFile = (next: typeof file) => {
    setFile(next);
    setPassword("");
  };

  // Cleared on opening and not on closing, so that the content does not jump
  // while the sheet slides away.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) changeFile(null);
  }

  const showError = (key: string) => Alert.alert(t("common.error"), t(key));

  const pickFile = () =>
    run(async () => {
      try {
        const result = await DocumentPicker.getDocumentAsync({
          // Android often does not know the type of .json files, and copies
          // that were once shared as text are usually saved as .txt.
          type:
            Platform.OS === "android"
              ? "*/*"
              : ["application/json", "text/plain"],
          copyToCacheDirectory: true,
        });
        if (result.canceled) return;
        const { uri, name } = result.assets[0];
        const content = readContent(await readPickedFile(uri));
        if (!content) return showError("profiles.invalidDataFormat");
        changeFile({ name, content });
      } catch {
        showError("profiles.openFileError");
      }
    });

  const decrypt = (cipher: string): ParsedProfile | null => {
    const secret = password.trim();
    if (!secret) {
      showError("profiles.importPasswordRequired");
      return null;
    }
    const json = decryptProfileJson(cipher, secret);
    // A wrong password can also decrypt to meaningless text.
    const parsed = json ? parseExportedProfile(json) : null;
    if (!parsed) showError("profiles.wrongPasswordOrCorrupted");
    return parsed;
  };

  const restore = () =>
    run(async () => {
      if (!file) return;
      const { content } = file;
      const parsed = content.encrypted
        ? decrypt(content.cipher)
        : content.parsed;
      if (!parsed) return;
      try {
        await onImport(parsed);
        onClose();
      } catch {
        showError("profiles.importError");
      }
    });

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t("profiles.importTitle")}
      locked={busy}
    >
      <View style={styles.content}>
        {file ? (
          <>
            <View style={[styles.file, { backgroundColor: colors.inputBg }]}>
              <Ionicons
                name="document-outline"
                size={20}
                color={colors.accent}
              />
              <Text
                style={[styles.fileName, { color: colors.text }]}
                numberOfLines={1}
                ellipsizeMode="middle"
              >
                {file.name}
              </Text>
              <Pressable
                style={({ pressed }) => [
                  styles.remove,
                  { opacity: busy || pressed ? 0.6 : 1 },
                ]}
                onPress={() => changeFile(null)}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={t("profiles.importRemoveFile")}
              >
                <Ionicons
                  name="close-circle"
                  size={20}
                  color={colors.textTertiary}
                />
              </Pressable>
            </View>
            {file.content.encrypted && (
              <PasswordInput
                kind="none"
                placeholder={t("profiles.importDecryptPasswordPlaceholder")}
                value={password}
                onChangeText={setPassword}
                editable={!busy}
                returnKeyType="done"
                submitBehavior="submit"
                onSubmitEditing={restore}
              />
            )}
            <SheetButton
              label={t("profiles.importButton")}
              busy={busy}
              onPress={restore}
            />
          </>
        ) : (
          <>
            <Text style={[styles.hint, { color: colors.textSecondary }]}>
              {t("profiles.importHint")}
            </Text>
            <SheetButton
              label={t("profiles.importPickFile")}
              busy={busy}
              onPress={pickFile}
            />
          </>
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, gap: 14 },
  hint: { fontSize: 15, lineHeight: 21, marginHorizontal: 4 },
  file: {
    ...rounded(16),
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 50,
    paddingLeft: 14,
    paddingRight: 3,
  },
  fileName: { flex: 1, fontSize: 16 },
  remove: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});
