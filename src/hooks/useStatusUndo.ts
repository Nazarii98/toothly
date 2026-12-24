import { useCallback, useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";
import {
  deleteToothEvent,
  newToothEventId,
  setToothStatus,
} from "../store/teethStore";
import type { AppData, ToothId, ToothStatus } from "../types";
import { saveInBackground } from "../utils/saveInBackground";

const UNDO_MS = 8000;

type LastChange = { profileId: string; toothId: ToothId; eventId: string };

/**
 * Changes a tooth's status and can take the last change back for a while. The
 * store applies both at once and saves them in order, so this works offline too.
 */
export function useStatusUndo(
  profileId: string | null,
  teeth: AppData["teeth"] | undefined,
  user: { uid: string; email: string | null } | null,
) {
  const [last, setLast] = useState<LastChange | null>(null);

  useEffect(() => {
    if (!last) return;
    let current = true;
    const timer = setTimeout(async () => {
      // Reaching the button takes much longer with a screen reader, so there
      // it stays until the next change.
      const keep = await AccessibilityInfo.isScreenReaderEnabled().catch(
        () => false,
      );
      if (current && !keep) setLast(null);
    }, UNDO_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [last]);

  const forget = useCallback(() => setLast(null), []);

  const changeStatus = (toothId: ToothId, status: ToothStatus) => {
    if (!profileId) return;
    const eventId = newToothEventId();
    saveInBackground(
      setToothStatus(
        toothId,
        status,
        user?.uid ?? "",
        user?.email ?? "",
        eventId,
      ),
    );
    setLast({ profileId, toothId, eventId });
  };

  // The event is looked up, because a failed save or another device may have
  // removed it already.
  const undoableTooth =
    last &&
    last.profileId === profileId &&
    teeth?.[last.toothId]?.events.some((e) => e.id === last.eventId)
      ? last.toothId
      : null;

  const undo = () => {
    if (!last || !undoableTooth) return;
    saveInBackground(deleteToothEvent(last.toothId, last.eventId));
    setLast(null);
  };

  return { changeStatus, undoableTooth, undo, forget };
}
