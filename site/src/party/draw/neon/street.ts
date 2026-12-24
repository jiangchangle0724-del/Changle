import type { Ink } from "../Replay";
import { hex, linear, Spread, type Batch, type Program, type Target } from "./card";
import { paceOf, type Pace } from "./pace";
import { FLOATS, LINES, Pieces } from "./pieces";
import type { Plan } from "./plan";
import { SLOTS } from "./streetGlsl";
import type { Works } from "./works";

/** One thing hanging on the street: a drawing, the word it is of, and the color most of it is in. */
export type Sign = { lines: readonly Ink[]; word: string; color: string };

/** How lit a sign is right now: as the board's Look (neon.ts), one for each. */
export type Lit = { lit: number; ahead: number; behind: number; gain: number; head: number; wide: number };
export const DARK: Lit = { lit: 0, ahead: 1, behind: 1, gain: 0, head: -1, wide: 0.1 };
export const ON: Lit = { lit: 1.2, ahead: 1, behind: 1, gain: 0, head: -1, wide: 0.1 };

type Spark = { x: number; y: number; vx: number; vy: number; born: number; life: number; size: number; bright: number; c: [number, number, number] };

/** the words are written this big (px) in the picture they are taken from, a line each */
const LETTER = 76;
const LINE = 104;

/**
 * The street of a lap's drawings (你画我猜): every one of them a neon sign on a brick house, the city
 * behind, a wet road in front with all of it upside down, and rain. What stands where is a `Plan`
 * (plan.ts); `cam` is how far along the street the view is; how it is drawn is in streetGlsl.ts.
 *
 * It draws itself while something moves (`wake`), and less often (`idle`) while only the rain and the small
 * lights do. What it is drawn with is there before it and stays after it (works.ts).
 */
export class Street {
  cam = 0;
  /** how lit each sign is */
  lit: Lit[] = [];
  /** the cinema's panel and bulbs, 0..1 */
  show = 1;
  /** rain, 0 to 1 */
  rain = 1;
  /** how long (ms) a picture stays while only the rain and the small lights move; 0: nothing moves by itself */
  idle = 31;
  /** called before each picture: move `cam` and `lit` here. True: something is moving, keep going at full speed. */
  tick: ((now: number) => boolean) | null = null;
  private moving = false;

  private w = 0;
  private h = 0;
  private dpr = 1;
  /** (a picture to keep is as sharp as asked) */
  private pacer: Pace | null;
  /** canvas px to a street px, as it was last sized */
  private px = 1;
  private plan: Plan | null = null;
  private signs: Sign[] = [];
  private batches: { b: Batch; n: number }[] = [];
  private sparkBatch: Batch;
  private sparks: Spark[] = [];
  private words: { tex: WebGLTexture; w: number; h: number; wide: number[] } | null = null;
  /** how big the picture is that comes out, and where it goes (null: the canvas) */
  private W = 0;
  private H = 0;
  private out: Target | null = null;
  /** two pictures drawn at once: the houses, and the signs on them (with their depth) */
  private houses: { a: WebGLTexture; b: WebGLTexture; fb: WebGLFramebuffer } | null = null;
  private tubes: { a: WebGLTexture; b: WebGLTexture; fb: WebGLFramebuffer; z: WebGLRenderbuffer } | null = null;
  private light: Spread | null = null;
  private raf = 0;
  private nap: ReturnType<typeof setTimeout> | undefined;
  private until = 0;
  private drawn = 0;
  private over = false;
  private stopped = false;
  /** what the rain and the small lights go by (ms): it stands while nothing is drawn, so nothing jumps when it goes on */
  private clock = 0;
  private then = performance.now();

  constructor(
    readonly works: Works,
    /** one picture to keep, not a street to walk along: as sharp as asked, whatever it takes, and read with `pixels` */
    private still = false,
  ) {
    works.finish();
    this.pacer = still ? null : paceOf("street", 0.78, "wall");
    this.sparkBatch = works.card.batch();
    if (!still)
      works.up = {
        lost: () => this.halt(),
        back: () => {
          // (nothing it had is there any more)
          this.sparkBatch = works.card.batch();
          this.batches = [];
          this.words = this.houses = this.tubes = this.light = null;
          this.sizeUp();
          this.hang();
          this.wake();
        },
      };
  }

  get canvas() {
    return this.works.canvas;
  }
  private get gl() {
    return this.works.gl;
  }
  private get card() {
    return this.works.card;
  }
  private get prog() {
    return this.works.prog;
  }
  /** taken down, or the phone took its graphics back */
  get gone() {
    return this.over || this.works.gone;
  }

  /** The canvas is this big (street px); `dpr`: canvas px to one of them. */
  resize(w: number, h: number, dpr = Math.min(2, window.devicePixelRatio || 1)) {
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.sizeUp();
    this.wake();
  }

  /** the canvas was made anew and nothing is on it yet: it would be shown black */
  private blank = false;
  /** Outside its own turn (the page found out it has another size): not left black until then. */
  settle() {
    if (this.blank) this.frame();
  }

  /** how much of the street is in view, across */
  get wide() {
    return this.w;
  }

  private drop() {
    const { gl, card } = this;
    for (const t of [this.houses, this.tubes]) {
      if (!t) continue;
      gl.deleteTexture(t.a);
      gl.deleteTexture(t.b);
      gl.deleteFramebuffer(t.fb);
    }
    if (this.tubes) gl.deleteRenderbuffer(this.tubes.z);
    this.light?.drop();
    card.drop(this.out);
    this.houses = this.tubes = this.light = this.out = null;
  }

  private sizeUp() {
    if (this.gone || !this.w || !this.h) return;
    const { gl, card } = this;
    this.drop();
    this.px = this.dpr * (this.pacer?.quality ?? 1);
    const W = (this.W = Math.max(8, Math.round(this.w * this.px)));
    const H = (this.H = Math.max(8, Math.round(this.h * this.px)));
    if (this.still) this.out = card.target(W, H, false);
    else {
      this.canvas.width = W;
      this.canvas.height = H;
      this.blank = true;
    }
    const two = () => {
      const a = card.texture(W, H, false, false);
      const b = card.texture(W, H, false, false);
      const fb = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, b, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      return { a, b, fb };
    };
    this.houses = two();
    const t = two();
    const z = gl.createRenderbuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, z);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z);
    this.tubes = { ...t, z };
    this.light = new Spread(card, this.prog, W, H);
  }

  /** What hangs there, and where it all stands. */
  set(signs: readonly Sign[], plan: Plan) {
    const same = signs.length === this.signs.length && signs.every((s, i) => s.lines === this.signs[i].lines && s.word === this.signs[i].word && s.color === this.signs[i].color);
    this.plan = plan;
    if (!same) {
      this.signs = signs.slice(0, SLOTS);
      this.hang();
    }
    while (this.lit.length < this.signs.length) this.lit.push({ ...ON });
    this.lit.length = this.signs.length;
    this.wake();
  }

  /** The tubes and the words, onto the graphics card. */
  private hang() {
    if (this.gone) return;
    const gl = this.gl;
    this.batches.forEach(({ b }) => this.forget(b));
    this.batches = this.signs.map((s) => {
      const all = new Pieces();
      all.lay(s.lines, true);
      const b = this.card.batch();
      gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
      gl.bufferData(gl.ARRAY_BUFFER, all.data.subarray(0, all.count * FLOATS), gl.STATIC_DRAW);
      return { b, n: all.count };
    });
    this.letters();
  }

  private forget(b: Batch) {
    this.gl.deleteBuffer(b.buf);
    this.gl.deleteVertexArray(b.vao);
  }

  /** The words, written once (and again when the letters they are written in have come). */
  letters() {
    if (this.gone) return;
    const gl = this.gl;
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const face = (typeof getComputedStyle === "function" && getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim()) || "sans-serif";
    const font = `800 ${LETTER}px ${face}`;
    ctx.font = font;
    const wide = this.signs.map((s) => Math.ceil(ctx.measureText(s.word).width));
    c.width = Math.min(2048, Math.max(64, ...wide) + 24);
    c.height = Math.max(1, this.signs.length) * LINE;
    ctx.font = font;
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
    this.signs.forEach((s, i) => ctx.fillText(s.word, 12, (i + 0.5) * LINE, c.width - 24));
    if (this.words) gl.deleteTexture(this.words.tex);
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.words = { tex, w: c.width, h: c.height, wide: wide.map((n) => Math.min(n, c.width - 24)) };
    this.wake();
  }

  /** A few sparks from a place on a sign (0..1 of it). */
  spark(sign: number, x: number, y: number, color: string) {
    const s = this.plan?.signs[sign];
    if (!s) return;
    if (this.sparks.length > 160) this.sparks.shift();
    const [r, g, b] = linear(color);
    const m = Math.max(r, g, b, 1e-3);
    this.sparks.push({ x: s.x + x * s.size, y: s.y + y * s.size, vx: (Math.random() - 0.5) * 240, vy: -30 - Math.random() * 190, born: performance.now(), life: 0.5 + Math.random() * 0.8, size: 1 + Math.random() * 0.7, bright: 1.2, c: [r / m, g / m, b / m] });
    this.wake();
  }

  /** Something changed: draw, and keep drawing at full speed for `ms`. */
  wake(ms = 500) {
    this.until = Math.max(this.until, performance.now() + ms);
    if (!this.raf && !this.gone && !this.still && !this.stopped) this.next();
  }
  private next() {
    clearTimeout(this.nap);
    this.raf = requestAnimationFrame(this.loop);
  }
  private halt() {
    clearTimeout(this.nap);
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  /** Something lies over it: it stands still, and the phone has its hands free. */
  stop(on: boolean) {
    if (on === this.stopped) return;
    this.stopped = on;
    if (!on) this.wake();
  }

  private loop = (now: number) => {
    this.raf = 0;
    if (this.gone || this.stopped) return;
    const busy = now < this.until || this.moving || this.sparks.length > 0;
    if (busy || now - this.drawn > this.idle) {
      this.drawn = now;
      // (first: a canvas that changes its size is empty until it is drawn on)
      if (!busy) this.pacer?.rest(false);
      else if (!navigator.webdriver && this.pacer?.beat(now, 0.75 / this.dpr)) this.sizeUp();
      this.frame(now);
    }
    if (busy || this.moving || (this.idle && this.idle < 60)) this.next();
    // (a while until the next one: the phone may doze)
    else if (this.idle) this.nap = setTimeout(() => this.next(), this.idle);
  };

  private box(p: Program, x: number, y: number, w: number, h: number) {
    const gl = this.gl;
    gl.uniform4f(p.u("uBox"), x, y, w, h);
    gl.uniform2f(p.u("uView"), this.w, this.h);
    gl.uniform1f(p.u("uCam"), this.cam);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private *standing(plan: Plan, time: number): Generator<void> {
    const { gl, card } = this;
    const onto = () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.houses!.fb);
      gl.viewport(0, 0, this.W, this.H);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(card.none);
    };
    onto();
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const seen = plan.lots.filter((l) => l.x + l.w > this.cam - 2 && l.x < this.cam + this.w + 2);
    let p = this.prog.sky;
    gl.useProgram(p.p);
    gl.uniform1f(p.u("uFoot"), plan.city);
    gl.uniform1f(p.u("uTime"), time);
    this.box(p, this.cam, 0, this.w, plan.ground);
    yield;
    onto();
    p = this.prog.lot;
    gl.useProgram(p.p);
    gl.uniform1f(p.u("uTime"), time);
    card.read(p, "uBrick", 0, this.works.brick!);
    for (const l of seen) {
      gl.uniform4f(p.u("uLot"), l.own, l.shop, l.foot, l.panel ? this.show : 1);
      gl.uniform3f(p.u("uTint"), ...hex(l.tint));
      const [x, y, w, h] = l.panel ?? [0, 0, 0, 0];
      gl.uniform4f(p.u("uPanel"), x, y, w, h);
      this.box(p, l.x, l.top, l.w, plan.ground - l.top);
    }
  }

  private *hanging(plan: Plan): Generator<void> {
    const { gl, card, px, W, H } = this;
    const onto = () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.tubes!.fb);
      gl.viewport(0, 0, W, H);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LESS);
      gl.disable(gl.BLEND);
    };
    onto();
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const near = (x0: number, x1: number) => x1 > this.cam - 8 && x0 < this.cam + this.w + 8;
    let p = this.prog.tube;
    gl.useProgram(p.p);
    gl.uniform2f(p.u("uRes"), W, H);
    gl.uniform1f(p.u("uLines"), LINES);
    plan.signs.forEach((s, i) => {
      const b = this.batches[i];
      if (!b?.n || !near(s.x, s.x + s.size)) return;
      gl.uniform3f(p.u("uAt"), (s.x - this.cam) * px, s.y * px, s.size * px);
      gl.uniform1f(p.u("uSlot"), i);
      gl.bindVertexArray(b.b.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b.n);
    });
    yield;
    onto();
    const words = this.words;
    if (words) {
      p = this.prog.word;
      gl.useProgram(p.p);
      gl.bindVertexArray(card.none);
      gl.uniform2f(p.u("uRes"), W, H);
      card.read(p, "uWords", 0, words.tex);
      plan.signs.forEach((s, i) => {
        if (!this.signs[i]?.word || !near(s.word.x - s.word.max / 2, s.word.x + s.word.max / 2)) return;
        const wide = words.wide[i] + 24;
        const k = Math.min(s.word.h / (LETTER * 0.86), s.word.max / wide);
        gl.uniform4f(p.u("uBox"), (s.word.x - this.cam - (wide * k) / 2) * px, (s.word.y - (LINE * k) / 2) * px, wide * k * px, LINE * k * px);
        gl.uniform4f(p.u("uFrom"), 0, (i * LINE) / words.h, wide / words.w, LINE / words.h);
        gl.uniform3f(p.u("uColor"), ...hex(this.signs[i].color));
        gl.uniform1f(p.u("uSlot"), i);
        gl.uniform1f(p.u("uR"), 2.2 * px);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
    }
    gl.disable(gl.DEPTH_TEST);
  }

  private burn(p: Program) {
    const gl = this.gl;
    const a = new Float32Array(SLOTS * 4);
    const b = new Float32Array(SLOTS * 2);
    for (let i = 0; i < SLOTS; i++) {
      const l = this.lit[i] ?? DARK;
      a.set([l.lit, l.ahead, l.behind, l.gain], i * 4);
      b.set([l.head, Math.max(0.001, l.wide)], i * 2);
    }
    gl.uniform4fv(p.u("uSign"), a);
    gl.uniform2fv(p.u("uHead"), b);
  }

  private flying(now: number, t: Target | null, gain: number) {
    const n = this.sparks.length;
    if (!n) return;
    const { gl, px, W, H } = this;
    const d = new Float32Array(n * FLOATS);
    const c = new Uint32Array(d.buffer);
    this.sparks.forEach((s, i) => {
      const age = Math.max(0, (now - s.born) / 1000);
      const at = (u: number) => [(s.x - this.cam + s.vx * u) * px, (s.y + s.vy * u + 210 * u * u) * px];
      const left = Math.max(0, 1 - age / s.life);
      d.set([...at(age), ...at(Math.max(0, age - 0.045)), s.size * px * (0.6 + 0.4 * left), s.bright * left, 0, 0], i * FLOATS);
      c[i * FLOATS + 8] = ((Math.round(s.c[2] * 255) << 16) | (Math.round(s.c[1] * 255) << 8) | Math.round(s.c[0] * 255)) >>> 0;
    });
    const p = this.prog.spark;
    gl.useProgram(p.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null);
    gl.viewport(0, 0, t ? t.w : W, t ? t.h : H);
    gl.uniform2f(p.u("uRes"), W, H);
    gl.uniform1f(p.u("uFlip"), t ? 1 : -1);
    gl.uniform1f(p.u("uGain"), gain);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(this.sparkBatch.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sparkBatch.buf);
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STREAM_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.disable(gl.BLEND);
  }

  /** One picture, now. */
  frame(now = performance.now()) {
    for (const _ of this.passes(now));
  }

  /**
   * The same a pass at a time: the first picture a program ever draws takes a phone a while (ahead.ts), and one
   * to keep is made while the street on the screen goes on. Each pass sets up everything it needs, so that one
   * may be drawn in between.
   */
  *passes(now: number): Generator<void> {
    this.moving = this.tick?.(now) ?? false;
    const plan = this.plan;
    if (this.gone || !plan || !this.light || !this.houses || !this.tubes || this.gl.isContextLost()) return;
    const { gl, card, W, H, out } = this;
    const { down, up } = this.light;
    const past = now - this.then;
    this.then = now;
    this.clock += this.still ? past : Math.min(250, past);
    const time = this.idle ? (this.clock / 1000) % 600 : 7;
    this.sparks = this.sparks.filter((s) => now - s.born < s.life * 1000);
    yield* this.standing(plan, time);
    yield;
    yield* this.hanging(plan);
    yield;

    let p = this.prog.glimmer;
    gl.useProgram(p.p);
    gl.uniform1f(p.u("uFlip"), 1);
    gl.uniform2f(p.u("uRes"), W, H);
    this.burn(p);
    card.read(p, "uC0", 0, this.tubes.a);
    card.read(p, "uC1", 1, this.tubes.b);
    card.read(p, "uW1", 2, this.houses.b);
    card.pass(down[0]);
    yield;
    this.flying(now, down[0], 2.2);
    this.light.run();
    yield;

    p = this.prog.view;
    gl.useProgram(p.p);
    gl.uniform1f(p.u("uFlip"), out ? 1 : -1);
    gl.uniform2f(p.u("uRes"), W, H);
    gl.uniform1f(p.u("uPx"), this.px);
    gl.uniform1f(p.u("uCam"), this.cam);
    gl.uniform1f(p.u("uGround"), plan.ground);
    gl.uniform1f(p.u("uReach"), plan.reach);
    gl.uniform1f(p.u("uTime"), time);
    gl.uniform1f(p.u("uRain"), this.rain);
    this.burn(p);
    card.read(p, "uC0", 0, this.tubes.a);
    card.read(p, "uC1", 1, this.tubes.b);
    card.read(p, "uW0", 2, this.houses.a);
    card.read(p, "uW1", 3, this.houses.b);
    card.read(p, "uGlow", 4, down[0].tex);
    card.read(p, "uNear", 5, up[0].tex);
    card.read(p, "uFar", 6, up[1].tex);
    gl.uniform2f(p.u("uFarPx"), 1 / up[1].w, 1 / up[1].h);
    gl.uniform3f(p.u("uRoom"), 0.0125, 0.0118, 0.026);
    gl.uniform2f(p.u("uAmount"), 1.2, 0.17);
    card.pass(out);
    this.blank = false;
    yield;
    this.flying(now, out, 1);
  }

  /**
   * The picture to keep, as it came out. The graphics card says when it's done (looked for between `breath`s),
   * and only then is it fetched: asked straight away, everything on the screen waits for it.
   */
  async pixels(breath: () => Promise<void>): Promise<ImageData> {
    const { gl, W, H } = this;
    const all = new Uint8ClampedArray(W * H * 4);
    const bytes = new Uint8Array(all.buffer);
    try {
      await this.fetch(bytes, breath);
    } catch {
      /* the plain way, then */
    }
    if (this.gone) throw new Error("gone");
    // (nothing in it is see-through: a phone that can't do it so is asked the plain way)
    if (bytes[3] !== 255) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.out!.fb);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    }
    if (bytes[3] !== 255) throw new Error("the picture came out empty");
    return new ImageData(all, W, H);
  }
  private async fetch(bytes: Uint8Array, breath: () => Promise<void>) {
    const { gl, W, H } = this;
    const hold = gl.createBuffer();
    try {
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, hold);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes.length, gl.STREAM_READ);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.out!.fb);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      for (let i = 0; done && i < 120 && gl.clientWaitSync(done, 0, 0) === gl.TIMEOUT_EXPIRED; i++) await breath();
      gl.deleteSync(done);
      if (this.gone) return;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, hold);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, bytes);
    } finally {
      // (the street on the screen shares this card: nothing of ours stays bound)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.deleteBuffer(hold);
    }
  }

  /** Taken down: what is its own goes, what it was drawn with stays for the next one. */
  destroy() {
    this.halt();
    if (!this.gone) {
      this.drop();
      [...this.batches.map((x) => x.b), this.sparkBatch].forEach((b) => this.forget(b));
      if (this.words) this.gl.deleteTexture(this.words.tex);
    }
    this.over = true;
    this.tick = null;
    if (this.still) return;
    this.works.up = null;
    this.canvas.remove();
    this.canvas.width = this.canvas.height = 4;
  }
}
