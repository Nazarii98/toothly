import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "../../theme";

type Props = {
  /** A name or an email; its first letter is shown. */
  name: string;
  /** Filled for the profile that is open now, or the owner among members. */
  strong?: boolean;
  size?: number;
};

/** Decorative: the name is always written next to it. */
export function ProfileAvatar({ name, strong = false, size = 40 }: Props) {
  const { colors } = useAppTheme();
  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: strong ? colors.accent : colors.accentBg,
        },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Text
        style={[
          styles.letter,
          {
            fontSize: size * 0.42,
            color: strong ? colors.onAccent : colors.accent,
          },
        ]}
        allowFontScaling={false}
      >
        {(Array.from(name.trim())[0] ?? "?").toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: "center", justifyContent: "center" },
  letter: { fontWeight: "700" },
});
