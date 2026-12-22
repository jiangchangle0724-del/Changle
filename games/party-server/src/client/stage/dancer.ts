// One dancer on the stage: the pieces its outfit needs from the pack, joined into a single mesh on its
// bones and drawn in one go. Each piece takes its colour from the outfit's palette; the face's features
// and the hands' shapes are switched, moved and squashed in the shader, so a wink or a fist costs
// nothing. Lit as the site's toys are: glossy, darker in its folds, pink and cyan along its edges.
import { BufferAttribute, BufferGeometry, Color, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, Skeleton, SkinnedMesh, Vector3, Vector4, type Texture } from "three";
import type { Face } from "../coach/style";
import type { Pose } from "../coach/pose";
import { Bones, type Build } from "./bones";
import type { Dress, SlotName } from "./dress";
import type { Pack, Piece } from "./pack";

export type HandShape = "open" | "fist" | "point" | "thumb" | "vee";
export const HAND_SHAPES: readonly HandShape[] = ["open", "fist", "point", "thumb", "vee"];

const SLOTS_MAX = 24;
/** the switches: 0 is always on; then the face's features; then each side's hand shapes */
const SWITCHES = 32;

/** What each face shows. */
const FACES: Record<Face | "star" | "sleepy", { on: string[]; brows?: [number, number, number]; big?: number }> = {
  smile: { on: ["eyeR", "eyeL", "smile"] },
  grin: { on: ["eyeR", "eyeL", "grin"] },
  laugh: { on: ["happyR", "happyL", "laugh"] },
  cool: { on: ["eyeR", "eyeL", "smirk", "browR", "browL"], brows: [-0.004, 0.24, 0.24] },
  smug: { on: ["eyeR", "eyeL", "smirk", "browR", "browL"], brows: [0.004, 0.20, -0.16] },
  wink: { on: ["eyeR", "happyL", "grin"] },
  wow: { on: ["eyeR", "eyeL", "o", "browR", "browL"], brows: [0.022, -0.10, -0.10], big: 1.16 },
  shy: { on: ["shutR", "shutL", "smile"] },
  focus: { on: ["eyeR", "eyeL", "flat", "browR", "browL"], brows: [-0.010, 0.30, 0.30] },
  star: { on: ["starR", "starL", "laugh"] },
  sleepy: { on: ["shutR", "shutL", "flat"] },
};
export type FaceName = keyof typeof FACES;

/** How a surface takes the light: roughness, metalness, how much it shines by itself. */
const FINISH: Partial<Record<SlotName, [number, number, number]>> = {
  skin: [0.36, 0, 0.05],
  ink: [0.14, 0, 0],
  white: [0.16, 0, 0.35],
  glass: [0.06, 0.1, 0],
  gold: [0.24, 0.9, 0.06],
  glow: [0.38, 0, 0.62],
  glove: [0.40, 0, 0.10],
  sole: [0.42, 0, 0.08],
  cheek: [0.55, 0, 0.12],
  top: [0.46, 0, 0.02],
  pants: [0.50, 0, 0],
  hair: [0.26, 0, 0],
};

const VERT_HEAD = /* glsl */ `
attribute vec4 aTag;
uniform vec4 uSw[${SWITCHES}];
uniform vec4 uPv[${SWITCHES}];
`;
const VERT_BODY = /* glsl */ `
vec3 transformed = vec3(position);
int sw = int(aTag.y + 0.5);
if (sw > 0) {
  vec4 s = uSw[sw];
  vec4 pv = uPv[sw];
  vec3 q = transformed - pv.xyz;
  float cs = cos(pv.w), sn = sin(pv.w);
  q.xy = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y);
  transformed = pv.xyz + q * vec3(s.z, s.w, max(s.z, s.w)) + vec3(s.xy, 0.0);
}
`;

/** the parts of the shader that don't change from dancer to dancer, for its own uniforms */
interface Uniforms {
  uCol: { value: Vector4[] };
  uMat: { value: Vector4[] };
  uSw: { value: Vector4[] };
  uPv: { value: Vector4[] };
  uStripe: { value: Vector4 };
  uPrint: { value: Texture | null };
  uPrintOn: { value: number };
  uRimA: { value: Color };
  uRimB: { value: Color };
  uRim: { value: number };
  uFlash: { value: Vector4 };
  uShort: { value: Vector3 };
  uWrong: { value: Float32Array };
}
const BONES_MAX = 24;

function material(u: Uniforms): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1, envMapIntensity: 1 });
  m.customProgramCacheKey = () => "dancer";
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
${VERT_HEAD}
uniform vec4 uCol[${SLOTS_MAX}];
uniform vec4 uMat[${SLOTS_MAX}];
uniform float uWrong[${BONES_MAX}];
varying vec4 vCol;
varying vec4 vMat;
varying vec3 vRest;
varying vec3 vRestN;
varying float vLit;
varying float vWrong;`,
      )
      .replace(
        "#include <begin_vertex>",
        `${VERT_BODY}
int sl = int(aTag.x + 0.5);
vCol = uCol[sl];
vMat = vec4(uMat[sl].xyz, aTag.x);
vRest = position;
vRestN = normal;
vLit = aTag.z / 255.0;
vWrong = uWrong[int(skinIndex.x + 0.5)] * skinWeight.x + uWrong[int(skinIndex.y + 0.5)] * skinWeight.y;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec4 vCol;
varying vec4 vMat;
varying vec3 vRest;
varying vec3 vRestN;
varying float vLit;
varying float vWrong;
uniform vec4 uCol[${SLOTS_MAX}];
uniform vec4 uStripe;
uniform sampler2D uPrint;
uniform float uPrintOn;
uniform vec3 uRimA;
uniform vec3 uRimB;
uniform float uRim;
uniform vec4 uFlash;
uniform vec3 uShort;
float band(float d, float w) { float a = fwidth(d) + 1e-5; return 1.0 - smoothstep(w - a, w + a, abs(d)); }`,
      )
      .replace(
        "#include <color_fragment>",
        `vec3 base = vCol.rgb;
float glow = vCol.a;
bool isTop = abs(vMat.w - 6.0) < 0.5;
bool isPants = abs(vMat.w - 8.0) < 0.5;
if (uStripe.w > 0.5) {
  // a stripe from the collar down each sleeve, and down the outside of each leg
  float side = isTop ? smoothstep(0.30, 0.46, vRestN.y) : isPants ? smoothstep(0.35, 0.6, vRestN.x * sign(vRest.x)) : 0.0;
  float z = vRest.z + 0.004;
  float k = max(band(z, 0.0085), uStripe.w > 1.5 ? band(abs(z) - 0.0185, 0.0042) : 0.0);
  base = mix(base, uStripe.rgb, side * k);
}
if (isTop && uShort.x > 0.0) {
  // short sleeves: bare from so far along the arm
  float arm = (abs(vRest.x) - 0.19) * 0.883 + (1.355 - vRest.y) * 0.469;
  float a = fwidth(arm) + 1e-5;
  base = mix(base, uCol[0].rgb, smoothstep(uShort.x - a, uShort.x + a, arm) * step(0.17, abs(vRest.x)));
}
if (isPants && uShort.y > 0.0) {
  float leg = 0.835 - vRest.y;
  float a = fwidth(leg) + 1e-5;
  base = mix(base, uCol[0].rgb, smoothstep(uShort.y - a, uShort.y + a, leg));
}
if (isTop && uPrintOn > 0.5 && vRestN.z > 0.1) {
  vec2 uv = vec2(vRest.x / 0.24 + 0.5, (vRest.y - 1.045) / 0.24);
  if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
    vec4 pr = texture2D(uPrint, uv);
    base = mix(base, pr.rgb, pr.a * smoothstep(0.1, 0.3, vRestN.z));
  }
}
base = mix(base, vec3(1.0, 0.05, 0.12), vWrong * 0.85);
glow += vWrong * 0.55;
diffuseColor.rgb = base;`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vMat.x;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vMat.y;")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += base * glow + uFlash.rgb * uFlash.w;")
      .replace(
        "#include <aomap_fragment>",
        `float lit = mix(0.30, 1.0, vLit);
reflectedLight.indirectDiffuse *= lit;
reflectedLight.indirectSpecular *= lit * lit;
reflectedLight.directDiffuse *= mix(0.72, 1.0, vLit);
reflectedLight.directSpecular *= lit;`,
      )
      .replace(
        "#include <opaque_fragment>",
        `vec3 vdir = normalize(vViewPosition);
float edge = pow(1.0 - saturate(dot(normal, vdir)), 2.4);
outgoingLight += mix(uRimA, uRimB, smoothstep(-0.35, 0.35, normal.x)) * edge * uRim * mix(0.35, 1.0, vLit) * (0.55 + 0.45 * smoothstep(-0.6, 0.5, normal.y));
#include <opaque_fragment>`,
      );
  };
  return m;
}

function depth(u: Uniforms): MeshDepthMaterial {
  const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  m.customProgramCacheKey = () => "dancer-depth";
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSw: u.uSw, uPv: u.uPv });
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${VERT_HEAD}`).replace("#include <begin_vertex>", VERT_BODY);
  };
  return m;
}

const BODY = ["head", "neck", "top", "pants", "hem", "collar", "cuffs", "ankles", "shoe", "sole"];

export class Dancer {
  readonly bones: Bones;
  readonly mesh: SkinnedMesh;
  private readonly u: Uniforms;
  private readonly slotOf: Map<string, number>;
  private readonly featAt: Map<string, number>;
  private readonly handAt: Map<string, number>;
  private readonly own: { mat: MeshStandardMaterial; depth: MeshDepthMaterial };
  /** each switch as it is, and as it's going to be (0 off, 1 on) */
  private readonly now = new Float32Array(SWITCHES).fill(0);
  private readonly want = new Float32Array(SWITCHES).fill(0);
  private face: FaceName = "smile";
  private hands: { R: HandShape; L: HandShape } = { R: "open", L: "open" };
  private blinkAt = 0;
  private gaze = { x: 0, y: 0, toX: 0, toY: 0, at: 0 };
  private brow = { up: 0, r: 0, l: 0 };
  private dressed: Dress | null = null;
  private secs = 0;
  private flash = 0;

  constructor(
    private readonly pack: Pack,
    private readonly o: { small?: boolean; build?: Build } = {},
  ) {
    this.bones = new Bones(pack, o.build);
    this.slotOf = new Map(pack.slots.map((s, i) => [s, i]));
    this.featAt = new Map(pack.feats.map((f, i) => [f, i + 1]));
    this.handAt = new Map();
    let k = pack.feats.length + 1;
    for (const s of ["R", "L"]) for (const h of HAND_SHAPES) this.handAt.set(h + s, k++);
    const v4 = (n: number, f: () => Vector4) => Array.from({ length: n }, f);
    this.u = {
      uCol: { value: v4(SLOTS_MAX, () => new Vector4(1, 1, 1, 0)) },
      uMat: { value: v4(SLOTS_MAX, () => new Vector4(0.4, 0, 0, 0)) },
      uSw: { value: v4(SWITCHES, () => new Vector4(0, 0, 1, 1)) },
      uPv: { value: v4(SWITCHES, () => new Vector4(0, 0, 0, 0)) },
      uStripe: { value: new Vector4(1, 1, 1, 0) },
      uPrint: { value: null },
      uPrintOn: { value: 0 },
      uRimA: { value: new Color("#ff5fa2") },
      uRimB: { value: new Color("#31b9ff") },
      uRim: { value: 0.9 },
      uFlash: { value: new Vector4(1, 1, 1, 0) },
      uShort: { value: new Vector3(0, 0, 0) },
      uWrong: { value: new Float32Array(BONES_MAX) },
    };
    for (const p of pack.groups.get("face") ?? []) if (p.pivot) this.u.uPv.value[p.feat + 1]!.set(p.pivot[0], p.pivot[1], p.pivot[2], 0);
    for (const s of ["R", "L"] as const) {
      const at = pack.bones.find((b) => b.name === `hand${s}`)!.at;
      for (const h of HAND_SHAPES) this.u.uPv.value[this.handAt.get(h + s)!]!.set(at[0], at[1], at[2], 0);
    }
    this.own = { mat: material(this.u), depth: depth(this.u) };
    this.mesh = new SkinnedMesh(new BufferGeometry(), this.own.mat);
    this.mesh.customDepthMaterial = this.own.depth;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.add(this.bones.root);
    this.mesh.bindMode = "attached";
    this.mesh.bind(new Skeleton(this.bones.list, this.bones.inverses), this.mesh.matrixWorld);
    this.setFace("smile");
    this.setHands("open", "open");
    this.now.set(this.want);
  }

  /** Dress it: the pieces, and their colours. The same pieces in other colours only change the colours. */
  wear(d: Dress) {
    const was = this.dressed;
    this.dressed = d;
    for (const [name, i] of this.slotOf) {
      const c = new Color(d.dye[name as SlotName] ?? "#ffffff");
      const f = FINISH[name as SlotName] ?? [0.40, 0, 0.02];
      const f2 = d.finish?.[name as SlotName] ?? f;
      this.u.uCol.value[i]!.set(c.r, c.g, c.b, f2[2]);
      this.u.uMat.value[i]!.set(f2[0], f2[1], 0, 0);
    }
    const st = new Color(d.stripe ?? "#ffffff");
    this.u.uStripe.value.set(st.r, st.g, st.b, d.stripe ? (d.stripes === 3 ? 2 : 1) : 0);
    this.u.uShort.value.set(d.sleeves ?? 0, d.legs ?? 0, 0);
    this.u.uPrint.value = (d.print as Texture | null | undefined) ?? null;
    this.u.uPrintOn.value = d.print ? 1 : 0;
    if (was && was.wear.join() === d.wear.join()) return;
    const groups = [...BODY, ...(this.o.small ? [] : ["laces"])].map((g) => (this.o.small && this.pack.groups.has(`s-${g}`) ? `s-${g}` : g));
    // (no shoes under a hat, no: every body has every part; short of one, the outfit says so)
    const bare = new Set((d.without ?? []).flatMap((g) => [g, `s-${g}`]));
    const pieces: [Piece, number, number][] = [];
    for (const g of [...groups.filter((g) => !bare.has(g)), "face", ...d.wear]) for (const p of this.pack.groups.get(g.replace(/@.*/, "")) ?? []) if (!(p.feat >= 0 && bare.has(this.pack.feats[p.feat]!))) pieces.push([p, p.feat >= 0 ? p.feat + 1 : 0, g.endsWith("@back") ? 1 : 0]);
    for (const h of HAND_SHAPES) {
      const g = this.o.small && this.pack.groups.has(`s-hand-${h}`) ? `s-hand-${h}` : `hand-${h}`;
      for (const [i, p] of (this.pack.groups.get(g) ?? []).entries()) pieces.push([p, this.handAt.get(h + (i ? "L" : "R"))!, 0]);
    }
    const nv = pieces.reduce((a, [p]) => a + p.share.length, 0);
    const ni = pieces.reduce((a, [p]) => a + p.index.length, 0);
    const pos = new Float32Array(nv * 3);
    const nrm = new Int8Array(nv * 4);
    const si = new Uint8Array(nv * 4);
    const sw = new Uint8Array(nv * 4);
    const tag = new Uint8Array(nv * 4);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    const hz = this.pack.head.c[2] - 0.008;
    let v = 0;
    let i = 0;
    for (const [p, sWitch, back] of pieces) {
      const n = p.share.length;
      for (let k = 0; k < n; k++) {
        const f = back ? -1 : 1;
        // (worn backwards: turned half round the head)
        pos[(v + k) * 3] = p.pos[k * 3]! * f;
        pos[(v + k) * 3 + 1] = p.pos[k * 3 + 1]!;
        pos[(v + k) * 3 + 2] = back ? 2 * hz - p.pos[k * 3 + 2]! : p.pos[k * 3 + 2]!;
        nrm[(v + k) * 4] = p.nrm[k * 3]! * f;
        nrm[(v + k) * 4 + 1] = p.nrm[k * 3 + 1]!;
        nrm[(v + k) * 4 + 2] = p.nrm[k * 3 + 2]! * f;
        si[(v + k) * 4] = p.bones[k * 2]!;
        si[(v + k) * 4 + 1] = p.bones[k * 2 + 1]!;
        sw[(v + k) * 4] = p.share[k]!;
        sw[(v + k) * 4 + 1] = 255 - p.share[k]!;
        tag[(v + k) * 4] = p.slot;
        tag[(v + k) * 4 + 1] = sWitch;
        tag[(v + k) * 4 + 2] = p.ao[k]!;
      }
      for (let k = 0; k < p.index.length; k++) idx[i + k] = p.index[k]! + v;
      v += n;
      i += p.index.length;
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(pos, 3));
    geo.setAttribute("normal", new BufferAttribute(nrm, 4, true));
    geo.setAttribute("skinIndex", new BufferAttribute(si, 4));
    geo.setAttribute("skinWeight", new BufferAttribute(sw, 4, true));
    geo.setAttribute("aTag", new BufferAttribute(tag, 4));
    geo.setIndex(new BufferAttribute(idx, 1));
    this.mesh.geometry.dispose();
    this.mesh.geometry = geo;
  }

  /** The colours along its edges, and how strong (the stage's lights). */
  rim(a: Color, b: Color, k: number) {
    this.u.uRimA.value.copy(a);
    this.u.uRimB.value.copy(b);
    this.u.uRim.value = k;
  }

  /** These bones red (the parts a camera saw wrong), or none. */
  tint(bones: readonly string[] | null) {
    const w = this.u.uWrong.value;
    w.fill(0);
    if (bones) for (const [i, b] of this.pack.bones.entries()) if (bones.includes(b.name)) w[i] = 1;
  }

  /** A flash all over (a beat hit), fading by itself. */
  light(color: Color, k: number) {
    this.u.uFlash.value.set(color.r, color.g, color.b, 0);
    this.flash = Math.max(this.flash, k);
  }

  setFace(name: FaceName) {
    this.face = name;
    const on = new Set(FACES[name].on);
    for (const [f, i] of this.featAt) this.want[i] = on.has(f) || f === "pip" || f.startsWith("cheek") ? 1 : 0;
  }

  setHands(R: HandShape, L: HandShape) {
    this.hands = { R, L };
    for (const h of HAND_SHAPES) {
      this.want[this.handAt.get(`${h}R`)!] = h === R ? 1 : 0;
      this.want[this.handAt.get(`${h}L`)!] = h === L ? 1 : 0;
    }
  }

  get handShapes() {
    return this.hands;
  }

  /** Into a pose; `dt` seconds since the last (0: a still picture, everything in place at once). */
  frame(p: Pose, dt: number) {
    this.bones.apply(p, dt);
    this.secs += dt;
    // features come and go with a pop
    const k = dt > 0 ? 1 - Math.exp(-dt / 0.035) : 1;
    for (let i = 1; i < SWITCHES; i++) this.now[i]! += (this.want[i]! - this.now[i]!) * k;
    // now and then a blink, and a look to one side
    let shut = 0;
    if (dt > 0) {
      if (this.secs > this.blinkAt + 0.16) this.blinkAt = this.secs + 1.6 + Math.random() * 3.2;
      const b = this.secs - this.blinkAt;
      if (b > 0 && b < 0.16) shut = Math.sin((b / 0.16) * Math.PI);
      const g = this.gaze;
      if (this.secs > g.at) {
        g.at = this.secs + 0.9 + Math.random() * 2.4;
        const away = Math.random() < 0.45;
        g.toX = away ? (Math.random() - 0.5) * 0.030 : 0;
        g.toY = away ? (Math.random() - 0.4) * 0.012 : 0;
      }
      g.x += (g.toX - g.x) * (1 - Math.exp(-dt / 0.05));
      g.y += (g.toY - g.y) * (1 - Math.exp(-dt / 0.05));
    }
    const f = FACES[this.face];
    const br = f.brows ?? [0, 0, 0];
    this.brow.up += (br[0] - this.brow.up) * k;
    this.brow.r += (br[1] - this.brow.r) * k;
    this.brow.l += (br[2] - this.brow.l) * k;
    const big = f.big ?? 1;
    for (const [name, i] of this.featAt) {
      const s = this.now[i]! * (name.startsWith("eye") ? big : 1);
      const v = this.u.uSw.value[i]!;
      const eye = name.startsWith("eye");
      v.set(eye || name === "shutR" || name === "shutL" ? this.gaze.x : name.startsWith("brow") ? this.gaze.x * 0.6 : name === "pip" || name.startsWith("cheek") ? 0 : this.gaze.x * 0.35, (eye ? this.gaze.y : 0) + (name.startsWith("brow") ? this.brow.up : 0), s, eye ? s * (1 - 0.92 * shut) : s);
      // (a positive tilt drops the brow's inner end: cross)
      if (name === "browR") this.u.uPv.value[i]!.w = this.brow.r;
      if (name === "browL") this.u.uPv.value[i]!.w = -this.brow.l;
    }
    for (const i of this.handAt.values()) {
      const s = this.now[i]!;
      this.u.uSw.value[i]!.set(0, 0, s < 0.02 ? 0 : s, s < 0.02 ? 0 : s);
    }
    this.flash = Math.max(0, this.flash - dt * 3.2);
    this.u.uFlash.value.w = this.flash;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.own.mat.dispose();
    this.own.depth.dispose();
    this.mesh.skeleton.dispose();
  }
}
