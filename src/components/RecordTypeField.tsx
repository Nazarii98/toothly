import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../theme";
import { optionsWith, type StatusMaps, type ToothEvent } from "../types";
import { UNKNOWN_COLOR } from "../utils/colors";
import { pickOffered } from "../utils/recordForm";
import type { RecordType } from "../utils/toothRecords";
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
  /** The type the edited record is saved with; offered whatever it is. */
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
      options: optionsWith(
        statusMaps,
        stored?.kind === "status" ? stored.id : undefined,
        t("statuses.deletedStatus"),
      ),
    },
    {
      kind: "category" as const,
      title: t("statuses.toothCategories"),
      options: optionsWith(
        categoryMaps,
        stored?.kind === "category" ? stored.id : undefined,
        t("statuses.deletedCategory"),
      ),
    },
  ];

  return (
    <FormCard>
      <View accessibilityRole="radiogroup" style={styles.groups}>
        {groups.map(({ kind, title, options }) => (
          <View key={kind}>
            <Text
              style={[styles.groupTitle, { color: colors.textSecondary }]}
              accessibilityRole="header"
            >
              {title}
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
    </FormCard>
  );
}

const styles = StyleSheet.create({
  groups: { gap: 14 },
  groupTitle: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 4,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", columnGap: 8 },
  note: { fontSize: 13, lineHeight: 18, marginTop: 10 },
});
