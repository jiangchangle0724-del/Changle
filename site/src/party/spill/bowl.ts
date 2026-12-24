/**
 * 端稳了: this phone as a bowl. It listens to the sensors, makes the soup slosh, learns the phone's own noise
 * while it is held still, and says once when the bowl spills. Everything here stays on the phone.
 */
import { readingOf } from "../freeze/motion";
import { screenTurn, upOf } from "../sensors";
import { bowlJudge, calibration, joltOf } from "./judge";

type Vec = { x: number; y: number };

export class Bowl {
  /** where the soup leans, in the screen's directions: 1 is up to the rim */
  readonly lean: Vec = { x: 0, y: 0 };
  /** how fast it goes round the wall (radians a second), and how far it has gone */
  spin = 0;
  turn = 0;
  /** 0 calm, 1 about to go over */
  danger = 0;
  /** degrees from lying flat */
  tilt = 0;
  /** when the last reading came (performance time), 0 for none yet */
  heardAt = 0;
  noise = 0;
  /** the last thing that made it empty */
  spilledAt = 0;

  private v: Vec = { x: 0, y: 0 };
  private push: Vec = { x: 0, y: 0 };
  private rest: Vec = { x: 0, y: 0 };
  private prev = { p: null as { x: number; y: number; z: number } | null };
  private learning: ReturnType<typeof calibration> | null = null;
  private judge: ReturnType<typeof bowlJudge> | null = null;
  private bar: () => number = () => 1;
  private onSpill: () => void = () => {};
  private last = 0;
  private listening = false;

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
    this.judge = null;
  }

  /** Held still from now on: learn this phone's noise. */
  learn() {
    this.judge = null;
    this.learning = calibration();
    this.spilledAt = 0;
  }
  /** The soup is hot. `bar`: how big a jolt it stands right now. */
  arm(bar: () => number, onSpill: () => void) {
    if (this.learning) this.noise = this.learning.noise();
    this.learning = null;
    this.bar = bar;
    this.onSpill = onSpill;
    this.judge = bowlJudge(this.noise);
  }
  get armed() {
    return !!this.judge;
  }
  disarm() {
    this.judge = null;
  }
  /** After being away: what was felt meanwhile doesn't count. */
  again() {
    if (this.judge) this.judge = bowlJudge(this.noise);
  }
  empty() {
    this.judge = null;
    this.spilledAt = performance.now();
  }
  /** The picture only: 上菜啦, and the music slowing down. */
  jog(much = 1) {
    const a = Math.random() * Math.PI * 2;
    this.v.x += Math.cos(a) * 9 * much;
    this.v.y += Math.sin(a) * 9 * much;
  }
  swirl() {
    this.spin = 9 * (Math.random() < 0.5 ? -1 : 1);
  }

  private motion = (e: DeviceMotionEvent) => {
    const t = performance.now();
    this.heardAt = t;
    const { acc, rot } = readingOf(e, this.prev);
    const jolt = joltOf(acc, rot);
    this.learning?.feed(jolt);
    const a = e.acceleration;
    if (a && a.x !== null && a.y !== null) this.push = turned(-a.x, a.y);
    if (!this.judge) {
      this.danger += (Math.min(1, jolt / 2) - this.danger) * 0.1;
      return;
    }
    const bar = this.bar();
    const spilled = this.judge.feed(jolt, this.tilt, t, bar);
    this.danger = Math.min(1, Math.max(this.judge.jolt / bar, (this.tilt - 25) / 33));
    if (spilled) {
      this.empty();
      this.onSpill();
    }
  };
  private orientation = (e: DeviceOrientationEvent) => {
    if (e.beta === null) return;
    const [x, y, z] = upOf(e.beta, e.gamma ?? 0);
    this.tilt = Math.acos(Math.max(-1, Math.min(1, z))) * (180 / Math.PI);
    // the soup runs to the lower side
    this.rest = turned(-x, y);
  };

  /** One frame of slosh: a weight on a spring, pulled by the tilt and thrown by the hand. */
  step(now: number) {
    const dt = Math.min(0.033, this.last ? (now - this.last) / 1000 : 0.016);
    this.last = now;
    for (const k of ["x", "y"] as const) {
      const pull = this.rest[k] * 120 + Math.max(-40, Math.min(40, this.push[k] * 5));
      this.v[k] += (pull - this.lean[k] * 90 - this.v[k] * 3.2) * dt;
      this.lean[k] += this.v[k] * dt;
      this.push[k] *= 0.8;
    }
    const far = Math.hypot(this.lean.x, this.lean.y);
    if (far > 1) {
      this.lean.x /= far;
      this.lean.y /= far;
      this.v.x *= 0.5;
      this.v.y *= 0.5;
    }
    this.spin *= Math.exp(-dt / 0.9);
    this.turn += this.spin * dt;
  }
}

/** From the phone's own axes to the picture's, when the phone has turned the page. */
function turned(x: number, y: number): Vec {
  const a = screenTurn() * (Math.PI / 180);
  const c = Math.round(Math.cos(a));
  const s = Math.round(Math.sin(a));
  return { x: x * c + y * s, y: y * c - x * s };
}
