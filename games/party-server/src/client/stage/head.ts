// A teacher's head: one file for each of the two (assets/coach/head-<who>.gz; art/coach/head.py makes it from
// MakeHuman's base mesh and shapes, CC0), worn with every suit. Skin from the collar up, two eyeballs, lashes,
// teeth and a tongue, each point with how every look moves it: a blink is a lid coming down, a smile pulls the
// cheeks up. The skin's picture (make-up, brows, lips) is painted on the page (makeup.ts).
import { BufferAttribute, BufferGeometry, Color, MeshStandardMaterial, Vector2, Vector3, Vector4, type Texture } from "three";
import { gunzipSync } from "fflate";
import { LIGHT_PARS, SKIN_GLSL } from "./skin";

export type Line = readonly (readonly [number, number])[];
export interface HeadFile {
  who: "girl" | "boy";
  position: Float32Array;
  normal: Int8Array;
  bones: Uint8Array;
  shares: Uint8Array;
  /** slot, what it is there (how near the lips' middle; along a lash), how much light, - */
  tag: Uint8Array;
  uv: Uint16Array;
  index: Uint16Array;
  /** how each look moves every point, and its normal */
  morphs: readonly { name: string; position: Float32Array; normal: Float32Array }[];
  slots: readonly string[];
  /** each eyeball: its middle and how big (m) */
  eyes: Record<"R" | "L", readonly [number, number, number, number]>;
  /** the point between the eyes, the mouth's middle, the chin's and the head's height */
  mid: readonly [number, number];
  mouth: readonly [number, number, number];
  chin: number;
  top: number;
  /** how the picture goes round the head: round an axis at z, from lo to hi, th radians to each side */
  wrap: { z: number; lo: number; hi: number; th: number };
  /** the face seen from ahead (m, from between the eyes) -> where that is in the picture, on a grid */
  map: { x: readonly [number, number, number]; y: readonly [number, number, number]; uv: readonly number[] };
  /** lines on the face, in the same metres: the lips' edge, the lids' (as they are shut: that's how the picture lies on them), their edge open */
  lines: Record<string, Line>;
}

interface Meta {
  grid: number;
  low: [number, number, number];
  verts: number;
  idx: number;
  slots: string[];
  parts: { n: string; s: number; v: [number, number]; i: [number, number] }[];
  morphs: [string, number][];
  who: "girl" | "boy";
  eyes: HeadFile["eyes"];
  uv: HeadFile["wrap"];
  mid: [number, number];
  map: HeadFile["map"];
  lines: Record<string, [number, number][]>;
  mouth: [number, number, number];
  chin: number;
  top: number;
}

const unzig = (u: number) => (u & 1 ? -((u + 1) >> 1) : u >> 1);

export function unpackHead(gz: Uint8Array): HeadFile {
  const b = gunzipSync(gz);
  const len = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(0, true);
  const m = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + len))) as Meta;
  let at = 4 + len;
  const plane = (n: number) => b.subarray(at, (at += n));
  const V = m.verts;
  const wide = (n: number) => ({ lo: plane(n), hi: plane(n) });
  const xyz = [0, 1, 2].map(() => wide(V));
  const nrm = [0, 1, 2].map(() => plane(V));
  const bon = [0, 1, 2, 3].map(() => plane(V));
  const wei = [0, 1, 2].map(() => plane(V));
  const ao = plane(V);
  const uvs = [0, 1].map(() => wide(V));
  const tg = plane(V);
  const ilo = plane(m.idx);
  const ihi = plane(m.idx);
  const position = new Float32Array(V * 3);
  const normal = new Int8Array(V * 4);
  const bones = new Uint8Array(V * 4);
  const shares = new Uint8Array(V * 4);
  const tag = new Uint8Array(V * 4);
  const uv = new Uint16Array(V * 2);
  const index = new Uint16Array(m.idx);
  for (const p of m.parts) {
    const [v0, nv] = p.v;
    const [i0, ni] = p.i;
    for (let k = 0; k < 3; k++) {
      let q = 0;
      let n = 0;
      for (let i = v0; i < v0 + nv; i++) {
        q += unzig(xyz[k]!.lo[i]! | (xyz[k]!.hi[i]! << 8));
        position[i * 3 + k] = q * m.grid + m.low[k]!;
        n = (n + nrm[k]![i]!) & 255;
        normal[i * 4 + k] = n;
      }
    }
    for (let k = 0; k < 2; k++) {
      let q = 0;
      for (let i = v0; i < v0 + nv; i++) uv[i * 2 + k] = q += unzig(uvs[k]!.lo[i]! | (uvs[k]!.hi[i]! << 8));
    }
    let lit = 0;
    let t = 0;
    for (let i = v0; i < v0 + nv; i++) {
      let rest = 255;
      for (let k = 0; k < 4; k++) bones[i * 4 + k] = bon[k]![i]!;
      for (let k = 0; k < 3; k++) rest -= shares[i * 4 + k + 1] = wei[k]![i]!;
      shares[i * 4] = rest;
      lit = (lit + ao[i]!) & 255;
      t = (t + tg[i]!) & 255;
      tag[i * 4] = p.s;
      tag[i * 4 + 1] = t;
      tag[i * 4 + 2] = lit;
    }
    let high = 0;
    for (let i = 0; i < ni; i++) {
      const v = high - (ilo[i0 + i]! | (ihi[i0 + i]! << 8));
      index[i0 + i] = v + v0;
      if (v === high) high++;
    }
  }
  const morphs = m.morphs.map(([name, n]) => {
    const gl = plane(n);
    const gh = plane(n);
    const d = [0, 1, 2].map(() => wide(n));
    const dn = [0, 1, 2].map(() => plane(n));
    const P = new Float32Array(V * 3);
    const N = new Float32Array(V * 3);
    for (let k = 0; k < 3; k++) {
      let i = 0;
      let q = 0;
      let r = 0;
      for (let j = 0; j < n; j++) {
        i += gl[j]! | (gh[j]! << 8);
        q += unzig(d[k]!.lo[j]! | (d[k]!.hi[j]! << 8));
        r = (r + dn[k]![j]!) & 255;
        P[i * 3 + k] = q * m.grid;
        N[i * 3 + k] = (r > 127 ? r - 256 : r) / 64;
      }
    }
    return { name, position: P, normal: N };
  });
  return { who: m.who, position, normal, bones, shares, tag, uv, index, morphs, slots: m.slots, eyes: m.eyes, mid: m.mid, mouth: m.mouth, chin: m.chin, top: m.top, wrap: m.uv, map: m.map, lines: m.lines };
}

export function headGeometry(h: HeadFile): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(h.position, 3));
  g.setAttribute("normal", new BufferAttribute(h.normal, 4, true));
  g.setAttribute("skinIndex", new BufferAttribute(h.bones, 4));
  g.setAttribute("skinWeight", new BufferAttribute(h.shares, 4, true));
  g.setAttribute("aTag", new BufferAttribute(h.tag, 4, true));
  g.setAttribute("aFace", new BufferAttribute(h.uv, 2, true));
  g.setIndex(new BufferAttribute(h.index, 1));
  g.morphTargetsRelative = true;
  g.morphAttributes.position = h.morphs.map((m) => new BufferAttribute(m.position, 3));
  g.morphAttributes.normal = h.morphs.map((m) => new BufferAttribute(m.normal, 3));
  return g;
}

export interface HeadUniforms {
  uFace: { value: Texture | null };
  uSkin: { value: Color };
  uIris: { value: Color };
  uLash: { value: Color };
  /** how wet the lips look, how big the pupils are, how far the mouth is open, - */
  uGlossy: { value: Vector4 };
  /** where the eyes look: [aside, up] (radians), how far they turn in, - */
  uGaze: { value: Vector4 };
  /** how far open each is */
  uLids: { value: Vector2 };
  uEyeR: { value: Vector4 };
  uEyeL: { value: Vector4 };
  /** the open lids' edges, seen from ahead: y = a + bx + cx² + dx³ from the eye's middle, x towards the temple */
  uLidUp: { value: Vector4 };
  uLidLow: { value: Vector4 };
  uMid: { value: Vector4 };
  uHeadX: { value: Vector3 };
  uHeadY: { value: Vector3 };
  uHeadZ: { value: Vector3 };
  uRimA: { value: Color };
  uRimB: { value: Color };
  uRim: { value: number };
  uFlash: { value: Vector4 };
}

/** a line's points as y = a + bx + cx² + dx³ */
function cubic(pts: readonly (readonly [number, number])[]): [number, number, number, number] {
  const A = Array.from({ length: 4 }, () => new Float64Array(5));
  for (const [x, y] of pts) {
    const p = [1, x, x * x, x * x * x];
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) A[i]![j]! += p[i]! * p[j]!;
      A[i]![4]! += p[i]! * y;
    }
  }
  for (let i = 0; i < 4; i++) {
    let k = i;
    for (let r = i + 1; r < 4; r++) if (Math.abs(A[r]![i]!) > Math.abs(A[k]![i]!)) k = r;
    [A[i], A[k]] = [A[k]!, A[i]!];
    for (let r = 0; r < 4; r++) {
      if (r === i) continue;
      const f = A[r]![i]! / (A[i]![i]! || 1e-30);
      for (let c = i; c < 5; c++) A[r]![c]! -= f * A[i]![c]!;
    }
  }
  return [0, 1, 2, 3].map((i) => A[i]![4]! / (A[i]![i]! || 1e-30)) as [number, number, number, number];
}

/** the edge of her lids round the screen's right eye, in two: the upper, the lower; x from the eye's middle */
export function lidLines(h: HeadFile, name = "open"): { up: [number, number][]; low: [number, number][] } {
  const e = h.eyes.R;
  const P = h.lines[`${name}R`]!.map(([x, y]) => [x - e[0], y + h.mid[1] - e[1]] as [number, number]);
  const n = P.length;
  let a = 0;
  let b = 0;
  P.forEach((p, i) => {
    if (p[0] < P[a]![0]) a = i;
    if (p[0] > P[b]![0]) b = i;
  });
  const walk = (i: number, j: number) => {
    const o: [number, number][] = [];
    for (let k = i; ; k = (k + 1) % n) {
      o.push(P[k]!);
      if (k === j) return o;
    }
  };
  const one = walk(a, b);
  const two = walk(b, a).reverse();
  const mean = (q: [number, number][]) => q.reduce((s, p) => s + p[1], 0) / q.length;
  return mean(one) > mean(two) ? { up: one, low: two } : { up: two, low: one };
}

export function headUniforms(h: HeadFile): HeadUniforms {
  const { up, low } = lidLines(h);
  return {
    uFace: { value: null },
    uSkin: { value: new Color("#ffd9c4") },
    uIris: { value: new Color("#6b3d22") },
    uLash: { value: new Color("#120c10") },
    uGlossy: { value: new Vector4(0.8, 0.40, 0, 0) },
    uGaze: { value: new Vector4() },
    uLids: { value: new Vector2(1, 1) },
    uEyeR: { value: new Vector4(...h.eyes.R) },
    uEyeL: { value: new Vector4(...h.eyes.L) },
    uLidUp: { value: new Vector4(...cubic(up)) },
    uLidLow: { value: new Vector4(...cubic(low)) },
    uMid: { value: new Vector4(h.mid[0], h.mid[1], h.mouth[1], h.who === "girl" ? 1 : 0) },
    uHeadX: { value: new Vector3(1, 0, 0) },
    uHeadY: { value: new Vector3(0, 1, 0) },
    uHeadZ: { value: new Vector3(0, 0, 1) },
    uRimA: { value: new Color("#ff5fa2") },
    uRimB: { value: new Color("#31b9ff") },
    uRim: { value: 0.9 },
    uFlash: { value: new Vector4(1, 1, 1, 0) },
  };
}

const VERT = /* glsl */ `
attribute vec4 aTag;
attribute vec2 aFace;
uniform vec4 uGlossy;
varying vec4 vTag;
varying vec2 vFace;
varying vec3 vRest;
`;

const FRAG = /* glsl */ `
varying vec4 vTag;
varying vec2 vFace;
varying vec3 vRest;
uniform sampler2D uFace;
uniform vec3 uSkin;
uniform vec3 uIris;
uniform vec3 uLash;
uniform vec4 uGlossy;
uniform vec4 uGaze;
uniform vec2 uLids;
uniform vec4 uEyeR;
uniform vec4 uEyeL;
uniform vec4 uLidUp;
uniform vec4 uLidLow;
uniform vec4 uMid;
uniform vec3 uHeadX;
uniform vec3 uHeadY;
uniform vec3 uHeadZ;
uniform vec3 uRimA;
uniform vec3 uRimB;
uniform float uRim;
uniform vec4 uFlash;
${SKIN_GLSL}
float cube(vec4 c, float x) { return c.x + x * (c.y + x * (c.z + x * c.w)); }
vec3 turnBy(vec3 d, vec2 g) { // aside, then up
  float cy = cos(g.x), sy = sin(g.x), cp = cos(g.y), sp = sin(g.y);
  d = vec3(d.x, d.y * cp + d.z * sp, d.z * cp - d.y * sp);
  return vec3(d.x * cy + d.z * sy, d.y, d.z * cy - d.x * sy);
}
vec3 turnBack(vec3 d, vec2 g) {
  float cy = cos(g.x), sy = sin(g.x), cp = cos(g.y), sp = sin(g.y);
  d = vec3(d.x * cy - d.z * sy, d.y, d.z * cy + d.x * sy);
  return vec3(d.x, d.y * cp - d.z * sp, d.z * cp + d.y * sp);
}
`;

const COLOR = /* glsl */ `
int slot = int(vTag.x * 255.0 + 0.5);
vec3 base = uSkin;
float rough = 0.50, hgt = 0.0, lips = 0.0, eye = 0.0, shade = 1.0, soft = 0.0, scalp = 0.0;
vec3 eyeN = vec3(0.0, 0.0, 1.0);
vec2 fp = vRest.xy - uMid.xy;
if (slot == SLOT_FACE) {
  vec4 pic = texture2D(uFace, vFace);
  base = pic.rgb;
  // under the hair it's scalp: dull, and dark between the roots
  scalp = clamp((1.0 - pic.a) * 2.0, 0.0, 1.0);
  base *= mix(1.0, 0.75 + 0.75 * vnoise(vRest.xz * vec2(900.0, 260.0) + vRest.y * 400.0), scalp);
  soft = 1.0 - scalp;
  float ring = 12.0 - 13.0 * vTag.y;
  lips = smoothstep(7.7, 6.9, ring);
  float front = smoothstep(0.0, 0.02, vRest.z - uEyeR.z + 0.01);
  // where skin shines: the forehead, down the nose, the chin, over the cheekbones
  float tz = exp(-pow(fp.x / 0.034, 2.0) - pow((fp.y - 0.052) / 0.026, 2.0)) * 0.55 + exp(-pow(fp.x / 0.0065, 2.0)) * smoothstep(-0.050, -0.040, fp.y) * smoothstep(0.022, 0.0, fp.y) * 0.95
    + exp(-pow(fp.x / 0.014, 2.0) - pow((fp.y - (uMid.z - uMid.y) + 0.030) / 0.010, 2.0)) * 0.5 + exp(-pow((abs(fp.x) - 0.049) / 0.016, 2.0) - pow((fp.y + 0.020) / 0.0085, 2.0)) * 0.70;
  rough = mix(0.56, 0.36, clamp(tz * front, 0.0, 1.0));
  // pores and fine lines, only as near as you'd see them
  float px = max(length(dFdx(vRest)), length(dFdy(vRest)));
  float near = smoothstep(0.00060, 0.00016, px);
  if (near > 0.0) hgt -= pores(vFace * vec2(1.0, 0.74)) * 0.000022 * near * (1.0 - lips);
  float line = vnoise(vec2(fp.x * 1500.0 + 2.0 * sin(fp.y * 300.0), fp.y * 120.0));
  hgt -= line * 0.00016 * lips * smoothstep(0.0011, 0.0004, px);
  rough = mix(mix(rough, mix(0.46, 0.24, uGlossy.x), lips), 0.95, scalp);
} else if (slot == SLOT_MAW) {
  base = vec3(0.34, 0.055, 0.065);
  rough = 0.30;
  shade = mix(0.10, 0.75, uGlossy.z) * smoothstep(-0.060, 0.0, vRest.z - uEyeR.z);
} else if (slot == SLOT_EYE) {
  float s = vTag.y > 0.5 ? 1.0 : -1.0;
  vec4 E = s > 0.0 ? uEyeR : uEyeL;
  vec3 d = (vRest - E.xyz) / E.w;
  vec2 g = vec2(uGaze.x - s * uGaze.z, uGaze.y);
  vec3 q = turnBack(d, g);
  vec3 Vw = inverseTransformDirection(normalize(vViewPosition), viewMatrix);
  vec3 Vq = turnBack(vec3(dot(Vw, uHeadX), dot(Vw, uHeadY), dot(Vw, uHeadZ)), g);
  float ri = uGaze.w;
  float flat_ = length(q.xy);
  // the iris lies a little behind the cornea
  vec2 ir = q.xy - Vq.xy / max(Vq.z, 0.35) * 0.115 * smoothstep(ri * 1.05, ri * 0.55, flat_);
  float r = length(ir) / ri, a = atan(ir.y, ir.x);
  float aa = 0.9 * max(fwidth(ir.x), fwidth(ir.y)) / ri + 0.02;
  vec3 white = mix(vec3(0.90, 0.885, 0.880), vec3(0.86, 0.62, 0.58), smoothstep(0.55, 0.98, abs(q.x)) * 0.75);
  white *= 1.0 - 0.10 * smoothstep(ri * 1.30, ri * 0.98, flat_);
  float f1 = vnoise(vec2(a * 9.0 + 40.0, r * 2.2)), f2 = vnoise(vec2(a * 27.0 + 90.0, r * 3.4));
  float fib = mix(f1, f2, 0.55);
  float coll = smoothstep(0.30, 0.0, abs(r - 0.56));
  // light comes in from above and gathers on the far side
  vec3 iris = uIris * mix(0.34, 1.0, fib) * mix(0.55, 1.35, smoothstep(0.55, -0.85, ir.y / ri + 0.25 * ir.x / ri));
  iris += uIris * vec3(1.15, 0.80, 0.50) * coll * (0.25 + 0.75 * f2) * smoothstep(0.35, -0.9, ir.y / ri) * 0.9;
  iris *= 1.0 - 0.80 * smoothstep(0.74, 1.02, r);
  iris = mix(iris, vec3(0.004, 0.003, 0.004), smoothstep(uGlossy.y + 0.05 + aa, uGlossy.y - aa, r));
  base = mix(white, iris, smoothstep(1.03 + aa, 0.97 - aa, r));
  // under the lids
  vec2 l = vec2((vRest.x - E.x) * s, vRest.y - E.y);
  float lo = cube(uLidLow, l.x), hi = mix(lo, cube(uLidUp, l.x), s > 0.0 ? uLids.x : uLids.y);
  shade = mix(0.34, 1.0, smoothstep(-0.0008, 0.0046, hi - l.y)) * mix(0.72, 1.0, smoothstep(-0.0004, 0.0018, l.y - lo));
  base = mix(base, vec3(0.80, 0.44, 0.40), smoothstep(-0.0102, -0.0142, l.x) * 0.85);
  // (shut, what's left of it in the corner is in the dark)
  base *= mix(vec3(0.16, 0.07, 0.07), vec3(1.0), smoothstep(0.02, 0.22, s > 0.0 ? uLids.x : uLids.y));
  float bulge = smoothstep(ri * 1.10, ri * 0.80, flat_);
  eyeN = turnBy(normalize(vec3(q.xy * (1.0 + 0.60 * bulge), q.z)), g);
  eye = 1.0;
  rough = 0.10;
} else if (slot == SLOT_LASH) {
  base = uLash;
  rough = 0.75;
} else if (slot == SLOT_TOOTH) {
  base = mix(vec3(0.86, 0.835, 0.785), vec3(0.62, 0.20, 0.20), vTag.y);
  rough = mix(0.16, 0.34, vTag.y);
  shade = mix(0.35, 1.0, uGlossy.z);
} else {
  base = vec3(0.66, 0.235, 0.225);
  rough = 0.34;
  hgt = vnoise(vRest.xz * 900.0) * 0.00012;
  shade = mix(0.25, 1.0, uGlossy.z);
}
diffuseColor.rgb = base;`;

const NORMAL = /* glsl */ `
vec3 smoothN = normal;
if (eye > 0.0) normal = smoothN = normalize(mat3(viewMatrix) * (uHeadX * eyeN.x + uHeadY * eyeN.y + uHeadZ * eyeN.z));
else if (slot != SLOT_LASH) normal = raised(normal, vViewPosition, hgt, faceDirection);`;

const LIGHT = /* glsl */ `
float lit = mix(0.20, 1.0, vTag.z) * shade;
reflectedLight.indirectDiffuse *= lit * (slot == SLOT_LASH ? 0.25 : 1.0);
reflectedLight.indirectSpecular *= slot == SLOT_LASH ? 0.0 : eye > 0.0 ? lit * 0.55 : lit * lit * 0.85 * (1.0 - scalp);
reflectedLight.directDiffuse *= mix(0.60, 1.0, vTag.z) * shade;
reflectedLight.directSpecular *= slot == SLOT_LASH ? 0.0 : eye > 0.0 ? 0.0 : lit;`;

const LAST = /* glsl */ `
{
  vec3 V = normalize(vViewPosition);
  if (soft > 0.0) outgoingLight += through(base, smoothN, V, vTag.z) * (1.0 - lips * 0.6);
  // a face is never in the dark, under a hat's brim either: a soft light from where you are, most where there's least (none of it
  // low on the neck, where the body's own skin goes on)
  if (soft > 0.0 || eye > 0.0) {
    float there = dot(outgoingLight, vec3(0.3, 0.6, 0.1));
    outgoingLight += base * vec3(1.0, 0.97, 0.94) * 0.17 * mix(1.0, 0.25, smoothstep(0.12, 0.50, there)) * pow(saturate(dot(smoothN, V)), 1.5) * mix(0.35, 1.0, vTag.z) * shade * (1.0 - scalp) * smoothstep(-0.175, -0.115, fp.y);
  }
  if (eye > 0.0) {
    // what the eye mirrors: a big soft lamp up on the left, a small one low on the right
    vec3 R = inverseTransformDirection(reflect(-V, normal), viewMatrix);
    vec3 D1 = normalize(vec3(-0.40, 0.48, 0.78)), X1 = normalize(cross(vec3(0.0, 1.0, 0.0), D1)), Y1 = cross(D1, X1);
    float z1 = dot(R, D1);
    vec2 b1 = abs(vec2(dot(R, X1), dot(R, Y1)) / max(z1, 0.05));
    float lamp = z1 > 0.0 ? smoothstep(0.30, 0.22, b1.x) * smoothstep(0.36, 0.28, b1.y) : 0.0;
    float low = smoothstep(0.975, 0.990, dot(R, normalize(vec3(0.55, -0.22, 0.80))));
    outgoingLight += vec3(1.0, 0.985, 0.97) * (lamp * 1.05 + low * 0.28) * smoothstep(0.25, 0.8, shade);
  }
  if (slot != SLOT_MAW) {
    float edge = pow(1.0 - saturate(dot(smoothN, V)), 2.8);
    // (the nose's own hollows get none of it)
    if (slot == SLOT_FACE) edge *= 1.0 - 0.85 * exp(-pow(fp.x / 0.017, 2.0) - pow((fp.y + 0.041) / 0.0090, 2.0)) * step(0.0, vRest.z - uEyeR.z);
    outgoingLight += mix(uRimA, uRimB, smoothstep(-0.35, 0.35, smoothN.x)) * edge * uRim * mix(0.15, 1.0, vTag.z * vTag.z) * (0.55 + 0.45 * smoothstep(-0.6, 0.5, smoothN.y)) * (eye > 0.0 || slot > SLOT_EYE ? 0.0 : 0.62 - 0.44 * scalp);
  }
}
#include <opaque_fragment>`;

export function headMaterial(h: HeadFile, u: HeadUniforms): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, envMapIntensity: 1 });
  const at = (n: string) => h.slots.indexOf(n);
  const defs = `#define SLOT_FACE ${at("face")}\n#define SLOT_MAW ${at("maw")}\n#define SLOT_EYE ${at("eye")}\n#define SLOT_LASH ${at("lash")}\n#define SLOT_TOOTH ${at("tooth")}\n`;
  m.customProgramCacheKey = () => `head${h.slots.join()}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${defs}${VERT}`).replace("#include <begin_vertex>", "#include <begin_vertex>\nvTag = aTag;\nvFace = aFace;\nvRest = position;")
      // what's inside the mouth isn't drawn while that's shut (thin parts of it, seen on edge, came out on the skin as specks);
      // else as if it lay 6 mm deeper: in a wide smile it comes as near as that to the skin from behind
      .replace("#include <project_vertex>", `#include <project_vertex>
{
  float inside = aTag.x * 255.0;
  if (inside > 0.5 && (inside < float(SLOT_EYE) - 0.5 || inside > float(SLOT_LASH) + 0.5)) {
    vec4 back = projectionMatrix * vec4(0.0, 0.0, mvPosition.z - 0.006, 1.0);
    gl_Position = uGlossy.z < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(gl_Position.xy, back.z / back.w * gl_Position.w, gl_Position.w);
  }
}`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${defs}${FRAG}`)
      .replace("#include <lights_physical_pars_fragment>", LIGHT_PARS)
      .replace("#include <color_fragment>", COLOR)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = rough;\nskinSoft = soft;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = 0.0;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${NORMAL}`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += uFlash.rgb * uFlash.w;")
      .replace("#include <aomap_fragment>", LIGHT)
      .replace("#include <opaque_fragment>", LAST);
  };
  return m;
}
