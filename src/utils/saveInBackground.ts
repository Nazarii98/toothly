import { Alert } from "react-native";
import i18n from "../i18n";

/**
 * Lets the UI move on while a save is acknowledged by the server.
 * The store has already applied the change locally and rolls it back on failure,
 * so the only thing left to do here is to tell the user.
 */
export function saveInBackground(p: Promise<unknown>): void {
  p.catch((e) => {
    console.warn("Save failed:", e);
    Alert.alert(i18n.t("common.error"), i18n.t("common.saveError"));
  });
}
