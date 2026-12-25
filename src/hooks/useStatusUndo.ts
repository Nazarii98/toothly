import { useCallback, useState } from "react";
import {
  deleteToothEvent,
  newToothEventId,
  setToothStatus,
  updateToothEvent,
} from "../store/teethStore";
import {
  ERUPTED_STATUS,
  getCurrentStatus,
  SHED_STATUS,
  type AppData,
  type ToothId,
  type ToothStatus,
} from "../types";
import { saveInBackground } from "../utils/saveInBackground";

type LastChange = {
  profileId: string;
  toothId: ToothId;
  eventId: string;
  status: ToothStatus;
  /** What the tooth had before. */
  previous: ToothStatus | undefined;
};

/** Falling out and coming out are events of their own, not a corrected state. */
const isOrdinary = (status: ToothStatus) =>
  status !== SHED_STATUS && status !== ERUPTED_STATUS;

/**
 * Changes a tooth's status. Until `forget` is called, further changes correct
 * the record just made, and it can be taken back. The store applies all of this
 * at once and saves it in order, so this works offline too.
 */
export function useStatusUndo(
  profileId: string | null,
  teeth: AppData["teeth"] | undefined,
  user: { uid: string; email: string | null } | null,
) {
  const [last, setLast] = useState<LastChange | null>(null);
  const forget = useCallback(() => setLast(null), []);

  // The event is looked up, because a failed save or another device may have
  // removed it already.
  const undoable =
    last &&
    last.profileId === profileId &&
    teeth?.[last.toothId]?.events.some((e) => e.id === last.eventId)
      ? last
      : null;

  const undo = () => {
    if (!undoable) return;
    saveInBackground(deleteToothEvent(undoable.toothId, undoable.eventId));
    setLast(null);
  };

  /** Returns false when this only took the last record back. */
  const changeStatus = (toothId: ToothId, status: ToothStatus): boolean => {
    if (!profileId) return false;
    const previous = getCurrentStatus(teeth?.[toothId]);
    if (
      undoable?.toothId === toothId &&
      isOrdinary(undoable.status) &&
      isOrdinary(status) &&
      // Otherwise somebody else has recorded a newer state meanwhile.
      previous === undoable.status
    ) {
      if (status === undoable.previous) {
        undo();
        return false;
      }
      saveInBackground(
        updateToothEvent(toothId, undoable.eventId, { statusAfter: status }),
      );
      setLast({ ...undoable, status });
      return true;
    }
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
    setLast({ profileId, toothId, eventId, status, previous });
    return true;
  };

  return { changeStatus, undoable, undo, forget };
}
