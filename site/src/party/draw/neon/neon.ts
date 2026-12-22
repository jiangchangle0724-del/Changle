import { Card, hex, linear, pure, Spread, type Batch, type Program, type Target } from "./card";
import { trace, Tracer } from "./curve";
import { DOWN_F, FULL_V, GLOW_F, INK_F, INK_V, SHOW_F, SPARK_F, SPARK_V, UP_F, WALL_F } from "./glsl";
import { FLOATS, LINES, packed, Pieces } from "./pieces";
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

const PAD = 22; // css px round the board that belong to its picture: the tube round it lives there (these three times `scale`)
const GAP = 7; // from the board's edge to the middle of that tube
const TUBE = 2.6; // its radius
const HOT = 256; // seconds a line's age is told over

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
  private pieces = new Pieces(); // the frame's first
  private framed = 0; // how many of them are the frame's
  private inked = 0; // how many are already in the picture
  private live: { ink: { c: string; w: number; p: number[] }; t: Tracer; done: number } | null = null;
  private epoch = performance.now();
  private ordered = false; // pieces carry their place in the drawing (a show), not when they were drawn

  private sparks: Spark[] = [];

  private prog!: Record<"wall" | "ink" | "glow" | "down" | "up" | "show" | "spark", Program>;
  private card!: Card;
  private batch!: Batch;
  private sparkBatch!: Batch;
  private wall: Target | null = null;
  private ink: { c0: WebGLTexture; c1: WebGLTexture; z: WebGLRenderbuffer; fb: WebGLFramebuffer; size: number } | null = null;
  private light: Spread | null = null;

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
    const card = (this.card = new Card(this.gl));
    const piece = ["aLine", "aMore", "aColor"];
    this.prog = {
      wall: card.program(FULL_V, WALL_F),
      ink: card.program(INK_V, INK_F, piece),
      glow: card.program(FULL_V, GLOW_F),
      down: card.program(FULL_V, DOWN_F),
      up: card.program(FULL_V, UP_F),
      show: card.program(FULL_V, SHOW_F),
      spark: card.program(SPARK_V, SPARK_F, piece),
    };
    card.check(...Object.values(this.prog));
    this.batch = card.batch();
    this.sparkBatch = card.batch();
    this.pieces.sent = 0;
    this.inked = 0;
    this.wall = null;
    this.ink = null;
    this.light = null;
    // (a phone finishes a program only when it first draws with it: a spark nobody sees, now, and not the
    // first real one in the middle of the first line)
    this.spark({ x: -99, y: -99, vx: 0, vy: 0, life: 0.3, bright: 0 });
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
    this.blank = true;
    this.card.drop(this.wall);
    this.light?.drop();
    this.light = new Spread(this.card, this.prog, W, H);
    // the bricks, once
    this.wall = this.card.target(W, H, false);
    const p = this.prog.wall;
    gl.useProgram(p.p);
    gl.uniform1f(p.u("uFlip"), 1);
    gl.uniform2f(p.u("uRes"), W, H);
    gl.uniform1f(p.u("uPx"), this.px * this.scale);
    this.card.pass(this.wall);
    this.inkSize();
  }

  /** the canvas was made anew and nothing is on it yet: it would be shown black */
  private blank = false;
  /** Outside its own turn (the page found out it has another size): not left black until then. */
  settle() {
    if (this.blank) this.frame();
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
      const c0 = this.card.texture(size, size, false);
      const c1 = this.card.texture(size, size, false, false);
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

  /** Every piece again: the tube round the board, then the lines, with what the eraser took off gone. */
  private rebuild() {
    const all = this.pieces;
    all.count = 0;
    all.sent = 0;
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
    all.room(round.length);
    for (let i = 2, along = 0; i < round.length; i += 2) {
      const l = Math.hypot(round[i] - round[i - 2], round[i + 1] - round[i - 1]);
      all.add(round[i - 2], round[i - 1], round[i], round[i + 1], (TUBE * this.scale) / s, 0, along / whole, (along + l) / whole, packed("#ffffff", 255));
      along += l;
    }
    this.framed = all.count;
    all.lay(this.lines, this.ordered);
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
      this.pieces.room(1);
      const a = this.age();
      this.pieces.add(x, y, x, y, ink.w / 2, this.lines.length + 1, a, a, packed(ink.c));
    }
  }

  /** The eraser went this way. */
  private cut(v: readonly number[], r: number) {
    if (this.pieces.cut(v, r, this.framed)) this.inked = 0;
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
      this.pieces.room(n - l.done);
      const a = this.age();
      const color = packed(l.ink.c);
      for (let i = l.done; i < n; i++) this.pieces.add(v[2 * i - 2], v[2 * i - 1], v[2 * i], v[2 * i + 1], l.ink.w / 2, this.lines.length + 1, a, a, color);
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
    const all = this.pieces;
    const color = packed(l.ink.c);
    const k = this.lines.length + 1;
    // take its own pieces off again
    while (all.count > this.framed && all.data[(all.count - 1) * FLOATS + 5] === k) all.count--;
    all.sent = Math.min(all.sent, all.count);
    this.inked = 0;
    const v = trace(p);
    all.room(v.length);
    const a = this.age();
    for (let i = 2; i < v.length; i += 2) all.add(v[i - 2], v[i - 1], v[i], v[i + 1], l.ink.w / 2, k, a, a, color);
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
      const d = this.pieces.data;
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

  /** Has nothing moved here for so long (ms)? */
  resting(ms: number) {
    return !this.raf && performance.now() - this.last > ms;
  }

  private loop = (now: number) => {
    this.raf = 0;
    if (this.gone) return;
    // (first: a canvas that changes its size is empty until it is drawn on)
    this.pace(now);
    const more = this.frame(now);
    if (more || now < this.until) this.raf = requestAnimationFrame(this.loop);
  };

  /**
   * A phone that can't keep up gets a smaller picture, not a slower one. If that doesn't help, the phone
   * is only saving its battery (30 pictures a second and no more): the picture is as it was.
   */
  private pace(now: number) {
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
  }

  /** The new pieces go into the board's picture. */
  private drawInk() {
    const ink = this.ink!;
    const all = this.pieces;
    if (this.inked === all.count && this.inked) return;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.batch.buf);
    if (!all.sent) gl.bufferData(gl.ARRAY_BUFFER, all.data, gl.DYNAMIC_DRAW);
    else if (all.sent < all.count) gl.bufferSubData(gl.ARRAY_BUFFER, all.sent * FLOATS * 4, all.data, all.sent * FLOATS, (all.count - all.sent) * FLOATS);
    all.sent = all.count;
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
    gl.bindVertexArray(this.batch.vao);
    // (WebGL has no first instance: the pieces are read from where the new ones start)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.batch.buf);
    const from = this.inked * FLOATS * 4;
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, FLOATS * 4, from);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, FLOATS * 4, from + 16);
    gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, FLOATS * 4, from + 32);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, all.count - this.inked);
    this.inked = all.count;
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
    this.card.read(p, "uC0", 0, this.ink!.c0);
    this.card.read(p, "uC1", 1, this.ink!.c1);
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
    gl.bindVertexArray(this.sparkBatch.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sparkBatch.buf);
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STREAM_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.disable(gl.BLEND);
  }

  /** One picture, now. True while something is still moving by itself. */
  frame(now = performance.now()): boolean {
    this.before?.();
    const moving = this.tick?.(now) ?? false;
    if (this.gone || !this.wall || !this.ink || !this.light || this.gl.isContextLost()) return moving;
    const { gl, card } = this;
    const { down, up } = this.light;
    const l = this.look;
    this.sparks = this.sparks.filter((s) => now - s.born < s.life * 1000);
    this.drawInk();

    // what gives off light, and that light spread out
    let p = this.prog.glow;
    gl.useProgram(p.p);
    gl.uniform1f(p.u("uFlip"), 1);
    this.burnWith(p, now);
    card.pass(down[0]);
    this.drawSparks(now, down[0], 2.2);
    this.light.run();

    // the wall in that light, and the tubes
    p = this.prog.show;
    gl.useProgram(p.p);
    gl.uniform1f(p.u("uFlip"), -1);
    this.burnWith(p, now);
    card.read(p, "uWall", 2, this.wall.tex);
    card.read(p, "uNear", 3, up[0].tex);
    card.read(p, "uFar", 4, up[1].tex);
    gl.uniform2f(p.u("uFarPx"), 1 / up[1].w, 1 / up[1].h);
    gl.uniform1f(p.u("uPx"), this.px * this.scale);
    const dim = 0.016 * l.room;
    gl.uniform3f(p.u("uRoom"), dim * 0.82, dim * 0.76, dim * 1.75);
    const gel = linear(l.gel).map((v) => v * l.gelLight) as [number, number, number];
    gl.uniform3f(p.u("uGel"), ...gel);
    gl.uniform2f(p.u("uAmount"), l.spill, l.haze);
    card.pass(null);
    this.blank = false;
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
