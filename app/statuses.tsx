import React, { useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStableHeaderHeight } from "../src/hooks/useStableHeaderHeight";
import { useProfileData } from "../src/hooks/useProfileData";
import { Ionicons } from "@expo/vector-icons";
import {
  addCustomStatus,
  deleteCustomStatus,
  addCustomToothCategory,
  deleteCustomToothCategory,
  addCustomGlobalCategory,
  deleteCustomGlobalCategory,
} from "../src/store/teethStore";
import { countCustomUsage, HEALTHY_STATUS } from "../src/types";
import type { CustomCategory } from "../src/types";
import { RecordPlaceholder } from "../src/components/RecordForm";
import { StatusDot } from "../src/components/StatusDot";
import { markColorOn, UNKNOWN_COLOR } from "../src/utils/colors";
import { saveInBackground } from "../src/utils/saveInBackground";
import { offeredCategories } from "../src/utils/toothRecords";
import { cardSurface, useAppTheme } from "../src/theme";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { useTranslation } from "react-i18next";

const PRESET_COLORS = [
  "#E91E63",
  "#FF5722",
  "#FF9800",
  "#FFC107",
  "#8BC34A",
  "#4CAF50",
  "#009688",
  "#00BCD4",
  "#2196F3",
  "#3F51B5",
  "#673AB7",
  "#9C27B0",
  "#795548",
  "#607D8B",
  "#F44336",
  "#1E88E5",
];

const MAX_LABEL_LENGTH = 40;

type Section = {
  kind: "status" | "toothCategory" | "globalCategory";
  title: string;
  hint: string;
  example: string;
  /** What can be chosen in a form, built-in items first. */
  options: [string, string][];
  /** Every known item, archived ones included. */
  custom: CustomCategory[];
  /** Names that a new item must not repeat. */
  taken: string[];
  deleteTitle: string;
  add: (item: { label: string; color: string }) => Promise<unknown>;
  remove: (id: string) => Promise<void>;
};

const normalize = (label: string) =>
  label.trim().replace(/\s+/g, " ").toLocaleLowerCase();

export default function ManageStatusesScreen() {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const headerHeight = useStableHeaderHeight();
  const {
    data,
    canEdit,
    loading,
    error,
    reload,
    statusMaps,
    toothCategoryMaps,
    globalCategoryMaps,
  } = useProfileData();

  const [addingKind, setAddingKind] = useState<Section["kind"] | null>(null);
  const [formLabel, setFormLabel] = useState("");
  const [formColor, setFormColor] = useState(PRESET_COLORS[0]);
  const submitted = useRef(false);

  if (!data) {
    return (
      <RecordPlaceholder loading={loading} error={error} onRetry={reload} />
    );
  }

  const visits = offeredCategories(toothCategoryMaps);
  const names = (options: [string, string][]) =>
    options.map(([, label]) => label);
  // Both lists are shown together in the form of a tooth record.
  const toothNames = [
    ...names(statusMaps.options),
    ...names(visits),
    statusMaps.labels[HEALTHY_STATUS],
  ];

  const sections: Section[] = [
    {
      kind: "status",
      title: t("statuses.toothStatuses"),
      hint: t("statuses.toothStatusesHint"),
      example: t("statuses.examplePlaceholder"),
      options: statusMaps.options,
      taken: toothNames,
      custom: data.customStatuses,
      deleteTitle: t("statuses.deleteTitle"),
      add: addCustomStatus,
      remove: deleteCustomStatus,
    },
    {
      kind: "toothCategory",
      title: t("statuses.toothCategories"),
      hint: t("statuses.toothCategoriesHint"),
      example: t("statuses.exampleVisit"),
      options: visits,
      taken: toothNames,
      custom: data.customToothCategories,
      deleteTitle: t("statuses.deleteCategory"),
      add: addCustomToothCategory,
      remove: deleteCustomToothCategory,
    },
    {
      kind: "globalCategory",
      title: t("statuses.globalCategories"),
      hint: t("statuses.globalCategoriesHint"),
      example: t("statuses.exampleProcedure"),
      options: globalCategoryMaps.options,
      taken: names(globalCategoryMaps.options),
      custom: data.customGlobalCategories,
      deleteTitle: t("statuses.deleteCategory"),
      add: addCustomGlobalCategory,
      remove: deleteCustomGlobalCategory,
    },
  ];

  const openAdd = (kind: Section["kind"]) => {
    submitted.current = false;
    setFormLabel("");
    setFormColor(PRESET_COLORS[0]);
    setAddingKind(kind);
  };

  const closeAdd = () => {
    setAddingKind(null);
    setFormLabel("");
  };

  const handleAdd = (section: Section) => {
    if (!canEdit || submitted.current) return;
    const label = formLabel.trim().replace(/\s+/g, " ");
    if (!label) {
      Alert.alert(t("statuses.enterName"));
      return;
    }
    if (section.taken.some((name) => normalize(name) === normalize(label))) {
      Alert.alert(t("statuses.duplicateName"));
      return;
    }
    submitted.current = true;
    saveInBackground(
      section.add({
        label,
        // Only states have a colour, but the stored field is required.
        color: section.kind === "status" ? formColor : UNKNOWN_COLOR,
      }),
    );
    closeAdd();
  };

  const handleDelete = (section: Section, item: CustomCategory) => {
    const n = countCustomUsage(data, section.kind, item.id);
    Alert.alert(
      section.deleteTitle,
      n > 0
        ? t("statuses.inUseMessage", { label: item.label, n })
        : `"${item.label}"`,
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("common.delete"),
          style: "destructive",
          onPress: () => saveInBackground(section.remove(item.id)),
        },
      ],
    );
  };

  const renderAddForm = (section: Section) => (
    <View
      style={[
        styles.addForm,
        { backgroundColor: colors.inputBg, borderColor: colors.border },
      ]}
    >
      <Text style={[styles.formLabel, { color: colors.text }]}>
        {t("statuses.nameLabel")}
      </Text>
      <TextInput
        style={[
          styles.input,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            color: colors.text,
          },
        ]}
        placeholder={section.example}
        accessibilityLabel={t("statuses.nameLabel")}
        value={formLabel}
        onChangeText={setFormLabel}
        placeholderTextColor={colors.textTertiary}
        maxLength={MAX_LABEL_LENGTH}
        autoFocus
        autoCorrect={false}
        returnKeyType="done"
      />
      {section.kind === "status" && (
        <>
          <Text style={[styles.formLabel, { color: colors.text }]}>
            {t("statuses.colorLabelFull")}
          </Text>
          <View style={styles.colorGrid}>
            {PRESET_COLORS.map((c, i) => (
              <Pressable
                key={c}
                onPress={() => setFormColor(c)}
                hitSlop={5}
                accessibilityRole="radio"
                accessibilityLabel={t("statuses.colorOption", { n: i + 1 })}
                accessibilityState={{ checked: formColor === c }}
                style={[
                  styles.colorOption,
                  { backgroundColor: c },
                  formColor === c && styles.colorOptionSelected,
                  formColor === c && { borderColor: colors.text },
                ]}
              >
                {formColor === c && (
                  <Ionicons name="checkmark" size={16} color={markColorOn(c)} />
                )}
              </Pressable>
            ))}
          </View>
        </>
      )}
      <View style={styles.formActions}>
        <Pressable
          onPress={closeAdd}
          style={styles.cancelBtn}
          accessibilityRole="button"
        >
          <Text style={[styles.cancelBtnText, { color: colors.textSecondary }]}>
            {t("common.cancel")}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => handleAdd(section)}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.saveBtn,
            { backgroundColor: colors.accent },
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.saveBtnText, { color: colors.onAccent }]}>
            {t("common.add")}
          </Text>
        </Pressable>
      </View>
    </View>
  );

  const renderSection = (section: Section) => {
    const adding = canEdit && addingKind === section.kind;
    return (
      <View key={section.kind} style={[styles.card, cardSurface(colors)]}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleCol}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {section.title}
            </Text>
            <Text style={[styles.sectionHint, { color: colors.textTertiary }]}>
              {section.hint}
            </Text>
          </View>
          {canEdit && !adding && (
            <Pressable
              onPress={() => openAdd(section.kind)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`${t("common.add")}: ${section.title}`}
            >
              <Ionicons name="add-circle" size={28} color={colors.accent} />
            </Pressable>
          )}
        </View>
        {section.options.map(([id, label]) => {
          const custom = section.custom.find((c) => c.id === id);
          return (
            <View
              key={id}
              style={[styles.row, { borderBottomColor: colors.border }]}
            >
              {section.kind === "status" && (
                <StatusDot
                  color={statusMaps.borderColors[id] ?? UNKNOWN_COLOR}
                  size={14}
                />
              )}
              <Text
                style={[
                  styles.rowLabel,
                  { color: custom ? colors.text : colors.textSecondary },
                ]}
              >
                {label}
              </Text>
              {canEdit && custom && (
                <Pressable
                  onPress={() => handleDelete(section, custom)}
                  hitSlop={12}
                  accessibilityRole="button"
                  accessibilityLabel={t("statuses.deleteItem", { label })}
                >
                  <Ionicons
                    name="trash-outline"
                    size={20}
                    color={colors.destructive}
                  />
                </Pressable>
              )}
            </View>
          );
        })}
        {adding && renderAddForm(section)}
      </View>
    );
  };

  return (
    <KeyboardAwareScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: headerHeight + 12,
          paddingBottom: insets.bottom + 20,
        },
      ]}
      keyboardShouldPersistTaps="handled"
      enableOnAndroid
      extraHeight={260}
    >
      {!canEdit && !loading && (
        <Text style={[styles.sectionHint, { color: colors.textSecondary }]}>
          {t("record.readOnly")}
        </Text>
      )}
      {sections.map(renderSection)}
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 16 },

  card: {
    borderRadius: 20,
    padding: 16,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 2,
  },
  sectionTitleCol: { flex: 1 },
  sectionHint: { fontSize: 13, lineHeight: 18 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowLabel: { flex: 1, fontSize: 15 },

  addForm: {
    marginTop: 14,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
  },
  formLabel: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 15,
    marginBottom: 14,
  },
  colorGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 18,
  },
  colorOption: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  colorOptionSelected: { borderWidth: 3 },
  formActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
  },
  cancelBtn: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  cancelBtnText: { fontSize: 14 },
  saveBtn: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  pressed: { opacity: 0.85 },
  saveBtnText: { fontSize: 14, fontWeight: "600" },
});
