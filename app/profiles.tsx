import React, {
  useCallback,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useAuth } from "../src/AuthProvider";
import { useStableHeaderHeight } from "../src/hooks/useStableHeaderHeight";
import { useAppTheme } from "../src/theme";
import {
  addProfile,
  getProfiles,
  getProfilesSnapshot,
  invalidateProfileCache,
  isOwnProfile,
  setCurrentProfileId,
  subscribeToProfiles,
  type Profile,
} from "../src/store/profileStore";
import { createProfile } from "../src/store/firestoreService";
import { ProfileList } from "../src/components/profiles/ProfileRow";
import { ProfileNameSheet } from "../src/components/profiles/ProfileNameSheet";
import { ImportProfileModal } from "../src/components/profiles/ImportProfileModal";
import { SHEET_GONE_MS } from "../src/components/profiles/timing";
import { SheetButton, SheetLink } from "../src/components/SheetButton";
import type { ParsedProfile } from "../src/utils/profileImport";
import { authErrorMessage } from "../src/utils/authErrors";
import { isChild, usualTeeth } from "../src/utils/childTeeth";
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

  const [openSheet, setOpenSheet] = useState<"add" | "import" | null>(null);
  const [adding, setAdding] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const nextSheet = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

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
      // A sheet must not open over the screen that was opened meanwhile.
      return () => clearTimeout(nextSheet.current);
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

  const closeSheet = () => setOpenSheet(null);

  const openAdd = () => {
    clearTimeout(nextSheet.current);
    setOpenSheet("add");
  };

  const switchToImport = () => {
    closeSheet();
    clearTimeout(nextSheet.current);
    nextSheet.current = setTimeout(() => setOpenSheet("import"), SHEET_GONE_MS);
  };

  const openProfile = ({ id }: Profile) =>
    router.push({ pathname: "/profile/[id]", params: { id } });

  /** A new profile is opened at once: it is added to be used. */
  const makeCurrent = async (id: string) => {
    try {
      await setCurrentProfileId(id);
    } catch (e) {
      showError("profiles.switchError", e);
    }
  };

  const handleAdd = async (
    name: string,
    birthDate: string | null,
  ): Promise<boolean> => {
    setAdding(true);
    try {
      const hasMilkTeeth = !!birthDate && isChild(birthDate);
      const birth = hasMilkTeeth
        ? usualTeeth(birthDate, new Date())
        : birthDate
          ? { birthDate }
          : null;
      const result = await settleOrDefer(addProfile(name, birth));
      if (result.done) {
        const { id } = result.value;
        await makeCurrent(id);
        if (hasMilkTeeth) {
          clearTimeout(nextSheet.current);
          nextSheet.current = setTimeout(
            () =>
              router.push({
                pathname: "/profile/teeth",
                params: { id, birthDate },
              }),
            SHEET_GONE_MS,
          );
        }
        // Loads the list if that had failed before.
        refresh();
      }
      return true;
    } catch (e) {
      showError("profiles.addError", e);
      return false;
    } finally {
      setAdding(false);
    }
  };

  const handleImport = async ({ profile, birth, skipped }: ParsedProfile) => {
    if (!user) throw new Error("Not authenticated");
    const name = profile.profileName || t("profiles.defaultImportedName");
    // One atomic write: a failed import cannot leave an empty profile behind.
    const operation = createProfile(name, user.uid, profile.data, birth).then(
      async (id) => {
        invalidateProfileCache();
        await refresh();
        return id;
      },
    );
    const result = await settleOrDefer(operation);
    if (!result.done) return;
    await makeCurrent(result.value);
    const message = [t("profiles.importSuccess", { name })];
    if (skipped > 0) message.push(t("profiles.importSkipped", { n: skipped }));
    // The sheet closes as soon as this function returns.
    setTimeout(
      () => Alert.alert(t("common.done"), message.join("\n")),
      SHEET_GONE_MS,
    );
  };

  const renderSection = (title: string, list: Profile[]) =>
    list.length > 0 && (
      <>
        {shared.length > 0 && (
          <Text
            style={[styles.sectionTitle, { color: colors.textSecondary }]}
            accessibilityRole="header"
          >
            {title}
          </Text>
        )}
        <ProfileList
          profiles={list}
          currentId={currentId}
          onOpen={openProfile}
        />
      </>
    );

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScrollView
        style={styles.root}
        contentContainerStyle={[
          styles.content,
          { paddingTop: headerHeight + 12 },
        ]}
        scrollIndicatorInsets={{ top: headerHeight + 12 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.textSecondary}
            colors={[colors.accent]}
            progressBackgroundColor={colors.card}
            progressViewOffset={Platform.OS === "android" ? headerHeight : 0}
          />
        }
      >
        {profiles ? (
          <>
            {renderSection(t("profiles.myProfiles"), own)}
            {renderSection(t("profiles.sharedProfiles"), shared)}
          </>
        ) : loadFailed ? (
          <View style={styles.state}>
            <Ionicons
              name="cloud-offline-outline"
              size={48}
              color={colors.textTertiary}
            />
            <Text style={[styles.stateText, { color: colors.textSecondary }]}>
              {t("profiles.loadError")}
            </Text>
            <SheetLink label={t("history.retry")} onPress={refresh} />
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
          { paddingBottom: insets.bottom + 12, borderTopColor: colors.border },
        ]}
      >
        <SheetButton
          label={t("profiles.addProfileButton")}
          busy={false}
          onPress={openAdd}
        />
      </View>

      <ProfileNameSheet
        visible={openSheet === "add"}
        onClose={closeSheet}
        title={t("profiles.addTitle")}
        hint={t("profiles.addHint")}
        submitLabel={t("profiles.addSubmit")}
        withBirthDate
        onSubmit={handleAdd}
        footer={
          <SheetLink
            label={t("profiles.importTitle")}
            disabled={adding}
            onPress={switchToImport}
          />
        }
      />
      <ImportProfileModal
        visible={openSheet === "import"}
        onClose={closeSheet}
        onImport={handleImport}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 24 },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "600",
    marginHorizontal: 16,
    marginBottom: 8,
  },
  state: { alignItems: "center", paddingTop: 60 },
  stateText: { fontSize: 15, textAlign: "center", marginTop: 12 },
  bottomBar: {
    paddingTop: 12,
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
