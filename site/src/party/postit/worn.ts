import { Head } from "./head";

/**
 * A phone each, held to a forehead for as long as it takes (Worn.tsx): is it up there, or is somebody about to read
 * it? Their own word is on it, so it has to be covered before they can. Two things give it away, whichever comes
 * first: the screen no longer looks straight ahead, or it has been swung round towards whoever holds it. Pure
 * arithmetic, one reading at a time, like head.ts, so the tests can lift it and take it down.
 */

const RAD = Math.PI / 180;
/** Which way the screen looks, seen from above, in degrees. Null when it looks at the ceiling or the floor, or when the phone can't tell which way it is turned. */
export function facingOf(alpha: number | null, beta: number, gamma: number): number | null {
  if (alpha === null) return null;
  const [a, b, c] = [alpha * RAD, beta * RAD, gamma * RAD];
  const x = Math.cos(a) * Math.sin(c) + Math.sin(a) * Math.sin(b) * Math.cos(c);
  const y = Math.sin(a) * Math.sin(c) - Math.cos(a) * Math.sin(b) * Math.cos(c);
  return Math.hypot(x, y) < 0.35 ? null : (Math.atan2(y, x) * 180) / Math.PI;
}
/** from one direction round to another, the short way */
const round = (to: number, from: number) => ((((to - from + 180) % 360) + 360) % 360) - 180;
const apart = (a: number, b: number) => Math.abs(round(a, b));

/** no longer looking ahead: a nod and a laugh stay under this (degrees up or down) */
const TILT = 42;
/** no longer looking the way it did: further than a head turns to whoever just shouted something */
const SWING = 66;
/** and for this long: one odd reading is none */
const OFF_MS = 45;
/** people turn a little to each other as they go on: it follows them this slowly */
const DRIFT_MS = 3000;
/** back where it was */
const BACK = 55;
/** turned away from whoever was reading it */
const AWAY = 80;
/** held up straight and still for this long, it counts, whatever it thinks it faces */
const SURE_MS = 2400;
/** not on its way round any more: it has looked the same way for this long, give or take */
const STILL = 9;
const STILL_MS = 400;

export class Worn {
  readonly head = new Head();
  on = false;
  /** which way it looked while they were still reading it: at the very first, they have just pressed something on it */
  private mine: number | null | undefined;
  /** which way it looks up there */
  private front: number | null = null;
  /** it has been up there */
  private been = false;
  /** and away from there since (covered by a finger, it is still up: it doesn't come back until it has been down) */
  private left = false;
  private offSince = -1;
  private upSince = -1;
  /** the way it has looked, about, and since when */
  private about = { look: 0, since: -1 };
  private at = -1;

  /** It can say by itself that it is back on the forehead (else somebody has to). */
  get knows() {
    return this.front !== null;
  }

  /** From the start: they are reading it, and will put it up. */
  again() {
    this.on = this.been = this.left = false;
    this.mine = undefined;
    this.front = null;
    this.offSince = this.upSince = -1;
  }

  /** Covered: by a finger on the screen, or because it is coming down. */
  down() {
    this.on = this.left = false;
    this.offSince = this.upSince = -1;
  }

  /** One reading (degrees, milliseconds): it has just gone up, or it is just coming off. */
  read(alpha: number | null, beta: number, gamma: number, now: number): "up" | "off" | null {
    const dt = this.at < 0 ? 0 : Math.max(0, now - this.at);
    this.at = now;
    this.head.read(beta, gamma, now);
    const look = facingOf(alpha, beta, gamma);
    if (look !== null && (this.about.since < 0 || apart(look, this.about.look) > STILL)) this.about = { look, since: now };
    const away = Math.abs(this.head.pitch) > TILT || (look !== null && this.front !== null && apart(look, this.front) > SWING);
    if (this.on) {
      if (!away) {
        this.offSince = -1;
        if (look !== null) this.front = this.front === null ? look : this.front + round(look, this.front) * (1 - Math.exp(-dt / DRIFT_MS));
        return null;
      }
      if (this.offSince < 0) this.offSince = now;
      if (now - this.offSince < OFF_MS) return null;
      this.down();
      this.left = true;
      return "off";
    }
    if (away) this.left = true;
    if (this.mine === undefined) this.mine = look;
    // (the head's own stillness is only up and down)
    if (!this.head.raised || (look !== null && now - this.about.since < STILL_MS)) {
      this.upSince = -1;
      return null;
    }
    if (this.upSince < 0) this.upSince = now;
    const there = this.been
      ? this.left && look !== null && this.front !== null && apart(look, this.front) < BACK
      : look === null || this.mine === null || apart(look, this.mine) > AWAY || now - this.upSince > SURE_MS;
    if (!there) return null;
    this.on = this.been = true;
    this.offSince = -1;
    this.front = look;
    return "up";
  }
}
