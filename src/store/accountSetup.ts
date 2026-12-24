import { createUserDoc } from "./firestoreService";
import { migrateLocalDataToFirestore } from "./migrateLocal";

let current: { uid: string; migration: Promise<unknown> } | null = null;

/**
 * Work that must happen after signing in but must not hold up the first render.
 * Only the choice of the current profile waits for the migration, because a default
 * profile would otherwise be created before the local ones have been moved.
 */
export function prepareAccount(uid: string, email: string): void {
  createUserDoc(uid, email).catch((e) =>
    // Repeated on the next start
    console.warn("User document was not saved:", e),
  );
  startMigration(uid);
}

export function resetAccountSetup(): void {
  current = null;
}

/** Rejects when it is not known yet whether there is anything to migrate */
export async function whenMigrated(uid: string): Promise<void> {
  await (current?.uid === uid ? current.migration : startMigration(uid));
}

function startMigration(uid: string): Promise<unknown> {
  const setup = { uid, migration: migrateLocalDataToFirestore(uid) };
  current = setup;
  setup.migration.catch((e) => {
    console.warn("Migration failed:", e);
    if (current === setup) current = null; // the next call tries again
  });
  return setup.migration;
}
