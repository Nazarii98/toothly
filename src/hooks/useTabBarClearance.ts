import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Height of the Material bottom bar, without the system navigation below it. */
const ANDROID_TAB_BAR_HEIGHT = 80;
const GAP = 16;

/** What the system bars cover at the bottom of a tab that has its own
 * `SafeAreaProvider`: only on iOS do its insets include the tab bar. */
export function useTabBarInset(): number {
  const { bottom } = useSafeAreaInsets();
  return Platform.OS === "android" ? bottom + ANDROID_TAB_BAR_HEIGHT : bottom;
}

/** Distance from the bottom of a tab at which content is clear of the native
 * tab bar, which lies over the screen. */
export function useTabBarClearance(): number {
  const insets = useSafeAreaInsets();
  return Platform.OS === "android"
    ? insets.bottom + ANDROID_TAB_BAR_HEIGHT + GAP
    : 100;
}
