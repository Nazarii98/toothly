/** One mesh of the model, with its node transform and tightly packed arrays. */
export interface ModelMesh {
  name: string;
  jaw: "upper" | "lower";
  /** Column-major node-to-jaw matrix. */
  matrix: number[];
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  colorSize: number;
  indices: Uint16Array | Uint32Array;
}

interface GltfNode {
  name?: string;
  mesh?: number;
  children?: number[];
  matrix?: number[];
  translation?: number[];
  rotation?: number[];
  scale?: number[];
}

interface GltfAccessor {
  bufferView: number;
  byteOffset?: number;
  componentType: number;
  count: number;
  type: string;
}

interface Gltf {
  scene?: number;
  scenes: { nodes: number[] }[];
  nodes: GltfNode[];
  meshes: {
    primitives: { attributes: Record<string, number>; indices: number }[];
  }[];
  accessors: GltfAccessor[];
  bufferViews: {
    byteOffset?: number;
    byteLength: number;
    byteStride?: number;
  }[];
}

const MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;
const ITEM_SIZE: Record<string, number> = { SCALAR: 1, VEC3: 3, VEC4: 4 };
const COMPONENTS: Record<
  number,
  {
    array:
      | Uint8ArrayConstructor
      | Uint16ArrayConstructor
      | Uint32ArrayConstructor
      | Float32ArrayConstructor;
    max: number;
  }
> = {
  5121: { array: Uint8Array, max: 255 },
  5123: { array: Uint16Array, max: 65535 },
  5125: { array: Uint32Array, max: 1 },
  5126: { array: Float32Array, max: 1 },
};

/**
 * Reads the subset of glTF the teeth model uses. three's GLTFLoader expects
 * browser APIs (URL, Image) that React Native lacks.
 */
export function parseGlb(bytes: Uint8Array): ModelMesh[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== MAGIC) throw new Error("Not a GLB file");

  let gltf: Gltf | undefined;
  let bin: Uint8Array | undefined;
  for (let offset = 12; offset + 8 <= bytes.byteLength;) {
    const length = view.getUint32(offset, true);
    const type = view.getUint32(offset + 4, true);
    const chunk = bytes.subarray(offset + 8, offset + 8 + length);
    if (type === JSON_CHUNK) gltf = JSON.parse(new TextDecoder().decode(chunk));
    if (type === BIN_CHUNK) bin = chunk;
    offset += 8 + length;
  }
  if (!gltf || !bin) throw new Error("GLB has no scene or geometry");
  const { nodes, meshes, accessors, bufferViews, scenes, scene } = gltf;
  const data = bin;

  const read = (index: number) => {
    const accessor = accessors[index];
    const { array: Source, max } = COMPONENTS[accessor.componentType];
    const itemSize = ITEM_SIZE[accessor.type];
    const bufferView = bufferViews[accessor.bufferView];
    const start =
      data.byteOffset +
      (bufferView.byteOffset ?? 0) +
      (accessor.byteOffset ?? 0);
    const tight = itemSize * Source.BYTES_PER_ELEMENT;
    const stride = bufferView.byteStride ?? tight;
    // Copying aligns the data and lets the file itself be released.
    const packed = new Uint8Array(accessor.count * tight);
    if (stride === tight) {
      packed.set(new Uint8Array(data.buffer, start, packed.length));
    } else {
      for (let i = 0; i < accessor.count; i++) {
        packed.set(
          new Uint8Array(data.buffer, start + i * stride, tight),
          i * tight,
        );
      }
    }
    return { array: new Source(packed.buffer), itemSize, max };
  };

  const readFloats = (index: number) => {
    const { array, itemSize, max } = read(index);
    if (array instanceof Float32Array) return { array, itemSize };
    return { array: Float32Array.from(array, (v) => v / max), itemSize };
  };

  const result: ModelMesh[] = [];
  const visit = (
    index: number,
    parent: number[],
    parentJaw: ModelMesh["jaw"] | null,
  ) => {
    const node = nodes[index];
    const matrix = multiply(parent, localMatrix(node));
    const jaw =
      node.name === "upper" || node.name === "lower" ? node.name : parentJaw;
    if (node.mesh !== undefined && node.name && jaw) {
      const { attributes, indices } = meshes[node.mesh].primitives[0];
      const color = readFloats(attributes.COLOR_0);
      const indexArray = read(indices).array;
      result.push({
        name: node.name,
        jaw,
        matrix,
        positions: readFloats(attributes.POSITION).array,
        normals: readFloats(attributes.NORMAL).array,
        colors: color.array,
        colorSize: color.itemSize,
        indices:
          indexArray instanceof Uint32Array
            ? indexArray
            : Uint16Array.from(indexArray),
      });
    }
    node.children?.forEach((child) => visit(child, matrix, jaw));
  };
  scenes[scene ?? 0].nodes.forEach((index) => visit(index, IDENTITY, null));
  return result;
}

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function localMatrix(node: GltfNode): number[] {
  if (node.matrix) return node.matrix;
  const [x, y, z, w] = node.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = node.scale ?? [1, 1, 1];
  const [tx, ty, tz] = node.translation ?? [0, 0, 0];
  // prettier-ignore
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
}

/** Product of two column-major 4x4 matrices. */
export function multiply(a: ArrayLike<number>, b: ArrayLike<number>): number[] {
  const out = new Array<number>(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[r] * b[c * 4] +
        a[4 + r] * b[c * 4 + 1] +
        a[8 + r] * b[c * 4 + 2] +
        a[12 + r] * b[c * 4 + 3];
    }
  }
  return out;
}
