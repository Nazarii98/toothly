import { auth } from "../firebase";
import { saveInBackground } from "../utils/saveInBackground";
import {
  ensureCurrentProfileId,
  getProfiles,
  getProfilesSnapshot,
  invalidateProfileCache,
} from "./profileStore";
import {
  createProfileData,
  getProfileData,
  getServerDocument,
  isAccessLost,
  OfflineError,
  subscribeToProfileData,
  updateProfileData,
} from "./firestoreService";
import {
  changeOf,
  isAlreadyAdded,
  updateAction,
  type Change,
  type ChangeRecord,
} from "./dataWrites";
import {
  pruneDocuments,
  readChanges,
  readDocument,
  removeCopies,
  writeChanges,
  writeDocument,
} from "./offlineStore";
import { fromSnakeAppData, toSnakeAppData, type RawDoc } from "./serialization";
import type {
  AppData,
  ToothId,
  ToothEvent,
  ToothStatus,
  GlobalProcedure,
} from "../types";

// ── Synchronization ───────────────────────────────────────────────────────────
//
// One Firestore subscription is the only source of data. What the UI sees is the last
// snapshot with the changes that are still being saved applied on top of it, so a
// snapshot that arrives in between cannot undo them and a failed save rolls back
// just by being removed from the list.
//
// Both are also kept on the phone. Firestore itself keeps unsent writes in memory only,
// so after a restart the changes left in the list are sent again, once the server's
// version of the document is known.

interface DataSnapshot {
  profileId: string | null;
  data: AppData | null;
  error: Error | null;
}

interface Session {
  uid: string;
  profileId: string;
  /** Stored document; null when it does not exist */
  raw: RawDoc | null;
  base: AppData | null;
  /** The copy on the phone has been read */
  restored: boolean;
  /** The document has come from Firestore, not only from the phone */
  confirmed: boolean;
  /** Firestore has no document to show and no connection to get it */
  offline: OfflineError | null;
  /** The listener ended with an error and will not deliver anything any more */
  ended: boolean;
  unsubscribe: () => void;
}

/** A change that the server has not confirmed yet */
interface Pending {
  id: string;
  uid: string;
  profileId: string;
  record: ChangeRecord;
  change: Change;
  /** Handed over to Firestore, which sends it when it can */
  sent: boolean;
  inBase: boolean;
  done: Promise<void>;
  resolve: () => void;
  reject: (e: unknown) => void;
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

const randomId = () => Math.random().toString(36).slice(2);

/** Of all profiles and accounts used since the start, in the order they were made */
let pending: Pending[] = [];
/** Accounts whose changes have been read from the phone */
const restoredChanges = new Map<string, Promise<void>>();

function addPending(
  uid: string,
  profileId: string,
  record: ChangeRecord,
  id = `${Date.now()}-${randomId()}`,
): Pending {
  let resolve = () => {};
  let reject: (e: unknown) => void = () => {};
  const done = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  const entry: Pending = {
    id,
    uid,
    profileId,
    record,
    change: changeOf(record),
    sent: false,
    inBase: false,
    done,
    resolve,
    reject,
  };
  pending.push(entry);
  return entry;
}

function savePending(uid: string): Promise<void> {
  return writeChanges(
    uid,
    pending
      .filter((p) => p.uid === uid)
      .map(({ id, profileId, record }) => ({ id, profileId, record })),
  );
}

function restorePending(uid: string): Promise<void> {
  let reading = restoredChanges.get(uid);
  if (!reading) {
    reading = readChanges(uid).then((saved) => {
      for (const { id, profileId, record } of saved) {
        // Nobody waits for it any more, so a failure has to be shown
        saveInBackground(addPending(uid, profileId, record, id).done);
      }
    });
    restoredChanges.set(uid, reading);
  }
  return reading;
}

const pendingOf = (uid: string, profileId: string) =>
  pending.filter((p) => p.uid === uid && p.profileId === profileId);

/** Whether the signed-in user has changes the server has not confirmed */
export function hasUnsavedChanges(): boolean {
  const uid = auth.currentUser?.uid;
  return pending.some((p) => p.uid === uid);
}

function finish(entry: Pending, failure?: { error: unknown }): void {
  if (!pending.includes(entry)) return;
  pending = pending.filter((p) => p !== entry);
  void savePending(entry.uid);
  const s = session;
  if (s?.uid === entry.uid && s.profileId === entry.profileId) {
    if (!failure && !entry.inBase && s.base) {
      s.base = entry.change.apply(s.base);
    }
    publish(s, snapshot.error);
  }
  if (failure) entry.reject(failure.error);
  else entry.resolve();
}

/** Sends what has not been sent yet. Returns the data with all changes applied. */
function sendPending(
  uid: string,
  profileId: string,
  raw: RawDoc | null,
  base: AppData,
): AppData {
  let data = base;
  for (const entry of pendingOf(uid, profileId)) {
    if (!entry.sent && isAlreadyAdded(entry.record, data)) {
      // It had arrived before the app was closed, and may have been edited since
      entry.inBase = true;
      finish(entry);
      continue;
    }
    const before = data;
    data = entry.change.apply(before);
    if (entry.sent) continue;
    if (data === before) {
      finish(entry);
      continue;
    }
    entry.sent = true;
    const saving = raw
      ? updateProfileData(profileId, entry.change.plan(raw, before, data))
      : createProfileData(profileId, data);
    saving.then(
      () => finish(entry),
      (error) => finish(entry, { error }),
    );
  }
  return data;
}

/**
 * Changes made in other profiles before the app was closed. Also removes the copies of
 * profiles the user has no access to any more.
 */
async function sendOtherProfiles(s: Session): Promise<void> {
  const ids = (await getProfiles()).map((p) => p.id);
  if (s !== session) return;
  void pruneDocuments(s.uid, ids);
  const waiting = new Set(
    pending
      .filter((p) => p.uid === s.uid && !p.sent && p.profileId !== s.profileId)
      .map((p) => p.profileId),
  );
  for (const profileId of waiting) {
    try {
      const raw = await getServerDocument(profileId);
      if (auth.currentUser?.uid !== s.uid) return;
      // Opened meanwhile: its own session sends them
      if (session?.profileId === profileId || !raw) continue;
      const data = sendPending(s.uid, profileId, raw, fromSnakeAppData(raw));
      void writeDocument(s.uid, profileId, toSnakeAppData(data));
    } catch (error) {
      if (!isAccessLost(error)) throw error;
      pendingOf(s.uid, profileId).forEach((p) => finish(p, { error }));
    }
  }
}

function publish(s: Session, error: Error | null = null): void {
  if (s !== session || !s.base || !s.restored) return;
  const data = pendingOf(s.uid, s.profileId).reduce(
    (d, p) => p.change.apply(d),
    s.base,
  );
  const prev = snapshot.profileId === s.profileId ? snapshot.data : null;
  emit({ profileId: s.profileId, data: reuseUnchanged(prev, data), error });
}

function receive(s: Session, data: AppData, raw: RawDoc | null): void {
  if (s !== session) return;
  const disappeared = !raw && !!s.raw;
  s.base = data;
  s.raw = raw;
  // Firestore snapshots include local writes that are not acknowledged yet
  for (const p of pendingOf(s.uid, s.profileId)) if (p.sent) p.inBase = true;
  void writeDocument(s.uid, s.profileId, raw);
  const first = !s.confirmed;
  s.confirmed = true;
  if (first && s.restored) goOnline(s);
  publish(s);
  if (disappeared) recheckAccess();
}

/** Both the copy on the phone and the document are there */
function goOnline(s: Session): void {
  if (s.base) sendPending(s.uid, s.profileId, s.raw, s.base);
  sendOtherProfiles(s).catch((e) =>
    // Tried again on the next start or when another profile is opened
    console.warn("Changes of other profiles were not sent:", e),
  );
}

async function restore(s: Session): Promise<void> {
  const [raw] = await Promise.all([
    readDocument(s.uid, s.profileId),
    restorePending(s.uid),
  ]);
  if (s !== session) return;
  s.restored = true;
  if (s.confirmed) {
    goOnline(s);
  } else if (raw && !s.ended) {
    s.raw = raw;
    s.base = fromSnakeAppData(raw);
  } else if (s.offline && !s.ended) {
    emit({ profileId: s.profileId, data: null, error: s.offline });
  }
  publish(s);
}

function startSession(profileId: string): void {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  session?.unsubscribe();
  const s: Session = {
    uid,
    profileId,
    raw: null,
    base: null,
    restored: false,
    confirmed: false,
    offline: null,
    ended: false,
    unsubscribe: () => {},
  };
  session = s;
  emit({ profileId, data: null, error: null });
  void restore(s);
  s.unsubscribe = subscribeToProfileData(
    profileId,
    (data, raw) => receive(s, data, raw),
    (error) => {
      if (s !== session) return;
      if (error instanceof OfflineError) {
        // Still listening: data will come once there is a connection
        s.offline = error;
        if (s.restored && !s.base) emit({ profileId, data: null, error });
        return;
      }
      s.ended = true;
      if (isAccessLost(error)) {
        s.base = null;
        void writeDocument(uid, profileId, null);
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

/** For signing out: no records may stay readable on the phone */
export function forgetCopies(uid: string): Promise<void> {
  return removeCopies(uid);
}

/** For a deleted account: there is nowhere to send its changes to */
export async function forgetAccount(uid: string): Promise<void> {
  pending = pending.filter((p) => p.uid !== uid);
  await savePending(uid);
  await removeCopies(uid);
}

// ── Reading and writing ───────────────────────────────────────────────────────

export async function loadDataForProfile(profileId: string): Promise<AppData> {
  // Also has the changes that are still being saved, and works offline
  if (snapshot.data && snapshot.profileId === profileId && !snapshot.error) {
    return snapshot.data;
  }
  return getProfileData(profileId);
}

async function loadData(): Promise<AppData> {
  const id = await ensureCurrentProfileId();
  if (session?.profileId !== id || session.ended) startSession(id);
  return waitForData();
}

/**
 * Applies the change locally right away (synchronously once data is loaded), keeps it on
 * the phone and saves it. The promise settles when the server answers, so offline it
 * stays pending. The profile is fixed here: switching profiles afterwards does not
 * redirect the save.
 */
async function mutate(record: ChangeRecord): Promise<void> {
  if (
    !snapshot.data ||
    snapshot.profileId !== getProfilesSnapshot().currentId
  ) {
    await loadData();
  }
  const s = session;
  if (!s?.base || !snapshot.data || snapshot.profileId !== s.profileId) {
    throw new Error("Profile is not loaded");
  }
  if (changeOf(record).apply(snapshot.data) === snapshot.data) return;

  const entry = addPending(s.uid, s.profileId, record);
  void savePending(s.uid);
  publish(s, snapshot.error);
  // Otherwise sent with the others when the server's version is known
  if (s.confirmed) sendPending(s.uid, s.profileId, s.raw, s.base);
  await entry.done;
}

// ── Events ────────────────────────────────────────────────────────────────────

type EventRecord = Extract<ChangeRecord, { kind: "event" }>;

const eventRecord = (
  toothId: ToothId,
  id: string,
  action: EventRecord["action"],
): ChangeRecord => ({
  kind: "event",
  toothId,
  id,
  at: new Date().toISOString(),
  action,
});

/** Made by the caller when the event has to be found again, e.g. to undo it. */
export const newToothEventId = () => `ev-${Date.now()}-${randomId()}`;

export async function addToothEvent(
  toothId: ToothId,
  event: Omit<ToothEvent, "id">,
  id = newToothEventId(),
): Promise<void> {
  const entry: ToothEvent = { ...event, id };
  await mutate(eventRecord(toothId, id, { type: "add", item: entry }));
}

export async function updateToothEvent(
  toothId: ToothId,
  eventId: string,
  updates: Partial<Omit<ToothEvent, "id">>,
): Promise<void> {
  await mutate(eventRecord(toothId, eventId, updateAction(updates)));
}

export async function deleteToothEvent(
  toothId: ToothId,
  eventId: string,
): Promise<void> {
  await mutate(eventRecord(toothId, eventId, { type: "delete" }));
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
  await mutate({
    kind: "procedure",
    id: entry.id,
    action: { type: "add", item: entry },
  });
}

export async function updateGlobalProcedure(
  id: string,
  updates: Partial<Omit<GlobalProcedure, "id">>,
): Promise<void> {
  await mutate({ kind: "procedure", id, action: updateAction(updates) });
}

export async function deleteGlobalProcedure(id: string): Promise<void> {
  await mutate({ kind: "procedure", id, action: { type: "delete" } });
}
