import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../theme";
import type { StatusMaps, ToothEvent } from "../types";
import { UNKNOWN_COLOR } from "../utils/colors";
import { pickOffered } from "../utils/recordForm";
import { offeredCategories, type RecordType } from "../utils/toothRecords";
import { ChoiceChip } from "./ChoiceChip";
import { FormCard } from "./RecordForm";

export function isSameType(a?: RecordType, b?: RecordType): boolean {
  return a?.kind === b?.kind && a?.id === b?.id;
}

/** `pickOffered` for a record type: a deleted choice gives way to `fallback`. */
export function pickOfferedType(
  chosen: RecordType | undefined,
  fallback: RecordType | undefined,
  statusMaps: StatusMaps,
  categoryMaps: StatusMaps,
): RecordType | undefined {
  if (!chosen) return fallback;
  const maps = chosen.kind === "status" ? statusMaps : categoryMaps;
  return pickOffered(maps, chosen.id, undefined) ? chosen : fallback;
}

type Props = {
  value: RecordType | undefined;
  /** The type the edited record is saved with; offered even when archived. */
  stored?: RecordType;
  onChange: (type: RecordType) => void;
  statusMaps: StatusMaps;
  categoryMaps: StatusMaps;
  /** Other records of the same tooth, to tell when a newer one sets the state. */
  otherEvents: ToothEvent[];
  date: Date;
  /** What an older record says besides its type. */
  detail?: string;
  disabled?: boolean;
  onManage: () => void;
};

/** The one choice of a tooth record: a new state, or a visit that keeps it. */
export function RecordTypeField({
  value,
  stored,
  onChange,
  statusMaps,
  categoryMaps,
  otherEvents,
  date,
  detail,
  disabled = false,
  onManage,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  const hasNewerState =
    value?.kind === "status" &&
    otherEvents.some(
      (e) => !!e.statusAfter && new Date(e.date).getTime() > date.getTime(),
    );

  const groups = [
    {
      kind: "status" as const,
      title: t("statuses.toothStatuses"),
      hint: t("statuses.toothStatusesHint"),
      options: withStored(
        "status",
        statusMaps.options,
        statusMaps,
        t("statuses.deletedStatus"),
      ),
    },
    {
      kind: "category" as const,
      title: t("statuses.toothCategories"),
      hint: t("statuses.toothCategoriesHint"),
      options: withStored(
        "category",
        offeredCategories(categoryMaps),
        categoryMaps,
        t("statuses.deletedCategory"),
      ),
    },
  ];

  function withStored(
    kind: RecordType["kind"],
    options: [string, string][],
    maps: StatusMaps,
    deletedLabel: string,
  ): [string, string][] {
    if (stored?.kind !== kind || options.some(([id]) => id === stored.id)) {
      return options;
    }
    return [[stored.id, maps.labels[stored.id] ?? deletedLabel], ...options];
  }

  return (
    <FormCard title={t("record.typeTitle")}>
      <View accessibilityRole="radiogroup" style={styles.groups}>
        {groups.map(({ kind, title, hint, options }) => (
          <View key={kind}>
            <Text
              style={[styles.groupTitle, { color: colors.text }]}
              accessibilityRole="header"
            >
              {title}
            </Text>
            <Text style={[styles.hint, { color: colors.textSecondary }]}>
              {hint}
            </Text>
            <View style={styles.chips}>
              {options.map(([id, label]) => (
                <ChoiceChip
                  key={id}
                  label={label}
                  // A visit has no colour: it leaves the state as it was.
                  color={
                    kind === "status"
                      ? (statusMaps.borderColors[id] ?? UNKNOWN_COLOR)
                      : undefined
                  }
                  checked={isSameType(value, { kind, id })}
                  disabled={disabled}
                  onPress={() => onChange({ kind, id })}
                />
              ))}
            </View>
          </View>
        ))}
      </View>
      {!!detail && (
        <Text style={[styles.note, { color: colors.textSecondary }]}>
          {t("record.earlierDetail", { text: detail })}
        </Text>
      )}
      {hasNewerState && (
        <Text
          style={[styles.note, { color: colors.textSecondary }]}
          accessibilityLiveRegion="polite"
        >
          {t("record.statusOlderHint")}
        </Text>
      )}
      {!disabled && (
        <Pressable
          onPress={onManage}
          accessibilityRole="button"
          style={({ pressed }) => [styles.manage, pressed && styles.pressed]}
        >
          <Ionicons
            name="settings-outline"
            size={15}
            color={colors.textSecondary}
          />
          <Text style={[styles.manageText, { color: colors.textSecondary }]}>
            {t("common.manageTypes")}
          </Text>
        </Pressable>
      )}
    </FormCard>
  );
}

const styles = StyleSheet.create({
  groups: { gap: 14 },
  groupTitle: { fontSize: 15, fontWeight: "600" },
  hint: { fontSize: 13, lineHeight: 18, marginTop: 2, marginBottom: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", columnGap: 8 },
  pressed: { opacity: 0.6 },
  note: { fontSize: 13, lineHeight: 18, marginTop: 10 },
  manage: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    minHeight: 44,
    marginTop: 6,
    marginBottom: -8,
  },
  manageText: { flexShrink: 1, fontSize: 14, fontWeight: "500" },
});
