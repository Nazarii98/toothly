import {
  NativeTabs,
  Icon,
  Label,
  VectorIcon,
} from "expo-router/unstable-native-tabs";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Platform } from "react-native";
import { useAppTheme, type ColorTokens } from "../../src/theme";
import { useTranslation } from "react-i18next";

/** Android draws an opaque bar in the system's own colours unless told otherwise;
 * iOS keeps its glass. */
function androidBarColors(colors: ColorTokens) {
  if (Platform.OS !== "android") return undefined;
  return {
    backgroundColor: colors.card,
    indicatorColor: colors.accentBg,
    rippleColor: colors.accentBg,
    iconColor: colors.textSecondary,
    labelStyle: { color: colors.textSecondary },
  };
}

export default function TabLayout() {
  const { colors } = useAppTheme();
  const { t } = useTranslation();
  return (
    <NativeTabs
      {...androidBarColors(colors)}
      tintColor={colors.accent}
      blurEffect={colors.isDark ? "systemMaterialDark" : "systemMaterial"}
    >
      <NativeTabs.Trigger name="index">
        <Icon
          sf={{
            default: "rectangle.grid.2x2",
            selected: "rectangle.grid.2x2.fill",
          }}
          androidSrc={<VectorIcon family={Ionicons} name="grid" />}
        />
        <Label>{t("tabs.chart")}</Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="history">
        <Icon
          sf={{ default: "clock", selected: "clock.fill" }}
          androidSrc={<VectorIcon family={Ionicons} name="time" />}
        />
        <Label>{t("tabs.history")}</Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="settings">
        <Icon
          sf={{ default: "gearshape", selected: "gearshape.fill" }}
          androidSrc={<VectorIcon family={Ionicons} name="settings" />}
        />
        <Label>{t("tabs.settings")}</Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
