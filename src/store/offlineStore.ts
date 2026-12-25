/**
 * What the app keeps on the phone, so that it opens without a connection and no
 * record is lost when it is closed before the server has answered. Everything is
 * stored per account.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ChangeRecord } from "./dataWrites";
import type { RawDoc } from "./serialization";

/** A change the server has not confirmed yet */
export interface SavedChange {
  id: string;
  profileId: string;
  record: ChangeRecord;
}

const PREFIX = "@toothly_offline";
const profilesKey = (uid: string) => `${PREFIX}_profiles_${uid}`;
const changesKey = (uid: string) => `${PREFIX}_changes_${uid}`;
const documentPrefix = (uid: string) => `${PREFIX}_data_${uid}_`;
const documentKey = (uid: string, profileId: string) =>
  documentPrefix(uid) + profileId;

/** One at a time, so that an older value never replaces a newer one */
let queue: Promise<void> = Promise.resolve();

/** Never rejects: without the copy on the phone the app still works online */
function enqueue(operation: () => Promise<unknown>): Promise<void> {
  queue = queue.then(operation).then(
    () => {},
    (e) => console.warn("The copy on the phone was not updated:", e),
  );
  return queue;
}

const write = (key: string, value: unknown) => {
  const json = JSON.stringify(value);
  return enqueue(() => AsyncStorage.setItem(key, json));
};

async function read(key: string): Promise<unknown> {
  await queue;
  try {
    const json = await AsyncStorage.getItem(key);
    return json ? JSON.parse(json) : null;
  } catch (e) {
    console.warn("The copy on the phone could not be read:", e);
    return null;
  }
}

async function readList<T>(key: string): Promise<T[]> {
  const value = await read(key);
  return Array.isArray(value) ? value : [];
}

export const readProfiles = <T>(uid: string) => readList<T>(profilesKey(uid));
export const writeProfiles = (uid: string, profiles: unknown[]) =>
  write(profilesKey(uid), profiles);

export const readChanges = (uid: string) =>
  readList<SavedChange>(changesKey(uid));
export const writeChanges = (uid: string, changes: SavedChange[]) =>
  changes.length
    ? write(changesKey(uid), changes)
    : enqueue(() => AsyncStorage.removeItem(changesKey(uid)));

export const readDocument = (uid: string, profileId: string) =>
  read(documentKey(uid, profileId)) as Promise<RawDoc | null>;
export const writeDocument = (
  uid: string,
  profileId: string,
  raw: RawDoc | null,
) =>
  raw
    ? write(documentKey(uid, profileId), raw)
    : enqueue(() => AsyncStorage.removeItem(documentKey(uid, profileId)));

/** Removes the data of profiles that are not in `keep` any more */
export function pruneDocuments(uid: string, keep: string[]): Promise<void> {
  return enqueue(async () => {
    const kept = new Set(keep.map((id) => documentKey(uid, id)));
    const keys = await AsyncStorage.getAllKeys();
    for (const key of keys) {
      if (key.startsWith(documentPrefix(uid)) && !kept.has(key)) {
        await AsyncStorage.removeItem(key);
      }
    }
  });
}

/** For signing out. Changes that were not sent stay until the next sign-in. */
export async function removeCopies(uid: string): Promise<void> {
  await enqueue(() => AsyncStorage.removeItem(profilesKey(uid)));
  await pruneDocuments(uid, []);
}
