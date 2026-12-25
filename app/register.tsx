import React, { useRef, useState } from "react";
import { Alert, TextInput } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "../src/AuthProvider";
import { useBusy } from "../src/hooks/useBusy";
import { forgetSharedEmail, useSharedEmail } from "../src/hooks/useSharedEmail";
import {
  AuthScreen,
  EmailField,
  SubmitButton,
} from "../src/components/auth/AuthScreen";
import { PasswordInput } from "../src/components/PasswordInput";
import { authErrorMessage } from "../src/utils/authErrors";

export default function RegisterScreen() {
  const { t } = useTranslation();
  const { signUp } = useAuth();
  const router = useRouter();
  const passwordRef = useRef<TextInput>(null);

  const [email, setEmail] = useSharedEmail();
  const [password, setPassword] = useState("");
  const [registering, runRegister] = useBusy();

  const handleRegister = () =>
    runRegister(async () => {
      const trimmed = email.trim();
      if (!trimmed || !password) {
        Alert.alert(t("common.error"), t("common.fillAllFields"));
        return;
      }
      if (password.length < 6) {
        Alert.alert(t("common.error"), t("register.passwordMinLength"));
        return;
      }
      try {
        await signUp(trimmed, password);
        forgetSharedEmail();
      } catch (e) {
        Alert.alert(t("register.registrationError"), authErrorMessage(e, t));
      }
    });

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
        raised
        placeholder={t("register.passwordPlaceholder")}
        value={password}
        onChangeText={setPassword}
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
