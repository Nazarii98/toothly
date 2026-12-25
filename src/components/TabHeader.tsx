import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppTheme } from "../theme";
import { hexToRgba } from "../types";

/** The same on every tab, so that the buttons in it keep their place. */
export const TAB_HEADER_BAR_HEIGHT = 60;

export function useTabHeaderHeight(): number {
  return useSafeAreaInsets().top + TAB_HEADER_BAR_HEIGHT;
}

type Props = {
  title: string;
  /** At the other end of the bar. */
  children?: React.ReactNode;
};

/** Title bar of a tab. Lies over the content; native tabs have none. */
export function TabHeader({ title, children }: Props) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const height = useTabHeaderHeight();
  return (
    <View style={[styles.header, { height }]} pointerEvents="box-none">
      <BlurView
        pointerEvents="none"
        intensity={60}
        tint={colors.isDark ? "systemMaterialDark" : "systemMaterial"}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        pointerEvents="none"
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
      <View
        style={[styles.inner, { paddingTop: insets.top }]}
        pointerEvents="box-none"
      >
        <Text
          style={[styles.title, { color: colors.text }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          accessibilityRole="header"
        >
          {title}
        </Text>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 10 },
  inner: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
  },
  title: { flexShrink: 1, fontSize: 24, fontWeight: "700" },
});
