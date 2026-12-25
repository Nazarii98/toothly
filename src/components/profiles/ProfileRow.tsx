import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { cardSurface, useAppTheme, rounded } from "../../theme";
import { isOwnProfile, type Profile } from "../../store/profileStore";
import { ProfileAvatar } from "./ProfileAvatar";

const ROW_PADDING = 16;
const AVATAR_SIZE = 40;
const AVATAR_GAP = 14;

type ListProps = {
  profiles: Profile[];
  currentId: string | null;
  onOpen: (profile: Profile) => void;
};

/** Profiles that belong together, on one card. */
export function ProfileList({ profiles, currentId, onOpen }: ListProps) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.card, cardSurface(colors)]}>
      {profiles.map((p, i) => (
        <React.Fragment key={p.id}>
          {i > 0 && (
            <View
              style={[styles.separator, { backgroundColor: colors.border }]}
            />
          )}
          <ProfileRow
            profile={p}
            current={p.id === currentId}
            onPress={() => onOpen(p)}
          />
        </React.Fragment>
      ))}
    </View>
  );
}

type RowProps = {
  profile: Profile;
  /** The profile that is open now. */
  current: boolean;
  onPress: () => void;
};

function ProfileRow({ profile, current, onPress }: RowProps) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  const details: string[] = [];
  if (current) details.push(t("profiles.current"));
  if (!isOwnProfile(profile)) {
    details.push(
      t(
        profile.role === "editor"
          ? "profiles.editorBadge"
          : "profiles.viewerBadge",
      ),
    );
  }

  return (
    <Pressable
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: colors.statusOptionBg },
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[profile.name, ...details].join(", ")}
    >
      <ProfileAvatar name={profile.name} strong={current} size={AVATAR_SIZE} />
      <View style={styles.body}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
          {profile.name}
        </Text>
        {details.length > 0 && (
          <Text style={[styles.details, { color: colors.textSecondary }]}>
            {details.join(" · ")}
          </Text>
        )}
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.chevron} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { ...rounded(20), overflow: "hidden", marginBottom: 16 },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: ROW_PADDING + AVATAR_SIZE + AVATAR_GAP,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: AVATAR_GAP,
    minHeight: 64,
    paddingVertical: 12,
    paddingHorizontal: ROW_PADDING,
  },
  body: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: "500" },
  details: { fontSize: 14 },
});
