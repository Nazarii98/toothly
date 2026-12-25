import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createProfile,
  getUserProfiles,
  newProfileId,
} from "./firestoreService";
import { fromSnakeAppData } from "./serialization";
import type { AppData } from "../types";

const OLD_PROFILES_KEY = "@teeth_manager_profiles";
const OLD_DATA_PREFIX = "@teeth_manager_data_";
const MIGRATION_DONE_KEY = "@teeth_manager_migration_done";
const MIGRATION_PLAN_KEY = "@teeth_manager_migration_plan";

interface OldProfile {
  id: string;
  name: string;
}

/**
 * Saved before the first upload. Ids are chosen in advance, so after an interruption
 * the server's profile list tells which uploads have already arrived.
 */
interface MigrationPlan {
  uid: string;
  profiles: { oldId: string; name: string; newId: string }[];
}

function parseJson(raw: string | null): any {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function readLocalData(oldId: string): Promise<AppData | undefined> {
  const raw = parseJson(
    await AsyncStorage.getItem(`${OLD_DATA_PREFIX}${oldId}`),
  );
  // Same converter as for stored documents: it also reads legacy local records
  return raw && typeof raw === "object" ? fromSnakeAppData(raw) : undefined;
}

/**
 * Moves profiles of the pre-account version of the app to Firestore. Local data is
 * never deleted. Returns whether anything was uploaded.
 *
 * Rejects if the server or local storage could not be read. An upload the server
 * refuses does not reject: the plan stays and the rest is tried on the next start.
 */
export async function migrateLocalDataToFirestore(
  uid: string,
): Promise<boolean> {
  if ((await AsyncStorage.getItem(MIGRATION_DONE_KEY)) === "true") return false;

  const finish = () => AsyncStorage.setItem(MIGRATION_DONE_KEY, "true");

  let plan: MigrationPlan | null = parseJson(
    await AsyncStorage.getItem(MIGRATION_PLAN_KEY),
  );
  // Started by another account on this device: it is theirs to finish
  if (plan && plan.uid !== uid) return false;

  let old: OldProfile[] = [];
  if (!plan) {
    const parsed = parseJson(await AsyncStorage.getItem(OLD_PROFILES_KEY));
    old = Array.isArray(parsed) ? parsed.filter((p) => p?.id) : [];
    if (old.length === 0) {
      await finish();
      return false;
    }
  }

  const existing = new Set((await getUserProfiles(uid)).map((p) => p.id));
  if (!plan) {
    if (existing.size > 0) {
      await finish();
      return false;
    }
    plan = {
      uid,
      profiles: old.map((p) => ({
        oldId: p.id,
        name: String(p.name ?? ""),
        newId: newProfileId(),
      })),
    };
    await AsyncStorage.setItem(MIGRATION_PLAN_KEY, JSON.stringify(plan));
  }

  let uploaded = false;
  for (const profile of [...plan.profiles]) {
    try {
      if (!existing.has(profile.newId)) {
        await createProfile(
          profile.name,
          uid,
          await readLocalData(profile.oldId),
          undefined,
          profile.newId,
        );
        uploaded = true;
      }
    } catch (e) {
      console.warn("Profile was not migrated:", e);
      continue;
    }
    // Remember it: if the user deletes this profile, a later retry must not restore it
    plan.profiles = plan.profiles.filter((p) => p !== profile);
    await AsyncStorage.setItem(MIGRATION_PLAN_KEY, JSON.stringify(plan));
  }

  if (plan.profiles.length === 0) {
    await finish();
    await AsyncStorage.removeItem(MIGRATION_PLAN_KEY);
  }
  return uploaded;
}
