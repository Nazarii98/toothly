/** Everything that defines the view. Angles are radians, pans are in NDC. */
export interface Pose {
  yaw: number;
  pitch: number;
  zoom: number;
  panX: number;
  panY: number;
  /** 0: jaws closed, 1: opened like a book so the crowns face the viewer. */
  open: number;
  /** Rotation centre: -1 lower jaw, 0 both, 1 upper jaw. */
  focus: number;
}

export type PresetName = "both" | "upper" | "lower" | "front";

const DEG = Math.PI / 180;

export const JAW_OPEN_ANGLE = 60 * DEG;
export const YAW_LIMIT = 85 * DEG;
export const PITCH_LIMIT = 75 * DEG;
export const MIN_ZOOM = 0.8;
export const MAX_ZOOM = 4;

const CENTERED = { yaw: 0, panX: 0, panY: 0 };
export const PRESETS: Record<PresetName, Pose> = {
  both: { ...CENTERED, pitch: 0, zoom: 1, open: 1, focus: 0 },
  upper: { ...CENTERED, pitch: -20 * DEG, zoom: 1.3, open: 1, focus: 1 },
  lower: { ...CENTERED, pitch: 20 * DEG, zoom: 1.3, open: 1, focus: -1 },
  front: { ...CENTERED, pitch: 4 * DEG, zoom: 1.25, open: 0, focus: 0 },
};

/** Radians per point of finger travel. */
const ROTATE_SPEED = 0.0075;
/** Share of the movement kept past a limit, so the edge feels soft. */
const OVERSHOOT = 0.25;
const INERTIA_DECAY = 4.2;
const SPRING_BACK = 14;
const MIN_SPEED = 0.02;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const clampZoom = (zoom: number) => clamp(zoom, MIN_ZOOM, MAX_ZOOM);

const softAdd = (value: number, delta: number, limit: number) => {
  const outward =
    (value >= limit && delta > 0) || (value <= -limit && delta < 0);
  return value + delta * (outward ? OVERSHOOT : 1);
};

/** Turns finger travel in points into rotation; slower when zoomed in. */
export const rotationSpeed = (zoom: number) =>
  ROTATE_SPEED / Math.pow(Math.max(zoom, 1), 0.7);

export function rotate(pose: Pose, dx: number, dy: number): Pose {
  const speed = rotationSpeed(pose.zoom);
  return {
    ...pose,
    yaw: softAdd(pose.yaw, dx * speed, YAW_LIMIT),
    pitch: softAdd(pose.pitch, dy * speed, PITCH_LIMIT),
  };
}

/** Pan allowed at a zoom level: the model never leaves the view completely. */
export const panLimit = (zoom: number) => 0.2 + Math.max(0, zoom - 1) * 0.9;

/** Scales around a point (NDC), which stays under the fingers, then pans. */
export function pinch(
  pose: Pose,
  scale: number,
  focalX: number,
  focalY: number,
  moveX: number,
  moveY: number,
): Pose {
  const zoom = clampZoom(pose.zoom * scale);
  const ratio = zoom / pose.zoom;
  const limit = panLimit(zoom);
  return {
    ...pose,
    zoom,
    panX: clamp(focalX - (focalX - pose.panX) * ratio + moveX, -limit, limit),
    panY: clamp(focalY - (focalY - pose.panY) * ratio + moveY, -limit, limit),
  };
}

export interface Spin {
  yaw: number;
  pitch: number;
}

/** Advances inertia and springs back past-limit angles; null spin when done. */
export function stepSpin(
  pose: Pose,
  spin: Spin,
  dt: number,
): { pose: Pose; spin: Spin | null } {
  const step = (angle: number, speed: number, limit: number) => {
    if (Math.abs(angle) > limit) {
      const edge = Math.sign(angle) * limit;
      const next = edge + (angle - edge) * Math.exp(-SPRING_BACK * dt);
      const settled = Math.abs(next - edge) < 0.001;
      return { angle: settled ? edge : next, speed: 0, settled };
    }
    const next = speed * Math.exp(-INERTIA_DECAY * dt);
    const settled = Math.abs(next) < MIN_SPEED;
    return { angle: angle + speed * dt, speed: settled ? 0 : next, settled };
  };
  const yaw = step(pose.yaw, spin.yaw, YAW_LIMIT);
  const pitch = step(pose.pitch, spin.pitch, PITCH_LIMIT);
  return {
    pose: { ...pose, yaw: yaw.angle, pitch: pitch.angle },
    spin:
      yaw.settled && pitch.settled
        ? null
        : { yaw: yaw.speed, pitch: pitch.speed },
  };
}

export const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export function mixPose(from: Pose, to: Pose, t: number): Pose {
  const mixed = { ...from };
  for (const key of Object.keys(from) as (keyof Pose)[]) {
    mixed[key] = from[key] + (to[key] - from[key]) * t;
  }
  return mixed;
}
