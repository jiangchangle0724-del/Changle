// A dense mesh in, a light one out: triangles go where the shape bends (meshoptimizer's simplifier,
// minding the normals, keeping them well shaped so they bend well too).
//   node thin.mjs in.bin out.bin     in: many meshes, each uint32 nv, nt, target (triangles), then
//   positions f32x3, normals f32x3, indices u32x3; out: each uint32 nv, nt, positions, indices
import { readFileSync, writeFileSync } from "node:fs";
import { MeshoptSimplifier as S } from "meshoptimizer";

await S.ready;
const [, , from, into] = process.argv;
const b = readFileSync(from);
const buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
const out = [];
let o = 0;
while (o < buf.byteLength) {
  const [nv, nt, want] = new Uint32Array(buf, o, 3);
  o += 12;
  const pos = new Float32Array(buf.slice(o, (o += nv * 12)));
  const nrm = new Float32Array(buf.slice(o, (o += nv * 12)));
  const idx = new Uint32Array(buf.slice(o, (o += nt * 12)));
  const [n] = S.simplifyWithUpdate(idx, pos, 3, nrm, 3, [0.35, 0.35, 0.35], null, Math.min(want, nt) * 3, 1, ["Regularize"]);
  // (only the points still in use, in the order they come)
  const kept = idx.slice(0, n);
  const to = new Int32Array(nv).fill(-1);
  let nu = 0;
  for (let i = 0; i < n; i++) kept[i] = to[kept[i]] < 0 ? (to[kept[i]] = nu++) : to[kept[i]];
  const p = new Float32Array(nu * 3);
  for (let i = 0; i < nv; i++) if (to[i] >= 0) p.set(pos.subarray(i * 3, i * 3 + 3), to[i] * 3);
  out.push(Buffer.from(new Uint32Array([nu, n / 3]).buffer), Buffer.from(p.buffer), Buffer.from(kept.buffer, kept.byteOffset, kept.byteLength));
}
writeFileSync(into, Buffer.concat(out));
