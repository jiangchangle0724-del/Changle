/**
 * How things behave under a finger: the arithmetic behind the site's touch (a sheet that follows the
 * finger, a row that slides aside, a photo that zooms, someone moved to another seat). Plain numbers in
 * and out: nothing here touches the page, so all of it is tested without one (tests/split-gesture.test.ts:
 * it was written for 两清). What runs it on the page is move.ts.
 *
 * Distances are CSS pixels, times milliseconds, speeds pixels a millisecond.
 */

/** How far a finger goes before it's a drag and not a tap. */
export const SLOP = 8;

/** How far back a finger's path counts toward its speed: before that it was doing something else. */
export const TRAIL_MS = 100;

/** A finger that hasn't moved for this long had stopped: letting go then is a put-down, not a throw. */
export const REST_MS = 60;

/** Let go at this speed or more, it was thrown: it goes that way from wherever it was (vaul's drawers use the same). */
export const FLICK = 0.4;

/**
 * A finger's recent path. `add` each place it's seen at; `speed(now)` is how fast it's going when
 * it lets go, across and down: the slope of the line through the last TRAIL_MS of the path (less
 * jumpy than its two ends, which a phone reports unevenly), and nothing at all if it had stopped.
 */
export function trail() {
  let ts: number[] = [];
  let xs: number[] = [];
  let ys: number[] = [];
  const slope = (vs: number[]) => {
    const n = ts.length;
    const t0 = ts.reduce((a, b) => a + b, 0) / n;
    const v0 = vs.reduce((a, b) => a + b, 0) / n;
    let over = 0;
    let under = 0;
    for (let i = 0; i < n; i++) {
      over += (ts[i] - t0) * (vs[i] - v0);
      under += (ts[i] - t0) ** 2;
    }
    return under > 0 ? over / under : 0;
  };
  return {
    add(t: number, x: number, y: number) {
      // (a clock that went backwards, or two reports in the same instant: the later one stands)
      while (ts.length && ts[ts.length - 1] >= t) {
        ts.pop();
        xs.pop();
        ys.pop();
      }
      ts.push(t);
      xs.push(x);
      ys.push(y);
      const from = ts.findIndex((old) => t - old <= TRAIL_MS);
      if (from > 0) {
        ts = ts.slice(from);
        xs = xs.slice(from);
        ys = ys.slice(from);
      }
    },
    speed(now: number): { x: number; y: number } {
      if (ts.length < 2 || now - ts[ts.length - 1] > REST_MS) return { x: 0, y: 0 };
      return { x: slope(xs), y: slope(ys) };
    },
    clear() {
      ts = [];
      xs = [];
      ys = [];
    },
  };
}

/**
 * Which way a drag is going, once it has gone far enough to tell: "x" across, "y" up or down, and
 * null while it could still be a tap. A drag as much down as across is down: the page scrolls that
 * way, and scrolling wins a tie.
 */
export function axis(dx: number, dy: number, slop = SLOP): "x" | "y" | null {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (Math.max(ax, ay) < slop) return null;
  return ax > ay ? "x" : "y";
}

/**
 * Pulled `over` pixels past where it can go, how far it shows itself moved: less and less the
 * further it's pulled, and never as far as `room` (an iPhone's own rubber band, give 0.55). It
 * starts off following the finger at `give` of its speed, and pulls the same both ways.
 */
export function rubber(over: number, room: number, give = 0.55): number {
  if (room <= 0 || !Number.isFinite(over)) return 0;
  const far = Math.abs(over);
  return Math.sign(over) * (1 - 1 / ((far * give) / room + 1)) * room;
}

/**
 * A place between `min` and `max` as it's shown: where the finger has it while that's in bounds,
 * and rubber past either end.
 */
export function banded(at: number, min: number, max: number, room: number, give = 0.55): number {
  if (at < min) return min + rubber(at - min, room, give);
  if (at > max) return max + rubber(at - max, room, give);
  return at;
}

/**
 * How much further something thrown at `speed` coasts before it stops, losing speed the way a
 * scrolling list does (`keep` of it each millisecond: at 0.998, a throw of 1 pixel a millisecond
 * goes 499 pixels).
 */
export function coast(speed: number, keep = 0.998): number {
  return (speed * keep) / (1 - keep);
}

/** Of the places it can rest, the one nearest to where it's heading: where it is, plus its coast. */
export function rest(at: number, speed: number, places: readonly number[]): number {
  const to = at + coast(speed);
  let best = places[0];
  for (const p of places) if (Math.abs(p - to) < Math.abs(best - to)) best = p;
  return best;
}

/**
 * Let go `at` pixels from home, with `span` pixels to the far end, going `speed` (toward the far
 * end above zero): does it leave? Thrown that way, yes, from anywhere; thrown back, no; put down or
 * carried slowly, it goes to whichever end it's heading nearer to.
 */
export function leaves(at: number, speed: number, span: number): boolean {
  if (span <= 0) return false;
  if (speed >= FLICK) return true;
  if (speed <= -FLICK) return false;
  return rest(at, speed, [0, span]) === span;
}

/**
 * A spring bringing something home (to 0) from `from`, let go at `speed`: where it is and how fast
 * it's going `t` milliseconds on. Critically damped: it carries the throw on, slows, and comes home
 * without swinging about (thrown hard toward home it passes it once, by a little). `response` is
 * its pace, the milliseconds a full swing would take undamped: it looks settled in about 0.8 of
 * that, whatever the distance.
 */
export function spring(from: number, speed: number, response: number): (t: number) => { at: number; speed: number } {
  const w = (2 * Math.PI) / Math.max(1, response);
  const b = speed + w * from;
  return (t) => {
    const e = Math.exp(-w * t);
    const x = from + b * t;
    return { at: x * e, speed: (b - w * x) * e };
  };
}

/** Is a spring home for all the eye can tell: within half a pixel, and not going anywhere? */
export const home = (s: { at: number; speed: number }) => Math.abs(s.at) < 0.5 && Math.abs(s.speed) < 0.02;

/**
 * The way out, in a fixed time: how far along (0 to 1) something is, `part` of the way through
 * that time (0 to 1), when it set off going `start` times the pace that would get it there evenly.
 * It leaves at the speed the finger left it at and eases to a stop at the end, never turning back.
 * (A cubic through both ends; `start` is kept between 0 and 3, past which it would overshoot.)
 */
export function glide(part: number, start: number): number {
  const u = Math.min(1, Math.max(0, part));
  const s = Math.min(3, Math.max(0, start));
  return s * u + (3 - 2 * s) * u * u + (s - 2) * u * u * u;
}

/**
 * How to leave over `span` pixels in at most `time` milliseconds when let go at `speed`: the time
 * to take and the `start` to give `glide`. A throw faster than the cubic can carry gets a shorter
 * time instead, so it's never slowed down on its way out.
 */
export function exit(span: number, speed: number, time: number): { time: number; start: number } {
  if (span <= 0 || time <= 0) return { time: 0, start: 0 };
  const start = (Math.max(0, speed) * time) / span;
  return start <= 3 ? { time, start } : { time: (3 * span) / speed, start: 3 };
}
