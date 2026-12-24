export interface TouchPoint {
  x: number;
  y: number;
}

export interface GestureHandlers {
  /** One finger is down and may still become a tap. */
  onPressIn: (x: number, y: number) => void;
  /** That press ended or turned into another gesture. */
  onPressOut: () => void;
  /** A touch that never moved, however long it lasted. */
  onTap: (x: number, y: number) => void;
  /** The second of two quick taps; the first one was an `onTap`. */
  onDoubleTap: (x: number, y: number) => void;
  onRotate: (dx: number, dy: number) => void;
  /** Speed is in points per second. */
  onRotateEnd: (vx: number, vy: number) => void;
  onPinch: (
    scale: number,
    x: number,
    y: number,
    moveX: number,
    moveY: number,
  ) => void;
}

export const TAP_SLOP = 8;
const DOUBLE_TAP_MS = 300;
const DOUBLE_TAP_DISTANCE = 40;
/** Only the last part of a drag decides its release speed. */
const VELOCITY_WINDOW_MS = 80;

type Mode = "idle" | "press" | "rotate" | "pinch";

/**
 * Tells taps, drags and pinches apart. It is plain logic fed with touch
 * lists, so a drag can never also count as a tap.
 */
export class GestureTracker {
  private mode: Mode = "idle";
  private start = { x: 0, y: 0 };
  private last = { x: 0, y: 0 };
  private spread = 0;
  private samples: { x: number; y: number; time: number }[] = [];
  private lastTap = { x: 0, y: 0, time: -Infinity };

  constructor(private readonly handlers: GestureHandlers) {}

  /** Call with all current touches whenever a finger lands or lifts. */
  touchesChanged(touches: TouchPoint[], time: number) {
    if (touches.length >= 2) {
      this.leavePress();
      this.mode = "pinch";
      this.anchorPinch(touches);
      return;
    }
    if (touches.length === 1) {
      const { x, y } = touches[0];
      this.last = { x, y };
      this.samples = [{ x, y, time }];
      if (this.mode === "pinch") {
        // The remaining finger goes on rotating.
        this.mode = "rotate";
      } else if (this.mode === "idle") {
        this.mode = "press";
        this.start = { x, y };
        this.handlers.onPressIn(x, y);
      }
      return;
    }
    this.release(time);
  }

  move(touches: TouchPoint[], time: number) {
    if (this.mode === "pinch" && touches.length >= 2) {
      const { x, y } = this.last;
      const spread = this.spread;
      this.anchorPinch(touches);
      this.handlers.onPinch(
        this.spread / spread,
        this.last.x,
        this.last.y,
        this.last.x - x,
        this.last.y - y,
      );
      return;
    }
    if (touches.length !== 1) return;
    const { x, y } = touches[0];
    if (this.mode === "press") {
      if (Math.hypot(x - this.start.x, y - this.start.y) < TAP_SLOP) return;
      this.leavePress();
      this.mode = "rotate";
      // Starting from here avoids a jump by the slop distance.
      this.last = { x, y };
      this.samples = [{ x, y, time }];
      return;
    }
    if (this.mode !== "rotate") return;
    this.handlers.onRotate(x - this.last.x, y - this.last.y);
    this.last = { x, y };
    this.samples.push({ x, y, time });
    while (time - this.samples[0].time > VELOCITY_WINDOW_MS) {
      this.samples.shift();
    }
  }

  cancel() {
    this.leavePress();
    if (this.mode === "rotate" || this.mode === "pinch") {
      this.handlers.onRotateEnd(0, 0);
    }
    this.mode = "idle";
  }

  private release(time: number) {
    const mode = this.mode;
    const { x, y } = this.start;
    this.leavePress();
    this.mode = "idle";
    if (mode === "rotate" || mode === "pinch") {
      const first = this.samples[0];
      // A finger that stopped before lifting leaves no inertia.
      const elapsed = first ? (time - first.time) / 1000 : 0;
      const moving = mode === "rotate" && elapsed > 0.005 && elapsed < 0.16;
      this.handlers.onRotateEnd(
        moving ? (this.last.x - first.x) / elapsed : 0,
        moving ? (this.last.y - first.y) / elapsed : 0,
      );
    }
    if (mode !== "press") return;
    const isDouble =
      time - this.lastTap.time < DOUBLE_TAP_MS &&
      Math.hypot(x - this.lastTap.x, y - this.lastTap.y) < DOUBLE_TAP_DISTANCE;
    this.lastTap = { x, y, time: isDouble ? -Infinity : time };
    if (isDouble) this.handlers.onDoubleTap(x, y);
    else this.handlers.onTap(x, y);
  }

  private leavePress() {
    if (this.mode === "press") this.handlers.onPressOut();
  }

  private anchorPinch([a, b]: TouchPoint[]) {
    this.last = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    this.spread = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  }
}
