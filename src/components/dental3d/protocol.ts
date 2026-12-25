import type { PresetName } from "./engine/pose";
import type { SceneColors, ToothLook } from "./engine/scene";

/** What the app tells the page. Every field is optional; only changes are sent. */
export interface ChartState {
  modelUrl?: string;
  maxPixelRatio?: number;
  colors?: SceneColors;
  teeth?: Record<string, ToothLook>;
  marked?: string[];
  /** Null, unlike a missing field, clears the selection. */
  selected?: string | null;
  reduceMotion?: boolean;
  paused?: boolean;
  /** Behind the 2D chart: nothing is drawn and the picture's memory is freed. */
  asleep?: boolean;
  /** Moves the camera; not a state, so it is applied once. */
  preset?: PresetName;
}

/** What the page tells the app. */
export type ChartMessage =
  | { type: "ready" }
  /** The picture is there again after `asleep`. */
  | { type: "awake" }
  | { type: "error"; message: string }
  /** A tooth was touched, or with null anything else. */
  | { type: "select"; tooth: string | null }
  | { type: "interaction"; active: boolean }
  /** The page itself went to a view, e.g. after a double tap. */
  | { type: "preset"; preset: PresetName };

declare global {
  interface Window {
    /** Set by the page; the app calls it through injected scripts. */
    updateChart?: (state: ChartState) => void;
    /** Set by react-native-webview. */
    ReactNativeWebView?: { postMessage: (message: string) => void };
  }
}
