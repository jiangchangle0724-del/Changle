// A dance teacher on the stage: a head (head.ts), hair (hair.ts) and everything else, the clothes and the skin
// between them (suit.ts), three meshes on one set of bones (body.ts). What a surface is made of comes with its
// colour: skin that lets a little light through, knitted bands, cloth, metal, the glove that glows. The face's
// picture is painted once, when a teacher's dressed (makeup.ts); its looks are shapes that mix (face.ts).
import { BufferAttribute, BufferGeometry, Color, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, Skeleton, SkinnedMesh, Vector2, Vector3, Vector4, type Object3D, type Texture, type WebGLRenderer } from "three";
import type { Pose } from "../coach/pose";
import { Body, type Fit } from "./body";
import { LOOKS, SHAPES, type FaceName, type Look } from "./face";
import type { Grip } from "./fingers";
import { hairMaterial, hairUniforms, type HairUniforms } from "./hair";
import { headGeometry, headMaterial, headUniforms, type HeadFile, type HeadUniforms } from "./head";
import { faceTexture, type Makeup } from "./makeup";
import { LIGHT_PARS, SKIN_GLSL } from "./skin";
import type { Suit } from "./suit";
import { PARTS, PATTERNS, WEAVE_GLSL, type Part, type Pattern } from "./weave";

export type { FaceName } from "./face";
const SLOTS = 32;
export type Stuff = "plain" | "skin" | "hair" | "cloth" | "knit" | "metal" | "glow" | "satin" | "denim" | "sequin";
const STUFF: readonly Stuff[] = ["plain", "skin", "hair", "cloth", "knit", "metal", "glow", "satin", "denim", "sequin"];
/** roughness, metalness, how much it shines by itself */
const FINISH: Record<Stuff, readonly [number, number, number]> = {
  plain: [0.42, 0, 0.02],
  skin: [0.46, 0, 0.03],
  hair: [0.52, 0, 0],
  cloth: [0.72, 0, 0.02],
  knit: [0.80, 0, 0.03],
  metal: [0.24, 0.95, 0.04],
  glow: [0.45, 0, 0.62],
  satin: [0.30, 0.10, 0.03],
  denim: [0.82, 0, 0],
  sequin: [0.24, 0.80, 0.10],
};

export interface Paint {
  color: string;
  stuff?: Stuff;
  finish?: readonly [number, number, number];
  /** what's all over it: which pattern, its colour, how big one of it is (m), how much of the colour (1) */
  all?: readonly [Pattern, string, number, number?];
}

/** Everything about one costume that isn't its shape. */
export interface Attire {
  /** each colour of the suit's file */
  dye: Record<string, string | Paint>;
  fit?: Fit;
  /** hair that runs into another colour from so far along to its tips */
  tips?: readonly [color: string, from: number, to: number, much: number];
  eyes?: string;
  brows?: string;
  lips?: readonly [color: string, much: number];
  /** what's on the eyelids, and little stones under the eyes */
  shadow?: readonly [color: string, much: number];
  gems?: string;
  /** brows how thick (1: hers), how arched; a line along the lashes and its wing (m); the cheeks; freckles */
  browed?: number;
  arch?: number;
  liner?: readonly [much: number, wing: number];
  blush?: readonly [color: string, much: number];
  freckles?: number;
  /** a stripe down the sleeves and the legs (its colour; how many lines: 1 to 3) */
  stripe?: string;
  lines?: 1 | 2 | 3;
  /** the top is long: it hangs round the legs */
  robe?: boolean;
  /** what's on the chest: where (m up), how wide */
  print?: Texture | null;
  printAt?: readonly [up: number, wide: number];
}

interface Uniforms {
  uCol: { value: Vector4[] };
  uMat: { value: Vector4[] };
  /** each colour: which part of the body, which pattern, how big, how much it folds; the pattern's colour and how much of it */
  uWear: { value: Vector4[] };
  uInk: { value: Vector4[] };
  uBend: { value: Vector4 };
  uTrunk: { value: Vector4 };
  uHems: { value: Vector4 };
  uFrame: { value: Vector4 };
  uStripe: { value: Vector4 };
  uPrint: { value: Texture | null };
  uPrintAt: { value: Vector4 };
  uRimA: { value: Color };
  uRimB: { value: Color };
  uRim: { value: number };
  uFlash: { value: Vector4 };
  /** the thighs and shins as capsules, for what hangs round them */
  uLegs: { value: Vector4[] };
  /** how much further out than a leg what hangs round it has to be (there are trousers under it) */
  uHang: { value: number };
}

const VERT = /* glsl */ `
attribute vec4 aTag;
attribute vec4 aRun;
uniform vec4 uCol[${SLOTS}];
uniform vec4 uMat[${SLOTS}];
uniform vec4 uWear[${SLOTS}];
uniform vec4 uInk[${SLOTS}];
uniform vec4 uLegs[8];
uniform float uHang;
varying vec4 vCol;
varying vec4 vMat;
varying vec4 vWear;
varying vec4 vInk;
varying vec4 vRun;
varying vec4 vTag;
varying vec3 vRest;
varying vec3 vRestN;
/** a skirt, an apron: outside the legs, wherever they go; over: how much further out again, for what lies on top of it */
vec3 outOfLegs(vec3 p, float over) {
  for (int i = 0; i < 4; i++) {
    vec3 a = uLegs[i * 2].xyz, b = uLegs[i * 2 + 1].xyz;
    // (where it joins the hips a thigh reaches no further out than they do)
    if ((i & 1) == 0) a += (uLegs[i == 0 ? 4 : 0].xyz - a) * 0.13;
    vec3 d = b - a;
    float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0);
    vec3 q = a + d * t;
    // (trousers stand off the knee more than the hip)
    float r = mix(uLegs[i * 2].w, uLegs[i * 2 + 1].w, t) + uHang * (1.0 + 1.8 * ((i & 1) == 0 ? t : 1.0 - t)) + over;
    vec3 o = p - q;
    float l = length(o);
    if (l < r) {
      vec3 mid = vec3(q.x * 0.55, q.y, q.z - 0.02);
      vec3 n = normalize(o + (p - mid) * 0.35 + 1e-5);
      p = q + n * r;
    }
  }
  return p;
}`;

const FRAG = /* glsl */ `
varying vec4 vCol;
varying vec4 vMat;
varying vec4 vWear;
varying vec4 vInk;
varying vec4 vRun;
varying vec4 vTag;
varying vec3 vRest;
varying vec3 vRestN;
uniform vec4 uStripe;
uniform sampler2D uPrint;
uniform vec4 uPrintAt;
uniform vec3 uRimA;
uniform vec3 uRimB;
uniform float uRim;
uniform vec4 uFlash;
${SKIN_GLSL}
${WEAVE_GLSL}
float band(float d, float w) { float a = fwidth(d) + 1e-5; return 1.0 - smoothstep(w - a, w + a, abs(d)); }
`;

const COLOR = /* glsl */ `
vec3 base = vCol.rgb;
float glow = vCol.a;
int stuff = int(vMat.w + 0.5);
int slot = int(vTag.x * 255.0 + 0.5);
float hgt = 0.0;
float deep = 1.0;
float soft = 0.0;
float rough = vMat.x;
vec3 tilt = vec3(0.0);
bool woven = stuff == 3 || stuff == 7 || stuff == 8 || stuff == 9;
if (stuff == 1) {
  // skin: redder where the bones are near it (knees, elbows, knuckles, fingertips), paler between
  soft = 1.0;
  vec3 P = vec3(abs(vRest.x), vRest.yz);
  vec3 k = P - vec3(uFrame.z + 0.0346, 0.446, 0.046), e = P - vec3(uFrame.x + 0.256, 1.219, -0.034);
  float knee = exp(-dot(k.xy, k.xy) / 0.0011) * smoothstep(-0.02, 0.02, P.z), elbow = exp(-dot(e, e) / 0.0016);
  float arm = P.x - uFrame.x, tips = smoothstep(0.628, 0.676, arm), knuckles = exp(-pow((arm - 0.585) / 0.013, 2.0)) * smoothstep(-0.2, 0.6, vRestN.y);
  base = mix(base, base * vec3(1.01, 0.70, 0.66), clamp(knee * 0.42 + elbow * 0.42 + tips * 0.40 + knuckles * 0.28, 0.0, 0.6));
  base *= 0.965 + 0.07 * vnoise(vRest.xy * 46.0 + vRest.z * 31.0);
  float px = max(length(dFdx(vRest)), length(dFdy(vRest))), near = smoothstep(0.00060, 0.00016, px);
  if (near > 0.0) hgt = -pores(vec2(vRest.x + vRest.z * 0.7, vRest.y) * 3.6) * 0.000022 * near;
  rough = 0.50;
} else if (stuff == 4) {
  float th = atan(vRun.y, vRun.x) * vRun.w * 127.0;
  float fine = clamp(1.4 - fwidth(th) * 0.75, 0.0, 1.0);
  base *= 0.86 + 0.14 * cos(th) * fine + 0.05 * (1.0 - fine);
}
if (uStripe.w > 0.5) {
  // down the outside of each sleeve and leg
  bool sleeve = vRest.y > 1.02 && abs(vRest.x) > 0.13;
  bool leg = vRest.y < 0.93;
  float side = (stuff == 3 || stuff == 7) && sleeve ? smoothstep(0.25, 0.45, vRestN.y) : (stuff == 3 || stuff == 7 || stuff == 8) && leg ? smoothstep(0.30, 0.55, vRestN.x * sign(vRest.x)) : 0.0;
  if (side > 0.0) {
    float z = vRest.z + 0.004;
    float k = uStripe.w > 2.5 ? max(band(z, 0.0058), band(abs(z) - 0.0170, 0.0058)) : uStripe.w > 1.5 ? band(abs(z) - 0.0100, 0.0062) : band(z, 0.0100);
    base = mix(base, uStripe.rgb, side * k);
  }
}
if (uPrintAt.w > 0.5 && (stuff == 3 || stuff == 7) && vRestN.z > 0.1 && vRest.z > 0.0) {
  vec2 uv = vec2(vRest.x / uPrintAt.y + 0.5, (vRest.y - uPrintAt.x) / uPrintAt.y + 0.5);
  if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
    vec4 pr = texture2D(uPrint, uv);
    base = mix(base, pr.rgb, pr.a * smoothstep(0.1, 0.3, vRestN.z));
  }
}
if (woven) {
  int part = int(vWear.x + 0.5);
  Spot sp = spotOf(part, vRest);
  bool fine = uTrunk.w > 0.5;
  vec2 c = fine ? creased(part, sp, vRest, 1.7 + sp.side * 2.3) : vec2(0.0, 1.0);
  hgt = c.x * vWear.w;
  deep = mix(1.0, c.y, min(1.0, vWear.w));
  vec2 uv = vec2(sp.round * (part == 3 ? 0.200 : sp.thick), sp.along);
  int kind = int(vWear.y + 0.5);
  if (part == 1 && sp.limb == 0) {
    // over the top of the shoulders the cloth runs on from front to back, and is joined along the ridge
    float top = smoothstep(0.45, 0.85, vRestN.y) * smoothstep(1.28, 1.34, vRest.y), rear = vRest.z + 0.015;
    uv.x = mix(uv.x, rear > 0.0 ? vRest.x : sign(vRest.x) * (0.402 - abs(vRest.x)), top);
    uv.y -= smoothstep(1.28, 1.35, vRest.y) * max(0.0, 0.093 - abs(rear));
  }
  if (kind > 0 && kind != 5) {
    vec2 pt = patterned(kind, uv, vWear.z, max(length(dFdx(vRest)), length(dFdy(vRest))));
    base = mix(base, vInk.rgb, pt.x * vInk.a);
    hgt += pt.y * 0.0006;
  }
  if (stuff == 9) {
    // sequins: each turned its own way, so they catch the light one after another
    vec2 q = uv / 0.0062; q.x += 0.5 * mod(floor(q.y), 2.0);
    vec2 id = floor(q);
    float far = smoothstep(0.5, 1.6, max(fwidth(q.x), fwidth(q.y)));
    tilt = (vec3(rnd2(id), rnd2(id + 17.3), rnd2(id + 41.7)) - 0.5) * mix(1.15, 0.30, far);
    float disc = 1.0 - smoothstep(0.42, 0.52, length(fract(q) - 0.5));
    base *= mix(mix(0.30, 0.72 + 0.62 * rnd2(id + 7.1), disc), 0.80, far);
  } else if (fine) {
    float t = threads(stuff, uv);
    hgt += (t - 0.5) * 0.00010;
    base *= 1.0 + (t - 0.5) * (stuff == 8 ? 0.34 : 0.14);
    if (stuff == 8) {
      // denim: uneven yarn down its length, worn paler on the thighs and the knees
      float slub = vnoise(vec2(uv.x * 640.0, uv.y * 26.0)) * 0.6 + vnoise(vec2(uv.x * 230.0, uv.y * 12.0 + 7.0)) * 0.4;
      base *= 0.86 + 0.28 * slub;
      if (part == 2) {
        float worn = (hill(sp.along - 0.20, 0.13) * 0.9 + hill(sp.along - 0.405, 0.065)) * smoothstep(0.1, 0.9, sin(sp.round)) * step(1.5, float(sp.limb));
        base = mix(base, base * 1.22 + 0.055, worn * (0.45 + 0.55 * c.y));
      }
    }
    // where it's sewn together
    vec2 sm = vec2(0.0);
    float sew = 0.0;
    if (part == 1) {
      if (sp.limb == 1) {
        sm = max(sm, seamed(sp.along - 0.002, 0.0016) * smoothstep(-0.3, 0.2, cos(sp.round)));
        if (uHems.y < 0.40) sew = max(sew, stitch(uHems.y - sp.along - 0.0150, sp.round * 0.055));
      } else {
        sm = max(sm, seamed((abs(sp.round) - 1.5708) * 0.12, 0.0014) * step(vRest.y, uFrame.y - 0.10));
        if (uHems.x > 0.0) { sew = max(sew, stitch(vRest.y - uHems.x - 0.0170, sp.round * 0.13)); sew = max(sew, stitch(vRest.y - uHems.x - 0.0215, sp.round * 0.13)); }
      }
    } else if (part == 2 && sp.limb == 2) {
      sm = max(seamed(sp.round * sp.thick, 0.0016), seamed((3.1416 - abs(sp.round)) * sp.thick, 0.0014));
      if (stuff == 8) sew = max(stitch(sp.round * sp.thick - 0.0052, sp.along), stitch(uHems.z - sp.along - 0.0180, sp.round * 0.06));
    } else if (part == 3 && uHems.w > 0.0) sew = stitch(vRest.y - uHems.w - 0.0130, sp.round * 0.2);
    base *= 1.0 - 0.52 * sm.x;
    hgt -= 0.0011 * sm.y;
    base = mix(base, stuff == 8 ? vec3(0.78, 0.42, 0.13) : base * 0.55, sew * 0.85);
  }
  base *= mix(0.66, 1.05, deep);
}
diffuseColor.rgb = base;`;

const NORMAL = /* glsl */ `
vec3 smoothN = normal;
if (woven || stuff == 1) {
  normal = bumped(normal, vViewPosition, hgt, 1.0, faceDirection);
  if (stuff == 9) normal = normalize(normal + tilt);
}`;

const LIGHT = /* glsl */ `
float lit = mix(0.24, 1.0, vTag.z) * mix(0.55, 1.0, deep);
reflectedLight.indirectDiffuse *= lit;
reflectedLight.indirectSpecular *= lit * lit * (stuff == 3 || stuff == 4 || stuff == 8 ? 0.7 : 1.0);
reflectedLight.directDiffuse *= mix(0.68, 1.0, vTag.z);
reflectedLight.directSpecular *= lit;`;

const LAST = /* glsl */ `
{
  vec3 V = normalize(vViewPosition);
  vec3 L = normalize((viewMatrix * vec4(-0.34, 0.66, 0.67, 0.0)).xyz);
  if (stuff == 1) {
    outgoingLight += through(base, smoothN, V, vTag.z);
  } else if (stuff == 9) {
    // (a sequin that faces halfway between the light and you flashes)
    vec3 N9 = normalize(smoothN + tilt * 0.9);
    vec3 L9 = normalize((viewMatrix * vec4(0.30, 0.80, 0.52, 0.0)).xyz);
    float f1 = pow(max(0.0, dot(N9, normalize(L + V))), 90.0), f2 = pow(max(0.0, dot(N9, normalize(L9 + V))), 90.0);
    outgoingLight += (mix(vec3(1.0), base * 2.2, 0.45) * f1 + base * 2.6 * f2) * 1.15 * vTag.z;
  } else if (stuff == 3 || stuff == 4 || stuff == 8) {
    // the nap of cloth catches light along its edges
    float f = 1.0 - saturate(dot(smoothN, V));
    outgoingLight += base * f * f * f * 0.45 * vTag.z;
  }
  float edge = pow(1.0 - saturate(dot(smoothN, V)), 2.6);
  outgoingLight += mix(uRimA, uRimB, smoothstep(-0.35, 0.35, smoothN.x)) * edge * uRim * mix(0.30, 1.0, vTag.z) * (0.55 + 0.45 * smoothstep(-0.6, 0.5, smoothN.y)) * (stuff == 1 ? 0.62 : 1.0);
}
#include <opaque_fragment>`;

function material(u: Uniforms): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1, envMapIntensity: 1 });
  m.customProgramCacheKey = () => "teacher";
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${VERT}`).replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
int sl = int(aTag.x * 255.0 + 0.5);
vCol = uCol[sl];
vMat = uMat[sl];
vWear = uWear[sl];
vInk = uInk[sl];
vTag = aTag;
vRest = position;
vRestN = normal;
vRun = aRun;
`,
    );
    s.vertexShader = s.vertexShader.replace("#include <skinning_vertex>", `#include <skinning_vertex>
float hang = uMat[int(aTag.x * 255.0 + 0.5)].z;
if (hang > 0.0 && position.y < 0.93) transformed = outOfLegs(transformed, hang - 0.001);`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAG}`)
      .replace("#include <lights_physical_pars_fragment>", LIGHT_PARS)
      .replace("#include <color_fragment>", COLOR)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = rough;\nskinSoft = soft;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vMat.y;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${NORMAL}`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += base * glow + uFlash.rgb * uFlash.w;")
      .replace("#include <aomap_fragment>", LIGHT)
      .replace("#include <opaque_fragment>", LAST);
  };
  return m;
}

/** the painter's own colours, where a costume doesn't say */
const mixed = (a: string, b: string, k: number) => `#${new Color(a).lerp(new Color(b), k).getHexString()}`;

export class Teacher {
  readonly bones: Body;
  /** the clothes and the skin between them; the head and the hair hang on it */
  readonly mesh: SkinnedMesh;
  readonly head: SkinnedMesh;
  readonly hair: SkinnedMesh;
  private readonly u: Uniforms;
  private readonly h: HeadUniforms;
  private readonly s: HairUniforms;
  private readonly mats: MeshStandardMaterial[];
  private readonly now = new Float32Array(SHAPES.length);
  private want: Look = LOOKS.smile;
  private grips: [Grip, Grip] = ["open", "open"];
  private gaze = { x: 0, y: 0, toX: 0, toY: 0, at: 0 };
  /** who it's dancing for (the camera, in the world): null, whoever is straight in front */
  private you: Vector3 | null = null;
  private blinkAt = 1;
  private secs = 0;
  private flash = 0;
  private talking = 0;
  /** its clothes drawn down to the folds and the seams */
  fine = true;
  /** drawn on nothing, to be cut out: no half strands */
  cutOut = false;

  constructor(
    private readonly suit: Suit,
    private readonly skull: HeadFile,
    attire: Attire,
  ) {
    this.bones = new Body(suit);
    const v4 = () => Array.from({ length: SLOTS }, () => new Vector4());
    this.u = {
      uCol: { value: v4() },
      uMat: { value: v4() },
      uWear: { value: v4() },
      uInk: { value: v4() },
      uBend: { value: new Vector4() },
      uTrunk: { value: new Vector4(0, 0, 0, 1) },
      uHems: { value: hemsOf(suit) },
      uFrame: { value: new Vector4(this.bones.rest("shR").x, this.bones.rest("shR").y, this.bones.rest("thR").x, this.bones.rest("thR").y) },
      uStripe: { value: new Vector4() },
      uPrint: { value: null },
      uPrintAt: { value: new Vector4(1.16, 0.2, 0, 0) },
      uRimA: { value: new Color("#ff5fa2") },
      uRimB: { value: new Color("#31b9ff") },
      uRim: { value: 0.9 },
      uFlash: { value: new Vector4(1, 1, 1, 0) },
      uLegs: { value: Array.from({ length: 8 }, () => new Vector4()) },
      uHang: { value: suit.slots.includes("pants") ? 0.006 : 0 },
    };
    this.h = headUniforms(skull);
    this.s = hairUniforms();
    // (the stage's two edge lights and a beat's flash are one for all three)
    for (const k of ["uRimA", "uRimB", "uRim", "uFlash"] as const) Object.assign(this.h, { [k]: this.u[k] }), Object.assign(this.s, { [k]: this.u[k] });
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(suit.position, 3));
    g.setAttribute("normal", new BufferAttribute(suit.normal, 4, true));
    g.setAttribute("skinIndex", new BufferAttribute(suit.bones, 4));
    g.setAttribute("skinWeight", new BufferAttribute(suit.shares, 4, true));
    g.setAttribute("aTag", new BufferAttribute(suit.tag, 4, true));
    g.setAttribute("aRun", new BufferAttribute(suit.run, 4, true));
    g.setIndex(new BufferAttribute(suit.index, 1));
    const strands = new BufferGeometry();
    for (const [k, a] of Object.entries(g.attributes)) strands.setAttribute(k, a);
    strands.setIndex(g.index);
    g.setDrawRange(0, suit.hair[0]);
    strands.setDrawRange(suit.hair[0], suit.hair[1]);
    this.mats = [material(this.u), headMaterial(skull, this.h), hairMaterial(this.s)];
    this.mesh = new SkinnedMesh(g, this.mats[0]);
    this.head = new SkinnedMesh(headGeometry(skull), this.mats[1]);
    this.hair = new SkinnedMesh(strands, this.mats[2]);
    const skeleton = new Skeleton(this.bones.list, this.bones.inverses);
    this.mesh.add(this.bones.root);
    for (const m of [this.mesh, this.head, this.hair]) {
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      m.customDepthMaterial = m === this.head ? SHADE_FACE : SHADE;
      if (m !== this.mesh) this.mesh.add(m);
      m.bind(skeleton, this.mesh.matrixWorld);
    }
    // (folds, seams and threads in the picture itself; not in the floor's mirror, nor in the cards' little figures, nor on a slow device)
    this.mesh.onBeforeRender = (r) => {
      this.u.uTrunk.value.w = this.fine && !r.getRenderTarget() ? 1 : 0;
    };
    // (where a pixel has no samples of its own, a strand is there or it isn't)
    this.hair.onBeforeRender = (r) => {
      const t = r.getRenderTarget();
      this.s.uHard.value = this.cutOut || (t ? t.samples === 0 : !antialiased(r)) ? 1 : 0;
    };
    this.wear(attire);
  }

  /** The colours of what it has on. */
  wear(a: Attire) {
    for (const [i, name] of this.suit.slots.entries()) {
      const p = a.dye[name] ?? "#ffffff";
      const d: Paint = typeof p === "string" ? { color: p } : p;
      const stuff = d.stuff ?? DEFAULT[name] ?? "plain";
      const f = d.finish ?? FINISH[stuff];
      const c = new Color(d.color);
      this.u.uCol.value[i]!.set(c.r, c.g, c.b, f[2]);
      this.u.uMat.value[i]!.set(f[0], f[1], name in HANGS ? HANGS[name]! + 0.001 : 0, STUFF.indexOf(stuff));
      const [pattern, ink, size, much] = d.all ?? ["plain", "#ffffff", 0.05, 0];
      const k = new Color(ink);
      this.u.uWear.value[i]!.set(PARTS.indexOf(COVERS[name] ?? "none"), PATTERNS.indexOf(pattern), size, stuff === "satin" ? 0.85 : stuff === "sequin" ? 0.5 : 1);
      this.u.uInk.value[i]!.set(k.r, k.g, k.b, much ?? 1);
      if (stuff === "hair") this.s.uHair.value.copy(c);
    }
    const paint = (n: string, or: string) => { const p = a.dye[n]; return p === undefined ? or : typeof p === "string" ? p : p.color; };
    const her = this.suit.who === "girl";
    const skin = paint("skin", "#f3c9b0"), hair = paint("hair", "#2a1a1c");
    const dress: Makeup = {
      skin, hair, hairline: her ? HAIRLINE.girl : HAIRLINE.boy,
      // (a brow is a shade of the hair, never as light as bleached hair is)
      brow: a.brows ?? mixed(hair, "#2c1c18", 0.62), browed: a.browed ?? (her ? 1 : 1.35), arch: a.arch ?? (her ? 0.55 : 0.42),
      lips: a.lips ?? (her ? ["#e0566a", 0.60] : ["#c4705f", 0.30]),
      ...(a.shadow ? { shadow: a.shadow } : {}), ...(a.liner ? { liner: a.liner } : {}), ...(a.blush ? { blush: a.blush } : {}), ...(a.gems ? { gems: a.gems } : {}), ...(a.freckles === undefined ? {} : { freckles: a.freckles }),
    };
    this.h.uFace.value?.dispose();
    this.h.uFace.value = faceTexture(this.skull, dress);
    this.h.uSkin.value.set(skin);
    this.h.uIris.value.set(a.eyes ?? (her ? "#6a3c20" : "#4a2c1c"));
    this.h.uGlossy.value.x = Math.min(1, 0.25 + (a.lips?.[1] ?? 0.4));
    this.h.uGaze.value.z = 0.02;
    this.h.uGaze.value.w = her ? 0.46 : 0.44;
    const tip = new Color(a.tips?.[0] ?? "#ffffff");
    this.s.uTip.value.set(tip.r, tip.g, tip.b, a.tips?.[3] ?? 0);
    this.s.uTipAt.value.set(a.tips?.[1] ?? 0.5, a.tips?.[2] ?? 1);
    const s = new Color(a.stripe ?? "#ffffff");
    this.u.uStripe.value.set(s.r, s.g, s.b, a.stripe ? (a.lines ?? 1) : 0);
    this.u.uPrint.value = a.print ?? null;
    this.u.uPrintAt.value.set(a.printAt?.[0] ?? 1.16, a.printAt?.[1] ?? 0.2, 0, a.print ? 1 : 0);
    this.bones.wear(a.fit ?? {});
  }

  rim(a: Color, b: Color, k: number) {
    this.u.uRimA.value.copy(a);
    this.u.uRimB.value.copy(b);
    this.u.uRim.value = k;
  }

  /** A flash all over (a beat hit), fading by itself. */
  light(color: Color, k: number) {
    this.u.uFlash.value.set(color.r, color.g, color.b, 0);
    this.flash = Math.max(this.flash, k);
  }

  setFace(name: FaceName) {
    this.want = LOOKS[name];
  }

  setHands(R: Grip, L: Grip) {
    this.grips = [R, L];
  }

  /** It says a word now: its mouth opens, and shuts again. */
  say(k = 1) {
    this.talking = Math.max(this.talking, k);
  }

  /** Whoever is watching stands here (the camera's place in the world). */
  watchedFrom(p: Vector3) {
    (this.you ??= new Vector3()).copy(p);
  }

  /** Into a pose; `dt` seconds since the last (0: a still picture, everything in place at once). */
  frame(p: Pose, dt: number) {
    this.bones.apply(p, dt, this.grips);
    this.secs += dt;
    const k = dt > 0 ? 1 - Math.exp(-dt / 0.055) : 1;
    const n = this.now;
    SHAPES.forEach((q, i) => (n[i] = n[i]! + ((this.want[q] ?? 0) - n[i]!) * k));
    // now and then a blink, and a look to one side
    let shut = 0;
    if (dt > 0) {
      if (this.secs > this.blinkAt + 0.20) this.blinkAt = this.secs + 1.6 + Math.random() * 3.6;
      const b = this.secs - this.blinkAt;
      // (down fast, up slower)
      if (b > 0 && b < 0.20) shut = b < 0.07 ? smooth3(b / 0.07) : 1 - smooth3((b - 0.07) / 0.13);
      const g = this.gaze;
      if (this.secs > g.at) {
        const away = g.toX === 0 && Math.random() < 0.45;
        g.at = this.secs + (away ? 0.35 + Math.random() * 0.5 : 1.1 + Math.random() * 2.2);
        g.toX = away ? (Math.random() - 0.5) * 0.50 : 0;
        g.toY = away ? (Math.random() - 0.5) * 0.18 : 0;
      }
      g.x += (g.toX - g.x) * (1 - Math.exp(-dt / 0.030));
      g.y += (g.toY - g.y) * (1 - Math.exp(-dt / 0.030));
      this.talking *= Math.exp(-dt / 0.10);
    }
    const u = this.u;
    const say = this.talking;
    const f = (q: keyof Look) => n[SHAPES.indexOf(q)]!;
    const m = this.head.morphTargetInfluences!;
    // a lid at rest lies on the iris's edge, and goes with the eye as it looks down or up
    const lid = Math.max(0, 0.10 - 0.55 * Math.min(0.12, this.h.uGaze.value.y)) * (1 - Math.min(1, f("wide") * 1.6));
    const shutting = (v: number) => { const a = v + (1 - v) * lid; return a + (1 - a) * shut; };
    this.skull.morphs.forEach((x, i) => {
      const v = f(x.name as keyof Look) ?? 0;
      // a word: the mouth opens a little, whatever it was doing; a blink comes over whatever the eyes were
      m[i] = x.name === "jaw" ? Math.max(v, say * 0.20) : x.name === "part" ? Math.max(v, say * 0.45) : x.name === "grin" ? v * (1 - say * 0.45) : x.name === "shutR" || x.name === "shutL" ? shutting(v) : x.name === "wide" ? v * (1 - shut) : v;
    });
    const open = (v: number) => (1 - shutting(v)) * (1 - 0.30 * f("squint")) + 0.14 * f("wide");
    this.h.uLids.value.set(open(f("shutR")), open(f("shutL")));
    this.h.uGlossy.value.z = Math.min(1, f("jaw") * 2.2 + f("grin") * 0.8 + f("part") + f("kiss") * 0.5 + say * 0.5);
    // how far its elbows, knees and waist are bent: that's where its clothes crease
    const bent = (a: string, b: string, c: string) => {
      const [x, y, z] = [this.bones.where(a), this.bones.where(b), this.bones.where(c)];
      E1.copy(y).sub(x).normalize();
      E2.copy(z).sub(y).normalize();
      return Math.min(1, Math.max(0, (1 - E1.dot(E2)) / 1.35));
    };
    u.uBend.value.set(bent("upR", "loR", "handR"), bent("upL", "loL", "handL"), bent("thR", "knR", "footR"), bent("thL", "knL", "footL"));
    u.uTrunk.value.set(p.cYaw, p.cRoll, p.cPitch, u.uTrunk.value.w);
    const C = this.bones.world.legs;
    for (let i = 0; i < 8; i++) {
      const o = (i >> 1) * 8 + (i & 1) * 3;
      u.uLegs.value[i]!.set(C[o]!, C[o + 1]!, C[o + 2]!, C[(i >> 1) * 8 + 6 + (i & 1)]! + 0.015);
    }
    const h = this.h;
    this.mesh.updateWorldMatrix(true, false);
    const e = this.bones.head.matrixWorld.elements;
    h.uHeadX.value.set(e[0]!, e[1]!, e[2]!).normalize();
    h.uHeadY.value.set(e[4]!, e[5]!, e[6]!).normalize();
    h.uHeadZ.value.set(e[8]!, e[9]!, e[10]!).normalize();
    // A dancer looks at you: the head goes wherever the dance takes it and the eyes stay where you are, until it has turned
    // right away (then they go with it).
    if (this.you) E1.set(this.you.x - e[12]!, this.you.y - e[13]!, this.you.z - e[14]!).normalize();
    else E1.set(0, 0, 1);
    const ahead = Math.min(1, Math.max(0, (E1.dot(h.uHeadZ.value) - 0.45) / 0.35));
    const on = ahead * ahead * (3 - 2 * ahead);
    const to = (v: number, most: number) => Math.min(most, Math.max(-most, Math.asin(Math.min(1, Math.max(-1, v))))) * on;
    h.uGaze.value.x = this.gaze.x + to(E1.dot(h.uHeadX.value), 0.55);
    h.uGaze.value.y = this.gaze.y + to(E1.dot(h.uHeadY.value), 0.30);
    this.flash = Math.max(0, this.flash - dt * 3.2);
    u.uFlash.value.w = this.flash;
  }

  /** everything of it that's drawn, to have its shaders made ahead of time */
  get parts(): readonly Object3D[] {
    return [this.mesh, this.head, this.hair];
  }

  dispose() {
    for (const m of [this.mesh, this.head, this.hair]) m.geometry.dispose();
    for (const m of this.mats) m.dispose();
    this.h.uFace.value?.dispose();
    this.mesh.skeleton.dispose();
  }
}

/** what every teacher's shadow is drawn with (one for all of them, so its shader is made once) */
const SHADE = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
const SHADE_FACE = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
const smooth3 = (x: number) => x * x * (3 - 2 * x);
const sampled = new WeakMap<WebGLRenderer, boolean>();
/** whether its canvas has samples for a strand to cover some of */
function antialiased(r: WebGLRenderer): boolean {
  let a = sampled.get(r);
  if (a === undefined) sampled.set(r, (a = r.getContext().getContextAttributes()?.antialias ?? false));
  return a;
}
/** where hair starts: degrees round from the front, m up from between the eyes (the strips of art/coach/hair.py start there too) */
const HAIRLINE = {
  girl: [[0, 0.066], [14, 0.065], [32, 0.055], [48, 0.034], [60, 0.012], [70, -0.004], [78, -0.014], [88, 0.004], [102, 0.002], [118, -0.036], [140, -0.068], [180, -0.078]],
  boy: [[0, 0.076], [14, 0.077], [30, 0.071], [46, 0.054], [58, 0.026], [70, -0.006], [78, -0.022], [88, 0.004], [102, 0.002], [118, -0.030], [140, -0.058], [180, -0.066]],
} as const;

const E1 = new Vector3();
const E2 = new Vector3();
/** Where a suit's clothes end: its top (m up; -1: not in one line all round), its sleeves (m along the arm), its trousers (m down the leg), its skirt. */
function hemsOf(suit: Suit): Vector4 {
  const at = (n: string) => suit.joints.find((j) => j.name === n)!.at;
  const [sx, sy] = at("shR");
  const [hx, hy] = at("thR");
  const slot = (n: string) => suit.slots.indexOf(n);
  const [top, pants, skirt] = [slot("top"), slot("pants"), slot("skirt")];
  const h = new Vector4(9, 0, 0, 9);
  const P = suit.position;
  const low = new Float32Array(24).fill(9);
  for (let i = 0; i < suit.tag.length / 4; i++) {
    const c = suit.tag[i * 4]!;
    const [x, y, z] = [Math.abs(P[i * 3]!), P[i * 3 + 1]!, P[i * 3 + 2]!];
    if (c === top) {
      const al = (x - sx) * 0.883 - (y - sy) * 0.469, n = (x - sx) * 0.469 + (y - sy) * 0.883;
      if (al > -0.012 && n > -0.086) h.y = Math.max(h.y, al);
      else {
        const k = Math.floor(((Math.atan2(P[i * 3]!, z) / Math.PI + 1) / 2) * 23.99);
        low[k] = Math.min(low[k]!, y);
      }
    } else if (c === pants) h.z = Math.max(h.z, (x - hx) * 0.0876 - (y - hy) * 0.9962);
    else if (c === skirt) h.w = Math.min(h.w, y);
  }
  const all = [...low].filter((v) => v < 9);
  h.x = all.length ? Math.min(...all) : 0.95;
  if (Math.max(...all) - h.x > 0.02) h.x = -h.x;
  if (h.w > 8) h.w = -1;
  return h;
}

/** which part of the body each of the files' colours covers */
const COVERS: Record<string, Part> = { top: "top", inner: "top", pants: "pants", turnup: "pants", skirt: "skirt", apron: "skirt", apron2: "skirt", sock: "sock" };

/** what hangs round the legs, or can (a raised thigh goes under it); and how far over the rest of it each lies (m) */
const HANGS: Record<string, number> = { skirt: 0, apron: 0, top: 0, vest: 0, trim: 0.0015, sash: 0.007 };
/** What each of the files' colours is made of, unless a costume says otherwise. */
const DEFAULT: Record<string, Stuff> = {
  skin: "skin", hair: "hair", glow: "glow", top: "cloth", pants: "cloth", inner: "cloth", skirt: "cloth", rib: "knit", rib2: "knit", metal: "metal", tie: "satin",
};
