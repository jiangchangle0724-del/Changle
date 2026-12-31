/**
 * 趁热打铁, the picture: a wet stone lane between two forges, at night, drawn with plain WebGL2 (no three.js: all of it is
 * 20 KB). `draw(view)` paints one frame of whatever the rules (sim.ts) say is true; it never changes the game.
 */
import { BEAST, CUT, FIRE as LYING, G, ICE, L, LANE, LOAD, METAL, STONE, W, type Bead, type Puck, type Table } from "./sim";
import type { Sparks } from "./sparks";

type V3 = number[];
/** Where the eye is, what it looks at, which way is up, how wide it sees; `yaw`: how far the backdrop is turned with it, `roll`: how far the head is tilted. */
export type Cam = { eye: V3; at: V3; up: V3; fov: number; yaw?: number; roll?: number };
export type View = "solo" | "duo" | "side";
/** Words cast in metal: `lines` in `font` (`%px "Strike Brush"`), in the middle at (x, y) and w wide (half the screen is 1), how long they have been there, how far they have faded. */
export type Word = {
  lines: string[];
  font: string;
  gap: number;
  x: number;
  y: number;
  w: number;
  age: number;
  fade: number;
  span?: number;
  side?: number;
  hold?: number;
  turn?: boolean;
};
export type Beast = { hurt: number; jaw: number; look: number; gone: number; rage: number };
/** Everything a frame is made of besides the table: see scene.ts, which decides it. */
export type Look = {
  g: Table;
  cam: Cam;
  view: View;
  time: number;
  dt: number;
  /** seconds since the table's last step */
  lag: number;
  /** what the network has put right, still sliding into place (net.ts) */
  err?: number[][];
  perr?: number[][];
  seat: number;
  me: number;
  sparks: Sparks;
  roar: number[];
  dim: number;
  muzzle: number[];
  /** how brightly a line shows where each spout points (0: not at all; only the ones played here have it) */
  guide: number[];
  lampFx: ArrayLike<number>;
  beast: Beast;
  flash: V3;
  lights: { x: number; z: number; r: number; c: V3 }[];
  words: Word[];
  cheer: number;
  wash: V3;
  hurt: number;
  tail: number;
  score: number[] | null;
  win: number;
  glow: number;
  /** the front row of people is not drawn: it would stand before the table */
  clear: boolean;
};
/**
 * What a bead carries for the eyes alone: `px`, `pz` where it was last drawn on the lane; `sx`, `sy`, `sz` where it is drawn
 * while it lies in a fire or waits in a row; `was`, `wm` where that was, and whose; `go` how far it has come from the fire
 * (`fx`, `fy`, `fz`) to its row, 0 to 1; `hue` whose colour it has, 0 gold to 1 jade: in a fire it takes on that fire's.
 */
type Seen = Bead & {
  px?: number;
  pz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
  was?: number;
  wm?: number;
  go?: number;
  fx?: number;
  fy?: number;
  fz?: number;
  hue?: number;
};

/** How deep the fire's trough is, the rail's width and height, half the size of the maps the lane keeps of itself. */
const TROUGH = 1.7;
const RAIL = 0.62;
const HIGH = 0.46;
const MAP = [6.4, 12.4];
const VERT = `layout(location=0) in vec2 q; out vec2 uv; void main(){ uv=q*.5+.5; gl_Position=vec4(q,0.,1.); }`;

// ---------- shared by every shader: the colours of hot metal, and the night around the table
const COMMON = `
const vec2 MAP=vec2(${MAP[0].toFixed(3)},${MAP[1].toFixed(3)});
uniform vec3 uFlash; uniform float uTime,uDim;
vec2 lane(vec2 p){ return p/MAP*.5+.5; }
float lum(vec3 c){ return dot(c,vec3(.3,.55,.15)); }
// t: 0 cold, 1 white-hot. s: 0 iron (gold), 1 copper (blue-green)
vec3 ember(float t,float s){
  t=max(t,0.);
  vec3 deep=mix(vec3(.95,.085,.012),vec3(.0,.20,.34),s), mid=mix(vec3(1.,.36,.045),vec3(.0,.80,.66),s), top=mix(vec3(1.,.80,.46),vec3(.60,1.,.92),s);
  return deep*smoothstep(.02,.4,t)*.75+mid*pow(t,2.3)*2.2+top*pow(max(t-.32,0.)/.68,2.6)*7.;
}
uniform vec2 uRoar;
vec3 forges(vec3 r){ float low=exp(-abs(r.y-.18)*3.2); return vec3(1.,.36,.07)*pow(max(r.z,0.),7.)*low*2.1*uRoar.x+vec3(.04,.62,.60)*pow(max(-r.z,0.),7.)*low*2.1*uRoar.y; }
vec3 night(vec3 d){
  float y=d.y;
  vec3 c=mix(vec3(.0095,.0105,.031),vec3(.0045,.0055,.021),smoothstep(0.,.6,y));
  c+=vec3(.30,.085,.028)*exp(-max(y,0.)*15.)*.05; c*=uDim;
  return c+uFlash*.045*exp(-abs(y-.06)*4.5);
}`;
const NOISE = `uniform sampler2D uNoise; float fbm(vec2 p){ return texture(uNoise,p).r*.55+texture(uNoise,p*2.03+.31).g*.28+texture(uNoise,p*4.1+.77).b*.17; }`;

// ---------- small maths, column-major
type M4 = Float32Array;
const mul = (a: M4, b: M4): M4 => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
};
const persp = (fov: number, asp: number, n: number, f: number): M4 => {
  const t = 1 / Math.tan(fov / 2);
  return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]);
};
const norm = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return v.map((x) => x / l);
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const look = (eye: V3, at: V3, up: V3): M4 => {
  const z = norm([eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]]);
  const x = norm(cross(up, z));
  const y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
};
const place = (x: number, y: number, z: number, a = 0, s = 1): M4 => {
  const c = Math.cos(a) * s;
  const q = Math.sin(a) * s;
  return new Float32Array([c, 0, q, 0, 0, s, 0, 0, -q, 0, c, 0, x, y, z, 1]);
};
const MIRROR = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
/**
 * The projection for the table seen in its own stone: its near plane lies in the stone, so that nothing from under it is
 * drawn (Lengyel's oblique near plane). A shader that threw those points away instead kept the phone from leaving out what is
 * hidden, in the picture itself too.
 */
function above(proj: M4, view: M4): M4 {
  const o = proj.slice() as M4;
  // the plane y = 0, seen from below, in the eye's own frame
  const n = [-view[4], -view[5], -view[6]];
  const c = [...n, -(n[0] * view[12] + n[1] * view[13] + n[2] * view[14])];
  const q = [(Math.sign(c[0]) + o[8]) / o[0], (Math.sign(c[1]) + o[9]) / o[5], -1, (1 + o[10]) / o[14]];
  const k = 2 / (c[0] * q[0] + c[1] * q[1] + c[2] * q[2] + c[3] * q[3]);
  o[2] = c[0] * k;
  o[6] = c[1] * k;
  o[10] = c[2] * k + 1;
  o[14] = c[3] * k;
  return o;
}
/**
 * Where a spout stands and which way it points: its mouth is at +z in its own frame, and its beads go exactly there (sim.ts,
 * `shoot`: sideways by the sine of the aim, down the lane by its cosine). Gold's once leant the other way, mirrored, and
 * went out like that (Steve, 2026-12-31): tests/strike.test.ts holds the two together now.
 */
export function spout(s: { s: number; x: number; aim: number; kick: number }, k: number): M4 {
  const back = s.kick * 0.16 * k;
  const big = 0.35 + 0.65 * k;
  const way = s.s ? 1 : -1;
  return place(s.x - Math.sin(s.aim) * back, 0.46 * (0.5 + 0.5 * big), -way * (L + 0.75 + Math.cos(s.aim) * back), s.s ? -s.aim : Math.PI + s.aim, big);
}
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Where to stand so that the whole lane fits between the margins, whatever the shape of the screen. */
/**
 * `room`: how much of the width the table takes from the side (a big screen has names beside it). `roof`: how much of the
 * height is the page's own bar (0 to 1): two people on one phone each need the whole of their fire, the far one too.
 */
export function fit(asp: number, kind: View, room = 0.95, roof = 0): Cam {
  if (kind === "side") {
    // from the side, for a big screen: neither fire is nearer
    const fov = (34 * Math.PI) / 180;
    const a = (52 * Math.PI) / 180;
    const P = persp(fov, asp, 0.5, 160);
    const pts: V3[] = [];
    for (const z of [-1, 1]) for (const x of [-1, 1]) pts.push([x * (W + RAIL), 0.5, z * (L - CUT)], [x * (G + RAIL), 0.5, z * (L + TROUGH + 0.7)]);
    let d = 26;
    let tx = 0;
    let eye: V3 = [0, 0, 0];
    for (let k = 0; k < 50; k++) {
      eye = [tx + Math.cos(a) * d, Math.sin(a) * d, 0];
      const V = mul(P, look(eye, [tx, 0, 0], [0, 1, 0]));
      let x1 = 0;
      let y0 = 9;
      let y1 = -9;
      for (const p of pts) {
        const w = V[3] * p[0] + V[7] * p[1] + V[11] * p[2] + V[15];
        const x = (V[0] * p[0] + V[4] * p[1] + V[8] * p[2] + V[12]) / w;
        const y = (V[1] * p[0] + V[5] * p[1] + V[9] * p[2] + V[13]) / w;
        x1 = Math.max(x1, Math.abs(x));
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      d *= mix(1, Math.max(x1 / room, (y1 - y0) / 1.42), 0.5);
      tx += ((y1 + y0) / 2 + 0.2) * -d * Math.tan(fov / 2) * 0.5;
    }
    return { eye, at: [tx, 0, 0], up: [0, 1, 0], fov, yaw: -Math.PI / 2 };
  }
  const duo = kind === "duo";
  const wide = Math.min(1, Math.max(0, (asp - 0.5) / 1.1));
  const pitch = duo ? 89.9 : mix(47, 35, wide);
  const fov = ((duo ? 36 : mix(50, 40, wide)) * Math.PI) / 180;
  const box = duo ? [-0.975, 0.975, -0.965, Math.min(0.955, 0.985 - 2 * roof)] : [-0.97, 0.97, mix(-0.87, -0.93, wide), mix(0.6, 0.6, wide)];
  const up = duo ? [0, 0, -1] : [0, 1, 0];
  const a = (pitch * Math.PI) / 180;
  const pts: V3[] = [];
  for (const s of [-1, 1])
    pts.push(
      [s * (W + RAIL), 0.4, L - CUT],
      [s * (W + RAIL), 0.4, CUT - L],
      [s * (G + RAIL), 0.4, L + TROUGH + 0.9],
      [s * (G + RAIL), duo ? 0.4 : 1, -L - TROUGH - (duo ? 0.9 : 0.6)],
    );
  let d = 30;
  let tz = 0;
  const P = persp(fov, asp, 0.5, 160);
  let eye: V3 = [0, 0, 0];
  for (let k = 0; k < 40; k++) {
    eye = [0, Math.sin(a) * d, tz + Math.cos(a) * d];
    const V = mul(P, look(eye, [0, 0, tz], up));
    let x1 = 0;
    let y0 = 9;
    let y1 = -9;
    for (const p of pts) {
      const w = V[3] * p[0] + V[7] * p[1] + V[11] * p[2] + V[15];
      const x = (V[0] * p[0] + V[4] * p[1] + V[8] * p[2] + V[12]) / w;
      const y = (V[1] * p[0] + V[5] * p[1] + V[9] * p[2] + V[13]) / w;
      x1 = Math.max(x1, Math.abs(x));
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    const s = Math.max(x1 / box[1], (y1 - y0) / (box[3] - box[2]));
    d *= mix(1, s, 0.6);
    tz += ((((box[3] + box[2]) / 2 - (y1 + y0) / 2) * -0.35 * d * Math.tan(fov / 2) * -1) / Math.max(0.35, Math.sin(a))) * 0.9;
  }
  return { eye, at: [0, 0, tz], up, fov };
}
/** The same table from the other end. */
export const turned = (cam: Cam): Cam => ({
  ...cam,
  eye: [-cam.eye[0], cam.eye[1], -cam.eye[2]],
  at: [-cam.at[0], cam.at[1], -cam.at[2]],
  up: [-cam.up[0], cam.up[1], -cam.up[2]],
  yaw: (cam.yaw || 0) + Math.PI,
});
/** Where a point in the air is on the screen (-1..1 each way). */
export function shown(cam: Cam, asp: number, x: number, y: number, z: number): [number, number] {
  const V = mul(persp(cam.fov, asp, 0.5, 160), look(cam.eye, cam.at, cam.up));
  const w = V[3] * x + V[7] * y + V[11] * z + V[15];
  return [(V[0] * x + V[4] * y + V[8] * z + V[12]) / w, (V[1] * x + V[5] * y + V[9] * z + V[13]) / w];
}
/** The point of the lane under a point of the screen (x, y in -1..1). */
export function pick(cam: Cam, asp: number, x: number, y: number): [number, number] {
  const z = norm([cam.eye[0] - cam.at[0], cam.eye[1] - cam.at[1], cam.eye[2] - cam.at[2]]);
  const r = norm(cross(cam.up, z));
  const u = cross(z, r);
  const t = Math.tan(cam.fov / 2);
  const d = [0, 1, 2].map((i) => r[i] * x * t * asp + u[i] * y * t - z[i]);
  const k = d[1] < -1e-3 ? -cam.eye[1] / d[1] : 200;
  return [cam.eye[0] + d[0] * k, cam.eye[2] + d[2] * k];
}

export type Stage = NonNullable<ReturnType<typeof stage>>;
/** The painter for this canvas, or null: the phone can't (no WebGL2, or none that can hold light brighter than white). `test`: the picture can be read back. */
export function stage(canvas: HTMLCanvasElement, { test = false } = {}) {
  const ctx = canvas.getContext("webgl2", {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    powerPreference: "high-performance",
    preserveDrawingBuffer: test,
  });
  if (!ctx || !(ctx.getExtension("EXT_color_buffer_float") || ctx.getExtension("EXT_color_buffer_half_float"))) return null;
  const gl: WebGL2RenderingContext = ctx;

  gl.depthFunc(gl.LEQUAL); // (the sky lies as far away as anything can)

  // ---------- shaders, buffers, targets
  const HEAD = "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n";
  type Uniforms = Record<string, { at: WebGLUniformLocation | null; type: number }>;
  type Program = { p: WebGLProgram; u: Uniforms };
  type Value = number | ArrayLike<number> | WebGLTexture;
  type Values = Record<string, Value>;
  function make(vs: string, fs: string): Program {
    const p = gl.createProgram();
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as [number, string][]) {
      const s = gl.createShader(type)!;
      const full = HEAD + src;
      gl.shaderSource(s, full);
      gl.compileShader(s);
      // (a lost picture compiles nothing, and says so later: only a real fault is one)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`strike: ${gl.getShaderInfoLog(s)}`);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`strike: ${gl.getProgramInfoLog(p)}`);
    const u: Uniforms = {};
    const n = (gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number | null) ?? 0;
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(p, i)!;
      u[a.name.replace("[0]", "")] = { at: gl.getUniformLocation(p, a.name), type: a.type };
    }
    return { p, u };
  }
  let shared: Values = {};
  function use(q: Program, own?: Values) {
    gl.useProgram(q.p);
    let unit = 0;
    for (const k in q.u) {
      const { at, type } = q.u[k];
      const v = own && k in own ? own[k] : shared[k];
      if (v === undefined) continue;
      if (type === gl.FLOAT) gl.uniform1f(at, v as number);
      else if (type === gl.FLOAT_VEC2) gl.uniform2fv(at, v as number[]);
      else if (type === gl.FLOAT_VEC3) gl.uniform3fv(at, v as number[]);
      else if (type === gl.FLOAT_VEC4) gl.uniform4fv(at, v as number[]);
      else if (type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(at, false, v as M4);
      else if (type === gl.SAMPLER_2D) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, v as WebGLTexture);
        gl.uniform1i(at, unit++);
      }
    }
  }
  /** Made once (`data`), or one for each thing drawn and written anew every frame (`max` of them at most). */
  type Part = { data: number[]; sizes: number[] } | { max: number; sizes: number[] };
  type Live = { buf: WebGLBuffer; data: Float32Array; stride: number; n: number; max: number };
  type Shape = { vao: WebGLVertexArrayObject; count: number; index: boolean; live: Live | null };
  const width = (p: Part) => p.sizes.reduce((a, b) => a + b, 0);
  function shape(parts: Part[], index?: number[]): Shape {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    let at = 0;
    let live: Live | null = null;
    for (const p of parts) {
      const buf = gl.createBuffer();
      const stride = width(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      if ("max" in p) {
        gl.bufferData(gl.ARRAY_BUFFER, p.max * stride * 4, gl.DYNAMIC_DRAW);
        live = { buf, data: new Float32Array(p.max * stride), stride, n: 0, max: p.max };
      } else gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(p.data), gl.STATIC_DRAW);
      let off = 0;
      for (const s of p.sizes) {
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, s, gl.FLOAT, false, stride * 4, off);
        if ("max" in p) gl.vertexAttribDivisor(at, 1);
        off += s * 4;
        at++;
      }
    }
    let count = "data" in parts[0] ? parts[0].data.length / width(parts[0]) : 0;
    if (index) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
      count = index.length;
    }
    gl.bindVertexArray(null);
    return { vao, count, index: !!index, live };
  }
  const put = (s: Shape, ...v: number[]) => {
    const l = s.live!;
    if (l.n >= l.max) return;
    l.data.set(v, l.n++ * l.stride);
  };
  const send = (s: Shape) => {
    const l = s.live!;
    gl.bindBuffer(gl.ARRAY_BUFFER, l.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, l.data, 0, l.n * l.stride);
  };
  function paint(s: Shape) {
    gl.bindVertexArray(s.vao);
    const n = s.live ? s.live.n : 1;
    if (!n) return;
    if (s.index) gl.drawElementsInstanced(gl.TRIANGLES, s.count, gl.UNSIGNED_SHORT, 0, n);
    else gl.drawArraysInstanced(gl.TRIANGLES, 0, s.count, n);
  }
  /** `slim`: three colours brighter than white in the room of four ordinary ones, where the phone can paint on that */
  type Cloth = { hdr?: boolean; slim?: boolean; mips?: boolean; wrap?: number; tall?: boolean; data?: Uint8Array | HTMLCanvasElement | null };
  let thin3 = !!ctx.getExtension("EXT_color_buffer_float");
  function texture(w: number, h: number, { hdr = true, slim = false, mips = false, wrap = gl.CLAMP_TO_EDGE, tall = false, data = null }: Cloth = {}) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (data && !(data instanceof Uint8Array)) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, data);
    else if (slim && thin3) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R11F_G11F_B10F, w, h, 0, gl.RGB, gl.UNSIGNED_INT_10F_11F_11F_REV, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, hdr ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, data);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, tall ? gl.CLAMP_TO_EDGE : wrap);
    return t;
  }
  type Target = { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number; rb: WebGLRenderbuffer | null };
  function target(w: number, h: number, { depth = false, ...o }: Cloth & { depth?: boolean } = {}): Target {
    w = Math.max(2, Math.round(w));
    h = Math.max(2, Math.round(h));
    const tex = texture(w, h, o);
    const fb = gl.createFramebuffer();
    let rb: WebGLRenderbuffer | null = null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (depth) {
      rb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, w, h, rb };
  }
  const drop = (t: Target) => {
    gl.deleteTexture(t.tex);
    gl.deleteFramebuffer(t.fb);
    if (t.rb) gl.deleteRenderbuffer(t.rb);
  };
  /** The same size with several samples a point, for smooth edges (null: this phone has none that hold this much light). */
  type Smooth = { fb: WebGLFramebuffer; w: number; h: number; color: WebGLRenderbuffer; rb: WebGLRenderbuffer };
  if (thin3) {
    const t = target(4, 4, { slim: true });
    thin3 = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    drop(t);
  }
  const COLOUR = () => (thin3 ? gl.R11F_G11F_B10F : gl.RGBA16F);
  let samples = (() => {
    const all = gl.getInternalformatParameter(gl.RENDERBUFFER, COLOUR(), gl.SAMPLES) as Int32Array | null;
    return Math.min(4, Math.max(0, ...(all ?? [])));
  })();
  function smoothed(w: number, h: number): Smooth | null {
    if (samples < 2) return null;
    const fb = gl.createFramebuffer();
    const color = gl.createRenderbuffer();
    const rb = gl.createRenderbuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.bindRenderbuffer(gl.RENDERBUFFER, color);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, COLOUR(), w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    const made = { fb, w, h, color, rb };
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) return made;
    dropSmooth(made);
    return null;
  }
  const dropSmooth = (t: Smooth) => {
    gl.deleteFramebuffer(t.fb);
    gl.deleteRenderbuffer(t.color);
    gl.deleteRenderbuffer(t.rb);
  };
  const into = (t: { fb: WebGLFramebuffer; w: number; h: number } | null, wipe = false) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null);
    gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height);
    if (wipe) {
      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    }
  };
  const blend = (how?: "max" | "add" | "over") => {
    if (!how) {
      gl.disable(gl.BLEND);
      return;
    }
    gl.enable(gl.BLEND);
    gl.blendEquation(how === "max" ? gl.MAX : gl.FUNC_ADD);
    if (how === "over") gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
    else gl.blendFunc(gl.ONE, gl.ONE);
  };
  const depth = (test: boolean, write: boolean) => {
    if (test) gl.enable(gl.DEPTH_TEST);
    else gl.disable(gl.DEPTH_TEST);
    gl.depthMask(write);
  };

  // ---------- pictures made once: noise, brushwork, the fret on the rails, the people and the roofs
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const noise = (() => {
    const n = 256;
    const d = new Uint8Array(n * n * 4);
    for (let c = 0; c < 4; c++) {
      const f = new Float32Array(n * n);
      let amp = 1;
      let sum = 0;
      for (let cells = 8; cells <= 64; cells *= 2) {
        const g = Array.from({ length: cells * cells }, rnd);
        const st = n / cells;
        for (let y = 0; y < n; y++)
          for (let x = 0; x < n; x++) {
            const fx = x / st;
            const fy = y / st;
            const i = fx | 0;
            const j = fy | 0;
            let u = fx - i;
            let v = fy - j;
            u = u * u * (3 - 2 * u);
            v = v * v * (3 - 2 * v);
            const a = g[j * cells + i];
            const b = g[j * cells + ((i + 1) % cells)];
            const k = g[((j + 1) % cells) * cells + i];
            const m = g[((j + 1) % cells) * cells + ((i + 1) % cells)];
            f[y * n + x] += amp * (a + (b - a) * u + (k - a) * v + (a - b - k + m) * u * v);
          }
        sum += amp;
        amp *= 0.5;
      }
      for (let i = 0; i < n * n; i++) d[i * 4 + c] = Math.min(255, Math.max(0, ((f[i] / sum - 0.5) * 1.7 + 0.5) * 255));
    }
    return texture(n, n, { hdr: false, mips: true, wrap: gl.REPEAT, data: d });
  })();
  type Brush2D = CanvasRenderingContext2D;
  function canvasTex(w: number, h: number, drawing: (x: Brush2D, w: number, h: number) => void, o?: Cloth) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    drawing(c.getContext("2d")!, w, h);
    return texture(w, h, { hdr: false, mips: true, data: c, ...o });
  }
  const fret = canvasTex(
    64,
    64,
    (x) => {
      x.fillStyle = "#000";
      x.fillRect(0, 0, 64, 64);
      x.strokeStyle = "#fff";
      x.lineWidth = 5;
      x.lineCap = "square";
      x.beginPath();
      for (const [i, [a, b]] of [
        [0, 58],
        [54, 58],
        [54, 8],
        [14, 8],
        [14, 42],
        [38, 42],
        [38, 24],
        [28, 24],
      ].entries())
        if (i) x.lineTo(a, b);
        else x.moveTo(a, b);
      x.stroke();
      x.beginPath();
      x.moveTo(54, 58);
      x.lineTo(64, 58);
      x.stroke();
    },
    { wrap: gl.REPEAT },
  );
  // what is cast into the top of each thing on the lane: heaven is round, earth is square; a millstone's furrows; the five elements in a ring; cracks in the ice
  const cast = (draw: (x: Brush2D) => void) =>
    canvasTex(256, 256, (x) => {
      x.fillStyle = "#000";
      x.fillRect(0, 0, 256, 256);
      x.translate(128, 128);
      x.lineWidth = 7;
      x.strokeStyle = "#555";
      draw(x);
    });
  const glyph = (x: Brush2D, ch: string, px: number, up = 8) => {
    x.fillStyle = "#fff";
    x.font = `${px}px "Strike Brush", serif`;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(ch, 0, up);
  };
  const hoop = (x: Brush2D, r: number) => {
    x.beginPath();
    x.arc(0, 0, r, 0, 7);
    x.stroke();
  };
  const ticks = (x: Brush2D, n: number, a: number, b: number) => {
    for (let i = 0; i < n; i++) {
      const q = (i / n) * Math.PI * 2;
      x.beginPath();
      x.moveTo(Math.cos(q) * a, Math.sin(q) * a);
      x.lineTo(Math.cos(q) * b, Math.sin(q) * b);
      x.stroke();
    }
  };
  const relief: Record<number, WebGLTexture> = {
    0: cast((x) => {
      hoop(x, 108);
      ticks(x, 24, 92, 101);
      glyph(x, "天", 158);
    }),
    1: cast((x) => {
      x.strokeRect(-104, -104, 208, 208);
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          x.beginPath();
          x.moveTo(a * 104, b * 60);
          x.lineTo(a * 60, b * 60);
          x.lineTo(a * 60, b * 104);
          x.stroke();
        }
      glyph(x, "地", 150);
    }),
  };
  relief[STONE] = cast((x) => {
    x.strokeStyle = "#888";
    x.lineWidth = 5;
    for (let k = 0; k < 8; k++) {
      x.save();
      x.rotate((k * Math.PI) / 4);
      for (let i = 0; i < 6; i++) {
        const y = 6 + i * 13;
        const a = Math.max(34, y * 1.02);
        const b = Math.sqrt(112 * 112 - y * y);
        x.beginPath();
        x.moveTo(a, y);
        x.lineTo(Math.min(b, a + 90), y);
        x.stroke();
      }
      x.restore();
    }
    x.lineWidth = 6;
    hoop(x, 116);
    hoop(x, 30);
  });
  relief[ICE] = cast((x) => {
    x.strokeStyle = "#999";
    x.lineWidth = 4;
    for (const l of [
      [-104, -40, -20, -10, 30, -104],
      [-20, -10, 10, 60, -40, 104],
      [10, 60, 104, 40],
      [30, -30, 104, -60],
    ]) {
      x.beginPath();
      for (let i = 0; i < l.length; i += 2) x.lineTo(l[i], l[i + 1]);
      x.stroke();
    }
    x.lineWidth = 6;
    x.strokeRect(-112, -112, 224, 224);
  });
  [..."金木水火土"].forEach((ch, i) => {
    relief[METAL + i] = cast((x) => {
      hoop(x, 110);
      ticks(x, 5, 88, 104);
      glyph(x, ch, 150);
    });
  });
  const home = canvasTex(128, 128, (x) => {
    x.fillStyle = "#000";
    x.fillRect(0, 0, 128, 128);
    x.translate(64, 64);
    x.strokeStyle = "#fff";
    x.lineWidth = 4;
    x.beginPath();
    x.arc(0, 0, 55, 0, 7);
    x.stroke();
    x.lineWidth = 2;
    x.beginPath();
    x.arc(0, 0, 46, 0, 7);
    x.stroke();
  });
  const mineMark = canvasTex(128, 128, (x) => {
    x.fillStyle = "#000";
    x.fillRect(0, 0, 128, 128);
    x.translate(64, 64);
    const q = x.createRadialGradient(0, 0, 10, 0, 0, 62);
    q.addColorStop(0, "#fff");
    q.addColorStop(1, "#000");
    x.fillStyle = q;
    x.fillRect(-64, -64, 128, 128);
  });
  // red: the shape, green: small lights
  const people = canvasTex(
    2048,
    256,
    (x, w, h) => {
      x.fillStyle = "#000";
      x.fillRect(0, 0, w, h);
      x.globalCompositeOperation = "lighter";
      for (let row = 0; row < 2; row++)
        for (let i = 0; i < 74; i++) {
          const cx = (i + rnd() * 0.7) * (w / 74);
          const top = h * (row ? 0.5 : 0.36) + rnd() * 38;
          const r = 11 + rnd() * 4;
          const red = `rgb(${row ? 255 : 150},0,0)`;
          x.fillStyle = red;
          x.beginPath();
          x.ellipse(cx, top, r * 0.86, r, 0, 0, 7);
          x.fill();
          x.beginPath();
          x.moveTo(cx - r * 2.4, h);
          x.quadraticCurveTo(cx - r * 2.3, top + r * 1.3, cx, top + r * 0.9);
          x.quadraticCurveTo(cx + r * 2.3, top + r * 1.3, cx + r * 2.4, h);
          x.fill();
          const what = rnd();
          if (what < 0.2) {
            x.beginPath();
            x.moveTo(cx - r * 2, top - r * 0.2);
            x.lineTo(cx, top - r * 1.7);
            x.lineTo(cx + r * 2, top - r * 0.2);
            x.fill();
          } else if (what < 0.42) {
            x.lineWidth = 7;
            x.strokeStyle = red;
            x.beginPath();
            x.moveTo(cx + r * 1.6, top + r * 2);
            x.lineTo(cx + r * 1.2, top - r * 1.6);
            x.stroke();
            x.fillStyle = `rgb(0,${90 + ((rnd() * 130) | 0)},0)`;
            x.beginPath();
            x.ellipse(cx + r * 1.2, top - r * 2.1, 4, 6.5, 0.15, 0, 7);
            x.fill();
          }
        }
    },
    { wrap: gl.REPEAT, tall: true },
  );
  const roofs = canvasTex(
    2048,
    256,
    (x, w, h) => {
      x.fillStyle = "#000";
      x.fillRect(0, 0, w, h);
      const red = "#f00";
      x.fillStyle = red;
      const roof = (cx: number, base: number, ww: number, hh: number) => {
        const p = (u: number, v: number): [number, number] => [cx + u * ww, base - v * hh];
        const side = (e: number) => {
          x.quadraticCurveTo(...p(e * 0.4, 0.1), ...p(e * 0.27, 0.62));
          x.quadraticCurveTo(...p(e * 0.22, 0.84), ...p(e * 0.2, 1));
          x.lineTo(...p(e * 0.225, 1.2));
          x.lineTo(...p(e * 0.17, 1.08));
        };
        x.beginPath();
        x.moveTo(...p(-0.5, 0));
        x.lineTo(...p(-0.62, 0.24));
        side(-1);
        x.lineTo(...p(0.17, 1.08));
        x.lineTo(...p(0.225, 1.2));
        x.lineTo(...p(0.2, 1));
        x.quadraticCurveTo(...p(0.22, 0.84), ...p(0.27, 0.62));
        x.quadraticCurveTo(...p(0.4, 0.1), ...p(0.62, 0.24));
        x.lineTo(...p(0.5, 0));
        x.fill();
      };
      for (let i = 0; i < 26; i++) {
        const cx = (i + 0.5) * (w / 26) + rnd() * 24;
        const ww = 92 + rnd() * 60;
        const hh = 32 + rnd() * 18;
        const b = h - 34 - rnd() * 40;
        if (Math.abs(cx - w / 2) < 210) continue;
        x.fillStyle = red;
        x.fillRect(cx - ww * 0.42, b, ww * 0.84, h);
        roof(cx, b + 4, ww, hh);
        if (rnd() < 0.7) {
          x.fillStyle = "#0a0";
          for (let k = 0; k < 3; k++) if (rnd() < 0.6) x.fillRect(cx - ww * 0.26 + k * ww * 0.2, b + 14, 9, 13);
        }
      }
      // a gate tower in the middle, three roofs high
      x.fillStyle = red;
      const c = w / 2;
      x.fillRect(c - 150, h - 78, 300, 78);
      for (const [ww, y, hh] of [
        [330, h - 74, 44],
        [262, h - 114, 42],
        [196, h - 154, 58],
      ]) {
        roof(c, y, ww, hh);
        x.fillRect(c - ww * 0.36, y - 4, ww * 0.72, 44);
      }
      x.globalCompositeOperation = "source-over";
      x.fillStyle = "#000";
      x.beginPath();
      x.arc(c, h - 26, 26, Math.PI, 0);
      x.lineTo(c + 26, h);
      x.lineTo(c - 26, h);
      x.fill();
      x.fillStyle = "#0c0";
      for (const y of [h - 100, h - 142]) for (let k = -3; k <= 3; k++) x.fillRect(c + k * 24 - 5, y, 9, 14);
    },
    { wrap: gl.REPEAT, tall: true },
  );

  // ---------- solids
  const QUAD = [-1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1];
  const full = shape([{ data: QUAD, sizes: [2] }]);
  const ball = (() => {
    const p: number[] = [];
    const ix: number[] = [];
    const a = 18;
    const b = 12;
    for (let j = 0; j <= b; j++)
      for (let i = 0; i <= a; i++) {
        const t = (j / b) * Math.PI;
        const f = (i / a) * Math.PI * 2;
        p.push(Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f));
      }
    for (let j = 0; j < b; j++)
      for (let i = 0; i < a; i++) {
        const k = j * (a + 1) + i;
        ix.push(k, k + 1, k + a + 1, k + 1, k + a + 2, k + a + 1);
      }
    return { p, ix };
  })();
  const beads = shape(
    [
      { data: ball.p, sizes: [3] },
      { max: 280, sizes: [4, 3] },
    ],
    ball.ix,
  ); // x y z size, heat side mine
  const lamps = shape(
    [
      { data: ball.p, sizes: [3] },
      { max: 40, sizes: [4, 3] },
    ],
    ball.ix,
  );
  // sweep a profile [inset, height] round an outline; every strip has its own flat normal
  function sweep(outline: V3[], profile: V3[], uvOf?: (x: number, z: number) => V3, way = 1) {
    const out: number[] = [];
    const n = outline.length;
    let run = 0;
    const off = outline.map((p, i) => {
      const a = outline[(i + n - 1) % n];
      const b = outline[(i + 1) % n];
      const e = norm([p[0] - a[0], p[1] - a[1]]);
      const f = norm([b[0] - p[0], b[1] - p[1]]);
      const n1 = [e[1], -e[0]];
      const n2 = [f[1], -f[0]];
      const k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
      return [(n1[0] + n2[0]) / k, (n1[1] + n2[1]) / k];
    });
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a = outline[i];
      const b = outline[j];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const e = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
      for (let k = 0; k + 1 < profile.length; k++) {
        const [o0, y0] = profile[k];
        const [o1, y1] = profile[k + 1];
        const t = Math.hypot(o1 - o0, y1 - y0) || 1;
        const nn = [(-(y1 - y0) / t) * e[0] * way, ((o1 - o0) / t) * way, (-(y1 - y0) / t) * e[1] * way];
        const v = (
          [
            [a, off[i], o0, y0],
            [b, off[j], o0, y0],
            [a, off[i], o1, y1],
            [b, off[j], o1, y1],
          ] as [V3, V3, number, number][]
        ).map(([p, f, o, y]) => {
          const x = p[0] + f[0] * o;
          const z = p[1] + f[1] * o;
          // (how far along this side of the outline it is, measured straight across: at a corner the outer edge reaches further
          // than the inner one, and the fret between them stood aslant when both had the same number)
          return [x, y, z, ...nn, ...(uvOf ? uvOf(x, z) : [run + ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / len, o])];
        });
        out.push(...v[0], ...v[1], ...v[2], ...v[1], ...v[3], ...v[2]);
      }
      run += len;
    }
    return out;
  }
  const RIM = [
    [W, L - CUT],
    [G, L],
    [G, L + TROUGH],
    [-G, L + TROUGH],
    [-G, L],
    [-W, L - CUT],
    [-W, CUT - L],
    [-G, -L],
    [-G, -L - TROUGH],
    [G, -L - TROUGH],
    [G, -L],
    [W, CUT - L],
  ];
  const SOLID = [3, 3, 2];
  const rail = sweep(RIM, [
    [0, -0.5],
    [0, HIGH - 0.07],
    [0.07, HIGH],
    [RAIL - 0.09, HIGH],
    [RAIL, HIGH - 0.09],
    [RAIL + 0.02, 0.1],
    [RAIL + 0.22, 0.02],
    [RAIL + 0.26, -1.4],
  ]);
  for (const s of [1, -1])
    for (const [a, b, c, d] of [
      [
        [-G, 0],
        [G, 0],
        [-G, -0.5],
        [G, -0.5],
      ],
    ])
      for (const [x, y] of [a, b, c, b, d, c]) rail.push(x, y, s * L, 0, 0, s, x + 9, -1); // the lip where the lane ends
  const rails = shape([{ data: rail, sizes: SOLID }]);
  const flat: number[] = [];
  const F = RIM.filter((p) => Math.abs(p[1]) <= L);
  for (let i = 1; i + 1 < F.length; i++) for (const p of [F[0], F[i], F[i + 1]]) flat.push(p[0], 0, p[1]);
  const floor = shape([{ data: flat, sizes: [3] }]);
  const pool: number[] = [];
  for (const s of [1, -1])
    for (const [x, z] of [
      [-G, 0],
      [G, 0],
      [-G, 1],
      [G, 0],
      [G, 1],
      [-G, 1],
    ])
      pool.push(x, -0.24, s * (L + z * TROUGH));
  const pools = shape([{ data: pool, sizes: [3] }]);
  const ground = shape([{ data: [-60, -1.35, -60, 60, -1.35, -60, -60, -1.35, 40, 60, -1.35, -60, 60, -1.35, 40, -60, -1.35, 40], sizes: [3] }]);
  const puckShape = (outline: V3[], half: number, tall = 1) => {
    const top = sweep(
      outline,
      [
        [-0.02, 0.02],
        [0, 0.06],
        [0, 0.3 * tall],
        [-0.05, 0.36 * tall],
        [-0.15, 0.36 * tall],
        [-0.19, 0.36 * tall - 0.05],
        [-half, 0.36 * tall - 0.05],
      ],
      (x, z) => [x / (half * 2) + 0.5, z / (half * 2) + 0.5],
      -1,
    );
    return shape([{ data: top, sizes: SOLID }]);
  };
  const ring = (n: number, r: number): V3[] =>
    Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r]);
  const box = (h: number, c: number): V3[] =>
    [0, 1, 2, 3].flatMap((q) =>
      Array.from({ length: 6 }, (_, i) => {
        const a = ((q + i / 5) * Math.PI) / 2;
        const m = [
          [1, 1],
          [-1, 1],
          [-1, -1],
          [1, -1],
        ][q];
        return [m[0] * (h - c) + Math.cos(a) * c, m[1] * (h - c) + Math.sin(a) * c];
      }),
    );
  const round = puckShape(ring(56, 0.98), 0.98);
  const pucks: Record<number, [Shape, number]> = {
    0: [round, 0.98],
    1: [puckShape(box(0.82, 0.14), 0.82), 0.82],
    [STONE]: [puckShape(ring(72, 1.75), 1.75, 1.9), 1.75],
    [ICE]: [puckShape(box(0.5, 0.06), 0.5, 1.5), 0.5],
  };
  for (let i = 0; i < 5; i++) pucks[METAL + i] = [round, 0.98];
  // round things of any colour and stretch: the lanterns, and everything the Nian is made of
  const orbs = shape(
    [
      { data: ball.p, sizes: [3] },
      { max: 130, sizes: [4, 4, 4, 1] },
    ],
    ball.ix,
  );
  const decal = shape([{ data: QUAD, sizes: [2] }]);
  // the spout: a bronze barrel, turned on a lathe round z
  const barrel = (() => {
    const pr = [
      [0, -0.74],
      [0.1, -0.72],
      [0.15, -0.62],
      [0.12, -0.55],
      [0.3, -0.47],
      [0.38, -0.32],
      [0.38, -0.12],
      [0.33, -0.04],
      [0.33, 0.02],
      [0.39, 0.05],
      [0.39, 0.13],
      [0.31, 0.17],
      [0.27, 0.52],
      [0.32, 0.55],
      [0.32, 0.61],
      [0.27, 0.65],
      [0.29, 0.84],
      [0.37, 1.0],
      [0.37, 1.05],
      [0.26, 1.05],
      [0.24, 0.7],
    ];
    const o: number[] = [];
    const n = 26;
    for (let i = 0; i < n; i++)
      for (let k = 0; k + 1 < pr.length; k++) {
        const q = [
          [i, k],
          [i + 1, k],
          [i, k + 1],
          [i + 1, k],
          [i + 1, k + 1],
          [i, k + 1],
        ];
        const t = Math.hypot(pr[k + 1][0] - pr[k][0], pr[k + 1][1] - pr[k][1]);
        for (const [a, b] of q) {
          const f = (a / n) * Math.PI * 2;
          const c = Math.cos(f);
          const s = Math.sin(f);
          const nr = (pr[k + 1][1] - pr[k][1]) / t;
          const nz = -(pr[k + 1][0] - pr[k][0]) / t;
          o.push(c * pr[b][0], s * pr[b][0], pr[b][1], c * nr, s * nr, nz, pr[b][1], k);
        }
      }
    return shape([{ data: o, sizes: SOLID }]);
  })();
  // backdrop strips, bent round behind the far forge
  const strip = (r: number, y0: number, y1: number, turns: number, round = 4.6) => {
    const o: number[] = [];
    const n = 56;
    for (let i = 0; i < n; i++) {
      const p = (k: number) => {
        const a = (k / n - 0.5) * round;
        const e = round > 4 ? Math.min(1, Math.max(0, (round / 2 - Math.abs(a)) / 0.9)) : 1;
        return [Math.sin(a) * r, -Math.cos(a) * r * 0.82 - 3, (k / n) * turns, y0 + (y1 - y0) * e * e * (3 - 2 * e)];
      };
      const a = p(i);
      const b = p(i + 1);
      for (const [q, v] of [
        [a, 0],
        [b, 0],
        [a, 1],
        [b, 0],
        [b, 1],
        [a, 1],
      ] as [V3, number][])
        o.push(q[0], v ? q[3] : y0, q[1], q[2], v);
    }
    return shape([{ data: o, sizes: [3, 2] }]);
  };
  const crowd = [strip(19.5, -1.4, 3.0, 2.6), strip(16.2, -1.4, 2.1, 2.2), strip(13.4, -1.6, 1.3, 1.8)];
  const town = strip(46, -3, 11.5, 1, 3.7);
  const TONGUES = 13;
  const fires = shape([
    { data: QUAD, sizes: [2] },
    { max: TONGUES * 2, sizes: [4, 3] },
  ]); // x z height width, side strength seed
  const splats = shape([
    { data: QUAD, sizes: [2] },
    { max: 520, sizes: [4, 4] },
  ]);
  const trails = shape([
    { data: QUAD, sizes: [2] },
    { max: 620, sizes: [4, 3] },
  ]);
  const NS = 9000;
  const streaks = shape([
    { data: [-1, 0, 1, 0, -1, 1, 1, 0, 1, 1, -1, 1], sizes: [2] },
    { max: NS, sizes: [3, 3, 3] },
  ]);

  // ---------- programs
  const SOLIDV = `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU; uniform mat4 uVP,uM; out vec3 vP,vN; out vec2 vU; void main(){ vec4 w=uM*vec4(aP,1.); vP=w.xyz; vN=mat3(uM)*aN; vU=aU; gl_Position=uVP*w; }`;
  const BALLV = `layout(location=0) in vec3 aP; layout(location=1) in vec4 aI; layout(location=2) in vec3 aH; uniform mat4 uVP; uniform vec3 uShape; out vec3 vP,vN; out vec3 vH; void main(){ vN=normalize(aP/uShape); vP=aP*uShape*aI.w+aI.xyz; vH=aH; gl_Position=uVP*vec4(vP,1.); }`;
  const LIT = `uniform sampler2D uLight,uWay; uniform vec3 uEye;
  // what the fires and the hot beads throw on a surface at p that faces n
  vec3 lit(vec3 p,vec3 n,out vec3 dir){ vec2 u=lane(p.xz+n.xz*.3); vec3 c=texture(uLight,u).rgb; vec2 a=texture(uWay,u).rg; dir=normalize(vec3(a.x,.75,a.y)); float w=dot(n,dir)*.6+.4; return c*max(w,0.)*exp(-max(p.y,0.)*.5); }`;
  const P = {
    // slabs of blue-grey stone, worn and wet: normal in xy, tone in z, wetness in w
    stone: make(
      VERT,
      `in vec2 uv; out vec4 o; ${NOISE} const vec2 MAP=vec2(${MAP});
      float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
      vec4 slab(vec2 p){ float r=floor(p.y/1.72); p.x+=r*1.31+h1(vec2(r,3.))*.8; vec2 c=vec2(2.75,1.72), id=vec2(floor(p.x/c.x),r), f=fract(p/c)*c; float wob=(fbm(p*.23)-.5)*.10; float e=min(min(f.x,c.x-f.x),min(f.y,c.y-f.y))+wob; return vec4(id,e,f.x-f.y); }
      float hgt(vec2 p){ vec4 s=slab(p); float t=h1(s.xy); return smoothstep(.0,.07,s.z)*.26+(t-.5)*.05+(fbm(p*.13+t)-.5)*.30+(fbm(p*.8+t*3.)-.5)*.050-smoothstep(.64,.8,fbm(p*.5+t*7.))*.05; }
      void main(){ vec2 p=(uv*2.-1.)*MAP; vec4 s=slab(p); float t=h1(s.xy),e=.018; vec2 g=vec2(hgt(p+vec2(e,0.))-hgt(p-vec2(e,0.)),hgt(p+vec2(0.,e))-hgt(p-vec2(0.,e)))/(2.*e);
        float tone=.34+.20*t+.30*(fbm(p*.42+t)-.5); tone*=mix(.18,1.,smoothstep(.010,.055,s.z)); float wet=smoothstep(.30,.56,fbm(p*.085+.13)+.16*(1.-smoothstep(.0,.16,s.z))); o=vec4(clamp(-g*.22+.5,0.,1.),tone,wet); }`,
    ),
    decay: make(
      VERT,
      `in vec2 uv; out vec4 o; uniform sampler2D uMap; uniform float uDt; void main(){ vec2 e=1./vec2(textureSize(uMap,0)); vec4 c=texture(uMap,uv), b=(texture(uMap,uv+vec2(e.x,0.))+texture(uMap,uv-vec2(e.x,0.))+texture(uMap,uv+vec2(0.,e.y))+texture(uMap,uv-vec2(0.,e.y)))*.25; c=mix(c,b,min(.5,uDt*5.)); o=max(c*exp(-uDt*vec4(1.55,1.55,.35,1.))-uDt*.03,0.); }`,
    ),
    // which way the light comes from, for every spot of the lane: towards where there is more of it
    way: make(
      VERT,
      `in vec2 uv; out vec4 o; uniform sampler2D uLight; const vec2 MAP=vec2(${MAP}); float l(vec2 d){ return dot(texture(uLight,uv+d).rgb,vec3(.3,.55,.15)); } void main(){ vec2 e=vec2(.4)/MAP*.5; float k=l(vec2(0.))+1e-3; o=vec4((l(vec2(e.x,0.))-l(vec2(-e.x,0.)))/k*1.5,(l(vec2(0.,e.y))-l(vec2(0.,-e.y)))/k*1.5,0.,1.); }`,
    ),
    trail: make(
      `layout(location=0) in vec2 q; layout(location=1) in vec4 aS; layout(location=2) in vec3 aT; out vec2 vQ; out vec4 vS; out vec3 vT; const vec2 MAP=vec2(${MAP}); void main(){ vec2 m=(aS.xy+aS.zw)*.5, d=aS.zw-aS.xy; float l=length(d); vec2 x=l>1e-4?d/l:vec2(1.,0.), y=vec2(-x.y,x.x); vQ=vec2(q.x*(l*.5+aT.x),q.y*aT.x); vS=vec4(l*.5,0.,0.,0.); vT=aT; gl_Position=vec4((m+x*vQ.x+y*vQ.y)/MAP,0.,1.); }`,
      `in vec2 vQ; in vec4 vS; in vec3 vT; out vec4 o; void main(){ float d=length(vec2(max(abs(vQ.x)-vS.x,0.),vQ.y))/vT.x, a=smoothstep(1.,.15,d)*vT.y; o=vec4(a*(1.-vT.z),a*vT.z,a*.4,0.); }`,
    ),
    splat: make(
      `layout(location=0) in vec2 q; layout(location=1) in vec4 aA; layout(location=2) in vec4 aB; out vec2 vQ; out vec4 vC; out float vK; const vec2 MAP=vec2(${MAP}); void main(){ vQ=q; vC=aB; vK=aA.w; gl_Position=vec4((aA.xy+q*aA.z)/MAP,0.,1.); }`,
      `in vec2 vQ; in vec4 vC; in float vK; out vec4 o; void main(){ float d=length(vQ), w=max(1.-d*d,0.); w*=w; o=vK>.5?vec4(0.,0.,0.,vC.a*smoothstep(1.,.62,d)):vec4(vC.rgb*w/(1.+d*d*14.),0.); }`,
    ),
    sky: make(
      `layout(location=0) in vec2 q; out vec2 vQ; void main(){ vQ=q; gl_Position=vec4(q,1.,1.); }`,
      `in vec2 vQ; out vec4 o; ${COMMON} ${NOISE} uniform vec3 uX,uY,uZ;
      void main(){ vec3 d=normalize(uX*vQ.x+uY*vQ.y-uZ); vec3 c=night(d); vec2 s=vec2(atan(d.x,-d.z)*cos(d.y),d.y)*30.; vec2 i=floor(s), f=fract(s)-.5; float h=fract(sin(dot(i,vec2(12.9,78.2)))*43758.5), h2=fract(h*91.7); f+=vec2(h2-.5,fract(h*37.3)-.5)*.7; c+=vec3(.75,.82,1.)*step(.86,h)*smoothstep(.045+.05*h2,.0,length(f))*smoothstep(.12,.45,d.y)*(.25+.75*h2*h2)*(.65+.35*sin(uTime*1.3+h*90.));
        float m=fbm(vec2(atan(d.x,-d.z)*.35+uTime*.004,d.y*.8-uTime*.006)); float az=atan(d.x,-d.z); c+=(vec3(.011,.008,.017)+uFlash*.14*exp(-az*az*2.2))*smoothstep(.46,.95,m)*exp(-max(d.y,0.)*3.4)*.8; o=vec4(c,1.); }`,
    ),
    ground: make(
      `layout(location=0) in vec3 aP; uniform mat4 uVP; out vec3 vP; void main(){ vP=aP; gl_Position=uVP*vec4(aP,1.); }`,
      `in vec3 vP; out vec4 o; ${COMMON} ${NOISE} uniform vec3 uEye,uA,uB;
      void main(){ vec2 p=vP.xz; float n=fbm(p*.09), g=fbm(p*.6); vec3 v=normalize(uEye-vP); float wet=smoothstep(.42,.62,fbm(p*.05+.4)); vec2 q=vec2(max(abs(p.x)-6.,0.),max(abs(p.y)-10.5,0.)); float edge=exp(-length(q)*.32);
        vec3 c=vec3(.0065,.0075,.017)*(.7+.6*n)+(uA*exp(-length(p-vec2(0.,${L + 1})) *.24)+uB*exp(-length(p+vec2(0.,${L + 1}))*.24))*(.045+.045*g); c+=uFlash*(.020+.03*g)*exp(-length(p)*.07); vec3 r=reflect(-v,normalize(vec3((n-.5)*.10,1.,(g-.5)*.10))); float f=.05+.95*pow(max(1.-max(v.y,0.),0.),5.);
        c+=(night(r)*1.6+vec3(1.,.22,.045)*.16*exp(-abs(r.y-.24)*7.)*smoothstep(.2,-1.,r.z))*f*mix(.55,1.05,wet); c*=mix(1.,.32,edge*.8); float far=smoothstep(12.,40.,length(p-vec2(0.,-4.))); o=vec4(mix(c,vec3(.0050,.0056,.0165)+uFlash*.008,far),1.); }`,
    ),
    strip: make(
      `layout(location=0) in vec3 aP; layout(location=1) in vec2 aU; uniform mat4 uVP; uniform float uJump,uTime; out vec2 vU; void main(){ vec3 p=aP; p.y+=uJump*abs(sin(uTime*7.+aP.x*2.7))*.35; vU=aU; gl_Position=uVP*vec4(p,1.); }`,
      `in vec2 vU; out vec4 o; ${COMMON} uniform sampler2D uPic; uniform vec3 uRim,uTone,uDot; uniform float uShift;
      void main(){ vec2 u=vec2(vU.x+uShift,1.-vU.y); vec4 t=texture(uPic,u); float a=smoothstep(.12,.42,t.r); float up=texture(uPic,u-vec2(0.,.020)).r; float rim=clamp(a-smoothstep(.12,.42,up),0.,1.); vec3 c=(uTone+uRim*rim*.16+uDot*t.g)*uDim; if(a+t.g<.05) discard; o=vec4(c,max(a,t.g)); }`,
    ),
    floor: make(
      `layout(location=0) in vec3 aP; uniform mat4 uVP; out vec3 vP; void main(){ vP=aP; gl_Position=uVP*vec4(aP,1.); }`,
      `in vec3 vP; out vec4 o; ${COMMON} ${LIT} uniform sampler2D uStone,uHeat,uRefl; uniform vec2 uRes; uniform float uGain;
      void main(){ vec2 p=vP.xz, u=lane(p); vec4 s=texture(uStone,u); vec3 n=normalize(vec3((s.x-.5)*2.1,1.,(s.y-.5)*2.1)*vec3(mix(1.,.55,s.w),1.,mix(1.,.55,s.w))); float tone=s.z, wet=s.w, gap=1.-smoothstep(.07,.17,tone); vec3 v=normalize(uEye-vP);
        vec4 l=texture(uLight,u); vec3 dir; lit(vec3(p.x,0.,p.y),vec3(0.,1.,0.),dir); float rel=max(dot(n,dir),0.)/max(dir.y,.3);
        vec3 c=vec3(.40,.47,.72)*tone*.040*uDim+l.rgb*tone*.42*mix(.35,1.5,clamp(rel*.75,0.,1.)); vec3 h=normalize(v+dir); c+=l.rgb*pow(max(dot(n,h),0.),mix(20.,120.,wet))*mix(.10,1.1,wet)*.55;
        float shade=1.-.82*min(l.a,1.); c*=shade; vec2 t=texture(uHeat,u).rg; float hold=.72+.65*gap; vec2 q=t*hold*mix(.62,1.12,s.x*.5+s.y*.5+(tone-.3)*.6); c+=ember(q.r,0.)*q.r*1.15+ember(q.g,1.)*q.g*1.15;
        float f=.045+.955*pow(max(1.-max(dot(n,v),0.),0.),5.); vec2 ru=gl_FragCoord.xy/uRes+n.xz*vec2(.030,-.055); vec3 r=vec3(0.); float lod=mix(3.0,.3,wet); for(int i=0;i<5;i++){ float k=float(i)-1.6; r+=textureLod(uRefl,ru+vec2(0.,-k*mix(.020,.007,wet)),lod).rgb*(i==0||i==4?.6:1.); } r/=4.2; r=min(r,vec3(6.));
        c+=r*f*uGain*mix(.55,1.35,wet)*mix(1.,.25,gap)*mix(1.,shade,.6); o=vec4(c,1.); }`,
    ),
    pool: make(
      `layout(location=0) in vec3 aP; uniform mat4 uVP; out vec3 vP; void main(){ vP=aP; gl_Position=uVP*vec4(aP,1.); }`,
      `in vec3 vP; out vec4 o; ${COMMON} ${NOISE} uniform sampler2D uLight;
      // a bed of coals: every lump has its own glow that comes and goes, dark on top, and the fire shows between them
      vec2 h2(vec2 p){ vec2 q=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(q)*43758.5453); }
      void main(){ float s=vP.z<0.?1.:0.; vec2 p=vP.xz*3.1; float spot=smoothstep(.40,.66,fbm(vP.xz*vec2(.11,.16)+vec2(s*.4,-uTime*.021))); p+=(vec2(fbm(p*.11),fbm(p*.11+.5))-.5)*1.5; vec2 c=floor(p), f=p-c; float d1=9., d2=9., own=0.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)), h=h2(c+g), r=g+.15+.7*h-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; own=h.x+h.y*3.7; } else d2=min(d2,d); } float gap=sqrt(d2)-sqrt(d1);
        float breath=.5+.5*sin(uTime*(.7+.5*fract(own*5.1))+own*19.), body=smoothstep(.0,.30,gap+.05*spot), e=min(${G.toFixed(2)}-abs(vP.x),min(abs(vP.z)-${L.toFixed(2)},${(L + TROUGH).toFixed(2)}-abs(vP.z))); float t=mix(.40+.34*spot,.09+(.07+.20*fract(own*3.3))*breath+.17*spot,body)+.16*(fbm(p*.21)-.5); t*=mix(.5,1.,smoothstep(0.,.45,e))*(s>.5?uRoar.y:uRoar.x); float sh=texture(uLight,lane(vP.xz)).a; o=vec4(ember(t,s)*mix(.60,.34,min(sh,1.)),1.); }`,
    ),
    solid: make(
      SOLIDV,
      `in vec3 vP,vN; in vec2 vU; out vec4 o; ${COMMON} ${LIT} uniform sampler2D uPic; uniform float uKind,uHeat,uTint,uSide,uMat; uniform vec4 uInk,uScore;
      void main(){ vec3 n=normalize(vN), v=normalize(uEye-vP), glow=vec3(0.); vec3 base=vec3(.30,.27,.27), f0=vec3(.20,.17,.16); float rough=.6;
        if(uKind<.5){ // rails: dark stone, a bronze fret let into the top
          float on=step(.5,n.y)*smoothstep(.10,.13,vU.y)*smoothstep(.53,.50,vU.y); float g=on*texture(uPic,vec2(vU.x*2.35,(vU.y-.115)/.395)).r; float s=smoothstep(3.,-3.,vP.z); float near=smoothstep(2.,10.,abs(vP.z)); float hole=0., ring=0., won=0.;
          if(uScore.z>.5&&n.y>.5){ // the score, on both rails: a stud for every goal it takes, lit when it is in
            vec2 q=vec2(abs(vP.x)-${(W + RAIL * 0.5).toFixed(3)},abs(vP.z)-.75); float i=clamp(floor(q.y/uScore.w+.5),0.,uScore.z-1.); q.y-=i*uScore.w; float d=length(q); hole=smoothstep(.150,.128,d); ring=smoothstep(.212,.190,d)-hole; won=step(i+.5,vP.z<0.?uScore.y:uScore.x)*(1.-.25*d/.13); g*=smoothstep(.225,.25,d); }
          g=max(g,ring); base=mix(vec3(.20,.20,.25),vec3(.42,.24,.10),g)*(1.-.85*hole); f0=mix(vec3(.05),vec3(.72,.44,.20),g); rough=mix(.75,.35,g); glow=ember(.30+.30*near,s)*g*(1.-.7*ring)*(.10+.42*near*(s>.5?uRoar.y:uRoar.x))+ember(.80,vP.z<0.?1.:0.)*hole*won+vec3(.085,.054,.026)*ring*uDim+ember(.15,vP.z<0.?1.:0.)*hole*(1.-won)*.045; }
        else if(uKind<1.5){ // a puck: cast bronze, the character filled with whatever last hit it
          vec2 e=vec2(1./256.,0.); float r=texture(uPic,vU).r, top=step(.9,n.y); vec2 b=vec2(texture(uPic,vU+e.xy).r-texture(uPic,vU-e.xy).r,texture(uPic,vU+e.yx).r-texture(uPic,vU-e.yx).r); mat3 m=mat3(1.); n=normalize(n+top*vec3(-b.x,0.,-b.y)*.9); float ink=top*smoothstep(.45,.75,r); float s=clamp(uTint*.5+.5,0.,1.);
          base=mix(vec3(.40,.235,.11),vec3(.16,.30,.26),.35*(1.-r)*top); f0=vec3(.80,.50,.24); rough=.38; if(uMat>1.5){ base=vec3(.16,.30,.42); f0=vec3(.42,.55,.66); rough=.12; } else if(uMat>.5){ base=vec3(.40,.39,.43)*(1.15-.5*r); f0=vec3(.09); rough=.72; }
          vec3 mine=mix(ember(.50+.34*uHeat,0.),ember(.50+.34*uHeat,1.),smoothstep(.40,.60,s)); glow=mix(mix(vec3(.80,.74,.62)*.55,uInk.rgb,uInk.a),mix(mine,uInk.rgb*1.3,uInk.a),min(1.,abs(uTint)*2.2))*ink*(1.+.9*uHeat)*(uMat>.5?0.:1.); if(uMat>1.5) glow=vec3(.05,.12,.19)*(.5+.5*n.y)+vec3(.30,.55,.75)*r*top*.35; glow+=mix(ember(uHeat*.54,0.),ember(uHeat*.54,1.),smoothstep(.4,.6,s))*uHeat*((1.-top)*.9+top*smoothstep(.2,.5,r)*(1.-ink)*.9+.12)*(uMat>.5&&uMat<1.5?mix(.16,1.1,top*smoothstep(.2,.5,r)):1.); }
        else { // the spout
          base=vec3(.085,.045,.020); f0=vec3(.86,.54,.26); rough=.24; float hot=smoothstep(.60,.97,vU.x); glow=ember(uHeat*.72*hot,uSide)*hot*.45; if(vU.y>18.5) glow=ember(.35+uHeat*.75,uSide); }
        vec3 dir,l=lit(vP,n,dir); vec3 r=reflect(-v,n); float fr=pow(max(1.-max(dot(n,v),0.),0.),5.); vec3 h=normalize(v+dir); vec3 c=base*(l*.50+vec3(.42,.48,.74)*.050*uDim*(.5+.5*n.y))+l*f0*(pow(max(dot(n,h),0.),mix(90.,14.,rough))*1.5+.10*pow(max(1.-max(dot(n,v),0.),0.),2.));
        c+=(night(r)*2.4+forges(r)*.45)*mix(f0,vec3(1.),fr)*(1.-rough*.7); o=vec4(c+glow,1.); }`,
    ),
    ball: make(
      BALLV,
      `in vec3 vP,vN; in vec3 vH; out vec4 o; ${COMMON} ${NOISE} ${LIT} uniform float uLamp;
      void main(){ vec3 n=normalize(vN), v=normalize(uEye-vP); float nv=max(dot(n,v),0.);
        if(uLamp>.5){ float a=atan(n.z,n.x), rib=.72+.28*abs(sin(a*7.)); float cap=smoothstep(.86,.93,abs(n.y)); float low=smoothstep(1.,-.6,n.y); vec3 c=mix(vec3(.62,.045,.012),vec3(1.,.23,.045)*1.35,pow(nv,1.5)*(.45+.55*low))*rib*vH.x*uDim; o=vec4(mix(c,vec3(.05,.03,.02),cap),1.); return; }
        // forged iron: grey and a little rough when it is cold, red at the edge and lighter at heart as it heats, white-hot through and through
        vec3 dir,l=lit(vP,n,dir); vec3 r=reflect(-v,n), h=normalize(v+dir); float T=vH.x, skin=fbm(n.xz*.19+vP.xz*.11), rim=pow(max(1.-nv,0.),3.);
        vec3 cold=vec3(.150,.150,.155)*(.7+.6*skin)*(l*.62+vec3(.42,.48,.74)*.09*uDim*(.5+.5*n.y))+l*pow(max(dot(n,h),0.),26.)*.85+(night(r)*1.2+forges(r)*.55)*mix(.30,.9,rim);
        float t=T*(.80+.24*nv)-(skin-.5)*.34*(1.-T); vec3 hot=ember(t,vH.y)*mix(.55,1.,nv); vec3 edge=mix(vec3(1.,.80,.42),vec3(.55,1.,.90),vH.y)*vH.z*rim*2.*smoothstep(.12,.6,T); o=vec4(min(cold*(1.-smoothstep(.12,.62,T))+hot+edge,vec3(6.)),1.); }`,
    ),
    orb: make(
      `layout(location=0) in vec3 aP; layout(location=1) in vec4 aI; layout(location=2) in vec4 aC; layout(location=3) in vec4 aS; layout(location=4) in float aY; uniform mat4 uVP; out vec3 vP,vN,vL; out vec4 vC; out float vK; void main(){ float c=cos(aY), s=sin(aY); vec3 n=normalize(aP/aS.xyz), p=aP*aS.xyz*aI.w; vN=vec3(n.x*c+n.z*s,n.y,n.z*c-n.x*s); vP=vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s)+aI.xyz; vL=aP; vC=aC; vK=aS.w; gl_Position=uVP*vec4(vP,1.); }`,
      `in vec3 vP,vN,vL; in vec4 vC; in float vK; out vec4 o; ${COMMON} ${LIT} void main(){ vec3 n=normalize(vN), v=normalize(uEye-vP); float nv=max(dot(n,v),0.); vec3 dir,l=lit(vP,n,dir), amb=vec3(.42,.48,.74)*.06*(.5+.5*n.y);
        if(vK>.5&&vK<1.5){ float a=atan(vL.z,vL.x), rib=.74+.26*abs(sin(a*6.)), cap=smoothstep(.86,.93,abs(vL.y)); o=vec4(mix(vC.rgb*vC.a*(.35+.9*pow(nv,1.4))*rib+vC.rgb*l*.25,vec3(.05,.035,.02)+l*.12,cap),1.); return; } // paper over a flame
        float shine=pow(max(dot(n,normalize(v+dir)),0.),vK>1.5?70.:9.)*(vK>1.5?1.6:.18); o=vec4(vC.rgb*(l*.62+amb*2.2)+l*shine+vC.rgb*vC.a+vC.rgb*pow(max(1.-nv,0.),2.5)*(vK>1.5?.1:.35)*(lum(l)+.25),1.); }`,
    ),
    // where a spout points: dashes of light on the stone, from its mouth, fainter the further they are
    guide: make(
      `layout(location=0) in vec2 q; uniform mat4 uVP; uniform vec4 uAt; uniform vec4 uLine; out vec2 vQ; void main(){ vec2 d=uAt.zw, s=vec2(d.y,-d.x); float t=mix(uLine.x,uLine.y,q.y*.5+.5); vec2 p=uAt.xy+d*t+s*q.x*uLine.z; vQ=vec2(q.x,t); gl_Position=uVP*vec4(p.x,.018,p.y,1.); }`,
      `in vec2 vQ; out vec4 o; uniform vec4 uLine; uniform vec4 uInk; void main(){ float k=fract(vQ.y*1.25)-.5; float a=smoothstep(.30,.20,abs(k))*smoothstep(1.,.25,abs(vQ.x))*smoothstep(uLine.x,uLine.x+.35,vQ.y)*(1.-smoothstep(uLine.x+.4,uLine.y,vQ.y)); o=vec4(uInk.rgb*a*uInk.a,0.); }`,
    ),
    decal: make(
      `layout(location=0) in vec2 q; uniform mat4 uVP; uniform vec4 uAt; out vec2 vQ; void main(){ float c=cos(uAt.w), s=sin(uAt.w); vQ=q*.5+.5; vec2 d=q*uAt.z; gl_Position=uVP*vec4(uAt.x+d.x*c-d.y*s,.016,uAt.y+d.x*s+d.y*c,1.); }`,
      `in vec2 vQ; out vec4 o; uniform sampler2D uPic; uniform vec4 uInk; void main(){ o=vec4(uInk.rgb*texture(uPic,vQ).r*uInk.a,0.); }`,
    ),
    flame: make(
      // one tongue of flame, turned to the eye: it licks up out of the coals, sways, and is gone at both ends (a sheet of fire right across had a white line where it stood in them)
      `layout(location=0) in vec2 q; layout(location=1) in vec4 aA; layout(location=2) in vec3 aB; uniform mat4 uVP; uniform vec3 uEye; out vec2 vQ; out vec3 vB; void main(){ vQ=vec2(q.x,q.y*.5+.5); vB=aB; vec3 p=vec3(aA.x,-.26,aA.y); vec2 d=normalize(uEye.xz-p.xz+vec2(0.,1e-3)); p+=vec3(d.y,0.,-d.x)*q.x*aA.w+vec3(0.,vQ.y*aA.z,0.); gl_Position=uVP*vec4(p,1.); }`,
      `in vec2 vQ; in vec3 vB; out vec4 o; ${COMMON} ${NOISE}
      void main(){ float y=vQ.y, t=uTime, a=fbm(vec2(vQ.x*.09+vB.z*.37,y*.15-t*.31+vB.z)), b=fbm(vec2(vQ.x*.21+vB.z*.71,y*.33-t*.59+vB.z*2.)); float x=vQ.x+((a-.5)*1.5+(b-.5)*.8)*(.25+y); float w=.74*pow(1.-y,.8)*(.45+.55*smoothstep(0.,.3,y)); float f=smoothstep(w,w*.1,abs(x))*smoothstep(0.,.34,y)*smoothstep(1.,.5,y+(b-.5)*.7); o=vec4(ember(f*(.74-.34*y),vB.x)*f*.42*vB.y,0.); }`,
    ),
    streak: make(
      `layout(location=0) in vec2 q; layout(location=1) in vec3 aP; layout(location=2) in vec3 aV; layout(location=3) in vec3 aT; uniform mat4 uVP; uniform vec2 uPx; uniform float uTail,uMirror,uScale,uThin; out vec2 vQ; out vec3 vT; float uVP_scale(float w){ return uScale/w; }
      void main(){ vec4 a=uVP*vec4(aP,1.), b=uVP*vec4(aP-aV*uTail*(.55+aT.y*22.),1.); vT=aT; vQ=q; if(a.w<.6||b.w<.6||(uMirror>.5&&aP.y<0.)){ gl_Position=vec4(3.,3.,0.,1.); return; } vec2 s=a.xy/a.w, e=b.xy/b.w, d=(s-e)/uPx; float l=length(d); vec2 x=l>1e-3?d/l:vec2(0.,1.), y=vec2(-x.y,x.x); float px=aT.y*uVP_scale(a.w), w=max(px,uThin); vT.x*=mix(.62,1.,clamp(px/uThin,0.,1.)); vec2 c=mix(e-x*w*uPx,s+x*w*uPx,q.y); float z=mix(b.z/b.w,a.z/a.w,q.y); gl_Position=vec4(c+y*q.x*w*uPx,z,1.); }`,
      `in vec2 vQ; in vec3 vT; out vec4 o; ${COMMON} void main(){ float a=(1.-vQ.x*vQ.x)*smoothstep(0.,.85,vQ.y)*smoothstep(1.,.93,vQ.y+.0); o=vec4((vT.z>1.5?vec3(.62,.78,1.)*vT.x*.9:ember(vT.x,vT.z))*a*a*.95,0.); }`,
    ),
    down: make(
      VERT,
      `in vec2 uv; out vec4 o; uniform sampler2D uPic; uniform float uFirst; vec3 s(vec2 d){ vec3 c=texture(uPic,uv+d).rgb; return c; } void main(){ vec2 e=1./vec2(textureSize(uPic,0)); vec3 a=s(vec2(0.)), b=s(e*vec2(-1.,-1.)), c=s(e*vec2(1.,-1.)), d=s(e*vec2(-1.,1.)), f=s(e*vec2(1.,1.)); if(uFirst>.5){ vec4 w=1./(1.+vec4(dot(b,vec3(.3,.5,.2)),dot(c,vec3(.3,.5,.2)),dot(d,vec3(.3,.5,.2)),dot(f,vec3(.3,.5,.2)))); vec3 m=(b*w.x+c*w.y+d*w.z+f*w.w)/(w.x+w.y+w.z+w.w); float l=dot(m,vec3(.3,.5,.2)); m=l>=0.?m*smoothstep(.45,1.9,l):vec3(0.); o=vec4(min(m,vec3(14.)),1.); } else o=vec4(a*.25+(b+c+d+f)*.1875,1.); }`,
    ),
    up: make(
      VERT,
      `in vec2 uv; out vec4 o; uniform sampler2D uPic; uniform float uK; void main(){ vec2 e=1./vec2(textureSize(uPic,0)); vec3 c=texture(uPic,uv).rgb*4.; for(int i=0;i<4;i++){ vec2 d=vec2(i<2?1.:-1.,(i&1)==0?1.:-1.); c+=texture(uPic,uv+d*e).rgb+texture(uPic,uv+vec2(d.x*((i&1)==1?1.4:0.),d.y*((i&1)==1?0.:1.4))*e).rgb*2.; } o=vec4(c/16.*uK,1.); }`,
    ),
    // words cast in metal: they pour in from the left, glow, and crust over
    word: make(
      `layout(location=0) in vec2 q; uniform vec4 uRect; out vec2 vU; void main(){ vU=vec2(q.x*.5+.5,.5-q.y*.5); gl_Position=vec4(uRect.xy+q*uRect.zw,0.,1.); }`,
      `in vec2 vU; out vec4 o; ${COMMON} ${NOISE} uniform sampler2D uPic; uniform float uAge,uSpan,uFade,uAspect,uSide,uHold;
      void main(){ float d=(texture(uPic,vU).r-.5)*2.+.10; vec2 p=vec2(vU.x*uAspect,vU.y); float n=fbm(p*.42), m=fbm(p*1.3+vec2(uTime*.03,-uTime*.018)); float born=(vU.x*.72+(n-.5)*.34+.14)*uSpan, age=uAge-born; float fill=smoothstep(0.,.10,age); float a=smoothstep(-.02,.045,d)*fill*uFade; if(a<.004) discard;
        float cool=exp(-max(age,0.)*.85), body=smoothstep(.02,.34,d); float t=mix(uHold,1.12,cool)*mix(.55,1.,body)+(m-.5)*.36*(1.-cool*.6); float crack=smoothstep(.055,.0,abs(m-.52))*(1.-cool); t+=crack*.30; vec2 e=vec2(1.4/float(textureSize(uPic,0).x),1.4/float(textureSize(uPic,0).y)); vec2 g=vec2(texture(uPic,vU+vec2(e.x,0.)).r-texture(uPic,vU-vec2(e.x,0.)).r,texture(uPic,vU+vec2(0.,e.y)).r-texture(uPic,vU-vec2(0.,e.y)).r); float shine=max(dot(normalize(vec3(-g*7.,1.)),normalize(vec3(-.4,-.7,.6))),0.);
        vec3 c=ember(t,uSide)*.62+vec3(.55,.42,.38)*pow(shine,14.)*.55*(1.-cool*.7); o=vec4(c,a); }`,
    ),
    post: make(
      VERT,
      `in vec2 uv; out vec4 o; uniform sampler2D uPic,uBloom,uNear,uNoise; float wave(vec2 p){ return textureLod(uNoise,p,0.).r*.6+textureLod(uNoise,p*2.03+.31,0.).g*.4; } uniform float uTime,uGlow,uHurt,uHaze; uniform vec2 uRes; uniform vec4 uHeatA; uniform vec2 uHeatW; uniform vec3 uWash;
      vec3 film(vec3 x){ x=max(x-.0035,0.);  return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec2 u=uv; if(uHaze>0.){ vec2 far=(uv.yy-uHeatA.xz)/uHeatA.yw; vec2 beside=smoothstep(uHeatW,uHeatW*.6,vec2(abs(uv.x-.5))); float near=exp(-far.x*far.x)*beside.x+exp(-far.y*far.y)*beside.y; if(near>.03) u+=(vec2(wave(uv*vec2(1.6,1.)+vec2(0.,-uTime*.32)),wave(uv*vec2(1.3,.8)+vec2(.4,-uTime*.27)))-.5)*near*uHaze; }
        vec3 c=texture(uPic,u).rgb; if(uHurt>0.){ vec2 k=(uv-.5)*uHurt; c.r=texture(uPic,u+k).r; c.b=texture(uPic,u-k).b; } c+=(texture(uNear,u).rgb+texture(uBloom,u).rgb*.92)*uGlow; c+=uWash; vec2 q=(uv-.5)*vec2(min(uRes.x/uRes.y,1.),1.); c*=1.-dot(q,q)*.95; c=film(c); c=pow(c,vec3(1./2.2)); c+=(fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5)-.5)*.022; o=vec4(c,1.); }`,
    ),
  };

  // ---------- pictures that depend on the size of the screen
  let S: { w: number; h: number; main: Target; smooth: Smooth | null; refl: Target; bloom: Target[] } | null = null;
  let proved = false;
  const HEATW = 208;
  const HEATH = 400;
  const heat = [target(HEATW, HEATH), target(HEATW, HEATH)];
  const light = target(104, 200);
  const way = target(104, 200);
  const stone = (() => {
    const t = target(1024, 1984, { hdr: false });
    into(t);
    depth(false, false);
    blend();
    use(P.stone, { uNoise: noise });
    paint(full);
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return t.tex;
  })();
  /** The canvas's size on the page, and how many of the screen's points go to one of the picture's (fewer on a slow phone). */
  function size(w: number, h: number, k: number) {
    w = Math.max(2, Math.round(w * k));
    h = Math.max(2, Math.round(h * k));
    if (S && S.w === w && S.h === h) return;
    canvas.width = w;
    canvas.height = h;
    if (S) {
      if (S.smooth) dropSmooth(S.smooth);
      drop(S.main);
      drop(S.refl);
      S.bloom.forEach(drop);
    }
    const smooth = smoothed(w, h);
    S = { w, h, smooth, main: target(w, h, { depth: !smooth, slim: true }), refl: target(w / 3, h / 3, { depth: true, mips: true, slim: true }), bloom: [] };
    for (let i = 1, bw = w / 2, bh = h / 2; i <= 6 && Math.min(bw, bh) > 6; i++, bw /= 2, bh /= 2) S.bloom.push(target(bw, bh, { slim: true }));
  }

  // ---------- words cast in metal: a distance field of the brushwork
  type Cast = { tex: WebGLTexture; w: number; h: number };
  const words = new Map<string, Cast>();
  function word(lines: string[], font: string, gap = 1.02): Cast {
    const key = lines.join("|") + font;
    const old = words.get(key);
    if (old) return old;
    const px = 190;
    const c = document.createElement("canvas");
    const x = c.getContext("2d", { willReadFrequently: true })!;
    const pad = 34;
    x.font = font.replace("%", String(px));
    x.textBaseline = "middle";
    const m = lines.map((l) => x.measureText(l));
    const w = Math.ceil(Math.max(...m.map((q) => q.width))) + pad * 2;
    const h = Math.ceil(px * gap * lines.length) + pad * 2;
    c.width = w;
    c.height = h;
    x.font = font.replace("%", String(px));
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillStyle = "#fff";
    lines.forEach((l, i) => {
      const q = m[i];
      const mid = (q.actualBoundingBoxAscent - q.actualBoundingBoxDescent) / 2;
      x.fillText(l, w / 2, pad + px * gap * (i + 0.5) + mid);
    });
    const a = x.getImageData(0, 0, w, h).data;
    const INF = 1e9;
    const n = Math.max(w, h);
    const f = new Float64Array(n);
    const v = new Int32Array(n);
    const z = new Float64Array(n + 1);
    const pass = (g: Float64Array, start: number, step: number, len: number) => {
      for (let q = 0; q < len; q++) f[q] = g[start + q * step];
      let k = 0;
      v[0] = 0;
      z[0] = -INF;
      z[1] = INF;
      for (let q = 1; q < len; q++) {
        let s: number;
        do {
          const r = v[k];
          s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r);
        } while (s <= z[k] && --k > -1);
        k++;
        v[k] = q;
        z[k] = s;
        z[k + 1] = INF;
      }
      k = 0;
      for (let q = 0; q < len; q++) {
        while (z[k + 1] < q) k++;
        const r = v[k];
        g[start + q * step] = f[r] + (q - r) * (q - r);
      }
    };
    const field = (inside: boolean) => {
      const g = new Float64Array(w * h);
      for (let i = 0; i < w * h; i++) g[i] = a[i * 4 + 3] > 127 === inside ? INF : 0;
      for (let i = 0; i < w; i++) pass(g, i, w, h);
      for (let j = 0; j < h; j++) pass(g, j * w, 1, w);
      return g;
    };
    const ins = field(true);
    const out = field(false);
    const data = new Uint8Array(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      const s = (Math.sqrt(ins[i]) - Math.sqrt(out[i])) / 26;
      data[i * 4] = Math.max(0, Math.min(255, (s * 0.5 + 0.5) * 255));
      data[i * 4 + 3] = 255;
    }
    const made = { tex: texture(w, h, { hdr: false, mips: true, data }), w, h };
    words.set(key, made);
    return made;
  }

  const LAMPS: V3[] = [];
  const string = (z: number, y: number, span: number, sag: number, at: number[]) => {
    for (const t of at) LAMPS.push([t * span, y - sag * (1 - t * t), z + Math.abs(t) * 2.5, 0.46]);
  };
  // the near string has nothing in its middle: the score stands there, and what the smith says
  string(-14.4, 5, 11.5, 1.5, [-1, 1, -0.78, 0.78, -0.57, 0.57]);
  string(
    -21,
    11.2,
    20,
    2.4,
    Array.from({ length: 11 }, (_, i) => i / 5 - 1),
  );
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) LAMPS.push([s * (12.5 + (i % 2) * 0.8), 4.4 + Math.cos(i * 1.7) * 0.4, -9 + i * 4.6, 0.46]);
  const FIRE = [
    [3.4, 1.05, 0.22],
    [0.12, 1.5, 1.25],
  ];

  // ---------- the Nian: a big soft thing made of round ones. (x, y, z) in its own frame, +z is where it looks; size; colour and glow; stretch; 0 fur, 2 polished
  const NIGHT = [0.17, 0.12, 0.36];
  const TEAL = [0.04, 0.42, 0.52];
  const PLUM = [0.4, 0.15, 0.58];
  const BRASS = [0.85, 0.5, 0.14];
  const BONE = [0.92, 0.88, 0.78];
  function beast(p: Puck, x: number, z: number, y0: number, f: Beast, t: number, dim: number) {
    const { gone, jaw } = f;
    const turn = p.a + gone * gone * 5;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const k = p.r * Math.max(0.01, 1 - gone * 0.42);
    const hot = f.hurt * 0.5;
    y0 += 1.5 * gone + 7 * gone * gone;
    if (gone > 2.3) return;
    const rage = f.rage ? 1 : 0;
    const walk = t * (5 + 3 * rage);
    const pace = Math.min(1, Math.hypot(p.vx, p.vz) * 0.9);
    const o = (lx: number, ly: number, lz: number, size: number, col: V3, glow: number, sx = 1, sy = 1, sz = 1, kind = 0, yaw = 0) =>
      put(
        orbs,
        x + (lx * c + lz * s) * k,
        y0 + ly * k,
        z + (lz * c - lx * s) * k,
        size * k,
        col[0] + hot * 0.7,
        col[1] + hot * 0.25,
        col[2] + hot * 0.05,
        glow + hot * 0.9,
        sx,
        sy,
        sz,
        kind,
        turn + yaw,
      );
    const bob = Math.sin(walk * 2) * 0.03 * pace;
    o(0, 0.55 + bob, -0.1, 0.92, NIGHT, 0.05, 1, 0.74, 1.06);
    o(0, 0.8 + bob, 0.42, 0.62, [0.21, 0.15, 0.42], 0.07, 1.06, 0.9, 0.86);
    for (let i = 0; i < 17; i++) {
      const a = -0.55 + (i / 16) * (Math.PI + 1.1);
      const w = 1 + 0.09 * Math.sin(t * 7 + i * 1.7);
      const far = 0.8 + (i & 1) * 0.07;
      o(Math.cos(a) * far, 0.74 + Math.sin(a) * 0.66 + bob, 0.12 - (i & 1) * 0.16, 0.235 * w, i & 1 ? TEAL : PLUM, 0.05 + 0.05 * rage);
    }
    for (const e of [-1, 1]) {
      o(e * 0.27, 1.02 + bob, 0.86, 0.2, BONE, 0.16, 1, 1.05, 0.9, 2);
      o(e * 0.27 + f.look * 0.05, 1.01 + bob, 1.015, 0.092, rage ? [1, 0.1, 0.02] : [1, 0.42, 0.05], dim < 1 ? 5 : 2.4 + rage * 2.6, 1, 1.25, 0.6, 2);
      o(e * 0.29, 1.25 + bob + 0.02 * Math.sin(t * 9), 0.84, 0.15, BRASS, 0.14, 1.75, 0.62, 0.7, 0, e * 0.5);
      o(e * 0.6, 1.3 + bob, 0.3, 0.15, NIGHT, 0.04, 0.8, 1.6, 0.6);
      for (const [q, h] of [
        [0.6, 0],
        [-0.62, 1],
      ]) {
        const st = Math.sin(walk + h * Math.PI + (e > 0 ? Math.PI : 0));
        o(e * 0.6, 0.17 + Math.max(0, st) * 0.13 * pace, q + st * 0.13 * pace, 0.21, TEAL, 0.03, 1, 0.8, 1.3);
      }
      o(e * 0.13, 0.62 - jaw * 0.02 + bob, 1.08, 0.062, BONE, 0.35, 0.8, 1.7, 0.7, 2);
      o(e * 0.31, 0.63 + bob, 0.99, 0.055, BONE, 0.35, 0.8, 1.5, 0.7, 2);
    }
    o(0, 0.86 + bob, 1.04, 0.13, [0.62, 0.1, 0.08], 0.12, 1.3, 0.85, 0.9, 2);
    o(0, 0.51 - jaw * 0.05 + bob, 0.86, 0.27, [0.3, 0.01, 0.01], 0.25 + jaw * 0.9, 1.45, 0.38 + jaw * 0.55, 0.62);
    o(0, 0.32 - jaw * 0.13 + bob, 0.8, 0.27, [0.17, 0.12, 0.33], 0.04, 1.6, 0.42, 0.9);
    for (let i = 0; i < 5; i++) o(0, 1.42 + i * 0.145 + bob, 0.44 - i * i * 0.022, 0.155 - i * 0.024, BRASS, 0.16, 1, 1.15, 1, 2); // one horn
    for (let i = 0; i < 3; i++) o(0, 1.24 - i * 0.07 + bob, -0.18 - i * 0.3, 0.17, i & 1 ? PLUM : TEAL, 0.07);
    const wag = Math.sin(t * 6);
    for (let i = 0; i < 5; i++)
      o(wag * 0.07 * i * i * 0.6, 0.72 + 0.1 * i, -0.98 - 0.11 * i, i < 4 ? 0.1 : 0.23, i < 4 ? NIGHT : BONE, i < 4 ? 0.04 : 0.14);
  }
  const ELEMENT = [
    [1, 0.8, 0.42],
    [0.3, 1, 0.34],
    [0.2, 0.5, 1],
    [1, 0.26, 0.06],
    [0.88, 0.52, 0.2],
  ];
  const NOINK = [0, 0, 0, 0];

  // ---------- one frame
  function draw(v: Look) {
    if (!S || gl.isContextLost()) return;
    const { g, cam, time, lag, me, seat, dim, roar } = v;
    const { main, smooth, refl, bloom } = S;
    const wide = S.w;
    const high = S.h;
    const duo = v.view === "duo";
    const side = v.view === "side";
    const Z = g.size;
    const R = Z.R;
    const n = g.n;
    const thin = 1 / Math.sqrt(0.55 + 0.45 * n);
    const asp = wide / high;
    const proj = persp(cam.fov, asp, 0.5, 160);
    const view = look(cam.eye, cam.at, cam.up);
    if (cam.roll) {
      const c = Math.cos(cam.roll);
      const s = Math.sin(cam.roll);
      for (let i = 0; i < 4; i++) {
        const a = view[i * 4];
        const b = view[i * 4 + 1];
        view[i * 4] = a * c - b * s;
        view[i * 4 + 1] = a * s + b * c;
      }
    }
    const VP = mul(proj, view);
    const VM = mul(mul(above(proj, view), view), MIRROR);
    const flick = [0.92 + 0.08 * Math.sin(time * 11) * Math.sin(time * 7.3), 0.92 + 0.08 * Math.sin(time * 12.7 + 2) * Math.sin(time * 6.1)];
    const yaw = cam.yaw || 0;
    const spin = side ? mul(place(0, 0, 0, yaw), place(0, 0, 5.4)) : place(0, 0, 0, yaw);
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const eyeL = [cy * cam.eye[0] + sy * cam.eye[2], cam.eye[1], cy * cam.eye[2] - sy * cam.eye[0]];
    const studs = Math.min(0.86, 5.6 / Math.max(1, v.win));
    shared = {
      uScore: v.score ? [v.score[0], v.score[1], v.win, studs] : NOINK,
      uTime: time,
      uFlash: v.flash,
      uNoise: noise,
      uEye: cam.eye,
      uLight: light.tex,
      uWay: way.tex,
      uRoar: [roar[0] * flick[0], roar[1] * flick[1]],
      uDim: dim,
    };

    // what is where
    for (const s of [beads, lamps, splats, trails, streaks, fires, orbs]) s.live!.n = 0;
    const at = (o: Bead | Puck, e?: number[]) => [o.x + o.vx * lag + (e ? e[0] : 0), o.z + o.vz * lag + (e ? e[1] : 0)];
    // (among others on my side, mine have a bright rim: alone I know which ones are mine)
    const rim = n > 1 ? 1 : 0;
    const soon = (k: number) => 1 - Math.exp(-v.dt * k);
    const lying: Seen[][] = [[], []];
    for (const b of g.beads as Seen[]) {
      if (b.on === LYING) lying[b.side].push(b);
      if (b.on !== LANE) {
        b.px = undefined;
        continue;
      }
      const up = b.air > 0 ? b.air : 0;
      const [x, z] = up ? [b.x, b.z] : at(b, v.err?.[b.id]);
      const y = up ? R + 26 * up * up + 5 * up : R;
      const s = b.by;
      b.hue = s;
      b.was = LANE;
      put(beads, x, y, z, R, b.T * 1.06, s, b.man === me ? rim : 0);
      const k = b.T * b.T;
      if (!up) put(splats, x, z, (3.0 + 1.9 * k) * (0.55 + 0.45 * Z.k), 0, ...FIRE[s].map((c) => c * (0.1 + 0.86 * k) * thin), 0);
      put(splats, x, z, 0.34 * (0.4 + 0.6 * Z.k), 1, 0, 0, 0, 0.75 * (1 - k));
      if (!up && b.px !== undefined && Math.hypot(x - b.px, z - b.pz!) < 3)
        put(trails, b.px, b.pz!, x, z, R * 0.95, b.T * (0.72 + 0.28 * thin), s);
      b.px = up ? undefined : x;
      b.pz = z;
    }
    // in the fire they lie beside one another (the table only knows whose foot they roll to), and take on its colour
    for (const s of [0, 1]) {
      const e = s ? -1 : 1;
      const heap = lying[s];
      for (const b of heap) {
        if (b.was !== LYING || b.sx === undefined) {
          b.sx = b.x;
          b.sz = b.z;
          b.sy = b.was === LANE ? R : -0.24 + R * 0.55;
        }
        b.was = LYING;
        b.sx += (b.x - b.sx) * soon(9);
        b.sz! += (b.z - b.sz!) * soon(7);
        b.sy! += (-0.24 + R * 0.55 - b.sy!) * soon(16);
        b.hue = (b.hue ?? s) + (s - (b.hue ?? s)) * soon(5);
      }
      const far = 2.02 * R;
      for (let turn = 0; turn < 2; turn++)
        for (let i = 0; i < heap.length; i++) {
          const a = heap[i];
          for (let j = i + 1; j < heap.length; j++) {
            const b = heap[j];
            let dx = b.sx! - a.sx!;
            let dz = b.sz! - a.sz!;
            const d2 = dx * dx + dz * dz;
            if (d2 >= far * far) continue;
            let d = Math.sqrt(d2);
            if (d < 0.02) {
              dx = Math.cos(a.id * 2.4 + b.id);
              dz = Math.sin(a.id * 2.4 + b.id);
              d = 1;
            }
            const k = ((far - Math.min(d, far)) * 0.5) / d;
            a.sx! -= dx * k;
            a.sz! -= dz * k;
            b.sx! += dx * k;
            b.sz! += dz * k;
          }
          a.sx = Math.min(G - R, Math.max(R - G, a.sx!));
          a.sz = e * Math.min(L + TROUGH - R * 1.05, Math.max(L + R * 0.8, e * a.sz!));
        }
      for (const b of heap) {
        put(beads, b.sx!, b.sy!, b.sz!, R, b.T * 1.06, b.hue!, b.to === me ? rim * 0.7 : 0);
        put(splats, b.sx!, b.sz!, 0.4 * Z.k, 1, 0, 0, 0, 0.7 * (1 - b.T));
      }
    }
    // loaded beads wait on the rail behind their spout, half of them on either side, and the row moves up as they are fired,
    // one side and then the other: a bead never changes sides. In a crowd the rows turn back on themselves.
    const half = n === 1 ? 6 : Math.max(2, Math.min(3, Math.floor((Z.gap * 0.96) / (4.2 * R))));
    const sp1 = n === 1 ? 0.5 : 2.12 * R;
    for (const m of g.men) {
      const e = m.s ? -1 : 1;
      const c = m.load.length;
      const z0 = e * (L + TROUGH + (n === 1 ? 0.31 : 0.2));
      for (let i = 0; i < c; i++) {
        const q = c - 1 - i;
        const b = g.beads[m.load[q]] as Seen;
        const j = i >> 1;
        const row = Math.floor(j / half);
        const col = row & 1 ? half - 1 - (j % half) : j % half;
        const tx = m.x + (q & 1 ? 1 : -1) * (0.5 + col) * sp1;
        const ty = HIGH + R * 0.72;
        const tz = z0 + e * row * 2.1 * R;
        if (b.was === LYING && b.sx !== undefined) {
          // out of the fire and into its row, one after another
          b.go = -0.09 * i;
          b.fx = b.sx;
          b.fy = b.sy;
          b.fz = b.sz;
        } else if (b.was !== LOAD || b.wm !== m.i || b.sx === undefined) {
          b.go = 1;
          b.sx = tx;
          b.sy = ty;
          b.sz = tz;
        }
        b.was = LOAD;
        b.wm = m.i;
        if (b.go! < 1) {
          b.go = Math.min(1, b.go! + v.dt * 4.6);
          const k = Math.max(0, b.go);
          const u = k * k * (3 - 2 * k);
          b.sx = mix(b.fx!, tx, u);
          b.sy = mix(b.fy!, ty, u) + Math.sin(k * Math.PI) * (0.5 + 0.35 * Z.k);
          b.sz = mix(b.fz!, tz, u);
        } else {
          b.sx! += (tx - b.sx!) * soon(20);
          b.sy = ty;
          b.sz! += (tz - b.sz!) * soon(20);
        }
        b.hue = m.s;
        put(beads, b.sx!, b.sy!, b.sz!, R * 0.94, b.T * 1.02, m.s, m.i === me ? rim * 0.7 : 0);
        if (i < 7 && (n < 3 || !(i & 1))) put(splats, b.sx!, z0, 1.1, 0, ...FIRE[m.s].map((f) => f * 0.2 * b.T * b.T * thin), 0);
      }
      const lit = v.muzzle[m.i];
      if (lit > 0.03) {
        const d = e * -1;
        put(
          splats,
          m.x + Math.sin(m.aim) * 1.1 * Z.k,
          e * (L + 0.75) + d * Math.cos(m.aim) * 1.1 * Z.k,
          3.6 * (0.45 + 0.55 * Z.k),
          0,
          ...FIRE[m.s].map((q) => q * lit * 0.62 * thin),
          0,
        );
      }
    }
    for (const s of [0, 1]) {
      const e = s ? -1 : 1;
      const near = side ? 0.5 : s === seat ? 0 : 1;
      put(splats, 0, e * (L + 0.95), 9.5, 0, ...FIRE[s].map((c) => c * 1.35 * roar[s] * flick[s]), 0);
      for (const x of [-2.5, 2.5]) put(splats, x, e * (L + 0.8), 4.6, 0, ...FIRE[s].map((c) => c * 0.75 * roar[s] * flick[s]), 0);
      if (duo) continue;
      // (thin and lower over my own fire, so that I see what lies in it)
      const tall = mix(1.15, 1.7, near) * (0.75 + 0.25 * Math.min(2.4, roar[s]));
      for (let i = 0; i < TONGUES; i++) {
        const u = (i + 0.5) / TONGUES;
        const beat = 0.62 + 0.38 * Math.sin(time * (2.1 + (i % 5) * 0.43) + i * 2.6) * Math.sin(time * (1.3 + (i % 3) * 0.37) + i);
        put(
          fires,
          (u * 2 - 1) * (G - 0.35) + Math.sin(i * 7.1) * 0.22,
          e * (L + 0.42 + TROUGH * 0.62 * ((i * 0.618 + 0.1) % 1)),
          tall * (0.66 + 0.5 * beat),
          (0.72 + 0.28 * Math.sin(i * 3.7)) * mix(0.5, 1, near),
          s,
          Math.min(2.2, roar[s]) * (0.35 + 0.65 * beat) * mix(0.85, 1, near),
          i * 0.731 + s * 3.3,
        );
      }
    }
    for (const b of g.beads as Seen[]) if (b.on > LYING) b.was = b.on;
    g.pucks.forEach((p, i) => {
      if (p.out >= 0) return;
      const [x, z] = at(p, v.perr?.[i]);
      const up = p.air > 0 ? p.air / 0.42 : 0;
      put(
        splats,
        x,
        z,
        (p.r || p.h * 1.22) + 0.34 * (p.r > 1.2 ? 1.2 : 1) + up * 1.5,
        1,
        0,
        0,
        0,
        (p.lock ? 0.4 : 0.95) * (1 - Math.min(1, up) * 0.8),
      );
      if (p.heat > 0.05 && p.kind !== BEAST)
        put(splats, x, z, 3.2, 0, ...FIRE[p.tint > 0 ? 1 : 0].map((c) => c * p.heat * 0.9 * (p.lock ? 0.5 : 1)), 0);
      if (p.lock) put(splats, x, z, 2.6, 0, ...ELEMENT[p.kind - METAL].map((c) => c * 0.75), 0);
      if (p.kind === BEAST) {
        beast(p, x, z, up * up * 5, v.beast, time, dim);
        put(splats, x + Math.sin(p.a) * 2, z + Math.cos(p.a) * 2, 2.6, 0, 0.55 * (1 + g.rage), 0.16, 0.03, 0);
      }
    });
    g.lamps.forEach((l, i) => {
      const k = v.lampFx[i];
      const j = l.own === 1;
      const bob = 0.29 + 0.1 * k;
      const col = l.own < 0 ? [0.3, 0.07, 0.04] : j ? [0.03, 0.56, 0.45] : [1, 0.4, 0.075];
      const e = l.own < 0 ? 0.55 : 0.8 + 1.1 * l.h + 1.6 * k;
      put(
        orbs,
        l.x,
        bob,
        l.z,
        0.3 * (1 + 0.28 * k),
        ...col,
        e * (0.94 + 0.06 * Math.sin(time * 5 + i * 2)),
        j ? 0.86 : 1.06,
        j ? 1.22 : 0.96,
        j ? 0.86 : 1.06,
        1,
        i,
      );
      put(splats, l.x, l.z, 0.5, 1, 0, 0, 0, 0.8);
      if (l.own >= 0) put(splats, l.x, l.z, 2.3 + 1.2 * k, 0, ...FIRE[l.own].map((c) => c * (0.2 + 0.34 * l.h + 0.9 * k)), 0);
    });
    if (v.score)
      for (const s of [0, 1])
        for (let i = 0; i < Math.min(v.win, v.score[s]); i++)
          for (const e of [-1, 1]) put(splats, e * (W - 0.1), (s ? -1 : 1) * (0.75 + i * studs), 1.7, 0, ...FIRE[s].map((c) => c * 0.2), 0);
    for (const f of v.lights) put(splats, f.x, f.z, f.r, 0, f.c[0], f.c[1], f.c[2], 0);
    LAMPS.forEach((l, i) => {
      if (side && i < 2) return; // (the name of the game stands before that one)
      put(lamps, l[0] + Math.sin(time * 0.9 + l[0]) * 0.08, l[1], l[2], l[3], 0.85 + 0.15 * Math.sin(time * 2.1 + l[0] * 3), 0, 0);
    });
    const sp = v.sparks;
    const l = streaks.live!;
    l.n = Math.min(sp.n, NS);
    for (let i = 0, k = 0; i < l.n; i++) {
      l.data[k++] = sp.x[i];
      l.data[k++] = sp.y[i];
      l.data[k++] = sp.z[i];
      l.data[k++] = sp.vx[i];
      l.data[k++] = sp.vy[i];
      l.data[k++] = sp.vz[i];
      l.data[k++] = sp.T[i];
      l.data[k++] = sp.size[i];
      l.data[k++] = sp.side[i];
    }
    for (const h of sp.burns) put(trails, h[0], h[1], h[0], h[1], h[2], h[3], h[4]);
    sp.burns.length = 0;
    for (const s of [beads, lamps, splats, trails, streaks, fires, orbs]) send(s);

    // the stone remembers: heat fades, spreads a little, and takes new trails
    depth(false, false);
    blend();
    into(heat[1]);
    use(P.decay, { uMap: heat[0].tex, uDt: v.dt });
    paint(full);
    blend("max");
    use(P.trail);
    paint(trails);
    heat.reverse();
    into(light, true);
    blend("add");
    use(P.splat);
    paint(splats);
    blend();
    into(way);
    use(P.way);
    paint(full);

    const things = (vp: M4) => {
      depth(true, true);
      blend();
      use(P.solid, { uVP: vp, uM: place(0, 0, 0), uKind: 0, uPic: fret, uInk: NOINK });
      paint(rails);
      g.pucks.forEach((p, i) => {
        if (p.out >= 0 || p.kind === BEAST) return;
        const [x, z] = at(p, v.perr?.[i]);
        const up = p.air > 0 ? p.air / 0.42 : 0;
        const [form, size] = pucks[p.kind];
        const el = p.kind >= METAL && p.kind < METAL + 5;
        use(P.solid, {
          uVP: vp,
          uM: place(x, up * up * 7 - (p.lock ? 0.16 : 0), z, p.a + yaw, (p.r || p.h) / size),
          uKind: 1,
          uPic: relief[p.kind],
          uHeat: p.heat,
          uTint: p.tint,
          uMat: p.kind === STONE ? 1 : p.kind === ICE ? 2 : 0,
          uInk: el ? [...ELEMENT[p.kind - METAL].map((c) => c * (p.lock ? 2.6 : 0.95)), 1] : NOINK,
        });
        paint(form);
      });
      for (const s of g.men) {
        const b = g.beads[s.load[s.load.length - 1]];
        const dip = s.scoop > 0 ? Math.sin((s.scoop / 0.32) * Math.PI) : 0;
        const c = Math.cos(dip * 0.62);
        const q = Math.sin(dip * 0.62);
        const T = new Float32Array([1, 0, 0, 0, 0, c, q, 0, 0, -q, c, 0, 0, 0, 0, 1]);
        use(P.solid, { uVP: vp, uM: mul(spout(s, Z.k), T), uKind: 2, uHeat: b ? b.T : 0, uSide: s.s, uPic: fret, uInk: NOINK });
        paint(barrel);
      }
      if (orbs.live!.n) {
        use(P.orb, { uVP: vp });
        paint(orbs);
      }
      use(P.ball, { uVP: vp, uShape: [1, 1, 1], uLamp: 0 });
      paint(beads);
      if (!duo) {
        use(P.ball, { uVP: mul(vp, spin), uEye: eyeL, uShape: [1, 1.12, 1], uLamp: 1 });
        paint(lamps);
      }
    };
    const glows = (vp: M4, mirror: number, w: number, h: number) => {
      depth(true, false);
      blend("add");
      if (!duo) {
        use(P.flame, { uVP: vp });
        paint(fires);
      }
      use(P.streak, { uVP: vp, uMirror: mirror, uPx: [2 / w, 2 / h], uScale: (h / 2) * proj[5], uTail: v.tail, uThin: Math.max(0.55, h / 1500) });
      paint(streaks);
    };

    into(refl, true);
    things(VM);
    glows(VM, 1, refl.w, refl.h);
    gl.bindTexture(gl.TEXTURE_2D, refl.tex);
    gl.generateMipmap(gl.TEXTURE_2D);

    // from the front to the back: what the table hides of the ground and the sky is never worked out
    into(smooth ?? main, true);
    things(VP);
    use(P.pool, { uVP: VP });
    paint(pools);
    use(P.floor, { uVP: VP, uStone: stone, uHeat: heat[0].tex, uRefl: refl.tex, uRes: [wide, high], uGain: duo ? 3.4 : 2.5 });
    paint(floor);
    use(P.ground, { uVP: VP, uA: FIRE[0].map((c) => c * roar[0]), uB: FIRE[1].map((c) => c * roar[1]) });
    paint(ground);
    const ty = Math.tan(cam.fov / 2);
    const row = (i: number) => [view[i], view[4 + i], view[8 + i]];
    use(P.sky, { uX: row(0).map((c) => c * ty * asp), uY: row(1).map((c) => c * ty), uZ: row(2) });
    paint(full);
    if (!duo) {
      const back = mul(VP, spin);
      const far = side ? 0.5 : 1;
      blend("over");
      const warm = [0, 1, 2].map(
        (i) =>
          0.07 * (FIRE[1 - seat][i] * roar[1 - seat] * far + FIRE[seat][i] * roar[seat] * (1 - far)) + v.flash[i] * 1.5 + [0.26, 0.085, 0.034][i],
      );
      use(P.strip, {
        uVP: back,
        uPic: roofs,
        uRim: warm.map((c) => c * 0.25),
        uTone: [0.0045, 0.005, 0.015],
        uDot: [0.34, 0.15, 0.045],
        uShift: 0,
        uJump: 0,
      });
      paint(town);
      [
        [0.008, 0.0075, 0.019, 0.21, 0.8, 1],
        [0.0055, 0.0052, 0.013, 0.47, 1, 0.9],
        [0.0028, 0.0028, 0.0075, 0.63, 1.5, 0.75],
      ].forEach(([r, gg, bb, shift, edge, jump], i) => {
        if (i === 2 && v.clear) return;
        use(P.strip, {
          uVP: back,
          uPic: people,
          uRim: warm.map((c) => c * edge),
          uTone: [r, gg, bb],
          uDot: [0.24, 0.32, 0.5].map((c) => c * (0.7 + 0.3 * edge)),
          uShift: shift,
          uJump: v.cheer * jump,
        });
        paint(crowd[i]);
      });
      blend();
    }
    if (g.sockets.length || me >= 0) {
      depth(true, false);
      blend("add");
      g.sockets.forEach((q, i) => {
        const p = g.pucks[i];
        const c = ELEMENT[i];
        const k = p.lock ? 0.9 : 0.34 + 0.12 * Math.sin(time * 3 + i);
        use(P.decal, { uVP: VP, uAt: [q.x, q.z, 0.98, 0], uPic: home, uInk: [...c, k * 1.6] });
        paint(decal);
        if (!p.lock) {
          use(P.decal, { uVP: VP, uAt: [q.x, q.z, 0.62, 0], uPic: relief[METAL + i], uInk: [...c, k * 0.7] });
          paint(decal);
        }
      });
      if (me >= 0 && n > 1) {
        const m = g.men[me];
        const e = m.s ? -1 : 1;
        use(P.decal, {
          uVP: VP,
          uAt: [m.x, e * (L - 0.5), 0.62 * (0.4 + 0.6 * Z.k), 0],
          uPic: mineMark,
          uInk: [1, 0.96, 0.85, 0.42 + 0.1 * Math.sin(time * 4)],
        });
        paint(decal);
      }
    }
    if (v.guide.some((k) => k > 0.01)) {
      depth(true, false);
      blend("add");
      g.men.forEach((m, i) => {
        const k = v.guide[i] ?? 0;
        if (k <= 0.01) return;
        const e = m.s ? -1 : 1;
        use(P.guide, {
          uVP: VP,
          uAt: [m.x, e * (L + 0.75), Math.sin(m.aim), -e * Math.cos(m.aim)],
          uLine: [1.25 * (0.35 + 0.65 * Z.k), 1.25 + 7 * Z.k, 0.075 * (0.5 + 0.5 * Z.k), 0],
          uInk: [...(m.s ? [0.12, 0.95, 0.78] : [1, 0.52, 0.12]), 0.8 * k],
        });
        paint(decal);
      });
    }
    glows(VP, 0, wide, high);
    depth(false, false);
    blend("over");
    for (const w of v.words)
      if (w.fade > 0.003) {
        const t = word(w.lines, w.font, w.gap);
        use(P.word, {
          uPic: t.tex,
          uRect: [w.x, w.y, w.turn ? -w.w : w.w, ((w.turn ? -w.w : w.w) * asp * t.h) / t.w],
          uAge: w.age,
          uSpan: w.span ?? 0.9,
          uFade: w.fade,
          uAspect: (t.w / t.h) * 1.2,
          uSide: w.side || 0,
          uHold: w.hold ?? 0.5,
        });
        paint(full);
      }

    // bloom, then film
    blend();
    if (smooth) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, smooth.fb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, main.fb);
      gl.blitFramebuffer(0, 0, wide, high, 0, 0, wide, high, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      if (!proved) {
        // (a phone that says it can and can't: the next picture is drawn without)
        proved = true;
        if (gl.getError() !== gl.NO_ERROR && !gl.isContextLost()) {
          samples = 0;
          dropSmooth(smooth);
          drop(main);
          S.smooth = null;
          S.main = target(wide, high, { depth: true, slim: true });
          return;
        }
      }
    }
    let from = main;
    bloom.forEach((b, i) => {
      into(b);
      use(P.down, { uPic: from.tex, uFirst: i ? 0 : 1 });
      paint(full);
      from = b;
    });
    blend("add");
    for (let i = bloom.length - 1; i > 1; i--) {
      into(bloom[i - 1]);
      use(P.up, { uPic: bloom[i].tex, uK: 0.92 });
      paint(full);
    }
    blend();
    into(null);
    const y = (z: number) => {
      const w = VP[7] * 0.4 + VP[11] * z + VP[15];
      return w > 0 ? ((VP[5] * 0.4 + VP[9] * z + VP[13]) / w) * 0.5 + 0.5 : -9;
    };
    const broad = (z: number) => Math.abs((VP[0] * G) / Math.max(0.1, VP[7] * 0.4 + VP[11] * z + VP[15])) * 0.5;
    const e = seat ? -1 : 1;
    use(P.post, {
      uPic: main.tex,
      uBloom: bloom[1].tex,
      uNear: bloom[0].tex,
      uGlow: v.glow,
      uHurt: v.hurt,
      uHaze: duo || side ? 0 : 0.0032,
      uHeatA: [y(e * (L + 0.5)), 0.045, y(-e * (L + 0.6)), 0.03],
      uHeatW: [broad(e * L), broad(-e * L)],
      uRes: [wide, high],
      uWash: v.wash,
    });
    paint(full);
    gl.bindVertexArray(null);
  }
  /** How high words are for their width (and they are cast now, not in the middle of a goal). */
  const wordSize = (lines: string[], font: string, gap?: number) => {
    const t = word(lines, font, gap);
    return t.h / t.w;
  };
  return {
    size,
    draw,
    wordSize,
    /** The table starts anew: the stone forgets. */
    cool() {
      for (const h of heat) into(h, true);
    },
    /** Its memory goes back to the phone at once (an iPhone keeps only a few of these at a time). */
    free() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
