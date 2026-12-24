/**
 * 顶住了: this phone as a glass. It listens to the sensors, says when it lies still, runs the judge while it is
 * carried, and moves the water in the picture. Everything here stays on the phone.
 */
import { readingOf } from "../freeze/motion";
import { screenTurn, upOf } from "../sensors";
import type { Glass } from "../../shared/topoff/rules";
import { glassJudge, settling, tiltOf, type Fate, type Reading, type Up } from "./judge";

export class Cup {
  /** the surface of the water: how much it leans, −1 to 1 across the screen, and how high its waves are */
  slope = 0;
  wave = 0;
  /** degrees from lying flat */
  tilt = 0;
  heardAt = 0;
  settled = false;

  private v = 0;
  private rest = 0;
  private prev = { p: null as { x: number; y: number; z: number } | null };
  private up: Up = [0, 0, 1];
  private still: ReturnType<typeof settling> | null = null;
  private judge: ReturnType<typeof glassJudge> | null = null;
  private onStill: (on: boolean) => void = () => {};
  private onFate: (f: Exclude<Fate, null>) => void = () => {};
  private last = 0;
  private listening = false;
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
    this.still = settling();
    this.onStill = onStill;
  }
  /** Somebody beside them says that it lies well (a forehead that slopes, a head on a pillow): it isn't asked any more. */
  trust() {
    this.still = null;
    this.settled = true;
  }
  /** 起！ However it lay is level. */
  carry(glass: Glass, onFate: (f: Exclude<Fate, null>) => void) {
    this.judge = glassJudge(glass, this.still?.level() ?? this.up);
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
    this.wave = Math.min(1, this.wave + acc * 0.012);
    if (this.still) {
      const on = this.still.feed(r);
      if (on !== this.settled) {
        this.settled = on;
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
    // the water runs to the lower side of the picture
    const [x, y] = this.up;
    const a = screenTurn() * (Math.PI / 180);
    this.rest = -(x * Math.round(Math.cos(a)) + y * Math.round(Math.sin(a)));
  };

  /** One frame: the surface is a weight on a spring. */
  step(now: number) {
    const dt = Math.min(0.033, this.last ? (now - this.last) / 1000 : 0.016);
    this.last = now;
    this.v += (this.rest * 70 - this.slope * 70 - this.v * 3.4) * dt;
    this.slope = Math.max(-1, Math.min(1, this.slope + this.v * dt));
    this.wave *= Math.exp(-dt / 0.7);
  }
}
