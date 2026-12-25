import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../AuthProvider";
import {
  getProfileMembers,
  getUserDoc,
  grantAccess,
  revokeAccess,
  type AccessRole,
  type ProfileAccessEntry,
} from "../../store/firestoreService";
import { cardSurface, rounded, useAppTheme } from "../../theme";
import { authErrorMessage } from "../../utils/authErrors";
import { settleOrDefer } from "../../utils/settleOrDefer";
import { GiveAccessSheet } from "./GiveAccessSheet";
import { MemberSheet } from "./MemberSheet";
import { ProfileAvatar } from "./ProfileAvatar";
import type { AssignableRole } from "./RoleOptions";

const ROLE_ORDER: Record<string, number> = { owner: 0, editor: 1, viewer: 2 };
/** By then a closed `Sheet` has gone and an alert can be shown. */
const SHEET_GONE_MS = 300;
const ROW_PADDING = 16;
const AVATAR_SIZE = 40;
const ROW_GAP = 14;

export type Member = ProfileAccessEntry & { email?: string };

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

/** Who has access to a profile. Only for its owner: others may not be allowed
 * to read the list. */
export function ProfileMembers({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const uid = useAuth().user?.uid;

  /** null until loaded */
  const [members, setMembers] = useState<Member[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [openMember, setOpenMember] = useState<Member | null>(null);
  const [adding, setAdding] = useState(false);
  const alertTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(alertTimer.current), []);

  const isOwner = members?.some((m) => m.uid === uid && m.role === "owner");

  const roleLabels: Record<AccessRole, string> = {
    owner: t("profiles.owner"),
    editor: t("profiles.editorBadge"),
    viewer: t("profiles.viewerBadge"),
  };
  const nameOf = (m: Member) => m.email ?? t("profileAccess.unknownUser");

  const refresh = useCallback(async () => {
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
      // Offline it fails at once, while the sheet is still closing.
      await new Promise((resolve) => setTimeout(resolve, SHEET_GONE_MS));
      Alert.alert(t("common.error"), authErrorMessage(e, t, errorKey));
    } finally {
      setBusyUid(null);
    }
  };

  const handleChangeRole = (m: Member, role: AssignableRole) => {
    setOpenMember(null);
    if (!uid) return;
    updateMember(m, "profileAccess.changeRoleError", () =>
      grantAccess(profileId, m.uid, role, uid),
    );
  };

  const confirmRemove = (m: Member) =>
    Alert.alert(
      t("profileAccess.removeAccessTitle"),
      t("profileAccess.removeAccessMessage", { email: nameOf(m) }),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("profileAccess.removeButton"),
          style: "destructive",
          onPress: () =>
            updateMember(m, "profileAccess.removeError", () =>
              revokeAccess(profileId, m.uid),
            ),
        },
      ],
    );

  const handleRemove = (m: Member) => {
    setOpenMember(null);
    clearTimeout(alertTimer.current);
    alertTimer.current = setTimeout(() => confirmRemove(m), SHEET_GONE_MS);
  };

  const renderMember = (m: Member) => {
    const name =
      m.uid === uid ? `${nameOf(m)} (${t("profileAccess.you")})` : nameOf(m);
    const role = roleLabels[m.role] ?? m.role;
    const busy = busyUid === m.uid;
    const editable = isOwner && m.role !== "owner";
    const content = (
      <>
        <ProfileAvatar
          name={m.email ?? "?"}
          strong={m.role === "owner"}
          size={AVATAR_SIZE}
        />
        <View style={styles.texts}>
          <Text
            style={[styles.name, { color: colors.text }]}
            numberOfLines={1}
            ellipsizeMode="middle"
          >
            {name}
          </Text>
          <Text style={[styles.role, { color: colors.textSecondary }]}>
            {role}
          </Text>
        </View>
        {busy ? (
          <ActivityIndicator color={colors.accent} />
        ) : (
          editable && (
            <Ionicons name="chevron-forward" size={16} color={colors.chevron} />
          )
        )}
      </>
    );
    if (!editable) {
      return (
        <View style={styles.row} accessible>
          {content}
        </View>
      );
    }
    return (
      <Pressable
        style={({ pressed }) => [
          styles.row,
          pressed && { backgroundColor: colors.statusOptionBg },
        ]}
        onPress={() => setOpenMember(m)}
        disabled={!!busyUid}
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${role}`}
        accessibilityState={{ disabled: !!busyUid, busy }}
      >
        {content}
      </Pressable>
    );
  };

  const separator = (
    <View style={[styles.separator, { backgroundColor: colors.border }]} />
  );

  return (
    <View style={styles.section}>
      <Text
        style={[styles.heading, { color: colors.textSecondary }]}
        accessibilityRole="header"
      >
        {t("profileAccess.membersSection")}
      </Text>
      <View style={[styles.card, cardSurface(colors)]}>
        {members ? (
          <>
            {members.length === 0 && (
              <Text style={[styles.message, { color: colors.textSecondary }]}>
                {t("profileAccess.noMembers")}
              </Text>
            )}
            {members.map((m, i) => (
              <React.Fragment key={m.id}>
                {i > 0 && separator}
                {renderMember(m)}
              </React.Fragment>
            ))}
            {isOwner && (
              <>
                {separator}
                <Pressable
                  style={({ pressed }) => [
                    styles.row,
                    pressed && { backgroundColor: colors.statusOptionBg },
                  ]}
                  onPress={() => setAdding(true)}
                  accessibilityRole="button"
                >
                  <View style={styles.addIcon}>
                    <Ionicons
                      name="person-add-outline"
                      size={22}
                      color={colors.accent}
                    />
                  </View>
                  <Text
                    style={[
                      styles.name,
                      styles.texts,
                      { color: colors.accent },
                    ]}
                  >
                    {t("profileAccess.addMember")}
                  </Text>
                </Pressable>
              </>
            )}
          </>
        ) : loadFailed ? (
          <View style={styles.state}>
            <Text style={[styles.message, { color: colors.textSecondary }]}>
              {t("profileAccess.loadError")}
            </Text>
            <Pressable
              style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
              onPress={refresh}
              accessibilityRole="button"
            >
              <Text style={[styles.retryText, { color: colors.accent }]}>
                {t("history.retry")}
              </Text>
            </Pressable>
          </View>
        ) : (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        )}
      </View>

      <MemberSheet
        member={openMember}
        onClose={() => setOpenMember(null)}
        onChangeRole={handleChangeRole}
        onRemove={handleRemove}
      />
      <GiveAccessSheet
        visible={adding}
        onClose={() => setAdding(false)}
        profileId={profileId}
        members={members ?? []}
        onGranted={refresh}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: 16 },
  heading: {
    fontSize: 15,
    fontWeight: "600",
    marginHorizontal: ROW_PADDING,
    marginBottom: 8,
  },
  card: { ...rounded(20), overflow: "hidden" },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: ROW_PADDING + AVATAR_SIZE + ROW_GAP,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: ROW_GAP,
    minHeight: 64,
    paddingVertical: 10,
    paddingHorizontal: ROW_PADDING,
  },
  texts: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: "500" },
  role: { fontSize: 14 },
  addIcon: { width: AVATAR_SIZE, alignItems: "center" },
  message: { fontSize: 15, textAlign: "center", padding: 16 },
  state: { alignItems: "center", paddingBottom: 8 },
  retry: { minHeight: 44, justifyContent: "center", paddingHorizontal: 16 },
  retryText: { fontSize: 16, fontWeight: "600" },
  pressed: { opacity: 0.6 },
  loading: { height: 64 },
});
