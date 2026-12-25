import React, { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../AuthProvider";
import { useBusy } from "../../hooks/useBusy";
import { findUserByEmail, grantAccess } from "../../store/firestoreService";
import { useAppTheme } from "../../theme";
import { authErrorMessage } from "../../utils/authErrors";
import { settleOrDefer } from "../../utils/settleOrDefer";
import { Sheet } from "../Sheet";
import { SheetButton } from "../SheetButton";
import { TextField } from "../TextField";
import type { Member } from "./ProfileMembers";
import { RoleOptions, type AssignableRole } from "./RoleOptions";

type Props = {
  visible: boolean;
  onClose: () => void;
  profileId: string;
  members: Member[];
  /** Called after closing, once the server has saved the access. */
  onGranted: () => void;
};

export function GiveAccessSheet({
  visible,
  onClose,
  profileId,
  members,
  onGranted,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AssignableRole>("viewer");
  const [busy, run] = useBusy();

  // Every opening starts empty.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setEmail("");
      setRole("viewer");
    }
  }

  const showError = (key: string, e?: unknown) =>
    Alert.alert(t("common.error"), authErrorMessage(e, t, key));

  const submit = () =>
    run(async () => {
      const uid = user?.uid;
      // Not visible: a second tap while the sheet slides away.
      if (!uid || !visible) return;
      const trimmed = email.trim().toLowerCase();
      if (!trimmed) return;
      if (!/^\S+@\S+\.\S+$/.test(trimmed)) {
        return showError("errors.invalidEmail");
      }
      if (trimmed === user.email?.toLowerCase()) {
        return showError("profileAccess.cannotAddSelf");
      }
      try {
        const found = await findUserByEmail(trimmed);
        if (!found) {
          Alert.alert(
            t("profileAccess.userNotFoundTitle"),
            t("profileAccess.userNotFound"),
          );
          return;
        }
        // Compared by id: granting again would overwrite the existing role,
        // the owner's included.
        if (found.uid === uid) return showError("profileAccess.cannotAddSelf");
        if (members.some((m) => m.uid === found.uid)) {
          return showError("profileAccess.alreadyHasAccess");
        }
        const { done } = await settleOrDefer(
          grantAccess(profileId, found.uid, role, uid),
        );
        onClose();
        if (done) onGranted();
      } catch (e) {
        showError("profileAccess.addError", e);
      }
    });

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t("profileAccess.addTitle")}
      locked={busy}
      footer={
        <View style={styles.footer}>
          <SheetButton
            label={t("profileAccess.addButton")}
            busy={busy}
            disabled={!email.trim()}
            onPress={submit}
          />
        </View>
      }
    >
      <View style={styles.fields}>
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          {t("profileAccess.addHint")}
        </Text>
        {/* The keyboard does not submit: the role is chosen after the email. */}
        <TextField
          icon="mail-outline"
          placeholder={t("profileAccess.emailPlaceholder")}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          autoFocus
          editable={!busy}
          returnKeyType="done"
        />
      </View>
      <RoleOptions
        selected={role}
        onSelect={(next) => {
          if (!busy) setRole(next);
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  fields: { paddingHorizontal: 20, gap: 14, marginBottom: 10 },
  hint: { fontSize: 15, lineHeight: 21, marginHorizontal: 4 },
  footer: { paddingHorizontal: 20, paddingTop: 12 },
});
