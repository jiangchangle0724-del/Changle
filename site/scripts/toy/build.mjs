// Builds site/public/models/toy/: every part of the vinyl toy, meshed from the distance functions here.
//   node build.mjs            everything (a few minutes on two cores)
//   node build.mjs hair bob   one part again
// Files are named after what's in them, so they can be cached for good; src/account/toy/parts.ts lists them.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker } from "node:worker_threads";
import * as B from "./body.mjs";
import { hair, LOW } from "./hair.mjs";
import { file, net, openness, pack, slim, trim } from "./net.mjs";
import { props } from "./props.mjs";
import * as S from "./sdf.mjs";
import { beards, specs, tops } from "./tops.mjs";
import { wear } from "./wear.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "../../public/models/toy");
const LIST = join(HERE, "../../src/account/toy/parts.ts");
const CACHE = join(HERE, "node_modules/.toy");

const HEAD = [-0.74, 0.84, -0.6, 0.74, 2.0, 0.62];
const HAIR = [-1.14, 0.36, -1.1, 1.14, 2.6, 0.84];
const { uni, step } = S;

/** How much each point goes with an arm, the forearm, a leg, the foot (the rest is the body). */
function rigOf(m, { skirt = false, cape = false } = {}) {
  const n = m.P.length / 3;
  const w = new Float32Array(n * 4);
  if (cape) return w;
  const arm = B.sleeve(0);
  for (let v = 0; v < n; v++) {
    const [x, y, z] = [m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]];
    const a = Math.min(arm(x, y, z), B.hands(x, y, z));
    let k = step(-0.05, 0.07, B.torso(x, y, z) - a);
    if (skirt && y < 0.66) k *= step(0.07, 0.015, a);
    // the elbow
    const ex = Math.abs(x) - 0.345, ey = y - 0.635, ez = z - 0.005;
    const s = (ex * 0.107 - ey * 0.145 + ez * 0.025) / 0.0331;
    const f = step(-0.45, 0.45, s);
    // the hip and the ankle
    const l = step(0.44, 0.27, y) * (skirt ? 0.55 : 1) * (1 - k);
    w[v * 4] = k;
    w[v * 4 + 1] = f;
    w[v * 4 + 2] = l;
    w[v * 4 + 3] = step(0.18, 0.1, y);
  }
  return w;
}

const mesh = (f, b, h, err, whole, { bury, rig, wN } = {}) => {
  let m = net(f, b, h);
  if (bury) m = trim(m, bury, 0.03);
  m = slim(m, err, wN);
  return { m, A: openness(m, whole), R: rig ? rigOf(m, rig) : null };
};
const packed = ({ m, A, R }) => pack(m, A, R);

/** The bald head everyone shares: its mesh has to be the same for every hairstyle's shadow on it. */
let head;
const headMesh = () => (head ??= slim(net(B.head, HEAD, 0.018), 0.0009, 0.2));

/** Everything there is to build: what it's called, and how. `lo` is the small version, for thumbnails and the first look. */
const jobs = {
  base() {
    const whole = uni(0, B.head, B.hands, B.torso, B.sleeve());
    const m = headMesh();
    const h = pack(m, openness(m, uni(0, B.head, B.torso)));
    const hands = mesh(B.hands, [-0.62, 0.3, -0.08, 0.62, 0.54, 0.18], 0.012, 0.0009, whole, { rig: {} });
    return { parts: [{ slot: "head", m: h }, { slot: "hands", m: packed(hands) }] };
  },
  hair(id, lo) {
    const low = id.endsWith("-low");
    const f = hair[low ? id.slice(0, -4) : id](low);
    const whole = uni(0, B.head, f);
    const q = lo ? mesh(f, HAIR, 0.026, 0.0085, whole, { bury: B.skull, wN: 0.1 }) : mesh(f, HAIR, 0.0135, 0.0017, whole, { bury: B.skull });
    // how high the hair stands, for what sits on it
    let y = 3;
    for (let i = 0; i < 80; i++) y -= f(0, y, 0) * 0.7;
    const meta = { top: Math.round(Math.max(1.94, y) * 1000) / 1000 };
    if (lo) return { parts: [{ slot: "hair", m: packed(q) }], meta };
    // the shadow this hair leaves on the head, a byte for each of the head's points (in the packed order)
    const hm = headMesh(), A = openness(hm, whole), order = pack(hm, A).order, shade = new Uint8Array(hm.P.length / 3);
    for (let v = 0; v < A.length; v++) if (order[v] < shade.length) shade[order[v]] = Math.round(A[v] * 255);
    return { parts: [{ slot: "hair", m: packed(q) }], meta, extra: { shade } };
  },
  wear(id, lo) {
    const parts = wear[id]();
    const whole = uni(0, B.head, B.hands, ...parts.map((p) => p.f));
    return { parts: parts.map((p) => ({ slot: p.slot, flags: p.flags, m: packed(mesh(p.f, p.b, lo ? Math.min(0.026, (p.h ?? 0.02) * 1.5) : Math.min(0.0145, p.h ?? 1), lo ? 0.007 : 0.0015, whole, { rig: { skirt: p.flags?.skirt, cape: p.flags?.cape }, wN: 0.12 })) })) };
  },
  tops(id, lo) {
    const t = tops[id]();
    const whole = uni(0, B.head, ...t.parts.map((p) => p.f));
    const { parts, ...meta } = t;
    return { parts: parts.map((p) => ({ slot: p.slot, m: packed(mesh(p.f, p.b, lo ? Math.min(0.026, (p.h ?? 0.02) * 1.5) : Math.min(0.0145, p.h ?? 1), lo ? 0.007 : id === "beanie" ? 0.0026 : 0.0015, whole, { bury: B.skull, wN: 0.12 })) })), meta };
  },
  specs(id, lo) {
    const parts = specs[id]();
    const whole = uni(0, B.head, ...parts.filter((p) => p.slot !== "lens").map((p) => p.f));
    return { parts: parts.map((p) => ({ slot: p.slot, m: packed(mesh(p.f, p.b, lo ? (p.h ?? 0.014) * 1.25 : (p.h ?? 0.014) * 0.85, lo ? 0.0035 : 0.0012, whole, { bury: B.skull, wN: 0.1 })) })) };
  },
  beards(id, lo) {
    const f = beards[id]();
    return { parts: [{ slot: "hair", m: packed(mesh(f, [-0.8, 0.66, -0.4, 0.8, 1.5, 0.82], lo ? 0.02 : 0.011, lo ? 0.004 : 0.0014, uni(0, B.head, f), { bury: B.skull })) }] };
  },
  props(id) {
    const parts = props[id]();
    const whole = uni(0, ...parts.map((p) => p.f));
    return { parts: parts.map((p) => ({ slot: p.slot, m: packed(mesh(p.f, p.b, (p.h ?? 0.012) * 0.8, 0.001, whole, { wN: 0.08 })) })) };
  },
};
const KINDS = { hair: [...Object.keys(hair), ...LOW.map((l) => l + "-low")], wear: Object.keys(wear), tops: Object.keys(tops), specs: Object.keys(specs), beards: Object.keys(beards), props: Object.keys(props) };

if (!isMainThread) {
  parentPort.on("message", ({ kind, id, lo }) => {
    const t = performance.now();
    const r = kind === "base" ? jobs.base() : jobs[kind](id, lo);
    parentPort.postMessage({ kind, id, lo, r, tris: r.parts.reduce((n, p) => n + p.m.i / 3, 0), ms: Math.round(performance.now() - t) });
  });
} else {
  const [only, one] = process.argv.slice(2);
  mkdirSync(OUT, { recursive: true });
  mkdirSync(CACHE, { recursive: true });
  // a part is built again when a source it's made from changed
  const src = (f) => readFileSync(join(HERE, f), "utf8");
  const common = src("sdf.mjs") + src("body.mjs") + src("net.mjs") + src("build.mjs");
  const FROM = { base: "body.mjs", hair: "hair.mjs", wear: "wear.mjs", tops: "tops.mjs", specs: "tops.mjs", beards: "tops.mjs", props: "props.mjs" };
  const all = [{ kind: "base", id: "base", lo: false }];
  for (const [kind, ids] of Object.entries(KINDS)) for (const id of ids) for (const lo of kind === "props" || id.endsWith("-low") ? [false] : [false, true]) all.push({ kind, id, lo });
  const keyOf = (j) => createHash("sha1").update(common + src(FROM[j.kind]) + JSON.stringify(j)).digest("hex").slice(0, 16);
  const done = new Map();
  const name = (j) => `${j.kind}-${j.id}${j.lo ? "-lo" : ""}`;
  const todo = [];
  for (const j of all) {
    const f = join(CACHE, `${name(j)}.${keyOf(j)}`);
    if (existsSync(f) && !(j.kind === only && (!one || j.id === one))) done.set(name(j), { ...j, r: revive(readFileSync(f)) });
    else todo.push({ ...j, f });
  }
  const t0 = performance.now();
  await new Promise((ok) => {
    if (!todo.length) return ok();
    const total = todo.length;
    let left = total;
    const next = (w) => { const j = todo.shift(); if (j) w.postMessage({ kind: j.kind, id: j.id, lo: j.lo, f: (w.job = j).f }); else w.terminate(); };
    for (let i = 0; i < Math.min(cpus().length, total); i++) {
      const w = new Worker(fileURLToPath(import.meta.url));
      w.on("message", (m) => {
        writeFileSync(w.job.f, freeze(m.r));
        done.set(name(m), m);
        console.log(`${String(total - --left).padStart(3)}/${total}  ${name(m).padEnd(20)} ${String(m.tris).padStart(6)} triangles  ${String(m.ms).padStart(6)} ms`);
        if (left) next(w);
        else { w.terminate(); ok(); }
      });
      w.on("error", (e) => { console.error(w.job && name(w.job), e); process.exit(1); });
      next(w);
    }
  });
  // one file a part, and one with all the small versions of a kind
  const list = {};
  const keep = new Set();
  const save = (n, buf) => { const f = `${n}.${createHash("sha1").update(buf).digest("hex").slice(0, 8)}.bin`; writeFileSync(join(OUT, f), buf); keep.add(f); return f; };
  const kb = {};
  const one1 = (j) => file([{ id: j.id, ...j.r }]);
  list.base = save("base", one1(done.get("base-base")));
  for (const [kind, ids] of Object.entries(KINDS)) {
    list[kind] = {};
    if (kind === "props") { list.props = save("props", file(ids.map((id) => ({ id, ...done.get(`props-${id}`).r })))); kb.props = [...keep].filter((f) => f.startsWith("props")).length; continue; }
    for (const id of ids) list[kind][id] = save(`${kind}-${id}`, one1(done.get(`${kind}-${id}`)));
    list[`${kind}Lo`] = save(`${kind}-lo`, file(ids.filter((id) => !id.endsWith("-low")).map((id) => ({ id, ...done.get(`${kind}-${id}-lo`).r }))));
  }
  for (const f of readdirSync(OUT)) if (f.endsWith(".bin") && !keep.has(f)) unlinkSync(join(OUT, f));
  mkdirSync(dirname(LIST), { recursive: true });
  writeFileSync(LIST, `// Written by site/scripts/toy/build.mjs: the toy's parts in /models/toy/, named after what's in them.\nexport const PARTS = ${JSON.stringify(list, null, 2)} as const;\n`);
  let sum = 0;
  for (const f of keep) sum += readFileSync(join(OUT, f)).length;
  const big = [...keep].map((f) => [f, readFileSync(join(OUT, f)).length]).sort((a, b) => b[1] - a[1]);
  console.log(`${keep.size} files, ${Math.round(sum / 1024)} KB in all; ${Math.round((performance.now() - t0) / 1000)} s`);
  console.log(big.slice(0, 12).map(([f, n]) => `${f} ${Math.round(n / 1024)} KB`).join("\n"));
}

/** a built part, to a file and back (typed arrays kept) */
function freeze(r) { return JSON.stringify(r, (k, v) => (ArrayBuffer.isView(v) ? { $: v.constructor.name, b: Buffer.from(v.buffer, v.byteOffset, v.byteLength).toString("base64") } : v)); }
function revive(buf) { return JSON.parse(buf.toString("utf8"), (k, v) => { if (!v || !v.$) return v; const b = Buffer.from(v.b, "base64"); return v.$ === "Uint8Array" ? new Uint8Array(b) : v.$ === "Uint32Array" ? new Uint32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) : new Uint8Array(b); }); }
