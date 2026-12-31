/**
 * The dancer, made over (Dec 22; Steve: "你自己去看一下模特跳舞的样子，还是像一张纸一样，转身扭动，脸就会扭曲不像是3D捏出来的。
 * 模特还是要全面大改造"). Before, she was one photograph stretched over one rough shape. Now she's put together like a
 * person: a head sculpted for her (eyes that look, lids that close, teeth, hair by the lock), a body with real shoulders,
 * hands and feet, and clothes that are clothes: fitted pieces that go with her skin, and skirts that hang and swing as
 * cloth (cloth.ts). Nothing of her body is in the file under what she wears. All on the skeleton her dances are for.
 *
 * Two files a figure: herself (once), and an outfit with the skin it shows. scripts/dj-dancer makes both; pack.mts squeezes
 * them. This reads them and gives Dancer3D.tsx the same things to ask of her as before (her.ts `Her`).
 */
import * as THREE from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { Cloth, Drape, type SkirtData } from "./cloth";
import { COLOURS, FIG_DIR, figFile, MADE } from "./dances";
import { danceMoves, fetchZipped, type Her } from "./her";
import { softJoin } from "./join";
import { easeShoulders, makeRolls } from "./limbs";
import { Field, type FieldFile, type Shape } from "./solid";
import { makeSprings, type HairJoint, type Round } from "./springs";
import { hair as hairStuff, hairShadow, stuff, type Maps, type SkinDials } from "./stuff";

type Squeezed = { b: [number, number]; s: number; bits: 8 | 16; wide: number; lo: number[]; k: number[] };
type PartFile = { mat: string; n: number; t: number; idx: [number, number]; pos: Squeezed; nor: Squeezed; uv?: Squeezed; col?: Squeezed; si: { b: [number, number] }; sw: { b: [number, number] }; attr?: Record<string, Squeezed> };
type V3 = [number, number, number];
export type FigFile = {
  name: string;
  bones: string[];
  rest: Record<string, V3>;
  parent: Record<string, string | null>;
  parts: Record<string, PartFile>;
  tone?: V3;
  eye?: { L: V3; R: V3; r: number };
  /** her hair's locks, and what of her it's kept off */
  hair?: { chains: HairJoint[][]; off: Record<string, Round>; on: FieldFile };
  skirt?: SkirtData;
  sew?: { i: number[]; w: number[] };
  shapes?: Shape[];
  /** what of her every outfit covers (a place, and how far round it): none of it is in the file (wear.py check) */
  cover?: [number, number, number, number][];
  /** which way each finger joint bends towards her palm (an axis, as she stands) */
  curls?: Record<string, V3>;
  /** the skirt's own stuff, and how many sheets of it (each: its stuff, how far out from the net, how far down it goes, how finely it's drawn) */
  layers?: Layer[];
  /** other cloth that hangs on her (a sleeve): the bone it hangs from, which of her it lies on, and what of the arm in it it rests on
   *  (from a bone to a bone, how many places between, how thick at each end) */
  more?: { cloth: SkirtData; sew: { i: number[]; w: number[] }; layers: Layer[]; anchor: string; on: string; along: [string, string, number, number, number][] }[];
};
type Layer = { mat: string; off: number; to: number; k?: [number, number] };
type Part = { file: PartFile; geo: THREE.BufferGeometry; morphs: string[] };
export type Fig = { file: FigFile; parts: Record<string, Part> };

/** A file as pack.mts squeezed it. */
export async function readFig(raw: ArrayBuffer): Promise<Fig> {
  await MeshoptDecoder.ready;
  const head = new DataView(raw).getUint32(4, true);
  const file = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 8, head))) as FigFile;
  const base = 8 + head;
  const bytes = ([o, l]: [number, number]) => new Uint8Array(raw, base + o, l);
  const parts: Record<string, Part> = {};
  for (const [name, p] of Object.entries(file.parts)) {
    const floats = (q: Squeezed) => {
      const size = (q.wide * q.bits) / 8;
      const u = new Uint8Array(p.n * size);
      MeshoptDecoder.decodeVertexBuffer(u, p.n, size, bytes(q.b));
      const v = q.bits === 16 ? new Uint16Array(u.buffer) : u;
      const f = new Float32Array(p.n * q.s);
      for (let i = 0; i < p.n; i++) for (let c = 0; c < q.s; c++) f[i * q.s + c] = q.lo[c] + v[i * q.wide + c] * q.k[c];
      return new THREE.BufferAttribute(f, q.s);
    };
    const four = (b: [number, number], share: boolean) => {
      const u = new Uint8Array(p.n * 4);
      MeshoptDecoder.decodeVertexBuffer(u, p.n, 4, bytes(b));
      return new THREE.BufferAttribute(u, 4, share);
    };
    const idx = new Uint8Array(p.t * 12);
    MeshoptDecoder.decodeIndexBuffer(idx, p.t * 3, 4, bytes(p.idx));
    const geo = new THREE.BufferGeometry();
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(idx.buffer), 1));
    geo.setAttribute("position", floats(p.pos));
    geo.setAttribute("normal", floats(p.nor));
    if (p.uv) geo.setAttribute("uv", floats(p.uv));
    if (p.col) geo.setAttribute("color", floats(p.col));
    geo.setAttribute("skinIndex", four(p.si.b, false));
    geo.setAttribute("skinWeight", four(p.sw.b, true));
    const morphs: string[] = [];
    for (const [k, q] of Object.entries(p.attr ?? {})) {
      if (k.startsWith("m_")) morphs.push(k.slice(2));
      else if (!k.startsWith("n_")) geo.setAttribute(k, floats(q));
    }
    if (morphs.length) {
      const none = () => new THREE.BufferAttribute(new Float32Array(p.n * 3), 3);
      geo.morphAttributes.position = morphs.map((k) => floats(p.attr![`m_${k}`]));
      geo.morphAttributes.normal = morphs.map((k) => (p.attr![`n_${k}`] ? floats(p.attr![`n_${k}`]) : none()));
      geo.morphTargetsRelative = true;
    }
    parts[name] = { file: p, geo, morphs };
  }
  return { file, parts };
}

/** Her eyeball: a ball with the cornea's bulge at its front (centimetres, as its picture and its light are worked out). */
function eyeball(r: number) {
  const seg = 28;
  const ring = 22;
  const P: number[] = [];
  const N: number[] = [];
  const U: number[] = [];
  const I: number[] = [];
  const bul = (a: number) => r * (1 + 0.115 * Math.exp(-Math.pow(a / 19, 2.6)));
  for (let i = 0; i <= ring; i++) {
    const a = (i / ring) * 100;
    const q = (a * Math.PI) / 180;
    const b = bul(a);
    const db = (bul(a + 0.05) - bul(Math.max(a - 0.05, 0))) / (((a < 0.05 ? 0.05 + a : 0.1) * Math.PI) / 180);
    for (let j = 0; j <= seg; j++) {
      const p = (j / seg) * 2 * Math.PI;
      P.push(b * Math.sin(q) * Math.cos(p), b * Math.sin(q) * Math.sin(p), b * Math.cos(q));
      const nr = b * Math.sin(q) - db * Math.cos(q);
      const nz = b * Math.cos(q) + db * Math.sin(q);
      const l = Math.hypot(nr, nz);
      N.push((nr / l) * Math.cos(p), (nr / l) * Math.sin(p), nz / l);
      U.push(0.5 + ((0.5 * a) / 80) * Math.cos(p), 0.5 + ((0.5 * a) / 80) * Math.sin(p));
    }
  }
  for (let i = 0; i < ring; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j;
      const b = a + seg + 1;
      I.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  return g;
}

/** Herself: what every outfit shares, fetched once and kept while the page lives. */
export type Self = { fig: Fig; maps: Maps; tone: THREE.Color; eye: THREE.BufferGeometry | null };
export const asSelf = (fig: Fig, maps: Maps): Self => ({
  fig,
  maps,
  tone: new THREE.Color().setRGB(...(fig.file.tone ?? [0.62, 0.43, 0.34]), THREE.LinearSRGBColorSpace),
  eye: fig.file.eye ? eyeball(1.361) : null,
});
let self: Promise<Self> | null = null;
const PICTURES: Record<keyof Maps, boolean> = { face: true, back: true, mask: false, bump: false, smile: false, eye: true, lash: true, hair: false };
function herself(): Promise<Self> {
  self ??= (async () => {
    const load = new THREE.TextureLoader();
    const names = Object.keys(PICTURES) as (keyof Maps)[];
    const [raw, ...pics] = await Promise.all([fetchZipped(figFile("person")), ...names.map((n) => load.loadAsync(`${FIG_DIR}/${n}.webp?v=${MADE}`))]);
    names.forEach((n, i) => {
      pics[i].colorSpace = PICTURES[n] ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      pics[i].anisotropy = 8;
    });
    const fig = await readFig(raw);
    return asSelf(fig, Object.fromEntries(names.map((n, i) => [n, pics[i]])) as Maps);
  })().catch((e: unknown) => {
    self = null;
    throw e;
  });
  return self;
}

const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, "YXZ");

/** Her in an outfit, its file fetched (herself once for all of them). */
export async function loadFigure(outfit: string, tune?: (wear: FigFile) => void): Promise<Her> {
  const [me, wear] = await Promise.all([herself(), fetchZipped(figFile(outfit)).then(readFig)]);
  tune?.(wear.file);
  return dressed(me, wear, outfit);
}

/** Her in an outfit, from the files read (the tests make her without her pictures). */
export function dressed(me: Self, wear: Fig, outfit: string): Her {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  // her skeleton: every bone unturned at rest, where the dances expect it; then her hair's chains, from her head
  const { file } = wear;
  const bones = new Map<string, THREE.Bone>();
  const list: THREE.Bone[] = [];
  const inverse: THREE.Matrix4[] = [];
  const add = (name: string, at: V3, parent: THREE.Object3D, from: V3) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
    parent.add(b);
    bones.set(name, b);
    list.push(b);
    inverse.push(new THREE.Matrix4().makeTranslation(-at[0], -at[1], -at[2]));
    return b;
  };
  for (const n of file.bones) {
    const p = file.parent[n];
    add(n, file.rest[n], p ? bones.get(p)! : body, p ? file.rest[p] : [0, 0, 0]);
  }
  const chains = me.fig.file.hair?.chains ?? [];
  const head = bones.get("Head")!;
  for (const c of chains) {
    let up: THREE.Object3D = head;
    let from = file.rest.Head;
    for (const b of c) {
      up = add(b.name, b.at, up, from);
      from = b.at;
    }
  }
  const skeleton = new THREE.Skeleton(list, inverse);

  const dials: SkinDials = { smile: { value: 0 } };
  const own: (THREE.Material | THREE.BufferGeometry)[] = [];
  const faces: { mesh: THREE.SkinnedMesh; morphs: string[] }[] = [];
  const mats = new Map<string, THREE.Material>();
  const colours = COLOURS[outfit];
  // (`shaded`: a piece of cloth that says how open to the light each place of it is, in its corners' colours)
  const matOf = (name: string, shaded = false) => {
    const key = shaded ? `${name} shaded` : name;
    let m = mats.get(key);
    if (!m) {
      m = stuff(colours?.[name] ?? name, me.maps, me.tone, dials);
      if (shaded) m.vertexColors = true;
      mats.set(key, m);
      own.push(m);
    }
    return m;
  };
  const wearMesh = (name: string, p: Part, mat: THREE.Material, order = 0, casts = true) => {
    const m = new THREE.SkinnedMesh(p.geo, mat);
    m.name = name;
    m.bind(skeleton, new THREE.Matrix4());
    m.frustumCulled = false;
    m.castShadow = casts;
    m.receiveShadow = casts;
    m.renderOrder = order;
    body.add(m);
    if (p.morphs.length) faces.push({ mesh: m, morphs: p.morphs });
    return m;
  };
  for (const [name, p] of Object.entries(me.fig.parts)) {
    if (name === "hair" || name === "under") {
      const tone = new THREE.Vector3(0.0128, 0.0085, 0.0071);
      // (solid, then its soft edges over it; what's under the rest shows none)
      for (const pass of name === "hair" ? ([0, 1] as const) : ([0] as const)) {
        const mat = hairStuff(me.maps, pass, tone);
        own.push(mat);
        const m = wearMesh(name, p, mat, 6 + pass, true);
        m.castShadow = pass === 0;
        if (!pass) {
          const d = hairShadow(me.maps);
          own.push(d);
          m.customDepthMaterial = d;
        }
      }
    } else wearMesh(name, p, matOf(p.file.mat), name === "occ" ? 2 : name === "tear" ? 3 : name === "lash" ? 5 : 0, name === "face" || name === "back");
  }
  for (const [name, p] of Object.entries(wear.parts)) wearMesh(name, p, matOf(p.file.mat, name !== "body" && !!p.file.col));

  // her eyes, in her head
  const eyes: THREE.Mesh[] = [];
  const eyeFile = me.fig.file.eye;
  if (eyeFile && me.eye)
    for (const s of ["L", "R"] as const) {
      const m = new THREE.Mesh(me.eye, matOf("eye"));
      m.scale.setScalar(eyeFile.r / 1.361);
      m.position.set(eyeFile[s][0] - file.rest.Head[0], eyeFile[s][1] - file.rest.Head[1], eyeFile[s][2] - file.rest.Head[2]);
      m.receiveShadow = true;
      head.add(m);
      eyes.push(m);
    }

  // what of her clothes hangs as cloth, her skirt first, in the dance's own place (she's kept in her canvas's middle: where the
  // dance takes her counts)
  const sewn: { bone: THREE.Bone; inv: THREE.Matrix4 }[] = list.map((bone, i) => ({ bone, inv: inverse[i] }));
  const one = new THREE.Vector3(1, 1, 1);
  const hang = (d: SkirtData, sew: { i: number[]; w: number[] }, layers: Layer[], anchor: string, on: RegExp, along: [string, string, number, number, number][]) => {
    const shapes = file.shapes!.filter((s) => on.test(s.bone));
    const cloth = new Cloth(d, shapes, anchor, on);
    // (where what it hangs from is at rest: it was made on it there)
    cloth.bone(anchor, new THREE.Matrix4().makeTranslation(...file.rest[anchor]).elements);
    const skirt = anchor === "Hips";
    if (skirt) cloth.balls.push(...["LeftHand", "RightHand"].map(() => ({ x: 0, y: 9, z: 0, r: 0.045 })));
    const rests = along.flatMap(([a, b, n, r0, r1]) =>
      Array.from({ length: n }, (_, i) => {
        const t = (i + 0.5) / n;
        const ball = { x: 0, y: 9, z: 0, r: r0 + (r1 - r0) * t };
        cloth.balls.push(ball);
        return { a: bones.get(a)!, b: bones.get(b)!, t, ball };
      }),
    );
    const sheets = layers.map((l, nth) => {
      const drape = new Drape(d, l.k?.[0] ?? 2, l.k?.[1] ?? 2, l.to);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(drape.pos, 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute("normal", new THREE.BufferAttribute(drape.nor, 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute("uv", new THREE.BufferAttribute(drape.uv, 2));
      g.setIndex(new THREE.BufferAttribute(drape.index, 1));
      own.push(g);
      const mesh = new THREE.Mesh(g, matOf(l.mat));
      mesh.name = "skirt";
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      // (what you see through is drawn after what's under it: told, or three.js goes by where each sheet happened to be made)
      mesh.renderOrder = (mesh.material as THREE.Material).transparent ? 1 + nth + (skirt ? 0 : 3) : 0;
      // (a sleeve fallen flat: its two sides lie in one place, and each hid the other in little teeth)
      if (!skirt) (mesh.material as THREE.Material).depthWrite = false;
      root.add(mesh);
      return { drape, mesh, off: l.off };
    });
    const home = d.at.slice(0, d.nu * d.sewn * 3).map((x) => x / 1000);
    // its sewn rows go with her
    const sewOn = () => {
      const at = root.position;
      const n = d.nu * d.sewn;
      const { i: si, w: sw } = sew;
      for (let k = 0; k < n; k++) {
        _w.set(0, 0, 0);
        for (let c = 0; c < 4; c++) {
          const w = sw[k * 4 + c];
          if (!w) continue;
          const { bone, inv } = sewn[si[k * 4 + c]];
          _v.set(home[k * 3], home[k * 3 + 1], home[k * 3 + 2]).applyMatrix4(inv).applyMatrix4(bone.matrixWorld);
          _w.addScaledVector(_v, w);
        }
        cloth.sew(k, _w.x - at.x, _w.y - at.y, _w.z - at.z);
      }
    };
    const names = [...new Set([...shapes.map((s) => s.bone), "Hips", anchor])];
    const placed = names.map((n) => ({ bone: n, rest: new THREE.Vector3(...file.rest[n]).sub(new THREE.Vector3(...file.rest.Hips)), p: new THREE.Vector3(), q: new THREE.Quaternion() }));
    const put = () => {
      const at = root.position;
      for (const { a, b, t, ball } of rests) {
        a.getWorldPosition(_v).lerp(b.getWorldPosition(_w), t).sub(at);
        Object.assign(ball, { x: _v.x, y: _v.y, z: _v.z });
      }
      if (skirt)
        ["LeftHandMiddle1", "RightHandMiddle1"].forEach((b, i) => {
          bones.get(b)!.getWorldPosition(_v).sub(at);
          Object.assign(cloth.balls[i], { x: _v.x, y: _v.y, z: _v.z });
        });
    };
    // (new on her, or she was away: it hangs as it does when she stands, then her legs go to where the dance has them)
    let fresh = true;
    const putOn = () => {
      const at = root.position;
      for (const s of placed) bones.get(s.bone)!.matrixWorld.decompose(s.p, s.q, _w);
      const hips = placed.find((s) => s.bone === "Hips")!;
      if (!skirt) put();
      const steps = 20;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        for (const s of placed) {
          _v.copy(s.rest).applyQuaternion(hips.q).add(hips.p).lerp(s.p, t).sub(at);
          cloth.bone(s.bone, _m.compose(_v, _q.copy(hips.q).slerp(s.q, t), one).elements);
        }
        sewOn();
        if (k) cloth.step(1 / 60);
        else cloth.hang();
      }
    };
    return {
      cloth,
      fresh: () => (fresh = true),
      move(dt: number) {
        const at = root.position;
        if (fresh || dt > 0.4) {
          fresh = false;
          putOn();
        }
        for (const s of placed) {
          _m.copy(bones.get(s.bone)!.matrixWorld);
          _m.elements[12] -= at.x;
          _m.elements[13] -= at.y;
          _m.elements[14] -= at.z;
          cloth.bone(s.bone, _m.elements);
        }
        sewOn();
        put();
        cloth.step(dt);
        _q.copy(root.quaternion).invert();
        for (const s of sheets) {
          s.drape.draw(cloth.x, s.off);
          s.mesh.quaternion.copy(_q);
          s.mesh.geometry.attributes.position.needsUpdate = true;
          s.mesh.geometry.attributes.normal.needsUpdate = true;
        }
      },
    };
  };
  const hung: ReturnType<typeof hang>[] = [];
  if (file.skirt && file.shapes && file.sew) hung.push(hang(file.skirt, file.sew, file.layers ?? [{ mat: "sequin", off: 0, to: 1 }], "Hips", /Hips|Leg|Foot/, []));
  if (file.shapes) for (const m of file.more ?? []) hung.push(hang(m.cloth, m.sew, m.layers, m.anchor, new RegExp(m.on), m.along));
  const cloth = file.skirt ? hung[0]?.cloth : undefined;

  const locks = me.fig.file.hair;
  const springs = locks ? makeSprings(locks.chains, locks.off, bones, file.rest, new Field(locks.on)) : null;
  // (she's kept in her canvas's middle while the dance takes her about: her hair feels where the dance takes her)
  const was = root.position.clone();
  const moves = danceMoves(body, bones.get("Hips")!.position.clone(), (d) => {
    softJoin(d, file.rest);
    easeShoulders(d, file.rest);
  });
  const rolls = makeRolls(bones, file.rest);

  const say = (name: string, k: number) => {
    for (const f of faces) {
      const i = f.morphs.indexOf(name);
      if (i >= 0) f.mesh.morphTargetInfluences![i] = k;
    }
  };
  // her fingers (the dances have none: a hand was one stiff piece): easy at her side, opening as she lifts or reaches, each
  // a little after the one before it, never quite still
  const hands = (["Left", "Right"] as const).map((s) => ({
    hand: bones.get(`${s}Hand`)!,
    arm: bones.get(`${s}Arm`)!,
    joints: Object.entries(file.curls ?? {}).filter(([k]) => k.startsWith(s) && bones.has(k)).map(([k, a]) => ({ bone: bones.get(k)!, axis: new THREE.Vector3(...a), f: ["Thumb", "Index", "Middle", "Ring", "Pinky"].findIndex((x) => k.includes(x)), j: Number(k.at(-1)) - 1 })),
    open: [0.3, 0.3, 0.3, 0.3, 0.3],
    // (which way they go when they bend: across the way they point)
    was: null as THREE.Vector3 | null,
    trail: 0,
  }));
  const _go = new THREE.Vector3();
  const _bend = new THREE.Vector3();
  const _long = new THREE.Vector3();
  let life = 0;
  const fingers = (dt: number) => {
    life += dt;
    hands.forEach((h, side) => {
      const y = h.hand.getWorldPosition(_v).y - h.arm.getWorldPosition(_w).y;
      const reach = _v.distanceTo(_w) / 0.43;
      const want = Math.max(0, Math.min(1, 0.32 + y * 1.5 + (reach - 0.8) * 1.1));
      for (let f = 0; f < 5; f++) h.open[f] += (want - h.open[f]) * (1 - Math.exp(-dt * (9 - f * 1.1)));
      // they trail behind the hand: it rises, they hang; it stops, they catch up (from how fast the hand goes the way they'd bend)
      const mid = h.joints.find((k) => k.f === 2 && k.j === 0);
      if (mid && dt > 0) {
        h.hand.getWorldPosition(_v).sub(root.position);
        if (h.was) {
          _go.subVectors(_v, h.was).divideScalar(dt);
          _bend.copy(mid.axis).transformDirection(mid.bone.matrixWorld);
          _long.setFromMatrixPosition(mid.bone.matrixWorld).sub(_w.setFromMatrixPosition(h.hand.matrixWorld)).normalize();
          const fast = _go.dot(_bend.cross(_long));
          h.trail += (Math.max(-0.17, Math.min(0.2, -0.13 * fast)) - h.trail) * (1 - Math.exp(-dt * 11));
        }
        (h.was ??= new THREE.Vector3()).copy(_v);
      }
      for (const k of h.joints) {
        const o = h.open[k.f];
        const drift = 0.05 * Math.sin(life * 1.9 + k.f * 0.75 + side * 2.1);
        // (closed: more at the little finger; open: long, never bent back, the middle and ring fingers a little under the others, as a dancer holds them)
        const shut = k.f === 0 ? [0.04, 0.06, 0.1][k.j] : [0.14, 0.2, 0.12][k.j] * (0.7 + 0.14 * k.f);
        const wide = k.f === 0 ? [0.05, 0.06, 0.04][k.j] : [[-0.1, -0.02, 0], [0.12, 0.05, 0.02], [0.1, 0.06, 0.03], [-0.04, 0.02, 0.02]][k.f - 1][k.j];
        k.bone.quaternion.setFromAxisAngle(k.axis, shut + (wide - shut) * o + drift * (k.j === 0 ? 1 : 0.6) + h.trail * (k.f === 0 ? 0.25 : [1, 0.8, 0.45][k.j] * (0.85 + 0.08 * k.f)));
      }
    });
  };

  // her lids: a blink, or her eyes looking down; else a touch wider open than at rest, so her eyes read across a room (more
  // when she smiles, which narrows them)
  let lids = 0;
  let glance = 0;
  let wide = 0.02;
  const setLids = () => {
    const l = Math.max(lids, glance);
    const v = l - wide * Math.max(0, 1 - l * 3);
    say("blinkL", v);
    say("blinkR", v);
  };
  return {
    root,
    outfit,
    eyes: eyeFile ? eyeFile.L[1] : 1.6,
    shapes: file.shapes,
    skirt: cloth?.x,
    cloths: hung.filter((h) => h.cloth !== cloth).map((h) => h.cloth.x),
    ...moves,
    swing: (dt) => {
      rolls();
      root.updateMatrixWorld(true);
      if (!moves.fingers()) fingers(Math.min(dt, 0.1));
      springs?.shift(_v.subVectors(root.position, was));
      was.copy(root.position);
      springs?.update(root, dt);
      for (const h of hung) h.move(dt);
    },
    face: (smile, brows) => {
      // a closed smile first, then her teeth
      const soft = Math.min(1, smile * 1.25) * (1 - Math.max(0, smile - 0.6) * 1.6);
      const big = Math.max(0, smile - 0.45) / 0.55;
      say("soft", soft);
      say("smile", big);
      say("cheek", smile * 0.16);
      wide = 0.02 + 0.04 * smile;
      say("browUp", brows);
      dials.smile.value = big;
    },
    blink: (k) => {
      lids = k;
      setLids();
    },
    air: (wind) => {
      springs?.air(wind);
      for (const h of hung) h.cloth.wind = wind;
    },
    look: (world, off = [0, 0]) => {
      // her eyes turn in her head to whoever she looks at, as far as eyes go; her lids go with them
      head.updateWorldMatrix(true, false);
      for (const e of eyes) {
        const p = head.worldToLocal(_v.copy(world)).sub(e.position).normalize();
        _e.set(Math.max(-0.2, Math.min(0.14, -Math.asin(p.y) - off[1])), Math.max(-0.46, Math.min(0.46, Math.atan2(p.x, p.z) + off[0])), 0);
        e.quaternion.setFromEuler(_e);
      }
      glance = Math.max(0, _e.x - 0.03) * 0.5;
      setLids();
    },
    easy: () => hung.forEach((h) => h.cloth.easy()),
    still: () => {
      springs?.reset();
      hung.forEach((h) => h.fresh());
    },
    dispose: () => {
      moves.stop();
      skeleton.dispose();
      for (const o of own) o.dispose();
      for (const p of Object.values(wear.parts)) p.geo.dispose();
    },
  };
}
