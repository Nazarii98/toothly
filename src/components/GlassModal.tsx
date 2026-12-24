import React from "react";
import {
  Modal,
  Pressable,
  View,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  type ViewStyle,
  type StyleProp,
} from "react-native";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../theme";

type Props = {
  visible: boolean;
  onClose: () => void;
  position?: "center" | "bottom";
  animationType?: "fade" | "slide";
  cardStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

export function GlassModal({
  visible,
  onClose,
  position = "center",
  animationType = "fade",
  cardStyle,
  children,
}: Props) {
  const { colors } = useAppTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const isBottom = position === "bottom";

  return (
    <Modal
      visible={visible}
      transparent
      animationType={animationType}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.kbAvoid}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View
          style={[
            styles.backdrop,
            {
              backgroundColor: colors.overlay,
              paddingVertical: Math.max(24, insets.top + 8),
            },
            isBottom && styles.backdropBottom,
          ]}
        >
          {/* A sibling of the card: wrapping it would hide the card's content
              from screen readers. */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("common.close")}
          />
          <BlurView
            intensity={80}
            tint={colors.isDark ? "dark" : "light"}
            style={[
              styles.card,
              {
                backgroundColor: colors.glassCard,
                shadowColor: colors.shadow,
              },
              isBottom ? styles.cardBottom : styles.cardCenter,
              cardStyle,
            ]}
            onStartShouldSetResponder={() => true}
            accessibilityViewIsModal
          >
            {children}
          </BlurView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  kbAvoid: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  backdropBottom: {
    justifyContent: "flex-end",
    padding: 0,
    paddingVertical: 0,
  },
  card: {
    maxHeight: "100%",
    overflow: "hidden",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 12,
  },
  cardCenter: {
    borderRadius: 32,
    width: "100%",
    maxWidth: 360,
  },
  cardBottom: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    width: "100%",
    padding: 24,
    paddingBottom: 40,
  },
});
