/**
 * Her, taken out of the page for her films (take.py opens this in a browser on the local site): a dance's loop danced exactly
 * as the big screen has it (Dancer3D's own order: feet, hands, head, hair, cloth, face), and every frame's points and bones
 * handed over. The films are the same figure in the same dances, only drawn by a renderer with all the time it wants.
 */
import * as T from "three";
import { danceFile, figFile, readDance } from "../../../src/party/dj/dancer/dances";
import { loadFigure, readFig, type Fig } from "../../../src/party/dj/dancer/figure";
import { bodyFrom, keepHands } from "../../../src/party/dj/dancer/hands";
import { heed, heedOf } from "../../../src/party/dj/dancer/heed";
import { fetchZipped, type Her } from "../../../src/party/dj/dancer/her";
import { feetOf, standFeet } from "../../../src/party/dj/dancer/plant";

/** `from`, `beats`: only this stretch of the dance, in its beats; `secs`: the loop's length (a whole number of frames); `warm`: how many times round first, till hair and skirt have found their own loop; `blinks`: when, in seconds; `wide`: her eyes this much wider open than the page has them */
type Take = { outfit: string; dance: string; from?: number; beats?: number; fps: number; secs?: number; warm?: number; rot?: number; smile?: number; blinks?: number[]; wide?: number; nod?: number; steps?: number };
const scene = new T.Scene();
const EYE = new T.Vector3(0, 1.08, 5.1);
const b64 = (a: ArrayBufferView) => {
  const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  let r = "";
  for (let i = 0; i < u.length; i += 32768) r += String.fromCharCode(...u.subarray(i, i + 32768));
  return btoa(r);
};
let me: Fig;
let wear: Fig;
let her: Her;
let run: { a: Take; n: number; i: number; beats: number; feet: ReturnType<typeof feetOf>; body: ReturnType<typeof bodyFrom> | null; head: ReturnType<typeof heedOf>; hips: T.Object3D } | null = null;

const meshes = () => {
  const out: T.Mesh[] = [];
  let hair = false;
  her.root.traverse((o) => {
    const m = o as T.Mesh;
    if (!m.isMesh || (m.name === "hair" && hair)) return;
    if (m.name === "hair") hair = true;
    out.push(m);
  });
  return out;
};
const points = (m: T.Mesh) => {
  const n = m.geometry.attributes.position.count;
  const a = new Float32Array(n * 3);
  const v = new T.Vector3();
  for (let i = 0; i < n; i++) m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).toArray(a, i * 3);
  return a;
};
const skeleton = () => (meshes().find((m) => (m as T.SkinnedMesh).isSkinnedMesh) as T.SkinnedMesh).skeleton;
const bones = () => {
  const s = skeleton();
  const M = new Float32Array(s.bones.length * 16);
  const x = new T.Matrix4();
  s.bones.forEach((b, i) => M.set(x.multiplyMatrices(b.matrixWorld, s.boneInverses[i]).elements, i * 16));
  return b64(M);
};

/**
 * A stretch of a dance as a dance of its own (where it comes back to how it stood), its last half beat easing into what came
 * just before its first, as mocap/loop.ts closes a loop; her page learns it like any other.
 */
async function cut(id: string, from: number, beats: number): Promise<string> {
  const { head, q, hips } = readDance(await fetchZipped(danceFile(id)));
  const B = head.bones.length;
  const per = head.frames / head.beats;
  const n = Math.round(beats * per);
  const s = Math.round(from * per);
  const fade = Math.round(per / 2);
  if (s < fade || s + n >= head.frames) throw new Error(`${id}: no room for ${beats} beats from ${from}`);
  const Q = new Int16Array(n * B * 4);
  const H = new Int16Array(n * 3);
  const x = new T.Quaternion();
  const y = new T.Quaternion();
  const drift = [0, 1, 2].map((c) => (c === 1 ? 0 : hips[(s + n) * 3 + c] - hips[s * 3 + c]));
  const hip = (j: number, c: number) => hips[(s + j) * 3 + c] - (drift[c] * j) / n;
  for (let j = 0; j < n; j++) {
    const w = j >= n - fade ? (j - (n - fade) + 1) / fade : 0;
    const e = w * w * (3 - 2 * w);
    for (let i = 0; i < B; i++) {
      x.fromArray(q, ((s + j) * B + i) * 4).normalize();
      if (e) x.slerp(y.fromArray(q, ((s + j - n) * B + i) * 4).normalize(), e);
      if (x.w < 0) x.set(-x.x, -x.y, -x.z, -x.w);
      x.toArray().forEach((v, k) => (Q[(j * B + i) * 4 + k] = Math.round(v * 32767)));
    }
    for (let c = 0; c < 3; c++) H[j * 3 + c] = Math.round(e ? hip(j, c) + (hip(j - n, c) - hip(j, c)) * e : hip(j, c));
  }
  const name = `${id}-${from}-${beats}`;
  let h = new TextEncoder().encode(JSON.stringify({ ...head, id: name, frames: n, beats }));
  while ((4 + h.length) % 4) h = new Uint8Array([...h, 32]);
  const file = new Uint8Array(4 + h.length + Q.byteLength + H.byteLength);
  new DataView(file.buffer).setUint32(0, h.length, true);
  file.set(h, 4);
  file.set(new Uint8Array(Q.buffer), 4 + h.length);
  file.set(new Uint8Array(H.buffer), 4 + h.length + Q.byteLength);
  const real = window.fetch.bind(window);
  window.fetch = (u, o) => (String(u).includes(`/dance/${name}.bin`) ? Promise.resolve(new Response(file)) : real(u, o));
  return name;
}

/** Dressed, and ready to dance `a`: what never changes, part by part. */
async function start(a: Take) {
  [me, wear] = await Promise.all([fetchZipped(figFile("person")).then(readFig), fetchZipped(figFile(a.outfit)).then(readFig)]);
  her = await loadFigure(a.outfit);
  if (a.beats) a = { ...a, dance: await cut(a.dance, a.from ?? 0, a.beats) };
  await her.learn(a.dance);
  scene.add(her.root);
  her.still();
  const beats = her.beats(a.dance)!;
  const n = Math.round((a.secs ?? beats / 2) * a.fps);
  run = { a, n, i: -(a.warm ?? 3) * n, beats, feet: feetOf(her.root), body: her.shapes ? bodyFrom(her.root, her.shapes) : null, head: heedOf(her.root), hips: her.root.getObjectByName("Hips")! };
  her.root.updateMatrixWorld(true);
  const sheets = [...(wear.file.layers ?? [{ mat: "sequin" }]), ...(wear.file.more ?? []).flatMap((m) => m.layers)];
  let nth = 0;
  const parts = meshes().map((m) => {
    const g = m.geometry;
    const at = g.attributes;
    const name = m.name || "eye";
    const cloth = name === "skirt" ? nth++ : -1;
    const attr: Record<string, string> = {};
    for (const k of ["seam", "low"]) if (at[k]) attr[k] = b64(new Float32Array(at[k].array as Float32Array));
    if ((m as T.SkinnedMesh).isSkinnedMesh) {
      attr.rest = b64(new Float32Array(at.position.array as Float32Array));
      attr.si = b64(Float32Array.from(at.skinIndex.array));
      attr.sw = b64(Float32Array.from({ length: at.skinWeight.count * 4 }, (_, i) => at.skinWeight.getComponent(i >> 2, i & 3)));
    }
    return { name: cloth < 0 ? name : `skirt${cloth}`, mat: cloth >= 0 ? sheets[cloth].mat : name === "eye" ? "eye" : (me.parts[name] ?? wear.parts[name]).file.mat, idx: b64(new Uint32Array(g.index!.array)), uv: at.uv ? b64(new Float32Array(at.uv.array as Float32Array)) : undefined, attr };
  });
  return { n, warm: a.warm ?? 3, beats, parts, bones: skeleton().bones.map((b) => b.name), tone: me.file.tone, eye: me.file.eye };
}
/** The next frame (`want`: handed over, not only danced through). `steps`: danced that many times to a frame of the film (her hair and her clothes have their own small steps anyway). */
function next(want: boolean) {
  const { a, n, beats, feet, body, head, hips } = run!;
  const i = run!.i++;
  const steps = a.steps ?? 1;
  const dt = 1 / a.fps / steps;
  const root = her.root;
  let travel = 0;
  for (let k = steps - 1; k >= 0; k--) {
    const b = ((i - k / steps + 100 * n) / n) * beats;
    root.rotation.y = a.rot ?? 0.05;
    her.pose(a.dance, b);
    root.position.x = 0;
    root.updateMatrixWorld(true);
    if (feet) standFeet(feet, dt, true);
    travel = hips.getWorldPosition(new T.Vector3()).x;
    root.position.x = -travel;
    root.updateMatrixWorld(true);
    if (body) {
      keepHands(body);
      root.updateMatrixWorld(true);
    }
    if (head) heed(head, EYE, dt, (a.nod ?? 0.05) * Math.pow(Math.max(0, Math.cos(2 * Math.PI * (b - Math.floor(b)))), 4), false);
    her.air?.([0, 0, 0]);
    her.swing(dt);
  }
  const at = ((i % n) + n) % n;
  her.face((a.smile ?? 0.5) + 0.12 * Math.sin((2 * Math.PI * at) / n), 0);
  let shut = 0;
  for (const x of a.blinks ?? []) {
    const t = at / a.fps - x;
    shut = Math.max(shut, t < 0 ? 0 : t < 0.07 ? t / 0.07 : t < 0.11 ? 1 : t < 0.23 ? 1 - (t - 0.11) / 0.12 : 0);
  }
  her.blink(shut);
  her.look?.(EYE);
  if (a.wide)
    for (const m of meshes()) {
      const names = me.parts[m.name]?.morphs ?? [];
      for (const k of ["blinkL", "blinkR"]) if (names.includes(k)) m.morphTargetInfluences![names.indexOf(k)] -= a.wide * Math.max(0, 1 - 3 * shut);
    }
  root.updateMatrixWorld(true);
  return want ? { travel, bones: bones(), points: meshes().map((m) => (m.name === "hair" || m.name === "under" ? "" : b64(points(m)))) } : null;
}
Object.assign(window as unknown as object, { start, next });
document.title = "ready";
