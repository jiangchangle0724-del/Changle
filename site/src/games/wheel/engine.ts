import type { Face, Spot } from "./face";
import { DISC, MIN_TRAVEL, mod, near, turn, under, type Ring, type Turn } from "../../shared/wheelSpin";

/**
 * 命运转盘 · the wheel's own clock. It knows where the disc is (under a finger, coasting back from a
 * nudge, in a real spin, at rest), and what the room does about it: how close the eye is, which bulbs
 * are lit, what 骰子团子 is up to. Every frame it hands a `Look` to whatever draws it (world.ts in 3D,
 * flat.ts where there's no graphics chip). No React and no DOM here, so a frame never waits for either.
 */

export const BULBS = 28;

export type Look = {
  /** degrees, clockwise */
  turned: number;
  /** deg/s, for the picture's blur and the sound */
  speed: number;
  /** degrees of the disc the flapper is pushed along by the peg on it (0: hanging straight) */
  bend: number;
  /** how far in the eye is: 0 the whole wheel, 1 up close to the flapper */
  near: number;
  /** up close, how far the flapper has moved over to the left, making room for what comes up on the right: 0 to 1 */
  aside: number;
  /** the eye's own small sway, -1 to 1 each way */
  swayX: number;
  swayY: number;
  /** how bright each bulb is, 0 to 1 or more, clockwise from the top */
  bulbs: Float32Array;
  /** the slice that is lit (it landed) and how far it has come up; the others go down by as much */
  lit: { i: number; k: number } | null;
  /** up close, how far the eye has gone over to the landed slice's words (0 to 1 of the way, face.ts `towardWords`) */
  drift: number;
  /** the toy that jumps off the slice, 0 (on it) to 1 */
  pop: number;
  /** the light behind the wheel: how strong, and the slice whose colour it has (null: the room's own) */
  glow: number;
  glowOf: number | null;
  /** the disc turning over to its other side, in half turns (0: flat to the eye) */
  flip: number;
  /** 骰子团子: how it squashes, leans (radians), and how far it is looking up at the flapper */
  squash: number;
  lean: number;
  up: number;
  mood: Mood;
  /** seconds, for whatever drifts */
  t: number;
};
/**
 * Whatever draws the wheel: three.js (world.ts), or a flat canvas where there's no graphics chip
 * (flat.ts). Both sit at the same place in the page, so one can take over from the other mid-game.
 */
export type Painter = {
  resize(w: number, h: number, dpr: number): void;
  /** where the wheel sits in the canvas, in its pixels: the middle, and the radius out to the frame's edge */
  place(x: number, y: number, r: number): void;
  /** the room's own colour */
  setGel(hex: string): void;
  /** the picture on the disc, and where each slice's toy is on it */
  setFace(face: HTMLCanvasElement, ring: Ring, colors: readonly string[], spots: readonly Spot[]): void;
  /** 骰子团子 on the hub, as it looks now: from the front, and looking up at the flapper */
  setHost(front: HTMLImageElement | null, up: HTMLImageElement | null): void;
  /** the toy that jumps off the slice when it lands */
  setPop(img: CanvasImageSource | null): void;
  /** a handful of sparks from under the flapper */
  sparks(color: string, n: number, power: number): void;
  render(look: Look, dt: number): void;
  /** true while sparks are still flying */
  busy(): boolean;
  /** the end of the night takes the wheel over, or (null) hands it back as it was */
  open(show: Show | null): void;
  dispose(): void;
};
/**
 * The end of the night (finale/): from 结束 on it says where the wheel is in place of the wheel's own clock, and
 * draws the stage and whoever is on it over what a painter draws, each painter its own way.
 */
export type Show = {
  frame(now: number): Look;
  /** what is on the disc from now on (null: still what was) */
  readonly face: Face | null;
  /** nothing much moves: every other frame will do */
  readonly calm: boolean;
  /** nobody has touched it for a while and it has come to a stand: only the lights breathe */
  readonly resting: boolean;
  /** the room the page has for it: half the height of its box, the wheel's radius there, and half its width (pixels) */
  place(half: number, r: number, wide: number): void;
  /** a finger turns the stage, and lets go of it (degrees, degrees a second) */
  drag(by: number): void;
  drop(speed: number): void;
};
/** What the end of the night adds to a painter's picture, once a frame, just before it is seen. */
export type Extra = {
  draw(look: Look, dt: number): void;
  dispose(): void;
  /** (drawn flat) how the wheel lies: how tall it still looks for its width, how much larger it is than on the page, how far down from its place (pixels), and how much of the flapper is left; `host`: 骰子团子 is drawn with everybody else now */
  lay?: () => { tall: number; size: number; down: number; flap: number; host: boolean };
};
/** How far the disc's picture smears along its turn at this speed: half of what it covers in a frame (degrees). Nothing while the words can be read. */
export const smearOf = (speed: number) => (Math.abs(speed) < 320 ? 0 : Math.min(15, ((Math.abs(speed) - 320) / 60) * 0.72));

/** the whole wheel with its frame, in disc radii */
export const OUTER = 1.2;
/** up close, a disc radius is this much of the screen's height (both painters) */
export const NEAR_R = 0.545;

/** A wheel that just stands there, all its bulbs on (the little ones in the shop). */
export const restingLook = (turned: number): Look => ({
  turned,
  speed: 0,
  bend: 0,
  near: 0,
  aside: 0,
  swayX: 0,
  swayY: 0,
  bulbs: new Float32Array(BULBS).fill(0.8),
  lit: null,
  drift: 0,
  pop: 0,
  glow: 0,
  glowOf: null,
  flip: 0,
  squash: 0,
  lean: 0,
  up: 0,
  mood: "idle",
  t: 0,
});

export type Mood = "idle" | "blink" | "left" | "right" | "wave" | "cheer" | "dizzy" | "wow";

export type Cue = {
  /** a peg went past the flapper: the slice that came up, how fast the disc was going (deg/s), whose doing */
  click?: (slice: number, speed: number, by: "hand" | "spin") => void;
  /** a real spin began: this phone's own hand's, or one that came from the table (`play`), `late` seconds ago */
  spin?: (t: Turn, own: boolean, late: number) => void;
  /** it stands still on this slice */
  land?: (slice: number) => void;
  /** a real spin was cut short: another wheel went on in the middle of it, and it lands nowhere */
  cut?: () => void;
  /** a nudge: it went nowhere much, and decides nothing */
  nudge?: () => void;
  /** the disc has turned its other side to the eye */
  flipped?: () => void;
};

/** A finger's speed counts for a bit more than it is, so a normal flick is a good spin. */
const LIFT = 1.45;
const TOP_SPEED = 2300;
/** the disc turning over (ms) */
const FLIP = 620;
/** how long the wheel's own light show goes on after it lands (s) */
const SHOW = 1.6;

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x: number) => {
  const k = clamp(x);
  return k * k * (3 - 2 * k);
};

/** Something that follows its goal on a critically damped spring: it can be sent elsewhere at any moment. */
export class Follow {
  v = 0;
  constructor(
    public x: number,
    public to = x,
    public tau = 0.2,
  ) {}
  step(dt: number) {
    const w = 1 / this.tau;
    const n = Math.max(1, Math.ceil(dt * 120));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (w * w * (this.to - this.x) - 2 * w * this.v) * h;
      this.x += this.v * h;
    }
    if (Math.abs(this.to - this.x) < 4e-4 && Math.abs(this.v) < 2e-3) {
      this.x = this.to;
      this.v = 0;
    }
    return this.x;
  }
  get moving() {
    return this.x !== this.to || this.v !== 0;
  }
  jump(x: number) {
    this.x = this.to = x;
    this.v = 0;
  }
}

/** One that rings a little past its goal and comes back (a flapper let go, a toy landing). */
class Ringing {
  v = 0;
  constructor(
    public x: number,
    public to = x,
    private k = 420,
    private d = 13,
  ) {}
  step(dt: number) {
    const n = Math.max(1, Math.ceil(dt * 240));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (this.k * (this.to - this.x) - this.d * this.v) * h;
      this.x += this.v * h;
    }
    if (Math.abs(this.to - this.x) < 5e-4 && Math.abs(this.v) < 5e-3) {
      this.x = this.to;
      this.v = 0;
    }
    return this.x;
  }
  get moving() {
    return this.x !== this.to || this.v !== 0;
  }
  jump(x: number) {
    this.x = this.to = x;
    this.v = 0;
  }
}

type State =
  | { k: "rest" }
  | { k: "hand"; trail: { t: number; a: number }[]; went: number }
  /** running down: a nudge finding its place, or a real spin */
  | { k: "run"; at: number; turn: Turn; real: boolean; told: number };

export class Wheel {
  turned = 0;
  ring: Ring;
  state: State = { k: "rest" };
  cue: Cue = {};
  /** reduced motion: nothing travels, the eye stays where it is, a spin goes to its slice after a beat */
  still = false;
  /** the eye comes in close for a spin (not on the big screen's own framing, nor sideways, unless asked) */
  zoom = 1;

  private flap = new Ringing(0, 0, 900, 17);
  private near = new Follow(0, 0, 0.42);
  private beside = new Follow(0, 0, 0.16);
  private popped = new Ringing(0, 0, 150, 13);
  private litK = new Follow(0, 0, 0.09);
  private drift = new Follow(0, 0, 0.2);
  private litI: number | null = null;
  private landedAt = -99;
  private sq = new Ringing(0, 0, 300, 11);
  private leaning = new Ringing(0, 0, 60, 9);
  private up = new Follow(0, 0, 0.16);
  private glow = new Follow(0.32, 0.32, 0.3);
  private bulbs = new Float32Array(BULBS);
  /** what 骰子团子 is up to, and whether it can't bear to look (the last moments of a spin) */
  mood: Mood = "idle";
  hiding = false;
  /** sparks asked for and not yet drawn */
  bursts: { color: string; n: number; power: number }[] = [];
  private moodUntil = 0;
  private blinkAt = 3;
  private turning: { at: number; mid: (() => void) | null } | null = null;
  private last = 0;
  private slack = 0;
  private charge = 0;
  private charging = false;
  private rub: { held: number; side: number } = { held: -1, side: 0 };
  /** the last time anything moved, for drawing less often when nothing does */
  private stirred = 0;

  constructor(ring: Ring) {
    this.ring = ring;
  }

  get slice() {
    return under(this.ring, this.turned);
  }
  /** the slice that is lit, while it is */
  get landed() {
    return this.litK.to ? this.litI : null;
  }
  get flipping() {
    return this.turning !== null;
  }
  get spinning() {
    return this.state.k === "run" && this.state.real;
  }

  /** New slices: the disc keeps the one at the flapper there if it still can. */
  setRing(ring: Ring, slice?: number) {
    const cut = this.spinning;
    this.ring = ring;
    if (this.state.k !== "rest") this.state = { k: "rest" };
    if (slice !== undefined) this.turned = -ring.mid[Math.min(slice, ring.mid.length - 1)];
    this.rub = { held: -1, side: 0 };
    if (this.litI !== null && this.litI >= ring.mid.length) {
      this.litI = null;
      this.litK.jump(0);
      this.drift.jump(0);
      this.popped.jump(0);
    }
    if (cut) this.cue.cut?.();
  }

  /** Sit at this angle at once, with nothing said (a game picked up again, a phone arriving mid-game). */
  rest(turned: number) {
    this.turned = turned;
    this.state = { k: "rest" };
    this.rub = { held: -1, side: 0 };
  }

  /* ---------- the hand ---------- */

  grab(now: number) {
    if (this.spinning || this.turning) return false;
    this.state = { k: "hand", trail: [{ t: now, a: this.turned }], went: 0 };
    this.stirred = now;
    return true;
  }

  drag(by: number, now: number) {
    if (this.state.k !== "hand") return;
    this.state.went += Math.abs(by);
    // no more than a slice at a time past the flapper, so a quick finger still clicks every peg
    const n = Math.max(1, Math.ceil(Math.abs(by) / 4));
    for (let i = 0; i < n; i++) this.slip(by / n);
    const trail = this.state.trail;
    trail.push({ t: now, a: this.turned });
    while (trail.length > 2 && now - trail[0].t > 90) trail.shift();
    this.leaning.v -= by * 0.012;
  }

  /** Turn the disc a little by hand: the flapper bends round a peg and lets go. */
  private slip(by: number) {
    const { ring, rub } = this;
    this.turned += by;
    if (ring.peg.length < 2 || !by) return;
    const way = by > 0 ? 1 : -1;
    if (rub.side) {
      const r = near(ring.peg[rub.held] + this.turned) * rub.side;
      if (r >= DISC.slip) {
        rub.side = 0;
        this.cue.click?.(this.slice, 0, "hand");
      } else if (r < -DISC.meet) rub.side = 0;
    }
    if (!rub.side)
      for (let i = 0; i < ring.peg.length; i++) {
        const r1 = near(ring.peg[i] + this.turned) * way;
        const r0 = r1 - Math.abs(by);
        if (r0 < -DISC.meet && r1 >= -DISC.meet && r1 < 90) {
          if (r1 >= DISC.slip) this.cue.click?.(this.slice, 0, "hand");
          else {
            rub.held = i;
            rub.side = way;
          }
          break;
        }
      }
  }

  release(now: number, idle: number) {
    if (this.state.k !== "hand") return;
    const { trail } = this.state;
    const a = trail[0];
    const b = trail[trail.length - 1];
    // a finger that stopped before it lifted lets go of a wheel that stands still
    const v = idle > 90 || b.t <= a.t ? 0 : ((b.a - a.a) / (b.t - a.t)) * 1000;
    this.fling(clamp(v * LIFT, -TOP_SPEED, TOP_SPEED), now);
  }

  /* ---------- spinning ---------- */

  /** Let it go at this speed (deg/s). Real only if it gets round far enough. `quiet`: nobody did it, so it never counts, and nobody is told to push harder. */
  fling(speed: number, now: number, quiet = false): Turn {
    // (the same angle, within one turn: what the rooms server starts from too)
    this.turned %= 360;
    const t = turn(this.ring, this.turned, speed);
    const real = !quiet && Math.abs(t.to - t.from) >= MIN_TRAVEL;
    this.run(t, real, now, true);
    if (!real && !quiet && Math.abs(speed) > 30) this.cue.nudge?.();
    return t;
  }

  /** The same fling on another phone: from the same place at the same speed. `late`: how long ago it left (s). */
  play(from: number, speed: number, now: number, late = 0) {
    // (this phone's disc may have been nudged a little since: it slides into step in the first moments)
    this.slack = late > 0.5 ? 0 : near(this.turned - from);
    this.turned = from;
    this.run(turn(this.ring, from, speed), true, now - late * 1000, false, late);
  }

  private run(t: Turn, real: boolean, now: number, own: boolean, late = 0) {
    this.rub = { held: -1, side: 0 };
    this.state = { k: "run", at: now, turn: t, real, told: 0 };
    this.stirred = now;
    if (own) this.slack = 0;
    if (!real) return;
    this.unlight();
    this.feel("wow", 500);
    this.sq.v -= 5;
    this.cue.spin?.(t, own, late);
  }

  /* ---------- what the room does ---------- */

  /** Light a slice (it landed) and let its toy jump off; `show` false: already lit, no fuss (a game picked up again). */
  light(i: number, now: number, show = true) {
    this.litI = i;
    this.litK.to = 1;
    this.drift.to = 1;
    if (!show) {
      this.litK.jump(1);
      this.drift.jump(1);
    }
    this.landedAt = show && !this.still ? now / 1000 : -99;
    this.popped.to = show ? 1 : 0;
    if (this.still) {
      this.litK.jump(1);
      this.popped.x = this.popped.to;
    }
    this.stirred = now;
  }
  unlight() {
    this.drift.to = 0;
    this.litK.to = 0;
    this.popped.to = 0;
  }
  /** A card or the names are up on the right (a phone held sideways, the big screen): the wheel makes room. */
  makeRoom(on: boolean) {
    this.beside.to = on ? 1 : 0;
    if (this.still) this.beside.jump(this.beside.to);
  }
  /** Up close at once: a phone that arrives when it has already landed. */
  close() {
    this.near.jump(this.still ? 0 : this.zoom);
    this.up.jump(this.zoom && !this.still ? 1 : 0);
  }
  /** Bring the eye back out to the whole wheel. */
  away() {
    // (quicker out than in: the next one is waiting)
    this.near.tau = 0.2;
    this.near.to = 0;
    this.up.to = 0;
  }
  feel(m: Mood, ms = 0) {
    this.mood = m;
    this.moodUntil = ms ? this.last + ms : 0;
  }
  burst(color: string, n: number, power = 1) {
    if (!this.still) this.bursts.push({ color, n, power });
  }
  poke(now: number) {
    this.sq.v += 6;
    this.stirred = now;
    this.feel(Math.random() < 0.5 ? "wow" : "cheer", 900);
  }
  /** Turn the disc over; `mid` runs at the moment it is edge-on, to put the other picture on (always from a frame, never from inside this call). */
  flip(mid: () => void, now: number) {
    // (reduced motion: the other side is simply up at the next frame)
    this.turning = { at: this.still ? now - FLIP : now, mid };
    this.stirred = now;
    this.sq.v -= 4;
  }
  /** The button held down: the wheel winds back and the bulbs fill up. */
  hold(on: boolean, now: number) {
    this.charging = on;
    this.stirred = now;
  }
  get power() {
    return this.charge;
  }

  /** Whether anything is on the move (the picture then needs every frame). */
  busy(now: number) {
    return (
      this.state.k !== "rest" ||
      this.charging ||
      this.charge > 0 ||
      this.near.moving ||
      this.beside.moving ||
      this.popped.moving ||
      this.litK.moving ||
      this.drift.moving ||
      this.flap.moving ||
      this.sq.moving ||
      this.up.moving ||
      this.turning !== null ||
      now / 1000 - this.landedAt < SHOW ||
      now - this.stirred < 400
    );
  }

  frame(now: number): Look {
    const dt = clamp((now - this.last) / 1000, 0, 0.12);
    this.last = now;
    // (reduced motion: nothing drifts, winks or blinks either)
    const t = this.still ? 0 : now / 1000;
    let speed = 0;
    let bend: number | null = null;
    const s = this.state;
    if (s.k === "run") {
      const at = (now - s.at) / 1000;
      const end = s.turn.time;
      if (this.still && s.real) {
        // no travelling: a held breath, then there
        if (at >= 0.42) this.settle(s, now);
      } else {
        const p = s.turn.at(at);
        this.turned = p.turned + (at < 0.6 ? this.slack * (1 - ease(at / 0.6)) : 0);
        speed = p.speed;
        bend = p.bend;
        const clicks = s.turn.clicks;
        while (s.told < clicks.length && clicks[s.told].t <= at) {
          const c = clicks[s.told++];
          this.cue.click?.(c.i, c.v, "spin");
        }
        if (at >= end) this.settle(s, now);
      }
      if (s.real && !this.still) {
        // in close by the time it slows down, creeping closer until it stops
        const left = end - at;
        this.near.tau = 0.5;
        this.near.to = this.zoom * (0.9 * ease((at - 0.12) / 0.5) + 0.1 * ease(1 - left / 1.8));
        this.up.to = this.zoom ? ease((at - 0.35) / 0.4) : 0;
        this.leaning.to = clamp(-speed / 2600, -0.3, 0.3);
        this.hiding = left < 1.5 && left > 0.12;
      }
    } else if (s.k === "hand") {
      if (this.rub.side) bend = near(this.ring.peg[this.rub.held] + this.turned) + this.rub.side * DISC.meet;
      const a = s.trail[0];
      const b = s.trail[s.trail.length - 1];
      speed = b.t > a.t && now - b.t < 60 ? ((b.a - a.a) / (b.t - a.t)) * 1000 : 0;
      if (Math.abs(speed) > 25 && !this.moodUntil) this.mood = speed > 0 ? "right" : "left";
    } else this.leaning.to = 0;

    // the flapper follows the peg that holds it, and rings when it is let go
    if (bend !== null && bend !== 0) {
      this.flap.v = (bend - this.flap.x) / Math.max(dt, 1 / 120);
      this.flap.x = bend;
    } else {
      this.flap.to = 0;
      this.flap.step(dt);
    }

    // the button held down
    if (this.charging) this.charge = Math.min(1, this.charge + dt / 0.9);
    else if (this.charge > 0) this.charge = Math.max(0, this.charge - dt * 6);

    // 骰子团子
    if (this.moodUntil && now > this.moodUntil) {
      this.moodUntil = 0;
      this.mood = "idle";
    } else if (!this.moodUntil && s.k === "rest") {
      if (this.mood === "left" || this.mood === "right") this.mood = "idle";
      if (t > this.blinkAt) {
        this.mood = "blink";
        this.moodUntil = now + 130;
        this.blinkAt = t + 2.4 + 2.8 * mod(t * 0.618, 1);
      }
    }
    this.sq.step(dt);
    this.leaning.step(dt);

    // turning over
    let flip = 0;
    if (this.turning) {
      const f = (now - this.turning.at) / FLIP;
      const k = ease(f);
      if (k >= 0.5 && this.turning.mid) {
        const mid = this.turning.mid;
        this.turning.mid = null;
        mid();
      }
      flip = this.turning.mid ? k : k - 1;
      if (f >= 1) {
        flip = 0;
        this.turning = null;
        this.cue.flipped?.();
      }
    }

    this.shine(t, speed);
    const since = t - this.landedAt;
    this.glow.to = this.litI !== null && this.litK.to ? 0.85 : s.k === "run" && s.real ? 0.5 : 0.32;
    // the light behind breathes once when it lands
    const flare = since >= 0 && since < 0.7 ? 0.7 * (1 - since / 0.7) ** 2 : 0;
    const lit = this.litI !== null && this.litK.step(dt) > 0.001 ? { i: this.litI, k: this.litK.x } : null;
    const sway = this.still ? 0 : 1;
    return {
      turned: this.turned - 14 * ease(this.charge) * sway,
      speed,
      bend: this.flap.x,
      near: this.near.step(dt),
      aside: this.beside.step(dt),
      swayX: sway * Math.sin(t * 0.42),
      swayY: sway * Math.sin(t * 0.31 + 1),
      bulbs: this.bulbs,
      lit,
      drift: this.drift.step(dt),
      pop: this.popped.step(dt),
      glow: this.glow.step(dt) + flare,
      glowOf: lit ? lit.i : s.k === "run" && s.real ? this.slice : null,
      flip,
      squash: this.sq.x * 0.1 + 0.12 * ease(this.charge),
      lean: this.leaning.x,
      up: this.up.step(dt),
      mood: this.mood,
      t,
    };
  }

  private settle(s: Extract<State, { k: "run" }>, now: number) {
    this.turned = s.turn.to;
    // the flapper stays leaning on a peg it couldn't pass
    this.rub = { held: -1, side: 0 };
    this.state = { k: "rest" };
    this.leaning.to = 0;
    this.hiding = false;
    if (s.real) {
      this.near.to = this.still ? 0 : this.zoom * 1.05;
      this.cue.land?.(s.turn.index);
    }
    this.stirred = now;
  }

  /** The bulbs: a slow wink at rest, a chase in a spin that closes in on the flapper as it slows, three flashes when it lands. */
  private shine(t: number, speed: number) {
    const b = this.bulbs;
    const n = BULBS;
    const s = this.state;
    const since = t - this.landedAt;
    const v = Math.abs(speed);
    for (let i = 0; i < n; i++) {
      // how far round from the flapper, 0 (at it) to 1 (the foot)
      const off = Math.min(i, n - i) / (n / 2);
      let k: number;
      if (this.charge > 0) k = clamp((this.charge * 1.12 - off) * 8, 0.12, 1.15);
      else if (since >= 0 && since < SHOW && !this.still) k = since < 0.62 ? (Math.floor(since / 0.105) % 2 ? 0.12 : 1.35) : 0.35 + 0.75 * clamp(1 - Math.abs(mod(since * 1.7 - off, 1) - 0.5) * 3);
      else if (s.k === "run" && s.real && !this.still) {
        // four lights running against the disc, and the dark closing in from the foot
        const run = clamp(1 - mod(i / 7 + (speed > 0 ? 1 : -1) * t * (0.6 + v / 700), 1) * 2.2);
        const open = clamp((0.12 + v / 260 - off) * 5);
        const slow = clamp(1 - v / 240);
        k = open * (0.2 + run * (1 - slow) + slow * (0.75 + 0.25 * Math.sin(t * 16)));
      } else if (s.k === "hand") k = 0.75;
      else k = 0.3 + 0.7 * ease(0.5 + 1.6 * Math.sin(t * 1.9 + (i % 2) * Math.PI));
      // no jumps: a bulb takes a moment to come up and longer to go out
      b[i] += (k - b[i]) * (k > b[i] ? 0.55 : 0.22);
    }
  }
}
