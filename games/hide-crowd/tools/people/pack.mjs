// Packs the crowd's raw glTF file smaller (EXT_meshopt_compression, as the arenas' files are): each piece's
// triangles put in an order that packs well, its points in the order they're first used (so every piece
// stays where its list says), then every buffer encoded. Needs meshoptimizer beside the game's own packages:
//   npm install --no-save meshoptimizer@0.25
import { readFileSync, writeFileSync } from "node:fs";
import { MeshoptEncoder } from "meshoptimizer";

const [, , from, to] = process.argv;
await MeshoptEncoder.ready;
const data = readFileSync(from);
const length = data.readUInt32LE(12);
const gltf = JSON.parse(data.toString("utf8", 20, 20 + length));
const bin = new Uint8Array(data.buffer.slice(data.byteOffset + 28 + length, data.byteOffset + data.byteLength));
const mesh = gltf.meshes[0];
const primitive = mesh.primitives[0];
const viewOf = (accessor) => gltf.bufferViews[gltf.accessors[accessor].bufferView];

// each piece on its own: its corners, then its points
const corners = new Uint16Array(bin.buffer, viewOf(primitive.indices).byteOffset, gltf.accessors[primitive.indices].count);
const columns = Object.values(primitive.attributes).map((accessor) => {
  const view = viewOf(accessor);
  return { view, stride: view.byteStride ?? view.byteLength / gltf.accessors[accessor].count };
});
for (const [first, points, corner, count] of Object.values(mesh.extras.pieces)) {
  const own = Uint32Array.from(corners.subarray(corner, corner + count), (index) => index - first);
  const [remap] = MeshoptEncoder.reorderMesh(own, true, true);
  own.forEach((index, at) => (corners[corner + at] = index + first));
  for (const { view, stride } of columns) {
    const start = view.byteOffset + first * stride;
    const before = bin.slice(start, start + points * stride);
    for (let point = 0; point < points; point++) bin.set(before.subarray(point * stride, (point + 1) * stride), start + remap[point] * stride);
  }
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
  const bytes = bin.subarray(view.byteOffset, view.byteOffset + view.byteLength);
  const mode = view.target === 34962 ? "ATTRIBUTES" : view.target === 34963 ? "TRIANGLES" : null;
  if (!mode) {
    view.byteOffset = put(bytes);
    return;
  }
  const stride = mode === "TRIANGLES" ? 2 : view.byteStride ?? view.byteLength / accessor.count;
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
