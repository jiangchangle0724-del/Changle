import { upOf } from "../sensors";

/**
 * The phone on a forehead: what the head is doing, from the phone's own sense of which way is up.
 * Pure arithmetic, fed one reading at a time (useHead in Stage.tsx listens), so the tests can nod it.
 */

/** How far the stage turns (degrees clockwise) so the word reads upright to the room. */
export type Turn = 0 | 90 | 180 | -90;

/**
 * Where "up" is, as the phone is held, measured clockwise from the phone's own top edge: 0 upright,
 * 90 on its side with the right edge up, -90 with the left edge up, 180 upside down. Null when the
 * screen is lying too flat to tell (mid-nod, or on the table).
 */
export function heldAt(beta: number, gamma: number): number | null {
  const [x, y, z] = upOf(beta, gamma);
  if (Math.abs(z) > 0.8) return null;
  return (Math.atan2(x, y) * 180) / Math.PI;
}

const QUARTERS: Turn[] = [0, 90, 180, -90];
/** The quarter turn within 35° of where up is (the 20° between two of them keep the last one). */
export function quarterOf(angle: number): Turn | null {
  for (const q of QUARTERS) if (Math.abs(((angle - q + 540) % 360) - 180) < 35) return q;
  return null;
}

/** How far the screen looks up at the ceiling (plus) or down at the floor (minus), in degrees; upright is 0. */
export const pitchOf = (beta: number, gamma: number) => (Math.asin(Math.max(-1, Math.min(1, upOf(beta, gamma)[2]))) * 180) / Math.PI;

/** Which way the head went. */
export type Go = "nod" | "tip";

/** From where the head rests: this far down is a nod, this far back is a tip, and this close is level again. */
const NOD = 36;
const TIP = 36;
const LEVEL = 17;
/** (and never so little that the phone is still nearly upright, however the head was resting) */
const LEAST = 28;
/** upright enough to be on a forehead, and still enough to be staying there */
const UP = 24;
const STEADY = 26;
const HOLD_MS = 650;
/** the phone has to stay turned this long before the word follows: the browser turns the page itself, when it may, within about that */
const SETTLE_MS = 450;

export class Head {
  /** degrees from upright, steadied a little */
  pitch = 0;
  /** where this head rests: nobody holds a phone dead straight, so a nod is measured from here */
  rest = 0;
  /** -1 (about to count as a nod) to 1 (about to count as a tip); 0 is level */
  lean = 0;
  /** degrees a second */
  speed = 0;
  /** on the forehead: upright, and still for a moment */
  raised = false;
  turn: Turn = 0;
  private at = -1;
  private armed = false;
  private stillSince = -1;
  private turning: { q: Turn; since: number } | null = null;

  /** Level again before anything counts: for the start of a turn, and after every answer. */
  settle() {
    this.armed = false;
  }

  /** One reading (degrees, milliseconds). Says when the head has just nodded or tipped back. */
  read(beta: number, gamma: number, now: number): Go | null {
    const raw = pitchOf(beta, gamma);
    const first = this.at < 0 || now - this.at > 500;
    const dt = first ? 0 : Math.max(1, now - this.at);
    this.at = now;
    if (first) {
      this.pitch = raw;
      this.speed = 0;
      this.stillSince = -1;
    } else {
      const k = 1 - Math.exp(-dt / 35);
      const was = this.pitch;
      this.pitch += (raw - this.pitch) * k;
      this.speed += ((Math.abs(this.pitch - was) / dt) * 1000 - this.speed) * (1 - Math.exp(-dt / 90));
    }

    // upright and still: on the forehead
    if (Math.abs(this.pitch) < UP && this.speed < STEADY) {
      if (this.stillSince < 0) this.stillSince = now;
      this.raised = now - this.stillSince >= HOLD_MS;
    } else {
      this.stillSince = -1;
      this.raised = false;
    }

    // which way round it is held
    const held = heldAt(beta, gamma);
    const q = held === null ? null : quarterOf(held);
    if (q === null || q === this.turn) this.turning = null;
    else if (!this.turning || this.turning.q !== q) this.turning = { q, since: now };
    else if (now - this.turning.since >= SETTLE_MS) {
      this.turn = q;
      this.turning = null;
    }

    // where it rests follows the head slowly, and only while the head is about level
    const off = this.pitch - this.rest;
    if (Math.abs(off) < 14 && dt) this.rest = Math.max(-16, Math.min(16, this.rest + off * (1 - Math.exp(-dt / 1400))));

    const d = this.pitch - this.rest;
    const down = Math.max(NOD, LEAST + this.rest);
    const back = Math.max(TIP, LEAST - this.rest);
    this.lean = d < 0 ? Math.max(-1, d / down) : Math.min(1, d / back);
    if (!this.armed) {
      if (Math.abs(d) < LEVEL) this.armed = true;
      return null;
    }
    if (d <= -down) {
      this.armed = false;
      return "nod";
    }
    if (d >= back) {
      this.armed = false;
      return "tip";
    }
    return null;
  }

  /** Nothing counts until it is level again: the paper doesn't answer the head either. */
  get ready() {
    return this.armed;
  }
}
