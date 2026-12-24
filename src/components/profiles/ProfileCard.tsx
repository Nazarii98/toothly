import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { cardSurface, useAppTheme } from "../../theme";
import type { Profile } from "../../store/profileStore";
import { EDITOR_COLOR } from "../../utils/colors";

export type ProfileAction = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  destructive?: boolean;
  onPress: () => void;
};

type Props = {
  profile: Profile;
  active: boolean;
  busy: boolean;
  actions: ProfileAction[];
  onSelect: () => void;
};

export function ProfileCard({
  profile,
  active,
  busy,
  actions,
  onSelect,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const isShared = !!profile.role && profile.role !== "owner";
  const isEditor = profile.role === "editor";
  const roleColor = isEditor ? EDITOR_COLOR : colors.textTertiary;
  const roleLabel = isEditor
    ? t("profiles.editorBadge")
    : t("profiles.viewerBadge");

  return (
    // The actions are siblings of the select button: nested buttons cannot be
    // reached with a screen reader.
    <View
      style={[
        styles.card,
        cardSurface(colors),
        active && {
          backgroundColor: colors.accentBg,
          borderColor: colors.accent,
        },
        busy && { opacity: 0.6 },
      ]}
    >
      <Pressable
        style={styles.select}
        onPress={onSelect}
        disabled={busy}
        accessibilityRole="radio"
        accessibilityState={{ checked: active, busy }}
        accessibilityLabel={
          isShared ? `${profile.name}, ${roleLabel}` : profile.name
        }
      >
        <View
          style={[
            styles.avatar,
            { backgroundColor: active ? colors.accent : colors.border },
          ]}
        >
          <Text
            style={[
              styles.avatarText,
              { color: active ? colors.onAccent : colors.textSecondary },
            ]}
          >
            {(Array.from(profile.name)[0] ?? "?").toUpperCase()}
          </Text>
        </View>
        <View style={styles.info}>
          <Text
            style={[
              styles.name,
              { color: colors.text },
              active && { fontWeight: "700" },
            ]}
            numberOfLines={2}
          >
            {profile.name}
          </Text>
          {isShared && (
            <View
              style={[styles.roleBadge, { backgroundColor: roleColor + "18" }]}
            >
              <Text
                style={[
                  styles.roleText,
                  { color: isEditor ? colors.text : colors.textSecondary },
                ]}
              >
                {roleLabel}
              </Text>
            </View>
          )}
        </View>
      </Pressable>
      {busy ? (
        <ActivityIndicator color={colors.accent} style={styles.busy} />
      ) : (
        <View style={styles.actions}>
          {actions.map((a) => (
            <Pressable
              key={a.icon}
              onPress={a.onPress}
              hitSlop={{ top: 6, bottom: 6, left: 3, right: 3 }}
              style={[
                styles.action,
                {
                  backgroundColor: a.destructive
                    ? colors.destructive + "1a"
                    : active
                      ? colors.card
                      : colors.accentBg,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`${a.label}: ${profile.name}`}
            >
              <Ionicons
                name={a.icon}
                size={17}
                color={a.destructive ? colors.destructive : colors.accent}
              />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "transparent",
    padding: 14,
    gap: 12,
  },
  select: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 18, fontWeight: "700" },
  info: { flex: 1, gap: 4 },
  name: { fontSize: 16, fontWeight: "600" },
  roleBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  roleText: { fontSize: 11, fontWeight: "600" },
  busy: { paddingHorizontal: 12 },
  actions: { flexDirection: "row", gap: 6 },
  action: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
