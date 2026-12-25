import React, {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../AuthProvider";
import { createProfile } from "../../store/firestoreService";
import {
  addProfile,
  getProfiles,
  invalidateProfileCache,
  setCurrentProfileId,
} from "../../store/profileStore";
import { authErrorMessage } from "../../utils/authErrors";
import { isChild, usualTeeth } from "../../utils/childTeeth";
import type { ParsedProfile } from "../../utils/profileImport";
import { settleOrDefer } from "../../utils/settleOrDefer";
import { SheetLink } from "../SheetButton";
import { ImportProfileModal } from "./ImportProfileModal";
import { ProfileNameSheet } from "./ProfileNameSheet";
import { SHEET_GONE_MS } from "./timing";

export type AddProfileHandle = { open: () => void };

/** Adds a new profile or restores one from a copy, and opens it. */
export const AddProfileSheets = forwardRef<AddProfileHandle>(
  function AddProfileSheets(_props, ref) {
    const { t } = useTranslation();
    const { user } = useAuth();
    const router = useRouter();
    const [openSheet, setOpenSheet] = useState<"add" | "import" | null>(null);
    const [adding, setAdding] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    /** Once the menu or the sheet that is closing has gone. */
    const next = (action: () => void) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(action, SHEET_GONE_MS);
    };

    // Nothing may open over a screen that was opened meanwhile.
    useFocusEffect(useCallback(() => () => clearTimeout(timer.current), []));

    useImperativeHandle(ref, () => ({
      open: () => next(() => setOpenSheet("add")),
    }));

    const closeSheet = () => setOpenSheet(null);

    const switchToImport = () => {
      closeSheet();
      next(() => setOpenSheet("import"));
    };

    const showError = (key: string, e: unknown) =>
      Alert.alert(t("common.error"), authErrorMessage(e, t, key));

    const makeCurrent = async (id: string) => {
      try {
        await setCurrentProfileId(id);
      } catch (e) {
        showError("profiles.switchError", e);
      }
    };

    const handleAdd = async (
      name: string,
      birthDate: string | null,
    ): Promise<boolean> => {
      setAdding(true);
      try {
        const hasMilkTeeth = !!birthDate && isChild(birthDate);
        const birth = hasMilkTeeth
          ? usualTeeth(birthDate, new Date())
          : birthDate
            ? { birthDate }
            : null;
        const result = await settleOrDefer(addProfile(name, birth));
        if (result.done) {
          const { id } = result.value;
          await makeCurrent(id);
          if (hasMilkTeeth) {
            next(() =>
              router.push({
                pathname: "/profile/teeth",
                params: { id, usual: "1" },
              }),
            );
          }
        }
        return true;
      } catch (e) {
        showError("profiles.addError", e);
        return false;
      } finally {
        setAdding(false);
      }
    };

    const handleImport = async ({ profile, birth, skipped }: ParsedProfile) => {
      if (!user) throw new Error("Not authenticated");
      const name = profile.profileName || t("profiles.defaultImportedName");
      // One atomic write: a failed import cannot leave an empty profile behind.
      const operation = createProfile(name, user.uid, profile.data, birth).then(
        async (id) => {
          invalidateProfileCache();
          // If it fails, the chart shows the error and can try again.
          await getProfiles().catch(() => {});
          return id;
        },
      );
      const result = await settleOrDefer(operation);
      if (!result.done) return;
      await makeCurrent(result.value);
      const message = [t("profiles.importSuccess", { name })];
      if (skipped > 0) {
        message.push(t("profiles.importSkipped", { n: skipped }));
      }
      // The sheet closes as soon as this function returns.
      setTimeout(
        () => Alert.alert(t("common.done"), message.join("\n")),
        SHEET_GONE_MS,
      );
    };

    return (
      <>
        <ProfileNameSheet
          visible={openSheet === "add"}
          onClose={closeSheet}
          title={t("profiles.addTitle")}
          hint={t("profiles.addHint")}
          submitLabel={t("profiles.addSubmit")}
          withBirthDate
          onSubmit={handleAdd}
          footer={
            <SheetLink
              label={t("profiles.importTitle")}
              disabled={adding}
              onPress={switchToImport}
            />
          }
        />
        <ImportProfileModal
          visible={openSheet === "import"}
          onClose={closeSheet}
          onImport={handleImport}
        />
      </>
    );
  },
);
