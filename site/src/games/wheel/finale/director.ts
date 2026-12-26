import { mod, near } from "../../../shared/wheelSpin";
import { BULBS, Follow, OUTER, type Look, type Mood, type Show } from "../engine";
import type { Cast } from "./cast";
import { beatAt, countAt, crownOf, levelAt, smooth, spring, stopAt, turnAt, type Beat, type Plan } from "./plan";

/**
 * 命运转盘 · the end of the night, a frame at a time: where the stage is, how high everybody stands, where the eye
 * is and what the lights do (plan.ts says when). Until the summary all of it comes from the clock, so every screen
 * at a table shows the same; from then on the stage turns by itself, or to whoever is asked for, or under a finger.
 */

/** What somebody on the stage is doing. */
export type Doing = "happy" | "wow" | "cheer" | "wave";

export type Moment = {
  t: number;
  beat: Beat;
  /** the wheel standing up (0), or flat on its back (1), and how it rocks as it lands (degrees) */
  tip: number;
  rock: number;
  /** the flapper: there (1), or out of the way */
  flap: number;
  turned: number;
  /** each of them: out of the slice (0 to 1 and a little past), how many counters up, the number over them, what they do */
  born: number[];
  level: number[];
  count: number[];
  doing: Doing[];
  /** each one's crown: on its way down (0) to the head it is for (1) */
  crown: number[];
  /** a lamp on somebody, and how bright */
  spot: { i: number; k: number } | null;
  /** the light round the rim; the ring that runs out over the floor (0 to 1, then gone) */
  beam: number;
  wave: number;
  /** the names; and each one's number, from the first time it picked them (whom it never picked: when it is over) */
  says: number;
  shown: number[];
  /** the eye: `k` 0 where the game has it, 1 over the stage; how high it looks down from (degrees), how far off, what at, how large the picture is, how far down it stands (in the wheel's radii) */
  eye: { k: number; high: number; far: number; y: number; z: number; size: number; down: number };
};

/** One counter's thickness when so many are on top of each other: a stack never gets higher than this. */
const TALL = 0.8;
export const thick = (max: number) => Math.min(0.088, TALL / Math.max(1, max));
/** how far out they stand, and how large they are, so many of them */
export const STAND = 0.69;
export const sizeOf = (n: number) => Math.min(0.6, Math.max(0.36, (2 * Math.PI * STAND * 1.14) / Math.max(1, n)));

export class Director implements Show {
  moment: Moment;
  /** the stage's own picture on the disc, once the wheel is too fast to see it change */
  face: Show["face"] = null;
  /** no travelling (reduced motion): everybody stands where they ended up */
  still = false;
  private last = 0;
  private bulbs = new Float32Array(BULBS);
  private free: { turned: number; speed: number };
  private asked: { i: number; to: Follow } | null = null;
  private held = false;
  /** seconds since anything was asked of the stage: a phone left on the table lets it come to a stand */
  private left = 0;
  private lamp = new Follow(0, 0, 0.12);
  private lampOn = 0;
  private eye = { high: new Follow(26, 26, 0.3), far: new Follow(4.7, 4.7, 0.3), y: new Follow(0.3, 0.3, 0.3), z: new Follow(0, 0, 0.3), size: new Follow(1, 1, 0.3), down: new Follow(0.36, 0.36, 0.3) };
  private jumped = false;
  /** each one's number: it goes when it is somebody else's moment */
  private told: Follow[];
  /** the room there is for it: half the box's height and width, the wheel's radius in it, and how far down from its top the words come (pixels) */
  private half = 300;
  private r = 180;
  private wide = 183;
  words = 0;

  constructor(
    readonly cast: Cast,
    readonly plan: Plan,
    /** seconds since 结束, on the clock everybody has */
    readonly clock: () => number,
    private from: number,
  ) {
    this.free = { turned: from, speed: 0 };
    this.told = plan.hits.map(() => new Follow(1, 1, 0.1));
    this.moment = this.at(0, 0);
  }

  get beat() {
    return beatAt(this.plan, this.now());
  }
  private now() {
    // (the checks look at one moment at a time)
    const held = import.meta.env?.DEV && typeof window !== "undefined" ? (window as unknown as { __showAt?: number }).__showAt : undefined;
    if (held !== undefined) return held;
    return this.jumped || this.still ? Math.max(this.plan.end, this.clock()) : this.clock();
  }
  place(half: number, r: number, wide: number) {
    this.half = half;
    this.r = r;
    this.wide = wide;
  }
  /**
   * How large, and how far down, so that it is all between the words and the foot of its box: `up` and `low` are how
   * far it reaches over and under what the eye looks at (in disc radii), `size` how large it would like to be.
   */
  private fit(up: number, low: number, size: number) {
    const floor = this.half / this.r - 0.03;
    const roof = Math.max(0.2, floor - (this.words && this.words + 12) / this.r);
    const s = Math.min(size, ((roof + floor) * OUTER) / (up + low));
    return { size: s, down: (floor - roof + (s * (up - low)) / OUTER) / 2, least: (s * up) / OUTER - roof, most: floor - (s * low) / OUTER };
  }
  /** Straight to the summary (on this screen only). */
  skip() {
    this.jumped = true;
  }

  /** In the summary: the stage turns round to somebody, and the lamp is on them. */
  show(i: number | null) {
    this.left = 0;
    if (i === null) return void (this.asked = null);
    const { turned } = this.free;
    const to = new Follow(turned, turned + near(180 - this.plan.mid[i] - turned), this.still ? 0.001 : 0.22);
    to.v = this.free.speed;
    this.asked = { i, to };
    this.lampOn = i;
  }
  get calm() {
    return this.moment.beat === "sum" && !this.asked && !this.held && Math.abs(this.free.speed) < 20;
  }
  get resting() {
    return this.calm && Math.abs(this.free.speed) < 0.2;
  }
  /** A finger turns it (degrees), and lets go of it at a speed. */
  drag(by: number) {
    this.left = 0;
    this.asked = null;
    this.held = true;
    this.free = { turned: this.free.turned + by, speed: 0 };
  }
  drop(speed: number) {
    this.held = false;
    this.free.speed = Math.max(-420, Math.min(420, speed));
  }

  private at(t: number, dt: number): Moment {
    const p = this.plan;
    const beat = beatAt(p, t);
    const n = p.hits.length;
    if (t < p.end) this.free = turnAt(p, this.from, t);
    else if (this.asked) {
      this.free = { turned: this.asked.to.step(dt), speed: this.asked.to.v };
    } else if (!this.held) {
      this.left += dt;
      const go = this.still || this.left > 90 ? 0 : 13;
      this.free.speed += (go - this.free.speed) * (1 - Math.exp(-dt * 1.5));
      this.free.turned += this.free.speed * dt;
    }
    const { turned } = this.free;

    const level = p.hits.map((_, i) => levelAt(p, i, t));
    const rising = (i: number) => t < p.top && p.rise.some((x, j) => j < p.stack[i] && t < x + p.step && t > p.rise[0] - 0.4);
    // whose moment it is, and whether they are in front yet
    const stop = beat === "sum" ? null : stopAt(p, t);
    const one = stop ? stop.i : this.asked?.i;
    const here = stop ? t >= stop.at : !!this.asked;
    const crowns = p.hits.map((_, i) => crownOf(p, i));
    const doing = p.hits.map((_, i): Doing => {
      const crown = crowns[i];
      if (crown !== null && t >= crown - 0.1) return "cheer";
      if (p.stops.some((s) => s.key === "lucky" && s.i === i && t >= s.at - 0.2)) return beat === "sum" && this.asked?.i !== i ? "happy" : "wave";
      if (beat === "sum") return this.asked?.i === i ? "cheer" : "happy";
      return rising(i) ? "wow" : t < p.rise[0] - 0.3 && t < p.pop[i] + 0.7 ? "cheer" : "happy";
    });

    // where the eye goes: the whole stage, or up to one of them, face to face
    const tall = Math.max(...level) * thick(p.most);
    const size = sizeOf(n);
    const e = this.eye;
    if (stop) {
      const top = level[stop.i] * thick(p.most);
      e.high.to = 9;
      e.far.to = 3;
      e.y.to = top + size * 0.46;
      e.z.to = STAND;
      // (their face, with the badge and the crown over it; of what they stand on as much as there is room for)
      const fit = this.fit(size * 0.63 + 0.28, size * 0.46 + 0.12, 1.02 / size);
      e.size.to = fit.size;
      // (somebody close to the floor stands a little lower: there is nothing under them to see)
      e.down.to = Math.max(fit.least, Math.min(fit.most, 0.02 + 0.24 * (1 - Math.min(1, top / 0.5))));
    } else {
      const sum = beat === "sum";
      // (the more there are the higher it looks from: over the heads of those in front to those behind)
      e.high.to = (sum ? 24 : 26) + 10 * Math.max(0, Math.min(1, (n - 4) / 5));
      e.far.to = 4.6;
      e.y.to = 0.24 + tall * 0.42;
      e.z.to = 0;
      // (from the front rim to the badge over the tallest, at the very back)
      const [s, c] = [Math.sin((e.high.to * Math.PI) / 180), Math.cos((e.high.to * Math.PI) / 180)];
      // (as wide as the box: on a phone that is the wheel as it was, on a TV there is more)
      const most = Math.max(1, Math.min(1.35, (this.wide / this.r) * 0.97));
      const fit = this.fit(0.9 * ((tall - e.y.to) * c + STAND * s + size * 0.93 + 0.28), 1.16 * ((e.y.to + 0.07) * c + 1.18 * s), sum && one === undefined ? 0.95 * most : most);
      e.size.to = fit.size;
      e.down.to = fit.down;
    }
    for (const f of Object.values(e)) {
      if (this.still || !dt) f.jump(f.to);
      else f.step(dt);
    }

    if (one !== undefined && here) this.lampOn = one;
    this.lamp.to = here ? 1 : 0;
    if (this.still) this.lamp.jump(this.lamp.to);
    const k = this.lamp.step(dt);

    this.told.forEach((x, i) => {
      x.to = !stop || stop.i === i ? 1 : 0;
      if (this.still || !dt) x.jump(x.to);
      else x.step(dt);
    });

    const boom = t - p.boom;
    const cheer = Math.max(0, ...crowns.map((x) => (x === null ? 0 : 1 - Math.abs(t - x - 0.1) / 0.9)));
    return {
      t,
      beat,
      // (it falls: slowly over, then all at once)
      tip: smooth(((t - p.tip) / (p.boom - p.tip)) ** 1.5 || 0),
      rock: boom > 0 ? -5 * Math.exp(-6 * boom) * Math.sin(17 * boom) : 0,
      flap: 1 - smooth((t - 1.35) / 0.3),
      turned,
      born: p.pop.map((x) => spring(t - x)),
      level,
      count: p.hits.map((_, i) => countAt(p, i, t)),
      doing,
      crown: crowns.map((x) => (x === null ? 0 : Math.max(0, Math.min(1, (t - x + 0.34) / 0.34)))),
      spot: k > 0.01 ? { i: this.lampOn, k } : null,
      beam: boom < 0 ? 0 : 0.2 + 0.95 * Math.exp(-2.1 * boom) + 0.5 * cheer,
      wave: boom < 0 || boom > 0.9 ? -1 : boom / 0.9,
      says: smooth((t - p.pop[n - 1] - 0.2) / 0.4),
      shown: p.hits.map((h, i) => smooth((t - (h ? p.rise[0] : p.top - 0.3)) / 0.16 || 0) * Math.max(0, Math.min(1, this.told[i].x))),
      eye: { k: smooth((t - p.tip + 0.35) / (p.boom - p.tip + 0.5)), high: e.high.x, far: e.far.x, y: e.y.x, z: e.z.x, size: e.size.x, down: e.down.x },
    };
  }

  frame(now: number): Look {
    // (a slow screen's few frames still take the eye where it should be by then)
    const dt = Math.min(0.6, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const t = this.now();
    const m = (this.moment = this.at(t, dt));
    if (t > 1.2) this.face = this.cast.face;
    this.shine(t);
    const p = this.plan;
    const boom = t - p.boom;
    const flash = boom > 0 ? Math.exp(-4 * boom) : 0;
    const mood: Mood = m.beat === "spin" ? (t > 0.6 ? "dizzy" : "wow") : m.beat === "race" ? (t < p.rise[0] ? "cheer" : "wow") : m.beat === "sum" ? (mod(t, 4.2) < 0.13 ? "blink" : "idle") : "cheer";
    return {
      turned: m.turned,
      speed: this.free.speed,
      bend: 0,
      near: 0,
      aside: 0,
      swayX: this.still ? 0 : Math.sin(t * 0.42),
      swayY: this.still ? 0 : Math.sin(t * 0.31 + 1),
      bulbs: this.bulbs,
      lit: null,
      drift: 0,
      pop: 0,
      glow: m.beat === "spin" ? 0.32 - 0.22 * smooth(t / 0.6) + 0.5 * smooth((t - 1) / 1.5) : 0.42 + 0.9 * flash + 0.3 * (m.spot?.k ?? 0),
      glowOf: m.spot && m.spot.k > 0.4 ? m.spot.i : null,
      flip: 0,
      squash: m.beat === "spin" ? 0 : 0.03 * Math.sin(t * 7) * (m.beat === "sum" ? 0.4 : 1),
      lean: m.beat === "spin" ? 0.3 * Math.sin(t * 9) * smooth((t - 0.5) / 0.6) * (1 - m.tip) : 0,
      up: 0,
      mood,
      t: this.still ? 0 : t,
    };
  }

  /** The bulbs: out one after another; then lights running round faster and faster; everything on at the bang; and winking to the music that isn't there. */
  private shine(t: number) {
    const p = this.plan;
    const b = this.bulbs;
    const boom = t - p.boom;
    const stop = stopAt(p, t);
    const crown = stop?.key === "chosen" ? t - stop.at : null;
    for (let i = 0; i < BULBS; i++) {
      const at = i / BULBS;
      let k: number;
      if (this.still) k = 0.9;
      else if (boom < 0) {
        const out = t / 0.62 > at ? 0.04 : 0.95;
        const run = Math.max(0, 1 - mod(at * 3 - t * (0.5 + 1.1 * Math.max(0, t - 0.6)), 1) * 2.4);
        k = t < 0.75 ? out : 0.05 + smooth((t - 0.75) / 0.8) * run * 1.2;
      } else if (boom < 0.55) k = Math.floor(boom / 0.09) % 2 ? 0.25 : 1.5;
      else if (crown !== null && crown < 0) k = 0.15 + 1.1 * Math.max(0, 1 - mod(at * 4 - t * 3.4, 1) * 2.2);
      else if (crown !== null && crown < 1.1) k = Math.floor(crown / 0.1) % 2 ? 0.2 : 1.45;
      else k = 0.45 + 0.6 * smooth(0.5 + 1.4 * Math.sin(t * 3.1 + (i % 2) * Math.PI));
      b[i] += (k - b[i]) * (k > b[i] ? 0.6 : 0.3);
    }
  }
}
