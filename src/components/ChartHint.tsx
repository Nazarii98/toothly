import React from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../theme";

const HEIGHT = 40;
const MARGIN = 8;
const MAX_FONT_SCALE = 1.3;

/** Height of the hint and the gap above it; the tooth card is laid over both. */
export function useChartHintHeight(): number {
  return MARGIN + useCardHeight();
}

function useCardHeight(): number {
  const { fontScale } = useWindowDimensions();
  return Math.round(HEIGHT * Math.min(Math.max(fontScale, 1), MAX_FONT_SCALE));
}

type Props = {
  text: string;
  onDismiss: () => void;
};

export function ChartHint({ text, onDismiss }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const height = useCardHeight();
  return (
    <View
      style={[
        styles.card,
        { height, backgroundColor: colors.card, shadowColor: colors.shadow },
      ]}
    >
      <Ionicons name="hand-left-outline" size={15} color={colors.accent} />
      <Text
        style={[styles.text, { color: colors.textSecondary }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
      >
        {text}
      </Text>
      <Pressable
        onPress={onDismiss}
        hitSlop={14}
        style={styles.close}
        accessibilityRole="button"
        accessibilityLabel={t("common.close")}
      >
        <Ionicons name="close" size={18} color={colors.textTertiary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginVertical: MARGIN,
    borderRadius: 14,
    paddingHorizontal: 14,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
    gap: 8,
  },
  text: {
    flex: 1,
    fontSize: 12,
  },
  close: {
    padding: 2,
  },
});
