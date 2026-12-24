import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";
import { usePreventRemove } from "@react-navigation/native";
import { useTranslation } from "react-i18next";

/**
 * Asks before a form with unsaved changes is closed.
 * `leave(commit)` runs the save or delete, lifts the guard and goes back; only
 * the first call counts, so a double tap cannot submit twice.
 */
export function useUnsavedChangesGuard(isDirty: boolean, onSave: () => void) {
  const { t } = useTranslation();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  // Navigate only after the render that lifted the guard.
  useEffect(() => {
    if (!leaving) return;
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [leaving, router]);

  const left = useRef(false);
  const leave = useCallback((commit?: () => void) => {
    if (left.current) return;
    left.current = true;
    commit?.();
    setLeaving(true);
  }, []);

  usePreventRemove(isDirty && !leaving, () => {
    Alert.alert(t("record.unsavedTitle"), t("record.unsavedMessage"), [
      { text: t("record.keepEditing"), style: "cancel" },
      {
        text: t("record.discardChanges"),
        style: "destructive",
        onPress: () => leave(),
      },
      { text: t("common.save"), onPress: onSave },
    ]);
  });

  return { leave, leaving };
}
