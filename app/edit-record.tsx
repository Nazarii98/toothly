import React, { useState } from "react";
import { Alert } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "../src/AuthProvider";
import {
  DateCard,
  DeleteButton,
  FormCard,
  FormInput,
  RecordFormLayout,
  RecordPlaceholder,
  TargetCard,
} from "../src/components/RecordForm";
import {
  isSameType,
  pickOfferedType,
  RecordTypeField,
} from "../src/components/RecordTypeField";
import { useProfileData } from "../src/hooks/useProfileData";
import { useUnsavedChangesGuard } from "../src/hooks/useUnsavedChangesGuard";
import { deleteToothEvent, updateToothEvent } from "../src/store/teethStore";
import type { ToothEvent, ToothId } from "../src/types";
import {
  firstParam,
  isSameDay,
  parseDate,
  toPastISO,
} from "../src/utils/recordForm";
import { saveInBackground } from "../src/utils/saveInBackground";
import {
  describeRecord,
  getRecordType,
  recordTypeFields,
} from "../src/utils/toothRecords";

export default function EditRecordScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ toothId: string; changeId: string }>();
  const toothId = firstParam(params.toothId) as ToothId;
  const changeId = firstParam(params.changeId);
  const { data, loading, error, reload } = useProfileData();

  const current = data?.teeth[toothId]?.events.find((e) => e.id === changeId);
  // The form starts from the first version it sees and is not overwritten by
  // later remote changes while the user is typing.
  const [initial, setInitial] = useState<ToothEvent | undefined>(current);
  if (!initial && current) setInitial(current);

  if (!initial) {
    return (
      <>
        <Stack.Screen options={{ title: t("record.viewTitle") }} />
        <RecordPlaceholder
          loading={loading}
          error={data ? null : error}
          onRetry={reload}
        />
      </>
    );
  }
  return (
    <EditRecordForm
      toothId={toothId}
      initial={initial}
      deleted={!!data && !current}
    />
  );
}

function EditRecordForm({
  toothId,
  initial,
  deleted,
}: {
  toothId: ToothId;
  initial: ToothEvent;
  deleted: boolean;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { data, role, canEdit, statusMaps, toothCategoryMaps } =
    useProfileData();

  const initialNotes = initial.notes ?? "";
  // Missing in old records that have only a title; they may stay without one.
  const [initialType] = useState(() => getRecordType(initial));
  const [initialDate] = useState(() => parseDate(initial.date));
  const [notes, setNotes] = useState(initialNotes);
  const [chosenType, setType] = useState(initialType);
  const [date, setDate] = useState(initialDate);

  // The record's own type stays valid even when archived and no longer offered.
  const type = pickOfferedType(
    chosenType,
    initialType,
    statusMaps,
    toothCategoryMaps,
  );

  const canSave = canEdit && !deleted;
  // Same rule as the tooth screen, plus records saved before authors were stored.
  const canDelete =
    canSave &&
    (role === "owner" || !initial.changedBy || initial.changedBy === user?.uid);

  const notesChanged = notes.trim() !== initialNotes.trim();
  // An untouched type keeps both fields of an older record that has both.
  const typeFields =
    type && !isSameType(type, initialType) ? recordTypeFields(type) : null;
  const dateChanged = !isSameDay(date, initialDate);
  const hasChanges = notesChanged || !!typeFields || dateChanged;

  const describe = (event: ToothEvent) =>
    describeRecord(event, statusMaps, toothCategoryMaps, t);
  // What else the record will say once saved: the form has no field for it.
  const detail = type
    ? describe({ ...initial, ...typeFields }).detail
    : initial.title;

  const save = () => {
    if (!canSave) return;
    leave(() => {
      if (!hasChanges) return;
      // Only what changed, so a concurrent edit of other fields survives.
      saveInBackground(
        updateToothEvent(toothId, initial.id, {
          ...(notesChanged ? { notes: notes.trim() || undefined } : null),
          ...typeFields,
          ...(dateChanged ? { date: toPastISO(date) } : null),
        }),
      );
    });
  };

  const { leave, leaving } = useUnsavedChangesGuard(
    canSave && hasChanges,
    save,
  );

  const handleDelete = () => {
    Alert.alert(t("record.deleteTitle"), describe(initial).title, [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: () =>
          leave(() => saveInBackground(deleteToothEvent(toothId, initial.id))),
      },
    ]);
  };

  const readOnly = !!data && !canEdit;
  const notice = leaving
    ? undefined
    : deleted
      ? t("record.deletedWhileEditing")
      : readOnly
        ? t("record.readOnly")
        : undefined;

  return (
    <>
      <Stack.Screen
        options={{
          title: readOnly ? t("record.viewTitle") : t("record.editTitle"),
        }}
      />
      <RecordFormLayout canSave={canSave} onSave={save} notice={notice}>
        <TargetCard
          label={t("common.tooth")}
          value={`${toothId} · ${t(`toothNames.${toothId[1]}`, { defaultValue: "" })}`}
        />

        <RecordTypeField
          value={type}
          stored={initialType}
          onChange={setType}
          statusMaps={statusMaps}
          categoryMaps={toothCategoryMaps}
          otherEvents={(data?.teeth[toothId]?.events ?? []).filter(
            (e) => e.id !== initial.id,
          )}
          date={date}
          detail={detail}
          disabled={!canSave}
          onManage={() => router.push("/statuses")}
        />

        <DateCard
          label={t("record.dateLabel")}
          date={date}
          onChange={setDate}
          disabled={!canSave}
        />

        <FormCard title={t("common.details")}>
          <FormInput
            placeholder={t("record.notesPlaceholder")}
            value={notes}
            onChangeText={setNotes}
            editable={!readOnly}
            multiline
          />
        </FormCard>

        {canDelete && (
          <DeleteButton
            label={t("record.deleteRecord")}
            onPress={handleDelete}
          />
        )}
      </RecordFormLayout>
    </>
  );
}
