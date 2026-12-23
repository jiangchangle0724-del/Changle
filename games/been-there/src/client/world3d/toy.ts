// The travelers as toys: six blind-box vinyl figures (made by scripts/toys), big heads and little legs.
// Each is one mesh with its paint, its joints and its faces in one small file (media/3d/<key>.toy), so a
// traveler is one draw. Here: reading that file, the vinyl it's made of, its joints, what it can do, and
// the springs that chase what it's asked to do, so any move turns into any other at any moment.
// Lengths are the toy's own: feet on y = 0, facing +z, its left +x, the top of its skull at 1.94.
import {
  Bone,
  BufferAttribute,
  BufferGeometry,
  Group,
  MeshStandardMaterial,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  SRGBColorSpace,
  Texture,
  Vector2,
  Vector3,
  Matrix4,
} from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { bound } from "../stride";

const { sin, cos, abs, min, max, exp, PI, hypot, acos, atan2, sqrt } = Math;
const D = PI / 180;

// ---------------------------------------------------------------- its file

/** How the faces lie on their sheet: columns, rows, and how much of the head one covers (from the chin up). */
export const SHEET = { cols: 4, rows: 3, w: 1.1, y: 1.38 };
/** The faces on it, in order (scripts/toys/faces.ts draws them). */
export const FACES = ["own", "shut", "happy", "shock", "sad", "curious", "smug", "left", "right", "open", "cry", "love"] as const;
export type FaceId = (typeof FACES)[number];

/** What's in its file: two teams with the same traveler share it. */
export interface ToyKit {
  geo: BufferGeometry;
  sheet: Texture;
}

type Rows = "pos" | "nor" | "col" | "mat" | "bone" | "pull" | "idx" | "face";
export interface Head {
  v: number;
  i: number;
  /** The top of it, hat and all. */
  top: number;
  at: Record<string, [number, number]>;
}

export async function loadToy(url: string): Promise<ToyKit> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return readToy(await res.arrayBuffer());
}

export async function readToy(buf: ArrayBuffer, sheet?: Texture): Promise<ToyKit> {
  const { geo, row } = await readMesh(buf);
  return { geo, sheet: sheet ?? (await picture(row("face"))) };
}

/** The mesh in a file, what its first line says (`H`: more than a toy's), and the rest of its rows. */
export async function readMesh<H extends Head = Head>(buf: ArrayBuffer) {
  await MeshoptDecoder.ready;
  const view = new DataView(buf);
  if (view.getUint32(0, false) !== 0x42545431) throw new Error("not a toy");
  const len = view.getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, len))) as H;
  const row = (k: string) => new Uint8Array(buf, 8 + len + head.at[k][0], head.at[k][1]);
  const rows = (k: Rows | string, size: number, count = head.v) => {
    const out = new Uint8Array(count * size);
    MeshoptDecoder.decodeVertexBuffer(out, count, size, row(k));
    return out;
  };
  const geo = new BufferGeometry();
  const q = new Uint16Array(rows("pos", 8).buffer);
  const pos = new Float32Array(head.v * 3);
  for (let i = 0; i < head.v; i++) {
    pos[i * 3] = q[i * 4] / 16383.75 - 2;
    pos[i * 3 + 1] = q[i * 4 + 1] / 16383.75 - 0.5;
    pos[i * 3 + 2] = q[i * 4 + 2] / 16383.75 - 2;
  }
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setAttribute("normal", new BufferAttribute(new Int8Array(rows("nor", 4).buffer), 4, true));
  geo.setAttribute("paint", new BufferAttribute(rows("col", 4), 4, true));
  geo.setAttribute("stuff", new BufferAttribute(rows("mat", 4), 4, true));
  geo.setAttribute("skinIndex", new BufferAttribute(rows("bone", 4), 4));
  geo.setAttribute("skinWeight", new BufferAttribute(rows("pull", 4), 4, true));
  const idx = new Uint8Array(head.i * 4);
  MeshoptDecoder.decodeIndexBuffer(idx, head.i, 4, row("idx"));
  geo.setIndex(new BufferAttribute(head.v < 65536 ? new Uint16Array(new Uint32Array(idx.buffer)) : new Uint32Array(idx.buffer), 1));
  geo.computeBoundingSphere();
  return { geo, head, row, rows };
}

/** A picture out of a file's bytes, for the graphics card. */
async function picture(bytes: Uint8Array): Promise<Texture> {
  const t = new Texture();
  t.colorSpace = SRGBColorSpace;
  t.flipY = false;
  t.anisotropy = 4;
  const blob = new Blob([bytes as BlobPart], { type: "image/webp" });
  t.image = await createImageBitmap(blob);
  t.needsUpdate = true;
  return t;
}

/**
 * The vinyl: one material for everything cast in it, its colour, its shine and how open each point is to
 * the room carried by the points themselves. A little light round its edges, as lacquer catches, keeps it
 * off the board behind it. A traveler's has its `face`, laid on the front of the head from its sheet; the
 * things in the middle of the board (isles.ts) have lights in them instead, up as `night` falls (0 to 1).
 */
export function vinyl(face: { sheet: Texture; cell: { value: Vector2 } } | null, night: { value: number } = { value: 0 }): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ roughness: 1, metalness: 1 });
  m.envMapIntensity = 0.9;
  m.onBeforeCompile = (s) => {
    if (face) {
      s.uniforms.uSheet = { value: face.sheet };
      s.uniforms.uCell = face.cell;
    } else s.uniforms.uNight = night;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 paint;\nattribute vec4 stuff;\nvarying vec4 vPaint;\nvarying vec4 vStuff;\nvarying vec2 vAt;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vPaint = vec4(pow(paint.rgb, vec3(2.2)), paint.a);
        vStuff = stuff;
        vAt = vec2(position.x / ${SHEET.w.toFixed(3)} + 0.5, 0.5 - (position.y - ${SHEET.y.toFixed(3)}) / ${SHEET.w.toFixed(3)});`,
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${face ? "uniform sampler2D uSheet;\nuniform vec2 uCell;" : "uniform float uNight;"}\nvarying vec4 vPaint;\nvarying vec4 vStuff;\nvarying vec2 vAt;`)
      .replace(
        "#include <color_fragment>",
        `vec3 coat = vPaint.rgb;
        ${
          face
            ? `vec2 fq = clamp(vAt, 0.004, 0.996);
        vec3 fc = texture2D(uSheet, (uCell + fq) / vec2(${SHEET.cols}.0, ${SHEET.rows}.0)).rgb;
        vec2 fe = smoothstep(vec2(0.0), vec2(0.05), vAt) * smoothstep(vec2(0.0), vec2(0.05), 1.0 - vAt);
        coat = mix(coat, fc, step(0.5, vStuff.z) * fe.x * fe.y);`
            : ""
        }
        float open = vPaint.a;
        diffuseColor.rgb = coat * mix(vec3(0.46, 0.34, 0.4), vec3(0.94), open);`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vStuff.x;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vStuff.y;")
      .replace(
        "#include <opaque_fragment>",
        `float edge = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
        outgoingLight += coat * (0.05 + 0.42 * edge) * open + vec3(0.05, 0.06, 0.09) * edge * open;
        ${face ? "" : "outgoingLight += coat * vStuff.w * uNight * 1.7;"}
        #include <opaque_fragment>`,
      );
  };
  // (every toy's is the same program)
  m.customProgramCacheKey = () => (face ? "toy" : "toy-lit");
  // (found there by what sends the pictures to the graphics card ahead of time: warm.ts `pictures`)
  if (face) (m as unknown as { sheet: Texture }).sheet = face.sheet;
  return m;
}

// ---------------------------------------------------------------- its joints

/**
 * A pose: a row of numbers, in degrees and the toy's own lengths. An arm is where its upper and lower
 * halves point: `up` 0 hangs down, 90 straight out, 150 overhead; `fwd` 0 to the side, 90 to the front.
 */
const P = {
  // the whole toy: these follow the move exactly (a jump has to be a jump)
  x: 0, y: 1, z: 2, yaw: 3, pitch: 4, roll: 5, /** taller (+) or squashed (-) */ sq: 6,
  // from here on, sprung
  hipP: 7, hipY: 8, hipR: 9, chP: 10, chY: 11, chR: 12, hdP: 13, hdY: 14, hdR: 15,
  Lu: 16, Lf: 17, Lu2: 18, Lf2: 19, Ru: 20, Rf: 21, Ru2: 22, Rf2: 23,
  legLs: 24, legLo: 25, legRs: 26, legRo: 27, ftL: 28, ftR: 29,
} as const;
const DIRECT = 7;
const SIZE = 30;
type Pose = Float32Array;

/** Arms hanging a little off the body, the way it's cast. */
const REST: Pose = (() => {
  const r = new Float32Array(SIZE);
  r[P.Lu] = r[P.Ru] = 40;
  r[P.Lf] = r[P.Rf] = 6;
  r[P.Lu2] = r[P.Ru2] = 30;
  r[P.Lf2] = r[P.Rf2] = 24;
  return r;
})();

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const JOINT = { hips: V(0, 0.4, 0), chest: V(0, 0.58, 0), neck: V(0, 0.9, 0), sway: V(0, 1.72, -0.06), shoulder: V(0.185, 0.79, 0), elbow: V(0.345, 0.635, 0.005), hand: V(0.505, 0.42, 0.045), hip: V(0.125, 0.37, 0), ankle: V(0.136, 0.13, 0) };
const UPPER = JOINT.elbow.distanceTo(JOINT.shoulder);
const FORE = JOINT.hand.distanceTo(JOINT.elbow);

const ease = (a: number, b: number, x: number) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
type Side = 1 | -1;
const point = (up: number, fwd: number, side: Side, o: Vector3) => o.set(sin(up * D) * cos(fwd * D) * side, -cos(up * D), sin(up * D) * sin(fwd * D));
/** The least there has to be of something (0 to 1) for it to be all right. */
const least = (fine: (k: number) => boolean) => {
  if (fine(0)) return 0;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 7; i++) {
    const m = (lo + hi) / 2;
    if (fine(m)) hi = m;
    else lo = m;
  }
  return hi;
};

function makeRig() {
  const joint = (parent: Bone | null, x: number, y: number, z: number) => {
    const o = new Bone();
    o.position.set(x, y, z);
    parent?.add(o);
    return o;
  };
  const J = JOINT;
  const root = joint(null, 0, 0, 0);
  const hips = joint(root, 0, J.hips.y, 0);
  const chest = joint(hips, 0, J.chest.y - J.hips.y, 0);
  const head = joint(chest, 0, J.neck.y - J.chest.y, 0);
  const sway = joint(head, 0, J.sway.y - J.neck.y, J.sway.z);
  const limb = (s: Side) => {
    const arm = joint(chest, J.shoulder.x * s, J.shoulder.y - J.chest.y, 0);
    const fore = joint(arm, (J.elbow.x - J.shoulder.x) * s, J.elbow.y - J.shoulder.y, J.elbow.z);
    const hand = joint(fore, (J.hand.x - J.elbow.x) * s, J.hand.y - J.elbow.y, J.hand.z - J.elbow.z);
    const leg = joint(hips, J.hip.x * s, J.hip.y - J.hips.y, 0);
    const foot = joint(leg, (J.ankle.x - J.hip.x) * s, J.ankle.y - J.hip.y, 0);
    return { s, arm, fore, hand, leg, foot, restA: V((J.elbow.x - J.shoulder.x) * s, J.elbow.y - J.shoulder.y, J.elbow.z).normalize(), restF: V((J.hand.x - J.elbow.x) * s, J.hand.y - J.elbow.y, J.hand.z - J.elbow.z).normalize() };
  };
  const L = limb(1);
  const R = limb(-1);
  // (what it holds goes with its right hand, and is kept upright)
  const prop = joint(R.hand, 0, 0, 0);
  const bones = [hips, chest, L.arm, L.fore, R.arm, R.fore, L.leg, L.foot, R.leg, R.foot, head, sway, prop];
  const t = V(0, 0, 0);
  const t2 = V(0, 0, 0);
  const at = V(0, 0, 0);
  const qa = new Quaternion();
  const qf = new Quaternion();
  const qn = new Quaternion();
  const handAt = (s: Side, up: number, fwd: number, up2: number, fwd2: number) => {
    const far = ease(55, 118, up);
    const big = 1 + 0.13 * far;
    at.set(J.shoulder.x * s, J.shoulder.y, 0);
    at.addScaledVector(point(up, fwd, s, t), UPPER * (1 + 0.3 * far) * big);
    return at.addScaledVector(point(up2, fwd2, s, t), FORE * big);
  };
  /** Below 1: the hand would be in the head (or in the body). */
  const inHead = (p: Vector3) => {
    const q = t2.copy(p).sub(J.neck).applyQuaternion(qn);
    q.y += J.neck.y - 1.42;
    return (abs(q.x) / 0.69) ** 2.8 + (abs(q.y) / 0.61) ** 2.8 + (abs(q.z) / 0.61) ** 2.8;
  };
  const inBody = (p: Vector3) => (p.y > 0.98 ? 9 : (p.x / 0.335) ** 2 + (p.z / 0.3) ** 2 + (p.y < 0.4 ? ((0.4 - p.y) / 0.2) ** 2 : 0));
  type Arm = [number, number, number, number];
  const reach = (a: ReturnType<typeof limb>, up: number, fwd: number, up2: number, fwd2: number) => {
    // a hand never goes through the toy: on its way up it keeps clear of that head, on its way across, of the belly
    const lift = (k: number): Arm => [up > 60 ? max(60, up - 40 * k) : up, fwd, up2 - 75 * k, fwd2];
    let k = least((v) => inHead(handAt(a.s, ...lift(v))) >= 1);
    if (k) [up, fwd, up2, fwd2] = lift(k);
    const front = handAt(a.s, up, fwd, up2, fwd2).z > 0.05;
    const round = (k: number): Arm => (front ? [up < 62 ? up + 24 * k : up, fwd + (90 - fwd) * 0.9 * k, up2, fwd2 + (90 - fwd2) * 0.9 * k] : [up + 45 * k, fwd, up2 + 45 * k, fwd2 * (1 - 0.8 * k)]);
    k = least((v) => inBody(handAt(a.s, ...round(v))) >= 1);
    if (k) [up, fwd, up2, fwd2] = round(k);
    qa.setFromUnitVectors(a.restA, point(up, fwd, a.s, t));
    a.arm.quaternion.copy(qa);
    qf.setFromUnitVectors(a.restF, point(up2, fwd2, a.s, t));
    a.fore.quaternion.copy(qa.invert().multiply(qf));
    // short arms stretch when they reach up or out, or they would never clear that head
    const far = ease(55, 118, up);
    const long = 1 + 0.3 * far;
    a.arm.scale.setScalar(1 + 0.13 * far);
    a.fore.position.set((J.elbow.x - J.shoulder.x) * a.s * long, (J.elbow.y - J.shoulder.y) * long, J.elbow.z * long);
  };
  return {
    root, head, sway, hips, prop, bones, feet: [L.foot, R.foot],
    /** `turn`: what it holds, turned about its own upright (degrees). */
    pose(p: Pose, turn: number) {
      root.position.set(p[P.x], p[P.y], p[P.z]);
      // turned about its middle, not its feet, but standing where it stands
      root.rotation.set(p[P.pitch] * D, p[P.yaw] * D, p[P.roll] * D, "YXZ");
      const mid = 0.8;
      if (p[P.pitch] || p[P.roll]) {
        t.set(0, mid, 0).applyQuaternion(root.quaternion);
        root.position.x -= t.x;
        root.position.y += mid - t.y;
        root.position.z -= t.z;
      }
      const s = p[P.sq];
      root.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5);
      hips.rotation.set(p[P.hipP] * D, p[P.hipY] * D, p[P.hipR] * D);
      chest.rotation.set(p[P.chP] * D, p[P.chY] * D, p[P.chR] * D);
      head.rotation.set(p[P.hdP] * D, p[P.hdY] * D, p[P.hdR] * D);
      qn.copy(head.quaternion).invert();
      reach(L, p[P.Lu], p[P.Lf], p[P.Lu2], p[P.Lf2]);
      reach(R, p[P.Ru], p[P.Rf], p[P.Ru2], p[P.Rf2]);
      // legs keep under a body that leans
      for (const [g, ls, lo, ft, k] of [[L, P.legLs, P.legLo, P.ftL, 1], [R, P.legRs, P.legRo, P.ftR, -1]] as const) {
        g.leg.rotation.set((-p[ls] - p[P.hipP]) * D, -p[P.hipY] * 0.6 * D, (k * p[lo] - p[P.hipR]) * D);
        g.foot.rotation.set(p[ft] * D, 0, -k * p[lo] * D);
      }
      // upright, whatever the hand does: everything between the hand and the toy's feet undone
      qa.copy(hips.quaternion).multiply(chest.quaternion).multiply(R.arm.quaternion).multiply(R.fore.quaternion);
      prop.quaternion.copy(qa.invert()).multiply(qf.setFromAxisAngle(UP, turn * D));
      prop.scale.setScalar(1 / R.arm.scale.x);
    },
  };
}
const UP = V(0, 1, 0);

/** The pose as it is, chasing the pose it's asked for: `hz` how quickly, `z` how much it overshoots (1 not at all). */
class Springs {
  readonly at: Pose = REST.slice();
  private readonly v = new Float32Array(SIZE);
  kick(i: number, v: number) {
    this.v[i] += v;
  }
  step(to: Pose, dt: number, hz: number, z: number) {
    const w = hz * PI * 2;
    const n = max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    for (let k = 0; k < n; k++)
      for (let i = DIRECT; i < SIZE; i++) {
        // the head and the hips are heavier than the hands
        const f = i <= P.hdR ? w * 0.82 : w;
        this.v[i] += (f * f * (to[i] - this.at[i]) - 2 * z * f * this.v[i]) * h;
        this.at[i] += this.v[i] * h;
      }
    for (let i = 0; i < DIRECT; i++) this.at[i] = to[i];
  }
}

// ---------------------------------------------------------------- what it can do

/** What it does once, standing (a mood's, a turn's, or of its own accord). */
export type Act = "wave" | "cheer" | "shock" | "sad" | "think" | "smug" | "nod" | "shake" | "look" | "own";
export type Base = "idle" | "walk" | "run" | "samba";
export type Who = "click" | "snooze" | "flaggy" | "packy" | "trunky" | "globey";

const wave = (t: number, hz: number, ph = 0) => sin((t * hz + ph) * 2 * PI);
/** Between two moments, fading in and out over `f`. */
const during = (t: number, a: number, b: number, f = 0.12) => ease(a - f, a, t) * (1 - ease(b, b + f, t));
/** A hop in `u` (0 to 1 of its time): a crouch, the air, a landing that gives. */
const hop = (p: Pose, u: number, h: number, deep = 0.13) => {
  if (u <= 0 || u >= 1) return;
  const [a, b] = [0.2, 0.7];
  if (u < a) p[P.sq] -= deep * sin((u / a) * PI * 0.5) ** 2;
  else if (u < b) {
    const k = (u - a) / (b - a);
    p[P.y] += h * 4 * k * (1 - k);
    p[P.sq] += mix(-deep, 0.11, ease(0, 0.22, k)) * (1 - ease(0.7, 1, k)) - 0.02 * ease(0.8, 1, k);
  } else {
    const k = (u - b) / (1 - b);
    p[P.sq] -= deep * 1.15 * exp(-3.4 * k) * cos(k * 7.5) * (1 - k * k) + 0.02 * (1 - k);
  }
};
const arm = (p: Pose, s: Side, up: number, fwd: number, up2: number, fwd2: number) => {
  const i = s > 0 ? P.Lu : P.Ru;
  p[i] = up;
  p[i + 1] = fwd;
  p[i + 2] = up2;
  p[i + 3] = fwd2;
};
const lerpArm = (p: Pose, s: Side, k: number, up: number, fwd: number, up2: number, fwd2: number) => {
  const i = s > 0 ? P.Lu : P.Ru;
  p[i] = mix(p[i], up, k);
  p[i + 1] = mix(p[i + 1], fwd, k);
  p[i + 2] = mix(p[i + 2], up2, k);
  p[i + 3] = mix(p[i + 3], fwd2, k);
};
const u0 = V(0, 0, 0);
const n0 = V(0, 0, 0);
const a0 = V(0, 0, 0);
/** The arm that puts a hand at (`x` out to its side, `y`, `z`), its elbow down and `out`: a share `k` of it. */
const hand = (p: Pose, s: Side, x: number, y: number, z: number, out = 0.6, k = 1) => {
  u0.set(x * s - JOINT.shoulder.x * s, y - JOINT.shoulder.y, z);
  const far = min(UPPER + FORE - 0.004, max(abs(UPPER - FORE) + 0.01, u0.length()));
  u0.normalize();
  const c = (UPPER * UPPER + far * far - FORE * FORE) / (2 * UPPER * far);
  n0.set(s * out, -1, -0.25);
  n0.addScaledVector(u0, -n0.dot(u0)).normalize();
  a0.copy(u0).multiplyScalar(c).addScaledVector(n0, sqrt(max(0, 1 - c * c)));
  const up = acos(max(-1, min(1, -a0.y))) / D;
  const fwd = atan2(a0.z, a0.x * s) / D;
  // (the rest of the way: from the elbow to the hand)
  n0.copy(u0).multiplyScalar(far).addScaledVector(a0, -UPPER).normalize();
  lerpArm(p, s, k, up, fwd, acos(max(-1, min(1, -n0.y))) / D, atan2(n0.z, n0.x * s) / D);
};

/** What each does with its hands when it has nothing else to do, and which of them is full. */
const CARRY: Record<Who, { full: boolean; run: (p: Pose) => void }> = {
  // both hands on the camera
  click: { full: false, run: (p) => (hand(p, 1, 0.21, 0.55, 0.34, 0.9), hand(p, -1, 0.21, 0.55, 0.34, 0.9)) },
  snooze: { full: false, run: (p) => (arm(p, 1, 30, 40, 22, 60), arm(p, -1, 30, 40, 22, 60)) },
  // the flag up at its side
  flaggy: { full: true, run: (p) => hand(p, -1, 0.46, 0.62, 0.2, 0.9) },
  // thumbs in the straps
  packy: { full: false, run: (p) => (hand(p, 1, 0.24, 0.68, 0.3, 1.2), hand(p, -1, 0.24, 0.68, 0.3, 1.2)) },
  // the case beside it, on its wheels
  trunky: { full: true, run: (p) => hand(p, -1, 0.505, 0.425, -0.02, 0.8) },
  // the world on its palm
  globey: { full: true, run: (p) => hand(p, -1, 0.43, 0.58, 0.26, 0.8) },
};

type Out = { face: FaceId | null; /** what it holds, turned about its upright (degrees) */ turn: number };
type Move = { len: number; hz?: number; z?: number; run: (t: number, p: Pose, o: Out, free: Side, who: Who) => void };

/** The arms up in the air; a full hand goes less high (a suitcase isn't swung round a head). */
const both = (p: Pose, who: Who, k: number, up: number, fwd: number, up2: number, fwd2: number) => {
  lerpArm(p, 1, k, up, fwd, up2, fwd2);
  if (who === "trunky") lerpArm(p, -1, k, 78, 8, 84, 6);
  else lerpArm(p, -1, k, up, fwd, up2, fwd2);
};

const ACTS: Record<Exclude<Act, "own">, Move> = {
  wave: {
    len: 2.1,
    run(t, p, o, free) {
      hop(p, t / 0.6, 0.16);
      const k = during(t, 0.16, 1.75, 0.16);
      lerpArm(p, free, k, 114, 16, 128 + 26 * wave(t, 2.1), 18);
      p[P.chR] += 5 * -free * k;
      p[P.hdR] += 9 * free * k + 2 * wave(t, 1.05) * k;
      p[P.hipR] -= 3 * free * k;
      o.face = t > 0.1 && t < 1.9 ? "happy" : null;
    },
  },
  cheer: {
    len: 1.7,
    hz: 4.2,
    run(t, p, o, _free, who) {
      const k = during(t, 0.1, 1.4, 0.14);
      if (t < 1.56) hop(p, (t % 0.78) / 0.78, 0.34, 0.16);
      const s = wave(t, 2.67) * 9;
      both(p, who, k, 118 + s, 12, 132 + s, 14);
      p[P.legLo] = p[P.legRo] = 11 * abs(sin(((t % 0.78) / 0.78) * PI)) * k;
      p[P.hdP] -= 6 * k;
      o.face = "happy";
    },
  },
  shock: {
    len: 1.9,
    hz: 5.5,
    z: 0.45,
    run(t, p, o, _free, who) {
      // up in the air, arms flung out, then stuck there shaking
      hop(p, t / 0.55, 0.3, 0.1);
      const k = during(t, 0.08, 1.5, 0.1);
      const still = ease(0.5, 0.7, t);
      both(p, who, k, mix(112, 84, still), mix(14, 52, still), mix(142, 128, still), mix(10, 68, still));
      p[P.x] += 0.012 * wave(t, 13) * k * still;
      p[P.hdP] -= 7 * k;
      p[P.chP] -= 6 * k;
      p[P.legLo] = p[P.legRo] = 10 * k;
      o.face = "shock";
    },
  },
  sad: {
    len: 2.8,
    hz: 2.2,
    z: 0.9,
    run(t, p, o, free) {
      const k = during(t, 0.4, 2.3, 0.4);
      // everything sags; a sob or two
      p[P.sq] -= 0.055 * k + 0.02 * max(0, wave(t, 1.5)) * k;
      // (not so far down that a hat hides its face: it's looked at from above)
      p[P.chP] += 10 * k;
      p[P.hdP] += 7 * k;
      p[P.hdR] += 6 * k;
      p[P.hdY] += 10 * wave(t, 0.7) * k;
      lerpArm(p, free, k, 22, 62, 10, 70);
      if (free < 0) lerpArm(p, 1, k, 22, 62, 10, 70);
      o.face = t > 1.1 && t < 2.3 ? "cry" : "sad";
    },
  },
  think: {
    len: 2.6,
    hz: 3,
    z: 0.7,
    run(t, p, o, free) {
      const k = during(t, 0.25, 2.2, 0.25);
      // a hand to the chin, the head to one side
      hand(p, free, 0.17, 0.9, 0.53, 0.7, k);
      p[P.hdR] += 11 * free * k + 2 * wave(t, 0.7) * k;
      p[P.hdY] += 7 * free * k;
      p[P.hdP] -= 5 * k;
      p[P.hipR] += 4 * free * k;
      o.face = "curious";
    },
  },
  smug: {
    len: 2.3,
    hz: 3.2,
    run(t, p, o, free) {
      const k = during(t, 0.2, 1.95, 0.2);
      // hands on its hips (a full one stays where it is), chest out, very pleased with itself
      hand(p, free, 0.36, 0.5, 0.1, 2.4, k);
      if (free < 0) hand(p, 1, 0.36, 0.5, 0.1, 2.4, k);
      p[P.chP] -= 8 * k;
      p[P.hdP] -= 8 * k;
      p[P.hdR] += 5 * wave(t, 0.9) * k;
      p[P.hipR] += 5 * wave(t, 0.9, 0.5) * k;
      p[P.sq] += 0.02 * k;
      o.face = "smug";
    },
  },
  nod: {
    len: 1.15,
    hz: 5,
    run(t, p, o) {
      const k = during(t, 0.1, 0.9, 0.1);
      p[P.hdP] += (6 + 13 * wave(t, 2.4, -0.1)) * k;
      p[P.sq] -= 0.02 * max(0, wave(t, 2.4)) * k;
      o.face = "open";
    },
  },
  shake: {
    len: 1.2,
    hz: 5,
    run(t, p, o) {
      p[P.hdY] += 20 * wave(t, 2.5) * during(t, 0.1, 0.95, 0.1);
      o.face = "shut";
    },
  },
  look: {
    len: 2.8,
    hz: 2.6,
    z: 0.75,
    run(t, p, o) {
      const s = during(t, 0.25, 1.15, 0.2) - during(t, 1.6, 2.35, 0.2);
      p[P.hdY] += 34 * s;
      p[P.chY] += 9 * s;
      p[P.hdR] += 4 * s;
      o.face = s > 0.25 ? "left" : s < -0.25 ? "right" : null;
    },
  },
};

/** What each of them does of its own accord, now and then: nobody else does it. */
const OWN: Record<Who, Move> = {
  // takes a picture: the camera up, a knee bent, and down again to look at it
  click: {
    len: 2.6,
    run(t, p, o) {
      const k = during(t, 0.3, 1.5, 0.2);
      for (const s of [1, -1] as const) hand(p, s, 0.22, 0.62, 0.42, 1.5, k);
      p[P.sq] -= 0.07 * k;
      p[P.chP] += 7 * k;
      p[P.hdP] += 9 * k + 12 * during(t, 1.75, 2.3, 0.15);
      p[P.hdR] += 8 * k;
      o.face = t > 0.35 && t < 1.5 ? "smug" : t > 1.7 ? "happy" : null;
    },
  },
  // nods off, and wakes with a start
  snooze: {
    len: 4.2,
    hz: 2.4,
    z: 0.8,
    run(t, p, o) {
      const k = ease(0, 2.6, t) * (1 - ease(3.0, 3.12, t));
      p[P.hdP] += 26 * k * (0.86 + 0.14 * wave(t, 0.5));
      p[P.chP] += 9 * k;
      p[P.hdR] += 9 * k;
      p[P.sq] -= 0.05 * k;
      hop(p, (t - 3.0) / 0.5, 0.12, 0.05);
      o.face = t > 0.7 && t < 3.0 ? "shut" : t >= 3.0 && t < 3.8 ? "shock" : null;
    },
  },
  // this way, everyone: the flag up and round
  flaggy: {
    len: 2.8,
    run(t, p, o) {
      const k = during(t, 0.25, 2.3, 0.25);
      lerpArm(p, -1, k, 104, 14, 124 + 20 * wave(t, 1.4), 12);
      p[P.chR] += 6 * wave(t, 0.7) * k;
      p[P.hdY] += 12 * wave(t, 0.7) * k;
      hop(p, (t - 0.1) / 0.6, 0.14);
      o.face = "happy";
    },
  },
  // hitches the pack up, and stretches
  packy: {
    len: 2.4,
    run(t, p, o) {
      hop(p, t / 0.55, 0.13, 0.17);
      hop(p, (t - 0.6) / 0.55, 0.09, 0.12);
      const k = during(t, 1.25, 2.0, 0.2);
      for (const s of [1, -1] as const) lerpArm(p, s, k, 108, 6, 128, 6);
      p[P.chP] -= 8 * k;
      p[P.hdP] -= 7 * k;
      p[P.sq] += 0.05 * k;
      o.face = k > 0.4 ? "shut" : t < 1.1 ? null : "happy";
    },
  },
  // tips its hat
  trunky: {
    len: 2.4,
    hz: 3,
    z: 0.75,
    run(t, p, o) {
      const k = during(t, 0.35, 1.7, 0.3);
      lerpArm(p, 1, k, 98, 40, 150, 40);
      p[P.chP] += 12 * k;
      p[P.hdP] += 13 * k;
      p[P.hdR] -= 6 * k;
      o.face = t > 0.3 && t < 2.1 ? "happy" : null;
    },
  },
  // spins the world, and watches it go round
  globey: {
    len: 3.2,
    hz: 2.8,
    z: 0.75,
    run(t, p, o) {
      const k = during(t, 0.4, 2.6, 0.35);
      hand(p, -1, 0.3, 0.66, 0.36, 0.8, k);
      hand(p, 1, 0.1, 0.82, 0.46, 0.8, during(t, 0.45, 0.8, 0.18));
      p[P.hdY] -= 17 * k;
      p[P.hdP] += 6 * k;
      p[P.hdR] -= 5 * k;
      o.turn = 1080 * (1 - exp(-1.5 * max(0, t - 0.7))) * (t < 3.19 ? 1 : 0);
      o.face = t > 0.5 && t < 2.8 ? "love" : null;
    },
  },
};

/** How it goes from space to space, one bound to each (stride.ts `bound`): off one foot, onto the other. */
function bounding(p: Pose, o: Out, n: number, u: number, first: boolean, who: Who, free: Side) {
  const [off, on] = [first ? 0.2 : 0.13, 0.95];
  const s = n % 2 ? -1 : 1;
  if (u < off) p[P.sq] -= (first ? 0.17 : 0.13) * sin((u / off) * PI * (first ? 0.5 : 1)) ** (first ? 2 : 1) * (first ? 1 - ease(0.7, 1, u / off) * 0.4 : 1);
  else if (u < on) {
    const k = (u - off) / (on - off);
    p[P.y] += 0.42 * 4 * k * (1 - k);
    p[P.sq] += 0.1 * (1 - ease(0.1, 0.6, k));
  } else p[P.sq] -= 0.05 * ease(on, 1, u);
  const w = sin(PI * u);
  // a split in the air, the legs changing places each bound
  p[P.legLs] = 46 * w * s;
  p[P.legRs] = -46 * w * s;
  p[P.ftL] = -14 * w * s;
  p[P.ftR] = 14 * w * s;
  p[P.legLo] = p[P.legRo] = 4 * w;
  p[P.hipY] = -9 * w * s;
  p[P.chY] = 13 * w * s;
  p[P.hdY] = -6 * w * s;
  p[P.roll] = -5 * w * s;
  p[P.pitch] = 5;
  p[P.hdP] -= 5;
  // the free arms go the other way; what's held is held
  const swing = (side: Side) => {
    const f = side * -s * w;
    arm(p, side, 56 + 8 * w, 52 * f + 10, 82, 60 * f + 34);
  };
  if (who !== "packy" && who !== "click") {
    swing(free);
    if (free < 0) swing(1);
  }
  o.face = null;
}

/** Straight over the middle of the board, a long way up: flat out, arms ahead. */
function flying(p: Pose, o: Out, t: number, k: number, scared: boolean) {
  p[P.pitch] = mix(p[P.pitch], 58, k);
  p[P.roll] += 7 * wave(t, 0.8) * k;
  p[P.hdP] -= 34 * k;
  for (const s of [1, -1] as const)
    if (scared) lerpArm(p, s, k, 104 + 22 * wave(t, 3.1, s * 0.25), 10, 118 + 26 * wave(t, 3.1, s * 0.25 + 0.1), 10);
    else lerpArm(p, s, k, 128, 62, 146, 66);
  p[P.legLs] = mix(p[P.legLs], -16 + 13 * wave(t, 2.6), k);
  p[P.legRs] = mix(p[P.legRs], -16 - 13 * wave(t, 2.6), k);
  o.face = scared ? "shock" : "happy";
}

/** Rio's samba, at the lesson's hundred beats a minute: hips, feet, one arm up and then the other. */
function samba(p: Pose, o: Out, t: number, who: Who) {
  const b = (t * 100) / 60;
  const s = sin(PI * b);
  p[P.sq] -= 0.05 * (0.5 + 0.5 * cos(2 * PI * b));
  p[P.y] += 0.05 * abs(sin(PI * b));
  p[P.x] = 0.07 * s;
  p[P.hipR] = 15 * s;
  p[P.hipY] = 12 * sin(PI * b + 0.6);
  p[P.chR] = -11 * s;
  p[P.hdR] = 7 * s;
  p[P.legLs] = 16 * s;
  p[P.legRs] = -16 * s;
  // (every eight beats, right round)
  const turn = (b % 8) - 6;
  p[P.yaw] = turn > 0 ? 360 * ease(0, 2, turn) : 0;
  const up = 0.5 + 0.5 * sin((PI * b) / 2);
  const hi = (side: Side, k: number) => lerpArm(p, side, 1, mix(52, 116, k), 24, mix(66, 134, k) + 12 * s, 28);
  hi(1, up);
  if (who !== "trunky") hi(-1, 1 - up);
  o.face = Math.floor(b / 4) % 2 ? "open" : "happy";
}

// ---------------------------------------------------------------- the toy

export interface ToyIn {
  /** How it's getting about: standing, or on a walk (`walk`: how far, in spaces' time). */
  base: Base;
  walk: { k: number; steps: number } | null;
  /** Going somewhere with no walk to go by (stepping over to its place): how fast, its own heights a second. */
  drift: number;
  /** Up in the air over the board (0 to 1), and not liking it. */
  air: number;
  scared: boolean;
  /** The face it keeps while its mood lasts, once it has acted it out. */
  mood: string;
  /** How high the viewer is over it (radians above level): it looks up at you. */
  above: number;
}

const KEEP: Record<string, FaceId> = { happy: "happy", sad: "sad", shock: "shock", curious: "curious", smug: "smug" };

export class Toy {
  readonly root = new Group();
  readonly mesh: SkinnedMesh;
  private readonly rig = makeRig();
  private readonly springs = new Springs();
  private readonly want: Pose = new Float32Array(SIZE);
  private readonly from: Pose = new Float32Array(SIZE);
  private readonly out: Out = { face: null, turn: 0 };
  private readonly free: Side;
  private t = Math.random() * 40;
  private baseNow: Base = "idle";
  private baseT = 0;
  private blend = 1;
  private act: Act | null = null;
  private actT = 0;
  private gone = 0;
  private flap = 0;
  private blink = 1 + Math.random() * 3;
  private face: FaceId = "own";
  // (what's on its head lags behind it: where the head was, how fast it went, how far the top has swung)
  private readonly was = V(0, 0, 0);
  private readonly ran = V(0, 0, 0);
  private readonly lean = V(0, 0, 0);
  private readonly rush = V(0, 0, 0);
  private known = false;
  private readonly cell = { value: new Vector2(0, 0) };
  constructor(
    readonly who: Who,
    kit: ToyKit,
  ) {
    this.free = CARRY[who].full ? 1 : -1;
    this.rig.root.updateMatrixWorld(true);
    const skeleton = new Skeleton(this.rig.bones);
    this.mesh = new SkinnedMesh(kit.geo, vinyl({ sheet: kit.sheet, cell: this.cell }));
    this.mesh.bind(skeleton, new Matrix4());
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh, this.rig.root);
  }
  /** Doing something once (it goes back to standing by itself). */
  get acting(): Act | null {
    return this.act;
  }
  /** How far into it (seconds). */
  get actingFor(): number {
    return this.actT;
  }
  do(act: Act) {
    this.act = act;
    this.actT = 0;
    this.restart();
  }
  /** Walking off drops what it was doing. */
  drop() {
    if (this.act) this.restart();
    this.act = null;
  }
  private restart() {
    this.from.set(this.springs.at);
    this.blend = 0;
  }
  /** How the face is now, for tests. */
  get looks(): FaceId {
    return this.face;
  }
  /** The head's and the hips' joints, for tests. */
  joint(k: "head" | "hips"): Bone {
    return this.rig[k];
  }
  get feet(): Bone[] {
    return this.rig.feet;
  }

  update(dt: number, s: ToyIn) {
    this.t += dt;
    const p = this.want;
    const o = this.out;
    const { who, free } = this;
    if (s.base !== this.baseNow) {
      this.baseNow = s.base;
      this.baseT = 0;
      this.restart();
      if (s.base !== "idle") this.act = null;
    }
    this.baseT += dt;
    p.set(REST);
    CARRY[who].run(p);
    o.face = null;
    o.turn = 0;
    let hz = 3;
    let z = 0.6;
    const t = this.t;
    if (s.base === "walk" || s.base === "run") {
      hz = 7;
      z = 0.72;
      if (s.walk) {
        const b = bound(s.walk.k, s.walk.steps);
        bounding(p, o, b.n, b.u, b.n === 0, who, free);
      } else {
        // (a step or two to its place on the space)
        this.gone += min(3.4, max(1.6, s.drift * 1.4)) * dt;
        bounding(p, o, Math.floor(this.gone), this.gone % 1, false, who, free);
        p[P.y] *= 0.45;
      }
    } else if (s.base === "samba") {
      hz = 4;
      samba(p, o, this.baseT, who);
    } else {
      // standing: it breathes, shifts its weight, and looks up at whoever is looking down at it
      const br = wave(t, 0.3);
      p[P.sq] += 0.012 * br;
      p[P.chP] += 1.4 * br;
      p[P.hdP] += 1.2 * wave(t, 0.3, -0.12);
      p[P.hdR] += 2.8 * wave(t, 0.085);
      p[P.hdY] += 5 * wave(t, 0.06, 0.2);
      p[P.hipR] += 2 * wave(t, 0.085, 0.1);
      p[P.Lu] += 2 * br;
      p[P.Ru] += 2 * br;
      if (this.act) {
        const m = this.act === "own" ? OWN[who] : ACTS[this.act];
        this.actT += dt;
        if (this.actT >= m.len) {
          this.act = null;
          this.restart();
        } else {
          hz = m.hz ?? 3.4;
          z = m.z ?? 0.55;
          m.run(this.actT, p, o, free, who);
        }
      }
    }
    const up = min(1, max(0, s.above / D / 62));
    if (s.base === "idle") {
      p[P.hdP] -= 23 * up;
      p[P.chP] -= 4 * up;
    } else p[P.hdP] -= 9 * up;
    if (s.air > 0.01) {
      this.flap += dt;
      flying(p, o, this.flap, s.air, s.scared);
      hz = 5;
    } else this.flap = 0;
    // from wherever it was
    this.blend = min(1, this.blend + dt / (s.base === "idle" ? 0.2 : 0.09));
    const k = this.blend * this.blend * (3 - 2 * this.blend);
    if (k < 1) for (let i = 0; i < DIRECT; i++) p[i] = mix(i === P.yaw ? this.from[i] - 360 * Math.round(this.from[i] / 360) : this.from[i], p[i], k);
    this.springs.step(p, dt, hz, z);
    this.rig.pose(this.springs.at, o.turn);
    this.root.updateMatrixWorld(true);
    this.swing(dt);
    this.look(dt, s);
  }

  /** What's on its head lags behind, and swings past: hair, a nightcap's pom-pom. */
  private readonly now = V(0, 0, 0);
  private readonly push = V(0, 0, 0);
  private readonly back = new Quaternion();
  private swing(dt: number) {
    if (dt <= 0) return;
    const { now, push, lean, rush, back } = this;
    const size = max(1e-6, hypot(this.root.matrixWorld.elements[0], this.root.matrixWorld.elements[1], this.root.matrixWorld.elements[2]));
    now.setFromMatrixPosition(this.rig.sway.matrixWorld).divideScalar(size);
    if (!this.known || now.distanceTo(this.was) > 3) {
      this.was.copy(now);
      this.ran.set(0, 0, 0);
      this.known = true;
    }
    push.copy(now).sub(this.was).divideScalar(dt);
    this.was.copy(now);
    now.copy(push).sub(this.ran).divideScalar(max(dt, 0.008)).clampLength(0, 60);
    this.ran.copy(push);
    // (into the head's own directions)
    this.rig.head.getWorldQuaternion(back).invert();
    now.applyQuaternion(back);
    const n = max(1, Math.ceil(dt / 0.01));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      rush.x += (-210 * lean.x - 11 * rush.x - now.x * 0.9) * h;
      rush.y += (-260 * lean.y - 12 * rush.y - now.y * 0.8) * h;
      rush.z += (-210 * lean.z - 11 * rush.z - now.z * 0.9) * h;
      lean.addScaledVector(rush, h);
    }
    lean.clampLength(0, 0.32);
    const b = this.rig.sway;
    b.rotation.set(lean.z * 1.1, 0, -lean.x * 1.1);
    b.scale.y = 1 + lean.y * 0.5;
    b.updateMatrixWorld(true);
  }

  private look(dt: number, s: ToyIn) {
    this.blink -= dt;
    if (this.blink < -0.12) this.blink = Math.random() < 0.18 ? 0.22 : 1.8 + Math.random() * 3.6;
    let f: FaceId = this.out.face ?? KEEP[s.mood] ?? "own";
    // (a blink: only the faces with open eyes)
    if (this.blink < 0 && (f === "own" || f === "sad" || f === "curious" || f === "left" || f === "right")) f = "shut";
    if (f === this.face) return;
    this.face = f;
    const i = FACES.indexOf(f);
    this.cell.value.set(i % SHEET.cols, Math.floor(i / SHEET.cols));
  }

  dispose() {
    this.mesh.skeleton.dispose();
  }
}
