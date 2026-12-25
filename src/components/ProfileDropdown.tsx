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
import { isOwnProfile, type Profile } from "../store/profileStore";
import { useAppTheme, rounded } from "../theme";
import type { ChartTopBarProps } from "./ChartTopBar.types";

type Props = Pick<
  ChartTopBarProps,
  | "profiles"
  | "currentProfileId"
  | "profileName"
  | "onSelectProfile"
  | "onManageProfiles"
>;

/** Android and web version; iOS uses a native menu (ChartTopBar.ios.tsx). */
export function ProfileDropdown({
  profiles,
  currentProfileId,
  profileName,
  onSelectProfile,
  onManageProfiles,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const window = useWindowDimensions();
  const buttonRef = useRef<View>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);

  const own = profiles.filter(isOwnProfile);
  const shared = profiles.filter((p) => !isOwnProfile(p));

  const open = () =>
    buttonRef.current?.measureInWindow((x, y, _width, height) =>
      setAnchor({ x, y: y + height + 6 }),
    );
  const close = () => setAnchor(null);
  const run = (action: () => void) => {
    close();
    action();
  };

  const renderProfile = (p: Profile) => {
    const active = p.id === currentProfileId;
    return (
      <Pressable
        key={p.id}
        onPress={() => run(() => onSelectProfile(p.id))}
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
          {p.name}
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
        accessibilityLabel={profileName}
        accessibilityHint={t("chart.profileButton")}
        accessibilityState={{ expanded: anchor !== null }}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: colors.card, borderColor: colors.border },
          pressed && styles.pressed,
        ]}
      >
        <Ionicons
          name="person-circle-outline"
          size={20}
          color={colors.accent}
        />
        <Text style={[styles.name, { color: colors.accent }]} numberOfLines={1}>
          {profileName}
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
              {own.map(renderProfile)}
              {shared.length > 0 && (
                <Text
                  style={[styles.section, { color: colors.textTertiary }]}
                  accessibilityRole="header"
                >
                  {t("profiles.sharedProfiles")}
                </Text>
              )}
              {shared.map(renderProfile)}
            </ScrollView>
            <Pressable
              onPress={() => run(onManageProfiles)}
              android_ripple={{ color: colors.border }}
              style={[
                styles.row,
                styles.manage,
                { borderTopColor: colors.border },
              ]}
              accessibilityRole="menuitem"
            >
              <Text style={[styles.rowText, { color: colors.text }]}>
                {t("chart.manageProfiles")}
              </Text>
              <Ionicons
                name="settings-outline"
                size={18}
                color={colors.textSecondary}
              />
            </Pressable>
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
    width: 260,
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
  manage: { borderTopWidth: StyleSheet.hairlineWidth },
});
