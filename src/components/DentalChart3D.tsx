import React, {
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import {
  AccessibilityInfo,
  AppState,
  Platform,
  StyleSheet,
  TurboModuleRegistry,
  View,
} from "react-native";
import { NavigationContext } from "@react-navigation/native";
import { Asset } from "expo-asset";
import type {
  WebView as WebViewType,
  WebViewProps,
} from "react-native-webview";
import { useToothLabels } from "../hooks/useToothLabels";
import { useAppTheme } from "../theme";
import { ALL_TOOTH_IDS, type ToothId } from "../types";
import { UNKNOWN_COLOR } from "../utils/colors";
import type { DentalChart } from "./DentalChart";
import { AccessibleTeeth } from "./AccessibleTeeth";
import { PresetButtons } from "./PresetButtons";
import type { PresetName } from "./dental3d/engine/pose";
import type { ToothLook } from "./dental3d/engine/scene";
import type { ChartMessage, ChartState } from "./dental3d/protocol";

const NO_TEETH: ToothId[] = [];
/** With antialiasing, more is not visible but costs a phone's GPU a lot. */
const MAX_PIXEL_RATIO = Platform.OS === "ios" ? 3 : 2;
/** Restarts after the system has ended the page's process, before giving up. */
const MAX_RESTARTS = 2;

type Props = ComponentProps<typeof DentalChart> & {
  /** While false the view stays loaded, but hidden and asleep. */
  active: boolean;
  /** Whether the model is on the screen; until then the caller shows 2D. */
  onShownChange: (shown: boolean) => void;
  /** The view has started without problems. */
  onReady: () => void;
  /** Called when GL or the model cannot start, so the caller can show 2D. */
  onError?: () => void;
  /** Teeth changed on the day being viewed; an arrow points at each. */
  markedTeeth?: ToothId[];
  /**
   * True while fingers are on the model. A native iOS ScrollView around the
   * chart ignores the JS responder, so it has to stop scrolling meanwhile.
   */
  onInteractionChange?: (active: boolean) => void;
};

// Checked before requiring the package, which throws in an app without it.
const hasWebView = () => TurboModuleRegistry.get("RNCWebViewModule") !== null;

/** The page and the model as local files. */
async function loadFiles() {
  const [page, model] = await Asset.loadAsync([
    require("./dental3d/chart3d.html"),
    require("../../assets/models/teeth.glb"),
  ]);
  if (!page.localUri || !model.localUri) {
    throw new Error("The 3D chart files are not available");
  }
  return { page: page.localUri, model: model.localUri };
}

/** The deepest folder with both files, which the page may read from. */
function commonFolder(a: string, b: string) {
  let end = 0;
  while (end < a.length && a[end] === b[end]) end++;
  return a.slice(0, a.lastIndexOf("/", end - 1) + 1);
}

/**
 * The 3D chart. It is drawn by a page in a WebView (see dental3d/engine), whose
 * WebGL runs on the GPU everywhere, including the iOS simulator, and whose
 * gestures and frames never wait for React. Only taps and state cross over.
 */
export const DentalChart3D = memo(function DentalChart3D({
  active,
  onShownChange,
  onReady,
  maxWidth,
  maxHeight,
  teethStatuses,
  statusLabels,
  statusColors,
  selectedTooth,
  onSelectTooth,
  preset,
  onChangePreset,
  onError,
  markedTeeth = NO_TEETH,
  onInteractionChange,
}: Props) {
  const { colors } = useAppTheme();
  const navigation = useContext(NavigationContext);
  const [files, setFiles] = useState<Awaited<
    ReturnType<typeof loadFiles>
  > | null>(null);
  const [ready, setReady] = useState(false);
  /** The page has drawn since it was last activated. */
  const [awake, setAwake] = useState(false);
  const shown = active && ready && awake;
  const [restarts, setRestarts] = useState(0);
  const [available, setAvailable] = useState(hasWebView);
  const [reduceMotion, setReduceMotion] = useState(false);
  const webView = useRef<WebViewType>(null);
  const loaded = useRef(false);

  const width = Math.floor(maxWidth);
  const height = Math.floor(maxHeight);
  const visible = width > 0 && height > 0;

  const looks = useMemo(() => {
    const result: Record<ToothId, ToothLook> = {};
    for (const id of ALL_TOOTH_IDS) {
      const status = teethStatuses[id];
      if (!status) continue;
      result[id] = {
        tint: statusColors[status] ?? UNKNOWN_COLOR,
        kind:
          status === "extracted"
            ? "ghost"
            : status === "crown"
              ? "metal"
              : "enamel",
      };
    }
    return result;
  }, [teethStatuses, statusColors]);

  const labels = useToothLabels(teethStatuses, statusLabels, markedTeeth);

  const sceneColors = useMemo(
    () => ({
      background: colors.bg,
      text: colors.text,
      accent: colors.accent,
    }),
    [colors],
  );

  const send = useCallback((state: ChartState) => {
    if (!loaded.current) return;
    webView.current?.injectJavaScript(
      `window.updateChart && window.updateChart(${JSON.stringify(state)}); true;`,
    );
  }, []);

  /** Everything the page draws. */
  const state: ChartState = {
    teeth: looks,
    colors: sceneColors,
    marked: markedTeeth,
    selected: selectedTooth,
    reduceMotion,
    preset,
  };
  /** Where the page's camera is or is going. */
  const pagePreset = useRef<PresetName | undefined>(undefined);
  const latest = useRef(state);
  latest.current = state;

  // Asleep the page is not told of changes; it gets them all on waking.
  useEffect(() => {
    if (active) {
      pagePreset.current = latest.current.preset;
      send({ ...latest.current, asleep: false });
    } else {
      setAwake(false);
      send({ asleep: true });
    }
  }, [active, send]);
  const sendChange = useCallback(
    (change: ChartState) => {
      if (active) send(change);
    },
    [active, send],
  );
  useEffect(() => sendChange({ teeth: looks }), [sendChange, looks]);
  useEffect(
    () => sendChange({ colors: sceneColors }),
    [sendChange, sceneColors],
  );
  useEffect(
    () => sendChange({ marked: markedTeeth }),
    [sendChange, markedTeeth],
  );
  useEffect(() => sendChange({ reduceMotion }), [sendChange, reduceMotion]);
  useEffect(
    () => sendChange({ selected: selectedTooth }),
    [sendChange, selectedTooth],
  );

  useEffect(() => {
    if (preset === pagePreset.current) return;
    if (active) pagePreset.current = preset;
    sendChange({ preset });
  }, [active, sendChange, preset]);

  useEffect(() => onShownChange(shown), [onShownChange, shown]);
  useEffect(() => () => onShownChange(false), [onShownChange]);

  /** The effects above ran before the page could listen. */
  const handleLoad = () => {
    if (!files) return;
    loaded.current = true;
    // An old system WebView may fail to parse the page's script altogether.
    webView.current?.injectJavaScript(
      `window.updateChart || window.ReactNativeWebView.postMessage(
        '{"type":"error","message":"This WebView is too old"}'); true;`,
    );
    send({
      modelUrl: files.model,
      maxPixelRatio: MAX_PIXEL_RATIO,
      ...state,
      asleep: !active,
    });
  };

  const fail = useCallback((error: unknown) => {
    console.warn("The 3D chart could not start", error);
    setAvailable(false);
  }, []);

  const handleMessage: WebViewProps["onMessage"] = ({ nativeEvent }) => {
    const message = JSON.parse(nativeEvent.data) as ChartMessage;
    switch (message.type) {
      case "ready":
        setReady(true);
        onReady();
        break;
      case "awake":
        setAwake(true);
        break;
      case "error":
        fail(message.message);
        break;
      case "select":
        onSelectTooth(message.tooth);
        break;
      case "interaction":
        onInteractionChange?.(message.active);
        break;
      case "preset":
        pagePreset.current = message.preset;
        onChangePreset(message.preset);
        break;
    }
  };

  /** The system may end the page's process, e.g. in the background. */
  const restart = () => {
    // Probably ended to free memory, so it is not started until needed.
    if (!active) return fail("The page's process ended while hidden");
    loaded.current = false;
    setReady(false);
    setAwake(false);
    onInteractionChange?.(false);
    if (restarts < MAX_RESTARTS) setRestarts(restarts + 1);
    else fail("The page's process keeps ending");
  };

  const handleError = useRef(onError);
  handleError.current = onError;
  useEffect(() => {
    if (!available) handleError.current?.();
  }, [available]);

  useEffect(() => {
    if (!available) return;
    let current = true;
    loadFiles().then(
      (result) => current && setFiles(result),
      (error: unknown) => current && fail(error),
    );
    return () => {
      current = false;
    };
  }, [available, fail]);

  useEffect(() => {
    let current = true;
    AccessibilityInfo.isReduceMotionEnabled().then(
      (reduce) => current && setReduceMotion(reduce),
      () => {},
    );
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion,
    );
    return () => {
      current = false;
      subscription.remove();
    };
  }, []);

  // Nothing is drawn at rest anyway; this ends a movement nobody sees.
  useEffect(() => {
    let active = AppState.currentState !== "background";
    let focused = navigation?.isFocused() ?? true;
    const update = () => send({ paused: !active || !focused });
    const appState = AppState.addEventListener("change", (state) => {
      active = state === "active";
      update();
    });
    const unsubscribe = [
      navigation?.addListener("focus", () => {
        focused = true;
        update();
      }),
      navigation?.addListener("blur", () => {
        focused = false;
        update();
      }),
    ];
    return () => {
      appState.remove();
      unsubscribe.forEach((off) => off?.());
    };
  }, [navigation, send]);

  const selectPreset = useCallback(
    (next: PresetName) => {
      // Also when it is the current one: the model may have been turned.
      pagePreset.current = next;
      send({ preset: next });
      onChangePreset(next);
    },
    [send, onChangePreset],
  );

  if (!available || !visible) return null;

  const { WebView } =
    require("react-native-webview") as typeof import("react-native-webview");

  return (
    <View style={{ width, height }} pointerEvents={shown ? "auto" : "none"}>
      <View
        style={[StyleSheet.absoluteFill, !shown && styles.hidden]}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        {files && (
          <WebView
            key={restarts}
            ref={webView}
            source={{ uri: files.page }}
            originWhitelist={["file://*"]}
            allowingReadAccessToURL={commonFolder(files.page, files.model)}
            allowFileAccess
            allowFileAccessFromFileURLs
            onLoad={handleLoad}
            onMessage={handleMessage}
            onError={({ nativeEvent }) => fail(nativeEvent.description)}
            onContentProcessDidTerminate={restart}
            onRenderProcessGone={restart}
            style={styles.page}
            scrollEnabled={false}
            bounces={false}
            overScrollMode="never"
            // Keeps an Android ScrollView around the chart from taking drags.
            nestedScrollEnabled
            contentInsetAdjustmentBehavior="never"
            automaticallyAdjustContentInsets={false}
            textInteractionEnabled={false}
            allowsLinkPreview={false}
            setSupportMultipleWindows={false}
            setBuiltInZoomControls={false}
            textZoom={100}
          />
        )}
      </View>

      {shown && (
        <>
          {/* The patient's right side is on the left of the chart. */}
          <PresetButtons active={preset} onSelect={selectPreset} />
          <AccessibleTeeth
            labels={labels}
            selectedTooth={selectedTooth}
            onSelectTooth={onSelectTooth}
          />
        </>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  page: {
    backgroundColor: "transparent",
  },
  hidden: {
    opacity: 0,
  },
});
