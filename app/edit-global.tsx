import React, { useState } from "react";
import { Alert, StyleSheet } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { CategoryField } from "../src/components/CategoryField";
import {
  DateRow,
  DeleteButton,
  FormCard,
  RecordFormLayout,
  RecordPlaceholder,
} from "../src/components/RecordForm";
import { TextField } from "../src/components/TextField";
import { useProfileData } from "../src/hooks/useProfileData";
import { useUnsavedChangesGuard } from "../src/hooks/useUnsavedChangesGuard";
import {
  deleteGlobalProcedure,
  updateGlobalProcedure,
} from "../src/store/teethStore";
import type { GlobalProcedure } from "../src/types";
import {
  firstParam,
  isSameDay,
  parseDate,
  pickOffered,
  toPastISO,
} from "../src/utils/recordForm";
import { saveInBackground } from "../src/utils/saveInBackground";

export default function EditGlobalScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id: string }>();
  const procedureId = firstParam(params.id);
  const { data, loading, error, reload } = useProfileData();

  const current = data?.globalProcedures.find((p) => p.id === procedureId);
  // See edit-record: remote changes must not overwrite what is being typed.
  const [initial, setInitial] = useState<GlobalProcedure | undefined>(current);
  if (!initial && current) setInitial(current);

  if (!initial) {
    return (
      <>
        <Stack.Screen options={{ title: t("global.viewTitle") }} />
        <RecordPlaceholder
          loading={loading}
          error={data ? null : error}
          onRetry={reload}
        />
      </>
    );
  }
  return <EditGlobalForm initial={initial} deleted={!!data && !current} />;
}

function EditGlobalForm({
  initial,
  deleted,
}: {
  initial: GlobalProcedure;
  deleted: boolean;
}) {
  const { t } = useTranslation();
  const { data, canEdit, globalCategoryMaps } = useProfileData();

  const initialNotes = initial.notes ?? "";
  const [initialDate] = useState(() => parseDate(initial.date));
  const [title, setTitle] = useState(initial.title);
  const [notes, setNotes] = useState(initialNotes);
  const [chosenType, setType] = useState(initial.type);
  const [date, setDate] = useState(initialDate);

  // The procedure's own type stays valid even when not offered.
  const type = pickOffered(globalCategoryMaps, chosenType, initial.type);

  const canSave = canEdit && !deleted;

  const titleChanged = title.trim() !== initial.title.trim();
  const notesChanged = notes.trim() !== initialNotes.trim();
  const typeChanged = type !== initial.type;
  const dateChanged = !isSameDay(date, initialDate);
  const hasChanges = titleChanged || notesChanged || typeChanged || dateChanged;

  const save = () => {
    if (!canSave) return;
    if (!title.trim()) {
      Alert.alert(t("common.error"), t("common.enterTitle"));
      return;
    }
    leave(() => {
      if (!hasChanges) return;
      saveInBackground(
        updateGlobalProcedure(initial.id, {
          ...(titleChanged ? { title: title.trim() } : null),
          ...(notesChanged ? { notes: notes.trim() } : null),
          ...(typeChanged ? { type } : null),
          ...(dateChanged ? { date: toPastISO(date) } : null),
        }),
      );
    });
  };

  const { leave, leaving } = useUnsavedChangesGuard(
    canSave && hasChanges,
    save,
  );

  const changeType = (next: string) => {
    // A title that was filled in from the type name follows the new type.
    if (title.trim() === globalCategoryMaps.labels[type]) {
      setTitle(globalCategoryMaps.labels[next] ?? title);
    }
    setType(next);
  };

  const handleDelete = () => {
    Alert.alert(t("global.deleteTitle"), initial.title, [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: () =>
          leave(() => saveInBackground(deleteGlobalProcedure(initial.id))),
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
          title: readOnly ? t("global.viewTitle") : t("global.editTitle"),
          headerRight: canSave
            ? () => (
                <DeleteButton
                  label={t("global.deleteProcedure")}
                  onPress={handleDelete}
                />
              )
            : undefined,
        }}
      />
      <RecordFormLayout canSave={canSave} onSave={save} notice={notice}>
        <CategoryField
          label={t("global.typeLabel")}
          value={type}
          onChange={changeType}
          maps={globalCategoryMaps}
          disabled={!canSave}
        />

        <FormCard>
          <DateRow
            label={t("global.dateLabel")}
            date={date}
            onChange={setDate}
            disabled={!canSave}
          />
          <TextField
            containerStyle={styles.title}
            placeholder={t("global.titlePlaceholder")}
            value={title}
            onChangeText={setTitle}
            editable={!readOnly}
          />
          <TextField
            placeholder={t("global.notesPlaceholder")}
            value={notes}
            onChangeText={setNotes}
            editable={!readOnly}
            multiline
          />
        </FormCard>
      </RecordFormLayout>
    </>
  );
}

const styles = StyleSheet.create({
  title: { marginBottom: 10 },
});
