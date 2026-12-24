import React, { useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../../src/theme";
import type { ThemePreference } from "../../src/store/themeStore";
import { useAuth } from "../../src/AuthProvider";
import { LANGUAGES, changeLanguage } from "../../src/i18n";
import { LINKS, openLink } from "../../src/utils/links";
import { SegmentedSwitch } from "../../src/components/SegmentedSwitch";
import { useTabBarClearance } from "../../src/hooks/useTabBarClearance";
import { TabHeader, useTabHeaderHeight } from "../../src/components/TabHeader";
import {
  SettingsRow,
  SettingsSection,
} from "../../src/components/settings/SettingsSection";
import {
  SettingsModal,
  SettingsOption,
} from "../../src/components/settings/SettingsModal";
import {
  ChangePasswordModal,
  DeleteAccountModal,
} from "../../src/components/settings/AccountModals";

const THEME_ICONS: Record<ThemePreference, keyof typeof Ionicons.glyphMap> = {
  system: "phone-portrait-outline",
  light: "sunny-outline",
  dark: "moon-outline",
};

const THEMES = Object.keys(THEME_ICONS) as ThemePreference[];

type OpenModal = "language" | "password" | "delete" | null;

const PAGE_PADDING = 20;
const ROW_PADDING = 16;

/** Three choices side by side, or a list when the text is too large for that. */
function ThemeSetting() {
  const { t } = useTranslation();
  const { preference, setPreference } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const sideBySide = fontScale <= 1.2 && width / fontScale >= 300;

  return (
    <View>
      <SettingsRow icon={THEME_ICONS[preference]} label={t("settings.theme")} />
      {sideBySide ? (
        <View style={styles.themeSwitch}>
          <SegmentedSwitch
            label={t("settings.theme")}
            options={THEMES.map((value) => t(`themes.${value}`))}
            selectedIndex={THEMES.indexOf(preference)}
            onSelect={(i) => setPreference(THEMES[i])}
            width={Math.min(width - (PAGE_PADDING + ROW_PADDING) * 2, 420)}
          />
        </View>
      ) : (
        <View
          style={styles.themeList}
          accessibilityRole="radiogroup"
          accessibilityLabel={t("settings.theme")}
        >
          {THEMES.map((value) => (
            <SettingsOption
              key={value}
              icon={THEME_ICONS[value]}
              label={t(`themes.${value}`)}
              selected={preference === value}
              onPress={() => setPreference(value)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

export default function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const { colors } = useAppTheme();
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
    Alert.alert(t("settings.signOutTitle"), t("settings.signOutMessage"), [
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
            icon="person"
            label={t("profiles.title")}
            onPress={() => router.push("/profiles")}
          />
          <SettingsRow
            icon="color-palette-outline"
            label={t("settings.statusesMenu")}
            onPress={() => router.push("/statuses")}
          />
        </SettingsSection>

        <SettingsSection title={t("settings.appearance")}>
          <ThemeSetting />
          <SettingsRow
            icon="language-outline"
            label={t("settings.language")}
            value={`${currentLang.flag} ${currentLang.label}`}
            onPress={() => setOpenModal("language")}
          />
        </SettingsSection>

        <SettingsSection title={t("settings.account")}>
          <SettingsRow
            icon="mail"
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
            destructive
            onPress={handleSignOut}
          />
          <SettingsRow
            icon="trash-outline"
            label={t("settings.deleteAccount")}
            destructive
            onPress={() => setOpenModal("delete")}
          />
        </SettingsSection>

        <SettingsSection title={t("settings.general")}>
          <SettingsRow
            icon="information-circle-outline"
            label={t("settings.aboutToothly")}
            role="link"
            onPress={() => openLink(LINKS.about)}
          />
          <SettingsRow
            icon="shield-checkmark-outline"
            label={t("legal.privacyPolicy")}
            role="link"
            onPress={() => openLink(LINKS.privacy)}
          />
          <SettingsRow
            icon="document-text-outline"
            label={t("legal.termsOfService")}
            role="link"
            onPress={() => openLink(LINKS.terms)}
          />
          <SettingsRow
            icon="cube-outline"
            label={t("legal.modelCredit")}
            onPress={showModelCredit}
          />
        </SettingsSection>
      </ScrollView>

      <TabHeader title={t("settings.title")} />

      <SettingsModal
        visible={openModal === "language"}
        title={t("settings.language")}
        closeLabel="done"
        onClose={closeModal}
      >
        <View style={styles.options}>
          {LANGUAGES.map((lang) => (
            <SettingsOption
              key={lang.code}
              emoji={lang.flag}
              label={lang.label}
              selected={i18n.language === lang.code}
              onPress={() => {
                changeLanguage(lang.code).catch(showError);
                closeModal();
              }}
            />
          ))}
        </View>
      </SettingsModal>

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
  content: { paddingHorizontal: PAGE_PADDING },
  options: { padding: 12 },
  themeSwitch: {
    alignItems: "center",
    paddingHorizontal: ROW_PADDING,
    paddingBottom: ROW_PADDING,
  },
  themeList: { paddingHorizontal: 12, paddingBottom: 12 },
});
