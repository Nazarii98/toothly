import React from "react";
import { View, Text, StyleSheet, Pressable, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { GlassModal } from "./GlassModal";
import { StatusDot } from "./StatusDot";
import { useAppTheme } from "../theme";
import type { StatusMaps } from "../types";
import { UNKNOWN_COLOR } from "../utils/colors";
import { useTranslation } from "react-i18next";

type Props = {
  visible: boolean;
  onClose: () => void;
  title: string;
  selected?: string;
  maps: StatusMaps;
  onSelect: (value: string) => void;
  onManage?: () => void;
  manageLabel?: string;
  /** Off for anything but tooth states: only they have a colour. */
  showColors?: boolean;
};

export function StatusPickerModal({
  visible,
  onClose,
  title,
  selected,
  maps,
  onSelect,
  onManage,
  manageLabel,
  showColors = true,
}: Props) {
  const { colors } = useAppTheme();
  const { t } = useTranslation();

  return (
    <GlassModal visible={visible} onClose={onClose}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
          {title}
        </Text>
        <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button">
          <Text style={[styles.done, { color: colors.accent }]}>
            {t("common.done")}
          </Text>
        </Pressable>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.list}
        alwaysBounceVertical={false}
      >
        {maps.options.map(([value, label]) => {
          const isSelected = (selected ?? "") === value;
          const color =
            value === ""
              ? undefined
              : (maps.borderColors[value] ?? UNKNOWN_COLOR);
          return (
            <Pressable
              key={value || "empty"}
              style={({ pressed }) => [
                styles.option,
                isSelected && { backgroundColor: colors.badgeBg },
                pressed && { backgroundColor: colors.statusOptionBg },
              ]}
              onPress={() => onSelect(value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: isSelected }}
            >
              {showColors && <StatusDot color={color} />}
              <Text
                style={[
                  styles.label,
                  { color: colors.textSecondary },
                  isSelected && styles.labelSelected,
                  isSelected && { color: colors.text },
                ]}
              >
                {label}
              </Text>
              {isSelected && (
                <Ionicons
                  name="checkmark-circle"
                  size={22}
                  color={colors.accent}
                  style={styles.check}
                />
              )}
            </Pressable>
          );
        })}
      </ScrollView>
      {onManage && (
        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          <Pressable
            style={styles.manageBtn}
            hitSlop={12}
            onPress={onManage}
            accessibilityRole="button"
          >
            <Ionicons
              name="settings-outline"
              size={16}
              color={colors.textSecondary}
            />
            <Text
              style={[styles.manageBtnText, { color: colors.textSecondary }]}
            >
              {manageLabel ?? t("tooth.manageStatuses")}
            </Text>
          </Pressable>
        </View>
      )}
    </GlassModal>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    flex: 1,
    marginRight: 12,
  },
  done: {
    fontSize: 16,
    fontWeight: "600",
  },
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  list: {
    padding: 12,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 16,
    gap: 12,
  },
  label: {
    flex: 1,
    fontSize: 16,
  },
  labelSelected: {
    fontWeight: "600",
  },
  check: {
    marginLeft: "auto",
  },
  footer: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  manageBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  manageBtnText: {
    fontSize: 14,
    fontWeight: "500",
  },
});
