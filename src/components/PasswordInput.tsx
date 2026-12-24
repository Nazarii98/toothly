import React, { forwardRef, useState } from "react";
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../theme";

type Props = Omit<TextInputProps, "secureTextEntry" | "style"> & {
  /** "none" is for passwords that are not the account password. */
  kind?: "current" | "new" | "none";
  icon?: keyof typeof Ionicons.glyphMap;
  containerStyle?: StyleProp<ViewStyle>;
};

const AUTOFILL = {
  current: { autoComplete: "current-password", textContentType: "password" },
  new: { autoComplete: "new-password", textContentType: "newPassword" },
  none: { autoComplete: "off", textContentType: "none" },
} as const;

/** Password field with a button that shows the typed text. */
export const PasswordInput = forwardRef<TextInput, Props>(
  function PasswordInput(
    { kind = "current", icon, containerStyle, ...props },
    ref,
  ) {
    const { t } = useTranslation();
    const { colors } = useAppTheme();
    const [visible, setVisible] = useState(false);
    return (
      <View
        style={[
          styles.wrap,
          { backgroundColor: colors.inputBg, borderColor: colors.border },
          containerStyle,
        ]}
      >
        {icon && (
          <Ionicons
            name={icon}
            size={20}
            color={colors.textTertiary}
            style={styles.icon}
          />
        )}
        <TextInput
          ref={ref}
          style={[styles.input, { color: colors.text }]}
          placeholderTextColor={colors.textTertiary}
          accessibilityLabel={props.placeholder}
          autoCapitalize="none"
          autoCorrect={false}
          {...AUTOFILL[kind]}
          {...props}
          secureTextEntry={!visible}
        />
        <Pressable
          onPress={() => setVisible((v) => !v)}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t(
            visible ? "common.hidePassword" : "common.showPassword",
          )}
        >
          <Ionicons
            name={visible ? "eye-off-outline" : "eye-outline"}
            size={20}
            color={colors.textTertiary}
          />
        </Pressable>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  icon: { marginRight: 10 },
  input: { flex: 1, height: "100%", fontSize: 16, marginRight: 8 },
});
