import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useColorScheme, type ViewStyle } from "react-native";
import {
  getThemePreference,
  setThemePreference,
  type ThemePreference,
} from "./store/themeStore";

export interface ColorTokens {
  bg: string;
  card: string;
  cardSecondary: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  /** Text and icons placed on top of `accent`. */
  onAccent: string;
  accentBg: string;
  border: string;
  shadow: string;
  overlay: string;
  chevron: string;
  destructive: string;
  inputBg: string;
  badgeBg: string;
  statusOptionBg: string;
  isDark: boolean;
}

/** Neutral, so that green stands out only where it means something. Cards are
 * lighter than the background but not pure white, which glares. */
const lightColors: ColorTokens = {
  bg: "#ebe5da",
  card: "#fdfbf7",
  cardSecondary: "#f5f1e9",
  text: "#16352a",
  textSecondary: "#4d5349",
  textTertiary: "#5c6157",
  accent: "#1f6b52",
  onAccent: "#ffffff",
  accentBg: "#e2e8d9",
  border: "#d6cebf",
  shadow: "#16352a",
  overlay: "rgba(14,34,26,0.32)",
  chevron: "#7d7f74",
  destructive: "#ab2a2f",
  inputBg: "#f1ece2",
  badgeBg: "#e2e8d9",
  statusOptionBg: "#eee8dd",
  isDark: false,
};

/** Deep green-black; every layer is a step lighter than the one below. */
const darkColors: ColorTokens = {
  bg: "#0d1613",
  card: "#17231e",
  cardSecondary: "#21302a",
  text: "#e3ece7",
  textSecondary: "#a9bbb1",
  textTertiary: "#93a69b",
  accent: "#74cfae",
  onAccent: "#0b1a14",
  accentBg: "#1e3d32",
  border: "#2f423a",
  shadow: "#000000",
  overlay: "rgba(0,0,0,0.55)",
  chevron: "#6d8278",
  destructive: "#e87370",
  inputBg: "#1f2d27",
  badgeBg: "#1e3d32",
  statusOptionBg: "#23332c",
  isDark: true,
};

const THEME_COLORS: Record<Exclude<ThemePreference, "system">, ColorTokens> = {
  light: lightColors,
  dark: darkColors,
};

/** Corners that bend gradually, like those of the iOS system (Android draws
 * plain arcs). Use it for everything but circles. */
export function rounded(radius: number) {
  return { borderRadius: radius, borderCurve: "continuous" } as const;
}

/** The surface of every card: a thin lit edge and a soft shadow. */
export function cardSurface({ card, isDark }: ColorTokens): ViewStyle {
  return {
    backgroundColor: card,
    boxShadow: isDark
      ? "inset 0 1px 0 rgba(220,255,238,0.07), inset 0 0 0 1px rgba(220,255,238,0.05), 0 6px 18px rgba(0,0,0,0.3)"
      : "inset 0 0 0 1px rgba(45,40,28,0.06), 0 1px 2px rgba(45,40,28,0.07), 0 6px 18px rgba(45,40,28,0.09)",
  };
}

interface ThemeContextValue {
  colors: ColorTokens;
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  colors: lightColors,
  preference: "system",
  setPreference: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    getThemePreference().then((p) => {
      setPreferenceState(p);
      setLoaded(true);
    });
  }, []);

  const setPreference = useCallback((p: ThemePreference) => {
    setPreferenceState(p);
    // The choice still applies to this session if it cannot be stored.
    setThemePreference(p).catch(() => {});
  }, []);

  const resolvedTheme =
    preference === "system"
      ? systemScheme === "dark"
        ? "dark"
        : "light"
      : preference;

  const colors = THEME_COLORS[resolvedTheme];

  const value = useMemo(
    () => ({ colors, preference, setPreference }),
    [colors, preference, setPreference],
  );

  if (!loaded) return null;

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useAppTheme() {
  return useContext(ThemeContext);
}
