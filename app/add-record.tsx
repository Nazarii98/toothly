import React, { useState } from "react";
import { Alert, StyleSheet } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "../src/AuthProvider";
import { CategoryField } from "../src/components/CategoryField";
import {
  DateRow,
  FormCard,
  RecordFormLayout,
  RecordPlaceholder,
  TargetCard,
} from "../src/components/RecordForm";
import {
  pickOfferedType,
  RecordTypeField,
} from "../src/components/RecordTypeField";
import { ToothTargetPicker } from "../src/components/ToothTargetPicker";
import { TextField } from "../src/components/TextField";
import { useProfileData } from "../src/hooks/useProfileData";
import { useUnsavedChangesGuard } from "../src/hooks/useUnsavedChangesGuard";
import { addGlobalProcedure, addToothEvent } from "../src/store/teethStore";
import type { ToothId } from "../src/types";
import {
  firstParam,
  isSameDay,
  pickOffered,
  toothTitle,
  toPastISO,
} from "../src/utils/recordForm";
import { saveInBackground } from "../src/utils/saveInBackground";
import { statusMapsFor } from "../src/utils/childTeeth";
import { isToothId, quadrantName, toothName } from "../src/utils/teeth";
import { recordTypeFields, type RecordType } from "../src/utils/toothRecords";

const DEFAULT_PROCEDURE = "checkup";

export default function AddRecordModal() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const {
    data,
    canEdit,
    profileId,
    child,
    loading,
    error,
    reload,
    statusMaps: commonStatusMaps,
    toothCategoryMaps,
    globalCategoryMaps,
  } = useProfileData();

  const params = useLocalSearchParams<{ toothId?: string }>();
  const paramTooth = firstParam(params.toothId);
  const lockedTooth: ToothId | null = isToothId(paramTooth) ? paramTooth : null;

  // null = the whole oral cavity (a global procedure)
  const [target, setTarget] = useState<ToothId | null>(lockedTooth);
  const [targetPickerOpen, setTargetPickerOpen] = useState(false);
  const [openedAt] = useState(() => new Date());
  const [date, setDate] = useState(openedAt);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [chosenType, setType] = useState<RecordType>();
  const [chosenProcedure, setProcedureType] = useState(DEFAULT_PROCEDURE);

  const statusMaps =
    target && data
      ? statusMapsFor(target, commonStatusMaps, data.teeth, child)
      : commonStatusMaps;
  const type = pickOfferedType(
    chosenType,
    undefined,
    statusMaps,
    toothCategoryMaps,
  );
  const procedureType = pickOffered(
    globalCategoryMaps,
    chosenProcedure,
    DEFAULT_PROCEDURE,
  );

  const isGeneral = target === null;
  const typeMissing = !isGeneral && !type;

  // Losing access switches the active profile; never save into another person's.
  const [openedProfile, setOpenedProfile] = useState(profileId);
  if (!openedProfile && profileId) setOpenedProfile(profileId);
  const profileChanged = !!openedProfile && profileId !== openedProfile;
  const canSave = canEdit && !!data && !profileChanged;

  const save = () => {
    if (!canSave) return;
    // Also reached from the "unsaved changes" question, not only the button.
    if (typeMissing) {
      Alert.alert(t("record.typeRequired"));
      return;
    }
    leave(() => {
      const base = {
        // An untouched date means "now", so the record sorts after recent ones.
        date: date === openedAt ? new Date().toISOString() : toPastISO(date),
        ...(notes.trim() ? { notes: notes.trim() } : null),
      };
      saveInBackground(
        target === null
          ? addGlobalProcedure({
              ...base,
              title:
                title.trim() ||
                (globalCategoryMaps.labels[procedureType] ?? procedureType),
              type: procedureType,
            })
          : addToothEvent(target, {
              ...base,
              ...(type ? recordTypeFields(type) : null),
              ...(user ? { changedBy: user.uid } : null),
              ...(user?.email ? { changedByEmail: user.email } : null),
            }),
      );
    });
  };

  const isDirty =
    canSave &&
    (notes.trim().length > 0 ||
      !isSameDay(date, openedAt) ||
      target !== lockedTooth ||
      (isGeneral
        ? title.trim().length > 0 || procedureType !== DEFAULT_PROCEDURE
        : !!type));

  const { leave } = useUnsavedChangesGuard(isDirty, save);

  const targetLabel =
    target === null
      ? t("record.oralCavity")
      : `${target} — ${toothName(target, t)} (${quadrantName(target, t)})`;

  const readOnly = !canSave;

  if (!data) {
    return (
      <RecordPlaceholder loading={loading} error={error} onRetry={reload} />
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: lockedTooth
            ? toothTitle(lockedTooth, t)
            : t("record.addTitle"),
        }}
      />
      <RecordFormLayout
        canSave={canSave}
        onSave={save}
        blockedReason={typeMissing ? t("record.typeRequired") : undefined}
        notice={
          profileChanged
            ? t("record.profileChanged")
            : readOnly
              ? t("record.readOnly")
              : undefined
        }
      >
        {!lockedTooth && (
          <TargetCard
            label={t("record.binding")}
            value={targetLabel}
            onPress={readOnly ? undefined : () => setTargetPickerOpen(true)}
          />
        )}

        {isGeneral ? (
          <CategoryField
            label={t("global.typeLabel")}
            value={procedureType}
            onChange={setProcedureType}
            maps={globalCategoryMaps}
            disabled={readOnly}
          />
        ) : (
          <RecordTypeField
            value={type}
            onChange={setType}
            statusMaps={statusMaps}
            categoryMaps={toothCategoryMaps}
            otherEvents={data.teeth[target]?.events ?? []}
            date={date === openedAt ? new Date() : date}
            disabled={readOnly}
          />
        )}

        <FormCard>
          <DateRow
            label={t("record.dateLabel")}
            date={date}
            onChange={setDate}
            disabled={readOnly}
          />
          {isGeneral && (
            <TextField
              containerStyle={styles.title}
              placeholder={t("record.titlePlaceholderGlobal")}
              value={title}
              onChangeText={setTitle}
              editable={!readOnly}
            />
          )}
          <TextField
            placeholder={t("record.notesPlaceholder")}
            value={notes}
            onChangeText={setNotes}
            editable={!readOnly}
            multiline
          />
        </FormCard>
      </RecordFormLayout>

      <ToothTargetPicker
        visible={targetPickerOpen}
        onClose={() => setTargetPickerOpen(false)}
        selected={target}
        teeth={data.teeth}
        child={child}
        onSelect={(next) => {
          setTarget(next);
          setTargetPickerOpen(false);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  title: { marginBottom: 10 },
});
