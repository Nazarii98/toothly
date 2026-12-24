import React from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../../theme";
import { LINKS, openLink } from "../../utils/links";

type Props = {
  /** Shown instead of the app logo. */
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  footerText: string;
  footerLink: string;
  onFooterPress: () => void;
  children: React.ReactNode;
};

/** Shared layout of the sign-in and registration screens. */
export function AuthScreen({
  icon,
  title,
  subtitle,
  footerText,
  footerLink,
  onFooterPress,
  children,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();

  return (
    // Android draws edge to edge, so the window does not resize there either.
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.bg }]}
      behavior="padding"
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          {icon ? (
            <View
              style={[styles.iconCircle, { backgroundColor: colors.accentBg }]}
            >
              <Ionicons name={icon} size={36} color={colors.accent} />
            </View>
          ) : (
            <Image
              source={require("../../../assets/logo.png")}
              style={styles.logo}
              tintColor={colors.accent}
            />
          )}
          <Text
            style={[styles.title, { color: colors.text }]}
            accessibilityRole="header"
          >
            {title}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {subtitle}
          </Text>
        </View>

        <View style={styles.form}>{children}</View>

        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: colors.textSecondary }]}>
            {footerText}
          </Text>
          <Pressable
            onPress={onFooterPress}
            hitSlop={12}
            accessibilityRole="button"
          >
            <Text style={[styles.footerLink, { color: colors.accent }]}>
              {footerLink}
            </Text>
          </Pressable>
        </View>

        <View style={styles.legalRow}>
          <Pressable
            onPress={() => openLink(LINKS.privacy)}
            hitSlop={12}
            accessibilityRole="link"
          >
            <Text style={[styles.legalText, { color: colors.textTertiary }]}>
              {t("legal.privacyPolicy")}
            </Text>
          </Pressable>
          <Text style={[styles.legalText, { color: colors.textTertiary }]}>
            ·
          </Text>
          <Pressable
            onPress={() => openLink(LINKS.terms)}
            hitSlop={12}
            accessibilityRole="link"
          >
            <Text style={[styles.legalText, { color: colors.textTertiary }]}>
              {t("legal.termsOfService")}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function EmailField(props: TextInputProps) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  return (
    <View
      style={[
        styles.inputWrap,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <Ionicons
        name="mail-outline"
        size={20}
        color={colors.textTertiary}
        style={styles.inputIcon}
      />
      <TextInput
        style={[styles.input, { color: colors.text }]}
        placeholder={t("login.emailPlaceholder")}
        accessibilityLabel={t("login.emailPlaceholder")}
        placeholderTextColor={colors.textTertiary}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        // iOS saves the login together with the password only for "username".
        textContentType="username"
        returnKeyType="next"
        submitBehavior="submit"
        {...props}
      />
    </View>
  );
}

export function SubmitButton({
  label,
  loading,
  onPress,
}: {
  label: string;
  loading: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      style={[
        styles.submit,
        { backgroundColor: colors.accent, opacity: loading ? 0.7 : 1 },
      ]}
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: loading, busy: loading }}
    >
      {loading ? (
        <ActivityIndicator color={colors.onAccent} />
      ) : (
        <Text style={[styles.submitText, { color: colors.onAccent }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 24, justifyContent: "center" },
  header: { alignItems: "center", marginBottom: 40 },
  logo: { width: 88, height: 88, marginBottom: 16 },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: { fontSize: 28, fontWeight: "800", marginBottom: 6 },
  subtitle: { fontSize: 15 },
  form: { gap: 14 },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 52,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, height: "100%", fontSize: 16 },
  submit: {
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  submitText: { fontSize: 17, fontWeight: "700" },
  footer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    marginTop: 32,
  },
  footerText: { fontSize: 15 },
  footerLink: { fontSize: 15, fontWeight: "600" },
  legalRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 24,
  },
  legalText: { fontSize: 13 },
});
