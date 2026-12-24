import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";
import type { ChartView } from "../components/ChartTopBar.types";

const HINT_DISMISSED_KEY = "@teeth_manager_chart_hint_dismissed";
const VIEW_KEY = "@teeth_manager_chart_view";
/** A 3D view that has run this long is considered safe to open on next start. */
const VIEW_PROVEN_MS = 3000;

const forgetView = () => {
  AsyncStorage.removeItem(VIEW_KEY).catch(() => {});
};

/** What the chart screen remembers on this device; null until it is read. */
export function useChartPreferences() {
  const { t } = useTranslation();
  const [view, setView] = useState<ChartView | null>(null);
  const [showHint, setShowHint] = useState<boolean | null>(null);

  useEffect(() => {
    const load = async () => {
      const saved = new Map(
        await AsyncStorage.multiGet([HINT_DISMISSED_KEY, VIEW_KEY]),
      );
      const savedView = saved.get(VIEW_KEY) === "3d" ? "3d" : "2d";
      // Forgotten until 3D proves to work again (see below), so that a crash
      // in it cannot repeat on every start.
      if (savedView === "3d") await AsyncStorage.removeItem(VIEW_KEY);
      setShowHint(saved.get(HINT_DISMISSED_KEY) !== "true");
      setView(savedView);
    };
    load().catch(() => {
      setShowHint(false);
      setView("2d");
    });
  }, []);

  useEffect(() => {
    if (view !== "3d") return;
    const remember = () => {
      AsyncStorage.setItem(VIEW_KEY, "3d").catch(() => {});
    };
    const timer = setTimeout(remember, VIEW_PROVEN_MS);
    // Leaving the app early is not a crash either.
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") remember();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [view]);

  // An error can be reported both by the view and by the boundary around it.
  const reportedError = useRef(false);
  const changeView = useCallback((next: ChartView) => {
    reportedError.current = false;
    setView(next);
    if (next === "2d") forgetView();
  }, []);

  const leaveBroken3D = useCallback(() => {
    if (reportedError.current) return;
    reportedError.current = true;
    setView("2d");
    forgetView();
    Alert.alert(t("chart.view3dError"));
  }, [t]);

  const dismissHint = useCallback(() => {
    setShowHint(false);
    AsyncStorage.setItem(HINT_DISMISSED_KEY, "true").catch(() => {});
  }, []);

  return { view, changeView, leaveBroken3D, showHint, dismissHint };
}
