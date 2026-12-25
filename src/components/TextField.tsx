import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import {
  Platform,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { rounded, useAppTheme } from "../theme";

export type TextFieldProps = Omit<TextInputProps, "style"> & {
  icon?: keyof typeof Ionicons.glyphMap;
  /** A button after the text. */
  trailing?: React.ReactNode;
  /** For a field that is not on a card, where the usual fill is hard to see. */
  raised?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
};

/** On Android a field focused before its sheet has opened gets no keyboard. */
const FOCUS_DELAY_MS = Platform.OS === "android" ? 250 : 0;

/** The only text field of the app: all others are made from it. */
export const TextField = forwardRef<TextInput, TextFieldProps>(
  function TextField(
    {
      icon,
      trailing,
      raised = false,
      containerStyle,
      multiline,
      autoFocus,
      ...props
    },
    ref,
  ) {
    const { colors } = useAppTheme();
    const input = useRef<TextInput>(null);
    useImperativeHandle(ref, () => input.current as TextInput);

    useEffect(() => {
      if (!autoFocus || !FOCUS_DELAY_MS) return;
      const timer = setTimeout(() => input.current?.focus(), FOCUS_DELAY_MS);
      return () => clearTimeout(timer);
    }, [autoFocus]);

    return (
      <View
        style={[
          styles.field,
          { backgroundColor: raised ? colors.card : colors.inputBg },
          containerStyle,
        ]}
      >
        {icon && <Ionicons name={icon} size={20} color={colors.textTertiary} />}
        <TextInput
          ref={input}
          autoFocus={autoFocus && !FOCUS_DELAY_MS}
          accessibilityLabel={props.placeholder}
          placeholderTextColor={colors.textTertiary}
          multiline={multiline}
          {...props}
          style={[
            styles.input,
            multiline && styles.multiline,
            { color: colors.text },
          ]}
        />
        {trailing}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 50,
    paddingHorizontal: 14,
    ...rounded(16),
  },
  input: {
    flex: 1,
    // Android adds its own otherwise.
    paddingHorizontal: 0,
    paddingVertical: 14,
    fontSize: 16,
  },
  // A longer text scrolls inside, so the line being typed stays in view.
  multiline: {
    minHeight: 110,
    maxHeight: 200,
    paddingTop: 14,
    textAlignVertical: "top",
  },
});
