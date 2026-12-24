import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Localization from "expo-localization";

import uk from "./locales/uk.json";
import en from "./locales/en.json";
import la from "./locales/la.json";

export const LANGUAGES = [
  { code: "uk", label: "Українська", flag: "🇺🇦" },
  { code: "en", label: "English", flag: "🇬🇧" },
  { code: "la", label: "Latina", flag: "🏛️" },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]["code"];

const STORAGE_KEY = "@toothly_language";

async function getSavedLanguage(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

async function saveLanguage(code: string): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, code);
}

const isSupported = (code: string | null | undefined): code is LanguageCode =>
  LANGUAGES.some((l) => l.code === code);

/** The first of the user's preferred languages the app speaks */
function getDeviceLanguage(): LanguageCode {
  try {
    for (const { languageCode } of Localization.getLocales()) {
      if (isSupported(languageCode)) return languageCode;
    }
  } catch (e) {
    console.warn("Device language is unknown:", e);
  }
  return "en";
}

export async function initI18n(): Promise<void> {
  const saved = await getSavedLanguage();

  await i18n.use(initReactI18next).init({
    resources: {
      uk: { translation: uk },
      en: { translation: en },
      la: { translation: la },
    },
    lng: isSupported(saved) ? saved : getDeviceLanguage(),
    fallbackLng: "en",
    interpolation: { escapeValue: false },
  });
}

export async function changeLanguage(code: string): Promise<void> {
  await i18n.changeLanguage(code);
  await saveLanguage(code);
}

export default i18n;
