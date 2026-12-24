import { POUR_RATE, ROLL_MS, sipsOf, SWELL } from "../../shared/engine/games/dice";
import type { DiceFling } from "../../shared/protocol";
import { bowlAt, LIFT_MS, OPENING, poseAt, RIM, throwOf, type Hit, type Throw } from "./throw";
import { heldAs, holds, mouthAt, needs, onScreen, sipsLeft, spout, surface, tipOf, upAt, type Vec } from "./tip";

/*
 * What is happening on the table, moment by moment: where the dice are (lying, in somebody's hand, in
 * the air), how much beer is in the glass and what it is doing, and where the eye is. The game says
 * what has happened (a throw, a pour, somebody drinks); each frame asks `frame()` how it all looks now,
 * and hands that to whichever picture is up (world.ts in 3D, the flat one in Stage.tsx). Nothing here
 * knows about React, three.js or sound, and any of it can be interrupted by the next thing at any point.
 *
 * Lengths are in sides of a die, times in milliseconds of performance.now().
 */

export type Pose = { p: { x: number; y: number; z: number }; q: { x: number; y: number; z: number; w: number } };
/** Where the eye goes: the whole table, over the bowl once they land, down to the glass to pour, into it to drink; and with the glass at its feet, to have the sweets jump out of it. */
export type Shot = "table" | "bowl" | "glass" | "drink" | "taken";
export type Eye = { x: number; y: number; z: number; /** degrees up from the table, and round it */ up: number; round: number; /** what has to fit across and down, in sides of a die */ wide: number; tall: number };

export type Look = {
  dice: [Pose, Pose];
  eye: Eye;
  /** how much of the picture's foot is kept clear for what the dice say (1: all of its lines) */
  room: number;
  /** how far the eye has come into the glass: 1, and the phone is the glass */
  dive: number;
  /** the glass in the hand (tip.ts): which way is up in it, which edge of the screen is its mouth, where its beer's surface is along `up`, and the corner it runs out at */
  up: Vec;
  mouth: Vec;
  line: number;
  spout: Vec;
  /** how fast it runs out over the mouth (0 to 1), how far the beer has drifted there, and how rough its surface is */
  out: number;
  drift: number;
  stir: number;
  /** how full it was when it was handed over: up to there the froth sticks to the glass */
  was: number;
  /** how far the room is turned in the picture, so that it stays level while the phone is tipped (radians) */
  roll: number;
  /**
   * Somebody else's glass, once they tip it, is seen from outside: 0, the screen is the glass; 1, it is in front of
   * you, whole. It is turned so far (radians, clockwise), so wide for a height of 1 (halves of both), so large on
   * the screen, and there (halves of the screen's height, from its middle).
   */
  seen: number;
  turn: number;
  wide: number;
  size: number;
  at: Vec;
  /** and what runs out of it: where from, to which side, how far down it has come, and how far down its end is already */
  from: Vec;
  side: 1 | -1;
  pours: readonly [number, number];
  /** somebody drinks: not yet, tipping the glass, by the button, or done; how many sips are still to go; and how far what is written there is turned, so it reads level (degrees, clockwise) */
  drinking: "wait" | "tip" | "hold" | "done" | null;
  left: number;
  face: number;
  /** beer: how much there is (1 is the rim), how thick the head on it, how it leans, and how lively it is */
  level: number;
  head: number;
  leanX: number;
  leanZ: number;
  fizz: number;
  /** the bottle: how far it has come in, how far it is tipped; and the beer between its mouth and the glass: how far down it has come, how far down its end is (0 to 1) */
  bottle: number;
  flow: number;
  fall: readonly [number, number];
  /** 0 to 1: running down the outside of the glass */
  spill: number;
  /** how close to the rim: 0 to 1, the ring round the glass goes from gold to red */
  danger: number;
  /** the table's own penalty: how many sweets the glass holds, each with how far it has fallen in (1: lies there), and how far out again it is (1 to 2: gone) */
  sweets: number[] | null;
  /** the lights round the bowl: how far they have run, which way (−1…1, through 0 as they turn), and how bright they are */
  run: number;
  way: number;
  lights: number;
  /** how far the table has turned, in radians: half round, and the glass that stood behind the bowl is at the front */
  susan: number;
  /** the light of what the dice said: 0 to 1, and which */
  mood: number;
  tone: Tone;
  /** the picture knocked about, in sides of a die */
  shakeX: number;
  shakeY: number;
  /** while anything moves by itself; and while only the eye does, with the phone in somebody's hand */
  busy: boolean;
  sways: boolean;
};
export type Tone = "calm" | "pour" | "drink" | "turn" | "fire";

/** What the outside may want to hear about, as it happens (haptics and rattles; the throw's own knocks are all known at the start). */
export type Happening =
  | { kind: "rattle"; hard: number }
  | { kind: "brim" }
  | { kind: "gulp"; last: boolean }
  /** tipped, it runs out of the glass; and no more */
  | { kind: "run"; on: boolean }
  | { kind: "drunk" }
  | { kind: "sweet"; n: number }
  /** (only while `tells` is on) how far whoever drinks here has got, in hundredths, and how the glass is tipped */
  | { kind: "sip"; k: number; tip: number };

const EYES: Record<Shot, Eye> = {
  table: { x: 0, y: 0.95, z: -1.8, up: 41, round: 0, wide: 6.75, tall: 7.7 },
  bowl: { x: 0, y: 0.5, z: 0.05, up: 63, round: 0, wide: 5.1, tall: 4.5 },
  glass: { x: 0.15, y: 2.2, z: 5.1, up: 13, round: 0, wide: 4.5, tall: 6.3 },
  drink: { x: 0, y: 1.8, z: 5.1, up: 5, round: 0, wide: 1.5, tall: 2.5 },
  taken: { x: 0, y: 4.7, z: 5.1, up: 13, round: 0, wide: 5, tall: 7 },
};

/** A value on its way somewhere: starts from where it is, at the speed it has, and never jumps. */
export class Spring {
  v = 0;
  to: number;
  constructor(
    public x: number,
    /** seconds it takes to get about there */
    public response: number,
    public damping = 1,
  ) {
    this.to = x;
  }
  step(dt: number) {
    const w = (2 * Math.PI) / this.response;
    // (short steps, so a long frame doesn't throw it off)
    for (let left = dt; left > 1e-6; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240);
      this.v += (-w * w * (this.x - this.to) - 2 * this.damping * w * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  /** there at once */
  set(x: number) {
    this.x = this.to = x;
    this.v = 0;
  }
  get resting() {
    return Math.abs(this.x - this.to) < 0.0015 && Math.abs(this.v) < 0.004;
  }
}

const pose = (): Pose => ({ p: { x: 0, y: 0.5, z: 0 }, q: { x: 0, y: 0, z: 0, w: 1 } });
const copy = (to: Pose, from: Pose) => {
  Object.assign(to.p, from.p);
  Object.assign(to.q, from.q);
};
const ease = (k: number) => k * k * (3 - 2 * k);
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));

function blend(out: Pose, a: Pose, b: Pose, k: number) {
  out.p.x = a.p.x + (b.p.x - a.p.x) * k;
  out.p.y = a.p.y + (b.p.y - a.p.y) * k;
  out.p.z = a.p.z + (b.p.z - a.p.z) * k;
  const same = a.q.x * b.q.x + a.q.y * b.q.y + a.q.z * b.q.z + a.q.w * b.q.w < 0 ? -1 : 1;
  const x = a.q.x + (b.q.x * same - a.q.x) * k;
  const y = a.q.y + (b.q.y * same - a.q.y) * k;
  const z = a.q.z + (b.q.z * same - a.q.z) * k;
  const w = a.q.w + (b.q.w * same - a.q.w) * k;
  const n = Math.hypot(x, y, z, w) || 1;
  out.q.x = x / n;
  out.q.y = y / n;
  out.q.z = z / n;
  out.q.w = w / n;
}

/** How high over the bowl's floor the hand carries them, and how far out it may go. */
export const HAND = 2.35;
const REACH = 2.5;
/** how long the beer takes from the bottle's mouth to the glass */
const FALL = 190;
/** how long a sweet is on its way out of the glass */
const FLY = 780;
/** half as wide as this for half its height: the glass others are seen drinking from */
const TALL = 0.5;
/** tipped, it runs out this fast at most, in glasses a second: a full one is gone in about three */
const SWIG = 0.36;
/** nothing runs until it is tipped this far, in degrees: reading what the stamp says never spills it */
const STEADY = 24;
/** and tipped this far they mean it: the words make way (short of it the button stays, for whoever lies on a sofa) */
const TIPPED = 40;
/** the others hear how far they have got this often, in ms */
const TELL = 170;

/** Somebody is drinking from it. */
type Sip = {
  from: number;
  to: number;
  /** held down, all of it takes this long; and in this many mouthfuls */
  ms: number;
  gulps: number;
  /** how much of that is gone (0 to 1), and what the glass shows for it now */
  done: number;
  level: number;
  hold: boolean;
  auto: boolean;
  /** the phone of whoever drinks: it is their glass, and tips with it */
  mine: boolean;
  at: number;
  /** it has stood upright in their hand: from then on it runs when it is tipped */
  ready: boolean;
  /** somebody else's, on their own phone: how far they have got, and how they hold it */
  told: { k: number; tip: number } | null;
  swallowed: number;
  /** last seen running, or tipped */
  tipped: number;
  /** what the others were last told */
  said: { k: number; tip: number; at: number };
};

export class Table {
  /** reduced motion: nothing flies, the eye cuts */
  still = false;
  /** the throw they lie in (or fly in) now */
  private now: Throw = throwOf([5, 6], OPENING);
  private thrownAt = -1e9;
  private hand: { x: Spring; z: Spring; vx: number; vz: number; px: number; pz: number; rattled: number; stir: number } | null = null;
  /** let go, and not thrown yet: the rooms server hasn't said what it shows */
  private letGo = -1;
  /** what they looked like when they were picked up, thrown or put back: the next pose grows out of it */
  private from: [Pose, Pose] = [pose(), pose()];
  private backAt = -1e9;
  private dice: [Pose, Pose] = [pose(), pose()];
  private spin = [
    [0, 0, 0],
    [0, 0, 0],
  ];

  private shot: Shot = "table";
  private eye: Record<keyof Eye, Spring>;
  private dive = new Spring(0, 0.5);
  private room = new Spring(0, 0.6);

  private level = new Spring(0.3, 0.55, 0.9);
  private head = new Spring(0.035, 0.7);
  private lean = [new Spring(0, 0.52, 0.16), new Spring(0, 0.52, 0.16)];

  /** the screen it is drawn on: half its width against half its height, and how far its picture is turned on the phone (sensors.ts, `screenTurn`) */
  readonly screen = { wide: 0.5, turn: 0 };
  private turned = 0;
  /** which way is up, in the phone's own axes: nothing until its sensors say so */
  private sensed: readonly [number, number, number] | null = null;
  /** how it has been held these last few seconds; what differs from that takes the eye round the table a little */
  private usual: [number, number] | null = null;
  private view = [new Spring(0, 0.42), new Spring(0, 0.42)];
  /** nothing has happened here for a while: the eye stays where it is, and the phone saves its battery (Stage.tsx) */
  dozes = false;
  /** how the phone lay when it dozed off: picked up, it is awake again */
  private laid: readonly [number, number, number] | null = null;
  /** the screen's turn when the glass was handed over: its mouth is the edge that was on top then */
  private handed = 0;
  /** which way is up in the glass: the beer swings past it and back, what is written there doesn't */
  private up = [new Spring(0, 0.44, 0.3), new Spring(1, 0.44, 0.3)];
  private read = [new Spring(0, 0.3), new Spring(1, 0.3)];
  private over = new Spring(0, 0.26);
  private out = new Spring(0, 0.24);
  private stir = new Spring(0, 0.5);
  private drift = 0;
  /** The picture can show somebody else's glass from outside (3D only: the photograph has no such glass). */
  whole = false;
  private seen = new Spring(0, 0.85);
  private turning = new Spring(0, 0.34);
  /** (its beer swings past where the glass is, and back) */
  private swing = new Spring(0, 0.44, 0.3);
  /** when it last went down in theirs; when it began to run out of it, and when it stopped */
  private drank = -1e9;
  private ranOut = [-1e9, -1e9];
  private runs = false;
  private was = 0;
  /** whoever drinks here tells the others how far they have got (online) */
  tells = false;
  private heard: { k: number; tip: number; at: number } | null = null;
  private fizz = new Spring(0.25, 0.8);
  private bottle = new Spring(0, 0.5);
  private flow = new Spring(0, 0.16);
  /** when it was tipped, and when it came up again */
  private ran = [-1e9, -1e9];
  private pour: { from: number; at: number; brim: boolean } | null = null;
  private spilledAt = -1;
  private swellAt = -1;
  private spillGone = new Spring(0, 0.6);
  private sip: Sip | null = null;
  /** Goes up with everything that is done to it. With reduced motion nothing moves by itself: this is when it is drawn again. */
  done = 0;
  private sweetsAt: number[] | null = null;
  private leaving: { i: number; at: number; said: boolean }[] = [];

  private dir = new Spring(1, 0.7);
  private susan = new Spring(0, 0.95);
  private run = 0;
  private lights = new Spring(0.35, 0.6);
  private mood = new Spring(0, 0.4);
  private tone: Tone = "calm";
  private shake = 0;
  private shook = -1e9;

  private last = 0;
  private news: Happening[] = [];
  private look: Look;

  constructor() {
    const e = EYES.table;
    const s = (x: number) => new Spring(x, 0.62);
    this.eye = { x: s(e.x), y: s(e.y), z: s(e.z), up: s(e.up), round: s(e.round), wide: s(e.wide), tall: s(e.tall) };
    this.look = {
      dice: this.dice,
      eye: { ...e },
      room: 0,
      dive: 0,
      up: { x: 0, y: 1 },
      mouth: { x: 0, y: 1 },
      line: -1,
      spout: { x: 0, y: 1 },
      out: 0,
      drift: 0,
      stir: 0,
      was: 0,
      roll: 0,
      seen: 0,
      turn: 0,
      wide: 0.5,
      size: 1,
      at: { x: 0, y: 0 },
      from: { x: 0, y: 0 },
      side: 1,
      pours: [0, 9],
      drinking: null,
      left: 0,
      face: 0,
      level: 0.3,
      head: 0.035,
      leanX: 0,
      leanZ: 0,
      fizz: 0,
      bottle: 0,
      flow: 0,
      fall: [0, 1],
      spill: 0,
      danger: 0,
      sweets: null,
      run: 0,
      way: 1,
      lights: 0.35,
      susan: 0,
      mood: 0,
      tone: "calm",
      shakeX: 0,
      shakeY: 0,
      busy: false,
      sways: false,
    };
  }

  /* ---------------- the dice ---------------- */

  /** The dice as this throw leaves them, thrown at `at` (long ago: they just lie there). */
  throw(dice: readonly [number, number], fling: DiceFling, at: number) {
    this.done++;
    this.now = throwOf(dice, fling);
    this.thrownAt = this.still ? -1e9 : at;
    for (const i of [0, 1] as const) copy(this.from[i], this.dice[i]);
    this.hand = null;
    this.letGo = -1;
    this.backAt = -1e9;
    this.mood.to = 0;
    if (!this.still) this.lights.x = Math.max(this.lights.x, 0.7);
  }
  /** Where the eye is, or is going. */
  get at(): Shot {
    return this.shot;
  }
  get flying() {
    const ms = this.last - this.thrownAt;
    return ms >= 0 && ms < ROLL_MS;
  }
  hits(): Hit[] {
    return this.now.hits;
  }

  /** The hand closes on them: over this spot of the bowl. */
  grab(x: number, z: number, now: number) {
    if (this.hand || this.flying || this.still) return false;
    const [cx, cz] = this.reach(x, z);
    const m = { x: (this.dice[0].p.x + this.dice[1].p.x) / 2, z: (this.dice[0].p.z + this.dice[1].p.z) / 2 };
    for (const i of [0, 1] as const) copy(this.from[i], this.dice[i]);
    this.hand = { x: new Spring(m.x, 0.16, 0.8), z: new Spring(m.z, 0.16, 0.8), vx: 0, vz: 0, px: cx, pz: cz, rattled: now, stir: 0 };
    this.hand.x.to = cx;
    this.hand.z.to = cz;
    this.backAt = now;
    this.letGo = -1;
    this.spin = [
      [3, 1.5, -2],
      [-2, 2.5, 3],
    ];
    return true;
  }
  private reach(x: number, z: number): [number, number] {
    const r = Math.hypot(x, z);
    return r > REACH ? [(x / r) * REACH, (z / r) * REACH] : [x, z];
  }
  /** The hand is over here now, going this fast (sides of a die a second). */
  carry(x: number, z: number, vx: number, vz: number, now: number) {
    const h = this.hand;
    if (!h) return;
    const [cx, cz] = this.reach(x, z);
    h.x.to = cx;
    h.z.to = cz;
    // shaken: the two knock together whenever the hand turns round
    const jerk = Math.hypot(vx - h.vx, vz - h.vz);
    h.stir = Math.min(1, h.stir + jerk * 0.012);
    if (jerk > 9 && now - h.rattled > 58) {
      h.rattled = now;
      this.news.push({ kind: "rattle", hard: clamp(jerk / 46, 0.18, 1) });
      const k = Math.min(1, jerk / 40);
      this.spin = this.spin.map((w, i) => [w[0] * 0.4 + (vz - h.vz) * 0.5 * (i ? 1 : 0.8) + k * 5, w[1] * 0.4 + (i ? 9 : -9) * k, w[2] * 0.4 - (vx - h.vx) * 0.5 * (i ? 0.8 : 1) - k * 5]);
    }
    h.vx = vx;
    h.vz = vz;
  }
  get held() {
    return !!this.hand;
  }
  /** Let go: they hang there for the blink it takes to know what they'll show. Where the hand was, in hundredths of the bowl. */
  release(now: number): [number, number] | undefined {
    const h = this.hand;
    if (!h) return;
    this.letGo = now;
    return [Math.round((h.x.x / RIM) * 100), Math.round((h.z.x / RIM) * 100)];
  }
  /** Put back where they lay (a call came in, the finger slid off the phone). */
  putBack(now: number) {
    this.done++;
    if (!this.hand) return;
    for (const i of [0, 1] as const) copy(this.from[i], this.dice[i]);
    this.hand = null;
    this.letGo = -1;
    this.backAt = now;
    this.thrownAt = -1e9;
  }

  /* ---------------- the glass ---------------- */

  /** What is in the glass now, when nothing in particular is happening to it. */
  fill(level: number, now: boolean = false) {
    this.done++;
    this.level.to = level;
    if (now || this.still) this.level.set(level);
  }
  /** The table's own penalty: this many sweets lie in the glass instead of beer. */
  sweets(n: number | null, now: number) {
    this.done++;
    // (what somebody has taken isn't there any more)
    const was = (this.sweetsAt ?? []).slice(0, (this.sweetsAt?.length ?? 0) - this.leaving.length);
    this.leaving = [];
    if (n === null) {
      this.sweetsAt = null;
      return;
    }
    const next = was.slice(0, n);
    while (next.length < n) next.push(this.sweetsAt && !this.still ? now + (next.length - was.length) * 90 : -1e9);
    if (this.sweetsAt) for (let i = was.length; i < n; i++) this.news.push({ kind: "sweet", n: i + 1 });
    this.sweetsAt = next;
  }
  /** Somebody takes so many of them: out they jump, the last in first. */
  take(n: number, now: number) {
    this.done++;
    const all = this.sweetsAt?.length ?? 0;
    this.leaving = Array.from({ length: Math.min(n, all) }, (_, k) => ({ i: all - 1 - k, at: now + 520 + k * 150, said: false }));
  }
  startPour(from: number, at: number) {
    this.done++;
    this.pour = { from, at, brim: false };
    this.ran = [at, 0];
    this.swellAt = -1;
    this.spilledAt = -1;
    this.level.set(from);
  }
  /** What has been poured so far. */
  poured(now: number) {
    return this.pour ? this.pour.from + (POUR_RATE * Math.max(0, now - this.pour.at)) / 1000 : this.level.x;
  }
  get pouring() {
    return !!this.pour;
  }
  /** The bottle is up. The head goes on rising a little: over the rim, or not quite. */
  endPour(level: number, over: boolean, now: number) {
    this.done++;
    if (this.pour) this.ran[1] = now;
    this.pour = null;
    this.level.to = Math.min(1, level);
    this.swellAt = now;
    this.spilledAt = over ? now + 140 : -1;
  }
  /** One sweet too many: it rolls off. */
  tip(now: number) {
    this.done++;
    this.spilledAt = now + 330;
  }
  /** The glass goes to somebody's mouth: from here down to there. `mine`: whoever holds this phone. */
  startSip(from: number, to: number, mine = false, now = this.last) {
    this.done++;
    const ms = 650 + Math.max(0, from - to) * 1700;
    // (their phone may have been a little quicker than the news of it; what it said last time is no news)
    const told = !mine && this.heard && now - this.heard.at < 4000 && this.heard.k < 0.2 ? this.heard : null;
    this.sip = { from, to, ms, gulps: Math.max(2, Math.round(ms / 430)), done: 0, level: from, hold: false, auto: false, mine, at: now, ready: false, told, swallowed: 0, tipped: -1e9, said: { k: -1, tip: 0, at: -1e9 } };
    this.handed = this.screen.turn;
    this.was = from;
    this.level.set(from);
    this.pour = null;
  }
  /** Held: it goes down as long as the finger stays. Let go at once: it goes down by itself. */
  gulp(on: boolean, all = false) {
    if (!this.sip) return;
    this.sip.hold = on;
    if (all) this.sip.auto = true;
  }
  /** What the phone of whoever drinks says: this far (hundredths), the glass tipped like that (degrees). */
  follow(k: number, tip: number, now: number) {
    this.heard = { k: clamp(k / 100), tip: clamp(tip, -180, 180), at: now };
    const g = this.sip;
    if (!g || g.mine) return;
    g.told = this.heard;
    // (it had begun to go down by itself: a slow line)
    g.hold = g.auto = false;
  }
  /** Their phone says how far they have got; one that doesn't (an older page) has its glass go down by itself. */
  get followed() {
    return !!this.sip?.told;
  }
  get sipping() {
    return !!this.sip;
  }
  /** The glass in this very hand is still tipped: the phone hasn't come back from their lips. */
  tipped = false;
  endSip() {
    this.done++;
    // (theirs was turned in the picture, not the room)
    if (this.sip && !this.sip.mine) for (const [i, q] of this.up.entries()) q.set(i);
    this.sip = null;
    this.heard = null;
  }
  dry() {
    this.done++;
    this.spilledAt = -1;
  }
  /** Which way is up, in the phone's own axes (sensors.ts, `upOf`); null once nobody says. */
  sense(up: readonly [number, number, number] | null) {
    this.sensed = up;
    if (!up) this.usual = null;
  }
  /** A knock of the glass. */
  slosh(x: number, z: number) {
    this.lean[0].v += x;
    this.lean[1].v += z;
  }

  /* ---------------- the eye, the lights ---------------- */

  go(shot: Shot) {
    this.done++;
    if (shot === this.shot) return;
    const was = this.shot;
    this.shot = shot;
    const e = EYES[shot];
    for (const k of Object.keys(e) as (keyof Eye)[]) {
      const s = this.eye[k];
      s.to = e[k];
      s.response = shot === "drink" || was === "drink" ? 0.66 : shot === "glass" || was === "glass" ? 0.74 : 0.6;
      if (this.still) s.set(e[k]);
    }
    // the table brings the glass round, the way the game goes, and on round again to put it back
    const at = (x: Shot) => x === "glass" || x === "drink" || x === "taken";
    const front = at(shot);
    if (front !== at(was)) {
      this.susan.response = 0.95;
      this.susan.to += Math.PI * (this.dir.to < 0 ? -1 : 1);
      if (this.still) this.susan.set(this.susan.to);
      else this.slosh(front ? -1.5 : 1.2, 0.4);
    }
    this.dive.to = shot === "drink" ? 1 : 0;
    // (the phone still on its side: the picture has to come round as well, and takes its time)
    this.dive.response = shot === "drink" ? 0.62 : this.tipped ? 0.9 : 0.4;
    this.room.to = shot === "bowl" || shot === "glass" ? 1 : 0;
    if (this.still) {
      this.dive.set(this.dive.to);
      this.room.set(this.room.to);
    }
    // (the bottle waits for the next one who pours)
    if (shot === "glass") this.swellAt = -1;
    // the beer feels the glass being picked up, and put down
    if (!this.still && (shot === "drink" || was === "drink")) this.slosh(1.6, -2.2);
  }
  /** Which way round it goes now. */
  get facing() {
    return this.dir.to;
  }
  /** Which way round the lights run (they slow, stop and turn when it changes). */
  way(dir: 1 | -1, now = false) {
    this.done++;
    if (this.dir.to !== dir && !this.still && !now) this.lights.x = 1;
    this.dir.to = dir;
    if (now || this.still) this.dir.set(dir);
  }
  /** A pair: the whole table goes once round, the new way, glass and all. */
  round() {
    if (this.still) return;
    this.susan.response = 1.5;
    this.susan.to += Math.PI * 2 * (this.dir.to < 0 ? -1 : 1);
    this.lights.x = 1;
    this.slosh(this.dir.to < 0 ? 1.8 : -1.8, 0);
  }
  /** What the dice said, as light. */
  feel(tone: Tone) {
    this.done++;
    if (tone !== "calm") this.tone = tone;
    this.mood.to = tone === "calm" ? 0 : 1;
    if (this.still) this.mood.set(this.mood.to);
    if (tone === "fire" || tone === "drink") this.lights.x = 1;
  }
  knock(hard: number, now: number) {
    if (this.still) return;
    this.shake = hard;
    this.shook = now;
  }

  /** What has happened since the last time somebody asked. */
  happenings(): Happening[] {
    return this.news.splice(0);
  }

  /* ---------------- one frame ---------------- */

  frame(now: number): Look {
    const dt = clamp((now - this.last) / 1000, 0, 0.05);
    this.last = now;
    const L = this.look;
    this.diceNow(now, dt);

    // over the bowl by the time they stop: the eye starts down as soon as they are out of the hand
    const air = now - this.thrownAt;
    if (this.shot === "table" && air > LIFT_MS + 260 && air < ROLL_MS) this.go("bowl");
    let moving = false;
    for (const k of Object.keys(this.eye) as (keyof Eye)[]) {
      const s = this.eye[k];
      L.eye[k] = s.step(dt);
      if (!s.resting) moving = true;
    }
    L.dive = clamp(this.dive.step(dt));
    L.room = this.room.step(dt);
    const inHand = this.handNow(now, dt);
    L.eye.round += this.view[0].x * (1 - L.dive);
    L.eye.up += this.view[1].x * (1 - L.dive);

    /* the beer */
    if (this.pour) {
      const level = this.poured(now);
      this.level.set(Math.min(1.02, level));
      if (level >= 1 && !this.pour.brim) {
        this.pour.brim = true;
        this.news.push({ kind: "brim" });
      }
      this.slosh(Math.sin(now * 0.021) * 0.05, Math.cos(now * 0.017) * 0.05);
    } else if (this.sip) this.sipNow(now, dt);
    else this.level.step(dt);
    L.level = clamp(this.level.x, 0, 1.02);
    L.line = surface(L.level, L.up, L.wide) + this.over.x * (L.mouth.x ? 1 : L.wide);
    // the head: thicker while it runs, a last swell once the bottle is up, then it settles
    const since = this.swellAt < 0 ? -1 : now - this.swellAt;
    this.head.to = this.pour ? 0.045 : since >= 0 && since < 900 ? SWELL + (this.spilledAt > 0 ? 0.03 : 0) : 0.036;
    this.head.response = this.pour ? 0.3 : since >= 0 && since < 900 ? 0.85 : 1.6;
    L.head = this.head.step(dt);
    this.fizz.to = this.pour ? 1 : since >= 0 && since < 1200 ? 0.9 : this.sip ? 0.6 : 0.22;
    L.fizz = this.fizz.step(dt);
    // with the sensors on, the beer stays level however the phone is held
    const at = this.sensed && !this.dozes && onScreen(this.sensed[0], this.sensed[1], this.screen.turn);
    const slant = at ? clamp(-at.x / Math.max(0.5, at.y), -1, 1) * 0.5 : this.sensed ? this.lean[0].to : 0;
    if (Math.abs(slant - this.lean[0].to) > 0.012 || !this.sensed) this.lean[0].to = slant;
    for (const l of this.lean) l.step(dt);
    const sloshes = Math.abs(this.lean[0].v) + Math.abs(this.lean[1].v);
    if (sloshes > 0.04) L.sways = true;
    L.leanX = clamp(this.lean[0].x, -0.55, 0.55);
    L.leanZ = clamp(this.lean[1].x, -0.55, 0.55);
    // (it is held there until its last drop has left it)
    this.bottle.to = this.shot === "glass" && since < 170 && !this.sweetsAt ? 1 : 0;
    L.bottle = this.bottle.step(dt);
    this.flow.to = this.pour ? 1 : 0;
    L.flow = clamp(this.flow.step(dt));
    const down = (from: number) => {
      const k = clamp((now - from) / FALL);
      return k * (0.35 + 0.65 * k);
    };
    L.fall = this.still ? [this.pour ? 1 : 0, this.pour ? 0 : 1] : [down(this.ran[0] + 50), this.pour ? 0 : down(this.ran[1] + 70)];
    L.danger = (this.sweetsAt ? clamp((this.sweetsAt.length - 3) / 3) : clamp((L.level + SWELL - 0.8) / 0.2)) * (this.shot === "glass" ? 1 : 0);
    const run = this.spilledAt > 0 ? clamp((now - this.spilledAt) / 1250) : 0;
    this.spillGone.to = run;
    if (run > this.spillGone.x) this.spillGone.set(run);
    L.spill = this.spillGone.step(dt);

    L.sweets = this.sweetsAt ? this.sweetsAt.map((at) => (now < at ? 0 : Math.min(1, (now - at) / 620))) : null;
    for (const g of this.leaving) {
      if (now < g.at) continue;
      if (!g.said) {
        this.news.push({ kind: "sweet", n: g.i + 1 });
        this.done++;
      }
      g.said = true;
      L.sweets![g.i] = this.still ? 2 : 1 + Math.min(1, (now - g.at) / FLY);
    }

    /* the lights */
    const d = this.dir.step(dt);
    this.lights.to = this.flying ? 0.9 : 0.35;
    const lit = this.lights.step(dt);
    this.run += d * dt * (0.22 + lit * 0.55);
    L.run = this.run;
    L.way = d;
    L.susan = this.susan.step(dt);
    L.lights = lit;
    L.mood = clamp(this.mood.step(dt));
    L.tone = this.tone;

    const k = (now - this.shook) / 420;
    const hit = k < 1 ? this.shake * (1 - k) * (1 - k) : 0;
    L.shakeX = hit * Math.sin(now * 0.071) * 0.12;
    L.shakeY = hit * Math.cos(now * 0.093) * 0.12;

    L.busy =
      moving ||
      inHand ||
      hit > 0 ||
      !!this.hand ||
      this.flying ||
      now - this.backAt < 260 ||
      !!this.pour ||
      (!!this.sip && this.sip.done < 1 && (this.sip.hold || this.sip.auto || !!this.sip.told)) ||
      (since >= 0 && since < 2000) ||
      !this.dive.resting ||
      !this.room.resting ||
      !this.level.resting ||
      !this.mood.resting ||
      !this.dir.resting ||
      !this.susan.resting ||
      // (in a hand it is never quite still)
      sloshes > (this.sensed ? 0.4 : 0.04) ||
      !!L.sweets?.some((x) => x < 1 || (x > 1 && x < 2));
    return L;
  }

  /**
   * The phone in the hand. While somebody drinks on it, it is their glass: which way is up in it, and how
   * much of the beer runs out over its mouth, tipped like this. Otherwise the eye goes a little way round
   * the table as it turns. True while the glass moves enough to be seen.
   */
  private handNow(now: number, dt: number): boolean {
    const L = this.look;
    const { wide, turn } = this.screen;
    if (turn !== this.turned) {
      // the picture has turned round on the phone: what was up in it still is
      for (const [x, y] of [this.up, this.read]) {
        const v = onScreen(x.x, y.x, turn - this.turned);
        const w = onScreen(x.v, y.v, turn - this.turned);
        [x.x, y.x, x.v, y.v] = [v.x, v.y, w.x, w.y];
      }
      this.turned = turn;
      this.usual = null;
    }
    const s = this.sensed;
    const flat = s && onScreen(s[0], s[1], turn);
    const g = this.sip;

    /* round the table */
    const want = [0, 0];
    if (s && flat && !this.still && !this.dozes) {
      const held: [number, number] = [flat.x, s[2]];
      const k = 1 - Math.exp(-dt / 2.6);
      this.usual ??= [...held];
      for (const i of [0, 1] as const) this.usual[i] += (held[i] - this.usual[i]) * k;
      want[0] = clamp((held[0] - this.usual[0]) * 28, -9, 9);
      want[1] = clamp((held[1] - this.usual[1]) * 20, -6, 6);
    } else this.usual = null;
    this.laid = s && this.dozes ? (this.laid ?? s) : null;
    const woken = !!s && !!this.laid && s[0] * this.laid[0] + s[1] * this.laid[1] + s[2] * this.laid[2] < 0.97;
    L.sways = false;
    for (const i of [0, 1]) {
      const v = this.view[i];
      // (a hand is never quite still: the eye doesn't tremble with it)
      if (Math.abs(want[i] - v.to) > 0.4 || !s || this.dozes) v.to = want[i];
      v.step(dt);
      if (Math.abs(v.v) > 0.25) L.sways = true;
    }

    /* the glass */
    const mouth = (L.mouth = g && !g.mine ? { x: 0, y: 1 } : mouthAt(turn - this.handed));
    const own = !!g?.mine && !!s && !!flat;
    const here = own ? heldAs(flat.x, flat.y, s[2], mouth) : { up: mouth, over: 0 };
    // Empty, somebody else's is put down again, gently; one's own is down when the phone is. The table itself
    // stands straight on the screen: the picture comes back to that while the eye goes up. (With reduced
    // motion, and where there is only the photograph, somebody else's hand turns nothing here: beer standing
    // on its side on a screen that stands upright would only look wrong. It goes down, level.)
    const down = !g || (!!g.told && g.done >= 1);
    const how = !g ? { up: { x: 0, y: 1 }, over: 0 } : g.told ? { up: upAt(this.still || !this.whole || down ? 0 : g.told.tip, mouth), over: 0 } : here;
    for (const q of this.up) [q.response, q.damping] = down ? [0.95, 1] : [0.44, 0.3];
    const to = (pair: Spring[], up: Vec) => {
      [pair[0].to, pair[1].to] = [up.x, up.y];
      if (this.still || (!g && L.dive < 0.45)) for (const q of pair) q.set(q.to);
      else for (const q of pair) q.step(dt);
      const n = Math.hypot(pair[0].x, pair[1].x);
      return n < 0.05 ? up : { x: pair[0].x / n, y: pair[1].x / n };
    };
    const was = L.up;
    L.up = to(this.up, how.up);
    this.fromOutside(now, dt, g, down);
    L.roll = g && !g.mine && this.whole ? 0 : Math.atan2(L.up.x, L.up.y);
    const read = to(this.read, here.up);
    L.face = own ? Math.atan2(read.x, read.y) / (Math.PI / 180) : 0;
    this.over.to = how.over;
    if (this.still) this.over.set(how.over);
    this.over.step(dt);
    const swings = dt > 0 ? Math.hypot(L.up.x - was.x, L.up.y - was.y) / dt : 0;

    /* what runs out of it */
    let out = 0;
    const tip = tipOf(how.up, mouth);
    const far = Math.max(Math.abs(tip), how.over * 35);
    this.tipped = own && far > TIPPED;
    if (g && g.done < 1) {
      if (g.told) {
        out = clamp((g.told.k - g.done) * 7);
        if (far > TIPPED || out > 0.05) g.tipped = now;
      } else if (!g.mine) out = this.whole && !this.still && (g.auto || g.hold) ? 0.7 : 0;
      else if (own) {
        // (it may have been handed over on its side: first it has to stand. And the stamp lands before anything runs)
        if (far < STEADY || now - g.at > 3200) g.ready = true;
        if (g.ready && far > STEADY && now - g.at > 450) {
          const room = holds(how.up, mouth, wide, how.over);
          // (and to the last drop, once it could hold none: that comes no slower than this)
          if (g.level - room > (room > 0 ? 0.008 : 0)) out = clamp((g.level - room) * 7, 0.42, 1);
          g.done = Math.min(1, g.done + (out * SWIG * dt) / Math.max(0.01, g.from - g.to));
          if (out || far > TIPPED) g.tipped = now;
        }
      }
    }
    if (this.tells && g?.mine) {
      const k = Math.round(g.done * 100);
      const t = own ? Math.round(tip) : 0;
      if (g.said.k < 0 || (g.said.k < 100 && (g.done >= 1 || (now - g.said.at > TELL && (k > g.said.k || Math.abs(t - g.said.tip) > 3))))) {
        g.said = { k, tip: t, at: now };
        this.news.push({ kind: "sip", k, tip: t });
      }
    }
    this.out.to = out;
    L.out = clamp(this.out.step(dt));
    if (this.runs !== L.out > (this.runs ? 0.08 : 0.25)) this.news.push({ kind: "run", on: (this.runs = !this.runs) });
    L.spout = spout(L.up, mouth, L.wide);
    // along the surface, towards the corner it leaves by
    this.drift += L.out * dt * 1.3 * clamp((L.spout.x * L.up.y - L.spout.y * L.up.x) * 3, -1, 1);
    L.drift = this.drift;
    this.stir.to = this.still ? 0 : clamp(swings * 0.4 + L.out * 0.35);
    L.stir = this.stir.step(dt);
    L.was = this.was;
    L.drinking = !g || this.sweetsAt ? null : g.done >= 1 ? "done" : now - g.tipped < 700 ? "tip" : g.hold || g.auto || g.done > 0.004 ? "hold" : "wait";
    L.left = g ? sipsLeft(1 - g.done, 1, sipsOf(g.from - g.to)) : 0;
    // (with reduced motion nothing is drawn in between: there every bit of a turn counts)
    const falls = L.pours[1] < 2 && L.pours[0] > L.pours[1];
    return woken || swings > (this.still ? 0.002 : 0.03) || L.out > 0.01 || L.stir > 0.02 || !this.seen.resting || !this.turning.resting || falls;
  }

  /**
   * Somebody else's glass, as they drink. On their own phone the phone is the glass and the beer stays level by
   * itself; here the screen stands still, so beer lying across it would only look wrong. The glass comes out of
   * the screen instead, and is tipped in front of everyone, its beer level and running out over its lip. It is
   * tipped as far as they tip theirs, and at least as far as it takes for what runs out to run: they may be
   * holding the button, or bringing the phone over towards themselves.
   */
  private fromOutside(now: number, dt: number, g: Sip | null, down: boolean) {
    const L = this.look;
    const { wide } = this.screen;
    const theirs = g && !g.mine && this.whole && !this.still ? g : null;
    if (theirs && theirs.done < 1 && (L.out > 0.1 || theirs.auto || theirs.hold)) this.drank = now;
    let tip = theirs?.told && !down ? theirs.told.tip : 0;
    const lips = needs(L.level, L.wide);
    if (theirs && !down && theirs.done < 1 && now - this.drank < 420) tip = (tip < -6 ? -1 : 1) * Math.max(Math.abs(tip), lips + 9);
    if (theirs && Math.abs(tip) > 12) {
      this.seen.to = 1;
      // (and the words make way for it)
      theirs.tipped = now;
    }
    // (it goes with the picture it is in)
    if ((!g && L.dive < 0.35) || g?.mine || !this.whole) this.seen.set(0);
    const k = clamp(this.seen.step(dt));
    // (the short way round, if it has gone right over)
    this.turning.to = tip + 360 * Math.round((this.turning.x - tip) / 360);
    this.turning.response = this.swing.response = down ? 0.95 : 0.34;
    this.swing.to = this.turning.to;
    for (const q of [this.turning, this.swing])
      if (this.seen.to) q.step(dt);
      else q.set(0);
    const a = (this.turning.x * Math.PI) / 180;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    L.seen = k;
    L.turn = a;
    // a tall glass; as large as it can be and still lie on its side; on a wide screen beside what is written there
    L.wide = wide + (TALL - wide) * k;
    L.size = 1 + (Math.min(0.76, wide * 0.86) - 1) * k;
    L.at = { x: (wide > 1 ? -0.3 * wide : 0) * k, y: (wide > 1 ? 0.06 : 0.2) * k };
    if (k) {
      // level with the room, but for a little swing
      const lies = a + (clamp(this.swing.x - this.turning.x, -11, 11) * Math.PI) / 180;
      L.up = { x: -Math.sin(lies), y: Math.cos(lies) };
    }
    // (once it is there)
    const ran = this.ranOut[0] > this.ranOut[1];
    const runs = k > 0.2 && L.out > 0.12 && Math.abs(this.turning.x) > lips - (ran ? 9 : 2);
    if (runs !== ran) this.ranOut[runs ? 0 : 1] = now;
    // (what has left it falls where it was, whatever the glass does then)
    if (runs || L.pours[1] > 2) {
      const lip = spout(L.up, L.mouth, L.wide);
      L.from = { x: L.at.x + L.size * (lip.x * c + lip.y * n), y: L.at.y + L.size * (lip.y * c - lip.x * n) };
      L.side = n < 0 ? -1 : 1;
    }
    const fell = (at: number) => {
      const t = Math.min(2, (now - at) / 1000);
      return 0.9 * t + 4.4 * t * t;
    };
    L.pours = k ? [fell(this.ranOut[0]), runs ? 0 : fell(this.ranOut[1])] : [0, 9];
  }

  private sipNow(now: number, dt: number) {
    const s = this.sip!;
    if (s.told) {
      // (it comes in little jumps over the air, and goes down smoothly here)
      s.done = s.told.k >= 1 && s.done > 0.985 ? 1 : s.done + (s.told.k - s.done) * (1 - Math.exp(-dt * 7));
    } else if ((s.hold || s.auto) && s.done < 1) s.done = Math.min(1, s.done + (dt * 1000) / s.ms);
    // down in mouthfuls, held; tipped, it just runs
    const at = s.done * s.gulps;
    const swallows = now - s.tipped > 700 && !s.told;
    const k = swallows ? (Math.floor(at) + ease(clamp(at - Math.floor(at)))) / s.gulps : s.done;
    const shows = s.from + (s.to - s.from) * Math.min(1, k);
    s.level = s.done >= 1 ? s.to : this.still ? shows : s.level + (shows - s.level) * (1 - Math.exp(-dt * 24));
    this.level.set(s.level);
    const n = Math.floor(at + 1e-6);
    if (n > s.swallowed) {
      s.swallowed = n;
      this.news.push({ kind: "gulp", last: s.done >= 1 });
      if (swallows) this.slosh((Math.random() - 0.5) * 1.1, -0.9);
      if (s.done >= 1) {
        this.done++;
        this.news.push({ kind: "drunk" });
      }
    }
  }

  private diceNow(now: number, dt: number) {
    // (let go, and nobody ever said what they show: the line is down. Back into the bowl)
    if (this.hand && this.letGo > 0 && now - this.letGo > 2600) this.putBack(now);
    const h = this.hand;
    if (h) {
      const hx = h.x.step(dt);
      const hz = h.z.step(dt);
      h.stir *= Math.exp(-dt * 3.2);
      const up = clamp((now - this.backAt) / 150);
      const wind = this.letGo > 0 ? ease(clamp((now - this.letGo) / 160)) : 0;
      for (const i of [0, 1] as const) {
        const side = i ? 1 : -1;
        const a = now * 0.0021 + i * 0.4;
        const w = this.spin[i];
        const d = this.dice[i];
        const to = {
          x: hx + side * (0.6 + 0.05 * Math.sin(a * 2)) * (1 - 0.1 * h.stir),
          y: HAND + side * 0.14 + 0.08 * Math.sin(a) + h.stir * 0.22 * Math.sin(now * 0.04 + i * 2.2) + wind * 0.45,
          z: hz + side * 0.12 + h.stir * 0.14 * Math.cos(now * 0.047 + i),
        };
        const k = ease(up);
        d.p.x = this.from[i].p.x + (to.x - this.from[i].p.x) * k;
        d.p.y = this.from[i].p.y + (to.y - this.from[i].p.y) * k;
        d.p.z = this.from[i].p.z + (to.z - this.from[i].p.z) * k;
        const slow = Math.exp(-dt * 2.2);
        for (let j = 0; j < 3; j++) w[j] = w[j] * slow + [1.1, 0.8, -0.9][j] * side * (1 - slow);
        turn(d.q, w, dt);
      }
      return;
    }
    const back = clamp((now - this.backAt) / 240);
    const ms = now - this.thrownAt;
    for (const i of [0, 1] as const) {
      const d = this.dice[i];
      poseAt(this.now, i, ms < 0 ? 0 : ms, d.p, d.q);
      if (ms >= 0 && ms < LIFT_MS) blend(d, this.from[i], d, ease(ms / LIFT_MS));
      else if (ms < 0) copy(d, this.from[i]);
      else if (this.thrownAt < 0 && back < 1) blend(d, this.from[i], d, ease(back));
    }
  }
}

/** Turn `q` by the spin `w` (radians a second) for `dt`. */
function turn(q: Pose["q"], w: number[], dt: number) {
  const h = dt / 2;
  const [a, b, c] = w;
  const { x, y, z, w: s } = q;
  q.x = x + h * (a * s + b * z - c * y);
  q.y = y + h * (b * s + c * x - a * z);
  q.z = z + h * (c * s + a * y - b * x);
  q.w = s - h * (a * x + b * y + c * z);
  const n = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  q.x /= n;
  q.y /= n;
  q.z /= n;
  q.w /= n;
}

/** How deep a die's shadow lies: the bowl under it, and how far off it is. */
export const under = (p: { x: number; y: number; z: number }) => {
  const r = Math.hypot(p.x, p.z);
  return { y: bowlAt(r), off: Math.max(0, p.y - bowlAt(r) - 0.5) };
};
