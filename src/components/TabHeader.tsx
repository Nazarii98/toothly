import React from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppTheme } from "../theme";
import { hexToRgba } from "../types";

const BAR_HEIGHT = Platform.OS === "ios" ? 44 : 56;

export function useTabHeaderHeight(): number {
  return useSafeAreaInsets().top + BAR_HEIGHT;
}

/** Title bar of a tab. Lies over the content; native tabs have none. */
export function TabHeader({ title }: { title: string }) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const height = useTabHeaderHeight();
  return (
    <View style={[styles.header, { height }]} pointerEvents="none">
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
      <View style={[styles.inner, { paddingTop: insets.top }]}>
        <Text
          style={[styles.title, { color: colors.text }]}
          accessibilityRole="header"
        >
          {title}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 10 },
  inner: {
    flex: 1,
    justifyContent: "flex-end",
    paddingBottom: 11,
    paddingHorizontal: 16,
  },
  title: { fontSize: 24, fontWeight: "700" },
});
