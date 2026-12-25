import AsyncStorage from "@react-native-async-storage/async-storage";
import { auth } from "../firebase";
import i18n from "../i18n";
import { childOf, type Birth, type ChildTeeth } from "../utils/dentition";
import { whenMigrated } from "./accountSetup";
import { readProfiles, writeProfiles } from "./offlineStore";
import {
  createProfile as fsCreateProfile,
  getUserProfiles,
  isOffline,
  updateProfileBirth as fsUpdateProfileBirth,
  updateProfileName,
  deleteProfile as fsDeleteProfile,
} from "./firestoreService";

export interface Profile {
  id: string;
  name: string;
  role?: string;
  /** YYYY-MM-DD */
  birthDate?: string;
  /** Set for a child whose milk teeth are tracked. */
  child?: ChildTeeth;
}

/** Profiles without a role predate sharing and belong to the user */
export const isOwnProfile = (p: Profile): boolean =>
  !p.role || p.role === "owner";

interface ProfilesSnapshot {
  /** null until loaded */
  profiles: Profile[] | null;
  currentId: string | null;
}

/** Used before the choice was stored per account; read once as a fallback */
const LEGACY_CURRENT_PROFILE_KEY = "@toothly_current_profile";
const currentProfileKey = (uid: string) =>
  `${LEGACY_CURRENT_PROFILE_KEY}_${uid}`;

let state: ProfilesSnapshot = { profiles: null, currentId: null };
const listeners = new Set<() => void>();

/** The list is shown while being refreshed, but the next getProfiles() refetches it */
let stale = false;
/** The list is the copy kept on the phone; the server has not been asked yet */
let fromPhone = false;
/** Changes whenever a request that is still running must not be stored any more */
let version = 0;
let loading: { version: number; promise: Promise<Profile[]> } | null = null;
let ensuring: { uid: string; promise: Promise<string> } | null = null;
let closingAccount = false;

function setState(next: Partial<ProfilesSnapshot>): void {
  state = { ...state, ...next };
  const uid = auth.currentUser?.uid;
  if (next.profiles && uid) void writeProfiles(uid, next.profiles);
  listeners.forEach((l) => l());
}

export function subscribeToProfiles(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getProfilesSnapshot(): ProfilesSnapshot {
  return state;
}

function getUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Not authenticated");
  return uid;
}

export async function getProfiles(): Promise<Profile[]> {
  if (state.profiles && !stale && !fromPhone) return state.profiles;
  if (loading?.version === version) return loading.promise;

  const request = { version, promise: fetchProfiles(getUid(), version) };
  loading = request;
  const done = () => {
    if (loading === request) loading = null;
  };
  request.promise.then(done, done);
  return request.promise;
}

async function fetchProfiles(uid: string, at: number): Promise<Profile[]> {
  const list = await getUserProfiles(uid);
  const profiles = list.map(({ id, name, role, birthDate, child }) => ({
    id,
    name,
    role,
    birthDate,
    child,
  }));
  if (at !== version) {
    // Something changed meanwhile. Never hand one account's list to another.
    return auth.currentUser?.uid === uid ? getProfiles() : profiles;
  }
  stale = false;
  fromPhone = false;
  setState({ profiles });
  return profiles;
}

async function getCurrentProfileId(): Promise<string | null> {
  if (state.currentId) return state.currentId;
  const uid = auth.currentUser?.uid;
  if (!uid) return null;
  try {
    return (
      (await AsyncStorage.getItem(currentProfileKey(uid))) ??
      (await AsyncStorage.getItem(LEGACY_CURRENT_PROFILE_KEY))
    );
  } catch {
    return null;
  }
}

/** Returns a profile the user has access to, creating the first one if there is none */
export function ensureCurrentProfileId(): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid || closingAccount) {
    return Promise.reject(new Error("Not authenticated"));
  }
  if (ensuring?.uid === uid) return ensuring.promise;

  // Shared, so that simultaneous callers cannot create two default profiles
  const request = { uid, promise: resolveCurrentProfile(uid) };
  ensuring = request;
  const done = () => {
    if (ensuring === request) ensuring = null;
  };
  request.promise.then(done, done);
  return request.promise;
}

/**
 * The list for choosing the current profile. It must not wait for a connection,
 * so the copy on the phone will do; DataSyncProvider refreshes it.
 */
async function getKnownProfiles(uid: string): Promise<Profile[]> {
  if (!state.profiles) {
    const copy = await readProfiles<Profile>(uid);
    if (copy.length && !state.profiles && auth.currentUser?.uid === uid) {
      fromPhone = true;
      setState({ profiles: copy });
    }
  }
  if (fromPhone && !stale && state.profiles) return state.profiles;
  try {
    return await getProfiles();
  } catch (e) {
    if (isOffline(e) && state.profiles) return state.profiles;
    throw e;
  }
}

async function resolveCurrentProfile(uid: string): Promise<string> {
  const migrationError = await whenMigrated(uid).then(
    () => null,
    (e: unknown) => ({ e }),
  );
  const saved = await getCurrentProfileId();
  const profiles = await getKnownProfiles(uid);
  if (auth.currentUser?.uid !== uid || closingAccount) {
    throw new Error("Account changed");
  }
  if (profiles.length === 0) {
    // Local profiles may still be waiting to be moved
    if (migrationError) throw migrationError.e;
    return (await addProfile("")).id;
  }
  // The user may have switched while the list was loading
  const id = state.currentId ?? saved;
  const valid = profiles.find((p) => p.id === id) ?? pickDefault(profiles);
  if (valid.id !== state.currentId) await setCurrentProfileId(valid.id);
  return valid.id;
}

function pickDefault(profiles: Profile[]): Profile {
  return profiles.find((p) => p.role === "owner") ?? profiles[0];
}

export async function setCurrentProfileId(id: string): Promise<void> {
  const uid = getUid();
  if (id !== state.currentId) setState({ currentId: id });
  try {
    await AsyncStorage.setItem(currentProfileKey(uid), id);
  } catch (e) {
    // The choice still applies until the app is restarted
    console.warn("Current profile was not saved:", e);
  }
}

const birthFields = (birth: Birth | null) => ({
  birthDate: birth?.birthDate,
  child: childOf(birth),
});

export async function addProfile(
  name: string,
  birth: Birth | null = null,
): Promise<Profile> {
  const uid = getUid();
  const finalName = name.trim() || i18n.t("profiles.defaultName");
  const id = await fsCreateProfile(
    finalName,
    uid,
    undefined,
    birth ?? undefined,
  );
  const profile: Profile = {
    id,
    name: finalName,
    role: "owner",
    ...birthFields(birth),
  };
  if (auth.currentUser?.uid !== uid) return profile;

  version++; // a list requested before this may not contain the new profile
  if (state.profiles) {
    setState({
      profiles: [...state.profiles.filter((p) => p.id !== id), profile],
    });
    if (state.profiles.length === 1) await setCurrentProfileId(id);
  }
  return profile;
}

function patchProfile(id: string, changes: Partial<Profile>): void {
  version++; // a list requested before this may have the old values
  if (state.profiles) {
    setState({
      profiles: state.profiles.map((p) =>
        p.id === id ? { ...p, ...changes } : p,
      ),
    });
  }
}

export async function updateProfile(id: string, name: string): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) return;
  await updateProfileName(id, trimmed);
  patchProfile(id, { name: trimmed });
}

/** Without `start` the chart has all 32 teeth. */
export async function updateProfileBirth(
  id: string,
  birth: Birth | null,
): Promise<void> {
  await fsUpdateProfileBirth(id, birth);
  patchProfile(id, birthFields(birth));
}

export async function deleteProfile(id: string): Promise<void> {
  await fsDeleteProfile(id);
  version++;
  const profiles = state.profiles?.filter((p) => p.id !== id) ?? null;
  if (state.currentId !== id) {
    setState({ profiles });
    return;
  }
  const next = profiles?.length ? pickDefault(profiles).id : null;
  setState({ profiles, currentId: next });
  if (next) await setCurrentProfileId(next);
  else await AsyncStorage.removeItem(currentProfileKey(getUid()));
}

/** Makes the next getProfiles() refetch; the current list stays visible until then */
export function invalidateProfileCache(): void {
  stale = true;
  version++;
}

/** Forgets everything about the signed-in account */
export function resetProfileStore(): void {
  version++;
  stale = false;
  fromPhone = false;
  ensuring = null;
  closingAccount = false;
  setState({ profiles: null, currentId: null });
}

/**
 * While an account is being deleted its last profile disappears, which must not
 * result in a new default profile.
 */
export function setClosingAccount(closing: boolean): void {
  closingAccount = closing;
}
