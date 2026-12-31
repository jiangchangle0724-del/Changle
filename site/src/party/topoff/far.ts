/**
 * 顶住了: a glass on somebody else's head, for the big screen and for every phone that isn't it. Theirs says several
 * times a second how it is held and what is left in it (fx "lean", shared/engine/games/topoff.ts), and the water in
 * this picture of it runs to the side it runs to there. How it ends happens here: tipped out over the tub, or fallen.
 */
import { pullOf } from "./cup";
import type { Pull } from "./flow";

/** the picture is this far behind what it hears (seconds): the news comes in steps, a head doesn't */
const BEHIND = 0.11;
/** no news for this long (ms; there is some every second at least): put away again, or its phone has gone quiet */
const QUIET = 2600;
/** tipped over the tub, or on its way to the floor: how far (radians), how long that takes, when the first of it comes out, and how long it runs (ms) */
type Turn = { far: number; ms: number; first: number; runs: number };
export const TIPPED = 1.85;
const POUR: Turn = { far: TIPPED, ms: 320, first: 220, runs: 900 };
const FALL: Turn = { far: 2.7, ms: 700, first: 60, runs: 420 };

export class Far {
  readonly listening = false;
  /** it has said how it is held: until then it is a glass on a table */
  felt = false;
  left: number;
  /** 0 dry, 1 pouring */
  danger = 0;
  /** how far the picture itself is turned on the page (radians, clockwise) */
  turn = 0;
  /** as it is drawn: how far it leans to its right edge, and to its bottom one */
  x = 0;
  y = 0;

  private to = { x: 0, y: 0, near: 0 };
  private heardAt = 0;
  /** down is down the page now, and not what its phone says */
  private here = false;
  private end: (Turn & { way: number; at: number; had: number }) | null = null;
  private home = false;
  private onHome: () => void = () => {};

  constructor(left = 1) {
    this.left = left;
  }
  /** Its owner is there, and says so. */
  arrives(f: () => void) {
    this.onHome = f;
    if (this.home) f();
  }
  hear([x, y, left, near, home]: number[]) {
    if (this.here) return;
    this.to = { x, y, near };
    this.left = left;
    this.felt = true;
    this.heardAt = performance.now();
    if (!home || this.home) return;
    this.home = true;
    this.onHome();
  }
  /** Held upright over the tub. */
  hold() {
    this.here = true;
    this.to = { x: 0, y: 0, near: 0 };
  }
  /** Out it goes, to that side of the page (1 is right): so much of a glass. */
  pour(way: 1 | -1, had: number) {
    this.left = had;
    this.over(way, POUR);
  }
  /** Off their head. */
  fall(way: 1 | -1) {
    this.over(way, FALL);
  }
  private over(way: 1 | -1, turn: Turn) {
    this.hold();
    this.end = { ...turn, way, at: performance.now(), had: this.left };
  }
  /** Lost where it is. */
  lose() {
    this.left = 0;
    this.to = { x: 0, y: 0, near: 0 };
  }

  pull(dt: number, calm = false): Pull {
    if (this.felt && !this.here && performance.now() - this.heardAt > QUIET) {
      this.felt = false;
      this.to = { x: 0, y: 0, near: 0 };
    }
    const k = 1 - Math.exp(-dt / BEHIND);
    this.x += (this.to.x - this.x) * k;
    this.y += (this.to.y - this.y) * k;
    this.danger += (this.to.near - this.danger) * k;
    if (this.end) {
      // (by the clock and not by the picture: a slow screen is done with it when the tub is. With less motion it only empties)
      const { far, ms, first, runs, way, at, had } = this.end;
      const t = performance.now() - at;
      const k = Math.min(1, t / ms);
      if (!calm) this.turn = way * far * (1 - (1 - k) ** 3);
      this.left = had * (1 - Math.max(0, Math.min(1, (t - first) / runs)));
    }
    if (this.here || !this.felt) return { x: Math.sin(this.turn) * 1.3, y: Math.cos(this.turn) * 1.3, dish: 0, drag: calm ? 6 : 1.2 };
    return pullOf(this.x, this.y, true, calm);
  }
}
