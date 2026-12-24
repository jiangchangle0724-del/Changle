/**
 * What the page downloads of her: each part's places, ways it faces, bones and moves, thinned out where nobody would see,
 * rounded (places to a thirtieth of a millimetre), and squeezed (meshoptimizer, then gzip). src/party/dj/dancer/figure.ts
 * reads it. usage: npx tsx scripts/dj-dancer/pack.mts <in without .json> <out.fig.gz> ['{"face":6000,…}' triangles]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { MeshoptEncoder as E } from "meshoptimizer/encoder";
import { MeshoptSimplifier as S } from "meshoptimizer/simplifier";

type Q = { off: number; n: number; type: "f" | "u" };
type Part = { mat: string; pos: Q; nor: Q; idx: Q; uv?: Q; col?: Q; si: Q; sw: Q; attr?: Record<string, [Q, number]> };
const [src, out, want = "{}"] = process.argv.slice(2);
const js = JSON.parse(readFileSync(`${src}.json`, "utf8")) as { parts: Record<string, Part>; [k: string]: unknown };
const bin = readFileSync(`${src}.bin`);
const F = (q: Q) => new Float32Array(bin.buffer.slice(bin.byteOffset + q.off, bin.byteOffset + q.off + q.n * 4));
const U = (q: Q) => new Uint32Array(bin.buffer.slice(bin.byteOffset + q.off, bin.byteOffset + q.off + q.n * 4));
const target = JSON.parse(want) as Record<string, number>;
await E.ready;
await S.ready;
const blobs: Uint8Array[] = [];
let at = 0;
const put = (b: Uint8Array) => {
  const o = at;
  blobs.push(b, new Uint8Array((4 - (b.length % 4)) % 4));
  at += b.length + ((4 - (b.length % 4)) % 4);
  return [o, b.length] as [number, number];
};
const parts: Record<string, unknown> = {};
const told: string[] = [];
let tris = 0;
for (const [name, p] of Object.entries(js.parts)) {
  const pos = F(p.pos);
  const n = pos.length / 3;
  let idx = U(p.idx);
  const attr = Object.fromEntries(Object.entries(p.attr ?? {}).map(([k, [q, s]]) => [k, { a: F(q), s }]));
  const nor = F(p.nor);
  if (target[name] && idx.length / 3 > target[name]) {
    // thinner where it's even; not where a lid closes, a lip moves or the picture turns
    const also: { a: Float32Array; s: number; w: number }[] = [{ a: nor, s: 3, w: 0.35 }];
    if (p.uv) also.push({ a: F(p.uv), s: 2, w: 0.4 });
    for (const m of ["m_blinkL", "m_blinkR", "m_smile"]) if (attr[m]) also.push({ a: attr[m].a, s: 3, w: 14 });
    const w = also.reduce((k, x) => k + x.s, 0);
    const A = new Float32Array(n * w);
    let o = 0;
    const weights: number[] = [];
    for (const x of also) {
      for (let i = 0; i < n; i++) for (let c = 0; c < x.s; c++) A[i * w + o + c] = x.a[i * x.s + c];
      for (let c = 0; c < x.s; c++) weights.push(x.w);
      o += x.s;
    }
    const thin = (from: Uint32Array, to: number) => (from.length <= to * 3 ? from : (S.simplifyWithAttributes(from, pos, 3, A, w, weights, null, to * 3, 1, ["LockBorder"]) as [Uint32Array<ArrayBuffer>, number])[0]);
    if (name === "body" && target.hands && js.bones) {
      // (her hands have a share of their own: a finger is small, so it was the first to go square)
      const bones = js.bones as string[], si = F(p.si), sw = F(p.sw), hand: number[] = [], rest: number[] = [];
      const isHand = (v: number) => [0, 1, 2, 3].reduce((k, c) => k + (/Hand/.test(bones[si[v * 4 + c]] ?? "") ? sw[v * 4 + c] : 0), 0) > 0.5;
      for (let i = 0; i < idx.length; i += 3) (isHand(idx[i]) && isHand(idx[i + 1]) && isHand(idx[i + 2]) ? hand : rest).push(idx[i], idx[i + 1], idx[i + 2]);
      const a = thin(new Uint32Array(hand), target.hands), b = thin(new Uint32Array(rest), target[name]);
      idx = new Uint32Array(a.length + b.length);
      idx.set(a);
      idx.set(b, a.length);
    } else idx = thin(idx, target[name]) as Uint32Array<ArrayBuffer>;
  }
  const [remap, m] = E.reorderMesh(idx, true, true);
  const t = idx.length / 3;
  tris += t;
  const take = (a: Float32Array, s: number) => {
    const b = new Float32Array(m * s);
    for (let i = 0; i < n; i++) if (remap[i] !== 0xffffffff) for (let c = 0; c < s; c++) b[remap[i] * s + c] = a[i * s + c];
    return b;
  };
  /** numbers rounded to 16 or 8 bits, `s` to a point, padded to four bytes, with what brings them back */
  const round = (a: Float32Array, s: number, bits: 8 | 16, unit?: boolean) => {
    const lo = unit ? Array(s).fill(-1) : Array(s).fill(Infinity);
    const hi = unit ? Array(s).fill(1) : Array(s).fill(-Infinity);
    if (!unit) for (let i = 0; i < a.length; i++) {
      lo[i % s] = Math.min(lo[i % s], a[i]);
      hi[i % s] = Math.max(hi[i % s], a[i]);
    }
    const most = bits === 16 ? 65535 : 255;
    const wide = Math.ceil((s * bits) / 32) * (32 / bits);
    const q = bits === 16 ? new Uint16Array(m * wide) : new Uint8Array(m * wide);
    const k = lo.map((l, c) => (hi[c] - l) / most || 1);
    for (let i = 0; i < m; i++) for (let c = 0; c < s; c++) q[i * wide + c] = Math.max(0, Math.min(most, Math.round((a[i * s + c] - lo[c]) / k[c])));
    const b = new Uint8Array(q.buffer);
    return { b: put(E.encodeVertexBuffer(b, m, (wide * bits) / 8)), s, bits, wide, lo: lo.map((x) => +x.toFixed(6)), k: k.map((x) => +x.toPrecision(7)) };
  };
  const whole = (a: Float32Array, s: number, k: number) => {
    const b = new Uint8Array(m * 4);
    for (let i = 0; i < m; i++) for (let c = 0; c < s; c++) b[i * 4 + c] = Math.round(a[i * s + c] * k);
    if (k > 1) for (let i = 0; i < m; i++) {
      // (a point's shares still make one)
      const sum = b[i * 4] + b[i * 4 + 1] + b[i * 4 + 2] + b[i * 4 + 3];
      b[i * 4] += 255 - sum;
    }
    return { b: put(E.encodeVertexBuffer(b, m, 4)) };
  };
  const d: Record<string, unknown> = { mat: p.mat, n: m, t };
  d.idx = put(E.encodeIndexBuffer(new Uint8Array(idx.buffer, idx.byteOffset, idx.byteLength), idx.length, 4));
  d.pos = round(take(pos, 3), 3, 16);
  d.nor = round(take(nor, 3), 3, 8, true);
  if (p.uv) d.uv = round(take(F(p.uv), 2), 2, 16);
  if (p.col) d.col = round(take(F(p.col), 3), 3, 8);
  d.si = whole(take(F(p.si), 4), 4, 1);
  d.sw = whole(take(F(p.sw), 4), 4, 255);
  const more: Record<string, unknown> = {};
  for (const [k, { a, s }] of Object.entries(attr)) {
    if (/^[mn]_/.test(k) && Math.max(...take(a, s).map(Math.abs)) < 2e-5) continue;
    more[k] = round(take(a, s), s, k.startsWith("m_") ? 16 : 8, k === "htan");
  }
  if (Object.keys(more).length) d.attr = more;
  parts[name] = d;
  told.push(`${name} ${t}`);
}
const head = new TextEncoder().encode(JSON.stringify({ ...js, parts }));
const pad = (4 - (head.length % 4)) % 4;
const all = new Uint8Array(8 + head.length + pad + at);
all.set(new TextEncoder().encode("HER1"));
new DataView(all.buffer).setUint32(4, head.length + pad, true);
all.set(head, 8);
all.fill(32, 8 + head.length, 8 + head.length + pad);
let o = 8 + head.length + pad;
for (const b of blobs) {
  all.set(b, o);
  o += b.length;
}
const z = gzipSync(all, { level: 9 });
writeFileSync(out, z);
console.log(`${out.split("/").pop()}: ${tris} triangles (${told.join(", ")}), ${(z.length / 1024).toFixed(0)} KB`);
