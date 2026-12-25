import React, { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../../src/theme";
import type { ThemePreference } from "../../src/store/themeStore";
import { useProfileData } from "../../src/hooks/useProfileData";
import { hasUnsavedChanges } from "../../src/store/teethStore";
import { useAuth } from "../../src/AuthProvider";
import { LANGUAGES, changeLanguage } from "../../src/i18n";
import { LINKS, openLink } from "../../src/utils/links";
import { useTabBarClearance } from "../../src/hooks/useTabBarClearance";
import { TabHeader, useTabHeaderHeight } from "../../src/components/TabHeader";
import {
  SettingsRow,
  SettingsSection,
} from "../../src/components/settings/SettingsSection";
import { Sheet } from "../../src/components/Sheet";
import { SheetOption } from "../../src/components/SheetOption";
import {
  ChangePasswordModal,
  DeleteAccountModal,
} from "../../src/components/settings/AccountModals";
import appConfig from "../../app.json";

const THEME_ICONS: Record<ThemePreference, keyof typeof Ionicons.glyphMap> = {
  system: "phone-portrait-outline",
  light: "sunny-outline",
  dark: "moon-outline",
};

const THEMES = Object.keys(THEME_ICONS) as ThemePreference[];

type OpenModal = "theme" | "language" | "password" | "delete" | null;

export default function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const { colors, preference, setPreference } = useAppTheme();
  const { profileId, profileName } = useProfileData();
  const { user, signOut } = useAuth();
  const router = useRouter();
  const headerHeight = useTabHeaderHeight();
  const barClearance = useTabBarClearance();
  const [openModal, setOpenModal] = useState<OpenModal>(null);
  const closeModal = () => setOpenModal(null);

  const currentLang =
    LANGUAGES.find((l) => l.code === i18n.language) ?? LANGUAGES[0];

  const showError = () => Alert.alert(t("common.error"), t("errors.unknown"));

  const handleSignOut = () => {
    const message = hasUnsavedChanges()
      ? "settings.signOutUnsaved"
      : "settings.signOutMessage";
    Alert.alert(t("settings.signOutTitle"), t(message), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("settings.signOut"),
        style: "destructive",
        onPress: () => signOut().catch(showError),
      },
    ]);
  };

  // The licence of the 3D teeth model requires this credit (assets/models).
  const showModelCredit = () =>
    Alert.alert(t("legal.modelCredit"), t("legal.modelCreditText"), [
      {
        text: t("legal.modelSource"),
        onPress: () => openLink(LINKS.modelSource),
      },
      {
        text: t("legal.modelLicence"),
        onPress: () => openLink(LINKS.modelLicence),
      },
      { text: t("common.close"), style: "cancel" },
    ]);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: headerHeight + 12, paddingBottom: barClearance + 20 },
        ]}
        scrollIndicatorInsets={{ top: headerHeight }}
        showsVerticalScrollIndicator={false}
      >
        <SettingsSection>
          <SettingsRow
            icon="person-outline"
            label={t("nav.profile")}
            value={profileName || undefined}
            onPress={
              profileId ? () => router.push(`/profile/${profileId}`) : undefined
            }
          />
          <SettingsRow
            icon={THEME_ICONS[preference]}
            label={t("settings.theme")}
            value={t(`themes.${preference}`)}
            onPress={() => setOpenModal("theme")}
          />
          <SettingsRow
            icon="language-outline"
            label={t("settings.language")}
            value={currentLang.label}
            onPress={() => setOpenModal("language")}
          />
        </SettingsSection>

        <SettingsSection>
          <SettingsRow
            icon="mail-outline"
            label={t("login.emailPlaceholder")}
            value={user?.email ?? "—"}
          />
          <SettingsRow
            icon="key-outline"
            label={t("settings.changePassword")}
            onPress={() => setOpenModal("password")}
          />
          <SettingsRow
            icon="log-out-outline"
            label={t("settings.signOut")}
            kind="action"
            onPress={handleSignOut}
          />
        </SettingsSection>

        <SettingsSection>
          <SettingsRow
            icon="information-circle-outline"
            label={t("settings.aboutToothly")}
            kind="link"
            onPress={() => openLink(LINKS.about)}
          />
          <SettingsRow
            icon="shield-checkmark-outline"
            label={t("legal.privacyPolicy")}
            kind="link"
            onPress={() => openLink(LINKS.privacy)}
          />
          <SettingsRow
            icon="document-text-outline"
            label={t("legal.termsOfService")}
            kind="link"
            onPress={() => openLink(LINKS.terms)}
          />
          <SettingsRow
            icon="cube-outline"
            label={t("legal.modelCredit")}
            onPress={showModelCredit}
          />
        </SettingsSection>

        {/* Apart from the rest, so that it is not pressed by mistake. */}
        <Pressable
          style={({ pressed }) => [styles.delete, pressed && styles.pressed]}
          onPress={() => setOpenModal("delete")}
          accessibilityRole="button"
        >
          <Text style={[styles.deleteText, { color: colors.destructive }]}>
            {t("settings.deleteAccount")}
          </Text>
        </Pressable>
        <Text style={[styles.version, { color: colors.textTertiary }]}>
          {`Toothly ${appConfig.expo.version}`}
        </Text>
      </ScrollView>

      <TabHeader title={t("settings.title")} />

      <Sheet
        visible={openModal === "theme"}
        title={t("settings.theme")}
        onClose={closeModal}
      >
        {THEMES.map((value) => (
          <SheetOption
            key={value}
            leading={
              <Ionicons
                name={THEME_ICONS[value]}
                size={22}
                color={colors.accent}
              />
            }
            label={t(`themes.${value}`)}
            selected={preference === value}
            onPress={() => {
              setPreference(value);
              closeModal();
            }}
          />
        ))}
      </Sheet>

      <Sheet
        visible={openModal === "language"}
        title={t("settings.language")}
        onClose={closeModal}
      >
        {LANGUAGES.map((lang) => (
          <SheetOption
            key={lang.code}
            leading={<Text style={styles.flag}>{lang.flag}</Text>}
            label={lang.label}
            selected={i18n.language === lang.code}
            onPress={() => {
              changeLanguage(lang.code).catch(showError);
              closeModal();
            }}
          />
        ))}
      </Sheet>

      <ChangePasswordModal
        visible={openModal === "password"}
        onClose={closeModal}
      />
      <DeleteAccountModal
        visible={openModal === "delete"}
        onClose={closeModal}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 16 },
  flag: { fontSize: 22 },
  delete: {
    alignSelf: "center",
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  deleteText: { fontSize: 15, fontWeight: "500" },
  pressed: { opacity: 0.6 },
  version: { fontSize: 13, textAlign: "center", marginTop: 4 },
});
