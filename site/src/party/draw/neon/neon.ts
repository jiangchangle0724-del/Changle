import { away2, trace, Tracer } from "./curve";
import { DOWN_F, FULL_V, GLOW_F, INK_F, INK_V, SHOW_F, SPARK_F, SPARK_V, UP_F, WALL_F } from "./glsl";
import type { Ink } from "../Replay";
import { INK_ERASER } from "../../../shared/protocol";

/**
 * 你画我猜's light board: a brick wall at night, and every line drawn on it a neon tube that lights
 * the bricks round it. The wall fills the whole canvas; the drawing lives in a square on it (`place`),
 * with a tube round it that burns down like a fuse.
 *
 * How it is drawn is in glsl.ts. What it looks like right now is `look`: change it, call `wake`, and
 * the board draws itself until things have settled; a board where nothing moves costs nothing.
 */

/** What the board looks like at this moment. */
export type Look = {
  /** how brightly the drawing burns: 0 is cold glass, 1 as it's drawn, 1.6 at its best */
  lit: number;
  /** light running along the lines in the order they were drawn: where it is (0..1), how wide, how bright */
  head: number;
  wide: number;
  gain: number;
  /** the drawing ahead of that light and behind it, as shares of `lit` */
  ahead: number;
  behind: number;
  /** the tube round the board: how much of it is left, how bright (under 0: not there at all), its color, how bright its burning end */
  fuse: number;
  frame: number;
  frameColor: string;
  tip: number;
  /** how much of the light reaches the wall, how much hangs in the air */
  spill: number;
  haze: number;
  /** the room's own light, and the game's color high on the wall */
  room: number;
  gel: string;
  gelLight: number;
};

export const CALM: Look = { lit: 1, head: -1, wide: 0.1, gain: 0, ahead: 1, behind: 1, fuse: 1, frame: 0.42, frameColor: "#ff5fa2", tip: 0, spill: 0.8, haze: 0.15, room: 1, gel: "#ff5fa2", gelLight: 0.036 };

/** Where the board is on the canvas, in css px. */
export type Place = { x: number; y: number; size: number };

type Spark = { x: number; y: number; vx: number; vy: number; born: number; life: number; size: number; bright: number; c: [number, number, number]; heavy: number };

const FLOATS = 9; // a piece: two ends, radius, line, where it starts and ends along the drawing, color
const LINES = 4096; // how many lines the depth can tell apart
const PAD = 22; // css px round the board that belong to its picture: the tube round it lives there (these three times `scale`)
const GAP = 7; // from the board's edge to the middle of that tube
const TUBE = 2.6; // its radius
const HOT = 256; // seconds a line's age is told over
const LEVELS = 7;

const hex = (c: string): [number, number, number] => {
  const n = parseInt(c.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const linear = (c: string) => hex(c).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
/** a color as strong as it gets: neon has no dull shades */
const pure = (c: string) => {
  const l = linear(c);
  const m = Math.max(...l, 1e-3);
  return l.map((v) => v / m) as [number, number, number];
};

type Target = { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number };
type Program = { p: WebGLProgram; u: (name: string) => WebGLUniformLocation | null };

export class Neon {
  look: Look = { ...CALM };
  /** called before each picture, with the time (performance.now()): move `look` here. True: keep going. */
  tick: ((now: number) => boolean) | null = null;
  /** called first of all before each picture: where is the board now? */
  before: (() => void) | null = null;

  private gl: WebGL2RenderingContext;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private quality = 1;
  private scale = 1;
  private at: Place = { x: 0, y: 0, size: 100 };
  private raf = 0;
  private until = 0;
  private last = 0;
  private slow = 0;
  private seen = 0;
  /** how long a picture took before it was made smaller (ms; 0: it hasn't been), and whether that is settled */
  private wasSlow = 0;
  private settled = false;
  private gone = false;

  // the drawing: whole lines, and the pieces they are drawn from
  private lines: Ink[] = [];
  private data = new Float32Array(FLOATS * 4096);
  private bits = new Uint32Array(this.data.buffer);
  private count = 0; // pieces in `data` (the frame's first)
  private framed = 0; // how many of them are the frame's
  private sent = 0; // pieces already on the card
  private inked = 0; // pieces already in the picture
  private live: { ink: { c: string; w: number; p: number[] }; t: Tracer; done: number } | null = null;
  private epoch = performance.now();
  private ordered = false; // pieces carry their place in the drawing (a show), not when they were drawn

  private sparks: Spark[] = [];

  private prog!: Record<"wall" | "ink" | "glow" | "down" | "up" | "show" | "spark", Program>;
  private buf!: WebGLBuffer;
  private vao!: WebGLVertexArrayObject;
  private sparkBuf!: WebGLBuffer;
  private sparkVao!: WebGLVertexArrayObject;
  private none!: WebGLVertexArrayObject;
  private wall: Target | null = null;
  private ink: { c0: WebGLTexture; c1: WebGLTexture; z: WebGLRenderbuffer; fb: WebGLFramebuffer; size: number } | null = null;
  private down: Target[] = [];
  private up: Target[] = [];
  private float = false;

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("no webgl2");
    this.gl = gl;
    this.setup();
    canvas.addEventListener("webglcontextlost", this.onLost);
    canvas.addEventListener("webglcontextrestored", this.onBack);
  }

  private onLost = (e: Event) => {
    e.preventDefault();
    this.gone = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  };
  private onBack = () => {
    this.gone = false;
    this.setup();
    this.sizeUp();
    this.wake();
  };

  /* ---------------------------------------------------------------- the card */

  private setup() {
    const gl = this.gl;
    this.float = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
    const make = (vs: string, fs: string, attribs?: string[]): Program => {
      const p = gl.createProgram()!;
      for (const [type, src] of [
        [gl.VERTEX_SHADER, vs],
        [gl.FRAGMENT_SHADER, fs],
      ] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        gl.attachShader(p, s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      }
      attribs?.forEach((a, i) => gl.bindAttribLocation(p, i, a));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? "link");
      const known = new Map<string, WebGLUniformLocation | null>();
      return {
        p,
        u: (name) => {
          if (!known.has(name)) known.set(name, gl.getUniformLocation(p, name));
          return known.get(name)!;
        },
      };
    };
    const piece = ["aLine", "aMore", "aColor"];
    this.prog = {
      wall: make(FULL_V, WALL_F),
      ink: make(INK_V, INK_F, piece),
      glow: make(FULL_V, GLOW_F),
      down: make(FULL_V, DOWN_F),
      up: make(FULL_V, UP_F),
      show: make(FULL_V, SHOW_F),
      spark: make(SPARK_V, SPARK_F, piece),
    };
    const pieces = (): [WebGLBuffer, WebGLVertexArrayObject] => {
      const b = gl.createBuffer()!;
      const v = gl.createVertexArray()!;
      gl.bindVertexArray(v);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      for (let i = 0; i < 3; i++) {
        gl.enableVertexAttribArray(i);
        if (i < 2) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
        else gl.vertexAttribPointer(i, 4, gl.UNSIGNED_BYTE, true, FLOATS * 4, 32);
        gl.vertexAttribDivisor(i, 1);
      }
      return [b, v];
    };
    [this.buf, this.vao] = pieces();
    [this.sparkBuf, this.sparkVao] = pieces();
    this.none = gl.createVertexArray()!;
    this.sent = 0;
    this.inked = 0;
    this.wall = null;
    this.ink = null;
    this.down = [];
    this.up = [];
  }

  private texture(w: number, h: number, half: boolean, smooth = true) {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (half && this.float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  private target(w: number, h: number, half: boolean): Target {
    const gl = this.gl;
    const tex = this.texture(w, h, half);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  }

  private drop(t: Target | null | undefined) {
    if (!t) return;
    this.gl.deleteTexture(t.tex);
    this.gl.deleteFramebuffer(t.fb);
  }

  /* ---------------------------------------------------------------- size and place */

  /** The canvas is this big (css px); `scale` makes the bricks, the tube round the board and the sparks bigger (a television). */
  resize(w: number, h: number, dpr = Math.min(2, window.devicePixelRatio || 1), scale = 1) {
    if (w === this.w && h === this.h && dpr === this.dpr && scale === this.scale) return;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.scale = scale;
    this.sizeUp();
    this.wake();
  }

  private get px() {
    return this.dpr * this.quality;
  }
  private get pad() {
    return PAD * this.scale;
  }

  private sizeUp() {
    if (this.gone || !this.w || !this.h) return;
    const gl = this.gl;
    const W = (this.canvas.width = Math.max(4, Math.round(this.w * this.px)));
    const H = (this.canvas.height = Math.max(4, Math.round(this.h * this.px)));
    this.drop(this.wall);
    [...this.down, ...this.up].forEach((t) => this.drop(t));
    this.down = [];
    this.up = [];
    for (let i = 0, w = W / 4, h = H / 4; i < LEVELS; i++, w /= 2, h /= 2) {
      const a = Math.max(2, Math.ceil(w));
      const b = Math.max(2, Math.ceil(h));
      this.down.push(this.target(a, b, true));
      if (i < LEVELS - 1) this.up.push(this.target(a, b, true));
    }
    // the bricks, once
    this.wall = this.target(W, H, false);
    const p = this.prog.wall;
    gl.useProgram(p.p);
    gl.uniform1f(p.u("uFlip"), 1);
    gl.uniform2f(p.u("uRes"), W, H);
    gl.uniform1f(p.u("uPx"), this.px * this.scale);
    this.pass(this.wall);
    this.inkSize();
  }

  /** The board's square on the canvas. */
  place(at: Place) {
    const size = Math.max(40, at.size);
    const moved = at.x !== this.at.x || at.y !== this.at.y;
    if (size === this.at.size && this.ink) {
      this.at = { ...at, size };
      if (moved) this.wake();
      return;
    }
    this.at = { x: at.x, y: at.y, size };
    this.inkSize();
    this.wake();
  }

  private inkSize() {
    if (this.gone || !this.w) return;
    const gl = this.gl;
    const size = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE) as number, Math.round((this.at.size + 2 * this.pad) * this.px));
    if (this.ink?.size !== size) {
      if (this.ink) {
        gl.deleteTexture(this.ink.c0);
        gl.deleteTexture(this.ink.c1);
        gl.deleteRenderbuffer(this.ink.z);
        gl.deleteFramebuffer(this.ink.fb);
      }
      const c0 = this.texture(size, size, false);
      const c1 = this.texture(size, size, false, false);
      const z = gl.createRenderbuffer()!;
      gl.bindRenderbuffer(gl.RENDERBUFFER, z);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, size, size);
      const fb = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c0, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, c1, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      this.ink = { c0, c1, z, fb, size };
    }
    this.rebuild();
  }

  /* ---------------------------------------------------------------- the drawing */

  private room(n: number) {
    if ((this.count + n) * FLOATS <= this.data.length) return;
    const bigger = new Float32Array(Math.max(this.data.length * 2, (this.count + n) * FLOATS));
    bigger.set(this.data.subarray(0, this.count * FLOATS));
    this.data = bigger;
    this.bits = new Uint32Array(bigger.buffer);
    this.sent = 0;
  }

  private add(x0: number, y0: number, x1: number, y1: number, r: number, line: number, t0: number, t1: number, color: number) {
    const i = this.count++ * FLOATS;
    const d = this.data;
    d[i] = x0;
    d[i + 1] = y0;
    d[i + 2] = x1;
    d[i + 3] = y1;
    d[i + 4] = r;
    d[i + 5] = line;
    d[i + 6] = t0;
    d[i + 7] = t1;
    this.bits[i + 8] = color;
  }

  /** A color as four bytes; `kind` 255 is the tube round the board. */
  private packed(c: string, kind = 0) {
    const [r, g, b] = hex(c);
    return ((kind << 24) | (Math.round(b * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(r * 255)) >>> 0;
  }

  /** Every piece again: the tube round the board, then the lines, with what the eraser took off gone. */
  private rebuild() {
    this.count = 0;
    this.sent = 0;
    this.inked = 0;
    // the tube: round the board from the top middle, clockwise
    const s = this.at.size;
    const g = (GAP * this.scale) / s;
    const c = (20 * this.scale) / s;
    const round: number[] = [0.5, -g];
    const corner = (cx: number, cy: number, from: number) => {
      for (let i = 0; i <= 10; i++) {
        const a = from + (Math.PI / 2) * (i / 10);
        round.push(cx + Math.cos(a) * c, cy + Math.sin(a) * c);
      }
    };
    corner(1 + g - c, -g + c, -Math.PI / 2);
    corner(1 + g - c, 1 + g - c, 0);
    corner(-g + c, 1 + g - c, Math.PI / 2);
    corner(-g + c, -g + c, Math.PI);
    round.push(0.5, -g);
    let whole = 0;
    for (let i = 2; i < round.length; i += 2) whole += Math.hypot(round[i] - round[i - 2], round[i + 1] - round[i - 1]);
    this.room(round.length);
    for (let i = 2, along = 0; i < round.length; i += 2) {
      const l = Math.hypot(round[i] - round[i - 2], round[i + 1] - round[i - 1]);
      this.add(round[i - 2], round[i - 1], round[i], round[i + 1], (TUBE * this.scale) / s, 0, along / whole, (along + l) / whole, this.packed("#ffffff", 255));
      along += l;
    }
    this.framed = this.count;
    // the lines
    const traced = this.lines.map((l) => trace(l.p));
    const lengths = traced.map((v) => {
      let n = 0.02; // (a dot takes a moment too)
      for (let i = 2; i < v.length; i += 2) n += Math.hypot(v[i] - v[i - 2], v[i + 1] - v[i - 1]);
      return n;
    });
    const total = this.lines.reduce((n, l, i) => n + (l.c === INK_ERASER ? 0 : lengths[i]), 0) || 1;
    let along = 0;
    this.lines.forEach((l, k) => {
      const v = traced[k];
      if (l.c === INK_ERASER) {
        this.cut(v, l.w / 2);
        return;
      }
      const start = along;
      let here = 0;
      this.room(v.length);
      const color = this.packed(l.c);
      const t = (n: number) => (this.ordered ? (start + n) / total : 0);
      if (v.length === 2) this.add(v[0], v[1], v[0], v[1], l.w / 2, k + 1, t(0), t(0), color);
      for (let i = 2; i < v.length; i += 2) {
        const step = Math.hypot(v[i] - v[i - 2], v[i + 1] - v[i - 1]);
        this.add(v[i - 2], v[i - 1], v[i], v[i + 1], l.w / 2, k + 1, t(here), t(here + step), color);
        here += step;
      }
      along += lengths[k];
    });
    // the line under the finger right now, from its first point (the phone turned, or the picture got smaller)
    const live = this.live;
    if (live) {
      live.t = new Tracer();
      for (let i = 0; i + 1 < live.ink.p.length; i += 2) live.t.push(live.ink.p[i], live.ink.p[i + 1]);
      live.done = 1;
      this.dot(live.ink);
      this.grow();
    }
  }

  /** The first touch of a line: a dot, or the eraser's first bite. */
  private dot(ink: { c: string; w: number; p: number[] }) {
    const [x, y] = ink.p;
    if (ink.c === INK_ERASER) this.cut([x, y], ink.w / 2);
    else {
      this.room(1);
      const a = this.age();
      this.add(x, y, x, y, ink.w / 2, this.lines.length + 1, a, a, this.packed(ink.c));
    }
  }

  /** The eraser went this way: pieces whose middle it passed over are gone. */
  private cut(v: readonly number[], r: number) {
    const d = this.data;
    let keep = this.framed;
    let x0 = 9;
    let y0 = 9;
    let x1 = -9;
    let y1 = -9;
    for (let i = 0; i < v.length; i += 2) {
      x0 = Math.min(x0, v[i]);
      x1 = Math.max(x1, v[i]);
      y0 = Math.min(y0, v[i + 1]);
      y1 = Math.max(y1, v[i + 1]);
    }
    for (let i = this.framed; i < this.count; i++) {
      const o = i * FLOATS;
      const mx = (d[o] + d[o + 2]) / 2;
      const my = (d[o + 1] + d[o + 3]) / 2;
      const reach = r + d[o + 4] * 0.4;
      let hit = false;
      if (mx > x0 - reach && mx < x1 + reach && my > y0 - reach && my < y1 + reach) {
        const far = reach * reach;
        if (v.length === 2) hit = away2(mx, my, v[0], v[1], v[0], v[1]) < far;
        for (let j = 2; j < v.length && !hit; j += 2) hit = away2(mx, my, v[j - 2], v[j - 1], v[j], v[j + 1]) < far;
      }
      if (!hit) {
        if (keep !== i) d.copyWithin(keep * FLOATS, o, o + FLOATS);
        keep++;
      }
    }
    if (keep === this.count) return false;
    this.count = keep;
    this.sent = 0;
    this.inked = 0;
    return true;
  }

  /**
   * The whole drawing (after an undo, a new round, a replay's step). `ordered`: light can run along it
   * in the order it was drawn (`look.head`).
   */
  set(lines: readonly Ink[], ordered = false) {
    this.lines = lines.slice(0, LINES - 8);
    this.ordered = ordered;
    this.live = null;
    this.rebuild();
    this.wake();
  }

  private age(now = performance.now()) {
    return Math.min(1, (now - this.epoch) / 1000 / HOT);
  }

  /** A finger went down: a new line starts. */
  begin(c: string, w: number, x: number, y: number) {
    if (this.age() > 0.8 || this.ordered) {
      this.epoch = performance.now();
      this.ordered = false;
      this.rebuild();
    }
    const t = new Tracer();
    t.push(x, y);
    this.live = { ink: { c, w, p: [x, y] }, t, done: 1 };
    this.dot(this.live.ink);
    this.wake();
  }

  /** The finger moved on. */
  extend(points: readonly number[]) {
    const l = this.live;
    if (!l) return;
    for (let i = 0; i + 1 < points.length; i += 2) {
      l.t.push(points[i], points[i + 1]);
      l.ink.p.push(points[i], points[i + 1]);
    }
    this.grow();
    this.wake();
  }

  private grow() {
    const l = this.live!;
    const v = l.t.v;
    const n = v.length >> 1;
    if (n <= l.done) return;
    if (l.ink.c === INK_ERASER) this.cut(v.slice((l.done - 1) * 2), l.ink.w / 2);
    else {
      this.room(n - l.done);
      const a = this.age();
      const color = this.packed(l.ink.c);
      for (let i = l.done; i < n; i++) this.add(v[2 * i - 2], v[2 * i - 1], v[2 * i], v[2 * i + 1], l.ink.w / 2, this.lines.length + 1, a, a, color);
    }
    l.done = n;
  }

  /** The finger lifted: the line stays. */
  finish() {
    const l = this.live;
    if (!l) return;
    l.t.end();
    this.grow();
    this.lines = [...this.lines, l.ink];
    this.live = null;
    this.wake();
  }

  /** The line being drawn, dropped (a second finger made it an undo). */
  cancel() {
    if (!this.live) return;
    this.live = null;
    this.rebuild();
    this.wake();
  }

  /** The line being drawn becomes another one (it was held still and turned into a true circle). */
  reshape(p: readonly number[]) {
    const l = this.live;
    if (!l) return;
    const color = this.packed(l.ink.c);
    const k = this.lines.length + 1;
    // take its own pieces off again
    while (this.count > this.framed && this.data[(this.count - 1) * FLOATS + 5] === k) this.count--;
    this.sent = Math.min(this.sent, this.count);
    this.inked = 0;
    const v = trace(p);
    this.room(v.length);
    const a = this.age();
    for (let i = 2; i < v.length; i += 2) this.add(v[i - 2], v[i - 1], v[i], v[i + 1], l.ink.w / 2, k, a, a, color);
    l.ink.p = [...p];
    const t = new Tracer();
    t.v.push(...v);
    this.live = { ink: l.ink, t, done: v.length >> 1 };
    this.wake();
  }

  /** One spark, from a place on the board (0..1), or anywhere on the canvas in css px. */
  spark(s: { x: number; y: number; vx: number; vy: number; life: number; size?: number; bright?: number; color?: string; heavy?: number; board?: boolean }) {
    if (this.sparks.length > 220) this.sparks.shift();
    const b = this.at;
    this.sparks.push({
      x: s.board ? b.x + s.x * b.size : s.x,
      y: s.board ? b.y + s.y * b.size : s.y,
      vx: s.vx,
      vy: s.vy,
      born: performance.now(),
      life: s.life,
      size: s.size ?? 1.2,
      bright: s.bright ?? 1,
      c: pure(s.color ?? "#ffcf6b"),
      heavy: s.heavy ?? 420,
    });
    this.wake();
  }

  /** Where the frame's burning end is, in css px on the canvas (null: whole, or burnt down). */
  end(): { x: number; y: number } | null {
    const f = this.look.fuse;
    if (f <= 0 || f >= 1) return null;
    for (let i = 0; i < this.framed; i++) {
      const o = i * FLOATS;
      const d = this.data;
      if (d[o + 7] < f) continue;
      const k = (f - d[o + 6]) / Math.max(1e-6, d[o + 7] - d[o + 6]);
      return { x: this.at.x + (d[o] + (d[o + 2] - d[o]) * k) * this.at.size, y: this.at.y + (d[o + 1] + (d[o + 3] - d[o + 1]) * k) * this.at.size };
    }
    return null;
  }

  /* ---------------------------------------------------------------- drawing the picture */

  /** Something changed: draw, and keep drawing for `ms` (ink cools, sparks fall). */
  wake(ms = 700) {
    this.until = Math.max(this.until, performance.now() + ms);
    if (!this.raf && !this.gone) this.raf = requestAnimationFrame(this.loop);
  }

  private loop = (now: number) => {
    this.raf = 0;
    if (this.gone) return;
    const more = this.frame(now);
    if (more || now < this.until) this.raf = requestAnimationFrame(this.loop);
    // a phone that can't keep up gets a smaller picture, not a slower one. If that doesn't help, the
    // phone is only saving its battery (30 pictures a second and no more): the picture is as it was
    const gap = now - this.last;
    this.last = now;
    if (gap > 100 || this.settled) return;
    this.slow += gap;
    if (++this.seen < 50) return;
    const mean = this.slow / this.seen;
    this.seen = 0;
    this.slow = 0;
    if (this.wasSlow && mean > this.wasSlow * 0.85) {
      this.quality = 1;
      this.settled = true;
      this.sizeUp();
    } else if (mean > 23 && this.px > 1) {
      this.wasSlow = mean;
      this.quality = Math.max(1 / this.dpr, this.quality * 0.7);
      this.sizeUp();
    } else this.settled = this.settled || mean < 18;
  };

  private pass(t: Target | null) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null);
    gl.viewport(0, 0, t ? t.w : this.canvas.width, t ? t.h : this.canvas.height);
    gl.bindVertexArray(this.none);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private read(p: Program, name: string, unit: number, tex: WebGLTexture) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(p.u(name), unit);
  }

  /** The new pieces go into the board's picture. */
  private drawInk() {
    const ink = this.ink!;
    if (this.inked === this.count && this.inked) return;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    if (!this.sent) gl.bufferData(gl.ARRAY_BUFFER, this.data, gl.DYNAMIC_DRAW);
    else if (this.sent < this.count) gl.bufferSubData(gl.ARRAY_BUFFER, this.sent * FLOATS * 4, this.data, this.sent * FLOATS, (this.count - this.sent) * FLOATS);
    this.sent = this.count;
    gl.bindFramebuffer(gl.FRAMEBUFFER, ink.fb);
    gl.viewport(0, 0, ink.size, ink.size);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.disable(gl.BLEND);
    if (!this.inked) {
      gl.clearColor(0, 0, 0, 0);
      gl.clearDepth(1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    }
    const p = this.prog.ink;
    gl.useProgram(p.p);
    const px = ink.size / (this.at.size + 2 * this.pad);
    gl.uniform3f(p.u("uMap"), this.at.size * px, this.pad * px, ink.size);
    gl.uniform1f(p.u("uLines"), LINES);
    gl.bindVertexArray(this.vao);
    // (WebGL has no first instance: the pieces are read from where the new ones start)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    const from = this.inked * FLOATS * 4;
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, FLOATS * 4, from);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, FLOATS * 4, from + 16);
    gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, FLOATS * 4, from + 32);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count - this.inked);
    this.inked = this.count;
  }

  /** What GLOW and SHOW both need to know. */
  private burnWith(p: Program, now: number) {
    const gl = this.gl;
    const l = this.look;
    const px = this.px;
    const a = this.at;
    const pad = this.pad;
    // (the board's picture goes on the canvas pixel for pixel; only in the moment before it is redone at
    // a new size is it stretched)
    const want = (a.size + 2 * pad) * px;
    const own = this.ink?.size ?? want;
    const exact = Math.abs(want - own) < 1.5;
    const size = exact ? own : want;
    const corner = (v: number) => (exact ? Math.round((v - pad) * px) : (v - pad) * px);
    gl.uniform2f(p.u("uRes"), this.canvas.width, this.canvas.height);
    gl.uniform1f(p.u("uLit"), l.lit);
    gl.uniform4f(p.u("uRun"), l.head, Math.max(0.001, l.wide), l.gain, 0);
    gl.uniform2f(p.u("uSides"), l.ahead, l.behind);
    gl.uniform2f(p.u("uHot"), this.age(now), this.ordered ? 0 : 0.9 * l.lit);
    gl.uniform4f(p.u("uFuse"), l.fuse, l.frame, l.tip, 0.006);
    gl.uniform3fv(p.u("uFrameC"), pure(l.frameColor));
    gl.uniform4f(p.u("uAt"), corner(a.x), corner(a.y), size, 1 / size);
    const live = this.live;
    const tail = live && live.ink.c !== INK_ERASER ? live.t.tail() : null;
    if (live && tail) {
      const at = (x: number, y: number) => [(a.x + x * a.size) * px, (a.y + y * a.size) * px] as const;
      gl.uniform4f(p.u("uTail"), ...at(tail[0], tail[1]), ...at(tail[2], tail[3]));
      gl.uniform4f(p.u("uTailC"), ...hex(live.ink.c), (live.ink.w / 2) * a.size * px);
    } else gl.uniform4f(p.u("uTailC"), 0, 0, 0, 0);
    this.read(p, "uC0", 0, this.ink!.c0);
    this.read(p, "uC1", 1, this.ink!.c1);
  }

  private drawSparks(now: number, t: Target | null, gain: number) {
    const n = this.sparks.length;
    if (!n) return;
    const gl = this.gl;
    const px = this.px;
    const d = new Float32Array(n * FLOATS);
    const b = new Uint32Array(d.buffer);
    this.sparks.forEach((s, i) => {
      const age = (now - s.born) / 1000;
      const at = (u: number) => [(s.x + s.vx * u) * px, (s.y + s.vy * u + s.heavy * u * u * 0.5) * px];
      const [x, y] = at(Math.max(0, age));
      const [x1, y1] = at(Math.max(0, age - 0.045));
      const o = i * FLOATS;
      const left = Math.max(0, 1 - age / s.life);
      d.set([x, y, x1, y1, s.size * this.scale * px * (0.6 + 0.4 * left), s.bright * left * (0.75 + 0.25 * Math.sin(now * 0.09 + i * 7)), 0, 0], o);
      b[o + 8] = ((Math.round(s.c[2] * 255) << 16) | (Math.round(s.c[1] * 255) << 8) | Math.round(s.c[0] * 255)) >>> 0;
    });
    const p = this.prog.spark;
    gl.useProgram(p.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null);
    gl.viewport(0, 0, t ? t.w : this.canvas.width, t ? t.h : this.canvas.height);
    gl.uniform2f(p.u("uRes"), this.canvas.width, this.canvas.height);
    gl.uniform1f(p.u("uFlip"), t ? 1 : -1);
    gl.uniform1f(p.u("uGain"), gain);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(this.sparkVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sparkBuf);
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STREAM_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.disable(gl.BLEND);
  }

  /** One picture, now. True while something is still moving by itself. */
  frame(now = performance.now()): boolean {
    this.before?.();
    const moving = this.tick?.(now) ?? false;
    if (this.gone || !this.wall || !this.ink || this.gl.isContextLost()) return moving;
    const gl = this.gl;
    const l = this.look;
    this.sparks = this.sparks.filter((s) => now - s.born < s.life * 1000);
    this.drawInk();

    // what gives off light, and that light spread out
    let p = this.prog.glow;
    gl.useProgram(p.p);
    gl.uniform1f(p.u("uFlip"), 1);
    this.burnWith(p, now);
    this.pass(this.down[0]);
    this.drawSparks(now, this.down[0], 2.2);
    p = this.prog.down;
    gl.useProgram(p.p);
    gl.uniform1f(p.u("uFlip"), 1);
    for (let i = 1; i < LEVELS; i++) {
      const from = this.down[i - 1];
      this.read(p, "uT", 0, from.tex);
      gl.uniform2f(p.u("uH"), 0.5 / from.w, 0.5 / from.h);
      this.pass(this.down[i]);
    }
    p = this.prog.up;
    gl.useProgram(p.p);
    gl.uniform1f(p.u("uFlip"), 1);
    const own = [0.15, 0.3, 0.46, 0.5, 0.42, 0.32];
    for (let i = LEVELS - 2; i >= 0; i--) {
      const from = i === LEVELS - 2 ? this.down[LEVELS - 1] : this.up[i + 1];
      this.read(p, "uT", 0, from.tex);
      this.read(p, "uD", 1, this.down[i].tex);
      gl.uniform2f(p.u("uH"), 0.5 / from.w, 0.5 / from.h);
      gl.uniform2f(p.u("uMix"), own[i], i === LEVELS - 2 ? 0.36 : 1);
      this.pass(this.up[i]);
    }

    // the wall in that light, and the tubes
    p = this.prog.show;
    gl.useProgram(p.p);
    gl.uniform1f(p.u("uFlip"), -1);
    this.burnWith(p, now);
    this.read(p, "uWall", 2, this.wall.tex);
    this.read(p, "uNear", 3, this.up[0].tex);
    this.read(p, "uFar", 4, this.up[1].tex);
    gl.uniform2f(p.u("uFarPx"), 1 / this.up[1].w, 1 / this.up[1].h);
    gl.uniform1f(p.u("uPx"), this.px * this.scale);
    const dim = 0.016 * l.room;
    gl.uniform3f(p.u("uRoom"), dim * 0.82, dim * 0.76, dim * 1.75);
    const gel = linear(l.gel).map((v) => v * l.gelLight) as [number, number, number];
    gl.uniform3f(p.u("uGel"), ...gel);
    gl.uniform2f(p.u("uAmount"), l.spill, l.haze);
    this.pass(null);
    this.drawSparks(now, null, 1);
    return moving || this.sparks.length > 0;
  }

  /** Finished with it: the card forgets everything. */
  destroy() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.gone = true;
    this.canvas.removeEventListener("webglcontextlost", this.onLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onBack);
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
