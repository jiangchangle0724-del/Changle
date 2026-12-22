/**
 * The shelf's picture (canvas): a glass jar for each thing on it, filled by how much of it the same money
 * buys: something sold by volume is a drink that sloshes, by weight sweets that pour in, by the piece
 * eggs. The dice dumpling stands behind the jars, watches the one being filled in, and jumps into the
 * best buy.
 *
 * One clock runs everything that moves: the liquid (a row of springs across each jar), the sweets, the
 * dumpling, and the sheet with the keypad (`sheet`), so the page's own parts, moved by `onSheet`, stay with
 * the picture to the pixel. It stops a few seconds after the last thing happened. With `still` (the phone
 * asks for less motion, or a poster is being drawn) everything is simply where it ends up.
 */
import type { Kind } from "../units";

export type RGB = [number, number, number];
export type Face = "idle" | "blink" | "left" | "right" | "wave" | "cheer" | "dizzy" | "wow" | "point";
export type JarSpec = {
  id: string;
  /** the middle of the jar and its width, in CSS pixels */
  x: number;
  w: number;
  color: RGB;
  kind: Kind;
  /** 0 is empty, 1 just under the rim */
  fill: number;
  /** what hangs in the gap up to the best one's level: "17% less" */
  short?: string;
};
/** Where the jars stand and how tall they are, with the keypad away and with it out. */
export type Pose = { floor: number; tall: number };
export type Scene = {
  jars: JarSpec[];
  /** the best buy, once it is known */
  win: string | null;
  /** which way the dumpling looks while it waits, or a face to pull */
  face: Face;
  shut: Pose;
  open: Pose;
  /** from here to here is the row the jars belong to, where it isn't the whole width: one scrolled past either end is cut off there */
  clip?: [number, number];
};

const TAU = Math.PI * 2;
/** Points across a jar's surface, and the clock's step in seconds. */
const N = 28;
const S = 1 / 240;
const WHITE: RGB = [255, 255, 255];
/** The mascot's pictures: the body's foot is this far below the picture's middle, and it is this tall, as shares of its size. */
const FOOT = 0.262;
const BODY = 0.49;

export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const css = (c: RGB, a = 1) => (a < 1 ? `rgba(${c.map(Math.round).join(", ")}, ${a})` : `rgb(${c.map(Math.round).join(", ")})`);
const white = (a: number) => `rgba(255, 255, 255, ${a})`;

/** The outline of a box with round corners (by hand on an iPhone from before iOS 16, which has no roundRect). */
export function pill(x: CanvasRenderingContext2D, left: number, top: number, w: number, h: number, r: number) {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  x.beginPath();
  if (typeof x.roundRect === "function") return x.roundRect(left, top, w, h, k);
  x.moveTo(left + k, top);
  x.arcTo(left + w, top, left + w, top + h, k);
  x.arcTo(left + w, top + h, left, top + h, k);
  x.arcTo(left, top + h, left, top, k);
  x.arcTo(left, top, left + w, top, k);
  x.closePath();
}

/** The same row of numbers every time from one seed: a jar's sweets don't move about when something else changes. */
const seeded = (s: number) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

type Bit = { x: number; up: number; turn: number; shade: number; on: boolean; size: number; dy: number; vy: number; ox: number; ov: number; wait: number };
type Jar = JarSpec & {
  px: number;
  pv: number;
  level: number;
  lv: number;
  h: Float32Array;
  v: Float32Array;
  bits: Bit[];
  r: number;
  stock: string;
  shades: HTMLCanvasElement[];
  seed: number;
};
type Drop = { x: number; y: number; vx: number; vy: number; r: number; c: RGB };

/** Balls of radius `r` dropped into a box one at a time, each where it comes to rest lowest: a pile, from the bottom up. */
function pile(width: number, height: number, r: number, seed: number) {
  const rnd = seeded(seed);
  const out: { x: number; up: number; turn: number; shade: number }[] = [];
  const rest = (x: number) => {
    let up = r;
    for (const b of out) {
      const dx = Math.abs(b.x - x);
      if (dx < 2 * r - 0.01) up = Math.max(up, b.up + Math.sqrt(4 * r * r - dx * dx));
    }
    return up;
  };
  for (let n = 0; n < 500; n++) {
    let x = 0;
    let up = Infinity;
    for (let k = 0; k < 24; k++) {
      const tx = r + rnd() * (width - 2 * r);
      const t = rest(tx);
      if (t < up) [x, up] = [tx, t];
    }
    if (up > height) break;
    out.push({ x, up, turn: rnd() * TAU, shade: Math.floor(rnd() * 3) });
  }
  return out.sort((a, b) => a.up - b.up);
}

export class Jars {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly faces: Partial<Record<Face, HTMLImageElement>> = {};
  private jars = new Map<string, Jar>();
  private order: string[] = [];
  private scene: Scene | null = null;
  private drops: Drop[] = [];
  private w = 0;
  private h = 0;
  private dpr = 1;
  private t = 0;
  private last = 0;
  private spare = 0;
  private raf = 0;
  private awake = 0;
  private lean = 0;
  private made = 0;
  private sheetAt = 0;
  private sheetV = 0;
  private sheetTo = 0;
  private held = false;
  private give = 0;
  private m = { x: 0, y: 0, vx: 0, vy: 0, r: 0, size: 96, mode: "off" as "off" | "stand" | "jump" | "in", jar: "", face: "idle" as Face, until: 0, bob: 0 };
  /** the sheet moved: 0 is away, 1 is out (a little past either end while it settles); and where the shelf's edge is now */
  onSheet: (at: number, floor: number) => void = () => {};
  /** the dumpling landed in the best buy */
  onLand: () => void = () => {};

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly look: { ink: RGB; amber: RGB; font: string; faces: Partial<Record<Face, string>>; still?: boolean; dpr?: number; /** only the jars: no shelf under them, nobody behind them */ bare?: boolean },
  ) {
    this.ctx = canvas.getContext("2d")!;
    for (const [name, src] of Object.entries(look.faces) as [Face, string][]) {
      const im = new Image();
      im.decoding = "async";
      im.onload = () => this.wake(look.still ? 0 : 400);
      im.src = src;
      this.faces[name] = im;
    }
  }

  /** The pictures it needs, there or given up on: a poster waits for this. */
  ready() {
    return Promise.all(Object.values(this.faces).map((im) => (im.complete ? null : new Promise<void>((done) => ((im.onload = () => done()), (im.onerror = () => done()))))));
  }

  resize(w: number, h: number) {
    const dpr = this.look.dpr ?? Math.min(3, window.devicePixelRatio || 1);
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w;
    this.h = h;
    if (dpr !== this.dpr) for (const j of this.jars.values()) j.stock = "";
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.paint();
  }

  /** `glide`: the shelf goes to a new height rather than being there at once (more, or less, stands under it). */
  show(scene: Scene, glide = false) {
    const was = glide && this.scene && !this.look.still ? this.pose().floor : null;
    this.scene = scene;
    this.give = 0;
    if (was !== null) this.give = was - this.pose().floor;
    const ids = new Set(scene.jars.map((j) => j.id));
    for (const id of this.jars.keys()) if (!ids.has(id)) this.jars.delete(id);
    this.order = scene.jars.map((j) => j.id);
    scene.jars.forEach((spec, i) => {
      let j = this.jars.get(spec.id);
      if (!j) this.jars.set(spec.id, (j = { ...spec, fill: 0, px: spec.x, pv: 0, level: 0, lv: 0, h: new Float32Array(N), v: new Float32Array(N), bits: [], r: 1, stock: "", shades: [], seed: 11 + this.made++ * 37 }));
      const change = spec.fill - j.fill;
      const melted = spec.kind !== j.kind;
      Object.assign(j, { short: undefined }, spec);
      if (melted) {
        j.bits = [];
        j.stock = "";
      }
      // pouring in or out rocks it, to one side and the other
      if (spec.kind === "volume" && Math.abs(change) > 0.004 && !this.look.still)
        for (let n = 0; n < N; n++) j.v[n] += ((n / (N - 1) - 0.5) * (i % 2 ? -1 : 1) + (Math.random() - 0.5) * 0.3) * change * 760;
    });
    for (const j of this.jars.values()) this.fill(j);
    const w = scene.jars[0]?.w ?? 100;
    this.m.size = Math.max(64, Math.min(148, w * 0.98, Math.max(scene.open.tall, 60) * 0.86));
    if (scene.win && this.jars.has(scene.win)) {
      if (this.look.still) this.m.mode = "in";
      if (this.m.jar !== scene.win || this.m.mode === "stand" || this.m.mode === "off") this.jump(scene.win);
    } else if (this.m.mode !== "stand") {
      // out of the jar and back behind them (from nowhere, the first time)
      if (this.m.mode === "off" || this.look.still) this.stand();
      else this.jump("");
    }
    if (!scene.win) this.m.jar = "";
    this.wake();
  }

  /** The row of tags scrolled sideways: the jars go with it, at once. */
  slide(xs: number[]) {
    this.order.forEach((id, i) => {
      const j = this.jars.get(id)!;
      if (this.m.mode === "in" && this.m.jar === id) this.m.x += xs[i] - j.px;
      j.x = j.px = xs[i];
      j.pv = 0;
    });
    this.wake(900);
  }

  /* ---------- the sheet ---------- */

  /** Bring the keypad out (1) or put it away (0). It can be turned round on the way. */
  sheet(to: 0 | 1, velocity = 0) {
    this.held = false;
    this.sheetTo = to;
    this.sheetV += velocity;
    for (const j of this.jars.values()) this.fill(j);
    if (this.look.still) {
      this.sheetAt = to;
      this.told();
    }
    this.wake();
  }
  private told() {
    if (this.scene) this.onSheet(this.sheetAt, this.pose().floor);
  }
  /** Have it where it belongs, without the way there. */
  place(at: 0 | 1) {
    this.sheetAt = this.sheetTo = at;
    this.sheetV = this.give = 0;
    this.told();
  }
  /** Follow a finger. */
  drag(at: number) {
    this.held = true;
    // past either end it gives, less and less
    this.sheetAt = at < 0 ? -0.12 * (1 - Math.exp(at * 4)) : at > 1 ? 1 + 0.08 * (1 - Math.exp((1 - at) * 4)) : at;
    this.sheetV = 0;
    this.wake();
  }
  get out() {
    return this.sheetAt;
  }
  /** Where the shelf is with the sheet there, once it has stopped gliding; and where it is this moment. */
  private rest(at: number): Pose {
    const { shut, open } = this.scene!;
    return { floor: shut.floor + (open.floor - shut.floor) * at, tall: Math.max(40, shut.tall + (open.tall - shut.tall) * at) };
  }
  private pose(): Pose {
    const p = this.rest(this.sheetAt);
    return { floor: p.floor + this.give, tall: Math.max(40, p.tall + this.give) };
  }

  /* ---------- hands on it ---------- */

  /** A tap: a drink ripples, sweets hop, the dumpling is dunked. */
  poke(x: number, y: number) {
    const p = this.pose();
    for (const id of this.order) {
      const j = this.jars.get(id)!;
      if (Math.abs(x - j.px) > j.w / 2 || y < p.floor - p.tall - 30 || y > p.floor) continue;
      if (this.m.mode === "in" && this.m.jar === id && Math.hypot(x - this.m.x, y - this.m.y) < this.m.size * 0.34) {
        this.m.vy += 420;
        this.pull("wow", 0.9);
      }
      this.dent(j, x, 0.55);
      this.wake();
      return id;
    }
    return null;
  }
  /** A finger drawn across: the drink goes with it. */
  stir(x: number, y: number, vx: number) {
    const p = this.pose();
    for (const id of this.order) {
      const j = this.jars.get(id)!;
      if (j.kind !== "volume" || Math.abs(x - j.px) > j.w / 2 || y < p.floor - p.tall || y > p.floor) continue;
      const at = ((x - j.px) / j.w + 0.5) * (N - 1);
      const push = Math.max(-1200, Math.min(1200, vx)) * 0.05;
      for (let n = 0; n < N; n++) j.v[n] += ((n - at) / N) * push * Math.exp(-((n - at) ** 2) / 60) * 3;
      this.wake();
    }
  }
  /** The phone tipped to one side: -1 to 1. */
  tilt(lean: number) {
    if (this.look.still || Math.abs(lean - this.lean) < 0.03) return;
    this.lean = lean;
    this.wake(1600);
  }
  pull(face: Face, seconds: number) {
    this.m.face = face;
    this.m.until = this.t + seconds;
    this.wake();
  }

  wake(ms = 5200) {
    if (!this.scene || !this.w) return;
    if (this.look.still) {
      this.settle();
      this.paint();
      return;
    }
    this.awake = Math.max(this.awake, performance.now() + ms);
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    }
  }
  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.scene = null;
  }

  /* ---------- the clock ---------- */

  private frame = (now: number) => {
    this.raf = 0;
    if (!this.scene) return;
    this.spare += Math.min(0.05, Math.max(0, now - this.last) / 1000);
    this.last = now;
    const calm = Math.max(0, Math.min(1, (this.awake - now) / 1800));
    while (this.spare >= S) {
      this.spare -= S;
      this.step(calm);
    }
    this.told();
    this.paint();
    const going = now < this.awake || this.m.mode === "jump" || this.drops.length > 0 || this.held || Math.abs(this.sheetTo - this.sheetAt) > 0.0005;
    if (going) this.raf = requestAnimationFrame(this.frame);
  };

  private step(calm: number) {
    this.t += S;
    if (!this.held) {
      this.sheetV += ((this.sheetTo - this.sheetAt) * 330 - this.sheetV * 33) * S;
      this.sheetAt += this.sheetV * S;
    }
    this.give *= 1 - S * 14;
    for (const j of this.jars.values()) {
      j.pv += ((j.x - j.px) * 170 - j.pv * 24) * S;
      j.px += j.pv * S;
      j.lv += ((j.fill - j.level) * 105 - j.lv * 13) * S;
      j.level = Math.max(0, j.level + j.lv * S);
      if (j.kind === "volume") this.slosh(j, calm);
      else this.tumble(j);
    }
    this.move(calm);
    for (const d of this.drops) {
      d.vy += 1500 * S;
      d.x += d.vx * S;
      d.y += d.vy * S;
    }
    const { floor } = this.pose();
    if (this.drops.length) this.drops = this.drops.filter((d) => d.y < floor + 6);
    if (this.m.until && this.t > this.m.until) this.m.until = 0;
  }

  /** A row of springs across the jar, each pulled by its neighbours: waves that cross, meet the glass and come back. */
  private slosh(j: Jar, calm: number) {
    const { h, v } = j;
    let sum = 0;
    for (let n = 0; n < N; n++) {
      const u = n / (N - 1) - 0.5;
      const l = h[n ? n - 1 : 0];
      const r = h[n < N - 1 ? n + 1 : N - 1];
      const rest = this.lean * u * j.w * 0.5 + Math.sin(this.t * 1.7 + j.seed) * u * 5 * calm;
      v[n] += ((l + r - 2 * h[n]) * 3000 - (h[n] - rest) * 42 - v[n] * 2.1 - j.pv * u * 0.9) * S;
    }
    for (let n = 0; n < N; n++) {
      h[n] += v[n] * S;
      sum += h[n];
    }
    // what goes up on one side comes down on the other
    for (let n = 0; n < N; n++) h[n] = Math.max(-26, Math.min(26, h[n] - sum / N));
  }

  private tumble(j: Jar) {
    for (const b of j.bits) {
      if (!b.on) {
        if (b.size > 0) b.size = Math.max(0, b.size - S * 7);
        continue;
      }
      if (b.wait > 0) {
        b.wait -= S;
        continue;
      }
      if (b.dy < 0 || b.vy !== 0) {
        b.vy += 2900 * S;
        b.dy += b.vy * S;
        if (b.dy >= 0) {
          b.dy = 0;
          b.vy = Math.abs(b.vy) > 150 ? -b.vy * 0.24 : 0;
        }
      }
      b.ov += (-b.ox * 240 - b.ov * 15) * S;
      b.ox += b.ov * S;
    }
  }

  /** The dumpling: in the air, in a jar, or standing behind them. */
  private move(calm: number) {
    const m = this.m;
    if (m.mode === "jump") {
      m.vy += 2100 * S;
      m.x += m.vx * S;
      m.y += m.vy * S;
      m.r += (m.vx * 0.0011 - m.r) * S * 8;
      const j = this.jars.get(m.jar);
      const y = j ? this.seat(j) : this.standing().y;
      if (m.vy > 0 && m.y >= y) {
        if (j) {
          m.mode = "in";
          this.dent(j, j.px, 1);
          m.vy *= j.kind === "volume" ? 0.45 : -0.16;
          this.pull("cheer", 2.4);
          this.onLand();
        } else {
          m.mode = "stand";
          m.vy = 0;
          m.until = 0;
        }
        m.vx = 0;
      }
    } else if (m.mode === "in") {
      const j = this.jars.get(m.jar);
      if (!j) return;
      m.x += (j.px - m.x) * Math.min(1, S * 10);
      const wet = j.kind === "volume";
      m.vy += ((this.seat(j) - m.y) * (wet ? 150 : 520) - m.vy * (wet ? 7 : 36)) * S;
      m.y += m.vy * S;
      const slope = wet ? (this.surface(j, 0.36) - this.surface(j, -0.36)) / (j.w * 0.36) : 0;
      m.r += (slope * 0.8 + (wet ? Math.sin(this.t * 1.3) * 0.03 * calm : 0) - m.r) * S * 7;
    } else if (m.mode === "stand") {
      const at = this.standing();
      m.x += (at.x - m.x) * Math.min(1, S * 9);
      m.y = at.y;
      m.r += (0 - m.r) * S * 9;
    }
  }

  private settle() {
    if (!this.held) this.sheetAt = this.sheetTo;
    this.give = 0;
    this.told();
    for (const j of this.jars.values()) {
      j.px = j.x;
      j.pv = j.lv = 0;
      j.level = j.fill;
      j.h.fill(0);
      j.v.fill(0);
      for (const b of j.bits) Object.assign(b, { size: b.on ? 1 : 0, dy: 0, vy: 0, ox: 0, ov: 0, wait: 0 });
    }
    const m = this.m;
    const j = this.jars.get(this.scene?.win ?? "");
    m.until = 0;
    m.r = 0;
    if (j) Object.assign(m, { mode: "in", jar: j.id, x: j.px, y: this.seat(j) });
    else this.stand();
  }

  /* ---------- where things are ---------- */

  private box(j: Jar, p = this.pose()) {
    const rx = j.w / 2;
    const ry = Math.max(5, j.w * 0.072);
    const top = p.floor - p.tall;
    const bottom = p.floor;
    const inner = bottom - 9;
    return { rx, ry, top, bottom, inner, ix: rx - 4, low: inner - ry * 0.9, high: top + ry + 8 };
  }
  /** How high it is filled, in pixels down the page. */
  private filled(j: Jar, level = j.level, p = this.pose()) {
    const g = this.box(j, p);
    return g.low - Math.max(0, g.low - g.high) * level;
  }
  /** The surface at `u`, -1 at the left glass to 1 at the right. */
  private surface(j: Jar, u: number) {
    const f = ((u + 1) / 2) * (N - 1);
    const a = Math.max(0, Math.min(N - 2, Math.floor(f)));
    return this.filled(j) - (j.h[a] * (1 - (f - a)) + j.h[a + 1] * (f - a));
  }
  /** The middle of the dumpling's picture when it is in the jar: afloat with its face out, or sitting in sweets. */
  private seat(j: Jar, level = j.kind === "volume" ? this.surface(j, 0) : this.filled(j)) {
    return level + (j.kind === "volume" ? j.w * 0.05 : 0) + (BODY * (j.kind === "volume" ? 0.2 : 0.1) - FOOT) * this.m.size;
  }
  private standing() {
    const js = this.order.map((id) => this.jars.get(id)!);
    const p = this.pose();
    // between the first two, or beside the only one
    const x = js.length > 1 ? (js[0].px + js[1].px) / 2 : js.length ? js[0].px + js[0].w / 2 + this.m.size * 0.34 : this.w / 2;
    return { x, y: p.floor - 15 - FOOT * this.m.size };
  }
  private stand() {
    const at = this.standing();
    Object.assign(this.m, { mode: "stand", x: at.x, y: at.y, vx: 0, vy: 0, r: 0 });
  }

  private jump(to: string) {
    const m = this.m;
    if (this.look.still) return this.settle();
    if (m.mode === "off") this.stand();
    const from = this.jars.get(m.jar);
    if (from && m.mode === "in") this.dent(from, from.px, 0.5);
    const j = this.jars.get(to);
    // it lands where the jar will be: the keypad may be on its way out
    const p = this.rest(this.sheetTo);
    const goal = j ? { x: j.x, y: this.seat(j, this.filled(j, j.fill, p)) } : { x: this.standing().x, y: p.floor - 15 - FOOT * m.size };
    const over = Math.min(m.y, j ? p.floor - p.tall : goal.y) - m.size * (j ? 0.42 : 0.3);
    const up = Math.max(24, m.y - over);
    m.vy = -Math.sqrt(2 * 2100 * up);
    const time = -m.vy / 2100 + Math.sqrt((2 * Math.max(1, goal.y - (m.y - up))) / 2100);
    m.vx = (goal.x - m.x) / time;
    m.mode = "jump";
    m.jar = to;
    this.pull("wow", 4);
  }

  /** Something lands in a jar (1), or a finger does (less). */
  private dent(j: Jar, x: number, force: number) {
    const g = this.box(j);
    if (j.kind === "volume") {
      if (j.level < 0.02) return;
      const at = ((x - j.px) / (g.ix * 2) + 0.5) * (N - 1);
      for (let n = 0; n < N; n++) j.v[n] -= Math.exp(-((n - at) ** 2) / 14) * 560 * force;
      const y = this.surface(j, Math.max(-1, Math.min(1, (x - j.px) / g.ix)));
      for (let i = 0; i < 24 * force; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.25;
        const s = (210 + Math.random() * 330) * Math.sqrt(force);
        this.drops.push({ x: x + (Math.random() - 0.5) * 46 * force, y: y - 6, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 1.8 + Math.random() * 4, c: mix(j.color, WHITE, Math.random() * 0.3) });
      }
      return;
    }
    const top = g.inner - this.filled(j);
    for (const b of j.bits) {
      if (!b.on) continue;
      const near = Math.max(0, 1 - Math.abs(top - b.up) / (j.r * 7)) * (force < 1 ? Math.max(0, 1 - Math.abs(j.px - g.ix + b.x - x) / 60) : 1);
      b.vy -= near * (200 + Math.random() * 260) * force;
      b.ov += (Math.random() - 0.5) * near * 160 * force;
    }
  }

  /** Which sweets are in: those up to the level it is going to, with the sheet where it is going to. */
  private fill(j: Jar) {
    if (j.kind === "volume" || !this.scene) return;
    const tallest = this.rest(this.scene.shut.tall > this.scene.open.tall ? 0 : 1);
    const g = this.box(j, tallest);
    const stock = `${j.kind} ${j.w} ${Math.round(tallest.tall)} ${j.color.join()}`;
    if (j.stock !== stock) {
      j.stock = stock;
      j.r = j.w * (j.kind === "count" ? 0.128 : 0.078);
      const were = j.bits;
      j.bits = pile(g.ix * 2 - 2, g.inner - g.high + j.r, j.r, j.seed).map((b, i) => ({ ...b, on: were[i]?.on ?? false, size: were[i]?.size ?? 0, dy: 0, vy: 0, ox: 0, ov: 0, wait: 0 }));
      j.shades = [0, 1, 2, 3].map((k) => this.sweet(j.color, j.r, k, j.kind));
    }
    const p = this.rest(this.sheetTo);
    const to = this.box(j, p);
    const up = to.inner - this.filled(j, j.fill, p);
    let n = 0;
    for (const b of j.bits) {
      const on = j.fill > 0 && b.up < up + j.r * 0.35;
      if (on && !b.on) Object.assign(b, { size: 1, dy: -(p.tall - b.up + 30 + Math.random() * 60), vy: 0, wait: n++ * 0.011 });
      b.on = on;
    }
  }

  /** One sweet, or one egg, drawn once: three shades of it, and a dark one for the row behind. */
  private sweet(color: RGB, r: number, shade: number, kind: Kind) {
    const c = document.createElement("canvas");
    const s = (r * 1.13 + 2) * 2;
    c.width = c.height = Math.ceil(s * this.dpr);
    const x = c.getContext("2d")!;
    x.scale(this.dpr, this.dpr);
    x.translate(s / 2, s / 2);
    const egg = kind === "count";
    // (an egg is narrower than the ball it was packed as: drawn larger, so they touch)
    if (egg) x.scale(1.13, 1.13);
    const light = egg ? mix(color, WHITE, [0.68, 0.8, 0.74, 0.7][shade]) : mix(color, shade === 1 ? WHITE : this.look.ink, [0, 0.24, 0.1, 0.1][shade]);
    const base = shade === 3 ? mix(light, mix(color, this.look.ink, 0.5), 0.36) : light;
    const g = x.createRadialGradient(-r * 0.35, -r * 0.42, r * 0.1, 0, 0, r * 1.08);
    g.addColorStop(0, css(mix(base, WHITE, 0.55)));
    g.addColorStop(0.45, css(base));
    g.addColorStop(1, css(mix(base, this.look.ink, 0.24)));
    x.fillStyle = g;
    x.beginPath();
    x.ellipse(0, 0, r * (egg ? 0.8 : 1), r, 0, 0, TAU);
    x.fill();
    x.fillStyle = white(shade === 3 ? 0.3 : 0.78);
    x.beginPath();
    x.ellipse(-r * 0.32, -r * 0.45, r * 0.2, r * 0.13, -0.6, 0, TAU);
    x.fill();
    return c;
  }

  /* ---------- drawing ---------- */

  private paint() {
    if (!this.scene || !this.w) return;
    const x = this.ctx;
    const { amber } = this.look;
    x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    x.clearRect(0, 0, this.w, this.h);
    if (this.look.bare) {
      for (const j of this.jars.values()) this.jar(j);
      return;
    }
    const { floor } = this.pose();
    // the top of the shelf, seen a little from above
    const deep = 26;
    const q = x.createLinearGradient(0, floor - deep, 0, floor + 10);
    q.addColorStop(0, css(mix(amber, WHITE, 0.56)));
    q.addColorStop(1, css(mix(amber, WHITE, 0.24)));
    x.fillStyle = q;
    x.fillRect(0, floor - deep, this.w, deep + 12);
    x.fillStyle = css(mix(amber, WHITE, 0.74));
    x.fillRect(0, floor - deep, this.w, 1.5);
    const { clip } = this.scene;
    x.save();
    if (clip) {
      x.beginPath();
      x.rect(clip[0], 0, clip[1] - clip[0], this.h);
      x.clip();
    }
    if (this.m.mode === "stand" || (this.m.mode === "jump" && !this.m.jar && this.m.vy > 0)) {
      this.shade(this.m.x, floor - 14, this.m.size * 0.27, Math.max(0, 1 - (this.standing().y - this.m.y) / 90) * 0.26);
      this.buddy();
    }
    for (const id of this.order) {
      const j = this.jars.get(id)!;
      // (a page not laid out yet, or folded to nothing, has no room for one)
      if (j.w > 24) this.jar(j);
    }
    for (const d of this.drops) {
      x.fillStyle = css(d.c, 0.95);
      x.beginPath();
      x.arc(d.x, d.y, d.r, 0, TAU);
      x.fill();
      x.fillStyle = white(0.6);
      x.beginPath();
      x.arc(d.x - d.r * 0.3, d.y - d.r * 0.35, d.r * 0.28, 0, TAU);
      x.fill();
    }
    if (this.m.mode === "jump" && (this.m.jar || this.m.vy <= 0)) this.buddy();
    x.restore();
  }

  /** A soft round shadow on the shelf. */
  private shade(cx: number, cy: number, r: number, a: number) {
    if (a <= 0) return;
    const x = this.ctx;
    x.save();
    x.translate(cx, cy);
    x.scale(1, 0.16);
    const q = x.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.2);
    q.addColorStop(0, css(this.look.ink, a));
    q.addColorStop(1, css(this.look.ink, 0));
    x.fillStyle = q;
    x.beginPath();
    x.arc(0, 0, r * 1.2, 0, TAU);
    x.fill();
    x.restore();
  }

  private buddy() {
    const m = this.m;
    let face: Face = m.until ? m.face : (this.scene?.face ?? "idle");
    if (m.mode === "in" && !m.until) face = "idle";
    if (face === "idle" && !this.look.still && this.t % 4.2 > 4.05) face = "blink";
    const im = this.faces[face]?.naturalWidth ? this.faces[face] : this.faces.idle;
    if (!im?.naturalWidth) return;
    const x = this.ctx;
    x.save();
    x.translate(m.x, m.y);
    x.rotate(m.r);
    const pull = m.mode === "jump" ? Math.min(0.15, Math.abs(m.vy) / 6200) : 0;
    x.scale(1 - pull * 0.6, 1 + pull);
    x.drawImage(im, -m.size / 2, -m.size / 2, m.size, m.size);
    x.restore();
  }

  /** The jar's outline from its left shoulder, round its foot, to the right one. */
  private wall(cx: number, ix: number, top: number, b: number, ry: number) {
    const x = this.ctx;
    const turn = Math.min(ry + 15, Math.max(4, b - top));
    x.moveTo(cx - ix, top);
    x.lineTo(cx - ix, b - turn);
    x.bezierCurveTo(cx - ix, b - 3, cx - ix * 0.5, b, cx, b);
    x.bezierCurveTo(cx + ix * 0.5, b, cx + ix, b - 3, cx + ix, b - turn);
    x.lineTo(cx + ix, top);
  }

  private jar(j: Jar) {
    const x = this.ctx;
    const { ink } = this.look;
    const g = this.box(j);
    const { rx, ry, top, bottom, inner, ix } = g;
    const c = j.px;
    const some = j.level > 0.012;
    const across = (stops: [number, string][], half = ix) => {
      const q = x.createLinearGradient(c - half, 0, c + half, 0);
      for (const [at, color] of stops) q.addColorStop(at, color);
      return q;
    };

    // the light that comes through it onto the shelf, in its own color, and its shadow
    x.save();
    x.translate(c + rx * 0.36, bottom - 3);
    x.scale(1, 0.18);
    let q = x.createRadialGradient(0, 0, 2, 0, 0, rx * 1.4);
    q.addColorStop(0, css(j.color, 0.7 * Math.min(1, j.level * 1.5)));
    q.addColorStop(1, css(j.color, 0));
    x.fillStyle = q;
    x.beginPath();
    x.arc(0, 0, rx * 1.4, 0, TAU);
    x.fill();
    x.restore();
    this.shade(c, bottom - 2, rx * 0.98, 0.34);

    // the back of the glass, and the back of its lip
    x.beginPath();
    this.wall(c, rx, top, bottom, ry);
    x.closePath();
    x.fillStyle = across([[0, white(0.8)], [0.5, white(0.36)], [1, white(0.7)]], rx);
    x.fill();
    x.beginPath();
    x.ellipse(c, top, rx, ry, 0, 0, TAU);
    x.fillStyle = white(0.6);
    x.fill();
    this.lip(c, top, rx, ry, Math.PI, TAU);

    // what's in it, cut off by the glass at the sides and below, open above
    const inside = this.m.mode === "in" && this.m.jar === j.id;
    x.save();
    x.beginPath();
    this.wall(c, ix, Math.min(top, 0) - 400, inner, ry);
    x.closePath();
    x.clip();
    if (j.kind === "volume") this.drink(j, g, some, inside, across);
    else this.sweets(j, g, inside);
    // the glass is thicker to look through at its sides
    if (j.kind !== "volume" || !some) {
      x.fillStyle = across([[0, css(ink, 0.13)], [0.16, css(ink, 0)], [0.84, css(ink, 0)], [1, css(ink, 0.12)]]);
      x.fillRect(c - ix, top, ix * 2, inner - top);
    }
    x.restore();

    // the thick foot, lit by what stands in it
    x.beginPath();
    this.wall(c, rx, bottom - ry - 16, bottom, ry);
    x.lineTo(c + ix, inner - ry - 15);
    x.bezierCurveTo(c + ix, inner - 3, c + ix * 0.5, inner, c, inner);
    x.bezierCurveTo(c - ix * 0.5, inner, c - ix, inner - 3, c - ix, inner - ry - 15);
    x.closePath();
    q = x.createLinearGradient(0, inner - 8, 0, bottom);
    q.addColorStop(0, css(mix(j.color, WHITE, some ? 0.6 : 0.9), some ? 0.9 : 0.5));
    q.addColorStop(1, css(mix(j.color, WHITE, some ? 0.22 : 0.8), some ? 0.66 : 0.4));
    x.fillStyle = q;
    x.fill();

    // the walls and the light on them
    x.beginPath();
    this.wall(c, rx, top, bottom, ry);
    x.lineWidth = 1.6;
    x.strokeStyle = css(ink, 0.2);
    x.stroke();
    x.beginPath();
    this.wall(c, rx - 2.2, top + ry * 0.8, bottom - 2.2, ry);
    x.lineWidth = 1.5;
    x.strokeStyle = white(0.7);
    x.stroke();
    const tall = bottom - top;
    const bar = Math.max(3.5, rx * 0.12);
    const from = top + ry + 9;
    q = x.createLinearGradient(0, from, 0, from + tall * 0.6);
    q.addColorStop(0, white(0.9));
    q.addColorStop(1, white(0.14));
    x.fillStyle = q;
    pill(x, c - rx + rx * 0.17, from, bar, tall * 0.5, bar);
    x.fill();
    x.fillStyle = white(0.5);
    pill(x, c - rx + rx * 0.17, from + tall * 0.5 + 7, bar, 10, bar);
    x.fill();
    x.fillStyle = white(0.45);
    pill(x, c + rx - rx * 0.17 - 2.5, from + 6, 2.5, tall * 0.34, 2);
    x.fill();
    this.lip(c, top, rx, ry, 0, Math.PI);

    // up to here in the best one
    const win = this.scene?.win ? this.jars.get(this.scene.win) : null;
    if (win && win !== j && j.fill > 0 && j.short) {
      const y = this.filled(win);
      const gap = this.filled(j) - y;
      if (gap > 5) {
        x.save();
        x.setLineDash([1.5, 6]);
        x.lineCap = "round";
        x.lineWidth = 2.4;
        x.strokeStyle = css(ink, 0.42);
        x.beginPath();
        x.ellipse(c, y - ry * 0.5, ix - 3, ry * 0.8, 0, 0, Math.PI);
        x.stroke();
        x.restore();
        if (gap > 30) {
          x.font = `800 12px ${this.look.font}`;
          x.textAlign = "center";
          x.textBaseline = "middle";
          const wide = x.measureText(j.short).width + 16;
          const mid = y + gap / 2 + ry * 0.2;
          x.fillStyle = white(0.92);
          pill(x, c - wide / 2, mid - 11, wide, 22, 11);
          x.fill();
          x.fillStyle = css(ink, 0.86);
          x.fillText(j.short, c, mid + 0.5);
        }
      }
    }
  }

  /** The jar's rolled lip, half of it: the back goes under what is in the jar, the front over it. */
  private lip(c: number, top: number, rx: number, ry: number, from: number, to: number) {
    const x = this.ctx;
    const front = from === 0;
    x.save();
    x.lineCap = "round";
    for (const [width, color] of front ? ([[7.4, css(this.look.ink, 0.17)], [5, white(1)], [1.6, css(this.look.ink, 0.07)]] as const) : ([[5.4, css(this.look.ink, 0.13)], [3.2, white(0.96)]] as const)) {
      x.beginPath();
      x.ellipse(c, top + (front && width < 2 ? 1.4 : 0), rx, ry, 0, from, to);
      x.lineWidth = width;
      x.strokeStyle = color;
      x.stroke();
    }
    x.restore();
  }

  private drink(j: Jar, g: ReturnType<Jars["box"]>, some: boolean, inside: boolean, across: (stops: [number, string][]) => CanvasGradient) {
    const x = this.ctx;
    const { ink } = this.look;
    const { ix, ry, inner } = g;
    const c = j.px;
    if (!some) {
      if (inside) this.buddy();
      return;
    }
    const M = 26;
    const front: [number, number][] = [];
    const back: [number, number][] = [];
    for (let i = 0; i <= M; i++) {
      // closer together at the sides, where the edge turns
      const u = -Math.cos((Math.PI * i) / M);
      const e = Math.sqrt(Math.max(0, 1 - u * u)) * ry * 0.86;
      const y = this.surface(j, u);
      front.push([c + u * ix, y + e]);
      back.push([c + u * ix, y - e]);
    }
    const edge = () => front.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
    const pale = mix(j.color, WHITE, 0.46);
    x.beginPath();
    edge();
    for (let i = M; i >= 0; i--) x.lineTo(back[i][0], back[i][1]);
    x.closePath();
    x.fillStyle = across([[0, css(mix(pale, j.color, 0.35))], [0.36, css(mix(pale, WHITE, 0.42))], [1, css(mix(pale, j.color, 0.45))]]);
    x.fill();
    if (inside) this.buddy();
    const y = this.filled(j);
    x.beginPath();
    edge();
    x.lineTo(c + ix, inner);
    x.lineTo(c - ix, inner);
    x.closePath();
    let q = x.createLinearGradient(0, y, 0, inner);
    q.addColorStop(0, css(mix(j.color, WHITE, 0.12), 0.88));
    q.addColorStop(0.55, css(j.color, 0.95));
    q.addColorStop(1, css(mix(j.color, ink, 0.2), 0.98));
    x.fillStyle = q;
    x.fill();
    x.save();
    x.clip();
    x.fillStyle = across([[0, css(ink, 0.2)], [0.16, css(ink, 0)], [0.3, white(0.22)], [0.5, white(0)], [0.84, css(ink, 0)], [1, css(ink, 0.18)]]);
    x.fillRect(c - ix, y - 40, ix * 2, inner - y + 50);
    // light gathered at the foot of it, away from the lamp
    q = x.createRadialGradient(c + ix * 0.32, inner - 8, 2, c + ix * 0.32, inner - 8, ix * 0.95);
    q.addColorStop(0, white(0.34));
    q.addColorStop(1, white(0));
    x.fillStyle = q;
    x.fillRect(c - ix, y, ix * 2, inner - y);
    const deep = Math.max(1, inner - y);
    for (let b = 0; b < 9; b++) {
      const s = (this.t * (0.05 + b * 0.012) + b * 0.37) % 1;
      x.fillStyle = white(0.5 * (1 - s * 0.4));
      x.beginPath();
      x.arc(c - ix * 0.8 + ((b * 41 + j.seed * 7) % (ix * 1.6)) + Math.sin(this.t * 1.8 + b) * 2.4, inner - 6 - s * deep, 1.1 + (b % 3) * 0.8, 0, TAU);
      x.fill();
    }
    x.restore();
    x.beginPath();
    edge();
    x.lineWidth = 1.8;
    x.strokeStyle = white(0.64);
    x.stroke();
  }

  private sweets(j: Jar, g: ReturnType<Jars["box"]>, inside: boolean) {
    const x = this.ctx;
    const { ix, inner } = g;
    const left = j.px - ix + 1;
    const s = (j.r * 1.13 + 2) * 2;
    const seen = j.bits.filter((b) => b.size > 0 && b.wait <= 0);
    const put = (sprite: HTMLCanvasElement, px: number, py: number, size: number) => x.drawImage(sprite, px - (s / 2) * size, py - (s / 2) * size, s * size, s * size);
    // the row behind, darker, so the gaps in front aren't see-through
    for (const b of seen) put(j.shades[3], left + (ix * 2 - 2 - b.x) + b.ox, inner - b.up + b.dy - j.r * 0.7, b.size);
    const draw = (b: Bit) => {
      const px = left + b.x + b.ox;
      const py = inner - b.up + b.dy;
      if (j.kind !== "count") return put(j.shades[b.shade], px, py, b.size);
      x.save();
      x.translate(px, py);
      x.rotate(b.turn * 0.25 - 0.75);
      put(j.shades[b.shade], 0, 0, b.size);
      x.restore();
    };
    if (!inside) return seen.forEach(draw);
    // the top ones are in front of whoever sits in them, up to the chin (an egg is as big as a face)
    const up = inner - this.filled(j);
    const over = (b: Bit) => b.up > up - j.r * 0.7 && b.up + j.r < up + BODY * 0.2 * this.m.size;
    seen.forEach((b) => over(b) || draw(b));
    this.buddy();
    seen.forEach((b) => over(b) && draw(b));
  }
}

/** A color token as numbers (a canvas can't read var(--…)). */
export function tokenColor(name: string): RGB {
  const probe = document.createElement("i");
  probe.style.color = `var(${name})`;
  document.body.append(probe);
  const [r, g, b] = (getComputedStyle(probe).color.match(/[\d.]+/g) ?? ["0", "0", "0"]).map(Number);
  probe.remove();
  return [r, g, b];
}
