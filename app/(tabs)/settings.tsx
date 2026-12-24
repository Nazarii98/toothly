import React, { useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAppTheme, THEME_COLORS } from "../../src/theme";
import type { ThemePreference } from "../../src/store/themeStore";
import { useAuth } from "../../src/AuthProvider";
import { LANGUAGES, changeLanguage } from "../../src/i18n";
import { hexToRgba } from "../../src/types";
import { LINKS, openLink } from "../../src/utils/links";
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
  emerald: "leaf-outline",
  ocean: "water-outline",
  lavender: "flower-outline",
  sunset: "partly-sunny-outline",
  midnight: "planet-outline",
};

const THEMES = Object.keys(THEME_ICONS) as ThemePreference[];

type OpenModal = "theme" | "language" | "password" | "delete" | null;

export default function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const { colors, preference, setPreference } = useAppTheme();
  const { user, signOut } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const headerHeight = insets.top + (Platform.OS === "ios" ? 44 : 56);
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
          { paddingTop: headerHeight + 12 },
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
          <SettingsRow
            icon={THEME_ICONS[preference]}
            label={t("settings.theme")}
            value={t(`themes.${preference}`)}
            onPress={() => setOpenModal("theme")}
          />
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

      <View
        style={[styles.header, { height: headerHeight }]}
        pointerEvents="none"
      >
        <BlurView
          intensity={60}
          tint={colors.isDark ? "systemMaterialDark" : "systemMaterial"}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={[
            hexToRgba(colors.bg, 0.85),
            hexToRgba(colors.bg, 0.75),
            hexToRgba(colors.bg, 0.6),
            hexToRgba(colors.bg, 0.35),
            hexToRgba(colors.bg, 0.1),
            hexToRgba(colors.bg, 0),
          ]}
          locations={[0, 0.2, 0.4, 0.6, 0.8, 1]}
          style={[
            StyleSheet.absoluteFill,
            {
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: colors.border,
            },
          ]}
        />
        <View style={[styles.headerInner, { paddingTop: insets.top }]}>
          <Text
            style={[styles.headerTitle, { color: colors.text }]}
            accessibilityRole="header"
          >
            {t("settings.title")}
          </Text>
        </View>
      </View>

      <SettingsModal
        visible={openModal === "theme"}
        title={t("settings.theme")}
        closeLabel="done"
        onClose={closeModal}
      >
        <ScrollView contentContainerStyle={styles.options}>
          {THEMES.map((value) => {
            const preview = value !== "system" ? THEME_COLORS[value] : null;
            return (
              <SettingsOption
                key={value}
                icon={THEME_ICONS[value]}
                label={t(`themes.${value}`)}
                selected={preference === value}
                onPress={() => {
                  setPreference(value);
                  closeModal();
                }}
              >
                {preview && (
                  <View style={styles.themePreview}>
                    {[preview.bg, preview.accent, preview.card].map((c, i) => (
                      <View
                        key={i}
                        style={[styles.previewDot, { backgroundColor: c }]}
                      />
                    ))}
                  </View>
                )}
              </SettingsOption>
            );
          })}
        </ScrollView>
      </SettingsModal>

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
  content: { paddingHorizontal: 20, paddingBottom: 120 },
  header: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 10 },
  headerInner: {
    flex: 1,
    justifyContent: "flex-end",
    paddingBottom: 11,
    paddingHorizontal: 16,
  },
  headerTitle: { fontSize: 24, fontWeight: "700" },
  options: { padding: 12 },
  themePreview: { flexDirection: "row", gap: 4, marginRight: 4 },
  previewDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(128,128,128,0.3)",
  },
});
