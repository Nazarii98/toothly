import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ChartView } from "../components/ChartTopBar.types";

/** Set while the 3D view starts in the background. Still there on the next
 * start only if the app crashed meanwhile; then it is not tried again. */
const TRIAL_KEY = "@teeth_manager_3d_trial";
/** Lets the 2D chart and the data come first. */
const START_DELAY_MS = 1500;

const endTrial = () => {
  AsyncStorage.removeItem(TRIAL_KEY).catch(() => {});
};

/**
 * Whether the 3D view is mounted. It is started ahead of time and kept, asleep,
 * behind the 2D chart, so that switching to it takes no loading.
 */
export function useWarm3D(view: ChartView | null) {
  const [warm, setWarm] = useState(false);
  const dropped = useRef(false);
  if (view === "3d" && !warm) setWarm(true);

  useEffect(() => {
    if (view === "3d") dropped.current = false;
    if (view !== "2d" || warm || dropped.current) return;
    let current = true;
    const start = async () => {
      if ((await AsyncStorage.getItem(TRIAL_KEY)) !== null) return;
      await AsyncStorage.setItem(TRIAL_KEY, "1");
      if (current) setWarm(true);
      else endTrial();
    };
    const timer = setTimeout(() => start().catch(() => {}), START_DELAY_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [view, warm]);

  /** Unmounts the view until it is asked for. */
  const drop3D = useCallback(() => {
    dropped.current = true;
    setWarm(false);
    endTrial();
  }, []);

  useEffect(() => {
    const subscriptions = [
      AppState.addEventListener("memoryWarning", () => {
        if (view === "2d") drop3D();
      }),
      // Leaving the app early is not a crash.
      AppState.addEventListener("change", (state) => {
        if (state === "background") endTrial();
      }),
    ];
    return () => subscriptions.forEach((s) => s.remove());
  }, [view, drop3D]);

  return { warm, drop3D, proven3D: endTrial };
}
