// A dance teacher on the stage: one dressed figure (suit.ts) as a single mesh on its bones (body.ts),
// drawn in one go. What a surface is made of comes with its colour: skin that lets a little light
// through, hair that shines along its strands, knitted bands, cloth, metal, the glove that glows. The
// face is painted on in the shader (face.ts), so it blinks, looks round, laughs and counts along.
import { BufferAttribute, BufferGeometry, Color, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, Skeleton, SkinnedMesh, Vector2, Vector3, Vector4, type Texture } from "three";
import type { Pose } from "../coach/pose";
import { Body, type Fit } from "./body";
import { FACE_GLSL, LOOKS, faceUniforms, type FaceUniforms, type Look } from "./face";
import type { Grip } from "./fingers";
import type { Suit } from "./suit";
import { PARTS, PATTERNS, WEAVE_GLSL, type Part, type Pattern } from "./weave";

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
  /** eyelashes 0 to 1, brows how thick (1: hers) */
  lashes?: number;
  browed?: number;
  /** a stripe down the sleeves and the legs (its colour; how many lines: 1 to 3) */
  stripe?: string;
  lines?: 1 | 2 | 3;
  /** the top is long: it hangs round the legs */
  robe?: boolean;
  /** what's on the chest: where (m up), how wide */
  print?: Texture | null;
  printAt?: readonly [up: number, wide: number];
}

interface Uniforms extends FaceUniforms {
  uCol: { value: Vector4[] };
  uMat: { value: Vector4[] };
  /** each colour: which part of the body, which pattern, how big, how much it folds; the pattern's colour and how much of it */
  uWear: { value: Vector4[] };
  uInk: { value: Vector4[] };
  uBend: { value: Vector4 };
  uTrunk: { value: Vector4 };
  uHems: { value: Vector4 };
  uFrame: { value: Vector4 };
  /** how far each shoulder's cap comes down as its arm hangs (R, L), and which way is up for the chest */
  uDrop: { value: Vector2 };
  uChestY: { value: Vector3 };
  /** how much narrower the jaw gets towards the chin */
  uJaw: { value: number };
  uTip: { value: Vector4 };
  uTipAt: { value: Vector2 };
  uStripe: { value: Vector4 };
  uPrint: { value: Texture | null };
  uPrintAt: { value: Vector4 };
  uRimA: { value: Color };
  uRimB: { value: Color };
  uRim: { value: number };
  uFlash: { value: Vector4 };
  /** the top's colour, and whether there is one: the nape takes it where a neckline leaves a gap under the collar */
  uNape: { value: Vector4 };
  /** the thighs and shins as capsules, for what hangs round them */
  uLegs: { value: Vector4[] };
}

const VERT = /* glsl */ `
attribute vec4 aTag;
attribute vec4 aRun;
uniform vec4 uCol[${SLOTS}];
uniform vec4 uMat[${SLOTS}];
uniform vec4 uWear[${SLOTS}];
uniform vec4 uInk[${SLOTS}];
uniform vec4 uLegs[8];
uniform vec2 uDrop;
uniform vec3 uChestY;
uniform vec4 uFaceAt;
uniform float uJaw;
varying vec4 vCol;
varying vec4 vMat;
varying vec4 vWear;
varying vec4 vInk;
varying vec4 vRun;
varying vec4 vTag;
varying vec3 vRest;
varying vec3 vRestN;
/** a skirt, an apron: outside the legs, wherever they go */
vec3 outOfLegs(vec3 p) {
  for (int i = 0; i < 4; i++) {
    vec3 a = uLegs[i * 2].xyz, b = uLegs[i * 2 + 1].xyz;
    vec3 d = b - a;
    float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0);
    vec3 q = a + d * t;
    float r = mix(uLegs[i * 2].w, uLegs[i * 2 + 1].w, t);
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
uniform vec4 uTip;
uniform vec2 uTipAt;
uniform vec4 uStripe;
uniform sampler2D uPrint;
uniform vec4 uPrintAt;
uniform vec3 uRimA;
uniform vec3 uRimB;
uniform float uRim;
uniform vec4 uFlash;
uniform vec4 uNape;
${FACE_GLSL}
${WEAVE_GLSL}
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float strand(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash1(i), hash1(i + 1.0), f); }
/** hair's strands by an angle round the head */
float combed(float a) { return mix(strand(a * 36.0 + 40.0), strand(a * 95.0 + 90.0), 0.45 * clamp(1.0 - fwidth(a * 95.0) * 0.9, 0.0, 1.0)) - 0.5; }
float band(float d, float w) { float a = fwidth(d) + 1e-5; return 1.0 - smoothstep(w - a, w + a, abs(d)); }
`;

const COLOR = /* glsl */ `
vec3 base = vCol.rgb;
float glow = vCol.a;
int stuff = int(vMat.w + 0.5);
int slot = int(vTag.x * 255.0 + 0.5);
float st = 0.0;
float hgt = 0.0;
float deep = 1.0;
float back = 0.0;
vec3 tilt = vec3(0.0);
bool woven = stuff == 3 || stuff == 7 || stuff == 8 || stuff == 9;
Drawn fc = Drawn(base, 0.0, vec3(0.0, 0.0, 1.0), 0.0);
if (stuff == 1) {
  vec2 p = (vRest.xy - uFaceAt.xy) * uFaceAt.w;
  if (vRestN.z > 0.0 && vRest.z > uFaceAt.z && p.y > -0.125 && p.y < 0.075) {
    float aa = 0.75 * max(length(dFdx(p)), length(dFdy(p)));
    fc = drawFace(p, base, aa);
    fc.col = mix(base, fc.col, smoothstep(0.02, 0.2, vRestN.z));
  } else {
    // the body: warmer where the bones are near the skin (knees, elbows, fingertips), the knee's cap, the collarbones
    vec3 P = vec3(abs(vRest.x), vRest.yz);
    vec3 k = P - vec3(uFrame.z + 0.0346, 0.442, 0.050);
    float cap = exp(-dot(k.xy, k.xy) / 0.00085) * smoothstep(-0.02, 0.02, P.z);
    vec3 e = P - vec3(uFrame.x + 0.256, 1.219, -0.045);
    float elbow = exp(-dot(e, e) / 0.0016);
    float tips = smoothstep(uFrame.x + 0.628, uFrame.x + 0.668, P.x);
    fc.col = mix(base, base * vec3(1.02, 0.70, 0.68), clamp(cap * 0.50 + elbow * 0.55 + tips * 0.45, 0.0, 0.7));
    float ring = length(k.xy * vec2(1.0, 0.85)) - 0.033;
    fc.col = mix(fc.col, base * vec3(0.86, 0.66, 0.64), 0.34 * exp(-ring * ring / 0.000060) * smoothstep(0.012, -0.020, k.y) * smoothstep(-0.02, 0.02, P.z));
    vec2 c = P.xy - vec2(0.016, 1.366);
    float t = clamp(dot(c, vec2(0.975, 0.222)), 0.0, 0.115);
    float d = length(c - vec2(0.975, 0.222) * t - vec2(0.0, 0.006 * sin(t * 27.0)));
    float bone = smoothstep(-0.01, 0.02, P.z) * smoothstep(0.125, 0.06, P.x);
    hgt = 0.0042 * cap + (0.0034 * exp(-d * d / 0.000050)) * bone;
    fc.col = mix(fc.col, base * vec3(0.84, 0.64, 0.62), 0.30 * bone * exp(-pow((d - 0.0115) / 0.0050, 2.0)) * step(c.y, t * 0.23 + 0.004));
  }
  if (uNape.a > 0.5) {
    // the shirt goes on up to its collar at the back: no bare skin in the gap between the two
    float nape = smoothstep(0.05, -0.25, vRestN.z) * smoothstep(0.072, 0.058, abs(vRest.x)) * smoothstep(-0.010, 0.002, vRest.y - uFrame.y) * smoothstep(0.060, 0.053, vRest.y - uFrame.y);
    fc.col = mix(fc.col, uNape.rgb * 0.8, nape);
  }
  base = fc.col;
} else if (stuff == 2) {
  float across = vRun.w * 1.0;
  float seed = vTag.w * 255.0;
  float fine = clamp(1.0 - fwidth(across * 21.0) * 0.9, 0.0, 1.0);
  st = mix(strand(across * 8.0 + 40.0 + seed), strand(across * 21.0 + 90.0 + seed), 0.45 * fine) - 0.5;
  // over the crown and down the back the locks lie as one sheet, and which is nearest changes at every step: there the strands
  // go by the head itself, down to the nape, or round it to a tie at the side
  vec3 hp = vRest - vec3(0.0, uFaceAt.y + 0.019, uFaceAt.z - 0.010);
  back = smoothstep(0.45, 0.0, vRestN.z) * smoothstep(0.185, 0.165, length(hp)) * smoothstep(0.140, 0.120, abs(hp.x));
  if (back > 0.0) st = mix(st, mix(combed(atan(hp.x, -hp.z)), combed(atan(hp.y, -hp.z)), smoothstep(0.35, 0.65, vWear.x)), back);
  base = mix(base, uTip.rgb, smoothstep(uTipAt.x, uTipAt.y, vTag.y + st * 0.12) * uTip.a);
  base *= 1.0 + 0.42 * st;
} else if (stuff == 4) {
  float th = atan(vRun.y, vRun.x) * vRun.w * 127.0;
  float fine = clamp(1.4 - fwidth(th) * 0.75, 0.0, 1.0);
  st = cos(th) * fine;
  base *= 0.86 + 0.14 * st + 0.05 * (1.0 - fine);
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
  if (kind > 0 && kind != 5) {
    vec2 pt = patterned(kind, uv, vWear.z);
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
vec3 T = vec3(0.0, 1.0, 0.0);
if (fc.bulge > 0.0) {
  vec3 bn = normalize(mat3(viewMatrix) * (uHeadX * fc.nrm.x + uHeadY * fc.nrm.y + uHeadZ * fc.nrm.z));
  normal = normalize(mix(normal, bn, fc.bulge));
} else if (stuff == 2) {
  T = normalize(vRun.xyz - normal * dot(vRun.xyz, normal) + 1e-5);
  if (back > 0.0) {
    vec3 w = mix(vec3(0.0, -1.0, 0.0), vec3(vRest.x < 0.0 ? -1.0 : 1.0, 0.0, 0.0), smoothstep(0.35, 0.65, vWear.x));
    vec3 t2 = mat3(viewMatrix) * (uHeadX * w.x + uHeadY * w.y + uHeadZ * w.z);
    T = normalize(mix(T, normalize(t2 - normal * dot(t2, normal) + 1e-5), back));
  }
  normal = normalize(normal + cross(normal, T) * st * 0.50);
} else if (woven || stuff == 1) {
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
  float ndl = dot(smoothN, L);
  if (stuff == 1) {
    // light coming through where it turns away
    float sss = smoothstep(-0.35, 0.10, ndl) * (1.0 - smoothstep(0.10, 0.55, ndl));
    outgoingLight += base * vec3(0.30, 0.075, 0.05) * sss * (1.0 - fc.gloss) * 0.55 * vTag.z;
  } else if (stuff == 2) {
    vec3 L2 = normalize((viewMatrix * vec4(-0.26, 0.82, 0.50, 0.0)).xyz);
    vec3 H = normalize(L2 + V);
    float n1 = dot(normalize(T + smoothN * (-0.08 + 0.20 * st)), H), n2 = dot(normalize(T + smoothN * (0.17 + 0.28 * st)), H);
    float k1 = pow(sqrt(max(0.0, 1.0 - n1 * n1)), 150.0), k2 = pow(sqrt(max(0.0, 1.0 - n2 * n2)), 30.0);
    float facing = smoothstep(-0.15, 0.5, dot(smoothN, L2)) * mix(0.35, 1.0, vTag.z) * max(back, smoothstep(0.03, 0.22, vTag.y));
    outgoingLight += (vec3(1.0, 0.93, 0.96) * k1 * 0.26 + (base * 1.8 + 0.02) * k2 * 0.60) * facing;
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
  outgoingLight += mix(uRimA, uRimB, smoothstep(-0.35, 0.35, smoothN.x)) * edge * uRim * mix(0.30, 1.0, vTag.z) * (0.55 + 0.45 * smoothstep(-0.6, 0.5, smoothN.y)) * (stuff == 1 ? 0.75 : 1.0);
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
if (uMat[sl].w > 0.5 && uMat[sl].w < 1.5) {
  // the jaw: narrower towards the chin than it was modelled, and the chin a little higher (the face's picture goes along with it)
  float jy = (position.y - uFaceAt.y) * uFaceAt.w;
  float jaw = smoothstep(-0.018, -0.092, jy) * smoothstep(-0.165, -0.118, jy) * smoothstep(-0.075, -0.010, position.z);
  transformed.x *= 1.0 - uJaw * jaw;
  transformed.y += 0.055 * uJaw * smoothstep(-0.060, -0.118, jy) * jaw;
}
vRun = aRun;
// (how far off its lock's middle: the same both ways, so two locks meet without a seam; and how much it runs to the side)
if (uMat[sl].w > 1.5 && uMat[sl].w < 2.5) { vRun.w = abs(aRun.w); vWear.x = abs(normalize(aRun.xyz + vec3(1e-5)).x); }
#ifdef USE_SKINNING
if (uMat[sl].w > 1.5 && uMat[sl].w < 2.5) vRun.xyz = (modelViewMatrix * vec4((bindMatrixInverse * (skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW) * bindMatrix * vec4(aRun.xyz, 0.0)).xyz, 0.0)).xyz;
#endif`,
    );
    s.vertexShader = s.vertexShader.replace("#include <skinning_vertex>", `#include <skinning_vertex>
if (uMat[int(aTag.x * 255.0 + 0.5)].z > 0.5 && position.y < 0.93) transformed = outOfLegs(transformed);
{
  // a hanging arm's shoulder is round, not a pad: its cap comes down with it
  float cap = exp(-(pow((abs(position.x) - 0.176) / 0.052, 2.0) + pow((position.y - 1.404) / 0.036, 2.0)));
  transformed -= uChestY * cap * (position.x > 0.0 ? uDrop.x : uDrop.y);
}`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAG}`)
      .replace("#include <color_fragment>", COLOR)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(vMat.x, 0.05, fc.gloss);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vMat.y;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${NORMAL}`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += base * glow + uFlash.rgb * uFlash.w;")
      .replace("#include <aomap_fragment>", LIGHT)
      .replace("#include <opaque_fragment>", LAST);
  };
  return m;
}

export type FaceName = keyof typeof LOOKS;
const KEYS = Object.keys(LOOKS.smile) as (keyof Look)[];

export class Teacher {
  readonly bones: Body;
  readonly mesh: SkinnedMesh;
  private readonly u: Uniforms;
  private readonly mat: MeshStandardMaterial;
  private readonly now: Look = { ...LOOKS.smile, openL: 1 };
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

  constructor(
    private readonly suit: Suit,
    attire: Attire,
  ) {
    this.bones = new Body(suit);
    const v4 = () => Array.from({ length: SLOTS }, () => new Vector4());
    this.u = {
      ...faceUniforms(),
      uCol: { value: v4() },
      uMat: { value: v4() },
      uWear: { value: v4() },
      uInk: { value: v4() },
      uBend: { value: new Vector4() },
      uTrunk: { value: new Vector4(0, 0, 0, 1) },
      uHems: { value: hemsOf(suit) },
      uFrame: { value: new Vector4(this.bones.rest("shR").x, this.bones.rest("shR").y, this.bones.rest("thR").x, this.bones.rest("thR").y) },
      uDrop: { value: new Vector2() },
      uChestY: { value: new Vector3(0, 1, 0) },
      uJaw: { value: suit.who === "girl" ? 0.17 : 0.07 },
      uTip: { value: new Vector4() },
      uTipAt: { value: new Vector2(0.5, 1) },
      uStripe: { value: new Vector4() },
      uPrint: { value: null },
      uPrintAt: { value: new Vector4(1.16, 0.2, 0, 0) },
      uRimA: { value: new Color("#ff5fa2") },
      uRimB: { value: new Color("#31b9ff") },
      uRim: { value: 0.9 },
      uFlash: { value: new Vector4(1, 1, 1, 0) },
      uNape: { value: new Vector4() },
      uLegs: { value: Array.from({ length: 8 }, () => new Vector4()) },
    };
    this.u.uFaceAt.value.set(suit.face[0], suit.face[1], suit.face[2], 1 / suit.face[3]);
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(suit.position, 3));
    g.setAttribute("normal", new BufferAttribute(suit.normal, 4, true));
    g.setAttribute("skinIndex", new BufferAttribute(suit.bones, 4));
    g.setAttribute("skinWeight", new BufferAttribute(suit.shares, 4, true));
    g.setAttribute("aTag", new BufferAttribute(suit.tag, 4, true));
    g.setAttribute("aRun", new BufferAttribute(suit.run, 4, true));
    g.setIndex(new BufferAttribute(suit.index, 1));
    this.mat = material(this.u);
    this.mesh = new SkinnedMesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.customDepthMaterial = SHADE;
    // (folds, seams and threads in the picture itself; not in the floor's mirror, nor in the cards' little figures, nor on a slow device)
    this.mesh.onBeforeRender = (r) => {
      this.u.uTrunk.value.w = this.fine && !r.getRenderTarget() ? 1 : 0;
    };
    this.mesh.add(this.bones.root);
    this.mesh.bind(new Skeleton(this.bones.list, this.bones.inverses), this.mesh.matrixWorld);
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
      this.u.uMat.value[i]!.set(f[0], f[1], HANGS.has(name) || (name === "top" && a.robe) ? 1 : 0, STUFF.indexOf(stuff));
      const [pattern, ink, size, much] = d.all ?? ["plain", "#ffffff", 0.05, 0];
      const k = new Color(ink);
      this.u.uWear.value[i]!.set(PARTS.indexOf(COVERS[name] ?? "none"), PATTERNS.indexOf(pattern), size, stuff === "satin" ? 0.85 : stuff === "sequin" ? 0.5 : 1);
      this.u.uInk.value[i]!.set(k.r, k.g, k.b, much ?? 1);
      if (stuff === "hair") this.u.uHairline.value.copy(c).multiplyScalar(0.5);
      if (name === "top") this.u.uNape.value.set(c.r, c.g, c.b, 1);
    }
    if (a.brows) this.u.uHairline.value.set(a.brows);
    if (a.eyes) this.u.uIris.value.set(a.eyes);
    const lips = new Color(a.lips?.[0] ?? "#e8606a");
    this.u.uLips.value.set(lips.r, lips.g, lips.b, a.lips?.[1] ?? 0.8);
    const shade = new Color(a.shadow?.[0] ?? "#e58a8f");
    this.u.uShadow.value.set(shade.r, shade.g, shade.b, a.shadow?.[1] ?? 0);
    const gem = new Color(a.gems ?? "#ffffff");
    this.u.uGems.value.set(gem.r, gem.g, gem.b, a.gems ? 1 : 0);
    const tip = new Color(a.tips?.[0] ?? "#ffffff");
    this.u.uTip.value.set(tip.r, tip.g, tip.b, a.tips?.[3] ?? 0);
    this.u.uTipAt.value.set(a.tips?.[1] ?? 0.5, a.tips?.[2] ?? 1);
    const s = new Color(a.stripe ?? "#ffffff");
    this.u.uStripe.value.set(s.r, s.g, s.b, a.stripe ? (a.lines ?? 1) : 0);
    this.u.uPrint.value = a.print ?? null;
    this.u.uPrintAt.value.set(a.printAt?.[0] ?? 1.16, a.printAt?.[1] ?? 0.2, 0, a.print ? 1 : 0);
    this.u.uGaze.value.w = a.lashes ?? 1;
    this.u.uBrows.value.w = a.browed ?? 1;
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
    const w = this.want;
    for (const q of KEYS) n[q]! += ((w[q] ?? 0) - n[q]!) * k;
    n.openL! += ((w.openL ?? w.open) - n.openL!) * k;
    // now and then a blink, and a look to one side
    let shut = 0;
    if (dt > 0) {
      if (this.secs > this.blinkAt + 0.17) this.blinkAt = this.secs + 1.5 + Math.random() * 3.4;
      const b = this.secs - this.blinkAt;
      if (b > 0 && b < 0.17) shut = Math.sin((b / 0.17) * Math.PI);
      const g = this.gaze;
      if (this.secs > g.at) {
        const away = g.toX === 0 && Math.random() < 0.45;
        g.at = this.secs + (away ? 0.35 + Math.random() * 0.5 : 1.1 + Math.random() * 2.2);
        g.toX = away ? (Math.random() - 0.5) * 0.011 : 0;
        g.toY = away ? (Math.random() - 0.4) * 0.005 : 0;
      }
      g.x += (g.toX - g.x) * (1 - Math.exp(-dt / 0.04));
      g.y += (g.toY - g.y) * (1 - Math.exp(-dt / 0.04));
      this.talking *= Math.exp(-dt / 0.10);
    }
    const u = this.u;
    const say = this.talking;
    u.uEyes.value.set(n.open * (1 - shut), n.openL! * (1 - shut), n.squint, n.arc);
    u.uBrows.value.set(n.brow + say * 0.0015, n.tilt, n.cock, u.uBrows.value.w);
    u.uMouth.value.set(n.wide, Math.max(n.gape * (1 - say * 0.3), say * 0.62), n.curl, n.side);
    u.uMouthB.value.set(n.round * (1 - say * 0.4) + say * 0.25, n.teeth, n.tongue, n.blush);
    // how far its elbows, knees and waist are bent: that's where its clothes crease
    const bent = (a: string, b: string, c: string) => {
      const [x, y, z] = [this.bones.where(a), this.bones.where(b), this.bones.where(c)];
      E1.copy(y).sub(x).normalize();
      E2.copy(z).sub(y).normalize();
      return Math.min(1, Math.max(0, (1 - E1.dot(E2)) / 1.35));
    };
    u.uBend.value.set(bent("upR", "loR", "handR"), bent("upL", "loL", "handL"), bent("thR", "knR", "footR"), bent("thL", "knL", "footL"));
    u.uTrunk.value.set(p.cYaw, p.cRoll, p.cPitch, u.uTrunk.value.w);
    u.uChestY.value.set(0, 1, 0).applyQuaternion(this.bones.way("chest"));
    const hang = (a: string, b: string) => {
      E1.copy(this.bones.where(b)).sub(this.bones.where(a)).normalize();
      const d = Math.min(1, Math.max(0, (-E1.dot(u.uChestY.value) - 0.35) / 0.55));
      return 0.026 * d * d * (3 - 2 * d);
    };
    u.uDrop.value.set(hang("upR", "loR"), hang("upL", "loL"));
    const C = this.bones.world.legs;
    for (let i = 0; i < 8; i++) {
      const o = (i >> 1) * 8 + (i & 1) * 3;
      u.uLegs.value[i]!.set(C[o]!, C[o + 1]!, C[o + 2]!, C[(i >> 1) * 8 + 6 + (i & 1)]! + 0.015);
    }
    const h = this.bones.head;
    this.mesh.updateWorldMatrix(true, false);
    const e = h.matrixWorld.elements;
    u.uHeadX.value.set(e[0]!, e[1]!, e[2]!).normalize();
    u.uHeadY.value.set(e[4]!, e[5]!, e[6]!).normalize();
    u.uHeadZ.value.set(e[8]!, e[9]!, e[10]!).normalize();
    // A dancer looks at you: the head goes wherever the dance takes it and the eyes stay where you are, until it has turned
    // right away (then they go with it).
    if (this.you) E1.set(this.you.x - e[12]!, this.you.y - e[13]!, this.you.z - e[14]!).normalize();
    else E1.set(0, 0, 1);
    const ahead = Math.min(1, Math.max(0, (E1.dot(u.uHeadZ.value) - 0.45) / 0.35));
    const on = ahead * ahead * (3 - 2 * ahead);
    const to = (v: number, r: number, most: number) => Math.min(most, Math.max(-most, v * r)) * on;
    u.uGaze.value.set(this.gaze.x + to(E1.dot(u.uHeadX.value), 0.024, 0.0072), this.gaze.y + to(E1.dot(u.uHeadY.value), 0.016, 0.0032), Math.max(0, n.open - 1) * 4, u.uGaze.value.w);
    this.flash = Math.max(0, this.flash - dt * 3.2);
    u.uFlash.value.w = this.flash;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.mesh.skeleton.dispose();
  }
}

/** what every teacher's shadow is drawn with (one for all of them, so its shader is made once) */
const SHADE = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });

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

/** what hangs round the legs */
const HANGS = new Set(["skirt", "apron", "sash"]);
/** What each of the files' colours is made of, unless a costume says otherwise. */
const DEFAULT: Record<string, Stuff> = {
  skin: "skin", hair: "hair", glow: "glow", top: "cloth", pants: "cloth", inner: "cloth", skirt: "cloth", rib: "knit", rib2: "knit", metal: "metal", tie: "satin",
};
