/**
 * Her, taken out of the page for her films (take.py opens this in a browser on the local site): a dance's loop danced exactly
 * as the big screen has it (Dancer3D's own order: feet, hands, head, hair, cloth, face), and every frame's points and bones
 * handed over. The films are the same figure in the same dances, only drawn by a renderer with all the time it wants.
 */
import * as T from "three";
import { danceFile, figFile, readDance } from "../../../src/party/dj/dancer/dances";
import { makeGlance } from "../../../src/party/dj/dancer/alive";
import { loadFigure, readFig, type Fig } from "../../../src/party/dj/dancer/figure";
import { bodyFrom, keepHands } from "../../../src/party/dj/dancer/hands";
import { heed, heedOf } from "../../../src/party/dj/dancer/heed";
import { fetchZipped, type Her } from "../../../src/party/dj/dancer/her";
import { feetOf, standFeet } from "../../../src/party/dj/dancer/plant";
import { stageLight } from "../../../src/party/dj/dancer/stage";

/** `from`, `beats`: only this stretch of the dance, in its beats; `secs`: the loop's length (a whole number of frames); `warm`: how many times round first, till hair and skirt have found their own loop; `blinks`: when, in seconds; `wide`: her eyes this much wider open than the page has them; `heed`: how much of the way a real dancer's face is turned to the room; `skirt`: other numbers for her skirt's cloth (SkirtData: a fast dance threw a leather one up to her waist) */
type Take = { outfit: string; dance: string; from?: number; beats?: number; fps: number; secs?: number; warm?: number; rot?: number; smile?: number; blinks?: number[]; wide?: number; nod?: number; steps?: number; heed?: number; skirt?: { keep?: number; air?: number; weight?: number; bend?: number }; /** where the camera stands */ eye?: [number, number, number]; /** her hands laid on her, not held off her: how much nearer (m), over the seconds */ touch?: [number, number][]; /** what her face does, over the seconds: how much of each expression (head/py/export.py), eased from one to the next */ face?: [number, Record<string, number>][] };
/** How much nearer her than usual her hands may be, `t` seconds into it. */
function touch(t: number): number {
  const q = run?.a.touch;
  if (!q) return 0;
  const k = q.findIndex((x) => x[0] > t);
  if (k <= 0) return q[k < 0 ? q.length - 1 : 0][1];
  const u = (t - q[k - 1][0]) / (q[k][0] - q[k - 1][0]);
  return q[k - 1][1] + (q[k][1] - q[k - 1][1]) * u * u * (3 - 2 * u);
}
/** What a real dancer's motion made for her (../mocap/onto.py) says beside the dance: how many beats of it come before the first one filmed, how many are filmed (some more follow), and where the camera is, to the side, at each of its frames (metres). */
type OwnHead = { own?: boolean; lead?: number; take?: number; cam?: number[]; fps: number; frames: number; beats: number };
const scene = new T.Scene();
/** Whoever watches: where the camera is (Take `eye`: a film's own). */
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
let run: { a: Take; n: number; i: number; beats: number; own: OwnHead | null; glance: ReturnType<typeof makeGlance>; feet: ReturnType<typeof feetOf>; body: ReturnType<typeof bodyFrom> | null; head: ReturnType<typeof heedOf>; hips: T.Object3D } | null = null;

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
  if (a.eye) EYE.set(...a.eye);
  [me, wear] = await Promise.all([fetchZipped(figFile("person")).then(readFig), fetchZipped(figFile(a.outfit)).then(readFig)]);
  her = await loadFigure(a.outfit, (f) => void (f.skirt && Object.assign(f.skirt, a.skirt)));
  let own: OwnHead | null = readDance(await fetchZipped(danceFile(a.dance))).head as OwnHead;
  if (!own.own) own = null;
  if (a.beats && !own) a = { ...a, dance: await cut(a.dance, a.from ?? 0, a.beats) };
  await her.learn(a.dance);
  scene.add(her.root);
  her.still();
  // (a real dancer's: danced once through, from its own lead-in, never round)
  const beats = own ? own.take! : her.beats(a.dance)!;
  const n = Math.round((a.secs ?? beats / 2) * a.fps);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const lead = own ? Math.floor((own.lead! / own.take!) * n) - 1 : (a.warm ?? 3) * n;
  run = { a, n, i: -lead, beats, own, glance: makeGlance(rnd), feet: feetOf(her.root), body: her.shapes ? bodyFrom(her.root, her.shapes) : null, head: heedOf(her.root), hips: her.root.getObjectByName("Hips")! };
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
  return { n, lead, own: !!own, beats, parts, bones: skeleton().bones.map((b) => b.name), tone: me.file.tone, eye: me.file.eye };
}
const _a = new T.Vector3();
const _b = new T.Vector3();
const _q = new T.Quaternion();
const _p = new T.Quaternion();
const _w = new T.Quaternion();
const turned = (v: T.Vector3) => Math.atan2(v.x, v.z);
/**
 * Her own dancer's head, a part of the way (`k`) toward whoever watches: at once, not after it, so a turn of the head stays as
 * sharp as it was danced, and less the further she has turned away. How far her face is off the camera then (radians).
 */
function face(root: T.Object3D, k: number): number {
  const head = root.getObjectByName("Head")!;
  const neck = root.getObjectByName("Neck")!;
  const off = () => {
    _a.set(0, 0, 1).applyQuaternion(head.getWorldQuaternion(_q));
    _b.copy(EYE).sub(head.getWorldPosition(new T.Vector3())).normalize();
    const y = turned(_b) - turned(_a);
    return [Math.atan2(Math.sin(y), Math.cos(y)), Math.asin(_b.y) - Math.asin(_a.y)];
  };
  const [y, p] = off();
  const near = 1 - T.MathUtils.smoothstep(Math.abs(y), 0.9, 1.7);
  for (const [bone, part] of [[neck, 0.4], [head, 0.6]] as const) {
    bone.parent!.getWorldQuaternion(_p);
    bone.getWorldQuaternion(_w);
    _q.setFromEuler(new T.Euler(-p * k * near * part, y * k * near * part, 0, "YXZ"));
    bone.quaternion.copy(_p.invert().multiply(_q.multiply(_w)));
    bone.updateMatrixWorld(true);
  }
  return off()[0];
}
/** What her face does at second `s`: each expression eased from one time to the next, and none where neither names it. */
function said(keys: NonNullable<Take["face"]>, s: number): Record<string, number> {
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1][0] <= s) i++;
  const [t0, a] = keys[i];
  const [t1, b] = keys[Math.min(i + 1, keys.length - 1)];
  const x = t1 > t0 ? Math.min(1, Math.max(0, (s - t0) / (t1 - t0))) : 0;
  const u = x * x * (3 - 2 * x);
  return Object.fromEntries([...new Set(keys.flatMap(([, k]) => Object.keys(k)))].map((k) => [k, (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * u]));
}
/** The next frame (`want`: handed over, not only danced through). `steps`: danced that many times to a frame of the film (her hair and her clothes have their own small steps anyway). */
function next(want: boolean) {
  const { a, n, beats, own, glance, feet, body, head, hips } = run!;
  const i = run!.i++;
  const steps = a.steps ?? 1;
  const dt = 1 / a.fps / steps;
  const root = her.root;
  let travel = 0;
  let away = 0;
  for (let k = steps - 1; k >= 0; k--) {
    const b = own ? Math.max(0, own.lead! + ((i - k / steps) / n) * beats) : ((i - k / steps + 100 * n) / n) * beats;
    root.rotation.y = a.rot ?? 0.05;
    her.pose(a.dance, b);
    root.position.x = 0;
    root.updateMatrixWorld(true);
    if (feet && !own) standFeet(feet, dt, true);
    travel = hips.getWorldPosition(new T.Vector3()).x;
    if (own) {
      const f = Math.min(own.cam!.length - 1.001, (b / own.beats) * own.frames);
      travel = own.cam![Math.floor(f)] + (own.cam![Math.floor(f) + 1] - own.cam![Math.floor(f)]) * (f % 1);
    }
    root.position.x = -travel;
    root.updateMatrixWorld(true);
    if (body) {
      keepHands(body, touch((i - k / steps) / a.fps));
      root.updateMatrixWorld(true);
    }
    if (own) away = face(root, a.heed ?? 0.35);
    else if (head) heed(head, EYE, dt, (a.nod ?? 0.05) * Math.pow(Math.max(0, Math.cos(2 * Math.PI * (b - Math.floor(b)))), 4), false);
    her.air?.([0, 0, 0]);
    her.swing(dt);
  }
  const at = ((i % n) + n) % n;
  const s = i / a.fps;
  // (over a phrase her face is more than one look: the smile comes and goes, her brows up a touch now and then)
  if (own) her.face(Math.max(0, (a.smile ?? 0.5) + 0.16 * Math.sin(s * 0.9 + 0.6) + 0.09 * Math.sin(s * 2.3)), 0.14 * Math.max(0, Math.sin(s * 1.35 + 2)));
  else her.face((a.smile ?? 0.5) + 0.12 * Math.sin((2 * Math.PI * at) / n), 0);
  const also = a.face ? said(a.face, s) : null;
  let shut = 0;
  for (const x of a.blinks ?? []) {
    const t = (own ? i : at) / a.fps - x;
    shut = Math.max(shut, t < 0 ? 0 : t < 0.07 ? t / 0.07 : t < 0.11 ? 1 : t < 0.23 ? 1 - (t - 0.11) / 0.12 : 0);
  }
  her.blink(shut);
  if (own) {
    // (turned well away, she looks where her face goes, not out of the corner of her eyes)
    const [gx, gy] = glance(s + 100, 1 / a.fps);
    const go = T.MathUtils.smoothstep(Math.abs(away), 0.5, 1.1) * -away;
    her.look?.(EYE, [gx + go, gy]);
  } else her.look?.(EYE);
  if (a.wide)
    for (const m of meshes()) {
      const names = me.parts[m.name]?.morphs ?? [];
      for (const k of ["blinkL", "blinkR"]) if (names.includes(k)) m.morphTargetInfluences![names.indexOf(k)] -= a.wide * Math.max(0, 1 - 3 * shut);
    }
  // (a film's own score for her face, in place of the page's; a blink on top of it)
  if (also)
    for (const m of meshes()) {
      const names = me.parts[m.name]?.morphs ?? [];
      names.forEach((k, i) => {
        const to = m.morphTargetInfluences!;
        if (k.startsWith("blink")) to[i] = Math.max(to[i], also[k] ?? 0);
        else if (k !== "lookD" && k !== "lookU") to[i] = also[k] ?? 0;
      });
    }
  root.updateMatrixWorld(true);
  return want ? { travel, ground: [hips.getWorldPosition(_a).x, _a.z], bones: bones(), points: meshes().map((m) => (m.name === "hair" || m.name === "under" ? "" : b64(points(m)))) } : null;
}
/** Her as she is now, drawn as the page draws her (watch.py: a dance looked at before it's filmed), `turn` from the side the room sees (radians) or from `cam`; as a JPEG's data address. */
let seen: { r: T.WebGLRenderer; c: T.PerspectiveCamera } | null = null;
function show(w: number, h: number, turn = 0, cam?: [number, number, number, number, number, number]) {
  if (!seen) {
    const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r.setSize(w, h, false);
    r.setClearColor(0x15101f);
    r.shadowMap.enabled = true;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    stageLight(scene, r, true).gel("#b072ff");
    const floor = new T.GridHelper(4, 16, 0x55406f, 0x3a2c50);
    scene.add(floor);
    seen = { r, c: new T.PerspectiveCamera(24, w / h, 0.1, 50) };
  }
  const { r, c } = seen;
  c.position.set(5.77 * Math.sin(turn), 1.08, 5.77 * Math.cos(turn));
  c.lookAt(0, 0.98, 0);
  // (from somewhere else: where it stands, what height and place it looks at, how wide)
  if (cam) {
    c.position.set(cam[0], cam[1], cam[2]);
    c.lookAt(cam[3], cam[4], 0);
  }
  c.fov = cam?.[5] ?? 24;
  c.updateProjectionMatrix();
  r.render(scene, c);
  return r.domElement.toDataURL("image/jpeg", 0.9);
}
Object.assign(window as unknown as object, { start, next, show });
document.title = "ready";
