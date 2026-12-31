/**
 * 顶住了: this phone as a glass. It listens to the sensors, says when it lies still, runs the judge while it is
 * carried, and says which way the water in the picture runs. Everything here stays on the phone.
 */
import { readingOf } from "../freeze/motion";
import { screenTurn, upOf } from "../sensors";
import type { Glass } from "../../shared/topoff/rules";
import type { Pull } from "./flow";
import { glassJudge, seenFrom, settling, tiltOf, type Fate, type Reading, type Up } from "./judge";

const FLAT: Up = [0, 0, 1];

export class Cup {
  /** degrees from lying flat */
  tilt = 0;
  heardAt = 0;
  settled = false;
  listening = false;
  /** it has said how it is held: until then nobody knows which way is down */
  felt = false;

  /** what counts as level, and what the picture has got to on its way there */
  private level: Up = FLAT;
  private shown: Up = FLAT;
  /** the hand's own push on the water, in shares of the earth's, and which way round this phone counts it */
  private push = { x: 0, y: 0 };
  private round = 1;
  private tipped = false;
  private prev = { p: null as { x: number; y: number; z: number } | null };
  private up: Up = FLAT;
  private still: ReturnType<typeof settling> | null = null;
  private judge: ReturnType<typeof glassJudge> | null = null;
  private onStill: (on: boolean) => void = () => {};
  private onFate: (f: Exclude<Fate, null>) => void = () => {};
  private stuck = 1;

  listen() {
    if (this.listening) return;
    this.listening = true;
    window.addEventListener("devicemotion", this.motion);
    window.addEventListener("deviceorientation", this.orientation);
  }
  close() {
    this.listening = false;
    window.removeEventListener("devicemotion", this.motion);
    window.removeEventListener("deviceorientation", this.orientation);
    this.still = null;
    this.judge = null;
  }
  /** On the forehead now: tell when it lies still, and when it doesn't any more. */
  watch(onStill: (on: boolean) => void) {
    this.judge = null;
    this.stuck = 1;
    this.settled = false;
    this.level = FLAT;
    this.still = settling();
    this.onStill = onStill;
  }
  /** Somebody beside them says that it lies well (a forehead that slopes, a head on a pillow): it isn't asked any more. */
  trust() {
    this.still = null;
    this.settled = true;
    this.level = this.up;
  }
  /** 起！ However it lay is level. */
  carry(glass: Glass, onFate: (f: Exclude<Fate, null>) => void) {
    this.level = this.still?.level() ?? this.up;
    this.judge = glassJudge(glass, this.level);
    this.still = null;
    this.onFate = onFate;
  }
  /** Taken down: what it holds from here on is what goes into the tub. */
  home(): number {
    this.stuck = this.judge?.home ?? this.stuck;
    this.judge = null;
    return this.stuck;
  }
  put(left: number) {
    this.stuck = left;
  }
  /** Over the tub: out it goes, where it is lowest. */
  tip() {
    this.tipped = true;
  }
  get left() {
    return this.judge?.left ?? this.stuck;
  }
  get danger() {
    return this.judge?.danger ?? 0;
  }
  get running() {
    return this.judge?.running ?? 0;
  }
  get splashedAt() {
    return this.judge?.splashedAt ?? 0;
  }

  private motion = (e: DeviceMotionEvent) => {
    const t = performance.now();
    this.heardAt = t;
    const { acc, rot } = readingOf(e, this.prev);
    const g = e.accelerationIncludingGravity;
    const weight = g && g.x !== null && g.y !== null && g.z !== null ? Math.hypot(g.x, g.y, g.z) : null;
    const r: Reading = { t, up: this.up, acc, rot, weight };
    this.shove(e.acceleration, g);
    if (this.still) {
      const on = this.still.feed(r);
      if (on !== this.settled) {
        this.settled = on;
        this.level = (on && this.still.level()) || FLAT;
        this.onStill(on);
      }
      return;
    }
    const fate = this.judge?.feed(r);
    if (fate) {
      this.stuck = 0;
      this.judge = null;
      this.onFate(fate);
    }
  };
  private orientation = (e: DeviceOrientationEvent) => {
    if (e.beta === null) return;
    this.up = upOf(e.beta, e.gamma ?? 0);
    this.tilt = tiltOf(this.up);
    this.felt = true;
  };
  /** A jerk throws the water the other way. (An iPhone counts all of this the other way round: its own weight tells.) */
  private shove(a: DeviceMotionEventAcceleration | null, g: DeviceMotionEventAcceleration | null) {
    if (!a || a.x === null || a.y === null) return;
    if (g && g.x !== null && g.y !== null && g.z !== null) {
      const weight = g.x * this.up[0] + g.y * this.up[1] + g.z * this.up[2];
      if (Math.abs(weight) > 4) this.round = Math.sign(weight);
    }
    const [x, y] = [-a.x * this.round * SHOVE, a.y * this.round * SHOVE];
    const k = 0.5 * Math.min(1, 0.7 / Math.max(0.01, Math.hypot(x, y)));
    this.push.x += x * k - this.push.x * 0.5;
    this.push.y += y * k - this.push.y * 0.5;
  }

  /**
   * How far it leans to its right edge and to its bottom one, 1 standing on it: before the count from what the ground
   * says, and once it has settled from how it lay, as the judge counts it. So the side everybody sees the water run to
   * is the side it is about to spill over. Null while the phone hasn't said how it is held.
   */
  get lean(): [number, number] | null {
    if (!this.felt) return null;
    const up = seenFrom(this.shown, this.up);
    return [-up[0], up[1]];
  }

  /**
   * Which way the water runs, in the phone's own axes (flow.ts): to whichever edge is lowest, however the phone is held.
   * `calm`: it goes there without a wave.
   */
  pull(dt: number, calm = false): Pull {
    const k = 1 - Math.exp(-dt / 0.3);
    const s = this.shown.map((v, i) => v + (this.level[i] - v) * k) as Up;
    const n = Math.hypot(...s);
    this.shown = [s[0] / n, s[1] / n, s[2] / n];
    const held = this.lean;
    // (a phone that doesn't feel is a glass on a table: down is down the page)
    if (!held) return { ...downThePage(), dish: 0, drag: calm ? 6 : 0.8 };
    const lean = Math.hypot(...held);
    if (this.tipped) {
      const way = lean > 0.15 ? { x: held[0] / lean, y: held[1] / lean } : downThePage();
      return { x: way.x * 1.3, y: way.y * 1.3, dish: 0, drag: 0.4 };
    }
    const run = pullOf(held[0], held[1], !!this.judge, calm);
    // (on somebody's head a step is a ripple, not a wave)
    const much = calm ? 0 : this.judge ? 0.4 : 1;
    run.x += this.push.x * much;
    run.y += this.push.y * much;
    this.push.x *= Math.exp(-dt / 0.12);
    this.push.y *= Math.exp(-dt / 0.12);
    return run;
  }
}

/** How a lean pulls the water. `carried`: on somebody's head, where it calms down sooner. */
export function pullOf(x: number, y: number, carried: boolean, calm = false): Pull {
  const lean = Math.hypot(x, y);
  // a few degrees are few, and have to be seen from across the room: they pull twice as hard as they would
  const more = 2.2 - 1.2 * Math.min(1, lean);
  // lying level it stands even, a little away from the walls; the further it leans, the less of that
  const even = 1 - smooth((lean - 0.05) / 0.16);
  return { x: x * more, y: y * more, dish: DISH * even, drag: calm ? 6 : carried ? 2.4 : 0.7 + 1.1 * even };
}

/** m/s² to shares of the earth's own, and less than all of it */
const SHOVE = 0.45 / 9.8;
/** the hollow in the floor, as steep as five degrees */
const DISH = 0.087;
const smooth = (x: number) => {
  const k = Math.max(0, Math.min(1, x));
  return k * k * (3 - 2 * k);
};
/** The picture's own down, on a phone that has turned the page. */
function downThePage() {
  const a = screenTurn() * (Math.PI / 180);
  return { x: -Math.round(Math.sin(a)), y: Math.round(Math.cos(a)) };
}
