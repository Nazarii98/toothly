import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { rounded, useAppTheme } from "../theme";
import { useReduceMotion } from "./ChartHistoryMotion";

/** Gap between the sheet and the edges of the screen. */
const MARGIN = 8;
const CLOSE_MS = 220;
/** A drag this far, or this fast, closes the sheet. */
const CLOSE_DISTANCE = 90;
const CLOSE_VELOCITY = 0.8;

type Props = {
  visible: boolean;
  onClose: () => void;
  title: string;
  destructive?: boolean;
  /** Keeps the sheet open while an operation is running. */
  locked?: boolean;
  /** Stays below the scrolling content. */
  footer?: React.ReactNode;
  children: React.ReactNode;
};

/** A panel that slides up from the bottom. Closed with the button, by dragging
 * the header down or by a tap outside. */
export function Sheet({
  visible,
  onClose,
  title,
  destructive,
  locked = false,
  footer,
  children,
}: Props) {
  const { colors } = useAppTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const still = useReduceMotion();

  // Stays mounted until the closing animation ends.
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);

  /** How far the sheet is below its place. */
  const offset = useRef(new Animated.Value(window.height)).current;
  const laidOut = useRef(false);

  const settle = () => {
    if (still) offset.setValue(0);
    else {
      Animated.spring(offset, {
        toValue: 0,
        stiffness: 320,
        damping: 32,
        mass: 1,
        useNativeDriver: true,
      }).start();
    }
  };

  useEffect(() => {
    if (!mounted) return;
    if (visible) {
      // Opened again before it had closed.
      if (laidOut.current) settle();
      return;
    }
    Animated.timing(offset, {
      toValue: window.height,
      duration: still ? 0 : CLOSE_MS,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;
      laidOut.current = false;
      setMounted(false);
    });
    // Only opening and closing move the sheet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, mounted]);

  const close = () => {
    if (!locked) onClose();
  };

  // The responder is created once but must call the current functions.
  const actions = useRef({ close, settle, locked });
  actions.current = { close, settle, locked };
  const drag = useMemo(() => {
    const release = (distance: number, velocity: number) => {
      const { close, settle, locked } = actions.current;
      if (!locked && (distance > CLOSE_DISTANCE || velocity > CLOSE_VELOCITY)) {
        close();
      } else settle();
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_e, g) => g.dy > 4 && g.dy > Math.abs(g.dx),
      // Upwards it gives way only a little.
      onPanResponderMove: (_e, g) =>
        offset.setValue(g.dy > 0 ? g.dy : g.dy / 8),
      onPanResponderRelease: (_e, g) => release(g.dy, g.vy),
      onPanResponderTerminate: () => release(0, 0),
    });
  }, [offset]);

  if (!mounted) return null;

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close}
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: colors.overlay,
            opacity: offset.interpolate({
              inputRange: [0, window.height / 2],
              outputRange: [1, 0],
              extrapolate: "clamp",
            }),
          },
        ]}
      />
      <KeyboardAvoidingView
        style={[styles.area, { paddingTop: insets.top + 12 }]}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {/* A sibling of the sheet: wrapping it would hide the sheet's content
            from screen readers. */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel={t("common.close")}
        />
        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.card,
              // On iOS only the home indicator is there, over the padding.
              marginBottom:
                Platform.OS === "ios" ? MARGIN : insets.bottom + MARGIN,
              transform: [{ translateY: offset }],
            },
          ]}
          onLayout={(e) => {
            if (laidOut.current) return;
            laidOut.current = true;
            offset.setValue(e.nativeEvent.layout.height + MARGIN);
            settle();
          }}
          accessibilityViewIsModal
        >
          <View {...drag.panHandlers}>
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
            <View style={styles.header}>
              <Text
                style={[
                  styles.title,
                  { color: destructive ? colors.destructive : colors.text },
                ]}
                accessibilityRole="header"
              >
                {title}
              </Text>
              <Pressable
                style={({ pressed }) => [
                  styles.close,
                  {
                    backgroundColor: colors.statusOptionBg,
                    opacity: locked ? 0.4 : pressed ? 0.6 : 1,
                  },
                ]}
                onPress={close}
                disabled={locked}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t("common.close")}
              >
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
          </View>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={!footer && styles.contentEnd}
            alwaysBounceVertical={false}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
          {footer && <View style={styles.contentEnd}>{footer}</View>}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  area: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "center",
    paddingHorizontal: MARGIN,
  },
  sheet: {
    ...rounded(36),
    width: "100%",
    maxWidth: 520,
    flexShrink: 1,
    overflow: "hidden",
  },
  handle: {
    ...rounded(3),
    width: 36,
    height: 5,
    alignSelf: "center",
    marginTop: 8,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingLeft: 24,
    paddingRight: 16,
    paddingTop: 10,
    paddingBottom: 12,
  },
  title: { flex: 1, fontSize: 22, fontWeight: "700" },
  close: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: { flexGrow: 0, flexShrink: 1 },
  contentEnd: { paddingBottom: 20 },
});
