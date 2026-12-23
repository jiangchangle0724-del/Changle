// The teachers' faces, drawn rather than modelled: eyes with an iris, lids and lashes, brows, a nose's
// shading, a mouth with lips, teeth and a tongue, worked out for every pixel of the front of the head
// (so there's no edge to see, however close), from a dozen numbers. An expression is a set of those
// numbers, so one runs into the next instead of popping: a blink, a wink, a look to one side, a mouth
// that counts along. Metres, on the face as it stands in the model: x to the screen's right, y up,
// from the point between the eyes; the picture is laid on from straight ahead.
import { Color, Vector3, Vector4 } from "three";

/** One face: what each number does is in the shader below. */
export interface Look {
  /** how far open each eye is (0 shut, 1, 1.2 wide), and how much the lower lid comes up */
  open: number;
  openL?: number;
  squint: number;
  /** a shut eye's line: 1 arched (happy), -1 hanging (asleep) */
  arc: number;
  /** the brows: up (m), tilted (+: cross), one of them higher (+: the screen's right) */
  brow: number;
  tilt: number;
  cock: number;
  /** the mouth: half its width (m), how far open, its corners up (+) or down, pulled to one side, round (an O) */
  wide: number;
  gape: number;
  curl: number;
  side: number;
  round: number;
  teeth: number;
  tongue: number;
  blush: number;
}

const REST: Look = { open: 1, squint: 0.14, arc: 1, brow: 0, tilt: 0.02, cock: 0, wide: 0.0175, gape: 0, curl: 0.85, side: 0, round: 0, teeth: 0, tongue: 0, blush: 0.8 };
const look = (o: Partial<Look>): Look => ({ ...REST, ...o });

export const LOOKS = {
  smile: look({}),
  grin: look({ gape: 0.55, wide: 0.0185, curl: 0.9, teeth: 1, squint: 0.35, brow: 0.0015, blush: 1 }),
  laugh: look({ open: 0, arc: 1, gape: 1, wide: 0.0195, curl: 1, teeth: 1, tongue: 1, brow: 0.004, blush: 1.2 }),
  cool: look({ open: 0.72, squint: 0.3, brow: -0.001, tilt: 0.12, cock: 0.0035, curl: 0.5, side: 0.5, wide: 0.0140 }),
  smug: look({ open: 0.70, squint: 0.35, tilt: -0.02, cock: 0.0055, curl: 0.75, side: 0.85, wide: 0.0150 }),
  wink: look({ openL: 0, arc: 1, gape: 0.5, wide: 0.0180, curl: 1, side: 0.25, teeth: 1, squint: 0.3, brow: 0.0015, cock: 0.002, blush: 1.1 }),
  wow: look({ open: 1.18, squint: 0, brow: 0.0085, tilt: -0.12, wide: 0.0088, gape: 0.85, curl: 0, round: 1 }),
  shy: look({ open: 0, arc: -0.8, brow: 0.002, tilt: -0.22, wide: 0.0115, curl: 0.55, blush: 1.8 }),
  focus: look({ open: 0.86, squint: 0.28, brow: -0.0035, tilt: 0.26, wide: 0.0120, curl: 0.05 }),
  star: look({ open: 1.12, gape: 1, wide: 0.0200, curl: 1, teeth: 1, tongue: 1, brow: 0.006, blush: 1.2 }),
  sleepy: look({ open: 0, arc: -1, wide: 0.0095, curl: 0, brow: 0.001 }),
} satisfies Record<string, Look>;

/** What a head's face is drawn with. */
export interface FaceUniforms {
  /** where the point between the eyes is (the model at rest), how far the face reaches, and how big it's drawn */
  uFaceAt: { value: Vector4 };
  /** [open R, open L, squint, arc] */
  uEyes: { value: Vector4 };
  /** [gaze x, gaze y, big iris, lashes] */
  uGaze: { value: Vector4 };
  /** [up, tilt, cock, how thick] */
  uBrows: { value: Vector4 };
  /** [half its width, gape, curl, side] */
  uMouth: { value: Vector4 };
  /** [round, teeth, tongue, blush] */
  uMouthB: { value: Vector4 };
  uIris: { value: Color };
  uHairline: { value: Color };
  /** [red, green, blue, how much the lips are painted] */
  uLips: { value: Vector4 };
  /** the head's own turn in the world, for the eyes' shine */
  uHeadX: { value: Vector3 };
  uHeadY: { value: Vector3 };
  uHeadZ: { value: Vector3 };
}

export const faceUniforms = (): FaceUniforms => ({
  uFaceAt: { value: new Vector4(0, 1.6, 0.05, 1) },
  uEyes: { value: new Vector4(1, 1, 0.1, 1) },
  uGaze: { value: new Vector4(0, 0, 0, 1) },
  uBrows: { value: new Vector4(0, 0, 0, 1) },
  uMouth: { value: new Vector4(0.015, 0, 0.55, 0) },
  uMouthB: { value: new Vector4(0, 0, 0, 0.8) },
  uIris: { value: new Color("#8a4a26") },
  uHairline: { value: new Color("#2a1a1c") },
  uLips: { value: new Vector4(...new Color("#e8606a").toArray(), 0.8) },
  uHeadX: { value: new Vector3(1, 0, 0) },
  uHeadY: { value: new Vector3(0, 1, 0) },
  uHeadZ: { value: new Vector3(0, 0, 1) },
});

export const FACE_GLSL = /* glsl */ `
uniform vec4 uFaceAt;
uniform vec4 uEyes;
uniform vec4 uGaze;
uniform vec4 uBrows;
uniform vec4 uMouth;
uniform vec4 uMouthB;
uniform vec3 uIris;
uniform vec3 uHairline;
uniform vec4 uLips;
uniform vec3 uHeadX;
uniform vec3 uHeadY;
uniform vec3 uHeadZ;

const float EX = 0.0520;   // each eye, from the middle
const float EW = 0.0272;   // half an eye's width
const float EH = 0.0205;   // how high its upper lid stands
const float EL = 0.0150;   // how low its lower lid hangs
const float EI = 0.0186;   // the iris

float lidUp(float u) { return EH * pow(max(0.0, 1.0 - pow(abs(u + 0.06) / 1.06, 2.3)), 0.72); }
float lidLow(float u) { return -EL * pow(max(0.0, 1.0 - pow(abs(u - 0.05) / 1.05, 2.6)), 0.85); }
float line(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 d = b - a;
  float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0);
  return length(p - a - d * t) - mix(ra, rb, t);
}

struct Drawn { vec3 col; float gloss; vec3 nrm; float bulge; };

/** the face at p over the skin's colour: aa is half a pixel (m) */
Drawn drawFace(vec2 p, vec3 skin, float aa) {
  Drawn o = Drawn(skin, 0.0, vec3(0.0, 0.0, 1.0), 0.0);
  vec3 deep = skin * vec3(0.62, 0.40, 0.40);
  // ---- warmth: the cheeks, the nose's tip
  float ax = abs(p.x);
  float cheek = exp(-pow((ax - 0.0690) / 0.0215, 2.0) - pow((p.y + 0.0330) / 0.0140, 2.0));
  float tip = exp(-pow(p.x / 0.0110, 2.0) - pow((p.y + 0.0395) / 0.0085, 2.0));
  o.col = mix(o.col, skin * vec3(1.02, 0.60, 0.60), clamp(cheek * 0.50 * uMouthB.w + tip * 0.22, 0.0, 0.8));
  // ---- the nose: two soft nostrils, a shadow under it
  float nos = exp(-pow((ax - 0.0052) / 0.0026, 2.0) - pow((p.y + 0.0468) / 0.0018, 2.0));
  float under = exp(-pow(p.x / 0.0095, 2.0) - pow((p.y + 0.0500) / 0.0032, 2.0));
  o.col = mix(o.col, deep, clamp(nos * 0.62 + under * 0.22, 0.0, 1.0));

  // ---- each eye. q: from its middle, + towards the temple
  float s = p.x < 0.0 ? -1.0 : 1.0;
  float open = s > 0.0 ? uEyes.x : uEyes.y;
  vec2 q = vec2(ax - EX, p.y);
  float slant = 0.115 * q.x;
  float u = q.x / EW;
  float shutY = slant + uEyes.w * 0.0068 * (1.0 - u * u) - 0.0035;
  float k = clamp(open, 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  float up = mix(shutY, slant + lidUp(u) * (0.45 + 0.55 * open), k);
  float low = mix(shutY - 0.0006, slant + lidLow(u) * (1.0 - 0.62 * uEyes.z), k);
  float e = 0.03;
  float slopeU = (mix(uEyes.w * 0.0068 * (1.0 - (u + e) * (u + e)), lidUp(u + e) * (0.45 + 0.55 * open), k) - mix(uEyes.w * 0.0068 * (1.0 - (u - e) * (u - e)), lidUp(u - e) * (0.45 + 0.55 * open), k)) / (2.0 * e * EW);
  float slopeL = (lidLow(u + e) - lidLow(u - e)) * k / (2.0 * e * EW);
  float dU = (p.y - up) / sqrt(1.0 + slopeU * slopeU);
  float dL = (low - p.y) / sqrt(1.0 + slopeL * slopeL);
  float inside = abs(u) < 1.0 ? smoothstep(aa, -aa, max(dU, dL)) : 0.0;
  // the lid's own soft crease above
  float crease = exp(-pow((p.y - up - 0.0052 * (0.35 + 0.65 * k)) / 0.0013, 2.0)) * smoothstep(1.05, 0.6, abs(u)) * k;
  o.col = mix(o.col, deep, crease * 0.42);
  // a little shade round the eye
  o.col = mix(o.col, skin * vec3(0.86, 0.66, 0.66), 0.42 * exp(-pow(q.x / (EW * 1.25), 2.0) - pow((p.y - slant - 0.004) / 0.0190, 2.0)));
  if (inside > 0.0) {
    vec2 g = uGaze.xy * vec2(s, 1.0) + vec2(-0.0012, 0.0004);
    vec2 r = q - g;
    float d = length(r);
    float R = EI * (1.0 + 0.10 * uGaze.z);
    vec3 white = vec3(0.90, 0.90, 0.94) * mix(0.55, 1.0, smoothstep(0.0, 0.0100, up - p.y)) * mix(0.80, 1.0, smoothstep(1.0, 0.55, abs(u)));
    vec3 dark = uIris * 0.16;
    vec3 lit = uIris * 1.9 + vec3(0.05, 0.03, 0.02);
    float ang = atan(r.y, r.x);
    float fibre = 0.5 + 0.5 * sin(ang * 23.0 + 3.0 * sin(ang * 7.0));
    vec3 iris = mix(dark, uIris, smoothstep(0.012, -0.010, r.y));
    iris = mix(iris, lit, smoothstep(0.002, -0.0135, r.y) * smoothstep(R, R * 0.45, d) * (0.62 + 0.30 * fibre));
    iris = mix(iris, dark, smoothstep(R * 0.80, R * 0.99, d) * 0.85);
    iris = mix(iris, vec3(0.006, 0.004, 0.008), smoothstep(aa, -aa, d - R * 0.46));
    // (the upper lid's shadow falls on it too)
    iris *= mix(0.42, 1.0, smoothstep(0.0, 0.0085, up - p.y));
    vec3 c = mix(white, iris, smoothstep(aa, -aa, d - R));
    vec2 h = p - vec2(s * EX, 0.0) - uGaze.xy * 0.6;
    c = mix(c, vec3(1.35), smoothstep(aa, -aa, length((h - vec2(-0.0062, 0.0070)) * vec2(1.0, 0.86)) - 0.0044));
    c = mix(c, vec3(1.0), 0.85 * smoothstep(aa, -aa, length(h - vec2(0.0062, -0.0062)) - 0.0020));
    o.col = mix(o.col, c, inside);
    o.gloss = max(o.gloss, inside);
    o.nrm = normalize(vec3(q.x * s / 0.036, (p.y - slant) / 0.036, 1.0));
    o.bulge = inside;
  }
  // the upper lashes: one stroke along the lid, thin at the nose, full towards the temple, running on
  // past the corner into a wing
  float uw = max(u, -1.0);
  float ue = min(uw, 0.80);
  float lidE = mix(uEyes.w * 0.0068 * (1.0 - ue * ue) - 0.0035, lidUp(ue) * (0.45 + 0.55 * open), k) + 0.115 * ue * EW;
  float run = max(0.0, uw - 0.80) * EW;
  float wing = mix(-0.10, 0.34, k) + 0.30 * uGaze.w * run / EW;
  float lashY = lidE + run * mix(0.0, wing, uGaze.w) - run * mix(0.95, 0.0, uGaze.w) * k;
  float endU = mix(1.02, 1.30, uGaze.w);
  float th = mix(0.0009, 0.0029, smoothstep(-0.95, 0.62, uw)) * (1.0 - smoothstep(0.80, endU, uw)) * mix(0.78, 1.0, uGaze.w);
  float slopeE = uw < 0.80 ? slopeU + 0.115 : 0.3;
  float lash = abs(p.y - lashY - th * 0.55) / sqrt(1.0 + slopeE * slopeE) - th;
  if (u < -1.0 || uw > endU) lash = 1.0;
  o.col = mix(o.col, uHairline * 0.30, smoothstep(aa, -aa, lash) * 0.97);
  // the lower ones, only just there
  float lower = abs(u) < 1.0 ? abs(dL + 0.0003) - 0.0007 : 1.0;
  o.col = mix(o.col, mix(deep, uHairline, 0.5), smoothstep(aa * 1.4, -aa * 1.4, lower) * smoothstep(-0.7, 0.7, u) * 0.62 * k);

  // ---- the brows
  float bu = (q.x + 0.0030) / 0.0270;
  float by = 0.0342 + uBrows.x + uBrows.z * s + uBrows.y * q.x * 1.0 - 0.0006 * bu + 0.0050 * (1.0 - bu * bu) - 0.0036;
  float bt = mix(0.0040, 0.0011, smoothstep(-0.7, 1.0, bu)) * smoothstep(-1.02, -0.80, bu) * uBrows.w;
  float bd = max(abs(p.y - by) - bt, (abs(bu) - 1.0) * 0.020);
  o.col = mix(o.col, uHairline, smoothstep(aa * 1.3 + 0.0006, -aa * 1.3 - 0.0006, bd) * mix(0.72, 0.94, smoothstep(-1.0, -0.4, bu)));

  // ---- the mouth
  vec2 m = p - vec2(uMouth.w * 0.0055, -0.0716);
  float w = uMouth.x;
  float t = m.x / w;
  float corner2 = uMouth.z * 0.0062 * t * t + uMouth.w * 0.0032 * t - uMouth.z * 0.0024;
  float gape = uMouth.y;
  float ends = pow(max(0.0, 1.0 - t * t), 0.55);
  float top = corner2 + (0.0014 * gape + uMouthB.x * 0.0085 * gape) * ends;
  float bottom = corner2 - 0.0205 * gape * pow(max(0.0, 1.0 - t * t), 0.62) * (1.0 - 0.25 * uMouthB.x);
  float edge = (1.0 - abs(t)) * w;
  vec3 lip = mix(skin * vec3(0.93, 0.62, 0.60), mix(uLips.rgb, skin * vec3(0.98, 0.62, 0.60), 0.45 * smoothstep(0.25, 1.0, abs(t))), uLips.a);
  // the lips: the upper with its bow, the lower fuller, lit along its middle
  float bow = 0.0036 * ends + 0.0011 * exp(-pow((abs(m.x) - 0.0042) / 0.0030, 2.0)) - 0.0008 * exp(-pow(m.x / 0.0022, 2.0));
  float full = 0.0056 * pow(max(0.0, 1.0 - t * t), 0.70);
  float dLip = max(m.y - top - bow, bottom - full - m.y);
  float lipIn = smoothstep(aa * 1.2 + 0.0003, -aa * 1.2 - 0.0003, max(dLip, -edge));
  float shine = exp(-pow((m.y - bottom + full * 0.52) / 0.0013, 2.0) - pow(m.x / (w * 0.42), 2.0));
  o.col = mix(o.col, mix(lip, lip * 1.35 + 0.10, shine * 0.55), lipIn * mix(0.55, 0.96, uLips.a));
  o.gloss = max(o.gloss, lipIn * 0.35 * uLips.a);
  // between them: a line when it's shut, what's inside when it's open
  float dIn = max(m.y - top, bottom - m.y);
  float shutLine = abs(m.y - corner2) - mix(0.0009, 0.0003, t * t);
  float inMouth = smoothstep(aa, -aa, max(dIn, -edge)) * smoothstep(0.02, 0.10, gape);
  o.col = mix(o.col, uLips.rgb * 0.22, smoothstep(aa, -aa, max(shutLine, -edge)) * (1.0 - smoothstep(0.02, 0.12, gape)));
  if (inMouth > 0.0) {
    vec3 c = mix(vec3(0.115, 0.012, 0.022), vec3(0.030, 0.004, 0.010), smoothstep(0.0, 0.010, m.y - bottom));
    float ton = length((m - vec2(0.0, bottom + 0.0005)) / vec2(w * 0.62, 0.0082 * gape + 0.001));
    c = mix(c, vec3(0.78, 0.16, 0.20) * mix(1.0, 0.7, smoothstep(0.5, 1.0, ton)), smoothstep(1.04, 0.96, ton) * max(uMouthB.z, 0.35));
    float te = m.y - (top - 0.0046 - 0.0012 * (1.0 - t * t));
    c = mix(c, vec3(0.90, 0.89, 0.90) * mix(0.78, 1.0, smoothstep(1.0, 0.5, abs(t))), smoothstep(-aa, aa, te) * uMouthB.y);
    o.col = mix(o.col, c, inMouth);
    o.gloss = mix(o.gloss, 0.15, inMouth);
  }
  return o;
}
`;
