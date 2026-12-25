import React, {
  useCallback,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../src/AuthProvider";
import { useBusy } from "../../src/hooks/useBusy";
import { useStableHeaderHeight } from "../../src/hooks/useStableHeaderHeight";
import { useAppTheme } from "../../src/theme";
import {
  deleteProfile,
  ensureCurrentProfileId,
  getProfiles,
  getProfilesSnapshot,
  invalidateProfileCache,
  isOwnProfile,
  setCurrentProfileId,
  subscribeToProfiles,
  updateProfile,
  updateProfileBirth,
  type Profile,
} from "../../src/store/profileStore";
import { revokeAccess } from "../../src/store/firestoreService";
import { SheetButton } from "../../src/components/SheetButton";
import {
  SettingsRow,
  SettingsSection,
} from "../../src/components/settings/SettingsSection";
import { BirthDateSheet } from "../../src/components/profiles/BirthDateSheet";
import { ExportProfileModal } from "../../src/components/profiles/ExportProfileModal";
import { ProfileAvatar } from "../../src/components/profiles/ProfileAvatar";
import { ProfileMembers } from "../../src/components/profiles/ProfileMembers";
import { ProfileNameSheet } from "../../src/components/profiles/ProfileNameSheet";
import { SHEET_GONE_MS } from "../../src/components/profiles/timing";
import { authErrorMessage } from "../../src/utils/authErrors";
import { isChild, parseBirthDate } from "../../src/utils/childTeeth";
import { firstParam, formatShortDate } from "../../src/utils/recordForm";
import { settleOrDefer } from "../../src/utils/settleOrDefer";

type Shown = { profile: Profile; isCurrent: boolean; canDelete: boolean };

export default function ProfileScreen() {
  const { t, i18n } = useTranslation();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const headerHeight = useStableHeaderHeight();
  const id = firstParam(useLocalSearchParams<{ id: string }>().id);
  const { profiles, currentId } = useSyncExternalStore(
    subscribeToProfiles,
    getProfilesSnapshot,
  );

  const [loadFailed, setLoadFailed] = useState(false);
  const [openSheet, setOpenSheet] = useState<
    "rename" | "birthDate" | "export" | null
  >(null);
  const afterSheet = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const [opening, runOpen] = useBusy();
  const [, runRemoval] = useBusy();
  /** The page as it was when deleting or leaving began: the profile disappears
   * from the store before the page is closed. */
  const [removing, setRemoving] = useState<Shown | null>(null);

  const found = profiles?.find((p) => p.id === id);
  const live: Shown | null = found
    ? {
        profile: found,
        isCurrent: currentId === id,
        canDelete: (profiles?.filter(isOwnProfile).length ?? 0) > 1,
      }
    : null;
  const shown = removing ?? live;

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
      return () => clearTimeout(afterSheet.current);
    }, [refresh]),
  );

  const containerStyle = [styles.root, { backgroundColor: colors.bg }];

  if (!shown) {
    return (
      <View style={[containerStyle, styles.state]}>
        {!profiles && !loadFailed ? (
          <ActivityIndicator size="large" color={colors.accent} />
        ) : (
          <Text style={[styles.message, { color: colors.textSecondary }]}>
            {t(profiles ? "profiles.unavailable" : "profiles.loadError")}
          </Text>
        )}
        {!profiles && loadFailed && (
          <Pressable
            style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
            onPress={refresh}
            accessibilityRole="button"
          >
            <Text style={[styles.retryText, { color: colors.accent }]}>
              {t("history.retry")}
            </Text>
          </Pressable>
        )}
      </View>
    );
  }

  const { profile, isCurrent, canDelete } = shown;
  const isOwn = isOwnProfile(profile);
  const canExport = isOwn || profile.role === "editor";
  const subtitle = [
    isCurrent && t("profiles.current"),
    !isOwn &&
      t(
        profile.role === "editor"
          ? "profiles.editorBadge"
          : "profiles.viewerBadge",
      ),
  ]
    .filter(Boolean)
    .join(" · ");

  const showError = (key: string, e?: unknown) =>
    Alert.alert(t("common.error"), authErrorMessage(e, t, key));

  const handleOpen = () =>
    runOpen(async () => {
      try {
        await setCurrentProfileId(profile.id);
        router.dismissTo("/");
      } catch (e) {
        showError("profiles.switchError", e);
      }
    });

  const handleRename = async (name: string) => {
    try {
      await settleOrDefer(updateProfile(profile.id, name));
      return true;
    } catch (e) {
      showError("profiles.renameError", e);
      return false;
    }
  };

  const openTeeth = (birthDate?: string) =>
    router.push({
      pathname: "/profile/teeth",
      params: { id: profile.id, ...(birthDate && { birthDate }) },
    });

  const handleBirthDate = async (birthDate: string | null) => {
    const { child } = profile;
    if (birthDate && !child && isChild(birthDate)) {
      // Saved there, together with the teeth.
      clearTimeout(afterSheet.current);
      afterSheet.current = setTimeout(
        () => openTeeth(birthDate),
        SHEET_GONE_MS,
      );
      return true;
    }
    // The teeth of a child who has grown up since are kept.
    const keepsTeeth =
      !!child &&
      !!birthDate &&
      (isChild(birthDate) || !isChild(child.birthDate));
    try {
      await settleOrDefer(
        updateProfileBirth(
          profile.id,
          birthDate
            ? { birthDate, ...(keepsTeeth && { start: child.start }) }
            : null,
        ),
      );
      return true;
    } catch (e) {
      showError("profiles.birthDateError", e);
      return false;
    }
  };

  const remove = (errorKey: string, operation: () => Promise<unknown>) =>
    runRemoval(async () => {
      setRemoving(shown);
      try {
        await settleOrDefer(operation());
      } catch (e) {
        setRemoving(null);
        showError(errorKey, e);
        return;
      }
      // The user may have gone back already.
      if (navigation.isFocused()) router.dismissTo("/profiles");
      else setRemoving(null);
    });

  const handleDelete = () =>
    Alert.alert(
      t("profiles.deleteTitle"),
      t("profiles.deleteConfirmMessage", { name: profile.name }),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("common.delete"),
          style: "destructive",
          onPress: () =>
            remove("profiles.deleteError", () => deleteProfile(profile.id)),
        },
      ],
    );

  const handleLeave = () => {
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
            remove("profiles.leaveError", async () => {
              await revokeAccess(profile.id, uid);
              invalidateProfileCache();
              // Picks another profile, or creates one if none is left.
              await ensureCurrentProfileId();
            }),
        },
      ],
    );
  };

  return (
    <View style={containerStyle}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: headerHeight + 12, paddingBottom: insets.bottom + 40 },
        ]}
        scrollIndicatorInsets={{ top: headerHeight }}
        showsVerticalScrollIndicator={false}
        // Also applies to the sheets inside: without it the first tap on their
        // buttons only closes the keyboard.
        keyboardShouldPersistTaps="handled"
      >
        {/* Nothing can be changed while the profile is being removed. */}
        <View
          style={removing && styles.inactive}
          pointerEvents={removing ? "none" : "auto"}
          accessibilityElementsHidden={!!removing}
          importantForAccessibility={removing ? "no-hide-descendants" : "auto"}
        >
          <View style={styles.top}>
            <ProfileAvatar name={profile.name} strong={isCurrent} size={88} />
            <Text
              style={[styles.name, { color: colors.text }]}
              numberOfLines={2}
              accessibilityRole="header"
            >
              {profile.name}
            </Text>
            {!!subtitle && (
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                {subtitle}
              </Text>
            )}
          </View>

          {!isCurrent && (
            <View style={styles.open}>
              <SheetButton
                label={t("profiles.open")}
                busy={opening}
                onPress={handleOpen}
              />
            </View>
          )}

          {isOwn && <ProfileMembers key={profile.id} profileId={profile.id} />}

          {canExport && (
            <SettingsSection>
              {isOwn && (
                <SettingsRow
                  icon="pencil-outline"
                  label={t("profiles.rename")}
                  onPress={() => setOpenSheet("rename")}
                />
              )}
              {isOwn && (
                <SettingsRow
                  icon="calendar-outline"
                  label={t("profiles.birthDate")}
                  value={
                    profile.birthDate
                      ? formatShortDate(
                          parseBirthDate(profile.birthDate),
                          i18n.language,
                        )
                      : t("profiles.birthDateNotSet")
                  }
                  onPress={() => setOpenSheet("birthDate")}
                />
              )}
              {isOwn && profile.child && (
                <SettingsRow
                  icon="happy-outline"
                  label={t("profiles.teethNow")}
                  onPress={() => openTeeth()}
                />
              )}
              <SettingsRow
                icon="share-outline"
                label={t("profiles.exportTitle")}
                onPress={() => setOpenSheet("export")}
              />
            </SettingsSection>
          )}
        </View>

        {removing ? (
          <ActivityIndicator color={colors.accent} style={styles.removing} />
        ) : isOwn ? (
          canDelete && (
            <SettingsSection>
              <SettingsRow
                icon="trash-outline"
                label={t("profiles.deleteButton")}
                kind="action"
                destructive
                onPress={handleDelete}
              />
            </SettingsSection>
          )
        ) : (
          <SettingsSection>
            <SettingsRow
              icon="log-out-outline"
              label={t("profiles.leaveButton")}
              kind="action"
              destructive
              onPress={handleLeave}
            />
          </SettingsSection>
        )}
      </ScrollView>

      <ProfileNameSheet
        visible={openSheet === "rename"}
        onClose={() => setOpenSheet(null)}
        title={t("profiles.rename")}
        submitLabel={t("common.save")}
        initialName={profile.name}
        onSubmit={handleRename}
      />
      <BirthDateSheet
        visible={openSheet === "birthDate"}
        onClose={() => setOpenSheet(null)}
        initial={profile.birthDate ?? null}
        hasMilkTeeth={!!profile.child}
        onSubmit={handleBirthDate}
      />
      <ExportProfileModal
        profile={openSheet === "export" ? profile : null}
        onClose={() => setOpenSheet(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 16 },
  top: { alignItems: "center", paddingTop: 8, marginBottom: 24 },
  name: {
    fontSize: 24,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 14,
  },
  subtitle: { fontSize: 15, textAlign: "center", marginTop: 4 },
  open: { marginBottom: 24 },
  inactive: { opacity: 0.5 },
  removing: { height: 54 },
  state: { alignItems: "center", justifyContent: "center", padding: 24 },
  message: { fontSize: 16, lineHeight: 22, textAlign: "center" },
  retry: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 16,
    marginTop: 8,
  },
  retryText: { fontSize: 16, fontWeight: "600" },
  pressed: { opacity: 0.6 },
});
