/*
 * The shaders of the light board (neon.ts), in the order they run:
 *
 *   WALL   once per size: the bricks, as which way each point faces and how much light it gives back
 *   INK    each new piece of a line, into the board's own two pictures: its color and how deep inside
 *          the tube a point is; and where along the drawing it is, the tube's radius, what kind it is
 *   GLOW   what the tubes give off right now, at a quarter of the size
 *   DOWN, UP   that light spread out: small, smaller, smallest, and back up, added together
 *   SHOW   the wall in that light, the tubes on it
 *   SPARK  sparks, over the light and over the picture
 *
 * Light is added in linear numbers and turned into screen colors in the last step. Every picture is
 * kept with its first row at the top; only the last step turns it over, as a canvas wants.
 */

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

/** a triangle over the whole target */
export const FULL_V = `${HEAD}
uniform float uFlip;
out vec2 uv;
void main() {
  vec2 v = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  uv = v;
  gl_Position = vec4(v.x * 2. - 1., (v.y * 2. - 1.) * uFlip, 0., 1.);
}`;

export const WALL_F = `${HEAD}
in vec2 uv;
out vec4 o;
uniform vec2 uRes;
uniform float uPx;   // canvas px in one css px of the wall
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float rough(vec2 p) { return noise(p) * .5 + noise(p * 2.03 + 7.1) * .3 + noise(p * 4.1 + 3.7) * .2; }
const vec2 BRICK = vec2(62., 21.);
// x: height, y: 1 on a brick and 0 in the joints, z: this brick's own shade
vec3 wall(vec2 p) {
  vec2 q = p + (vec2(noise(p * .03), noise(p * .03 + 31.)) - .5) * 2.4;
  vec2 g = q / BRICK;
  float row = floor(g.y);
  g.x += .5 * mod(row, 2.) + (hash(vec2(row, 3.)) - .5) * .16;
  vec2 id = vec2(floor(g.x), row);
  vec2 f = fract(g) * BRICK;
  vec2 e = min(f, BRICK - f);
  float edge = min(e.x, e.y) + (noise(p * .42) - .5) * 1.5 - (noise(p * .11 + 9.) > .8 ? 1. : 0.);
  float on = smoothstep(.9, 2.5, edge);
  float own = hash(id + 17.);
  float grain = rough(p * .55);
  float tilt = (f.x / BRICK.x - .5) * (hash(id + 5.) - .5) + (f.y / BRICK.y - .5) * (hash(id + 11.) - .5);
  float h = on * (1. + own * .3 + tilt * .7) + grain * mix(.35, .3, on);
  return vec3(h, on, own);
}
void main() {
  vec2 p = uv * uRes / uPx;
  vec3 c = wall(p);
  float s = .7;
  float hx = wall(p + vec2(s, 0)).x - c.x;
  float hy = wall(p + vec2(0, s)).x - c.x;
  vec2 n = -vec2(hx, hy) / s * 1.1;
  n /= sqrt(1. + dot(n, n));
  float shade = mix(.4, .62 + c.z * .38, c.y) * (.74 + .42 * rough(p * .2 + 40.));
  // old rain down the wall
  shade *= 1. - .22 * smoothstep(.55, .9, noise(vec2(p.x * .05, p.y * .004)));
  o = vec4(n * .5 + .5, shade, c.y);
}`;

export const INK_V = `${HEAD}
in vec4 aLine;   // the piece's two ends, board units
in vec4 aMore;   // radius (board units), which line, where along the drawing it starts and ends
in vec4 aColor;  // color; kind (0 the drawing, 1 the frame)
uniform vec3 uMap;   // canvas px in a board, the board's corner in the picture, the picture's size
out vec2 p;
flat out vec4 line;
flat out vec4 more;
flat out vec4 color;
void main() {
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.;
  vec2 a = aLine.xy * uMap.x + uMap.y;
  vec2 b = aLine.zw * uMap.x + uMap.y;
  float r = aMore.x * uMap.x;
  vec2 d = b - a;
  float len = length(d);
  d = len > 1e-3 ? d / len : vec2(1, 0);
  p = mix(a, b, q.x * .5 + .5) + (d * q.x + vec2(-d.y, d.x) * q.y) * (r + 1.5);
  line = vec4(a, b);
  more = vec4(r, aMore.yzw);
  color = aColor;
  gl_Position = vec4(p / uMap.z * 2. - 1., 0., 1.);
}`;

// A point belongs to the last line over it, and in that line to the piece whose middle is nearest: the
// depth test sorts both out, so a line's pieces join without a seam and later lines lie on top.
export const INK_F = `${HEAD}
in vec2 p;
flat in vec4 line;
flat in vec4 more;
flat in vec4 color;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
uniform float uLines;
void main() {
  vec2 pa = p - line.xy, ba = line.zw - line.xy;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0., 1.);
  float deep = more.x + .75 - length(pa - ba * h);
  if (deep <= 0.) discard;
  float t = floor(clamp(mix(more.z, more.w, h), 0., 1.) * 65535.);
  o0 = vec4(color.rgb, deep / 32.);
  o1 = vec4(floor(t / 256.) / 255., mod(t, 256.) / 255., more.x / 32., color.a);
  gl_FragDepth = 1. - (more.y + min(deep / 32., .999)) / uLines;
}`;

/** how brightly a point of a tube burns: shared by GLOW and SHOW */
const BURN = `
uniform float uLit;      // the whole drawing
uniform vec4 uRun;       // light running along it: where, how wide, how much brighter, (unused)
uniform vec2 uSides;     // the drawing ahead of that light, and behind it
uniform vec2 uHot;       // ink just drawn: now, how much brighter
uniform vec4 uFuse;      // the frame: how much is left, how bright, how bright its burning end, how far the end's glow reaches
uniform vec3 uFrameC;
vec3 lin(vec3 c) { return c * c * (c * .305306011 + .682171111) + c * .012522878; }
float burn(float t) {
  float d = (t - uRun.x) / uRun.y;
  return uLit * mix(uSides.y, uSides.x, smoothstep(-.5, .5, d)) + uRun.z * exp(-d * d * 4.) + uHot.y * exp(-max(uHot.x - t, 0.) * 900.);
}
// color of the light a point gives off, and how brightly
vec4 burning(vec4 a, vec4 b) {
  float t = (floor(b.r * 255. + .5) * 256. + floor(b.g * 255. + .5)) / 65535.;
  if (b.a > .5) {
    float left = smoothstep(uFuse.x + .0015, uFuse.x - .0015, t);
    float end = uFuse.x < .999 ? exp(-abs(t - uFuse.x) / uFuse.w) * uFuse.z : 0.;
    return vec4(mix(uFrameC, vec3(1., .82, .55), clamp(end, 0., .8)), left * uFuse.y + end);
  }
  return vec4(lin(a.rgb / max(1e-3, max(a.r, max(a.g, a.b)))) * .985 + .015, burn(t));
}
`;

const INKED = `
uniform sampler2D uC0;
uniform sampler2D uC1;
uniform vec4 uAt;        // the board's picture on the canvas: its corner, its size, 1 / its size
uniform vec4 uTail;      // the end of the line being drawn, still following the finger (canvas px)
uniform vec4 uTailC;     // its color and radius (0: no line is being drawn)
void inked(vec2 px, out vec4 a, out vec4 b) {
  vec2 u = (px - uAt.xy) * uAt.w;
  a = vec4(0.);
  b = vec4(0.);
  if (u.x > 0. && u.y > 0. && u.x < 1. && u.y < 1.) {
    a = texture(uC0, u);
    b = texture(uC1, u);
    // (no board on the wall right now: no tube round it either, down to its thinnest edge)
    if (b.a > 0. && uFuse.y < 0.) a = vec4(0.);
  }
  if (uTailC.a > 0.) {
    vec2 pa = px - uTail.xy, ba = uTail.zw - uTail.xy;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0., 1.);
    float deep = (uTailC.a + .75 - length(pa - ba * h)) / 32.;
    if (deep > 0. && (deep > a.a || b.a > .5)) {
      a = vec4(uTailC.rgb, deep);
      b = vec4(1., 1., uTailC.a / 32., 0.);
    }
  }
}
`;

export const GLOW_F = `${HEAD}
in vec2 uv;
out vec4 o;
uniform vec2 uRes;
${BURN}${INKED}
void main() {
  vec2 px = uv * uRes;
  vec4 sum = vec4(0.);
  for (int i = 0; i < 4; i++) {
    vec4 a, b;
    inked(px + vec2(float(i & 1), float(i >> 1)) * 2. - 1., a, b);
    if (a.a <= 0.) continue;
    vec4 e = burning(a, b);
    float r = max(b.z * 32., .5);
    float v = clamp((a.a * 32. - .75) / r, 0., 1.);
    float on = clamp(a.a * 32. - .25, 0., 1.);
    // (a wide tube gives more light than a thin one, but not in step with its width)
    sum += vec4(e.rgb * e.w * (.5 + .8 * v) * on * 1.9 / sqrt(max(r, 1.)), on);
  }
  o = sum * .25;
}`;

export const DOWN_F = `${HEAD}
in vec2 uv;
out vec4 o;
uniform sampler2D uT;
uniform vec2 uH;   // half a pixel of what is read
void main() {
  o = (texture(uT, uv) * 4. + texture(uT, uv - uH) + texture(uT, uv + uH) + texture(uT, uv + vec2(uH.x, -uH.y)) + texture(uT, uv + vec2(-uH.x, uH.y))) / 8.;
}`;

export const UP_F = `${HEAD}
in vec2 uv;
out vec4 o;
uniform sampler2D uT;   // the smaller one, already spread
uniform sampler2D uD;   // this size's own light
uniform vec2 uH;
uniform vec2 uMix;
void main() {
  vec4 s = texture(uT, uv + vec2(-uH.x * 2., 0.)) + texture(uT, uv + vec2(uH.x * 2., 0.)) + texture(uT, uv + vec2(0., uH.y * 2.)) + texture(uT, uv + vec2(0., -uH.y * 2.));
  s += (texture(uT, uv + vec2(-uH.x, uH.y)) + texture(uT, uv + uH) + texture(uT, uv + vec2(uH.x, -uH.y)) + texture(uT, uv - uH)) * 2.;
  o = texture(uD, uv) * uMix.x + s / 12. * uMix.y;
}`;

export const SHOW_F = `${HEAD}
in vec2 uv;
out vec4 o;
uniform vec2 uRes;
uniform float uPx;
uniform sampler2D uWall;
uniform sampler2D uNear;    // light close to the tubes
uniform sampler2D uFar;     // light spread over the wall; a: how much tube is around, for the shadow
uniform vec2 uFarPx;        // one pixel of that picture
uniform vec3 uRoom;         // the room's own light, from above
uniform vec3 uGel;          // the game's color high on the wall
uniform vec2 uAmount;       // how much light falls on the wall, how much haze hangs over everything
uniform float uOut;         // 1 to leave out the wall (a picture with nothing behind)
${BURN}${INKED}
float lum(vec3 c) { return dot(c, vec3(.3, .5, .2)); }
float hash(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
void main() {
  vec2 px = uv * uRes;
  vec4 w = texture(uWall, uv);
  vec2 n = w.rg * 2. - 1.;
  vec3 near = texture(uNear, uv).rgb;
  vec4 far = texture(uFar, uv);
  float l = lum(far.rgb);
  vec2 g = vec2(lum(texture(uFar, uv + vec2(uFarPx.x, 0.)).rgb) - lum(texture(uFar, uv - vec2(uFarPx.x, 0.)).rgb), lum(texture(uFar, uv + vec2(0., uFarPx.y)).rgb) - lum(texture(uFar, uv - vec2(0., uFarPx.y)).rgb));
  float steep = length(g);
  float side = dot(n, g / (steep + 1e-5)) * clamp(steep * 3. / (l + .03), 0., 1.);
  // the room: a dim light from above, the game's color at the top of the wall, darker toward the edges
  vec2 c = uv - vec2(.5, .42);
  float fall = exp(-dot(c * vec2(1.1, 1.35), c * vec2(1.1, 1.35)) * 1.6);
  vec3 room = uRoom * (.35 + .65 * fall) * (1. - n.y * 1.5) + uGel * exp(-pow(uv.y * 3.1, 2.) - pow((uv.x - .5) * 1.7, 2.)) * (1. - n.y * 1.2);
  float shadow = texture(uFar, uv - vec2(3., 6.) * uPx / uRes).a;
  vec3 lit = far.rgb * uAmount.x;
  vec3 wall = w.b * (room * (1. - .55 * clamp(shadow * 1.7, 0., 1.)) + lit * (1. + 1.9 * side));
  wall += lit * pow(max(side, 0.), 2.) * .5 * w.a;
  vec3 col = wall;
  vec4 a, b;
  inked(px, a, b);
  float on = clamp(a.a * 32. - .25, 0., 1.);
  if (on > 0.) {
    float r = max(b.z * 32., .5);
    float v = clamp((a.a * 32. - .75) / r, 0., 1.);
    vec4 e = burning(a, b);
    // cold, a tube is glass: a dark body, bright along its edges, a streak of the room's light on it
    vec4 ax, bx, ay, by;
    inked(px + vec2(1., 0.), ax, bx);
    inked(px + vec2(0., 1.), ay, by);
    vec2 inward = vec2(ax.a - a.a, ay.a - a.a) * 32.;
    inward /= max(length(inward), .35);
    float rho = 1. - v;
    vec3 tn = vec3(-inward * rho, sqrt(max(0., 1. - rho * rho)));
    float streak = pow(max(dot(tn, normalize(vec3(-.45, -.62, .64))), 0.), 26.);
    float rim = pow(1. - tn.z, 1.6);
    vec3 glass = wall * .55 + vec3(.05, .052, .075) * (.35 + 1.3 * rim) + vec3(.62, .66, .8) * streak * .42;
    glass += near * (.25 + .6 * rim);
    // burning: its own color at the edge, white in the middle
    float heat = e.w;
    vec3 body = e.rgb * (.75 + .9 * v);
    float core = smoothstep(.12, .85, v);
    vec3 fire = (body + mix(vec3(1.), e.rgb, .12) * core * core * 1.55) * heat;
    col = mix(col, glass * (1. - clamp(heat, 0., .85)) + fire, on);
  }
  col += near * uAmount.y;
  // to the screen: bright light saturates to white the way film does
  col = 1. - exp(-col * 1.55);
  col = mix(col * 12.92, 1.055 * pow(max(col, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, col));
  col += (hash(gl_FragCoord.xy) - .5) / 255. * 1.4;
  o = vec4(col, 1.);
}`;

export const SPARK_V = `${HEAD}
in vec4 aLine;   // where it is and where it was, canvas px
in vec4 aMore;   // radius, brightness
in vec4 aColor;
uniform vec2 uRes;
uniform float uFlip;
out vec2 p;
flat out vec4 line;
flat out vec4 color;
flat out float r;
void main() {
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.;
  vec2 d = aLine.zw - aLine.xy;
  float len = length(d);
  d = len > 1e-3 ? d / len : vec2(1, 0);
  p = mix(aLine.xy, aLine.zw, q.x * .5 + .5) + (d * q.x + vec2(-d.y, d.x) * q.y) * aMore.x * 2.5;
  line = aLine;
  r = aMore.x;
  color = vec4(aColor.rgb, aMore.y);
  vec2 s = p / uRes * 2. - 1.;
  gl_Position = vec4(s.x, s.y * uFlip, 0., 1.);
}`;

export const SPARK_F = `${HEAD}
in vec2 p;
flat in vec4 line;
flat in vec4 color;
flat in float r;
uniform float uGain;
out vec4 o;
void main() {
  vec2 pa = p - line.xy, ba = line.zw - line.xy;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0., 1.);
  float d = length(pa - ba * h) / r;
  o = vec4(mix(color.rgb, vec3(1.), exp(-d * d * 3.)) * exp(-d * d) * color.a * (1. - h * .85) * uGain, 0.);
}`;
