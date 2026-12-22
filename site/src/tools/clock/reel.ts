/**
 * The time on show, and how it moves: held by a finger it follows 1:1, thrown it coasts to a stop on
 * a quarter of an hour, asked for it glides there. It can be caught at any moment. No DOM in here;
 * tests/clock.test.ts drives it with a clock of its own.
 */
export const QUARTER = 15 * 60_000;
/** two minutes to a pixel: an hour is 30 pixels, a swipe across a phone about half a day */
export const PER_PIXEL = 2 * 60_000;
/** as far as a finger takes it from now, either way */
export const REACH = 7 * 24 * 60 * 60_000;
const DAY = 24 * 60 * 60_000;
/** the most of a long way that's shown */
const SHOWN = 36 * 60 * 60_000;
/** this close to now is now */
const NOW = 8 * 60_000;
/** a throw carries this many milliseconds of its own speed */
const CARRY = 190;

export const snap = (ms: number) => Math.round(ms / QUARTER) * QUARTER;

export type ReelHost = {
  now(): number;
  /** the instant to show, each frame it changes; `moving` until it has come to rest */
  show(ms: number, moving: boolean): void;
  /** it has come to rest: on a quarter of an hour, or (null) back on the live clock */
  rest(ms: number | null): void;
  /** no movement of its own (the phone asks for less motion) */
  calm(): boolean;
  frame(f: (t: number) => void): number;
  stop(id: number): void;
};

export class Reel {
  private at: number | null;
  private base = 0;
  private running = 0;
  /** how far this hold can take it */
  private first = -Infinity;
  private last = Infinity;

  constructor(
    private host: ReelHost,
    start: number | null = null,
  ) {
    this.at = start;
  }

  /** the instant on show now */
  get shown() {
    return this.at ?? this.host.now();
  }
  get moving() {
    return this.running !== 0;
  }

  /** A finger takes hold, whatever it was doing. */
  grab() {
    this.halt();
    this.base = this.shown;
    // (a time somebody sent, or the year's end, can lie further off: it isn't pulled back from there)
    const now = this.host.now();
    this.first = Math.min(now - REACH, this.base);
    this.last = Math.max(now + REACH, this.base);
  }

  /** The finger is this many pixels from where it took hold. */
  drag(px: number) {
    const want = this.base + px * PER_PIXEL;
    const end = Math.max(this.first, Math.min(this.last, want));
    // past the end it gives, but little
    this.at = end + (want - end) * 0.22;
    this.host.show(this.at, true);
  }

  /** Let go at a speed, in pixels a millisecond. */
  drop(speed: number) {
    const now = this.host.now();
    const from = this.shown;
    const aim = Math.max(this.first, Math.min(this.last, from + speed * CARRY * PER_PIXEL));
    const to = Math.abs(aim - now) < NOW ? null : snap(aim);
    const far = (to ?? now) - from;
    if (this.host.calm() || far === 0) return this.land(to);
    // it slows from the finger's own speed, so nothing jumps as it lets go
    const rate = Math.max(0.006, Math.min(0.015, Math.abs((speed * PER_PIXEL) / far)));
    this.run((t) => {
      const left = far * Math.exp(-rate * t);
      return Math.abs(left) < PER_PIXEL * 0.12 ? null : (to ?? this.host.now()) - left;
    }, to);
  }

  /** Go to an instant, or (null) back to now. */
  to(target: number | null) {
    const end = target ?? this.host.now();
    const all = end - this.shown;
    if (this.host.calm() || all === 0) return this.land(target);
    // from days away, the whole days go unseen: the sky is the same a day on, and a week of nights
    // and mornings in one second would flash
    const far = all - Math.sign(all) * Math.max(0, Math.ceil((Math.abs(all) - SHOWN) / DAY)) * DAY;
    const from = end - far;
    const ms = Math.min(1300, 520 + (Math.abs(far) / 3_600_000) * 45);
    this.run((t) => {
      if (t >= ms) return null;
      const x = t / ms;
      const e = x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
      return from + far * e;
    }, target);
  }

  halt() {
    if (this.running) this.host.stop(this.running);
    this.running = 0;
  }

  private run(where: (t: number) => number | null, end: number | null) {
    this.halt();
    let began = -1;
    const step = (t: number) => {
      if (began < 0) began = t;
      const ms = where(t - began);
      if (ms === null) {
        this.running = 0;
        return this.land(end);
      }
      this.at = ms;
      this.running = this.host.frame(step);
      this.host.show(ms, true);
    };
    this.running = this.host.frame(step);
  }

  private land(end: number | null) {
    this.halt();
    this.at = end;
    this.host.show(this.shown, false);
    this.host.rest(end);
  }
}
