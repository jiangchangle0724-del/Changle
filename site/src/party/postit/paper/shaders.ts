/*
 * One sheet of paper, bent on the graphics chip. The sheet is a fine grid; the vertex shader rolls it
 * round a cylinder (a peel), bows it (it droops, or trails what carries it) and ripples it, in that
 * order, then turns and places it in front of an eye. The other shader lights it: one lamp up on the
 * left, the paper's own colour deepening in the shade, the ink showing faintly through from behind.
 *
 * Lengths are CSS pixels; x runs right, y up, z towards the reader.
 */

export const SHEET_VERT = `
attribute vec2 a;
uniform vec2 uSize, uView;
uniform vec3 uPos;
uniform mat3 uTurn;
uniform vec4 uCurl;
uniform float uWrap;
uniform vec4 uBow;
uniform vec3 uWave;
uniform float uEye;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vAt;

vec3 bent(vec2 p) {
  float s = max(0.0, dot(p, uCurl.xy) - uCurl.z);
  float turned = min(s / uCurl.w, uWrap);
  float past = s - turned * uCurl.w;
  float along = uCurl.w * sin(turned) + past * cos(turned);
  float up = uCurl.w * (1.0 - cos(turned)) + past * sin(turned);
  vec2 q = p + uCurl.xy * (along - s);
  float t = max(0.0, dot(q, uBow.xy) - uBow.z);
  float a = t * uBow.w;
  up += uWave.x * sin(t * uWave.y - uWave.z) * smoothstep(0.0, uSize.y * 0.45, t);
  vec2 r = q + uBow.xy * (sin(a) / uBow.w - t - up * sin(a));
  return vec3(r, (1.0 - cos(a)) / uBow.w + up * cos(a));
}

void main() {
  vec2 p = (a - 0.5) * uSize;
  vec3 P = bent(p);
  vec3 X = bent(p + vec2(1.0, 0.0)) - P;
  vec3 Y = bent(p + vec2(0.0, 1.0)) - P;
  vN = uTurn * normalize(cross(X, Y));
  vec3 W = uTurn * P + uPos;
  vAt = W;
  vUv = vec2(a.x, 1.0 - a.y);
  float w = 1.0 - W.z / uEye;
  gl_Position = vec4(W.xy / (uView * 0.5), -W.z / uEye * 0.5 * w, w);
}
`;

export const SHEET_FRAG = `
precision highp float;
uniform vec2 uSize;
uniform vec3 uPaper, uGlow;
uniform sampler2D uInk;
uniform float uInked, uAlpha, uLamp, uDim;
uniform vec4 uCast, uFold;
uniform float uCastSoft, uFoldSoft;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vAt;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  vec3 n = normalize(vN);
  bool back = !gl_FrontFacing;
  if (back) n = -n;
  vec3 lamp = normalize(vec3(-0.46, 0.72, 1.0));
  float hit = dot(n, lamp);
  // flat on the pad is 1; a slope to the lamp is a little over, away from it falls off
  float lit = 0.46 + 0.7 * max(hit, 0.0) / 0.8;
  // light coming through a sheet lifted between the lamp and the eye
  float through = back ? -0.05 : 0.0;
  vec2 px = vUv * uSize;
  float grain = (noise(px * 0.85) - 0.5) * 0.05 + (noise(px * vec2(0.06, 0.3)) - 0.5) * 0.025;

  // the band that sticks: a breath darker where the sheet leaves the pad
  float band = px.y / max(uSize.y * 0.13, 1.0);
  float crease = exp(-pow((band - 1.0) * 9.0, 2.0));

  // the sheet above throws its shade just past where it lifts
  vec2 local = vec2(px.x, -px.y) - vec2(uSize.x, -uSize.y) * 0.5;
  float past = dot(local, uCast.xy) - uCast.z;
  float under = uCast.w * exp(-max(past, 0.0) / uCastSoft) * step(-uCastSoft * 6.0, past);
  // and this sheet's own fold, lying back over it, throws one past its loose edge
  float over = -dot(local, uFold.xy) + uFold.z;
  under = max(under, back ? 0.0 : uFold.w * exp(-max(over, 0.0) / uFoldSoft) * step(-uFoldSoft * 8.0, over));

  float fall = 1.0 - uLamp * distance(vUv, vec2(0.3, 0.12)) * 0.34;
  float shade = clamp(lit * fall * (1.0 - under) * (1.0 - crease * 0.07) + through + grain, 0.0, 1.25) * uDim;

  // paper in the shade goes deeper and warmer, not grey
  vec3 deep = uPaper * uPaper * vec3(0.80, 0.62, 0.62);
  vec3 col = mix(deep, uPaper, clamp((shade - 0.18) / 0.82, 0.0, 1.0));
  col += max(shade - 1.0, 0.0) * 0.45;

  // a marker lays down a hair unevenly; from behind, what is written only shows through
  vec4 ink = uInked > 0.5 ? texture2D(uInk, vUv) * (0.955 + 0.045 * noise(px * vec2(0.09, 0.05) + 7.0)) : vec4(0.0);
  col = back ? mix(col, col * 0.84, ink.a * 0.6) : col * (1.0 - ink.a) + ink.rgb * (0.72 + 0.32 * shade);

  // a thin bright edge where the cut paper catches the lamp
  vec2 edge = min(px, uSize - px);
  float rim = 1.0 - smoothstep(0.0, 1.6, min(edge.x, edge.y));
  col = mix(col, vec3(1.0), rim * 0.22 * clamp(shade, 0.0, 1.0));

  col = mix(col, col * uGlow, step(0.001, uGlow.r + uGlow.g + uGlow.b));
  gl_FragColor = vec4(col * uAlpha, uAlpha);
}
`;

/** A soft shadow: a blurred rectangle on the room's floor. */
export const SHADE_VERT = `
attribute vec2 a;
uniform vec2 uSize, uView, uAt;
uniform float uSoft, uTilt;
varying vec2 vP;
void main() {
  vec2 p = (a - 0.5) * (uSize + uSoft * 4.0);
  vP = p;
  float c = cos(uTilt), s = sin(uTilt);
  gl_Position = vec4((mat2(c, s, -s, c) * p + uAt) / (uView * 0.5), 0.9, 1.0);
}
`;
export const SHADE_FRAG = `
precision highp float;
uniform vec2 uSize;
uniform float uSoft, uDark;
varying vec2 vP;
void main() {
  vec2 d = abs(vP) - uSize * 0.5;
  // (an error function each way, near enough: what a box blurs to)
  vec2 e = 1.0 / (1.0 + exp(d * 2.6 / max(uSoft, 0.5)));
  gl_FragColor = vec4(0.0, 0.0, 0.0, uDark * e.x * e.y);
}
`;
