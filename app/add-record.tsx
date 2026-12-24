import React, { useState } from "react";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "../src/AuthProvider";
import { CategoryField } from "../src/components/CategoryField";
import {
  DateCard,
  FormCard,
  FormInput,
  RecordFormLayout,
  RecordPlaceholder,
  TargetCard,
} from "../src/components/RecordForm";
import { ToothStatusField } from "../src/components/ToothStatusField";
import { ToothTargetPicker } from "../src/components/ToothTargetPicker";
import { useProfileData } from "../src/hooks/useProfileData";
import { useUnsavedChangesGuard } from "../src/hooks/useUnsavedChangesGuard";
import { addGlobalProcedure, addToothEvent } from "../src/store/teethStore";
import { ALL_TOOTH_IDS } from "../src/types";
import type { ToothId } from "../src/types";
import {
  firstParam,
  isSameDay,
  pickOffered,
  toPastISO,
} from "../src/utils/recordForm";
import { saveInBackground } from "../src/utils/saveInBackground";

const DEFAULT_CATEGORY = "checkup";

export default function AddRecordModal() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const {
    data,
    canEdit,
    profileId,
    loading,
    error,
    reload,
    statusMaps,
    toothCategoryMaps,
    globalCategoryMaps,
  } = useProfileData();

  const params = useLocalSearchParams<{ toothId?: string }>();
  const paramTooth = firstParam(params.toothId);
  const lockedTooth: ToothId | null = ALL_TOOTH_IDS.includes(paramTooth)
    ? paramTooth
    : null;

  // null = the whole oral cavity (a global procedure)
  const [target, setTarget] = useState<ToothId | null>(lockedTooth);
  const [targetPickerOpen, setTargetPickerOpen] = useState(false);
  const [openedAt] = useState(() => new Date());
  const [date, setDate] = useState(openedAt);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [chosenCategory, setCategory] = useState(DEFAULT_CATEGORY);
  const [chosenType, setProcedureType] = useState(DEFAULT_CATEGORY);
  const [chosenStatus, setStatusAfter] = useState<string | undefined>();

  const category = pickOffered(
    toothCategoryMaps,
    chosenCategory,
    DEFAULT_CATEGORY,
  );
  const procedureType = pickOffered(
    globalCategoryMaps,
    chosenType,
    DEFAULT_CATEGORY,
  );
  const statusAfter = pickOffered(statusMaps, chosenStatus, undefined);

  const isGeneral = target === null;

  // Losing access switches the active profile; never save into another person's.
  const [openedProfile, setOpenedProfile] = useState(profileId);
  if (!openedProfile && profileId) setOpenedProfile(profileId);
  const profileChanged = !!openedProfile && profileId !== openedProfile;
  const canSave = canEdit && !!data && !profileChanged;

  const save = () => {
    if (!canSave) return;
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
              category,
              ...(statusAfter ? { statusAfter } : null),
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
        ? title.trim().length > 0 || procedureType !== DEFAULT_CATEGORY
        : category !== DEFAULT_CATEGORY || !!statusAfter));

  const { leave } = useUnsavedChangesGuard(isDirty, save);

  const toothName = (id: ToothId) =>
    t(`toothNames.${id[1]}`, { defaultValue: id[1] });
  const targetLabel =
    target === null
      ? t("record.oralCavity")
      : lockedTooth
        ? t("record.toothLabel", { label: `${target} · ${toothName(target)}` })
        : `${target} — ${toothName(target)} (${t(`quadrantLabels.${target[0]}`, { defaultValue: target[0] })})`;

  const openManage = () => router.push("/statuses");
  const readOnly = !canSave;

  if (!data) {
    return (
      <RecordPlaceholder loading={loading} error={error} onRetry={reload} />
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: t("record.addTitle") }} />
      <RecordFormLayout
        canSave={canSave}
        onSave={save}
        notice={
          profileChanged
            ? t("record.profileChanged")
            : readOnly
              ? t("record.readOnly")
              : undefined
        }
      >
        <TargetCard
          label={t("record.binding")}
          value={targetLabel}
          onPress={
            lockedTooth || readOnly
              ? undefined
              : () => setTargetPickerOpen(true)
          }
        />

        {isGeneral ? (
          <CategoryField
            label={t("global.typeLabel")}
            value={procedureType}
            onChange={setProcedureType}
            maps={globalCategoryMaps}
            disabled={readOnly}
            onManage={openManage}
          />
        ) : (
          <CategoryField
            label={t("record.categoryLabel")}
            value={category}
            onChange={setCategory}
            maps={toothCategoryMaps}
            disabled={readOnly}
            onManage={openManage}
          />
        )}

        <FormCard title={t("common.details")}>
          {isGeneral && (
            <FormInput
              placeholder={t("record.titlePlaceholderGlobal")}
              value={title}
              onChangeText={setTitle}
              editable={!readOnly}
            />
          )}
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
          disabled={readOnly}
        />

        {target !== null && (
          <ToothStatusField
            value={statusAfter}
            onChange={setStatusAfter}
            maps={statusMaps}
            otherEvents={data.teeth[target]?.events ?? []}
            date={date === openedAt ? new Date() : date}
            disabled={readOnly}
            onManage={openManage}
          />
        )}
      </RecordFormLayout>

      <ToothTargetPicker
        visible={targetPickerOpen}
        onClose={() => setTargetPickerOpen(false)}
        selected={target}
        onSelect={(next) => {
          setTarget(next);
          setTargetPickerOpen(false);
        }}
      />
    </>
  );
}
