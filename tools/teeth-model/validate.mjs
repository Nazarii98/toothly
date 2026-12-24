// Checks assets/models/teeth.glb against the contract the 3D renderer relies on.
// usage: node tools/teeth-model/validate.mjs [file.glb]
// Set THREE_DIR to a folder whose node_modules has `three` to also parse it with GLTFLoader.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const file =
  process.argv[2] ??
  new URL("../../assets/models/teeth.glb", import.meta.url).pathname;
const buf = readFileSync(file);
const errors = [];
const check = (ok, message) => {
  if (!ok) errors.push(message);
};

check(
  buf.toString("ascii", 0, 4) === "glTF" && buf.readUInt32LE(4) === 2,
  "not a glTF 2.0 binary",
);
check(buf.readUInt32LE(8) === buf.length, "header length mismatch");
const jsonLength = buf.readUInt32LE(12);
const gltf = JSON.parse(buf.toString("utf8", 20, 20 + jsonLength));
const bin = buf.subarray(28 + jsonLength);

const quadrant = (q) =>
  Array.from({ length: 8 }, (_, i) => `tooth_${q}${i + 1}`);
const expected = {
  upper: [...quadrant(1), ...quadrant(2), "gum_upper"],
  lower: [...quadrant(3), ...quadrant(4), "gum_lower"],
};

check(buf.length <= 5e6, `file is ${buf.length} bytes`);
check(!gltf.images?.length && !gltf.textures?.length, "contains textures");
check(
  !gltf.extensionsUsed?.length && !gltf.extensionsRequired?.length,
  "uses extensions",
);
check(gltf.meshes.length === 34, `${gltf.meshes.length} meshes`);

const roots = gltf.scenes[gltf.scene ?? 0].nodes.map((i) => gltf.nodes[i]);
check(
  roots
    .map((n) => n.name)
    .sort()
    .join() === "lower,upper",
  "root groups are not upper + lower",
);

const COMPONENTS = { VEC3: 3, VEC4: 4, SCALAR: 1 };
const READERS = {
  5121: [1, "readUInt8"],
  5123: [2, "readUInt16LE"],
  5125: [4, "readUInt32LE"],
  5126: [4, "readFloatLE"],
};
const read = (index) => {
  const a = gltf.accessors[index];
  const view = gltf.bufferViews[a.bufferView];
  const [size, method] = READERS[a.componentType];
  const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
  return Array.from({ length: a.count * COMPONENTS[a.type] }, (_, i) =>
    bin[method](start + i * size),
  );
};

let triangles = 0;
let vertices = 0;
const min = [Infinity, Infinity, Infinity];
const max = [-Infinity, -Infinity, -Infinity];
const origins = {};
for (const root of roots) {
  const children = root.children.map((i) => gltf.nodes[i]);
  check(
    children
      .map((n) => n.name)
      .sort()
      .join() === [...expected[root.name]].sort().join(),
    `${root.name}: unexpected children`,
  );
  for (const node of children) {
    const mesh = gltf.meshes[node.mesh];
    check(mesh.primitives.length === 1, `${node.name}: several primitives`);
    const { attributes, indices } = mesh.primitives[0];
    check(
      attributes.POSITION != null &&
        attributes.NORMAL != null &&
        attributes.COLOR_0 != null,
      `${node.name}: missing attributes`,
    );
    const position = read(attributes.POSITION);
    const normal = read(attributes.NORMAL);
    const color = read(attributes.COLOR_0);
    const index = read(indices);
    const count = position.length / 3;
    check(
      [...position, ...normal].every(Number.isFinite),
      `${node.name}: NaN or infinite values`,
    );
    check(
      normal.length / 3 === count && color.length / 4 === count,
      `${node.name}: attribute counts differ`,
    );
    check(
      index.every((i) => i < count),
      `${node.name}: index out of range`,
    );
    const origin = node.translation ?? [0, 0, 0];
    origins[node.name] = origin;
    const box = [
      [Infinity, Infinity, Infinity],
      [-Infinity, -Infinity, -Infinity],
    ];
    let badNormals = 0;
    for (let i = 0; i < count; i++) {
      if (Math.abs(Math.hypot(...normal.slice(i * 3, i * 3 + 3)) - 1) > 1e-3)
        badNormals++;
      for (let k = 0; k < 3; k++) {
        const value = position[i * 3 + k];
        box[0][k] = Math.min(box[0][k], value);
        box[1][k] = Math.max(box[1][k], value);
        min[k] = Math.min(min[k], value + origin[k]);
        max[k] = Math.max(max[k], value + origin[k]);
      }
    }
    check(
      badNormals === 0,
      `${node.name}: ${badNormals} normals are not unit length`,
    );
    // Closed surface: every directed edge has its opposite. Positive volume: faces point outwards.
    const edges = new Set();
    let volume = 0;
    let flipped = 0;
    const at = (list, i) => list.slice(i * 3, i * 3 + 3);
    for (let i = 0; i < index.length; i += 3) {
      const t = [index[i], index[i + 1], index[i + 2]];
      for (let k = 0; k < 3; k++) edges.add(t[k] * 1e6 + t[(k + 1) % 3]);
      const [a, b, c] = t.map((v) => at(position, v));
      const u = b.map((v, k) => v - a[k]);
      const w = c.map((v, k) => v - a[k]);
      const n = [
        u[1] * w[2] - u[2] * w[1],
        u[2] * w[0] - u[0] * w[2],
        u[0] * w[1] - u[1] * w[0],
      ];
      volume += (a[0] * n[0] + a[1] * n[1] + a[2] * n[2]) / 6;
      const vn = at(normal, t[0]);
      if (n[0] * vn[0] + n[1] * vn[1] + n[2] * vn[2] < 0) flipped++;
    }
    let open = 0;
    for (const e of edges)
      if (!edges.has((e % 1e6) * 1e6 + Math.floor(e / 1e6))) open++;
    check(volume > 0, `${node.name}: inside out`);
    check(open === 0, `${node.name}: ${open} open edges`);
    check(
      flipped / (index.length / 3) < 0.01,
      `${node.name}: ${flipped} faces disagree with their normals`,
    );
    triangles += index.length / 3;
    vertices += count;
    if (node.name.startsWith("tooth_")) {
      const [q, n] = node.name.slice(6).split("").map(Number);
      check(
        q === 1 || q === 4 ? origin[0] < 0 : origin[0] > 0,
        `${node.name}: on the wrong side`,
      );
      const size = box[1].map((v, k) => v - box[0][k]);
      check(
        Math.max(size[0], size[2]) > 4 && Math.max(size[0], size[2]) < 14,
        `${node.name}: odd size ${size}`,
      );
      check(
        box.flat().every((v) => Math.abs(v) < 12),
        `${node.name}: origin is not near the crown`,
      );
      if (n > 1)
        check(
          origin[2] < origins[`tooth_${q}${n - 1}`]?.[2] ||
            !origins[`tooth_${q}${n - 1}`],
          `${node.name}: order along the arch`,
        );
    }
  }
}
for (let n = 1; n <= 8; n++) {
  // Compared tooth by tooth: the curve of Spee lifts the last lower molars above y = 0.
  check(
    origins[`tooth_1${n}`]?.[1] > origins[`tooth_4${n}`]?.[1],
    `tooth_1${n} is not above tooth_4${n}`,
  );
  check(
    origins[`tooth_2${n}`]?.[1] > origins[`tooth_3${n}`]?.[1],
    `tooth_2${n} is not above tooth_3${n}`,
  );
}
check(triangles <= 250000, `${triangles} triangles`);
console.log({
  bytes: buf.length,
  meshes: gltf.meshes.length,
  triangles,
  vertices,
  min,
  max,
});

if (process.env.THREE_DIR) {
  const require = createRequire(`${process.env.THREE_DIR}/package.json`);
  const { GLTFLoader } = await import(
    pathToFileURL(require.resolve("three/examples/jsm/loaders/GLTFLoader.js"))
      .href
  );
  const data = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
  const { scene } = await new GLTFLoader().parseAsync(data, "");
  const names = [];
  scene.traverse((o) => o.isMesh && names.push(o.name));
  const missing = [...expected.upper, ...expected.lower].filter(
    (n) => !names.includes(n),
  );
  check(
    names.length === 34 && missing.length === 0,
    `GLTFLoader: ${names.length} meshes, missing ${missing}`,
  );
  check(
    scene.getObjectByName("tooth_11").material.vertexColors === true,
    "GLTFLoader: vertex colours are off",
  );
  console.log("GLTFLoader meshes:", names.length);
}

console.log(
  errors.length ? `FAILED\n- ${errors.join("\n- ")}` : "OK: contract satisfied",
);
process.exit(errors.length ? 1 : 0);
