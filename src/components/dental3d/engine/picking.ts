import { multiply } from "./glb";

/** A mesh as the picker sees it; `matrix` is its current model-view matrix. */
export interface PickTarget {
  id: string;
  /** Gums only block the teeth behind them. */
  isTooth: boolean;
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint16Array | Uint32Array;
  matrix: ArrayLike<number>;
}

/** Fingers are imprecise: a tooth this close to the touch still counts. */
const TOLERANCE = 22;
const TRIANGLES_PER_CHUNK = 64;
const SAMPLES_PER_TOOTH = 90;
/** Hidden sample points tried per tooth before it is given up. */
const MAX_MISSES = 4;

interface Chunk {
  from: number;
  to: number;
  x: number;
  y: number;
  z: number;
  radiusSq: number;
}

const chunkCache = new WeakMap<PickTarget["indices"], Chunk[]>();

/** Bounding spheres over runs of triangles, so a ray skips most of a mesh. */
function getChunks({
  indices,
  positions,
}: Pick<PickTarget, "indices" | "positions">): Chunk[] {
  const cached = chunkCache.get(indices);
  if (cached) return cached;
  const chunks: Chunk[] = [];
  const size = TRIANGLES_PER_CHUNK * 3;
  for (let from = 0; from < indices.length; from += size) {
    const to = Math.min(indices.length, from + size);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = from; i < to; i++) {
      for (let axis = 0; axis < 3; axis++) {
        const value = positions[indices[i] * 3 + axis];
        if (value < min[axis]) min[axis] = value;
        if (value > max[axis]) max[axis] = value;
      }
    }
    const [dx, dy, dz] = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    chunks.push({
      from,
      to,
      x: (min[0] + max[0]) / 2,
      y: (min[1] + max[1]) / 2,
      z: (min[2] + max[2]) / 2,
      radiusSq: (dx * dx + dy * dy + dz * dz) / 4,
    });
  }
  chunkCache.set(indices, chunks);
  return chunks;
}

/** Inverse of a rotation + uniform scale + translation matrix, applied. */
function toLocal(
  m: ArrayLike<number>,
  x: number,
  y: number,
  z: number,
  w: 0 | 1,
) {
  const scaleSq = m[0] * m[0] + m[1] * m[1] + m[2] * m[2];
  const px = x - m[12] * w;
  const py = y - m[13] * w;
  const pz = z - m[14] * w;
  return [
    (m[0] * px + m[1] * py + m[2] * pz) / scaleSq,
    (m[4] * px + m[5] * py + m[6] * pz) / scaleSq,
    (m[8] * px + m[9] * py + m[10] * pz) / scaleSq,
  ];
}

/** Distance along the ray (in ray lengths) to the nearest front face. */
function intersect(
  target: PickTarget,
  direction: number[],
  nearest: number,
): number {
  const { positions, indices, matrix } = target;
  const [ox, oy, oz] = toLocal(matrix, 0, 0, 0, 1);
  const [dx, dy, dz] = toLocal(
    matrix,
    direction[0],
    direction[1],
    direction[2],
    0,
  );
  const lengthSq = dx * dx + dy * dy + dz * dz;
  let best = nearest;
  for (const chunk of getChunks(target)) {
    const cx = chunk.x - ox;
    const cy = chunk.y - oy;
    const cz = chunk.z - oz;
    const along = (cx * dx + cy * dy + cz * dz) / lengthSq;
    const distanceSq = cx * cx + cy * cy + cz * cz - along * along * lengthSq;
    if (distanceSq > chunk.radiusSq) continue;
    for (let i = chunk.from; i < chunk.to; i += 3) {
      const a = indices[i] * 3;
      const b = indices[i + 1] * 3;
      const c = indices[i + 2] * 3;
      const ax = positions[a];
      const ay = positions[a + 1];
      const az = positions[a + 2];
      const e1x = positions[b] - ax;
      const e1y = positions[b + 1] - ay;
      const e1z = positions[b + 2] - az;
      const e2x = positions[c] - ax;
      const e2y = positions[c + 1] - ay;
      const e2z = positions[c + 2] - az;
      const px = dy * e2z - dz * e2y;
      const py = dz * e2x - dx * e2z;
      const pz = dx * e2y - dy * e2x;
      const det = e1x * px + e1y * py + e1z * pz;
      if (det <= 1e-12) continue;
      const tx = ox - ax;
      const ty = oy - ay;
      const tz = oz - az;
      const u = tx * px + ty * py + tz * pz;
      if (u < 0 || u > det) continue;
      const qx = ty * e1z - tz * e1y;
      const qy = tz * e1x - tx * e1z;
      const qz = tx * e1y - ty * e1x;
      const v = dx * qx + dy * qy + dz * qz;
      if (v < 0 || u + v > det) continue;
      const distance = (e2x * qx + e2y * qy + e2z * qz) / det;
      if (distance > 0 && distance < best) best = distance;
    }
  }
  return best;
}

function castRay(
  targets: PickTarget[],
  projection: ArrayLike<number>,
  ndcX: number,
  ndcY: number,
): PickTarget | null {
  // View-space ray through the point; the camera sits at the origin.
  const direction = [
    (ndcX + projection[8]) / projection[0],
    (ndcY + projection[9]) / projection[5],
    -1,
  ];
  let best = Infinity;
  let hit: PickTarget | null = null;
  for (const target of targets) {
    const distance = intersect(target, direction, best);
    if (distance < best) {
      best = distance;
      hit = target;
    }
  }
  return hit;
}

/** The tooth at a point of the view, or the nearest visible one around it. */
export function pickTooth(
  targets: PickTarget[],
  projection: ArrayLike<number>,
  width: number,
  height: number,
  x: number,
  y: number,
): string | null {
  const cast = (px: number, py: number) =>
    castRay(targets, projection, (px / width) * 2 - 1, 1 - (py / height) * 2);
  const direct = cast(x, y);
  if (direct?.isTooth) return direct.id;

  const near: { target: PickTarget; distance: number; x: number; y: number }[] =
    [];
  for (const target of targets) {
    if (!target.isTooth) continue;
    const { positions, normals, matrix } = target;
    const mvp = multiply(projection, matrix);
    const count = positions.length / 3;
    const step = Math.max(1, Math.floor(count / SAMPLES_PER_TOOTH));
    const [ex, ey, ez] = toLocal(matrix, 0, 0, 0, 1);
    for (let i = 0; i < count * 3; i += step * 3) {
      const px = positions[i];
      const py = positions[i + 1];
      const pz = positions[i + 2];
      const facing =
        normals[i] * (ex - px) +
        normals[i + 1] * (ey - py) +
        normals[i + 2] * (ez - pz);
      if (facing <= 0) continue;
      const w = mvp[3] * px + mvp[7] * py + mvp[11] * pz + mvp[15];
      const ndcX = (mvp[0] * px + mvp[4] * py + mvp[8] * pz + mvp[12]) / w;
      const ndcY = (mvp[1] * px + mvp[5] * py + mvp[9] * pz + mvp[13]) / w;
      const sx = ((ndcX + 1) / 2) * width;
      const sy = ((1 - ndcY) / 2) * height;
      const distance = Math.hypot(sx - x, sy - y);
      if (distance < TOLERANCE) near.push({ target, distance, x: sx, y: sy });
    }
  }
  near.sort((a, b) => a.distance - b.distance);

  // Hidden parts, such as a root inside the gum, must not attract touches.
  const misses = new Map<PickTarget, number>();
  for (const { target, x: sx, y: sy } of near) {
    const missed = misses.get(target) ?? 0;
    if (missed >= MAX_MISSES) continue;
    if (cast(sx, sy) === target) return target.id;
    misses.set(target, missed + 1);
  }
  return null;
}
