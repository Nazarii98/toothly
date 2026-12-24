import { Platform, Share } from "react-native";
import { Directory, File, Paths } from "expo-file-system";

const exportDir = () => new Directory(Paths.cache, "profile-exports");

/** Removes temporary export files: they may hold unencrypted health data. */
export function cleanUpExportFiles(): void {
  try {
    const dir = exportDir();
    if (dir.exists) dir.delete();
  } catch {
    /* nothing to clean, or the system already removed it */
  }
}

export function exportFileName(profileName: string, date: Date): string {
  const safe = profileName
    .replace(/[\\/:*?"<>|%#\u0000-\u001f]/g, " ")
    .replace(/\s+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 50);
  const day = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
  return ["Toothly", safe, day].filter(Boolean).join("-") + ".json";
}

/**
 * Hands the export to the user as a .json file: the share sheet on iOS, a
 * folder picker on Android (Share cannot attach files there).
 * Resolves to false when the user cancels.
 */
export async function exportJsonFile(
  fileName: string,
  json: string,
): Promise<boolean> {
  if (Platform.OS === "android") {
    let dir: Awaited<ReturnType<typeof Directory.pickDirectoryAsync>>;
    try {
      dir = await Directory.pickDirectoryAsync();
    } catch (e) {
      if (/cancel/i.test(String(e))) return false;
      throw e;
    }
    dir.createFile(fileName, "application/json").write(json);
    return true;
  }

  cleanUpExportFiles();
  const dir = exportDir();
  dir.create({ intermediates: true, idempotent: true });
  try {
    const file = new File(dir, fileName);
    file.write(json);
    const result = await Share.share({ url: file.uri });
    return result.action === Share.sharedAction;
  } finally {
    cleanUpExportFiles();
  }
}

/** Reads a picked file and removes the cached copy made by the picker. */
export async function readPickedFile(uri: string): Promise<string> {
  const file = new File(uri);
  try {
    return await file.text();
  } finally {
    try {
      file.delete();
    } catch {
      /* the system clears the cache later */
    }
  }
}
