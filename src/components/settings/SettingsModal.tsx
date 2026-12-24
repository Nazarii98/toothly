import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../../theme";
import { GlassModal } from "../GlassModal";

type Props = {
  visible: boolean;
  title: string;
  destructive?: boolean;
  /** "cancel" for forms, "done" for lists that apply a choice at once. */
  closeLabel: "cancel" | "done";
  /** Keeps the modal open while an operation is running. */
  locked?: boolean;
  onClose: () => void;
  children: React.ReactNode;
};

export function SettingsModal({
  visible,
  title,
  destructive,
  closeLabel,
  locked,
  onClose,
  children,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const close = () => {
    if (!locked) onClose();
  };
  return (
    <GlassModal visible={visible} onClose={close}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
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
          onPress={close}
          disabled={locked}
          hitSlop={12}
          accessibilityRole="button"
        >
          <Text
            style={[
              styles.close,
              { color: colors.accent, opacity: locked ? 0.4 : 1 },
            ]}
          >
            {t(`common.${closeLabel}`)}
          </Text>
        </Pressable>
      </View>
      {children}
    </GlassModal>
  );
}

type OptionProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** An icon name or an emoji. */
  icon?: keyof typeof Ionicons.glyphMap;
  emoji?: string;
  children?: React.ReactNode;
};

export function SettingsOption({
  label,
  selected,
  onPress,
  icon,
  emoji,
  children,
}: OptionProps) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      style={({ pressed }) => [
        styles.option,
        selected && { backgroundColor: colors.badgeBg },
        pressed && { backgroundColor: colors.statusOptionBg },
      ]}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
    >
      {icon && (
        <Ionicons
          name={icon}
          size={20}
          color={selected ? colors.accent : colors.textTertiary}
        />
      )}
      {emoji && <Text style={styles.emoji}>{emoji}</Text>}
      <Text
        style={[
          styles.optionText,
          { color: colors.textSecondary },
          selected && { fontWeight: "600", color: colors.text },
        ]}
      >
        {label}
      </Text>
      {children}
      {selected && (
        <Ionicons name="checkmark-circle" size={22} color={colors.accent} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { flexShrink: 1, fontSize: 18, fontWeight: "700" },
  close: { fontSize: 16, fontWeight: "600" },
  option: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 16,
    gap: 12,
  },
  optionText: { flex: 1, fontSize: 16 },
  emoji: { fontSize: 22 },
});
