import { SplashScreen, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import {
  ActivityIndicator,
  Appearance,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider as NavigationThemeProvider,
} from "@react-navigation/native";
import { ThemeProvider, useAppTheme, type ColorTokens } from "../src/theme";
import { hexToRgba } from "../src/types";
import { AuthProvider, useAuth } from "../src/AuthProvider";
import { DataSyncProvider } from "../src/DataSyncProvider";
import { I18nextProvider, useTranslation } from "react-i18next";
import i18n, { initI18n } from "../src/i18n";
import { useEffect, useMemo, useState } from "react";

// Kept until the first themed screen can be drawn, instead of showing a blank one
SplashScreen.preventAutoHideAsync().catch(() => {});

/** After this the spinner is shown instead of the splash screen */
const MAX_SPLASH_MS = 2000;

function GradientHeader({
  bg,
  borderColor,
}: {
  bg: string;
  borderColor: string;
}) {
  return (
    <LinearGradient
      colors={[
        bg,
        hexToRgba(bg, 0.92),
        hexToRgba(bg, 0.85),
        hexToRgba(bg, 0.7),
        hexToRgba(bg, 0.45),
        hexToRgba(bg, 0),
      ]}
      locations={[0, 0.2, 0.4, 0.6, 0.8, 1]}
      style={[
        StyleSheet.absoluteFill,
        {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: borderColor,
        },
      ]}
    />
  );
}

const modalScreenOptions = (colors: ColorTokens) => ({
  presentation: "modal" as const,
  headerTransparent: false,
  headerBackground: undefined,
  headerStyle: {
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  } as any,
  headerTintColor: colors.text,
  headerTitleStyle: { fontWeight: "600" as const, fontSize: 18 },
});

function RootStack() {
  const { colors, preference } = useAppTheme();
  const { user, loading } = useAuth();
  const { t } = useTranslation();

  useEffect(() => {
    const timer = setTimeout(
      () => SplashScreen.hideAsync().catch(() => {}),
      loading ? MAX_SPLASH_MS : 0,
    );
    return () => clearTimeout(timer);
  }, [loading]);

  // Alerts, date pickers and the keyboard follow the theme chosen in the app
  useEffect(() => {
    if (Platform.OS === "web") return;
    Appearance.setColorScheme(
      preference === "system" ? null : colors.isDark ? "dark" : "light",
    );
  }, [preference, colors.isDark]);

  // Without it native headers and the space behind screens are always light
  const navigationTheme = useMemo(() => {
    const base = colors.isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.accent,
        background: colors.bg,
        card: colors.bg,
        text: colors.text,
        border: colors.border,
      },
    };
  }, [colors]);

  const headerOptions = {
    headerTransparent: true,
    headerTintColor: colors.text,
    headerBackButtonDisplayMode: "minimal" as const,
    headerTitleStyle: { fontWeight: "700" as const, fontSize: 24, flex: 1 },
    headerBackground: () => (
      <GradientHeader bg={colors.bg} borderColor={colors.border} />
    ),
  };

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.bg,
        }}
      >
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={colors.isDark ? "light" : "dark"} />
      <Stack screenOptions={headerOptions}>
        <Stack.Screen
          name="(tabs)"
          options={{ headerShown: false, title: "Home" }}
          redirect={!user}
        />
        <Stack.Screen name="tooth/[id]" redirect={!user} />
        <Stack.Screen
          name="procedures"
          options={{ title: t("nav.procedures") }}
          redirect={!user}
        />
        <Stack.Screen
          name="profiles"
          options={{ title: t("profiles.title") }}
          redirect={!user}
        />
        <Stack.Screen
          name="global-detail"
          options={{ title: t("nav.globalDetail") }}
          redirect={!user}
        />
        <Stack.Screen
          name="profile/[id]"
          options={{ title: t("nav.profile") }}
          redirect={!user}
        />
        <Stack.Screen
          name="profile/teeth"
          options={{ title: t("profiles.teethNow") }}
          redirect={!user}
        />
        <Stack.Screen
          name="login"
          options={{ headerShown: false }}
          redirect={!!user}
        />
        <Stack.Screen
          name="register"
          options={{ headerShown: false }}
          redirect={!!user}
        />
        <Stack.Screen
          name="add-record"
          options={{
            ...modalScreenOptions(colors),
            title: t("record.addTitle"),
          }}
          redirect={!user}
        />
        <Stack.Screen
          name="edit-record"
          options={{
            ...modalScreenOptions(colors),
            title: t("record.viewTitle"),
          }}
          redirect={!user}
        />
        <Stack.Screen
          name="edit-global"
          options={{
            ...modalScreenOptions(colors),
            title: t("global.editTitle"),
          }}
          redirect={!user}
        />
      </Stack>
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  const [i18nReady, setI18nReady] = useState(false);

  useEffect(() => {
    // Even untranslated the app is more useful than a blank screen
    initI18n()
      .catch((e) => console.warn("Localization failed:", e))
      .finally(() => setI18nReady(true));
  }, []);

  if (!i18nReady) return null;

  return (
    <I18nextProvider i18n={i18n}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AuthProvider>
            <DataSyncProvider>
              <RootStack />
            </DataSyncProvider>
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </I18nextProvider>
  );
}
