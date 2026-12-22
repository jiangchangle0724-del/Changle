/*
 * What moves the cards: one loop that writes every card's transform, so twenty of them can be in the
 * air while React draws nothing. A card is on a spring (it settles where it belongs, and can be caught
 * or sent elsewhere at any moment without a jump), in a flight (dealt, thrown, swept up: it takes a set
 * time, hops off the cloth and lands with a knock), or in the hand of whoever is dragging it.
 */
import { reduced } from "../../lib/motion";
import { EYE, LIE } from "./space";

/** Where a card is and how it lies: pixels from the table's middle, degrees, its size, how solid it is. */
export type Pose = { x: number; y: number; z: number; tilt: number; spin: number; flip: number; s: number; o: number };
const KEYS = ["x", "y", "z", "tilt", "spin", "flip", "s", "o"] as const;
const still = (): Pose => ({ x: 0, y: 0, z: 0, tilt: 0, spin: 0, flip: 0, s: 0, o: 0 });

export type How =
  /** settle there; `k` how eager, `c` how damped */
  | { by: "spring"; k?: number; c?: number }
  /** fly there in `ms`: `hop` pixels off the cloth, after `wait`; `v` the speed it was let go at (pixels a second); `slam` comes down late and hard */
  | { by: "fly"; ms: number; hop?: number; wait?: number; v?: { x: number; y: number }; slam?: boolean; land?: () => void; go?: () => void }
  /** be there */
  | { by: "jump" };

type Flight = { t: number; ms: number; from: Pose; v0: Pose; hop: number; slam: boolean; land?: () => void; go?: () => void };

class Body {
  now: Pose;
  vel = still();
  goal: Pose;
  k = 300;
  c = 30;
  fly: Flight | null = null;
  held = false;
  hop = 0;
  order = 0;
  asleep = true;
  el: HTMLElement | null = null;
  shade: HTMLElement | null = null;
  private wrote = "";
  private wroteShade = "";
  private wroteZ = NaN;
  private back: boolean | null = null;

  constructor(at: Pose) {
    this.now = { ...at };
    this.goal = { ...at };
  }

  step(dt: number): boolean {
    if (this.fly) return this.stepFly(dt);
    let busy = false;
    // short steps keep a stiff spring steady when a frame comes late
    const n = Math.ceil(dt / 0.008);
    const h = dt / n;
    for (const key of KEYS) {
      let p = this.now[key];
      let v = this.vel[key];
      const to = this.goal[key];
      for (let i = 0; i < n; i++) {
        v += (this.k * (to - p) - this.c * v) * h;
        p += v * h;
      }
      const fine = key === "s" || key === "o" ? 0.002 : 0.05;
      if (Math.abs(to - p) < fine && Math.abs(v) < fine * 20) {
        p = to;
        v = 0;
      } else busy = true;
      this.now[key] = p;
      this.vel[key] = v;
    }
    return busy || this.held;
  }

  private stepFly(dt: number): boolean {
    const f = this.fly!;
    const before = f.t;
    f.t += dt * 1000;
    if (f.t < 0) return true;
    if (before < 0) f.go?.();
    const p = Math.min(1, f.t / f.ms);
    const T = f.ms / 1000;
    const p2 = p * p;
    const p3 = p2 * p;
    const h00 = 2 * p3 - 3 * p2 + 1;
    const h10 = p3 - 2 * p2 + p;
    const h01 = -2 * p3 + 3 * p2;
    for (const key of KEYS) {
      const a = f.from[key];
      const b = this.goal[key];
      if (key === "flip") {
        // over in the middle of the flight: already face up when it comes down
        const q = Math.max(0, Math.min(1, (p - 0.08) / 0.7));
        this.now.flip = a + (b - a) * q * q * (3 - 2 * q);
      } else if (key === "o") this.now.o = a + (b - a) * (b < a ? Math.max(0, (p - 0.7) / 0.3) : Math.min(1, p * 4));
      else {
        const was = this.now[key];
        this.now[key] = h00 * a + h10 * T * f.v0[key] + h01 * b;
        this.vel[key] = (this.now[key] - was) / dt;
      }
    }
    const q = f.slam ? Math.pow(p, 1.7) : p;
    this.hop = f.hop * 4 * q * (1 - q);
    if (p < 1) return true;
    this.hop = 0;
    this.fly = null;
    this.vel = still();
    this.now = { ...this.goal };
    f.land?.();
    // (what it landed with may have sent it off again)
    return !!this.fly;
  }

  write(P: number) {
    const { el, now: n } = this;
    if (!el) return;
    const back = Math.cos((n.flip * Math.PI) / 180) < 0;
    const y = n.y - this.hop * COS;
    const z = n.z + this.hop * SIN;
    const flip = back ? n.flip - 180 : n.flip;
    const t = `perspective(${P.toFixed(1)}px) translate3d(${n.x.toFixed(2)}px,${y.toFixed(2)}px,${z.toFixed(2)}px) rotateX(${n.tilt.toFixed(2)}deg) rotateZ(${n.spin.toFixed(2)}deg) rotateY(${flip.toFixed(2)}deg) scale(${n.s.toFixed(4)})`;
    const o = Math.max(0, Math.min(1, n.o)).toFixed(3);
    if (t + o !== this.wrote) {
      this.wrote = t + o;
      el.style.transform = t;
      el.style.opacity = o;
      el.style.visibility = n.o < 0.01 ? "hidden" : "visible";
    }
    if (back !== this.back) {
      this.back = back;
      el.classList.toggle("is-down", back);
    }
    // in the air, over everything lying on the table
    const order = this.order + (this.fly && this.fly.t > 0 ? 200 : 0) + (this.held ? 600 : 0);
    if (order !== this.wroteZ) {
      this.wroteZ = order;
      el.style.zIndex = String(order);
    }
    const sh = this.shade;
    if (!sh) return;
    // its shadow stays on the cloth, softer and farther off the higher the card
    const up = this.hop / (P / EYE);
    const dark = Math.max(0, Math.min(1, n.tilt / LIE)) * n.o * Math.max(0.25, 1 - up * 1.1);
    const st = dark < 0.02 ? "" : `perspective(${P.toFixed(1)}px) translate3d(${(n.x + this.hop * 0.16).toFixed(2)}px,${(n.y + this.hop * 0.1).toFixed(2)}px,${n.z.toFixed(2)}px) rotateX(${n.tilt.toFixed(2)}deg) rotateZ(${n.spin.toFixed(2)}deg) scale(${(n.s * (1 + up * 0.35)).toFixed(4)})`;
    if (st + dark.toFixed(2) !== this.wroteShade) {
      this.wroteShade = st + dark.toFixed(2);
      if (st) sh.style.transform = st;
      sh.style.opacity = dark.toFixed(2);
    }
  }
}

const SIN = Math.cos((LIE * Math.PI) / 180);
const COS = Math.sin((LIE * Math.PI) / 180);

export class Engine {
  private bodies = new Map<string, Body>();
  private raf = 0;
  private last = 0;
  /** the eye's distance in pixels: set with the layout */
  P = 600;

  /** A card's elements, when React has drawn it (null: gone). */
  bind(key: string, el: HTMLElement | null, shade: HTMLElement | null) {
    const b = this.bodies.get(key);
    if (!b) return;
    b.el = el;
    b.shade = shade;
    if (el) b.write(this.P);
  }

  has = (key: string) => this.bodies.has(key);

  /** Where a card is right now (to start another from there). */
  at(key: string): Pose | null {
    const b = this.bodies.get(key);
    return b ? { ...b.now, y: b.now.y, z: b.now.z } : null;
  }

  add(key: string, at: Pose, order: number) {
    const b = new Body(at);
    b.order = order;
    this.bodies.set(key, b);
  }

  drop(key: string) {
    this.bodies.delete(key);
  }

  clear() {
    this.bodies.clear();
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  /** Send a card somewhere. */
  aim(key: string, to: Pose, how: How, order?: number) {
    const b = this.bodies.get(key);
    if (!b) return;
    if (order !== undefined) b.order = order;
    b.held = false;
    b.goal = { ...to };
    if (how.by === "jump" || reduced()) {
      const wait = how.by === "fly" ? how.wait ?? 0 : 0;
      const far = Math.hypot(b.now.x - to.x, b.now.y - to.y) > 4 || Math.abs(b.now.flip - to.flip) > 90;
      b.fly = null;
      b.hop = 0;
      b.vel = still();
      // no sliding and no flying: it fades in where it belongs
      b.now = { ...to, o: how.by === "fly" && far && to.o > 0 ? 0 : to.o };
      b.k = 160;
      b.c = 26;
      if (how.by === "fly") window.setTimeout(() => (how.go?.(), how.land?.()), Math.min(wait, 600));
    } else if (how.by === "spring") {
      b.fly = null;
      b.hop = 0;
      b.k = how.k ?? 300;
      b.c = how.c ?? 30;
    } else {
      const v0 = still();
      const T = how.ms / 1000;
      if (how.v) {
        // as fast as it was thrown, but never so fast that it would fly past and have to come back
        const keep = (v: number, d: number) => (v * d > 0 ? Math.sign(d) * Math.min(Math.abs(v), (2.7 * Math.abs(d)) / T) : Math.sign(v) * Math.min(Math.abs(v), (0.5 * Math.abs(d) + 12) / T));
        v0.x = keep(how.v.x, to.x - b.now.x);
        v0.y = keep(how.v.y, to.y - b.now.y);
        v0.z = (to.z - b.now.z) * (1.5 / T);
      } else {
        // off quickly, in gently
        v0.x = (to.x - b.now.x) * (1.7 / T);
        v0.y = (to.y - b.now.y) * (1.7 / T);
        v0.z = (to.z - b.now.z) * (1.2 / T);
      }
      v0.spin = how.v ? b.vel.spin * 0.5 : 0;
      b.fly = { t: -(how.wait ?? 0), ms: how.ms, from: { ...b.now }, v0, hop: how.hop ?? 0, slam: !!how.slam, land: how.land, go: how.go };
    }
    this.wake(b);
  }

  /** The finger has it. */
  hold(key: string, to: Pose) {
    const b = this.bodies.get(key);
    if (!b) return;
    b.fly = null;
    b.hop = 0;
    b.held = true;
    b.goal = { ...to };
    b.k = 1500;
    b.c = 72;
    if (reduced()) b.now = { ...to };
    this.wake(b);
  }

  /** A knock from the cloth: what lies there jumps a little. */
  jolt(keys: string[], strength: number) {
    if (reduced()) return;
    for (const key of keys) {
      const b = this.bodies.get(key);
      if (!b || b.fly || b.held) continue;
      const turn = (Math.random() - 0.5) * 9 * strength;
      b.goal = { ...b.goal, spin: b.goal.spin + turn };
      b.fly = { t: 0, ms: 150 + 90 * strength, from: { ...b.now }, v0: still(), hop: (this.P / EYE) * 0.11 * strength, slam: false };
      this.wake(b);
    }
  }

  private wake(b: Body) {
    b.asleep = false;
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (t: number) => {
    // real time, so a slow phone drops frames and not behind (but a page that was away picks up where it was)
    const dt = Math.max(0.001, Math.min(0.25, (t - this.last) / 1000));
    this.last = t;
    let busy = false;
    for (const b of [...this.bodies.values()]) {
      if (b.asleep) continue;
      const on = b.step(dt);
      b.write(this.P);
      if (on) busy = true;
      else b.asleep = true;
    }
    this.raf = busy ? requestAnimationFrame(this.frame) : 0;
  };

  /** Draw everything again where it is (the screen changed size). */
  redraw() {
    for (const b of this.bodies.values()) b.write(this.P);
  }
}
