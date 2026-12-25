import React, { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../../theme";
import { Sheet } from "../Sheet";
import { SheetLink } from "../SheetButton";
import type { Member } from "./ProfileMembers";
import { RoleOptions, type AssignableRole } from "./RoleOptions";

type Props = {
  /** The sheet is open while a member is set. */
  member: Member | null;
  onClose: () => void;
  onChangeRole: (member: Member, role: AssignableRole) => void;
  onRemove: (member: Member) => void;
};

/** What one person may do in the profile. The callbacks close the sheet. */
export function MemberSheet({
  member,
  onClose,
  onChangeRole,
  onRemove,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  // Still shown while the sheet slides away.
  const [shown, setShown] = useState(member);
  if (member && member !== shown) setShown(member);

  return (
    <Sheet
      visible={!!member}
      onClose={onClose}
      title={t("profileAccess.defaultTitle")}
    >
      {shown && (
        <>
          <Text
            style={[styles.email, { color: colors.textSecondary }]}
            numberOfLines={1}
            ellipsizeMode="middle"
          >
            {shown.email ?? t("profileAccess.unknownUser")}
          </Text>
          {/* `member` is null once closing, so a second tap does nothing. */}
          <RoleOptions
            selected={shown.role}
            onSelect={(role) => {
              if (!member) return;
              if (role === member.role) onClose();
              else onChangeRole(member, role);
            }}
          />
          <SheetLink
            label={t("profileAccess.removeButton")}
            destructive
            onPress={() => member && onRemove(member)}
          />
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  email: { fontSize: 15, marginHorizontal: 24, marginBottom: 10 },
});
