import React, { forwardRef, useState } from "react";
import { Pressable, type TextInput } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../theme";
import { TextField, type TextFieldProps } from "./TextField";

type Props = Omit<TextFieldProps, "secureTextEntry" | "trailing"> & {
  /** "none" is for passwords that are not the account password. */
  kind?: "current" | "new" | "none";
};

const AUTOFILL = {
  current: { autoComplete: "current-password", textContentType: "password" },
  new: { autoComplete: "new-password", textContentType: "newPassword" },
  none: { autoComplete: "off", textContentType: "none" },
} as const;

/** Password field with a button that shows the typed text. */
export const PasswordInput = forwardRef<TextInput, Props>(
  function PasswordInput({ kind = "current", ...props }, ref) {
    const { t } = useTranslation();
    const { colors } = useAppTheme();
    const [visible, setVisible] = useState(false);
    return (
      <TextField
        ref={ref}
        autoCapitalize="none"
        autoCorrect={false}
        {...AUTOFILL[kind]}
        {...props}
        secureTextEntry={!visible}
        trailing={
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
        }
      />
    );
  },
);
