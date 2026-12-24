import { Alert } from "react-native";
import i18n from "../i18n";
import { saveInBackground } from "./saveInBackground";

const TIMEOUT_MS = 10_000;

/**
 * Waits for a server operation. Offline, Firestore writes stay pending until
 * the connection returns, so after a timeout the user is told about it and the
 * operation goes on in the background instead of blocking the screen forever.
 * Rejects if the operation fails in time; later failures show an alert.
 */
export async function settleOrDefer<T>(
  operation: Promise<T>,
): Promise<{ done: true; value: T } | { done: false }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<{ done: false }>((resolve) => {
    timer = setTimeout(() => resolve({ done: false }), TIMEOUT_MS);
  });
  try {
    const result = await Promise.race([
      operation.then((value) => ({ done: true as const, value })),
      timeout,
    ]);
    if (!result.done) {
      Alert.alert(
        i18n.t("common.stillWaitingTitle"),
        i18n.t("common.stillWaiting"),
      );
      saveInBackground(operation);
    }
    return result;
  } finally {
    clearTimeout(timer);
  }
}
