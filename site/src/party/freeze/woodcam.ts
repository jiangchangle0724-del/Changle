/**
 * 木头人蹦迪 · the camera's picture as the club (Dec 22). While the music plays, the room the camera
 * sees has its lights turned down and the club's turned on: beams through the haze, pools of colour and
 * a mirror ball's specks over whoever is really standing there, on the beat. When the music stops the
 * same picture becomes a carving, live: the room burnt into boards, and the people (where the outline
 * model finds them) standing out of it as painted wooden figures, from the same grain as the 3D club
 * (club/wood.ts). Whoever moves comes out of the wood again, in the middle of everyone else's statues.
 *
 * All of it on the graphics chip, no library. The lights are one pass. The wood is three: the picture
 * made small; its tones gathered into flat cuts with crisp edges, as a knife leaves them (a Kuwahara
 * filter); then light over them, the grain, and the edge of the change. The picture never leaves the phone.
 */
import { noiseData, WOOD_GLSL } from "./club/wood";

/** The club's lights over the camera's picture. */
export type Lights = {
  /** 0: the picture as the camera sees it; 1: the room dark and the club's lights on */
  show: number;
  /** beats since the music's first, and how hard the last one still shows (1 on it, 0 by the next) */
  beat: number;
  pulse: number;
  /** slow motion: cold light, and everything leaves a trail */
  cold: number;
  /** 0: the lamps are out (a fake stop) */
  power: number;
  /** how much the picture is lifted before they fall on it: a dim room more, a white one less, so that both look like the same club */
  gain: number;
};
export type WoodFrame = {
  lights: Lights;
  /** how far the wood has got, and the colour coming back: 0 none, 1 all of it */
  wood: number;
  thaw: number;
  /** how big people are in the picture (shoulders to hips, in its heights): the grain is cut to it */
  size: number;
  /** how far the picture has slid since the hold began (in its widths and heights): the grain stays on the room */
  slide: { x: number; y: number };
  /** while the phone is being set up, everyone it sees has a glowing edge: 0 to 1 */
  glow: number;
};
export type WoodCam = {
  readonly canvas: HTMLCanvasElement;
  /** the graphics chip took it back (another app needed it): there's nothing more to draw with */
  readonly lost: boolean;
  /** two numbers a point (0 to 255, `w` by `h` points, from the top left): is someone there; has whoever is there moved. null: nobody's outline */
  mask(data: Uint8Array | null, w: number, h: number): void;
  draw(picture: TexImageSource, w: number, h: number, f: WoodFrame): void;
  dispose(): void;
};

const VERT = `#version 300 es
in vec2 p;
out vec2 vUv;
void main() { vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

// (every texture is kept the right way up: v runs from the bottom, as the pictures are flipped on the way in)
const COPY = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uPic;
void main() {
  vec3 c = texture(uPic, vUv).rgb;
  o = vec4(c, dot(c, vec3(0.299, 0.587, 0.114)));
}`;

/** Slow motion: each frame over what is left of the last ones. */
const TRAIL = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uPic;
uniform sampler2D uLast;
uniform float uNew;
void main() { o = vec4(mix(texture(uLast, vUv).rgb, texture(uPic, vUv).rgb, uNew), 1.0); }`;

/**
 * The club's lights on what the camera sees. (It reads uAspect, uShow, uBeat, uPulse, uCold, uPower and uGain.)
 * Four lamps at the ceiling sweep on the bar and change colour every four beats; they light what they land on, so
 * a white shirt goes pink and a black one stays black.
 */
const CLUB = `
const vec3 GELS[4] = vec3[4](vec3(1.0, 0.09, 0.46), vec3(0.04, 0.55, 1.0), vec3(1.0, 0.42, 0.05), vec3(0.42, 0.12, 1.0));
float fzHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 fzClub(vec3 raw, vec2 uv) {
  if (uShow <= 0.0) return raw;
  vec3 c = min(pow(raw, vec3(2.2)) * uGain, vec3(1.3));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  vec2 p = vec2((uv.x - 0.5) * uAspect, uv.y - 0.5);
  float side0 = 0.5 * uAspect;
  int bar = int(mod(floor(uBeat / 4.0), 4.0));
  vec3 cold = vec3(0.06, 0.36, 1.0);
  vec3 pool = vec3(0.0);
  vec3 haze = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    float f = float(i);
    float side = mod(f, 2.0) * 2.0 - 1.0;
    vec3 gel = mix(GELS[(i + bar) % 4], cold, uCold * 0.86);
    float a = uBeat * 0.3927 * side + f * 1.9;
    vec2 from = vec2((f - 1.5) / 1.5 * side0 * 0.86, 0.60);
    vec2 to = vec2((f - 1.5) / 1.5 * side0 * 0.42 + sin(a) * side0 * 0.62, -0.10 + 0.20 * cos(a * 0.5 + f));
    // two lamps on one beat, the other two on the next
    float on = mix(0.62, 1.28, step(0.5, fract((floor(uBeat) + f) * 0.5)));
    vec2 d = p - to;
    pool += gel * on * exp(-dot(d, d) * 13.0);
    vec2 dir = to - from;
    float len = length(dir);
    dir /= len;
    vec2 v = p - from;
    float along = dot(v, dir);
    float across = abs(dot(v, vec2(-dir.y, dir.x)));
    float wide = 0.014 + max(along, 0.0) * 0.17;
    haze += gel * on * step(0.0, along) * smoothstep(wide, wide * 0.2, across) * exp(-along * 2.1);
  }
  // the mirror ball's specks, crossing the whole room in rows
  vec2 q = vec2(p.x / (0.45 + 0.55 * cos(p.y * 1.7)), p.y) * 8.5;
  float row = floor(q.y);
  q.x += uBeat * 0.30 + fzHash(vec2(row, 3.0)) * 5.0;
  vec2 cell = floor(q);
  float r = fzHash(cell);
  vec2 k = (fract(q) - 0.5 - (vec2(r, fzHash(cell + 9.0)) - 0.5) * 0.5) * vec2(1.0, 1.25);
  float speck = smoothstep(0.17, 0.06, length(k)) * smoothstep(0.42, 0.60, r);
  vec3 spark = mix(vec3(1.0, 0.92, 0.80), GELS[int(mod(cell.x + cell.y, 4.0))], 0.35);
  spark = mix(spark, cold, uCold * 0.7);
  float hit = 0.82 + 0.55 * uPulse;
  vec3 dark = c * vec3(0.050, 0.046, 0.110) + l * vec3(0.010, 0.005, 0.036);
  vec3 lit = dark + uPower * ((c * 0.92 + l * 0.10) * pool * 0.98 * hit + (c * 0.8 + 0.03) * spark * speck * 1.15 + haze * 0.15 * hit);
  lit *= 1.05 - 0.75 * dot(p, p);
  lit = clamp((lit * (2.51 * lit + 0.03)) / (lit * (2.43 * lit + 0.59) + 0.14), 0.0, 1.0);
  return mix(raw, pow(lit, vec3(1.0 / 2.2)), uShow);
}
`;

const DANCE = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uRaw;
uniform float uAspect;
uniform float uShow;
uniform float uBeat;
uniform float uPulse;
uniform float uCold;
uniform float uPower;
uniform float uGain;
uniform sampler2D uMask;
uniform float uHas;
uniform float uGlow;
uniform float uScan;
${CLUB}
void main() {
  vec3 c = fzClub(texture(uRaw, vUv).rgb, vUv);
  if (uGlow * uHas > 0.0) {
    // a bright line on the edge of each outline, and its light spilling out round it; a band runs down them, over and over
    float line = 1.0 - smoothstep(0.0, 0.34, abs(texture(uMask, vUv).r - 0.5));
    float spill = textureLod(uMask, vUv, 3.4).r * (1.0 - smoothstep(0.3, 0.6, texture(uMask, vUv).r));
    float band = exp(-pow((fract(1.0 - vUv.y - uScan) - 0.5) * 7.0, 2.0));
    c += vec3(0.30, 0.80, 1.0) * uGlow * uHas * (line * (0.55 + 0.75 * band) + spill * (0.22 + 0.4 * band));
  }
  o = vec4(c, 1.0);
}`;

/** Each point takes the calmest of eight slices around it: flat inside, sharp at the edges. */
const CUTS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uPic;
uniform vec2 uPx;
const int R = 5;
void main() {
  vec4 sum[8];
  vec2 stat[8];
  for (int k = 0; k < 8; k++) { sum[k] = vec4(0.0); stat[k] = vec2(0.0); }
  vec4 mid = texture(uPic, vUv);
  for (int y = -R; y <= R; y++) for (int x = -R; x <= R; x++) {
    float d2 = float(x * x + y * y);
    if (d2 > float(R * R) + 0.5) continue;
    vec4 c = texture(uPic, vUv + vec2(x, y) * uPx);
    float w = exp(-d2 / float(R * R) * 1.6);
    if (x == 0 && y == 0) {
      for (int k = 0; k < 8; k++) { sum[k] += vec4(c.rgb, 1.0) * w; stat[k] += vec2(c.a, c.a * c.a) * w; }
      continue;
    }
    float a = atan(float(y), float(x)) * 1.2732395 + 8.0;
    int k = int(floor(a + 0.5)) % 8;
    sum[k] += vec4(c.rgb, 1.0) * w;
    stat[k] += vec2(c.a, c.a * c.a) * w;
  }
  vec4 all = vec4(0.0);
  for (int k = 0; k < 8; k++) {
    float n = max(sum[k].a, 1e-4);
    float m = stat[k].x / n;
    float v = max(0.0, stat[k].y / n - m * m);
    float w = 1.0 / (1e-5 + pow(v * 900.0 + 0.02, 3.0));
    all += vec4(sum[k].rgb / n, 1.0) * w;
  }
  vec3 c = all.rgb / all.a;
  o = vec4(c, dot(c, vec3(0.299, 0.587, 0.114)));
}`;

const CARVE = `#version 300 es
precision highp float;
#define texture2D texture
in vec2 vUv;
out vec4 o;
uniform sampler2D uRaw;
uniform sampler2D uPic;
uniform sampler2D uCuts;
uniform sampler2D uMask;
uniform vec2 uPx;
uniform float uAspect;
uniform float uFrom;
uniform float uBack;
uniform float uHas;
uniform float uSize;
uniform vec2 uSlide;
uniform float uShow;
uniform float uGain;
${WOOD_GLSL}
${CLUB}
// a board's grain, as the club's (club/wood.ts), with the fibres wide enough to see in a picture.
// p: across and up; rings and fibres: how strong. x: how dark, y: the relief
vec2 grain(vec2 p, float s, float rings, float fibres) {
  float slow = texture(uNoise, vec2(p.x * 0.23 + s * 3.7, p.y * 0.21 + s * 1.3)).r - 0.5;
  vec2 c = vec2(0.16 * sin(s * 40.0), -0.62 + 0.12 * cos(s * 23.0));
  float r = length(vec2(p.x + 0.05 * p.y, 0.18 + 0.34 * p.y) - c) * 7.6 + slow * 2.3;
  float ring = fract(r);
  float late = 0.16 * smoothstep(0.1, 0.8, ring) * (1.0 - smoothstep(0.93, 1.0, ring)) + 0.84 * smoothstep(0.66, 0.90, ring) * (1.0 - smoothstep(0.91, 1.0, ring));
  float fibre = texture(uNoise, vec2(p.x * 0.55 + s, p.y * 0.10 + s * 2.0)).g;
  float dark = late * 0.86 * rings + (0.55 - fibre) * 1.05 * fibres + slow * 0.22;
  return vec2(clamp(dark, 0.0, 1.0), -late * 0.16 * rings + fibre * 0.8 * fibres);
}
float hash1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float maskAt(vec2 uv, float lod) { return textureLod(uMask, uv, lod).r * uHas; }
float baseAt(vec2 uv) {
  vec2 k = uPx * 22.0;
  return (textureLod(uPic, uv, 5.0).a * 2.0 + textureLod(uPic, uv + vec2(k.x, 0.0), 5.0).a + textureLod(uPic, uv - vec2(k.x, 0.0), 5.0).a + textureLod(uPic, uv + vec2(0.0, k.y), 5.0).a + textureLod(uPic, uv - vec2(0.0, k.y), 5.0).a) / 6.0;
}
void main() {
  vec3 raw = texture(uRaw, vUv).rgb;
  // where the change has got to
  vec2 q = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.42);
  float n0 = texture(uNoise, vUv * vec2(uAspect, 1.0) * 0.9).r - 0.5;
  float d = length(q) + n0 * 0.16;
  float on = 1.0 - smoothstep(uFrom - 0.05, uFrom, d);
  on *= smoothstep(uBack - 0.05, uBack, d);
  float ea = (uFrom - d) * 46.0;
  float eb = (uBack - d) * 46.0;
  float ember = exp(-ea * ea) + 0.24 * exp(-max(ea, 0.0) * 0.42) * step(0.0, ea) + exp(-eb * eb);
  ember *= step(uFrom, 1.3) + step(0.001, uBack);

  // everyone's outline; whoever has moved is out of the wood
  float body = smoothstep(0.24, 0.56, maskAt(vUv, 0.0));
  float loose = smoothstep(0.2, 0.8, texture(uMask, vUv).g * uHas);
  float free = body * loose;
  on *= 1.0 - free;
  // (the wood burns away from them: a glowing seam where it stops, and round them)
  ember += smoothstep(0.02, 0.5, free * (1.0 - loose) * 2.4) + 0.75 * smoothstep(0.1, 0.9, 4.0 * body * (1.0 - body)) * loose;
  // (the grain stays on the room when the phone in the hand slides over it)
  vec2 at = vec2(vUv.x - uSlide.x, vUv.y + uSlide.y);

  // the picture's own tones, evened out a little, as the depth of the cut
  vec4 cut = texture(uCuts, vUv);
  float base = baseAt(vUv);
  float all = max(0.10, textureLod(uPic, vec2(0.5), 9.0).a);
  float fine = dot(raw, vec3(0.299, 0.587, 0.114)) - texture(uPic, vUv).a;
  float seen = clamp(cut.a * mix(1.0, 0.47 / all, 0.75), 0.0, 1.0);
  float even = clamp(0.5 + (cut.a - base) * 1.5, 0.0, 1.0);
  vec2 e = uPx * 1.2;
  float l = texture(uCuts, vUv - vec2(e.x, 0.0)).a;
  float r = texture(uCuts, vUv + vec2(e.x, 0.0)).a;
  float b = texture(uCuts, vUv - vec2(0.0, e.y)).a;
  float t = texture(uCuts, vUv + vec2(0.0, e.y)).a;
  vec2 slope = vec2(r - l, t - b) / max(0.35, all * 2.0);
  // the outline swells like something turned and sanded
  vec2 me = uPx * 7.0;
  vec2 swell = vec2(maskAt(vUv + vec2(me.x, 0.0), 2.0) - maskAt(vUv - vec2(me.x, 0.0), 2.0), maskAt(vUv + vec2(0.0, me.y), 2.0) - maskAt(vUv - vec2(0.0, me.y), 2.0));
  float line = smoothstep(0.10, 0.42, length(slope));

  // the room: boards, side by side
  float bw = 0.118;
  float bx = at.x * uAspect / bw;
  float bi = floor(bx);
  float bs = hash1(bi + 3.0);
  vec2 g0 = grain(vec2((fract(bx) - 0.5) * 0.7, at.y * 2.2 + bs * 7.0), bs, 0.62, 0.62);
  float gap = smoothstep(0.462, 0.492, abs(fract(bx) - 0.5));
  vec3 room = fzWoodColor(g0.x * 0.8 + 0.14, bs) * (0.72 + 0.32 * bs);
  // them: paler, the grain finer, cut to their size
  vec2 k = vec2((at.x - 0.5) * uAspect, at.y - 0.45) / uSize;
  vec2 g1 = grain(k * vec2(1.05, 0.55), 0.37, 0.85, 1.35);
  vec3 them = fzWoodColor(g1.x * 0.95, 0.37) * 1.28;

  vec3 paint = pow(max(cut.rgb, 0.004), vec3(2.2));
  float pl = max(dot(paint, vec3(0.2126, 0.7152, 0.0722)), 0.012);
  vec3 tint = clamp(paint / pl, 0.0, 3.0);
  room *= mix(vec3(1.0), tint, 0.12);
  them *= mix(vec3(1.0), tint, 0.62);

  vec3 lamp = normalize(vec3(-0.5, 0.62, 0.62));
  vec3 nr = normalize(vec3(-slope * 2.4 - vec2(dFdx(g0.y), dFdy(g0.y)) * 0.6, 1.0));
  vec3 nt = normalize(vec3(-slope * 1.9 - swell * 1.7 - vec2(dFdx(g1.y), dFdy(g1.y)) * 0.8, 1.0));
  float dr = pow(dot(nr, lamp) * 0.5 + 0.5, 2.0) / 0.656;
  float dt = pow(dot(nt, lamp) * 0.5 + 0.5, 2.2) / 0.629;
  float shine = pow(max(dot(nt, normalize(lamp + vec3(0.0, 0.0, 1.0))), 0.0), 34.0);
  // their shadow on the boards behind
  float shade = smoothstep(0.15, 0.85, maskAt(vUv + vec2(-0.020 / uAspect, 0.018), 1.5));
  room *= (0.10 + 0.86 * pow(mix(seen, even, 0.5), 1.25)) * dr * mix(1.0, 0.22, gap) * (1.0 - 0.42 * line) * (1.0 - 0.55 * shade * (1.0 - body)) * 0.80;
  float deep = clamp(mix(seen, even, 0.32) + fine * 1.5, 0.0, 1.0);
  them *= (0.05 + 1.22 * pow(deep, 1.4)) * dt * (1.0 - 0.34 * line);
  them += vec3(1.0, 0.80, 0.55) * shine * (0.05 + 0.10 * deep);
  float rim = body * (1.0 - smoothstep(0.55, 0.95, maskAt(vUv, 1.0)));
  them *= 1.0 - 0.45 * rim;

  vec3 lit = mix(room, them, body);
  // a warm lamp over it all
  lit *= 1.62 * mix(vec3(1.0, 0.86, 0.66), vec3(1.1, 1.0, 0.84), exp(-dot(q, q) * 2.2)) * (1.12 - 0.75 * dot(q, q));
  // (a film's curve: deep shadows, soft lights)
  lit = clamp((lit * (2.51 * lit + 0.03)) / (lit * (2.43 * lit + 0.59) + 0.14), 0.0, 1.0);
  vec3 wood = pow(max(lit, 0.0), vec3(1.0 / 2.2));
  // (whoever has moved stands there in plain daylight, however dim the room)
  vec3 day = pow(min(pow(raw, vec3(2.2)) * max(uGain, 1.0), vec3(1.0)), vec3(1.0 / 2.2));
  vec3 c = mix(mix(fzClub(raw, vUv), day, free), wood, on);
  c = mix(c, vec3(1.0, 0.50, 0.12), clamp(ember, 0.0, 1.0) * 0.9);
  c += vec3(0.5, 0.3, 0.1) * pow(clamp(ember, 0.0, 1.0), 6.0);
  o = vec4(c, 1.0);
}`;

/** Null where the graphics can't do it: the picture stays as it is. */
export function makeWoodCam(): WoodCam | null {
  const canvas = document.createElement("canvas");
  // (kept: it's drawn once for every picture the camera gives, not for every one the screen shows, and Safari's engine showed black in between)
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: true });
  if (!gl) return null;
  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
    return s;
  };
  const program = (frag: string) => {
    const p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, frag));
    gl.bindAttribLocation(p, 0, "p");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "program");
    const at = new Map<string, WebGLUniformLocation | null>();
    return { p, u: (name: string) => (at.has(name) ? at.get(name)! : (at.set(name, gl.getUniformLocation(p, name)), at.get(name)!)) };
  };
  let dance: ReturnType<typeof program>;
  let trail: ReturnType<typeof program>;
  let copy: ReturnType<typeof program>;
  let cuts: ReturnType<typeof program>;
  let carve: ReturnType<typeof program>;
  try {
    dance = program(DANCE);
    trail = program(TRAIL);
    copy = program(COPY);
    cuts = program(CUTS);
    carve = program(CARVE);
  } catch (e) {
    if (import.meta.env.DEV) console.error("woodcam", e);
    return null;
  }
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const texture = (min: number, wrap: number) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return t;
  };
  const pic = texture(gl.LINEAR, gl.CLAMP_TO_EDGE);
  const small = texture(gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
  const flat = texture(gl.LINEAR, gl.CLAMP_TO_EDGE);
  const outline = texture(gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, 1, 1, 0, gl.RG, gl.UNSIGNED_BYTE, new Uint8Array([0, 0]));
  gl.generateMipmap(gl.TEXTURE_2D);
  const noise = texture(gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseData(256));
  gl.generateMipmap(gl.TEXTURE_2D);
  const into = (t: WebGLTexture) => {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return f;
  };
  let sw = 0;
  let sh = 0;
  let toSmall: WebGLFramebuffer | null = null;
  let toFlat: WebGLFramebuffer | null = null;
  let has = false;
  const bind = (unit: number, t: WebGLTexture, u: WebGLUniformLocation | null) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform1i(u, unit);
  };
  const size = (w: number, h: number) => {
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    // the cuts are worked out small (a phone's picture has more in it than a knife would leave)
    const k = Math.min(1, 600 / Math.max(w, h));
    const nw = Math.max(8, Math.round(w * k));
    const nh = Math.max(8, Math.round(h * k));
    if (nw === sw && nh === sh) return;
    sw = nw;
    sh = nh;
    for (const t of [small, flat]) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, sw, sh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    toSmall ??= into(small);
    toFlat ??= into(flat);
  };
  const run = (target: WebGLFramebuffer | null, w: number, h: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, w, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // slow motion's trail: this frame over the last ones, in turn from one to the other
  let past: { t: WebGLTexture; f: WebGLFramebuffer }[] = [];
  let pw = 0;
  let ph = 0;
  let turn = 0;
  let trailing = false;
  const follow = (w: number, h: number): WebGLTexture => {
    if (!past.length) past = [0, 1].map(() => texture(gl.LINEAR, gl.CLAMP_TO_EDGE)).map((t) => ({ t, f: into(t) }));
    if (pw !== w || ph !== h) {
      pw = w;
      ph = h;
      trailing = false;
      for (const { t } of past) {
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      }
    }
    turn = 1 - turn;
    gl.useProgram(trail.p);
    bind(0, pic, trail.u("uPic"));
    bind(1, past[1 - turn].t, trail.u("uLast"));
    gl.uniform1f(trail.u("uNew"), trailing ? 0.2 : 1);
    run(past[turn].f, w, h);
    trailing = true;
    return past[turn].t;
  };
  const lamps = (p: ReturnType<typeof program>, l: Lights, aspect: number) => {
    gl.uniform1f(p.u("uAspect"), aspect);
    gl.uniform1f(p.u("uShow"), l.show);
    // (the sweep comes round again every 192 beats: a phone's shader loses its place in big numbers)
    gl.uniform1f(p.u("uBeat"), ((l.beat % 192) + 192) % 192);
    gl.uniform1f(p.u("uPulse"), l.pulse);
    gl.uniform1f(p.u("uCold"), l.cold);
    gl.uniform1f(p.u("uPower"), l.power);
    gl.uniform1f(p.u("uGain"), l.gain);
  };

  return {
    canvas,
    get lost() {
      return gl.isContextLost();
    },
    mask(data, w, h) {
      has = !!data;
      if (!data || gl.isContextLost()) return;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, outline);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, w, h, 0, gl.RG, gl.UNSIGNED_BYTE, data);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    draw(picture, w, h, f) {
      if (gl.isContextLost()) return;
      size(w, h);
      const aspect = w / h;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, pic);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      if (f.wood <= 0) {
        // only the lights
        const from = f.lights.cold > 0 ? follow(w, h) : ((trailing = false), pic);
        gl.useProgram(dance.p);
        bind(0, from, dance.u("uRaw"));
        bind(2, outline, dance.u("uMask"));
        gl.uniform1f(dance.u("uHas"), has ? 1 : 0);
        gl.uniform1f(dance.u("uGlow"), f.glow);
        gl.uniform1f(dance.u("uScan"), (performance.now() / 2600) % 1);
        lamps(dance, f.lights, aspect);
        run(null, w, h);
        return;
      }
      gl.useProgram(copy.p);
      bind(0, pic, copy.u("uPic"));
      run(toSmall, sw, sh);
      gl.bindTexture(gl.TEXTURE_2D, small);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.useProgram(cuts.p);
      bind(0, small, cuts.u("uPic"));
      gl.uniform2f(cuts.u("uPx"), 1 / sw, 1 / sh);
      run(toFlat, sw, sh);
      gl.useProgram(carve.p);
      bind(0, small, carve.u("uPic"));
      bind(1, flat, carve.u("uCuts"));
      bind(2, outline, carve.u("uMask"));
      bind(3, noise, carve.u("uNoise"));
      bind(4, pic, carve.u("uRaw"));
      gl.uniform2f(carve.u("uPx"), 1 / sw, 1 / sh);
      lamps(carve, f.lights, aspect);
      const far = Math.hypot(aspect / 2, 0.6) + 0.12;
      gl.uniform1f(carve.u("uFrom"), f.wood >= 1 ? 9 : f.wood * far);
      gl.uniform1f(carve.u("uBack"), f.thaw * far - (f.thaw ? 0 : 1));
      gl.uniform1f(carve.u("uHas"), has ? 1 : 0);
      gl.uniform1f(carve.u("uSize"), Math.max(0.07, Math.min(0.3, f.size)));
      gl.uniform2f(carve.u("uSlide"), f.slide.x, f.slide.y);
      run(null, w, h);
    },
    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
