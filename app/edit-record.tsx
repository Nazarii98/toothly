import React, { useState } from "react";
import { Alert } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "../src/AuthProvider";
import { CategoryField } from "../src/components/CategoryField";
import {
  DateCard,
  DeleteButton,
  FormCard,
  FormInput,
  RecordFormLayout,
  RecordPlaceholder,
  TargetCard,
} from "../src/components/RecordForm";
import { ToothStatusField } from "../src/components/ToothStatusField";
import { useProfileData } from "../src/hooks/useProfileData";
import { useUnsavedChangesGuard } from "../src/hooks/useUnsavedChangesGuard";
import { deleteToothEvent, updateToothEvent } from "../src/store/teethStore";
import type { ToothEvent, ToothId } from "../src/types";
import {
  firstParam,
  isSameDay,
  parseDate,
  pickOffered,
  toPastISO,
} from "../src/utils/recordForm";
import { saveInBackground } from "../src/utils/saveInBackground";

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
  const initialCategory = initial.category ?? "checkup";
  const [initialDate] = useState(() => parseDate(initial.date));
  const [notes, setNotes] = useState(initialNotes);
  const [chosenCategory, setCategory] = useState(initialCategory);
  const [chosenStatus, setStatusAfter] = useState(initial.statusAfter);
  const [date, setDate] = useState(initialDate);

  // The record's own values stay valid even when archived and no longer offered.
  const category = pickOffered(
    toothCategoryMaps,
    chosenCategory,
    initialCategory,
  );
  const statusAfter =
    chosenStatus && pickOffered(statusMaps, chosenStatus, initial.statusAfter);

  const canSave = canEdit && !deleted;
  // Same rule as the tooth screen, plus records saved before authors were stored.
  const canDelete =
    canSave &&
    (role === "owner" || !initial.changedBy || initial.changedBy === user?.uid);

  const notesChanged = notes.trim() !== initialNotes.trim();
  const categoryChanged = category !== initialCategory;
  const statusChanged = statusAfter !== initial.statusAfter;
  const dateChanged = !isSameDay(date, initialDate);
  const hasChanges =
    notesChanged || categoryChanged || statusChanged || dateChanged;

  const save = () => {
    if (!canSave) return;
    leave(() => {
      if (!hasChanges) return;
      // Only what changed, so a concurrent edit of other fields survives.
      saveInBackground(
        updateToothEvent(toothId, initial.id, {
          ...(notesChanged ? { notes: notes.trim() || undefined } : null),
          ...(categoryChanged ? { category } : null),
          ...(statusChanged ? { statusAfter } : null),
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
    Alert.alert(
      t("record.deleteTitle"),
      toothCategoryMaps.labels[category] ?? t("statuses.deletedCategory"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("common.delete"),
          style: "destructive",
          onPress: () =>
            leave(() =>
              saveInBackground(deleteToothEvent(toothId, initial.id)),
            ),
        },
      ],
    );
  };

  const openManage = () => router.push("/statuses");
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

        <CategoryField
          label={t("record.categoryLabel")}
          value={category}
          onChange={setCategory}
          maps={toothCategoryMaps}
          disabled={!canSave}
          onManage={openManage}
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

        <DateCard
          label={t("record.dateLabel")}
          date={date}
          onChange={setDate}
          disabled={!canSave}
        />

        <ToothStatusField
          value={statusAfter}
          onChange={setStatusAfter}
          maps={statusMaps}
          otherEvents={(data?.teeth[toothId]?.events ?? []).filter(
            (e) => e.id !== initial.id,
          )}
          date={date}
          disabled={!canSave}
          onManage={openManage}
        />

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
