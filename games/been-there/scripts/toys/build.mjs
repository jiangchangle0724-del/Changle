// Builds the six travelers of the 3D board (src/client/media/3d/<key>.toy): every part of each meshed from
// the distance functions here, painted, given its joints, and melted into one mesh, so a traveler is one
// draw (and one more in the shadows).
//   node build.mjs              all six
//   node build.mjs click packy  only these
// `RAW=dir` writes them without their faces, for faces.cjs, which paints those and writes the finished file.
import { mkdirSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { MeshoptEncoder } from "meshoptimizer";
import * as B from "./body.mjs";
import { CAST, paintOf } from "./cast.mjs";
import { gear } from "./gear.mjs";
import { hair } from "./hair.mjs";
import { net, openness, slim, trim } from "./net.mjs";
import * as S from "./sdf.mjs";
import { beards, specs, tops } from "./tops.mjs";
import { wear } from "./wear.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = process.env.RAW ?? join(HERE, "../../src/client/media/3d");
const { uni, step, smax } = S;
const HEAD = [-0.74, 0.84, -0.6, 0.74, 2.0, 0.62];
const HAIR = [-1.14, 0.36, -1.1, 1.14, 2.6, 0.84];
/** The joints the skin goes with, in the order the game counts them (world3d/toy.ts BONES). */
const BONE = { hips: 0, chest: 1, armL: 2, foreL: 3, armR: 4, foreR: 5, legL: 6, footL: 7, legR: 8, footR: 9, head: 10, sway: 11, prop: 12 };
/** Where the right hand is as it's cast (what it holds is made about this). */
const HAND = [-0.505, 0.42, 0.045];

// how much each point of the clothes goes with an arm, the forearm, a leg, the foot (the rest is the body)
const arm = B.sleeve(0);
function body(P, w, { skirt = false } = {}) {
  const [x, y, z] = P;
  const a = Math.min(arm(x, y, z), B.hands(x, y, z));
  let k = step(-0.05, 0.07, B.torso(x, y, z) - a);
  if (skirt && y < 0.66) k *= step(0.07, 0.015, a);
  const ex = Math.abs(x) - 0.345, ey = y - 0.635, ez = z - 0.005;
  const f = step(-0.45, 0.45, (ex * 0.107 - ey * 0.145 + ez * 0.025) / 0.0331);
  const l = step(0.44, 0.27, y) * (skirt ? 0.55 : 1) * (1 - k);
  const foot = step(0.18, 0.1, y);
  const rest = Math.max(0, 1 - k - l), up = step(0.42, 0.68, y), left = step(-0.035, 0.035, x);
  w[BONE.hips] = rest * (1 - up);
  w[BONE.chest] = rest * up;
  w[x > 0 ? BONE.armL : BONE.armR] = k * (1 - f);
  w[x > 0 ? BONE.foreL : BONE.foreR] = k * f;
  w[BONE.legL] = l * left * (1 - foot);
  w[BONE.footL] = l * left * foot;
  w[BONE.legR] = l * (1 - left) * (1 - foot);
  w[BONE.footR] = l * (1 - left) * foot;
}
// the head's own things: they swing the further off the skull they are
function onHead(P, w, swing) {
  const s = swing * step(0.1, 0.6, B.skull(...P));
  w[BONE.head] = 1 - s;
  w[BONE.sway] = s;
}

function make(who) {
  const list = [];
  const hat = who.hat ? tops[who.hat]() : null;
  const hairF = who.hair ? hair[who.hair](!!hat?.clip && ["pony", "twin", "bun", "buns"].includes(who.hair)) : null;
  let hairTop = 1.94;
  if (hairF) {
    let y = 3;
    for (let i = 0; i < 80; i++) y -= hairF(0, y, 0) * 0.7;
    hairTop = Math.max(1.94, y);
  }
  const sit = hat?.sit ? Math.max(0, hairTop - 1.985) * hat.sit : 0;
  // a hat pushed back off the face: the board is looked at from above
  const back = (f) => (who.back ? S.turn(f, [0, 1.42, 0], "x", -who.back) : f);
  const lifted = (f) => back(sit ? (x, y, z) => f(x, y - sit, z) : f);
  // under a hat, no hair above its plane
  const c = hat?.clip;
  const above = c && ((a) => back((x, y, z) => (y - c.y) * Math.cos(a) - z * Math.sin(a)))((c.deg * Math.PI) / 180);
  const under = above && hairF ? (x, y, z) => smax(hairF(x, y, z), above(x, y, z), 0.02) : hairF;
  const add = (kind, slot, f, b, h, err, o = {}) => list.push({ kind, slot, f, b, h, err, ...o });
  add("body", "skin", B.head, HEAD, 0.024, 0.0045, { on: "head", face: true, wN: 0.2 });
  add("body", "skin", B.hands, [-0.62, 0.3, -0.08, 0.62, 0.54, 0.18], 0.0155, 0.004);
  if (under) add("hair", "hair", under, HAIR, who.hair === "afro" ? 0.034 : 0.026, who.hair === "afro" ? 0.013 : 0.0075, { on: "head", swing: 0.5, bury: true, wN: 0.1 });
  for (const p of wear[who.wear]()) add("wear", p.slot, p.f, p.b, Math.min(0.022, (p.h ?? 0.02) * 1.35), 0.0055, { skirt: p.flags?.skirt, wN: 0.11 });
  for (const p of hat?.parts ?? []) add("hat", p.slot, lifted(p.f), p.b.map((v, i) => (i % 3 === 1 ? v + sit : v)), Math.min(0.026, (p.h ?? 0.02) * 1.35), 0.006, { on: "head", swing: 1, bury: true, wN: 0.1 });
  for (const p of who.specs ? specs[who.specs]() : []) add("specs", p.slot, p.f, p.b, (p.h ?? 0.014) * 1.2, 0.003, { on: "head", bury: true, wN: 0.1 });
  if (who.beard) add("hair", "hair", beards[who.beard](), [-0.8, 0.66, -0.4, 0.8, 1.5, 0.82], 0.016, 0.004, { on: "head", bury: true, wN: 0.1 });
  const lift = who.gear === "globe" ? 0.075 : 0;
  for (const p of gear[who.gear]()) {
    const inHand = p.on === "handR";
    const [dx, dy, dz] = inHand ? [HAND[0], HAND[1] + lift, HAND[2]] : [0, 0, 0];
    add("gear", p.slot, inHand ? (x, y, z) => p.f(x - dx, y - dy, z - dz) : p.f, p.b.map((v, i) => v + [dx, dy, dz][i % 3]), p.h, 0.0035, { on: inHand ? "prop" : "chest", wN: 0.09 });
  }
  const whole = uni(0, ...list.filter((p) => p.on !== "prop").map((p) => p.f));
  const held = list.some((p) => p.on === "prop") ? uni(0, ...list.filter((p) => p.on === "prop").map((p) => p.f)) : null;

  // every part meshed, painted, weighed
  const P = [], N = [], C = [], M = [], J = [], W = [], I = [];
  const report = [];
  let top = 0;
  for (const p of list) {
    let m = net(p.f, p.b, p.h);
    if (p.bury) m = trim(m, B.skull, 0.03);
    m = slim(m, p.err, p.wN);
    const A = openness(m, p.on === "prop" ? held : whole);
    const { color, rough, metal } = paintOf(who, p.slot, p.kind);
    const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    const base = P.length / 3, n = m.P.length / 3;
    report.push(`${p.kind}.${p.slot} ${m.I.length / 3}`);
    for (let v = 0; v < n; v++) {
      const at = [m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]];
      top = Math.max(top, at[1]);
      P.push(...at);
      N.push(m.N[v * 3], m.N[v * 3 + 1], m.N[v * 3 + 2]);
      C.push(...rgb, Math.round(A[v] * 255));
      // (the face is on the front of the head, and nowhere else)
      M.push(Math.round(rough * 255), Math.round(metal * 255), p.face && at[2] > 0.02 ? 255 : 0, 0);
      const w = new Float32Array(13);
      if (p.on === "head") onHead(at, w, p.swing ?? 0);
      else if (p.on === "prop") w[BONE.prop] = 1;
      else if (p.on === "chest") w[BONE.chest] = 1;
      else body(at, w, p);
      const four = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4), sum = four.reduce((s, i) => s + w[i], 0) || 1;
      let rest = 255;
      const q = [0, 0, 0, 0];
      for (let k = 3; k >= 1; k--) rest -= q[k] = Math.round((w[four[k]] / sum) * 255);
      q[0] = rest;
      J.push(...four);
      W.push(...q);
    }
    for (const i of m.I) I.push(i + base);
  }
  return { mesh: { P, N, C, M, J, W, I }, top, report };
}

/** One mesh, meshopt-coded, behind a line of JSON that says where each row of it is (`kept`: its points
 * and triangles are in order already). */
export function packMesh({ P, N, C, M, J, W, I }, kept = false) {
  const n = P.length / 3;
  const idx = new Uint32Array(I);
  const [map, count] = kept ? [Uint32Array.from({ length: n }, (_, v) => v), n] : MeshoptEncoder.reorderMesh(idx, true, true);
  const put = (A, src, size, f) => {
    const o = new A(count * size);
    for (let v = 0; v < n; v++) if (map[v] < count) f(o, map[v] * size, v);
    return MeshoptEncoder.encodeVertexBuffer(new Uint8Array(o.buffer), count, size * o.BYTES_PER_ELEMENT);
  };
  const u16 = (v, lo) => Math.max(0, Math.min(65535, Math.round((v - lo) * 16383.75)));
  const four = (src) => put(Uint8Array, src, 4, (o, a, v) => { for (let c = 0; c < 4; c++) o[a + c] = src[v * 4 + c]; });
  return {
    v: count, i: I.length,
    rows: {
      pos: put(Uint16Array, P, 4, (o, a, v) => { o[a] = u16(P[v * 3], -2); o[a + 1] = u16(P[v * 3 + 1], -0.5); o[a + 2] = u16(P[v * 3 + 2], -2); }),
      nor: put(Int8Array, N, 4, (o, a, v) => { for (let c = 0; c < 3; c++) o[a + c] = Math.round(N[v * 3 + c] * 127); }),
      col: four(C), mat: four(M), bone: four(J), pull: four(W),
      idx: MeshoptEncoder.encodeIndexBuffer(new Uint8Array(idx.buffer), I.length, 4),
    },
  };
}
export function file(meta, rows) {
  const at = {}, chunks = [];
  let o = 0;
  for (const [k, u] of Object.entries(rows)) {
    at[k] = [o, u.length];
    chunks.push(u);
    const pad = (4 - (u.length % 4)) % 4;
    if (pad) chunks.push(new Uint8Array(pad));
    o += u.length + pad;
  }
  let head = Buffer.from(JSON.stringify({ ...meta, at }));
  head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 32)]);
  const size = Buffer.alloc(8);
  size.write("BTT1", 0, "latin1");
  size.writeUInt32LE(head.length, 4);
  return Buffer.concat([size, head, ...chunks]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await MeshoptEncoder.ready;
  mkdirSync(OUT, { recursive: true });
  const only = process.argv.slice(2);
  for (const who of CAST) {
    if (only.length && !only.includes(who.key)) continue;
    const t = performance.now();
    const { mesh, top, report } = make(who);
    const p = packMesh(mesh);
    const buf = file({ v: p.v, i: p.i, top: Math.round(top * 1000) / 1000, skin: who.paint.skin }, p.rows);
    writeFileSync(join(OUT, `${who.key}.toy`), buf);
    console.log(`${who.key.padEnd(7)} ${p.i / 3} triangles, ${p.v} points, ${Math.round(buf.length / 1024)} KB, ${top.toFixed(2)} tall, ${Math.round(performance.now() - t)} ms\n        ${report.join("  ")}`);
  }
}
