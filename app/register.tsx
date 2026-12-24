import React, { useRef, useState } from "react";
import { Alert, StyleSheet, TextInput } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "../src/AuthProvider";
import { useAppTheme } from "../src/theme";
import { useBusy } from "../src/hooks/useBusy";
import {
  AuthScreen,
  EmailField,
  SubmitButton,
} from "../src/components/auth/AuthScreen";
import { PasswordInput } from "../src/components/PasswordInput";
import { authErrorMessage } from "../src/utils/authErrors";

export default function RegisterScreen() {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { signUp } = useAuth();
  const router = useRouter();
  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [registering, runRegister] = useBusy();

  const handleRegister = () =>
    runRegister(async () => {
      const trimmed = email.trim();
      if (!trimmed || !password || !confirmPassword) {
        Alert.alert(t("common.error"), t("common.fillAllFields"));
        return;
      }
      if (password.length < 6) {
        Alert.alert(t("common.error"), t("register.passwordMinLength"));
        return;
      }
      if (password !== confirmPassword) {
        Alert.alert(t("common.error"), t("register.passwordMismatch"));
        return;
      }
      try {
        await signUp(trimmed, password);
      } catch (e) {
        Alert.alert(t("register.registrationError"), authErrorMessage(e, t));
      }
    });

  const inputStyle = [styles.password, { backgroundColor: colors.card }];

  return (
    <AuthScreen
      icon="person-add"
      title={t("register.title")}
      subtitle={t("register.subtitle")}
      footerText={t("register.alreadyHaveAccount")}
      footerLink={t("login.signIn")}
      onFooterPress={() =>
        router.canGoBack() ? router.back() : router.replace("/login")
      }
    >
      <EmailField
        value={email}
        onChangeText={setEmail}
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <PasswordInput
        ref={passwordRef}
        kind="new"
        icon="lock-closed-outline"
        containerStyle={inputStyle}
        placeholder={t("login.passwordPlaceholder")}
        value={password}
        onChangeText={setPassword}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => confirmRef.current?.focus()}
      />
      <PasswordInput
        ref={confirmRef}
        kind="new"
        icon="lock-closed-outline"
        containerStyle={inputStyle}
        placeholder={t("register.confirmPasswordPlaceholder")}
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        returnKeyType="go"
        onSubmitEditing={handleRegister}
      />
      <SubmitButton
        label={t("login.signUp")}
        loading={registering}
        onPress={handleRegister}
      />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  password: { height: 52, borderRadius: 14 },
});
