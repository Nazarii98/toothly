import AsyncStorage from "@react-native-async-storage/async-storage";

export type ThemePreference = "system" | "light" | "dark";

const THEME_KEY = "@toothly_theme";

/** What each stored value means now, including themes that no longer exist. */
const STORED_THEMES = new Map<string, ThemePreference>([
  ["system", "system"],
  ["light", "light"],
  ["dark", "dark"],
  ["lavender", "light"],
  ["sunset", "light"],
  ["emerald", "dark"],
  ["ocean", "dark"],
  ["midnight", "dark"],
]);

let cached: ThemePreference | null = null;

export async function getThemePreference(): Promise<ThemePreference> {
  if (cached) return cached;
  let raw: string | null = null;
  try {
    raw = await AsyncStorage.getItem(THEME_KEY);
  } catch {}
  const theme = STORED_THEMES.get(raw ?? "") ?? "system";
  cached = theme;
  if (raw !== null && raw !== theme) {
    // If this write fails, the next start migrates the old value again.
    AsyncStorage.setItem(THEME_KEY, theme).catch(() => {});
  }
  return theme;
}

export async function setThemePreference(
  theme: ThemePreference,
): Promise<void> {
  cached = theme;
  await AsyncStorage.setItem(THEME_KEY, theme);
}
