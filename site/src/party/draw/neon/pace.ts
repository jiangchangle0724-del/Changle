/** so many pictures are looked at together, or as many as come in so long (ms), but a few at least */
const FEW = 45;
const LONG = 900;
const LEAST = 5;
/** the first ones after a rest say more about what else the phone was doing */
const SETTLE = 3;
/** how many times as long as the screen itself takes is too slow when it goes on, too slow at once, and no trouble at all */
const SLOW = 1.4;
const CRAWL = 2.3;
const EASY = 1.12;
/** another size that was no good isn't tried again for so long (ms), and each time for twice as long */
const HOLD = 8000;

/**
 * How long this phone's screen takes from one picture to the next with nothing to draw (ms): 17, or 33 while the
 * phone saves its battery and shows 30 a second and no more. Asked now and then while nothing moves.
 */
let own = 1000 / 60;
let drawing = 0;
let asking = false;
let asked = -Infinity;

/** From how long it took over some empty turns (ms). Half speed is only believed when it's regular: a busy phone isn't. */
export function screenTook(gaps: readonly number[]) {
  own = gaps.filter((g) => g > 30 && g < 37).length > gaps.length * 0.7 ? 1000 / 30 : 1000 / 60;
}

function ask() {
  if (asking || typeof requestAnimationFrame !== "function" || performance.now() - asked < 12_000) return;
  asking = true;
  const before = drawing;
  const gaps: number[] = [];
  let last = 0;
  const turn = (now: number) => {
    if (last) gaps.push(now - last);
    last = now;
    // (something moves again: then it isn't the screen alone that is being timed)
    if (drawing !== before) return void (asking = false);
    if (gaps.length < 10) return void requestAnimationFrame(turn);
    asking = false;
    asked = now;
    screenTook(gaps);
  };
  requestAnimationFrame(turn);
}

/** One way of changing the size: when it may be tried again. */
type Try = { from: number; hold: number };

/**
 * A phone that can't keep up gets a smaller picture, not a slower one; one that only saves its battery keeps
 * the sharp one, and one that was merely busy for a moment gets it back.
 */
export class Pace {
  /** how much of its full size the picture has, across */
  quality = 1;
  /** it has been found out how this phone does */
  told = false;
  private last = 0;
  private gaps: number[] = [];
  private sum = 0;
  private skip = SETTLE * 4;
  /** how many times in a row it went easily, or too slowly */
  private easy = 0;
  private slow = 0;
  /** when it was last made bigger */
  private grew = -Infinity;
  /** the size it had before the last change, how long a picture took then, and whether it has shown to be good */
  private was: { ms: number; quality: number } | null = null;
  private down: Try = { from: 0, hold: HOLD };
  private up: Try = { from: 0, hold: HOLD };

  constructor(private readonly step: number) {}

  /** Another one goes up. */
  begin() {
    this.skip = SETTLE * 4;
    this.gaps = [];
    this.sum = this.easy = this.slow = 0;
    this.was = null;
  }

  /** Nothing moves for now: how long it is until the next picture says nothing about the phone. `still`: and nothing at all is drawn. */
  rest(still: boolean) {
    this.skip = Math.max(this.skip, SETTLE);
    if (still) ask();
  }

  private to(quality: number) {
    this.quality = quality;
    this.easy = this.slow = 0;
    return true;
  }
  /** No good now: not again for a while. */
  private later(t: Try, now: number) {
    t.from = now + t.hold;
    t.hold *= 2;
  }

  /** Another picture is due; it may get as small as `least` of its full size. True: from this one on it has another size. */
  beat(now: number, least: number): boolean {
    const gap = now - this.last;
    this.last = now;
    drawing++;
    if (this.skip) {
      this.skip--;
      return false;
    }
    const all = this.gaps;
    all.push(gap);
    this.sum += gap;
    if (all.length < LEAST || (all.length < FEW && this.sum < LONG)) return false;
    // (without the longest waits: one now and then doesn't make a phone slow, it had something else to do)
    all.sort((a, b) => a - b);
    all.length -= Math.max(1, Math.round(all.length / 10));
    const ms = all.reduce((a, b) => a + b) / all.length;
    this.gaps = [];
    this.sum = 0;
    this.told = true;
    const slow = ms > own * SLOW;
    const was = this.was;
    this.was = null;
    if (was) {
      // smaller and hardly faster, or bigger and too slow: back to what it was
      const bigger = this.quality > was.quality;
      if (bigger ? slow : ms > was.ms * 0.85) {
        this.later(bigger ? this.up : this.down, now);
        return this.to(was.quality);
      }
    }
    this.easy = ms < own * EASY ? this.easy + 1 : 0;
    this.slow = slow ? this.slow + 1 : 0;
    if ((this.slow > 1 || ms > own * CRAWL) && this.quality > least && now >= this.down.from) {
      this.was = { ms, quality: this.quality };
      // (it was made bigger a moment ago, and that was too much after all)
      if (now - this.grew < 30_000) this.later(this.up, now);
      return this.to(Math.max(least, this.quality * this.step));
    }
    if (this.easy > 2 && this.quality < 1 && now >= this.up.from) {
      this.was = { ms, quality: this.quality };
      this.grew = now;
      return this.to(Math.min(1, this.quality / this.step));
    }
    return false;
  }
}

const paces = new Map<string, Pace>();

/**
 * The wall's (neon.ts) or the street's (street.ts). It stays as long as the page does, so a slow phone isn't slow
 * again at every round's and every lap's start; the first street begins with what the wall came to (`like`).
 */
export function paceOf(name: string, step: number, like?: string): Pace {
  let p = paces.get(name);
  if (!p) paces.set(name, (p = new Pace(step)));
  if (like && !p.told) p.quality = paces.get(like)?.quality ?? 1;
  p.begin();
  return p;
}
