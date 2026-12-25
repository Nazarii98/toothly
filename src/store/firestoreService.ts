import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  deleteField,
  updateDoc,
  query,
  where,
  addDoc,
  serverTimestamp,
  writeBatch,
  onSnapshot,
  type Unsubscribe,
  getDocFromServer,
  getDocsFromServer,
  arrayUnion,
  arrayRemove,
  FieldPath,
  type Query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from "firebase/firestore";
import { db } from "../firebase";
import type { AppData } from "../types";
import {
  isBirthDate,
  parseChildTeeth,
  type Birth,
  type ChildTeeth,
} from "../utils/dentition";
import {
  fromSnakeAppData,
  getDefaultData,
  toSnakeAppData,
  type RawDoc,
} from "./serialization";
import type { FieldWrite, WritePlan } from "./dataWrites";

export type AccessRole = "owner" | "editor" | "viewer";

export interface ProfileMeta {
  id: string;
  name: string;
  ownerUid: string;
  createdAt: any;
  /** YYYY-MM-DD */
  birthDate?: string;
  child?: ChildTeeth;
}

export interface ProfileAccessEntry {
  id: string;
  profileId: string;
  uid: string;
  role: AccessRole;
  grantedAt: any;
  grantedBy: string;
}

export interface ProfileWithRole extends ProfileMeta {
  role: AccessRole;
}

/** Offline, reads are answered from an in-memory cache that starts out empty */
export class OfflineError extends Error {
  /** Same code as Firestore's own connection errors */
  readonly code = "unavailable";
  constructor() {
    super("No connection to the server");
    this.name = "OfflineError";
  }
}

export const isOffline = (e: unknown): boolean =>
  (e as { code?: string } | null)?.code === "unavailable";

export function isAccessLost(e: unknown): boolean {
  const code = (e as { code?: string } | null)?.code;
  return code === "permission-denied" || code === "not-found";
}

/** Shorter than settleOrDefer's timeout: such an operation fails, it is not deferred */
const SERVER_READ_TIMEOUT_MS = 8000;

/**
 * Reads a query from the server only. Use it wherever the result decides what gets
 * granted, revoked or deleted: getDocs answers from the cache when offline, possibly
 * with nothing, and "no such access" would then look like a successful change.
 */
async function getServerDocs(q: Query): Promise<QuerySnapshot> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new OfflineError()),
      SERVER_READ_TIMEOUT_MS,
    );
  });
  try {
    return await Promise.race([getDocsFromServer(q), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

// --------------- Users ---------------

const normalizeEmail = (email: string) => email.trim().toLowerCase();

export async function createUserDoc(
  uid: string,
  email: string,
  displayName?: string,
): Promise<void> {
  const ref = doc(db, "users", uid);
  const normalizedEmail = normalizeEmail(email);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      email: normalizedEmail,
      display_name: displayName ?? "",
      created_at: serverTimestamp(),
    });
  } else if (normalizedEmail && snap.data().email !== normalizedEmail) {
    // Stored before emails were normalized, so findUserByEmail could not match it
    await setDoc(ref, { email: normalizedEmail }, { merge: true });
  }
}

export async function getUserDoc(uid: string) {
  const snap = await getDoc(doc(db, "users", uid));
  return snap.exists() ? snap.data() : null;
}

export async function findUserByEmail(
  email: string,
): Promise<{ uid: string; email: string; displayName: string } | null> {
  const q = query(
    collection(db, "users"),
    where("email", "==", normalizeEmail(email)),
  );
  const snap = await getServerDocs(q);
  if (snap.empty) return null;
  const d = snap.docs[0];
  const data = d.data();
  return {
    uid: d.id,
    email: data.email,
    displayName: data.display_name ?? "",
  };
}

// --------------- Profiles ---------------

export function newProfileId(): string {
  return doc(collection(db, "profiles")).id;
}

const toSnakeBirth = ({ birthDate, start }: Birth) => ({
  birth_date: birthDate,
  ...(start && { start_teeth: { date: start.date, teeth: start.teeth } }),
});

/** Creates the profile, its data and the owner's access in one atomic write */
export async function createProfile(
  name: string,
  ownerUid: string,
  data: AppData = getDefaultData(),
  birth?: Birth,
  profileId: string = newProfileId(),
): Promise<string> {
  const batch = writeBatch(db);
  const profileRef = doc(db, "profiles", profileId);

  batch.set(profileRef, {
    name,
    owner_uid: ownerUid,
    created_at: serverTimestamp(),
    ...(birth && toSnakeBirth(birth)),
  });

  const dataRef = doc(db, "profiles", profileId, "data", "main");
  batch.set(dataRef, toSnakeAppData(data));

  const accessRef = doc(collection(db, "profile_access"));
  batch.set(accessRef, {
    profile_id: profileId,
    uid: ownerUid,
    role: "owner" as AccessRole,
    granted_at: serverTimestamp(),
    granted_by: ownerUid,
  });

  await batch.commit();
  return profileId;
}

export async function getUserProfiles(uid: string): Promise<ProfileWithRole[]> {
  const q = query(collection(db, "profile_access"), where("uid", "==", uid));
  const snap = await getDocs(q);
  // Not the same as "has no profiles": callers would create a default one
  if (snap.empty && snap.metadata.fromCache) throw new OfflineError();

  const profiles = await Promise.all(
    snap.docs.map(async (accessDoc): Promise<ProfileWithRole | null> => {
      const access = accessDoc.data();
      const pid = access.profile_id ?? access.profileId;
      try {
        const profileSnap = await getDoc(doc(db, "profiles", pid));
        if (!profileSnap.exists()) return null;
        const profile = profileSnap.data();
        return {
          id: pid,
          name: profile.name,
          ownerUid: profile.owner_uid ?? profile.ownerUid,
          createdAt: profile.created_at ?? profile.createdAt,
          role: access.role,
          birthDate: isBirthDate(profile.birth_date)
            ? profile.birth_date
            : undefined,
          child: parseChildTeeth(profile.birth_date, profile.start_teeth),
        };
      } catch (e) {
        // One inaccessible profile must not hide the others; a network error must,
        // or the user would silently be moved to another profile
        if (isAccessLost(e)) return null;
        throw e;
      }
    }),
  );
  return profiles.filter((p) => p !== null);
}

export async function updateProfileName(
  profileId: string,
  name: string,
): Promise<void> {
  await setDoc(doc(db, "profiles", profileId), { name }, { merge: true });
}

export async function updateProfileBirth(
  profileId: string,
  birth: Birth | null,
): Promise<void> {
  await updateDoc(doc(db, "profiles", profileId), {
    birth_date: deleteField(),
    start_teeth: deleteField(),
    ...(birth && toSnakeBirth(birth)),
  });
}

export async function deleteProfile(profileId: string): Promise<void> {
  const q = query(
    collection(db, "profile_access"),
    where("profile_id", "==", profileId),
  );
  // From the server: a partial cached list would leave access entries behind
  const access = await getServerDocs(q);

  const batch = writeBatch(db);
  batch.delete(doc(db, "profiles", profileId, "data", "main"));
  batch.delete(doc(db, "profiles", profileId));
  access.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}

// --------------- Profile Data ---------------

const dataDoc = (profileId: string) =>
  doc(db, "profiles", profileId, "data", "main");

export async function getProfileData(profileId: string): Promise<AppData> {
  const snap = await getDoc(dataDoc(profileId));
  if (!snap.exists()) return getDefaultData();
  return fromSnakeAppData(snap.data());
}

/** The stored document as the server has it; null when there is none */
export async function getServerDocument(
  profileId: string,
): Promise<RawDoc | null> {
  return (await getDocFromServer(dataDoc(profileId))).data() ?? null;
}

/** Creates the data document of a profile that has none */
export async function createProfileData(
  profileId: string,
  data: AppData,
): Promise<void> {
  await setDoc(dataDoc(profileId), toSnakeAppData(data), { merge: true });
}

function fieldValue({ op, value }: FieldWrite) {
  if (op === "union") return arrayUnion(...value);
  if (op === "remove") return arrayRemove(...value);
  return value;
}

/** Applies field-level updates atomically. Works offline (queued by Firestore). */
export async function updateProfileData(
  profileId: string,
  plan: WritePlan,
): Promise<void> {
  const batch = writeBatch(db);
  for (const [first, ...rest] of plan) {
    batch.update(
      dataDoc(profileId),
      new FieldPath(...first.path),
      fieldValue(first),
      ...rest.flatMap((w) => [new FieldPath(...w.path), fieldValue(w)]),
    );
  }
  await batch.commit();
}

// --------------- Real-time Listeners ---------------

/** `raw` is null when the document does not exist on the server */
export function subscribeToProfileData(
  profileId: string,
  callback: (data: AppData, raw: RawDoc | null) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  let last: string | undefined;
  return onSnapshot(
    dataDoc(profileId),
    // Needed to learn that a document missing from the cache is missing on the server
    { includeMetadataChanges: true },
    (snap) => {
      if (!snap.exists() && snap.metadata.fromCache) {
        onError(new OfflineError());
        last = undefined;
        return;
      }
      const raw = snap.data() ?? null;
      const key = JSON.stringify(raw);
      if (key === last) return; // only metadata changed
      last = key;
      callback(raw ? fromSnakeAppData(raw) : getDefaultData(), raw);
    },
    onError,
  );
}

export function subscribeToProfileAccess(
  uid: string,
  callback: (access: { profileId: string; role: AccessRole }[]) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  const q = query(collection(db, "profile_access"), where("uid", "==", uid));
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => {
      if (snap.metadata.fromCache) return;
      callback(
        snap.docs.map((d) => ({
          profileId: d.data().profile_id ?? d.data().profileId,
          role: d.data().role,
        })),
      );
    },
    onError,
  );
}

// --------------- Access Management ---------------

export async function grantAccess(
  profileId: string,
  targetUid: string,
  role: AccessRole,
  grantedBy: string,
): Promise<void> {
  const q = query(
    collection(db, "profile_access"),
    where("profile_id", "==", profileId),
    where("uid", "==", targetUid),
  );
  const existing = await getServerDocs(q);

  if (!existing.empty) {
    const ref = existing.docs[0].ref;
    await setDoc(
      ref,
      { role, granted_at: serverTimestamp(), granted_by: grantedBy },
      { merge: true },
    );
  } else {
    await addDoc(collection(db, "profile_access"), {
      profile_id: profileId,
      uid: targetUid,
      role,
      granted_at: serverTimestamp(),
      granted_by: grantedBy,
    });
  }
}

export async function revokeAccess(
  profileId: string,
  targetUid: string,
): Promise<void> {
  const q = query(
    collection(db, "profile_access"),
    where("profile_id", "==", profileId),
    where("uid", "==", targetUid),
  );
  const snap = await getServerDocs(q);
  const batch = writeBatch(db);
  snap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}

export async function getProfileMembers(
  profileId: string,
): Promise<ProfileAccessEntry[]> {
  const q = query(
    collection(db, "profile_access"),
    where("profile_id", "==", profileId),
  );
  const snap = await getServerDocs(q);
  return snap.docs.map((d) => {
    const raw = d.data();
    return {
      id: d.id,
      profileId: raw.profile_id ?? raw.profileId,
      uid: raw.uid,
      role: raw.role,
      grantedAt: raw.granted_at ?? raw.grantedAt,
      grantedBy: raw.granted_by ?? raw.grantedBy,
    } as ProfileAccessEntry;
  });
}

// --------------- Delete All User Data ---------------

/**
 * Deletes owned profiles and leaves shared ones. The user document goes last and only
 * if everything else succeeded, so a failed attempt can simply be repeated.
 */
export async function deleteAllUserData(uid: string): Promise<void> {
  const q = query(collection(db, "profile_access"), where("uid", "==", uid));
  const access = await getServerDocs(q);

  const results = await Promise.allSettled(
    access.docs.map((d) => removeOwnAccess(d, uid)),
  );
  const failed = results.find((r) => r.status === "rejected");
  if (failed) throw failed.reason;

  await deleteDoc(doc(db, "users", uid));
}

async function removeOwnAccess(
  access: QueryDocumentSnapshot,
  uid: string,
): Promise<void> {
  const pid = access.data().profile_id ?? access.data().profileId;
  let ownerUid: string | undefined;
  try {
    const profile = (await getDoc(doc(db, "profiles", pid))).data();
    ownerUid = profile?.owner_uid ?? profile?.ownerUid;
  } catch (e) {
    if (!isAccessLost(e)) throw e;
  }
  if (ownerUid === uid) await deleteProfile(pid);
  else await deleteDoc(access.ref);
}
