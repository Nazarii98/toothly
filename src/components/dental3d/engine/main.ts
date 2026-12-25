import type { ChartMessage, ChartState } from "../protocol";
import { ChartController } from "./controller";
import type { TouchPoint } from "./gestures";
import { parseGlb } from "./glb";
import { DentalScene } from "./scene";

/*
 * Entry of the page that draws the 3D chart. It runs in a WebView, where WebGL
 * is backed by the GPU also in the iOS simulator, and off the app's JS thread.
 * `npm run build:chart3d` bundles it into ../chart3d.html.
 */

const send = (message: ChartMessage) =>
  window.ReactNativeWebView?.postMessage(JSON.stringify(message));

const fail = (error: unknown) =>
  send({ type: "error", message: String(error) });

/** Calls back once the browser has put the drawn frame on the screen, or soon
 * anyway: a hidden page may get no animation frames. */
function afterPaint(callback: () => void) {
  let called = false;
  const once = () => {
    if (!called) callback();
    called = true;
  };
  requestAnimationFrame(() => requestAnimationFrame(once));
  setTimeout(once, 100);
}

let controller: ChartController | null = null;
/** Received before the model was ready. */
let pending: ChartState = {};

/** The edges of the page fade into this colour. */
const setPageColor = (color: string) =>
  document.documentElement.style.setProperty("--background", color);

function apply(state: ChartState) {
  if (!controller) {
    const known = pending.modelUrl;
    pending = { ...pending, ...state };
    if (pending.modelUrl && !known) start(pending.modelUrl).catch(fail);
    return;
  }
  if (state.colors) setPageColor(state.colors.background);
  if (state.maxPixelRatio) controller.setMaxPixelRatio(state.maxPixelRatio);
  if (state.reduceMotion !== undefined) {
    controller.reduceMotion = state.reduceMotion;
  }
  if (state.colors) controller.setColors(state.colors);
  if (state.teeth) controller.setTeeth(state.teeth);
  if (state.marked) controller.setMarked(state.marked);
  // First, or a tooth in a jaw that comes with it would seem out of view.
  if (state.preset) controller.show(state.preset);
  if (state.selected !== undefined) controller.setSelected(state.selected);
  if (state.paused !== undefined) controller.setPaused(state.paused);
  // After the changes above, which must not be seen fading in.
  if (state.asleep !== undefined) {
    controller.setAsleep(state.asleep);
    if (!state.asleep) afterPaint(() => send({ type: "awake" }));
  }
}

/** fetch() refuses file URLs, XMLHttpRequest does not. */
function load(url: string): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("GET", url);
    request.responseType = "arraybuffer";
    request.onload = () =>
      request.response?.byteLength
        ? resolve(request.response)
        : reject(new Error("The teeth model is empty"));
    request.onerror = () => reject(new Error("The teeth model did not load"));
    request.send();
  });
}

async function start(modelUrl: string) {
  const model = parseGlb(new Uint8Array(await load(modelUrl)));
  const canvas = document.querySelector("canvas")!;
  const edges = {
    top: document.getElementById("top")!,
    bottom: document.getElementById("bottom")!,
  };
  const scene = new DentalScene(canvas, model);
  const next = new ChartController(scene, {
    onSelect: (tooth) => send({ type: "select", tooth }),
    onFirstFrame: () => send({ type: "ready" }),
    onOverflow: ({ top, bottom }) => {
      edges.top.style.opacity = String(top);
      edges.bottom.style.opacity = String(bottom);
    },
    onPresetChange: (preset) => send({ type: "preset", preset }),
  });
  if (pending.colors) {
    scene.setColors(pending.colors);
    setPageColor(pending.colors.background);
  }
  if (pending.teeth) scene.setTeeth(pending.teeth, false);
  controller = next;
  const { colors, teeth, asleep, ...rest } = pending;
  apply(rest);
  listen(canvas, next);
  // Only now: the first frame has prepared everything for the next ones.
  apply({ asleep });
}

function listen(canvas: HTMLCanvasElement, target: ChartController) {
  const resize = () => target.resize(window.innerWidth, window.innerHeight);
  window.addEventListener("resize", resize);
  resize();

  const read = (event: TouchEvent): TouchPoint[] =>
    Array.from(event.touches, (touch) => ({
      x: touch.clientX,
      y: touch.clientY,
    }));
  const on = (
    type: "touchstart" | "touchmove" | "touchend" | "touchcancel",
    handle: (event: TouchEvent) => void,
  ) =>
    document.addEventListener(
      type,
      (event) => {
        // Keeps the browser's own scrolling, zoom and text selection away.
        event.preventDefault();
        handle(event);
      },
      { passive: false },
    );
  on("touchstart", (event) => {
    if (event.touches.length === event.changedTouches.length) {
      send({ type: "interaction", active: true });
    }
    target.gestures.touchesChanged(read(event), event.timeStamp);
  });
  on("touchmove", (event) =>
    target.gestures.move(read(event), event.timeStamp),
  );
  on("touchend", (event) => {
    target.gestures.touchesChanged(read(event), event.timeStamp);
    if (event.touches.length === 0) {
      send({ type: "interaction", active: false });
    }
  });
  on("touchcancel", () => {
    target.gestures.cancel();
    send({ type: "interaction", active: false });
  });
  canvas.addEventListener("webglcontextlost", () =>
    fail(new Error("The GL context was lost")),
  );
}

window.updateChart = apply;
