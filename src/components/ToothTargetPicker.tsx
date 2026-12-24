import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../theme";
import { GlassModal } from "./GlassModal";
import { ALL_TOOTH_IDS } from "../types";
import type { ToothId } from "../types";

const QUADRANTS = ["1", "2", "3", "4"] as const;

type Props = {
  visible: boolean;
  onClose: () => void;
  /** `null` is the whole oral cavity. */
  selected: ToothId | null;
  onSelect: (target: ToothId | null) => void;
};

export function ToothTargetPicker({
  visible,
  onClose,
  selected,
  onSelect,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  const renderItem = (id: ToothId | null, label: string) => {
    const active = selected === id;
    return (
      <Pressable
        key={id ?? "general"}
        style={[styles.item, active && { backgroundColor: colors.badgeBg }]}
        onPress={() => onSelect(id)}
        accessibilityRole="button"
        accessibilityLabel={id ? `${id}, ${label}` : label}
        accessibilityState={{ selected: active }}
      >
        {id ? (
          <Text style={[styles.toothNum, { color: colors.accent }]}>{id}</Text>
        ) : (
          <Ionicons
            name="medical"
            size={16}
            color={active ? colors.accent : colors.textTertiary}
          />
        )}
        <Text
          style={[
            styles.itemText,
            { color: active ? colors.text : colors.textSecondary },
            active && styles.itemTextActive,
          ]}
        >
          {label}
        </Text>
        {active && (
          <Ionicons name="checkmark-circle" size={20} color={colors.accent} />
        )}
      </Pressable>
    );
  };

  return (
    <GlassModal visible={visible} onClose={onClose}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]}>
          {t("record.binding")}
        </Text>
        <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button">
          <Text style={[styles.done, { color: colors.accent }]}>
            {t("common.done")}
          </Text>
        </Pressable>
      </View>
      <ScrollView style={styles.scroll}>
        {renderItem(null, t("record.oralCavityGeneral"))}
        {QUADRANTS.map((q) => (
          <View key={q}>
            <Text style={[styles.group, { color: colors.textTertiary }]}>
              {t(`quadrantLabels.${q}`, { defaultValue: q })}
            </Text>
            {ALL_TOOTH_IDS.filter((id) => id[0] === q).map((id) =>
              renderItem(id, t(`toothNames.${id[1]}`, { defaultValue: "" })),
            )}
          </View>
        ))}
      </ScrollView>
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
  title: { fontSize: 18, fontWeight: "700" },
  done: { fontSize: 16, fontWeight: "600" },
  scroll: {
    maxHeight: 380,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  group: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    paddingHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 4,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 12,
    minHeight: 44,
    borderRadius: 14,
    gap: 10,
  },
  toothNum: {
    width: 28,
    fontSize: 14,
    fontWeight: "700",
  },
  itemText: { flex: 1, fontSize: 15 },
  itemTextActive: { fontWeight: "600" },
});
