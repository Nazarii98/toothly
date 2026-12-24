import {
  ensureCurrentProfileId,
  getProfilesSnapshot,
  invalidateProfileCache,
} from "./profileStore";
import {
  createProfileData,
  getProfileData,
  isAccessLost,
  OfflineError,
  subscribeToProfileData,
  updateProfileData,
} from "./firestoreService";
import {
  addCustomChange,
  deleteCustomChange,
  procedureChange,
  toothEventChange,
  type Change,
} from "./dataWrites";
import { type RawDoc } from "./serialization";
import type {
  AppData,
  ToothId,
  ToothEvent,
  ToothStatus,
  GlobalProcedure,
  CustomStatus,
  CustomCategory,
  CustomKind,
} from "../types";

// ── Synchronization ───────────────────────────────────────────────────────────
//
// One Firestore subscription is the only source of data. What the UI sees is the last
// snapshot with the changes that are still being saved applied on top of it, so a
// snapshot that arrives in between cannot undo them and a failed save rolls back
// just by being removed from the list.

interface DataSnapshot {
  profileId: string | null;
  data: AppData | null;
  error: Error | null;
}

interface Session {
  profileId: string;
  /** Stored document; null when it does not exist */
  raw: RawDoc | null;
  base: AppData | null;
  pending: { change: Change; inBase: boolean }[];
  /** The listener ended with an error and will not deliver anything any more */
  ended: boolean;
  unsubscribe: () => void;
}

const EMPTY: DataSnapshot = { profileId: null, data: null, error: null };

let session: Session | null = null;
let snapshot = EMPTY;
let syncToken = 0;
const listeners = new Set<() => void>();

export function subscribeToData(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getDataSnapshot(): DataSnapshot {
  return snapshot;
}

function emit(next: DataSnapshot): void {
  if (
    next.profileId === snapshot.profileId &&
    next.data === snapshot.data &&
    next.error === snapshot.error
  ) {
    return;
  }
  snapshot = next;
  listeners.forEach((l) => l());
}

function same(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

/** Keeps the previous objects where nothing changed, so memoized views can skip work */
function reuseUnchanged(prev: AppData | null, next: AppData): AppData {
  if (!prev || prev === next) return next;
  const teeth: AppData["teeth"] = {};
  for (const [id, rec] of Object.entries(next.teeth)) {
    teeth[id] = same(prev.teeth[id], rec) ? prev.teeth[id] : rec;
  }
  const ids = Object.keys(teeth);
  const sameTeeth =
    ids.length === Object.keys(prev.teeth).length &&
    ids.every((id) => teeth[id] === prev.teeth[id]);
  const keep = <K extends keyof AppData>(key: K): AppData[K] =>
    same(prev[key], next[key]) ? prev[key] : next[key];
  const merged: AppData = {
    teeth: sameTeeth ? prev.teeth : teeth,
    globalProcedures: keep("globalProcedures"),
    customStatuses: keep("customStatuses"),
    customToothCategories: keep("customToothCategories"),
    customGlobalCategories: keep("customGlobalCategories"),
  };
  return (Object.keys(merged) as (keyof AppData)[]).every(
    (k) => merged[k] === prev[k],
  )
    ? prev
    : merged;
}

function publish(s: Session, error: Error | null = null): void {
  if (s !== session || !s.base) return;
  const data = s.pending.reduce((d, p) => p.change.apply(d), s.base);
  const prev = snapshot.profileId === s.profileId ? snapshot.data : null;
  emit({ profileId: s.profileId, data: reuseUnchanged(prev, data), error });
}

function receive(s: Session, data: AppData, raw: RawDoc | null): void {
  if (s !== session) return;
  const disappeared = !raw && !!s.raw;
  s.base = data;
  s.raw = raw;
  // Firestore snapshots include local writes that are not acknowledged yet
  s.pending.forEach((p) => (p.inBase = true));
  publish(s);
  if (disappeared) recheckAccess();
}

function startSession(profileId: string): void {
  session?.unsubscribe();
  const s: Session = {
    profileId,
    raw: null,
    base: null,
    pending: [],
    ended: false,
    unsubscribe: () => {},
  };
  session = s;
  emit({ profileId, data: null, error: null });
  s.unsubscribe = subscribeToProfileData(
    profileId,
    (data, raw) => receive(s, data, raw),
    (error) => {
      if (s !== session) return;
      if (error instanceof OfflineError) {
        // Still listening: data will come once there is a connection
        if (!s.base) emit({ profileId, data: null, error });
        return;
      }
      s.ended = true;
      if (isAccessLost(error)) {
        s.base = null;
        emit({ profileId, data: null, error });
        recheckAccess();
      } else {
        emit({ ...snapshot, error });
      }
    },
  );
}

function recheckAccess(): void {
  invalidateProfileCache();
  void syncCurrentProfile();
}

/** Makes sure the current profile is the one being listened to */
export async function syncCurrentProfile(restart = false): Promise<void> {
  const token = ++syncToken;
  try {
    const id = await ensureCurrentProfileId();
    if (token !== syncToken) return;
    const broken = !!session && (session.ended || !session.base);
    if (session?.profileId !== id || (restart && broken)) startSession(id);
  } catch (e) {
    if (token !== syncToken) return;
    const { currentId } = getProfilesSnapshot();
    if (snapshot.data && snapshot.profileId === currentId) return;
    emit({
      profileId: currentId,
      data: null,
      error: e instanceof Error ? e : new Error(String(e)),
    });
  }
}

/** Retries after an error and refreshes the profile list. The outcome is in the snapshot. */
export async function reloadProfileData(): Promise<void> {
  invalidateProfileCache();
  await syncCurrentProfile(true);
  await waitForData().catch(() => {});
}

function waitForData(): Promise<AppData> {
  return new Promise((resolve, reject) => {
    const check = (): boolean => {
      if (snapshot.data && snapshot.profileId === session?.profileId) {
        resolve(snapshot.data);
      } else if (snapshot.error) {
        reject(snapshot.error);
      } else if (!session) {
        reject(new Error("Profile is not loaded"));
      } else {
        return false;
      }
      return true;
    };
    if (check()) return;
    const unsubscribe = subscribeToData(() => {
      if (check()) unsubscribe();
    });
  });
}

/** Stops listening and forgets the data (sign-out, account deletion) */
export function resetDataStore(): void {
  syncToken++;
  session?.unsubscribe();
  session = null;
  emit(EMPTY);
}

// ── Reading and writing ───────────────────────────────────────────────────────

export async function loadDataForProfile(profileId: string): Promise<AppData> {
  return getProfileData(profileId);
}

async function loadData(): Promise<AppData> {
  const id = await ensureCurrentProfileId();
  if (session?.profileId !== id || session.ended) startSession(id);
  return waitForData();
}

/**
 * Applies the change locally right away (synchronously once data is loaded) and saves
 * it. The promise settles when the server answers, so offline it stays pending. The
 * profile is fixed here: switching profiles afterwards does not redirect the save.
 */
async function mutate(change: Change): Promise<void> {
  if (!session?.base || session.profileId !== getProfilesSnapshot().currentId) {
    await loadData();
  }
  const s = session;
  const before = snapshot.data;
  if (!s || !before || snapshot.profileId !== s.profileId) {
    throw new Error("Profile is not loaded");
  }
  const after = change.apply(before);
  if (after === before) return;

  const entry = { change, inBase: false };
  s.pending.push(entry);
  publish(s, snapshot.error);
  const settle = () => {
    s.pending = s.pending.filter((p) => p !== entry);
  };
  try {
    if (s.raw) {
      await updateProfileData(s.profileId, change.plan(s.raw, before, after));
    } else {
      await createProfileData(s.profileId, after);
    }
  } catch (e) {
    settle();
    publish(s, snapshot.error);
    throw e;
  }
  settle();
  if (!entry.inBase && s.base) s.base = change.apply(s.base);
  publish(s, snapshot.error);
}

const randomId = () => Math.random().toString(36).slice(2);

// ── Events ────────────────────────────────────────────────────────────────────

/** Made by the caller when the event has to be found again, e.g. to undo it. */
export const newToothEventId = () => `ev-${Date.now()}-${randomId()}`;

export async function addToothEvent(
  toothId: ToothId,
  event: Omit<ToothEvent, "id">,
  id = newToothEventId(),
): Promise<void> {
  const entry: ToothEvent = { ...event, id };
  await mutate(toothEventChange(toothId, entry.id, () => entry));
}

export async function updateToothEvent(
  toothId: ToothId,
  eventId: string,
  updates: Partial<Omit<ToothEvent, "id">>,
): Promise<void> {
  await mutate(
    toothEventChange(toothId, eventId, (e) => e && { ...e, ...updates }),
  );
}

export async function deleteToothEvent(
  toothId: ToothId,
  eventId: string,
): Promise<void> {
  await mutate(toothEventChange(toothId, eventId, () => null));
}

// Convenience: quick status change from home screen (no title/notes)
export async function setToothStatus(
  toothId: ToothId,
  status: ToothStatus,
  changedBy: string,
  changedByEmail: string,
  eventId?: string,
): Promise<void> {
  await addToothEvent(
    toothId,
    {
      date: new Date().toISOString(),
      statusAfter: status,
      changedBy,
      changedByEmail,
    },
    eventId,
  );
}

// ── Global procedures ─────────────────────────────────────────────────────────

export async function addGlobalProcedure(
  procedure: Omit<GlobalProcedure, "id">,
): Promise<void> {
  const entry: GlobalProcedure = {
    ...procedure,
    id: `gp-${Date.now()}-${randomId()}`,
  };
  await mutate(procedureChange(entry.id, () => entry));
}

export async function updateGlobalProcedure(
  id: string,
  updates: Partial<Omit<GlobalProcedure, "id">>,
): Promise<void> {
  await mutate(procedureChange(id, (p) => p && { ...p, ...updates }));
}

export async function deleteGlobalProcedure(id: string): Promise<void> {
  await mutate(procedureChange(id, () => null));
}

// ── Custom statuses & categories ──────────────────────────────────────────────

const CUSTOM_ID_PREFIX: Record<CustomKind, string> = {
  status: "custom",
  toothCategory: "tcat",
  globalCategory: "gcat",
};

async function addCustom(
  kind: CustomKind,
  item: Omit<CustomCategory, "id">,
): Promise<CustomCategory> {
  const id = `${CUSTOM_ID_PREFIX[kind]}_${Date.now()}_${randomId().slice(0, 4)}`;
  const entry: CustomCategory = { ...item, id };
  await mutate(addCustomChange(kind, entry));
  return entry;
}

export function addCustomStatus(
  status: Omit<CustomStatus, "id">,
): Promise<CustomStatus> {
  return addCustom("status", status);
}

export async function deleteCustomStatus(id: string): Promise<void> {
  await mutate(deleteCustomChange("status", id));
}

export function addCustomToothCategory(
  category: Omit<CustomCategory, "id">,
): Promise<CustomCategory> {
  return addCustom("toothCategory", category);
}

export async function deleteCustomToothCategory(id: string): Promise<void> {
  await mutate(deleteCustomChange("toothCategory", id));
}

export function addCustomGlobalCategory(
  category: Omit<CustomCategory, "id">,
): Promise<CustomCategory> {
  return addCustom("globalCategory", category);
}

export async function deleteCustomGlobalCategory(id: string): Promise<void> {
  await mutate(deleteCustomChange("globalCategory", id));
}
