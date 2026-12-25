import React, { useRef, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useAppTheme, rounded } from "../theme";
import type { DropdownMenuProps } from "./DropdownMenu.types";

const MENU_WIDTH = 260;
const SCREEN_MARGIN = 16;

/** Android and web version; iOS uses a native menu (.ios.tsx). */
export function DropdownMenu({
  label,
  hint,
  androidIcon,
  sections,
  selectedKey,
  onSelect,
  actions,
}: DropdownMenuProps) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const window = useWindowDimensions();
  const buttonRef = useRef<View>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);

  const open = () =>
    buttonRef.current?.measureInWindow((x, y, _width, height) =>
      setAnchor({
        x: Math.min(x, window.width - MENU_WIDTH - SCREEN_MARGIN),
        y: y + height + 6,
      }),
    );
  const close = () => setAnchor(null);
  const run = (action: () => void) => {
    close();
    action();
  };

  const renderItem = (item: { key: string; label: string }) => {
    const active = item.key === selectedKey;
    return (
      <Pressable
        key={item.key}
        onPress={() => run(() => onSelect(item.key))}
        android_ripple={{ color: colors.border }}
        style={styles.row}
        accessibilityRole="menuitem"
        accessibilityState={{ selected: active }}
      >
        <Text
          style={[
            styles.rowText,
            { color: active ? colors.accent : colors.text },
            active && styles.rowTextActive,
          ]}
          numberOfLines={1}
        >
          {item.label}
        </Text>
        {active && (
          <Ionicons name="checkmark" size={20} color={colors.accent} />
        )}
      </Pressable>
    );
  };

  return (
    <>
      <Pressable
        ref={buttonRef}
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={hint}
        accessibilityState={{ expanded: anchor !== null }}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: colors.card, borderColor: colors.border },
          pressed && styles.pressed,
        ]}
      >
        <Ionicons name={androidIcon} size={20} color={colors.accent} />
        <Text style={[styles.name, { color: colors.accent }]} numberOfLines={1}>
          {label}
        </Text>
        <Ionicons name="chevron-down" size={16} color={colors.accent} />
      </Pressable>

      <Modal
        visible={anchor !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={close}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel={t("common.close")}
        />
        {anchor && (
          <View
            accessibilityRole="menu"
            style={[
              styles.menu,
              {
                left: anchor.x,
                top: anchor.y,
                maxHeight: (window.height - anchor.y) * 0.7,
                backgroundColor: colors.card,
                borderColor: colors.border,
                shadowColor: colors.shadow,
              },
            ]}
          >
            <ScrollView style={styles.list} bounces={false}>
              {sections.map(({ title, items }, i) => (
                <React.Fragment key={i}>
                  {title && (
                    <Text
                      style={[styles.section, { color: colors.textTertiary }]}
                      accessibilityRole="header"
                    >
                      {title}
                    </Text>
                  )}
                  {items.map(renderItem)}
                </React.Fragment>
              ))}
            </ScrollView>
            {actions && (
              <View style={[styles.actions, { borderTopColor: colors.border }]}>
                {actions.map((action) => (
                  <Pressable
                    key={action.label}
                    onPress={() => run(action.onPress)}
                    android_ripple={{ color: colors.border }}
                    style={styles.row}
                    accessibilityRole="menuitem"
                  >
                    <Text style={[styles.rowText, { color: colors.text }]}>
                      {action.label}
                    </Text>
                    <Ionicons
                      name={action.androidIcon}
                      size={18}
                      color={colors.textSecondary}
                    />
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        )}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    flexShrink: 1,
    height: 44,
    ...rounded(22),
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    gap: 6,
  },
  name: { flexShrink: 1, fontSize: 16, fontWeight: "500" },
  pressed: { opacity: 0.6 },
  menu: {
    position: "absolute",
    width: MENU_WIDTH,
    ...rounded(18),
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
    elevation: 8,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
  },
  list: { flexGrow: 0 },
  row: {
    minHeight: 48,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  rowText: { flex: 1, fontSize: 16 },
  rowTextActive: { fontWeight: "600" },
  section: {
    fontSize: 13,
    fontWeight: "600",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  actions: { borderTopWidth: StyleSheet.hairlineWidth },
});
