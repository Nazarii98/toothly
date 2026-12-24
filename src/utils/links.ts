import { Alert, Linking } from "react-native";
import i18n from "../i18n";

export const LINKS = {
  about: "https://toothly.arche.technology/",
  privacy: "https://toothly.arche.technology/privacy",
  terms: "https://toothly.arche.technology/terms",
  modelSource: "https://doi.org/10.17632/bpnmf2vhsk.1",
  modelLicence: "https://creativecommons.org/licenses/by/4.0/",
} as const;

export function openLink(url: string): void {
  Linking.openURL(url).catch(() => {
    Alert.alert(i18n.t("common.error"), i18n.t("errors.openLink"));
  });
}
