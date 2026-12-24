import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStableHeaderHeight } from "../src/hooks/useStableHeaderHeight";
import { cardSurface, useAppTheme } from "../src/theme";
import { useAuth } from "../src/AuthProvider";
import {
  getProfileMembers,
  findUserByEmail,
  grantAccess,
  revokeAccess,
  getUserDoc,
  type AccessRole,
  type ProfileAccessEntry,
} from "../src/store/firestoreService";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { useTranslation } from "react-i18next";
import { useBusy } from "../src/hooks/useBusy";
import { authErrorMessage } from "../src/utils/authErrors";
import { EDITOR_COLOR } from "../src/utils/colors";
import { settleOrDefer } from "../src/utils/settleOrDefer";

const ASSIGNABLE_ROLES: AccessRole[] = ["editor", "viewer"];
const ROLE_ORDER: Record<string, number> = { owner: 0, editor: 1, viewer: 2 };

type Member = ProfileAccessEntry & { email?: string };

// Emails do not change, so each user is looked up once per app session.
const emailCache = new Map<string, string>();

async function getEmail(uid: string): Promise<string | undefined> {
  const cached = emailCache.get(uid);
  if (cached) return cached;
  try {
    const email = (await getUserDoc(uid))?.email;
    if (typeof email !== "string" || !email) return undefined;
    emailCache.set(uid, email);
    return email;
  } catch {
    // One unreadable user must not hide the whole list.
    return undefined;
  }
}

export default function ProfileAccessScreen() {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const headerHeight = useStableHeaderHeight();
  const { profileId, profileName } = useLocalSearchParams<{
    profileId: string;
    profileName: string;
  }>();

  const roleLabels: Record<AccessRole, string> = {
    owner: t("profiles.owner"),
    editor: t("profiles.editorBadge"),
    viewer: t("profiles.viewerBadge"),
  };

  /** null until loaded */
  const [members, setMembers] = useState<Member[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [email, setEmail] = useState("");
  const [selectedRole, setSelectedRole] = useState<AccessRole>("viewer");
  const [adding, runAdd] = useBusy();
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const uid = user?.uid;
  const isOwner = members?.some((m) => m.uid === uid && m.role === "owner");

  const refresh = useCallback(async () => {
    if (!profileId) return;
    try {
      const entries = await getProfileMembers(profileId);
      const loaded = await Promise.all(
        entries.map(async (e) => ({ ...e, email: await getEmail(e.uid) })),
      );
      loaded.sort(
        (a, b) =>
          (ROLE_ORDER[a.role] ?? 3) - (ROLE_ORDER[b.role] ?? 3) ||
          (a.email ?? "").localeCompare(b.email ?? ""),
      );
      setMembers(loaded);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, [profileId]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const showError = (key: string, e?: unknown) =>
    Alert.alert(t("common.error"), authErrorMessage(e, t, key));
  const nameOf = (m: Member) => m.email ?? t("profileAccess.unknownUser");

  const handleAdd = () =>
    runAdd(async () => {
      if (!profileId || !uid || !members) return;
      const trimmed = email.trim().toLowerCase();
      if (!trimmed) return showError("profileAccess.enterEmail");
      if (!/^\S+@\S+\.\S+$/.test(trimmed)) {
        return showError("errors.invalidEmail");
      }
      if (trimmed === user?.email?.toLowerCase()) {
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
          grantAccess(profileId, found.uid, selectedRole, uid),
        );
        setEmail("");
        if (done) await refresh();
      } catch (e) {
        showError("profileAccess.addError", e);
      }
    });

  const updateMember = async (
    m: Member,
    errorKey: string,
    operation: () => Promise<void>,
  ) => {
    setBusyUid(m.uid);
    try {
      const { done } = await settleOrDefer(operation());
      if (done) await refresh();
    } catch (e) {
      showError(errorKey, e);
    } finally {
      setBusyUid(null);
    }
  };

  const handleChangeRole = (m: Member) => {
    if (!profileId || !uid) return;
    const newRole: AccessRole = m.role === "editor" ? "viewer" : "editor";
    Alert.alert(
      t("profileAccess.changeRoleTitle"),
      t("profileAccess.changeRoleMessage", { role: roleLabels[newRole] }),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("profileAccess.changeButton"),
          onPress: () =>
            updateMember(m, "profileAccess.changeRoleError", () =>
              grantAccess(profileId, m.uid, newRole, uid),
            ),
        },
      ],
    );
  };

  const handleRemove = (m: Member) => {
    if (!profileId) return;
    Alert.alert(
      t("profileAccess.removeAccessTitle"),
      t("profileAccess.removeAccessMessage", { email: nameOf(m) }),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("common.delete"),
          style: "destructive",
          onPress: () =>
            updateMember(m, "profileAccess.removeError", () =>
              revokeAccess(profileId, m.uid),
            ),
        },
      ],
    );
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: profileName || t("profileAccess.defaultTitle"),
        }}
      />
      <KeyboardAwareScrollView
        style={[styles.container, { backgroundColor: colors.bg }]}
        keyboardShouldPersistTaps="handled"
        enableOnAndroid
        extraScrollHeight={80}
        contentContainerStyle={[
          styles.content,
          { paddingTop: headerHeight + 12, paddingBottom: insets.bottom + 40 },
        ]}
      >
        <Text
          style={[styles.sectionLabel, { color: colors.textTertiary }]}
          accessibilityRole="header"
        >
          {t("profileAccess.membersSection")}
        </Text>

        {!members && loadFailed ? (
          <View style={styles.failed}>
            <Text style={[styles.emptyText, { color: colors.textTertiary }]}>
              {t("profileAccess.loadError")}
            </Text>
            <Pressable
              onPress={refresh}
              hitSlop={12}
              accessibilityRole="button"
            >
              <Text style={[styles.retry, { color: colors.accent }]}>
                {t("history.retry")}
              </Text>
            </Pressable>
          </View>
        ) : !members ? (
          <ActivityIndicator
            size="large"
            color={colors.accent}
            style={{ marginTop: 24 }}
          />
        ) : (
          <View style={[styles.card, cardSurface(colors)]}>
            {members.map((m, idx) => {
              const isOwnerRow = m.role === "owner";
              const initial = (m.email?.[0] ?? "?").toUpperCase();
              const roleColor = isOwnerRow
                ? colors.accent
                : m.role === "editor"
                  ? EDITOR_COLOR
                  : colors.textTertiary;

              return (
                <View key={m.id}>
                  {idx > 0 && (
                    <View
                      style={[
                        styles.separator,
                        { backgroundColor: colors.border },
                      ]}
                    />
                  )}
                  <View style={styles.memberRow}>
                    <View
                      style={[
                        styles.avatar,
                        {
                          backgroundColor: isOwnerRow
                            ? colors.accent
                            : colors.accentBg,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.avatarText,
                          {
                            color: isOwnerRow ? colors.onAccent : colors.accent,
                          },
                        ]}
                      >
                        {initial}
                      </Text>
                    </View>
                    <View style={styles.memberInfo}>
                      <Text
                        style={[styles.memberEmail, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {m.uid === uid
                          ? `${nameOf(m)} (${t("profileAccess.you")})`
                          : nameOf(m)}
                      </Text>
                      <View
                        style={[
                          styles.roleBadge,
                          { backgroundColor: roleColor + "18" },
                        ]}
                      >
                        <Text
                          style={[
                            styles.roleText,
                            {
                              color:
                                m.role === "viewer"
                                  ? colors.textSecondary
                                  : colors.text,
                            },
                          ]}
                        >
                          {roleLabels[m.role] ?? m.role}
                        </Text>
                      </View>
                    </View>
                    {busyUid === m.uid && (
                      <ActivityIndicator color={colors.accent} />
                    )}
                    {isOwner && !isOwnerRow && busyUid !== m.uid && (
                      <View style={styles.memberActions}>
                        <Pressable
                          onPress={() => handleChangeRole(m)}
                          disabled={!!busyUid}
                          style={styles.actionBtn}
                          accessibilityRole="button"
                          accessibilityLabel={`${t("profileAccess.changeRoleTitle")}: ${nameOf(m)}`}
                        >
                          <Ionicons
                            name="swap-horizontal"
                            size={18}
                            color={colors.accent}
                          />
                        </Pressable>
                        <Pressable
                          onPress={() => handleRemove(m)}
                          disabled={!!busyUid}
                          style={styles.actionBtn}
                          accessibilityRole="button"
                          accessibilityLabel={`${t("profileAccess.removeAccessTitle")}: ${nameOf(m)}`}
                        >
                          <Ionicons
                            name="close-circle-outline"
                            size={18}
                            color={colors.destructive}
                          />
                        </Pressable>
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
            {members.length === 0 && (
              <Text style={[styles.emptyText, { color: colors.textTertiary }]}>
                {t("profileAccess.noMembers")}
              </Text>
            )}
          </View>
        )}

        {isOwner && (
          <>
            <Text
              style={[
                styles.sectionLabel,
                { color: colors.textTertiary, marginTop: 28 },
              ]}
            >
              {t("profileAccess.addMember")}
            </Text>
            <View style={[styles.card, cardSurface(colors)]}>
              <View style={styles.addSection}>
                <View
                  style={[
                    styles.inputWrap,
                    {
                      backgroundColor: colors.inputBg,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    name="mail-outline"
                    size={18}
                    color={colors.textTertiary}
                    style={{ marginRight: 8 }}
                  />
                  <TextInput
                    style={[styles.input, { color: colors.text }]}
                    placeholder={t("profileAccess.emailPlaceholder")}
                    placeholderTextColor={colors.textTertiary}
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    accessibilityLabel={t("profileAccess.emailPlaceholder")}
                  />
                </View>

                <View style={styles.roleRow}>
                  <Text
                    style={[
                      styles.rolePickerLabel,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {t("profileAccess.roleLabel")}
                  </Text>
                  {ASSIGNABLE_ROLES.map((r) => {
                    const active = selectedRole === r;
                    return (
                      <Pressable
                        key={r}
                        onPress={() => setSelectedRole(r)}
                        hitSlop={{ top: 8, bottom: 8 }}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: active }}
                        style={[
                          styles.roleChip,
                          {
                            backgroundColor: active
                              ? colors.accent
                              : colors.accentBg,
                            borderColor: active ? colors.accent : "transparent",
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.roleChipText,
                            { color: active ? colors.onAccent : colors.text },
                          ]}
                        >
                          {roleLabels[r]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={[styles.roleHint, { color: colors.textTertiary }]}>
                  {t(
                    selectedRole === "editor"
                      ? "profileAccess.roleHintEditor"
                      : "profileAccess.roleHintViewer",
                  )}
                </Text>

                <Pressable
                  style={[
                    styles.addBtn,
                    {
                      backgroundColor: colors.accent,
                      opacity: adding ? 0.7 : 1,
                    },
                  ]}
                  onPress={handleAdd}
                  disabled={adding}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: adding, busy: adding }}
                >
                  {adding ? (
                    <ActivityIndicator size="small" color={colors.onAccent} />
                  ) : (
                    <>
                      <Ionicons
                        name="person-add"
                        size={18}
                        color={colors.onAccent}
                      />
                      <Text
                        style={[styles.addBtnText, { color: colors.onAccent }]}
                      >
                        {t("profileAccess.addButton")}
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>
            </View>
          </>
        )}
      </KeyboardAwareScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 20 },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  card: {
    borderRadius: 20,
    overflow: "hidden",
  },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 70 },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  avatarText: { fontSize: 16, fontWeight: "700" },
  memberInfo: { flex: 1, gap: 4 },
  memberEmail: { fontSize: 15, fontWeight: "500" },
  roleBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  roleText: { fontSize: 12, fontWeight: "600" },
  memberActions: { flexDirection: "row" },
  actionBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: { padding: 20, textAlign: "center", fontSize: 15 },
  failed: { alignItems: "center" },
  retry: { fontSize: 15, fontWeight: "600" },
  roleHint: { fontSize: 13 },
  addSection: { padding: 16, gap: 12 },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 46,
  },
  input: { flex: 1, fontSize: 15 },
  roleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  rolePickerLabel: { fontSize: 14, fontWeight: "500" },
  roleChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  roleChipText: { fontSize: 14, fontWeight: "600" },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 46,
    borderRadius: 12,
    gap: 8,
  },
  addBtnText: { fontSize: 16, fontWeight: "700" },
});
