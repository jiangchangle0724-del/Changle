/**
 * 国王游戏 · tonight's people: each a 骰子团子 (the site's mascot) in a colour of their own, with the
 * first letter of their name on the forehead, something of their own on the head, and a face that
 * says what they think of all this. One tall is one unit, feet at 0, facing +z.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Wear } from "../who";
import { FACE_BOX, FACE_REPEAT, faceSheet, faceUv, type Mood } from "./faces";
import { canvasTexture, FACE, slab, type Kit } from "./kit";
import { SLIP, type Slip } from "./props";
import { clamp, ease, hash, mix, Spring } from "./spring";

const A = 0.5;
const B = 0.475;
const C = 0.44;
const CY = 0.525;
/** how square: 2 is a ball, higher a cube with soft corners */
const N = 3.7;

/** How far forward the body reaches at a place on its front. */
function frontAt(x: number, y: number) {
  const v = (y - CY) / B;
  const k = 1 + 0.06 * (0.5 - (v + 1) / 2);
  const u = Math.abs(x / (A * k)) ** N + Math.abs(v) ** N;
  return u >= 1 ? 0 : C * k * (1 - u) ** (1 / N);
}

function bodyGeometry() {
  const g = new THREE.BoxGeometry(2, 2, 2, 16, 16, 16);
  const p = g.attributes.position as THREE.BufferAttribute;
  const n = g.attributes.normal as THREE.BufferAttribute;
  const d = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i);
    // spread the cube's points evenly over a ball first
    const { x, y, z } = d;
    d.set(x * Math.sqrt(1 - (y * y) / 2 - (z * z) / 2 + (y * y * z * z) / 3), y * Math.sqrt(1 - (z * z) / 2 - (x * x) / 2 + (z * z * x * x) / 3), z * Math.sqrt(1 - (x * x) / 2 - (y * y) / 2 + (x * x * y * y) / 3)).normalize();
    const r = (Math.abs(d.x / A) ** N + Math.abs(d.y / B) ** N + Math.abs(d.z / C) ** N) ** (-1 / N);
    d.multiplyScalar(r);
    const nx = Math.sign(d.x) * Math.abs(d.x / A) ** (N - 1) / A;
    const ny = Math.sign(d.y) * Math.abs(d.y / B) ** (N - 1) / B;
    const nz = Math.sign(d.z) * Math.abs(d.z / C) ** (N - 1) / C;
    const l = Math.hypot(nx, ny, nz) || 1;
    // a little wider at the foot, like dough set down
    const k = 1 + 0.06 * (0.5 - (d.y / B + 1) / 2);
    p.setXYZ(i, d.x * k, d.y + CY, d.z * k);
    n.setXYZ(i, nx / l, ny / l, nz / l);
  }
  return g;
}

/** The patch of the front the face is printed on, following the body. */
function faceGeometry() {
  const g = new THREE.PlaneGeometry(FACE_BOX.w, FACE_BOX.h, 24, 12);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i) + FACE_BOX.y0 + FACE_BOX.h / 2;
    p.setXYZ(i, x, y, frontAt(x, y) + 0.004);
  }
  g.computeVertexNormals();
  return g;
}

/** One solid thing out of several shapes, each in its own colour. */
type Bit = [g: THREE.BufferGeometry, color: number, at?: [number, number, number], size?: number | [number, number, number], turn?: [number, number, number]];
function build(bits: Bit[]) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  const parts = bits.map(([g, color, at = [0, 0, 0], size = 1, turn = [0, 0, 0]]) => {
    const own = g.index ? g.toNonIndexed() : g.clone();
    own.deleteAttribute("uv");
    own.deleteAttribute("uv1");
    own.applyMatrix4(m.compose(new THREE.Vector3(...at), q.setFromEuler(new THREE.Euler(...turn)), typeof size === "number" ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size)));
    col.set(color);
    const c = new Float32Array(own.attributes.position.count * 3);
    for (let i = 0; i < c.length; i += 3) c.set([col.r, col.g, col.b], i);
    own.setAttribute("color", new THREE.BufferAttribute(c, 3));
    return own;
  });
  const out = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return out;
}


function wearables() {
  const ball = new THREE.SphereGeometry(0.5, 18, 12);
  const cone = new THREE.ConeGeometry(0.5, 1, 20);
  const drum = new THREE.CylinderGeometry(0.5, 0.5, 1, 28);
  const ring = new THREE.TorusGeometry(0.5, 0.1, 8, 28);
  const dome = new THREE.SphereGeometry(0.5, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const pole = new THREE.CapsuleGeometry(0.5, 1, 6, 16);
  const arc = new THREE.TorusGeometry(0.57, 0.042, 10, 34, Math.PI);
  const star = (() => {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.24 : 0.5;
      const a = Math.PI / 2 + (i * Math.PI) / 5;
      if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    s.closePath();
    return slab(s, 0.2, 0.05, 4, 3);
  })();
  const zap = (() => {
    const s = new THREE.Shape();
    s.moveTo(0.1, 0.5);
    s.lineTo(-0.28, -0.04);
    s.lineTo(-0.02, -0.04);
    s.lineTo(-0.12, -0.5);
    s.lineTo(0.28, 0.08);
    s.lineTo(0.02, 0.08);
    s.closePath();
    return slab(s, 0.2, 0.05, 4, 3);
  })();
  const H = Math.PI / 2;
  const out: Record<Wear | "minister", THREE.BufferGeometry> = {
    bow: build([
      [ball, 0xffffff, [0.075, 0.105, 0.15], [0.29, 0.21, 0.15], [0, 0, 0.42]],
      [ball, 0xffffff, [0.335, 0.055, 0.15], [0.29, 0.21, 0.15], [0, 0, -0.62]],
      [ball, 0xffc24a, [0.205, 0.055, 0.19], 0.135],
    ]),
    cat: build([
      [cone, 0x2c2955, [-0.29, 0.03, 0], [0.33, 0.34, 0.2], [0, 0, 0.26]],
      [cone, 0x2c2955, [0.29, 0.03, 0], [0.33, 0.34, 0.2], [0, 0, -0.26]],
      [cone, 0xff8fb8, [-0.285, 0.02, 0.05], [0.2, 0.23, 0.13], [0, 0, 0.26]],
      [cone, 0xff8fb8, [0.285, 0.02, 0.05], [0.2, 0.23, 0.13], [0, 0, -0.26]],
    ]),
    bunny: build([
      [pole, 0xf7f5ff, [-0.17, 0.2, 0], [0.17, 0.24, 0.13], [0, 0, 0.16]],
      [pole, 0xf7f5ff, [0.18, 0.18, 0], [0.17, 0.24, 0.13], [0, 0, -0.3]],
      [pole, 0xff9cc5, [-0.17, 0.2, 0.045], [0.09, 0.18, 0.07], [0, 0, 0.16]],
      [pole, 0xff9cc5, [0.18, 0.18, 0.045], [0.09, 0.18, 0.07], [0, 0, -0.3]],
    ]),
    sprout: build([
      [drum, 0x4bbf3a, [0, 0.08, 0], [0.045, 0.2, 0.045]],
      [ball, 0x6fd13c, [-0.125, 0.21, 0], [0.29, 0.09, 0.17], [0, 0, -0.42]],
      [ball, 0x7fe04a, [0.125, 0.21, 0], [0.29, 0.09, 0.17], [0, 0, 0.42]],
    ]),
    beanie: build([
      [dome, 0x4a3fd1, [0, -0.04, -0.02], [0.92, 0.66, 0.84]],
      [ring, 0xf7f5ff, [0, -0.03, -0.02], [0.86, 0.78, 0.9], [H, 0, 0]],
      [ball, 0xf7f5ff, [0, 0.33, -0.02], 0.2],
    ]),
    phones: build([
      [arc, 0x231f3a, [0, -0.42, 0], [1, 1, 1.5]],
      [drum, 0x231f3a, [-0.565, -0.43, 0], [0.36, 0.13, 0.36], [0, 0, H]],
      [drum, 0x231f3a, [0.565, -0.43, 0], [0.36, 0.13, 0.36], [0, 0, H]],
      [ring, 0xff5fa2, [-0.635, -0.43, 0], 0.21, [0, H, 0]],
      [ring, 0xff5fa2, [0.635, -0.43, 0], 0.21, [0, H, 0]],
    ]),
    party: build([
      [cone, 0xb072ff, [0.08, 0.2, 0], [0.42, 0.5, 0.42], [0, 0, -0.14]],
      [ring, 0xf5df3b, [0.066, 0.09, 0], [0.32, 0.32, 0.34], [H, 0.14, 0]],
      [ring, 0xff5fa2, [0.09, 0.24, 0], [0.19, 0.19, 0.3], [H, 0.14, 0]],
      [ball, 0xf5df3b, [0.12, 0.46, 0], 0.14],
    ]),
    flower: build([
      ...[0, 1, 2, 3, 4].map((i): Bit => [ball, 0xffffff, [-0.24 + Math.cos((i * 2 * Math.PI) / 5) * 0.1, 0.04 + Math.sin((i * 2 * Math.PI) / 5) * 0.1, 0.24], [0.15, 0.15, 0.08]]),
      [ball, 0xffc93d, [-0.24, 0.04, 0.28], [0.11, 0.11, 0.08]],
    ]),
    bolt: build([
      [drum, 0x3a3560, [0, 0.08, 0], [0.03, 0.22, 0.03]],
      [zap, 0xf5df3b, [0, 0.33, 0], 0.38],
    ]),
    bun: build([
      [ball, 0x3a2358, [-0.27, 0.06, 0], 0.27],
      [ball, 0x3a2358, [0.27, 0.06, 0], 0.27],
      [ring, 0xff5fa2, [-0.24, -0.02, 0], [0.2, 0.2, 0.3], [H, 0.5, 0]],
      [ring, 0xff5fa2, [0.24, -0.02, 0], [0.2, 0.2, 0.3], [H, -0.5, 0]],
    ]),
    antenna: build([
      [drum, 0x3a3560, [0, 0.1, 0], [0.028, 0.26, 0.028]],
      [star, 0xffc93d, [0, 0.36, 0], 0.3],
    ]),
    leaf: build([
      [drum, 0x8a5a34, [0, 0.05, 0], [0.04, 0.16, 0.04], [0, 0, 0.12]],
      [ball, 0x4be38f, [0.13, 0.15, 0], [0.34, 0.07, 0.2], [0, 0, 0.3]],
    ]),
    egg: build([
      [ball, 0xffffff, [0, 0, 0.02], [0.72, 0.1, 0.6]],
      [ball, 0xffffff, [0.2, -0.01, 0.12], [0.4, 0.09, 0.36]],
      [ball, 0xffb52e, [0, 0.05, 0.02], [0.3, 0.2, 0.3]],
    ]),
    horns: build([
      [cone, 0xff4d6d, [-0.24, 0.06, 0.06], [0.16, 0.27, 0.16], [0, 0, 0.32]],
      [cone, 0xff4d6d, [0.24, 0.06, 0.06], [0.16, 0.27, 0.16], [0, 0, -0.32]],
    ]),
    cherry: build([
      [drum, 0x4bbf3a, [-0.05, 0.16, 0], [0.028, 0.24, 0.028], [0, 0, -0.42]],
      [drum, 0x4bbf3a, [0.08, 0.16, 0], [0.028, 0.24, 0.028], [0, 0, 0.36]],
      [ball, 0xe8304a, [-0.11, 0.03, 0.05], 0.2],
      [ball, 0xe8304a, [0.13, 0.03, 0.05], 0.2],
    ]),
    // the rest of what a guest at an online table can choose (shared/looks.ts)
    chef: build([
      [drum, 0xffffff, [0, 0.06, -0.02], [0.62, 0.2, 0.58]],
      [ball, 0xffffff, [-0.17, 0.24, 0], [0.38, 0.34, 0.4]],
      [ball, 0xffffff, [0.17, 0.24, 0], [0.38, 0.34, 0.4]],
      [ball, 0xffffff, [0, 0.29, 0.08], [0.4, 0.36, 0.38]],
      [ball, 0xf1edff, [0, 0.27, -0.13], [0.4, 0.34, 0.34]],
      [ring, 0xff5fa2, [0, 0.0, -0.02], [0.6, 0.56, 0.42], [H, 0, 0]],
    ]),
    steamer: build([
      [drum, 0xd9a866, [0, 0.03, -0.02], [0.76, 0.2, 0.68]],
      [ring, 0xa86f34, [0, -0.05, -0.02], [0.75, 0.67, 0.4], [H, 0, 0]],
      [ring, 0xa86f34, [0, 0.13, -0.02], [0.75, 0.67, 0.46], [H, 0, 0]],
      [dome, 0xeccb90, [0, 0.13, -0.02], [0.7, 0.26, 0.62]],
      [ball, 0xa86f34, [0, 0.28, -0.02], 0.1],
    ]),
    shades: build([
      [drum, 0x0b0918, [-0.2, 0.0, 0.32], [0.33, 0.06, 0.27], [1.22, 0, 0]],
      [drum, 0x0b0918, [0.2, 0.0, 0.32], [0.33, 0.06, 0.27], [1.22, 0, 0]],
      [drum, 0xffc24a, [0, 0.03, 0.33], [0.04, 0.16, 0.04], [0, 0, H]],
      [ball, 0xbfe6ff, [-0.26, 0.035, 0.355], [0.1, 0.02, 0.05], [1.22, 0, 0.5]],
      [ball, 0xbfe6ff, [0.14, 0.035, 0.355], [0.1, 0.02, 0.05], [1.22, 0, 0.5]],
    ]),
    halo: build([[ring, 0xffe27a, [0, 0.24, -0.02], [0.66, 0.58, 0.62], [H + 0.16, 0, 0]]]),
    santa: build([
      [cone, 0xe02440, [0.05, 0.23, -0.02], [0.62, 0.54, 0.58], [0, 0, -0.2]],
      [ring, 0xffffff, [0, -0.01, -0.02], [0.72, 0.66, 0.95], [H, 0, 0]],
      [ball, 0xffffff, [0.17, 0.49, -0.02], 0.18],
    ]),
    ram: build([
      [ball, 0xfff6e6, [-0.13, 0.03, 0.12], [0.3, 0.2, 0.28]],
      [ball, 0xfff6e6, [0.13, 0.03, 0.12], [0.3, 0.2, 0.28]],
      [ball, 0xfff6e6, [0, 0.08, 0.02], [0.34, 0.24, 0.34]],
      [ring, 0xd9a35c, [-0.45, -0.09, 0.08], [0.34, 0.34, 0.95], [0, 0.42, 0]],
      [ring, 0xd9a35c, [0.45, -0.09, 0.08], [0.34, 0.34, 0.95], [0, -0.42, 0]],
      [ball, 0xf2cf95, [-0.44, -0.09, 0.09], 0.12],
      [ball, 0xf2cf95, [0.44, -0.09, 0.09], 0.12],
    ]),
    // 乌纱帽: what every minister at court wears, a wing out to each side
    minister: build([
      [dome, 0x17142e, [0, -0.1, 0], [0.92, 0.56, 0.84]],
      [drum, 0x17142e, [0, -0.09, 0], [0.95, 0.14, 0.87]],
      [dome, 0x17142e, [0, 0.03, -0.13], [0.62, 0.62, 0.42]],
      [ring, 0xffc24a, [0, -0.13, 0], [0.945, 0.865, 0.42], [H, 0, 0]],
      [ball, 0xff5fa2, [0, -0.02, 0.425], [0.12, 0.12, 0.07]],
    ]),
  };
  for (const g of [ball, cone, drum, ring, dome, pole, arc, star, zap]) g.dispose();
  return out;
}

export type Folk = ReturnType<typeof makeFolk>;

/** What they all share: one set of shapes and one sheet of faces for the whole court. */
export function makeFolk(kit: Kit) {
  const { keep } = kit;
  const wears = wearables();
  Object.values(wears).forEach(keep);
  const wing = keep(
    (() => {
      const g = slab(new THREE.Shape(new THREE.EllipseCurve(0.17, 0, 0.17, 0.062, 0, Math.PI * 2, false, 0).getPoints(24)), 0.03, 0.012, 4, 3);
      return g;
    })(),
  );
  const arm = keep(new THREE.CapsuleGeometry(0.078, 0.2, 5, 12));
  arm.translate(0, 0.13, 0);
  const foot = new THREE.SphereGeometry(0.15, 16, 10);
  const feet = keep(
    mergeGeometries(
      [-1, 1].map((s) => {
        const f = foot.clone();
        f.scale(1, 0.62, 1.26);
        f.translate(0.21 * s, 0.062, 0.09);
        return f;
      }),
    ),
  );
  foot.dispose();
  const pip = keep(new THREE.CircleGeometry(0.098, 30));
  return {
    kit,
    body: keep(bodyGeometry()),
    face: keep(faceGeometry()),
    sheet: keep(faceSheet()),
    arm,
    feet,
    pip,
    wing,
    wears,
    hat: keep(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.2 })),
    wingMat: kit.std(0x17142e, { roughness: 0.4 }),
    /** the slip in someone's hand, too small to need its picture */
    stick: keep(
      build([
        [new THREE.BoxGeometry(1, 1, 1), 0xffe3b0, [0, 0.13, 0], [0.15, 0.36, 0.035]],
        [new THREE.BoxGeometry(1, 1, 1), 0xd8193f, [0, 0.4, 0], [0.152, 0.24, 0.037]],
        [new THREE.BoxGeometry(1, 1, 1), 0xffc24a, [0, 0.285, 0], [0.156, 0.03, 0.041]],
      ]),
    ),
  };
}

const GLOW = 0.5;

/** What someone's doing with themselves. */
export type Act = "stand" | "eager" | "gaze" | "scared" | "cheer" | "hail" | "bow" | "dance" | "command" | "sit" | "sulk" | "duel" | "clap";

/** How they carry themselves at one moment. */
type Carry = { y: number; squash: number; lean: number; nod: number; turn: number; left: number; right: number; x: number };
const REST: Carry = { y: 0, squash: 0, lean: 0, nod: 0, turn: 0, left: 0.06, right: 0.06, x: 0 };

/** The way from one place to another, in hops. */
type Way = { from: THREE.Vector3; to: THREE.Vector3; hops: number; high: number; at: number; long: number; done?: () => void; landed: number };

export type Person = ReturnType<typeof makePerson>;

export function makePerson(folk: Folk, id: string, k: number, wear: Wear) {
  const { kit } = folk;
  const root = new THREE.Group();
  root.name = id;
  // (what squashes and leans is inside: the root only stands where it's put)
  const all = new THREE.Group();
  const trunk = new THREE.Group();
  root.add(all);
  all.add(trunk);
  const skin = new THREE.MeshPhysicalMaterial({ roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.16 });
  const print = new THREE.MeshBasicMaterial({ map: folk.sheet.clone(), transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1 });
  print.map!.repeat.set(...FACE_REPEAT);
  /** a glow of their own (the lamps being off somewhere else) */
  const glow = new Spring(0, 0, 1.4, 1);
  const shine = () => skin.emissive.copy(skin.color).multiplyScalar(away ? 0.02 : 0.14 + glow.x * GLOW);
  const part = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = trunk) => {
    const o = new THREE.Mesh(g, m);
    to.add(o);
    return o;
  };
  part(folk.body, skin);
  const mask = part(folk.face, print);
  mask.renderOrder = 2;
  part(folk.feet, kit.mat.white, all);
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group();
    a.position.set(0.485 * s, 0.43, 0.05);
    part(folk.arm, skin, a);
    trunk.add(a);
    return a;
  });
  // the forehead: whose they are, by a letter of the name
  const badgeMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const badge = part(folk.pip, badgeMat);
  const by = 0.79;
  badge.position.set(0, by, frontAt(0, by) + 0.012);
  badge.rotation.x = -0.42;
  badge.renderOrder = 2;
  // on the head
  const top = new THREE.Group();
  top.position.y = 0.985;
  trunk.add(top);
  const own = part(folk.wears[wear], folk.hat, top);
  own.name = "hat";
  const court = new THREE.Group();
  part(folk.wears.minister, folk.hat, court);
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group();
    w.position.set(0.42 * s, -0.06, -0.12);
    const m = part(folk.wing, folk.wingMat, w);
    m.scale.x = s;
    court.add(w);
    return w;
  });
  court.visible = false;
  top.add(court);
  // a slip in the hand, and the one held up for everyone to read
  const stick = part(folk.stick, folk.hat, arms[1]);
  stick.position.set(0.02, 0.27, 0.05);
  stick.visible = false;
  const sign = new THREE.Group();
  root.add(sign);
  let card: Slip | null = null;
  const signUp = new Spring(0, 0, 3.4, 0.58);
  const got = new Spring(0, 0, 4.4, 0.5);
  const shadow = new THREE.Mesh(kit.flat, kit.shade);
  shadow.renderOrder = 1;
  root.add(shadow);

  const seed = hash(k * 3.1 + 1);
  const hatPop = new Spring(1, 1, 4.2, 0.42);
  const wingAt = new Spring(0, 0, 3.4, 0.22);
  const yaw = new Spring(0, 0, 2.6, 0.9);
  const tall = new Spring(1, 1, 3.4, 0.7);
  const hands = [new Spring(0.06, 0.06, 4.6, 0.72), new Spring(0.06, 0.06, 4.6, 0.72)];
  const thump = new Spring(0, 0, 5, 0.32);
  let act: Act = "stand";
  let since = 0;
  let mood: Mood = "idle";
  let shown: Mood | null = null;
  let way: Way | null = null;
  let next: (() => void) | null = null;
  let away = false;
  let kingly = false;
  let hatOn: "own" | "court" | "none" = "own";
  let lastY = 0;
  let lastV = 0;
  const color = new THREE.Color();
  const grey = new THREE.Color(0x4b4759);

  const paint = (m: Mood) => {
    if (m === shown) return;
    shown = m;
    print.map!.offset.set(...faceUv(m));
  };
  const dress = () => {
    own.visible = hatOn === "own";
    court.visible = hatOn === "court";
  };

  return {
    id,
    k,
    root,
    trunk,
    top,
    arms,
    /** where the hand is, for what it holds */
    hand: arms[1],
    lit(on: boolean) {
      glow.to = on ? 1 : 0;
    },
    /** eyes open for a photograph (the next frame blinks on) */
    look() {
      paint(away ? "sleepy" : mood);
    },
    set(letter: string, hex: string, gone: boolean) {
      color.set(hex);
      away = gone;
      skin.color.copy(color);
      if (gone) skin.color.lerp(grey, 0.72);
      shine();
      badgeMat.map?.dispose();
      badgeMat.map = initial(letter);
      badgeMat.needsUpdate = true;
    },
    color,
    at: (x: number, y: number, z: number) => {
      way = null;
      next = null;
      root.position.set(x, y, z);
    },
    get going() {
      return !!way;
    },
    /** Hop over there: `high` how high each hop goes, `wait` seconds first. */
    go(x: number, y: number, z: number, o: { high?: number; hops?: number; wait?: number; quick?: number; done?: () => void } = {}) {
      const to = new THREE.Vector3(x, y, z);
      const from = root.position.clone();
      const far = from.distanceTo(to);
      if (far < 0.02) {
        way = null;
        o.done?.();
        return;
      }
      const hops = o.hops ?? Math.max(1, Math.round(far / 1.25));
      way = { from, to, hops, high: o.high ?? clamp(0.34 + far * 0.05, 0.3, 0.7), at: -(o.wait ?? 0), long: hops * (0.3 / (o.quick ?? 1)), done: o.done, landed: 0 };
    },
    /** turned this way (radians; 0 looks out at the room) */
    turn(to: number, now = false) {
      // the short way round
      let d = (to - yaw.x) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      if (now) yaw.set(to);
      else yaw.to = yaw.x + d;
    },
    lookAt(x: number, z: number) {
      const p = way ? way.to : root.position;
      this.turn(Math.atan2(x - p.x, z - p.z));
    },
    act(a: Act, m?: Mood) {
      if (a !== act) since = 0;
      act = a;
      mood = m ?? MOOD[a];
    },
    get doing() {
      return act;
    },
    feel(m: Mood) {
      mood = m;
    },
    /** a jolt: something landed near or on it */
    bump(k = 1) {
      thump.v += 7 * k;
    },
    grow(to: number, now = false) {
      if (now) tall.set(to);
      else tall.to = to;
    },
    hat(h: "own" | "court" | "none", now = false) {
      if (h === hatOn) return;
      hatOn = h;
      dress();
      if (!now) {
        hatPop.x = 0.2;
        hatPop.v = 6;
      }
    },
    crowned(on: boolean) {
      kingly = on;
    },
    /** a slip of their own in the hand */
    holds(on: boolean) {
      if (on && !stick.visible) got.set(0.2);
      stick.visible = on;
      got.to = 1;
    },
    /** held up over the head, its front to the room (`null`: put away) */
    raise(s: Slip | null) {
      if (card && card !== s) sign.remove(card.root);
      card = s;
      if (!s) {
        signUp.set(0);
        return;
      }
      sign.add(s.root);
      s.root.position.set(0, 0, 0);
      s.root.rotation.set(0, 0, 0);
      s.root.scale.setScalar(1);
      s.root.visible = true;
      signUp.set(0);
      signUp.to = 1;
    },
    /** Where the middle of the top of the head is, in the room. */
    head(out: THREE.Vector3) {
      return top.getWorldPosition(out);
    },
    /** How they hold themselves now, for what's worn or held. */
    step(dt: number, t: number, calm: boolean) {
      since += dt;
      const c: Carry = { ...REST };
      const s = seed;
      if (!calm) carry(act, c, since, t, s, k);
      else {
        // still, but still themselves: the arms where they'd be
        const still: Partial<Record<Act, Partial<Carry>>> = { cheer: { left: 1, right: 1 }, command: { right: 1 }, bow: { nod: 0.5 }, clap: { left: 0.5, right: 0.5 } };
        Object.assign(c, still[act]);
      }
      // on the way somewhere: hopping there
      if (way) {
        way.at += dt;
        const u = calm ? 1 : clamp(way.at / way.long);
        if (way.at > 0) {
          const e = way.hops === 1 ? u : ease(u) * 0.35 + u * 0.65;
          root.position.lerpVectors(way.from, way.to, e);
          const h = u * way.hops;
          const f = h - Math.floor(h);
          c.y = u < 1 ? way.high * 4 * f * (1 - f) : 0;
          c.squash = u < 1 ? 0.16 * Math.exp(-f * 9) - 0.07 * 4 * f * (1 - f) : 0;
          c.left = Math.max(c.left, 0.55 * 4 * f * (1 - f));
          c.right = Math.max(c.right, 0.55 * 4 * f * (1 - f));
          if (Math.floor(h) > way.landed) way.landed = Math.floor(h);
          if (u >= 1) {
            thump.v += 3.4;
            const { done } = way;
            way = null;
            next = done ?? null;
          }
        }
      }
      // a slip in the hand is carried upright
      if (stick.visible) c.right = Math.max(c.right, 0.7);
      if (card) c.left = c.right = 1;
      signUp.step(dt);
      if (calm) signUp.set(signUp.to);
      if (Math.abs(glow.to - glow.x) > 0.004) {
        glow.step(dt);
        shine();
      }
      got.step(dt);
      stick.scale.setScalar(Math.max(0.01, got.x));
      yaw.step(dt);
      tall.step(dt);
      thump.step(dt);
      hatPop.step(dt);
      hands[0].to = c.left;
      hands[1].to = c.right;
      const L = calm ? c.left : hands[0].step(dt);
      const R = calm ? c.right : hands[1].step(dt);
      const breath = calm ? 0 : Math.sin(t * 2.1 + s * 9) * 0.011;
      const q = clamp((away ? 0.12 : 0) + c.squash + breath + thump.x * 0.12, -0.3, 0.45);
      all.position.set(c.x, c.y, 0);
      all.rotation.y = yaw.x + c.turn;
      const big = tall.x;
      all.scale.set((1 + q * 0.55) * big, (1 - q) * big, (1 + q * 0.45) * big);
      trunk.rotation.set(c.nod, 0, -c.lean);
      arms.forEach((a, i) => {
        const up = i ? R : L;
        const sgn = i ? 1 : -1;
        a.rotation.z = -sgn * mix(2.62, 0.55, up);
        a.rotation.x = 0.3 * (1 - up);
        a.position.y = 0.43 + 0.1 * up;
      });
      top.scale.setScalar(clamp(hatPop.x, 0.05, 1.4));
      // over the head, clear of whatever's on it, turning its face to the room as it comes up
      if (card) {
        const u = signUp.x;
        const z = 0.74;
        sign.position.set(c.x, c.y + 0.6 + u * (0.52 + (SLIP.h * z) / 2 + (kingly ? 0.42 : 0.16)), 0.12);
        sign.scale.setScalar(Math.max(0.01, z * clamp(u, 0, 1.2)));
        sign.rotation.set(0, (1 - u) * Math.PI, -c.lean * 0.6 + (calm ? 0 : Math.sin(t * 2.2 + s * 5) * 0.035));
      }
      // the hat's wings swing with it
      const vy = dt > 0 ? (root.position.y + c.y - lastY) / dt : 0;
      const ay = dt > 0 ? clamp((vy - lastV) / dt, -60, 60) : 0;
      lastY = root.position.y + c.y;
      lastV = vy;
      wingAt.v += (ay * -0.05 + c.lean * 1.2) * dt * 8;
      wingAt.step(dt);
      wings.forEach((w, i) => (w.rotation.z = clamp(wingAt.x, -0.5, 0.5) * (i ? 1 : -1) + (calm ? 0 : Math.sin(t * 3.1 + s * 7 + i) * 0.03)));
      // the face: a blink every few seconds, twice in a row now and then
      const b = (t * 0.27 + s * 7) % 1;
      const wide = mood === "idle" || mood === "up" || mood === "left" || mood === "right" || mood === "worried" || mood === "wow";
      paint(away ? "sleepy" : wide && !calm && ((b > 0.958 && b < 0.984) || (s > 0.55 && b > 0.02 && b < 0.042)) ? "blink" : mood);
      // the shadow stays on the floor, smaller the higher it jumps
      const air = clamp(c.y / 1.1);
      shadow.position.set(c.x, 0.012, 0.03);
      shadow.scale.set((1.5 - 0.7 * air) * big, 1, (1.18 - 0.5 * air) * big);
      const then = next;
      next = null;
      then?.();
    },
    get king() {
      return kingly;
    },
    dispose() {
      skin.dispose();
      print.map?.dispose();
      print.dispose();
      badgeMat.map?.dispose();
      badgeMat.dispose();
    },
  };
}

const MOOD: Record<Act, Mood> = { stand: "idle", eager: "idle", gaze: "up", scared: "worried", cheer: "happy", hail: "happy", bow: "blink", dance: "giggle", command: "shout", sit: "proud", sulk: "sad", duel: "grit", clap: "giggle" };

function carry(act: Act, c: Carry, since: number, t: number, s: number, k: number) {
  switch (act) {
    case "stand": {
      const f = (t / 6.5 + s * 5) % 1;
      const u = f < 0.06 ? f / 0.06 : 0;
      c.y = 0.12 * 4 * u * (1 - u);
      c.turn = Math.sin(t * 0.55 + s * 11) * 0.2;
      c.lean = Math.sin(t * 0.9 + s * 4) * 0.03;
      return;
    }
    case "eager": {
      // on tiptoe by the cup
      const u = Math.abs(Math.sin(t * 5.2));
      c.y = 0.05 * u;
      c.squash = 0.05 * (1 - u);
      c.nod = 0.1;
      c.left = 0.5 + 0.1 * Math.sin(t * 5.2);
      c.right = 0.5 - 0.1 * Math.sin(t * 5.2);
      return;
    }
    case "gaze": {
      c.nod = -0.16;
      c.y = 0.02 * Math.abs(Math.sin(t * 8 + k));
      c.left = c.right = 0.3 + 0.12 * Math.sin(t * 8 + k);
      return;
    }
    case "scared": {
      c.x = Math.sin(t * 46 + k * 2) * 0.012;
      c.squash = 0.09;
      c.left = c.right = 0.42;
      c.nod = 0.05;
      return;
    }
    case "cheer": {
      const f = (since * 1.9 + s * 0.6) % 1;
      c.y = 0.42 * 4 * f * (1 - f);
      c.squash = 0.18 * Math.exp(-f * 9) - 0.05 * 4 * f * (1 - f);
      c.left = c.right = 1;
      c.lean = 0.07 * Math.sin(since * 6 + k);
      return;
    }
    case "hail": {
      // up on the cloud, waving to everyone: small hops, so it stays under them
      const f = (since * 2.1) % 1;
      c.y = 0.13 * 4 * f * (1 - f);
      c.squash = 0.12 * Math.exp(-f * 9);
      c.left = 0.94 + 0.12 * Math.sin(since * 11);
      c.right = 0.94 - 0.12 * Math.sin(since * 11);
      c.lean = 0.09 * Math.sin(since * 6.6);
      return;
    }
    case "bow": {
      // down, held, and up again
      const u = clamp(since / 0.45) * (1 - clamp((since - 1.5) / 0.5));
      c.nod = 0.62 * ease(u);
      c.left = c.right = 0.3 * u;
      c.squash = 0.05 * u;
      return;
    }
    case "clap": {
      const f = (since * 3.4 + s) % 1;
      c.left = c.right = 0.45 + 0.2 * Math.sin(f * Math.PI * 2);
      c.y = 0.05 * Math.abs(Math.sin(since * 5.4 + s * 3));
      return;
    }
    case "dance": {
      const b = since * 2.05;
      const side = k % 2 ? -1 : 1;
      const w = Math.sin(Math.PI * b) * side;
      const f = b - Math.floor(b);
      c.x = 0.13 * w;
      c.y = 0.13 * 4 * f * (1 - f);
      c.squash = 0.13 * Math.exp(-f * 8);
      c.lean = -0.14 * w;
      c.turn = 0.3 * w;
      c.left = w < 0 ? 0.95 : 0.3;
      c.right = w > 0 ? 0.95 : 0.3;
      return;
    }
    case "command": {
      const f = clamp(since / 0.3);
      c.right = 1;
      c.left = 0.2;
      c.lean = -0.06 * f;
      c.nod = -0.07 * f + 0.03 * Math.sin(since * 14) * Math.exp(-since * 2.2);
      c.squash = -0.06 * f;
      return;
    }
    case "sit": {
      c.lean = 0.035 * Math.sin(t * 1.1);
      c.nod = -0.05;
      c.left = 0.26;
      c.right = 0.26;
      return;
    }
    case "sulk": {
      c.squash = 0.13;
      c.nod = 0.2;
      c.lean = 0.04 * Math.sin(t * 1.4);
      return;
    }
    case "duel": {
      c.lean = 0.05 * Math.sin(t * 20 + k) * 0.4;
      c.nod = 0.08;
      c.left = c.right = 0.62;
      c.y = 0.025 * Math.abs(Math.sin(t * 9));
      return;
    }
  }
}

/** The forehead's round badge: a letter in ink on white. */
function initial(letter: string) {
  return canvasTexture(128, 128, (g) => {
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(64, 64, 62, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#17122d";
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    const wide = /[\u2e80-\u9fff\uac00-\ud7af\u3040-\u30ff]/.test(letter);
    g.font = `800 ${wide ? 78 : 74}px ${FACE}`;
    const m = g.measureText(letter);
    const up = m.actualBoundingBoxAscent;
    const down = m.actualBoundingBoxDescent;
    g.fillText(letter, 64 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2 + 0, 64 + (up - down) / 2);
  });
}
