import React, { useCallback, useState, useSyncExternalStore } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Stack, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useAuth } from "../src/AuthProvider";
import { useStableHeaderHeight } from "../src/hooks/useStableHeaderHeight";
import { useAppTheme } from "../src/theme";
import {
  addProfile,
  deleteProfile,
  ensureCurrentProfileId,
  getProfiles,
  getProfilesSnapshot,
  invalidateProfileCache,
  isOwnProfile,
  setCurrentProfileId,
  subscribeToProfiles,
  updateProfile,
  type Profile,
} from "../src/store/profileStore";
import { createProfile, revokeAccess } from "../src/store/firestoreService";
import {
  ProfileCard,
  type ProfileAction,
} from "../src/components/profiles/ProfileCard";
import { ProfileNameForm } from "../src/components/profiles/ProfileNameForm";
import { ExportProfileModal } from "../src/components/profiles/ExportProfileModal";
import { ImportProfileModal } from "../src/components/profiles/ImportProfileModal";
import type { ParsedProfile } from "../src/utils/profileImport";
import { authErrorMessage } from "../src/utils/authErrors";
import { settleOrDefer } from "../src/utils/settleOrDefer";

export default function ProfilesScreen() {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const headerHeight = useStableHeaderHeight();
  const { profiles, currentId } = useSyncExternalStore(
    subscribeToProfiles,
    getProfilesSnapshot,
  );

  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<string[]>([]);
  const [exportProfile, setExportProfile] = useState<Profile | null>(null);
  const [importVisible, setImportVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  const own = profiles?.filter(isOwnProfile) ?? [];
  const shared = profiles?.filter((p) => !isOwnProfile(p)) ?? [];

  const refresh = useCallback(async () => {
    try {
      await getProfiles();
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    invalidateProfileCache();
    await refresh();
    setRefreshing(false);
  };

  const showError = (key: string, e?: unknown) =>
    Alert.alert(t("common.error"), authErrorMessage(e, t, key));

  const withBusy = async (
    id: string,
    errorKey: string,
    operation: () => Promise<unknown>,
  ) => {
    setBusyIds((ids) => [...ids, id]);
    try {
      await settleOrDefer(operation());
    } catch (e) {
      showError(errorKey, e);
    } finally {
      setBusyIds((ids) => ids.filter((i) => i !== id));
    }
  };

  const handleSelect = async (id: string) => {
    if (id === currentId) return;
    try {
      await setCurrentProfileId(id);
    } catch (e) {
      showError("profiles.switchError", e);
    }
  };

  const handleAdd = async (name: string) => {
    try {
      await settleOrDefer(addProfile(name));
      setAdding(false);
    } catch (e) {
      showError("profiles.addError", e);
    }
  };

  const handleRename = async (id: string, name: string) => {
    try {
      await settleOrDefer(updateProfile(id, name));
      setEditingId(null);
    } catch (e) {
      showError("profiles.renameError", e);
    }
  };

  const handleDelete = (profile: Profile) => {
    Alert.alert(
      t("profiles.deleteTitle"),
      t("profiles.deleteConfirmMessage", { name: profile.name }),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("common.delete"),
          style: "destructive",
          onPress: () =>
            withBusy(profile.id, "profiles.deleteError", () =>
              deleteProfile(profile.id),
            ),
        },
      ],
    );
  };

  const handleLeave = (profile: Profile) => {
    const uid = user?.uid;
    if (!uid) return;
    Alert.alert(
      t("profiles.leaveTitle"),
      t("profiles.leaveMessage", { name: profile.name }),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("profiles.leaveButton"),
          style: "destructive",
          onPress: () =>
            withBusy(profile.id, "profiles.leaveError", async () => {
              await revokeAccess(profile.id, uid);
              invalidateProfileCache();
              // Picks another profile, or creates one if none is left.
              await ensureCurrentProfileId();
            }),
        },
      ],
    );
  };

  const handleImport = async ({ profile, skipped }: ParsedProfile) => {
    if (!user) throw new Error("Not authenticated");
    const name = profile.profileName || t("profiles.defaultImportedName");
    // One atomic write: a failed import cannot leave an empty profile behind.
    const operation = createProfile(name, user.uid, profile.data).then(
      async () => {
        invalidateProfileCache();
        await refresh();
      },
    );
    const { done } = await settleOrDefer(operation);
    if (!done) return;
    const message = [t("profiles.importSuccess", { name })];
    if (skipped > 0) message.push(t("profiles.importSkipped", { n: skipped }));
    Alert.alert(t("common.done"), message.join("\n"));
  };

  const getActions = (p: Profile): ProfileAction[] => {
    const actions: ProfileAction[] = [];
    const exportAction: ProfileAction = {
      icon: "share-outline",
      label: t("profiles.exportButton"),
      onPress: () => setExportProfile(p),
    };
    if (isOwnProfile(p)) {
      actions.push(
        {
          icon: "pencil-outline",
          label: t("common.edit"),
          onPress: () => setEditingId(p.id),
        },
        exportAction,
        {
          icon: "people-outline",
          label: t("profiles.shareAccess"),
          onPress: () =>
            router.push({
              pathname: "/profile-access",
              params: { profileId: p.id, profileName: p.name },
            }),
        },
      );
      if (own.length > 1) {
        actions.push({
          icon: "trash-outline",
          label: t("common.delete"),
          destructive: true,
          onPress: () => handleDelete(p),
        });
      }
    } else {
      if (p.role === "editor") actions.push(exportAction);
      actions.push({
        icon: "log-out-outline",
        label: t("profiles.leaveButton"),
        destructive: true,
        onPress: () => handleLeave(p),
      });
    }
    return actions;
  };

  const renderProfile = (p: Profile) =>
    editingId === p.id ? (
      <View
        key={p.id}
        style={[
          styles.editCard,
          { backgroundColor: colors.card, shadowColor: colors.shadow },
        ]}
      >
        <ProfileNameForm
          initialName={p.name}
          placeholder={t("profiles.namePlaceholder")}
          confirmLabel={t("common.save")}
          onSubmit={(name) => handleRename(p.id, name)}
          onClose={() => setEditingId(null)}
        />
      </View>
    ) : (
      <ProfileCard
        key={p.id}
        profile={p}
        active={currentId === p.id}
        busy={busyIds.includes(p.id)}
        actions={getActions(p)}
        onSelect={() => handleSelect(p.id)}
      />
    );

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <Stack.Screen options={{ title: t("nav.profiles") }} />
      <KeyboardAvoidingView style={styles.root} behavior="padding">
        <ScrollView
          style={styles.root}
          contentContainerStyle={[
            styles.content,
            { paddingTop: headerHeight + 12 },
          ]}
          scrollIndicatorInsets={{ top: headerHeight + 12 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.isDark ? colors.text : colors.textSecondary}
              progressViewOffset={Platform.OS === "android" ? headerHeight : 0}
            />
          }
        >
          {profiles ? (
            <>
              <Text style={[styles.hint, { color: colors.textTertiary }]}>
                {t("profiles.hint")}
              </Text>
              {own.length > 0 && (
                <View style={styles.section}>
                  <Text
                    style={[
                      styles.sectionLabel,
                      { color: colors.textTertiary },
                    ]}
                    accessibilityRole="header"
                  >
                    {t("profiles.myProfiles")}
                  </Text>
                  {own.map(renderProfile)}
                </View>
              )}
              {shared.length > 0 && (
                <View style={styles.section}>
                  <Text
                    style={[
                      styles.sectionLabel,
                      { color: colors.textTertiary },
                    ]}
                    accessibilityRole="header"
                  >
                    {t("profiles.sharedProfiles")}
                  </Text>
                  {shared.map(renderProfile)}
                </View>
              )}
            </>
          ) : loadFailed ? (
            <View style={styles.state}>
              <Ionicons
                name="cloud-offline-outline"
                size={48}
                color={colors.textTertiary}
              />
              <Text style={[styles.hint, { color: colors.textTertiary }]}>
                {t("profiles.loadError")}
              </Text>
              <Pressable
                onPress={refresh}
                hitSlop={12}
                accessibilityRole="button"
              >
                <Text style={[styles.buttonText, { color: colors.accent }]}>
                  {t("history.retry")}
                </Text>
              </Pressable>
            </View>
          ) : (
            <ActivityIndicator
              size="large"
              color={colors.accent}
              style={styles.state}
            />
          )}
        </ScrollView>

        <View
          style={[
            styles.bottomBar,
            {
              paddingBottom: insets.bottom + 12,
              borderTopColor: colors.border,
            },
          ]}
        >
          {adding ? (
            <ProfileNameForm
              placeholder={t("profiles.newProfilePlaceholder")}
              confirmLabel={t("common.add")}
              onSubmit={handleAdd}
              onClose={() => setAdding(false)}
            />
          ) : (
            <View style={styles.bottomRow}>
              <Pressable
                style={[
                  styles.button,
                  styles.addButton,
                  { backgroundColor: colors.accent },
                ]}
                onPress={() => setAdding(true)}
                accessibilityRole="button"
              >
                <Ionicons name="add" size={20} color={colors.onAccent} />
                <Text style={[styles.buttonText, { color: colors.onAccent }]}>
                  {t("profiles.addProfileButton")}
                </Text>
              </Pressable>
              <Pressable
                style={[styles.button, { backgroundColor: colors.card }]}
                onPress={() => setImportVisible(true)}
                accessibilityRole="button"
              >
                <Ionicons
                  name="document-attach-outline"
                  size={20}
                  color={colors.accent}
                />
                <Text style={[styles.buttonText, { color: colors.accent }]}>
                  {t("profiles.importButtonLabel")}
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>

      <ExportProfileModal
        profile={exportProfile}
        onClose={() => setExportProfile(null)}
      />
      <ImportProfileModal
        visible={importVisible}
        onClose={() => setImportVisible(false)}
        onImport={handleImport}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 20, paddingBottom: 40 },
  hint: { fontSize: 14, marginBottom: 16 },
  section: { gap: 12, marginBottom: 24 },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  editCard: {
    borderRadius: 20,
    padding: 14,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  state: { alignItems: "center", paddingTop: 60, gap: 12 },
  bottomBar: {
    paddingTop: 12,
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  bottomRow: { flexDirection: "row", gap: 10 },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 16,
  },
  addButton: { flex: 1 },
  buttonText: { fontSize: 15, fontWeight: "600" },
});
