import React, { useRef, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "../src/AuthProvider";
import { useAppTheme } from "../src/theme";
import { useBusy } from "../src/hooks/useBusy";
import { forgetSharedEmail, useSharedEmail } from "../src/hooks/useSharedEmail";
import {
  AuthScreen,
  EmailField,
  SubmitButton,
} from "../src/components/auth/AuthScreen";
import { PasswordInput } from "../src/components/PasswordInput";
import { authErrorMessage } from "../src/utils/authErrors";

export default function LoginScreen() {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { signIn, resetPassword } = useAuth();
  const router = useRouter();
  const passwordRef = useRef<TextInput>(null);

  const [email, setEmail] = useSharedEmail();
  const [password, setPassword] = useState("");
  const [signingIn, runSignIn] = useBusy();
  const [resetting, runReset] = useBusy();

  const handleLogin = () =>
    runSignIn(async () => {
      const trimmed = email.trim();
      if (!trimmed || !password) {
        Alert.alert(t("common.error"), t("login.fillEmailPassword"));
        return;
      }
      try {
        await signIn(trimmed, password);
        forgetSharedEmail();
      } catch (e) {
        Alert.alert(t("login.loginError"), authErrorMessage(e, t));
      }
    });

  const handleForgotPassword = () =>
    runReset(async () => {
      const trimmed = email.trim();
      if (!trimmed) {
        Alert.alert(t("login.passwordRecovery"), t("login.enterEmailAbove"));
        return;
      }
      try {
        await resetPassword(trimmed);
        Alert.alert(
          t("login.passwordRecovery"),
          t("login.recoveryEmailSent", { email: trimmed }),
        );
      } catch (e) {
        Alert.alert(t("common.error"), authErrorMessage(e, t));
      }
    });

  return (
    <AuthScreen
      title={t("login.title")}
      subtitle={t("login.loginSubtitle")}
      footerText={t("login.noAccount")}
      footerLink={t("login.register")}
      onFooterPress={() => router.push("/register")}
    >
      <EmailField
        value={email}
        onChangeText={setEmail}
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <PasswordInput
        ref={passwordRef}
        icon="lock-closed-outline"
        raised
        placeholder={t("login.passwordPlaceholder")}
        value={password}
        onChangeText={setPassword}
        returnKeyType="go"
        onSubmitEditing={handleLogin}
      />

      <Pressable
        onPress={handleForgotPassword}
        disabled={resetting}
        hitSlop={12}
        style={[styles.forgotBtn, resetting && { opacity: 0.5 }]}
        accessibilityRole="button"
      >
        <Text style={[styles.forgotText, { color: colors.accent }]}>
          {t("login.forgotPassword")}
        </Text>
      </Pressable>

      <SubmitButton
        label={t("login.signIn")}
        loading={signingIn}
        onPress={handleLogin}
      />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  forgotBtn: { alignSelf: "flex-end", marginTop: -4, marginBottom: 4 },
  forgotText: { fontSize: 14, fontWeight: "500" },
});
