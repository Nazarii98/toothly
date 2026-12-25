import { GestureTracker } from "./gestures";
import {
  PRESETS,
  easeInOut,
  mixPose,
  pinch,
  rotate,
  rotationSpeed,
  stepSpin,
  type Pose,
  type PresetName,
  type Spin,
} from "./pose";
import type { DentalScene, SceneColors, ToothLook } from "./scene";

const TWEEN_SECONDS = 0.5;
/** Caps a step after a pause, so nothing jumps. */
const MAX_STEP = 1 / 20;
const SLOW_FRAME_MS = 28;
const SLOW_FRAMES = 20;
const MIN_PIXEL_RATIO = 1.5;

export interface ControllerEvents {
  /** A tooth was touched, or with null empty space or the gum. */
  onSelect: (toothId: string | null) => void;
  onFirstFrame: () => void;
  /** After every frame: how much the model runs over the edges, 0 to 1. */
  onOverflow: (overflow: { top: number; bottom: number }) => void;
  /** The view changed without the app asking for it. */
  onPresetChange: (preset: PresetName) => void;
}

/**
 * Connects touches, camera movement and drawing. Frames are drawn only while
 * something changes, and never while paused.
 */
export class ChartController {
  readonly gestures: GestureTracker;
  reduceMotion = false;
  private pose: Pose;
  private preset: PresetName | null = "both";
  private spin: Spin | null = null;
  private tween: { from: Pose; to: Pose; time: number } | null = null;
  private frame: number | null = null;
  private lastTime = 0;
  private paused = false;
  private asleep = false;
  private drawn = false;
  private maxPixelRatio = 2;
  private slowFrames = 0;
  private pressed: string | null = null;
  private selected: string | null = null;
  /** What the last tap touched. */
  private tapped: string | null = null;
  private size = { width: 1, height: 1 };

  constructor(
    private readonly scene: DentalScene,
    private readonly events: ControllerEvents,
  ) {
    this.pose = PRESETS.both;
    this.gestures = new GestureTracker({
      onPressIn: (x, y) => {
        // A touch stops the movement, as in a scroll view.
        this.spin = null;
        this.tween = null;
        this.setPressed(scene.pick(x, y));
      },
      onPressOut: () => this.setPressed(null),
      onTap: (x, y) => {
        this.tapped = scene.pick(x, y);
        events.onSelect(this.tapped);
      },
      onDoubleTap: (x, y) => {
        const first = this.tapped;
        this.tapped = scene.pick(x, y);
        if (this.tapped && this.tapped !== first) {
          // Two teeth touched quickly one after the other.
          events.onSelect(this.tapped);
        } else if (!first) {
          this.resetView();
        }
        // On one tooth the first tap counts: a second would undo it.
      },
      onRotate: (dx, dy) => this.move(rotate(this.pose, dx, dy)),
      onRotateEnd: (vx, vy) => {
        const speed = rotationSpeed(this.pose.zoom);
        this.spin = this.reduceMotion
          ? { yaw: 0, pitch: 0 }
          : { yaw: vx * speed, pitch: vy * speed };
        this.requestFrame();
      },
      onPinch: (scale, x, y, moveX, moveY) => {
        const { width, height } = this.size;
        this.move(
          pinch(
            this.pose,
            scale,
            (x / width) * 2 - 1,
            1 - (y / height) * 2,
            (moveX / width) * 2,
            (-moveY / height) * 2,
          ),
        );
      },
    });
  }

  resize(width: number, height: number) {
    if (width <= 0 || height <= 0) return;
    this.size = { width, height };
    if (this.asleep) return;
    this.scene.resize(
      width,
      height,
      Math.min(window.devicePixelRatio, this.maxPixelRatio),
    );
    // A preset on screen is fitted again to the new size.
    if (this.preset) this.pose = this.scene.fitPreset(PRESETS[this.preset]);
    // Resizing cleared the canvas; drawing at once avoids a blank frame.
    this.draw(performance.now());
  }

  setMaxPixelRatio(ratio: number) {
    this.maxPixelRatio = ratio;
    if (this.drawn) this.resize(this.size.width, this.size.height);
  }

  setColors(colors: SceneColors) {
    this.scene.setColors(colors);
    this.requestFrame();
  }

  setTeeth(looks: Record<string, ToothLook>) {
    this.scene.setTeeth(looks, this.animated);
    this.requestFrame();
  }

  setMarked(ids: string[]) {
    this.scene.setMarked(ids, this.animated);
    this.requestFrame();
  }

  setSelected(id: string | null) {
    if (id === this.selected) return;
    this.selected = id;
    this.scene.setSelected(id, this.animated);
    // Not a touch on the model, but e.g. a screen reader's button.
    const { focus } = this.tween?.to ?? this.pose;
    if (id && this.scene.isAway(id, focus)) this.resetView();
    this.requestFrame();
  }

  private resetView() {
    this.show("both");
    this.events.onPresetChange("both");
  }

  show(name: PresetName) {
    const to = this.scene.fitPreset(PRESETS[name]);
    this.preset = name;
    this.spin = null;
    if (this.animated && this.drawn) {
      this.tween = { from: this.pose, to, time: 0 };
    } else {
      this.tween = null;
      this.pose = to;
    }
    this.requestFrame();
  }

  /** Changes made while nobody looks apply at once. */
  private get animated() {
    return !this.reduceMotion && !this.asleep;
  }

  private stop() {
    this.gestures.cancel();
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
  }

  /** Waking draws a frame before it returns. */
  setAsleep(asleep: boolean) {
    if (asleep === this.asleep) return;
    this.asleep = asleep;
    if (asleep) {
      this.stop();
      this.spin = null;
      this.scene.releaseBuffers();
    } else {
      this.resize(this.size.width, this.size.height);
    }
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) {
      this.stop();
    } else {
      this.requestFrame();
    }
  }

  requestFrame() {
    if (this.frame !== null || this.paused || this.asleep) return;
    this.lastTime = 0;
    this.frame = requestAnimationFrame(this.draw);
  }

  private move(pose: Pose) {
    this.pose = pose;
    this.preset = null;
    this.requestFrame();
  }

  private setPressed(tooth: string | null) {
    if (tooth === this.pressed) return;
    this.pressed = tooth;
    this.scene.setPressed(tooth);
    this.requestFrame();
  }

  private draw = (time: number) => {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    const previous = this.lastTime || time;
    const dt = this.lastTime
      ? Math.min(MAX_STEP, Math.max(0, time - this.lastTime) / 1000)
      : 1 / 60;
    this.lastTime = time;
    this.watchSpeed(time - previous);
    if (this.tween) {
      const { from, to } = this.tween;
      this.tween.time += dt / TWEEN_SECONDS;
      const progress = Math.min(1, this.tween.time);
      this.pose = mixPose(from, to, easeInOut(progress));
      if (progress === 1) this.tween = null;
    }
    if (this.spin) {
      const next = stepSpin(this.pose, this.spin, dt);
      this.pose = next.pose;
      this.spin = next.spin;
    }
    this.scene.setPose(this.pose);
    const fading = this.scene.step(dt);
    const nudging = this.scene.stepNudge(dt);
    this.scene.render();
    this.events.onOverflow(this.scene.getOverflow());
    if (!this.drawn) {
      this.drawn = true;
      this.events.onFirstFrame();
      this.scene.prepareSelection();
    }
    if ((this.tween || this.spin || fading || nudging) && !this.paused) {
      this.frame = requestAnimationFrame(this.draw);
    } else if (this.slowFrames >= SLOW_FRAMES) {
      this.slowFrames = 0;
      this.setMaxPixelRatio(
        Math.max(MIN_PIXEL_RATIO, this.maxPixelRatio * 0.8),
      );
    }
  };

  /**
   * A phone that cannot keep up gets a slightly lower resolution for good, set
   * once the model rests, so the picture never changes during a movement.
   */
  private watchSpeed(frameMs: number) {
    if (frameMs > SLOW_FRAME_MS && frameMs < 200) this.slowFrames++;
    else if (frameMs > 0) this.slowFrames = Math.max(0, this.slowFrames - 1);
  }
}
