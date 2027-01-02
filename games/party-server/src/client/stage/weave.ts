// What the teachers' clothes are like up close, worked out for every pixel from where it is on the body as it
// stands in the model: folds that deepen as an elbow, a knee or the waist bends, seams and stitching along the
// hems, the threads of the cloth (only as near as you'd see them), and what's woven or printed all over it:
// tartan, dots, brocade, sequins. Nothing of it is in the files: the shapes stay as light as they were.

/** What's all over a piece of clothing. */
export type Pattern = "plain" | "tartan" | "dots" | "stripes" | "brocade" | "sequins" | "stars" | "waves" | "check";
export const PATTERNS: readonly Pattern[] = ["plain", "tartan", "dots", "stripes", "brocade", "sequins", "stars", "waves", "check"];

/** Which part of the body a colour of the file covers: that says which way its folds run. */
export type Part = "none" | "top" | "pants" | "skirt" | "sock";
export const PARTS: readonly Part[] = ["none", "top", "pants", "skirt", "sock"];

export const WEAVE_GLSL = /* glsl */ `
uniform vec4 uBend;    // elbow R, elbow L, knee R, knee L: straight 0, folded right up 1
uniform vec4 uTrunk;   // the chest against the hips: turned, leaning aside, bent forward; how fine it's drawn
uniform vec4 uHems;    // where the top ends (m up), its sleeves (m along the arm), the trousers (m down the leg), the skirt (m up)
uniform vec4 uFrame;   // the shoulder and the hip joint as the model stands: x, y, x, y

/** round ridges with pinched valleys between, 0 in the valley (no sharper than the screen can show them) */
float folds(vec2 p) {
  float n = vnoise(p) * 2.0 - 1.0;
  float e = min(1.0, 3.0 * max(fwidth(p.x), fwidth(p.y)));
  e = 0.010 + e * e;
  return sqrt(n * n + e) - sqrt(e);
}
float hill(float x, float w) { x /= w; return exp(-x * x); }
/** folds so close together on the screen that they'd only flicker aren't drawn */
float seen(float v) { return smoothstep(1.25, 0.45, fwidth(v)); }

/** where it is on what it covers: m along (down an arm, a leg, the trunk), round it (radians, 0 outside of a limb or straight ahead), how thick that is (m) */
/** how far below the groin it is (m), where trousers' legs start; what's between them is still the trunk's */
float legOf(vec3 p) { return uFrame.w - 0.025 - 0.092 * max(0.0, 1.0 - abs(p.x) / 0.080) - p.y; }
struct Spot { float along; float round; float thick; int limb; float side; };
Spot spotOf(int part, vec3 p) {
  float s = p.x < 0.0 ? -1.0 : 1.0;
  float ax = abs(p.x);
  if (part == 1) {
    vec2 q = vec2(ax, p.y) - uFrame.xy;
    float al = dot(q, vec2(0.883, -0.469)), n = dot(q, vec2(0.469, 0.883));
    // (past the armpit there's only arm, however far a sleeve hangs from it)
    if (al > -0.012 && n > -0.086 - 2.0 * max(0.0, al - 0.05)) return Spot(al, atan(p.z, n), 0.052, 1, s);
  } else if (part == 2 && legOf(p) > 0.0) {
    vec2 q = vec2(ax, p.y) - uFrame.zw;
    float al = dot(q, vec2(0.0876, -0.9962)), n = dot(q, vec2(0.9962, 0.0876));
    return Spot(al, atan(p.z, n), mix(0.080, 0.052, clamp(al / 0.75, 0.0, 1.0)), 2, s);
  } else if (part == 4) {
    vec2 q = vec2(ax, p.y) - uFrame.zw;
    return Spot(dot(q, vec2(0.0876, -0.9962)), atan(p.z, dot(q, vec2(0.9962, 0.0876))), 0.045, 2, s);
  }
  return Spot(1.40 - p.y, atan(p.x, p.z), 0.128, 0, s);
}

/** trousers where the legs meet: folds that fan out to the hips; and how much of them there is here */
vec2 lapped(vec3 p, float seed) {
  vec2 a = vec2(abs(p.x) + 0.020, p.y - (uFrame.w - 0.018));
  float r = length(a);
  // (out towards the hips; the middle is smooth)
  return vec2(folds(vec2(atan(a.y, a.x) * 2.7 + seed, r * 9.0 + (p.z > 0.0 ? 0.0 : 3.7))), exp(-r * r / 0.0150) * smoothstep(0.018, 0.070, r) * smoothstep(0.030, 0.085, abs(p.x)) * 0.6);
}

/** how high the cloth stands here (m), and in y how deep in a fold it is (0 the bottom, 1 the top) */
vec2 creased(int part, Spot o, vec3 p, float seed) {
  if (part == 0) return vec2(0.0, 1.0);
  if (o.limb == 0 && part != 2) seed = 4.0;
  float h = 0.0, deep = 1.0;
  float bendE = o.side > 0.0 ? uBend.x : uBend.y;
  float bendK = o.side > 0.0 ? uBend.z : uBend.w;
  if (part == 1 && o.limb == 1) {
    float e = o.along - 0.290;
    float crook = 0.5 + 0.5 * sin(o.round);
    float f = folds(vec2(e * 58.0 + 0.9 * cos(o.round * 2.0 + seed), o.round * 1.15 + seed));
    float w = hill(e, 0.062) * (0.35 + 1.0 * bendE) * mix(0.40, 1.0, crook) * smoothstep(uHems.y + 0.02, uHems.y - 0.03, o.along) * seen(e * 58.0) * seen(o.round * 2.0);
    float c = folds(vec2((o.along - uHems.y) * 64.0 + seed, o.round * 1.4));
    float wc = hill(o.along - uHems.y + 0.050, 0.034) * step(0.40, uHems.y) * 0.8 * seen(o.along * 64.0);
    float d = folds(vec2(o.along * 15.0 + 1.7 * sin(o.round + seed * 3.0), o.round * 1.1 + o.along * 7.0));
    // (nothing at the armhole, where the trunk's own folds end too)
    h = (f * w * 0.0085 + c * wc * 0.0042 + d * 0.0026) * smoothstep(-0.010, 0.030, o.along);
    deep = 1.0 - (1.0 - f) * min(1.0, w) * 0.55 - (1.0 - c) * wc * 0.35 - (1.0 - d) * 0.13;
  } else if (part == 1) {
    // the trunk: rings of it at the waist, more on the side it leans to; it hangs from the chest; it's drawn from the armpits
    float y = p.y - abs(uHems.x);
    float lean = clamp(abs(uTrunk.y) * 1.6 * smoothstep(-0.5, 0.5, sign(uTrunk.y) * -sin(o.round)) + abs(uTrunk.z) * 1.3 * smoothstep(0.2, 0.9, cos(o.round)) + abs(uTrunk.x) * 0.8, 0.0, 1.0);
    float f = folds(vec2(o.round * 1.5 + seed + uTrunk.x * 2.0, y * 34.0 + 1.6 * cos(o.round * 2.0 + seed) + uTrunk.x * 5.0 * sin(o.round)));
    float w = hill(y - 0.085, 0.070) * (0.42 + 0.9 * lean) * mix(0.55, 1.0, abs(sin(o.round))) * seen(y * 34.0);
    vec2 a = vec2(abs(p.x) - (uFrame.x - 0.022), p.y - (uFrame.y - 0.095));
    float r = length(a), th = atan(-a.x, -a.y);
    float g = folds(vec2(th * 3.6 + seed, r * 7.0 + seed));
    float wg = exp(-r * r / 0.0070) * 0.75 * smoothstep(0.012, 0.045, r) * seen(th * 3.6);
    float d = folds(vec2(o.round * 2.6 + 0.8 * vnoise(vec2(o.round * 2.0, y * 8.0)) + seed, y * 4.0));
    float wd = smoothstep(0.34, 0.20, y) * 0.7;
    vec2 q = vec2(abs(p.x), p.y) - uFrame.xy;
    float hole = smoothstep(-0.012, -0.050, dot(q, vec2(0.883, -0.469))) + smoothstep(-0.086, -0.110, dot(q, vec2(0.469, 0.883)));
    h = (f * w * 0.0080 + g * wg * 0.0056 + d * wd * 0.0034) * min(1.0, hole);
    deep = 1.0 - (1.0 - f) * min(1.0, w) * 0.50 - (1.0 - g) * wg * 0.40 - (1.0 - d) * wd * 0.16;
  } else if (part == 2 && o.limb == 2) {
    float k = o.along - 0.400;
    float back = 0.5 - 0.5 * sin(o.round);
    float f = folds(vec2(k * 46.0 + 0.8 * cos(o.round * 2.0 + seed), o.round * 1.05 + seed));
    float w = hill(k, 0.070) * (0.30 + 1.1 * bendK) * mix(0.42, 1.0, back) * seen(k * 46.0) * seen(o.round * 2.0);
    float c = folds(vec2((o.along - uHems.z) * 50.0 + 0.7 * sin(o.round * 2.0), o.round * 1.25 + seed));
    float wc = hill(o.along - uHems.z + 0.062, 0.046) * step(0.55, uHems.z) * seen(o.along * 50.0);
    vec2 g = lapped(p, seed);
    float wg = g.y * (0.75 + 0.6 * bendK);
    float d = folds(vec2(o.round * 1.4 + o.along * 1.6 + seed, o.along * 7.0));
    float wd = smoothstep(0.0, 0.080, legOf(p));
    h = f * w * 0.0100 + c * wc * 0.0064 + g.x * wg * 0.0070 + d * 0.0030 * wd;
    deep = 1.0 - (1.0 - f) * min(1.0, w) * 0.50 - (1.0 - c) * wc * 0.40 - (1.0 - g.x) * min(1.0, wg) * 0.42 - (1.0 - d) * 0.14 * wd;
  } else if (part == 2) {
    vec2 g = lapped(p, seed);
    float wg = g.y * (0.75 + 0.6 * bendK);
    h = g.x * wg * 0.0070;
    deep = 1.0 - (1.0 - g.x) * min(1.0, wg) * 0.42;
  } else if (part == 3) {
    float d = folds(vec2(o.round * 3.0 + seed, p.y * 5.0));
    h = d * 0.0022;
    deep = 1.0 - (1.0 - d) * 0.12;
  } else if (part == 4) {
    float c = folds(vec2(o.along * 46.0, o.round * 1.3 + seed));
    float wc = hill(o.along - 0.735, 0.055);
    h = c * wc * 0.0046;
    deep = 1.0 - (1.0 - c) * wc * 0.35;
  }
  return vec2(h, clamp(deep, 0.0, 1.0));
}

/** a seam d metres away: x how dark, y how it dips; two rows of stitches beside it when it's a hem */
vec2 seamed(float d, float w) { float a = fwidth(d) + 1e-5; float k = 1.0 - smoothstep(w * 0.5 - a * 0.5, w * 0.5 + a, abs(d)); return vec2(k * min(1.0, w / a), hill(d, w * 1.6)); }
float stitch(float d, float along) {
  float a = fwidth(d) + 1e-5, b = fwidth(along * 230.0);
  float line = (1.0 - smoothstep(0.0005, 0.0005 + a, abs(d))) * min(1.0, 0.0011 / a);
  return line * mix(smoothstep(0.30, 0.42, abs(fract(along * 230.0) - 0.5)), 0.45, smoothstep(0.3, 1.0, b));
}

/** a pattern at uv (m): how much of its colour shows, and in y how much it stands out; px: how big a pixel is there (m), which is all it's
 * softened by where two stretches of cloth meet and uv jumps */
vec2 patterned(int kind, vec2 uv, float size, float px) {
  vec2 q = uv / size;
  vec2 fw = min(fwidth(q), vec2(1.7 * px / size)) + 1e-5;
  float a = max(fw.x, fw.y);
  if (kind == 1) {
    // tartan: broad bands crossing, a thin line down the middle of what's between
    vec2 f = abs(fract(q) - 0.5);
    vec2 broad = 1.0 - smoothstep(vec2(0.15) - fw, vec2(0.15) + fw, f);
    vec2 g = abs(fract(q + 0.5) - 0.5);
    vec2 thin = (1.0 - smoothstep(vec2(0.018) - fw, vec2(0.018) + fw, g)) * min(vec2(1.0), 0.05 / fw);
    return vec2(clamp((broad.x + broad.y) * 0.46 + max(thin.x, thin.y) * 0.9, 0.0, 1.0), 0.0);
  }
  if (kind == 2) {
    vec2 c = q; c.x += 0.5 * mod(floor(c.y), 2.0);
    return vec2(1.0 - smoothstep(0.24 - a, 0.24 + a, length(fract(c) - 0.5)), 0.0);
  }
  if (kind == 3) return vec2(1.0 - smoothstep(0.17 - a, 0.17 + a, abs(fract(q.y) - 0.5)), 0.0);
  if (kind == 4) {
    // brocade: round flowers with a ring of petals, small clouds of dots between
    vec2 c = q; c.x += 0.5 * mod(floor(c.y), 2.0);
    vec2 f = fract(c) - 0.5;
    float r = length(f), t = atan(f.y, f.x);
    float petal = 0.24 + 0.055 * cos(t * 8.0);
    float ring = 1.0 - smoothstep(0.018, 0.018 + a, abs(r - 0.36));
    float flower = (1.0 - smoothstep(petal - a, petal + a, r)) * smoothstep(0.075 - a, 0.075 + a, r);
    flower *= 0.55 + 0.45 * smoothstep(0.16, 0.24, abs(fract(t * 8.0 / 6.2832) - 0.5) + 0.02);
    float eye = 1.0 - smoothstep(0.045 - a, 0.045 + a, r);
    vec2 g = fract(c + vec2(0.5, 0.5)) - 0.5;
    float dot4 = 1.0 - smoothstep(0.045 - a, 0.045 + a, length(abs(g) - 0.075));
    float k = max(max(ring * min(1.0, 0.04 / a), flower), max(eye, dot4));
    return vec2(k, k);
  }
  if (kind == 6) {
    vec2 c = q; c.x += 0.5 * mod(floor(c.y), 2.0);
    vec2 f = fract(c) - 0.5;
    float t = atan(f.x, f.y), r = length(f);
    float w = abs(fract(t / 1.2566) - 0.5) * 1.2566;
    float star = r * cos(w) + r * sin(w) * 0.62 * -1.0;
    float d = r * (cos(0.6283 - w) * 0.42 + sin(0.6283 - w) * 1.18) / 1.0;
    return vec2(1.0 - smoothstep(0.155 - a, 0.155 + a, max(d, star * 0.0)), 0.0);
  }
  if (kind == 7) {
    // waves: three rows of overlapping rings
    float k = 0.0;
    for (int i = 0; i < 2; i++) {
      vec2 c = vec2(q.x + 0.5 * float(i), q.y * 2.0 - float(i) );
      vec2 id = vec2(floor(c.x), floor(c.y * 0.5));
      vec2 f = vec2(fract(c.x) - 0.5, fract(c.y * 0.5) * 1.0);
      float r = length(f);
      if (r < 0.5) k = max(k, 1.0 - smoothstep(0.022, 0.022 + a, abs(fract(r * 6.0 + 0.25) - 0.5) / 6.0 * 1.6));
    }
    return vec2(k * min(1.0, 0.09 / a), k);
  }
  if (kind == 8) {
    vec2 f = step(0.5, fract(q));
    float soft = smoothstep(0.5, 0.2, a);
    return vec2(mix(0.5, abs(f.x - f.y), soft), 0.0);
  }
  return vec2(0.0);
}
/** the threads themselves: 1 the light ones, 0 between, 0.5 too far away to tell */
float threads(int stuff, vec2 uv) {
  if (stuff == 7) return 0.5;
  float n = stuff == 8 ? 900.0 : 760.0;
  vec2 q = uv * n;
  float a = max(fwidth(q.x), fwidth(q.y));
  float near = 1.0 - smoothstep(0.35, 0.95, a);
  if (near <= 0.0) return 0.5;
  float t = stuff == 8 ? 0.5 + 0.5 * sin((q.x + q.y) * 3.1416) : 0.5 + 0.25 * (sin(q.x * 3.1416) * sin(q.y * 3.1416)) * 2.0;
  return mix(0.5, t, near);
}
/** a surface that stands up by h: three.js's own bump mapping, from the height itself */
vec3 bumped(vec3 n, vec3 toEye, float h, float k, float face) {
  vec3 sx = dFdx(-toEye), sy = dFdy(-toEye);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * face;
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  // (no fold is that steep: two of them have met in one pixel, in the crook of an elbow or under an arm, and it would only speckle)
  float steep = length(g) * k / (abs(det) + 1e-12);
  return normalize(abs(det) * n - g * k * smoothstep(2.2, 0.9, steep));
}
`;
