// Packs a place's raw glTF file smaller (EXT_meshopt_compression, as the people's file is): each mesh's
// triangles put in an order that packs and draws well, its points in the order they're first used, a
// plainer copy of what stands round the floor for its shadow (`shade`: the same points, a fifth of the
// triangles), then every buffer encoded. Needs meshoptimizer beside the game's own packages:
//   npm install --no-save meshoptimizer@0.25
import { readFileSync, writeFileSync } from "node:fs";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [, , from, to] = process.argv;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const data = readFileSync(from);
const length = data.readUInt32LE(12);
const gltf = JSON.parse(data.toString("utf8", 20, 20 + length));
const bin = new Uint8Array(data.buffer.slice(data.byteOffset + 28 + length, data.byteOffset + data.byteLength));
const viewOf = (accessor) => gltf.bufferViews[gltf.accessors[accessor].bufferView];

for (const { primitives } of gltf.meshes) {
  for (const primitive of primitives) {
    // (the halos are points: nothing to put in order)
    if (primitive.indices === undefined) continue;
    const accessor = gltf.accessors[primitive.indices];
    const Kind = accessor.componentType === 5125 ? Uint32Array : Uint16Array;
    const corners = new Kind(bin.buffer, viewOf(primitive.indices).byteOffset, accessor.count);
    const own = Uint32Array.from(corners);
    const [remap, points] = MeshoptEncoder.reorderMesh(own, true, true);
    corners.set(own);
    for (const attribute of Object.values(primitive.attributes)) {
      const view = viewOf(attribute);
      const before = bin.slice(view.byteOffset, view.byteOffset + view.byteLength);
      // (a point no triangle uses is left out)
      for (let point = 0; point < remap.length; point++) if (remap[point] !== 0xffffffff) bin.set(before.subarray(point * view.byteStride, (point + 1) * view.byteStride), view.byteOffset + remap[point] * view.byteStride);
      gltf.accessors[attribute].count = points;
      view.byteLength = points * view.byteStride;
    }
  }
}

/** how much plainer the shadow's copy is, and how far it may stray (scene units) */
const SHADE = { share: 0.18, stray: 0.06 };
const extra = [];
const near = gltf.nodes.find((node) => node.name === "near");
if (near) {
  const primitive = gltf.meshes[near.mesh].primitives[0];
  const place = gltf.accessors[primitive.attributes.POSITION];
  const view = viewOf(primitive.attributes.POSITION);
  const points = new DataView(bin.buffer, view.byteOffset);
  const at3 = new Float32Array(place.count * 3);
  for (let point = 0; point < place.count; point++) for (let axis = 0; axis < 3; axis++) at3[point * 3 + axis] = points.getInt16(point * view.byteStride + axis * 2, true) * near.scale[0];
  // (points in the same spot are one: a shadow has no edges of its own)
  const first = new Map();
  const same = Uint32Array.from({ length: place.count }, (_, point) => {
    const key = `${at3[point * 3]},${at3[point * 3 + 1]},${at3[point * 3 + 2]}`;
    if (!first.has(key)) first.set(key, point);
    return first.get(key);
  });
  const index = gltf.accessors[primitive.indices];
  const corners = new (index.componentType === 5125 ? Uint32Array : Uint16Array)(bin.buffer, viewOf(primitive.indices).byteOffset, index.count);
  const [plain] = MeshoptSimplifier.simplify(Uint32Array.from(corners, (corner) => same[corner]), at3, 3, Math.floor((corners.length * SHADE.share) / 3) * 3, SHADE.stray, ["ErrorAbsolute", "Prune"]);
  const bytes = index.componentType === 5125 ? new Uint8Array(plain.buffer, plain.byteOffset, plain.byteLength) : new Uint8Array(Uint16Array.from(plain).buffer);
  gltf.bufferViews.push({ buffer: 0, byteOffset: 0, byteLength: bytes.length, target: 34963 });
  extra[gltf.bufferViews.length - 1] = bytes;
  gltf.accessors.push({ bufferView: gltf.bufferViews.length - 1, componentType: index.componentType, count: plain.length, type: "SCALAR" });
  gltf.meshes.push({ name: "shade", primitives: [{ attributes: { POSITION: primitive.attributes.POSITION }, indices: gltf.accessors.length - 1 }] });
  gltf.nodes.push({ name: "shade", mesh: gltf.meshes.length - 1, scale: near.scale });
  gltf.nodes[gltf.scenes[0].nodes[0]].children.push(gltf.nodes.length - 1);
  console.log(`  shade        ${(plain.length / 3) | 0} of ${(corners.length / 3) | 0} faces`);
}

const parts = [];
let at = 0;
const put = (bytes) => {
  const start = at;
  parts.push(Buffer.from(bytes));
  at += bytes.length;
  const pad = -at & 3;
  if (pad) parts.push(Buffer.alloc(pad));
  at += pad;
  return start;
};
let plain = 0;
gltf.bufferViews.forEach((view, index) => {
  const accessor = gltf.accessors.find((candidate) => candidate.bufferView === index);
  const bytes = extra[index] ?? bin.subarray(view.byteOffset, view.byteOffset + view.byteLength);
  const mode = view.target === 34962 ? "ATTRIBUTES" : "TRIANGLES";
  const stride = mode === "TRIANGLES" ? (accessor.componentType === 5125 ? 4 : 2) : view.byteStride;
  const packed = MeshoptEncoder.encodeGltfBuffer(bytes, accessor.count, stride, mode);
  const start = put(packed);
  view.extensions = { EXT_meshopt_compression: { buffer: 0, byteOffset: start, byteLength: packed.length, byteStride: stride, count: accessor.count, mode } };
  view.buffer = 1;
  view.byteOffset = plain;
  plain += Math.ceil(view.byteLength / 4) * 4;
});
gltf.buffers = [{ byteLength: at }, { byteLength: plain, extensions: { EXT_meshopt_compression: { fallback: true } } }];
gltf.extensionsUsed.push("EXT_meshopt_compression");
gltf.extensionsRequired.push("EXT_meshopt_compression");
let text = Buffer.from(JSON.stringify(gltf));
text = Buffer.concat([text, Buffer.alloc(-text.length & 3, " ")]);
const head = Buffer.alloc(20);
head.write("glTF", 0);
head.writeUInt32LE(2, 4);
head.writeUInt32LE(28 + text.length + at, 8);
head.writeUInt32LE(text.length, 12);
head.write("JSON", 16);
const middle = Buffer.alloc(8);
middle.writeUInt32LE(at, 0);
middle.write("BIN\0", 4);
writeFileSync(to, Buffer.concat([head, text, middle, ...parts]));
