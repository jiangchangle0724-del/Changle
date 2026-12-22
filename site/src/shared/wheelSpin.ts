/**
 * 命运转盘 · how the wheel turns: a heavy disc on a bearing, a peg between every two slices, and a
 * springy flapper at the top that every peg has to push past. It slows on the bearing and loses a
 * little on each peg; at the end there isn't enough left for one more, the flapper pushes back, the
 * wheel rocks and rests. Nobody picks the slice: where it stops is worked out from how hard it was
 * flung, all at once when the hand lets go, so the picture, the clicks and every other phone at the
 * table play the same turn.
 *
 * Angles are degrees, clockwise. The flapper is at 0, the top. Only + - * / and square roots are used
 * on the way (every browser gives the same digits for those), so one fling is one landing on every
 * phone, on the big screen, and in the rooms server, which works out for itself where it stopped
 * (shared/engine/games/wheel.ts). No DOM here: tests/wheel.test.ts runs it as it is.
 */

/** Where the slices are on the disc, clockwise from the middle of the first one. */
export type Ring = {
  /** each slice's middle */
  mid: number[];
  /** how wide each one is */
  wide: number[];
  /** the peg after each slice: between it and the next one round */
  peg: number[];
};

/** Slices of these sizes round the disc (all 1: the same width each). The first one's middle is at 0. */
export function ringOf(sizes: readonly number[]): Ring {
  const n = Math.max(1, sizes.length);
  const list = sizes.length ? sizes : [1];
  const sum = list.reduce((a, b) => a + b, 0) || n;
  const wide = list.map((s) => (s / sum) * 360);
  const mid: number[] = [];
  const peg: number[] = [];
  let a = -wide[0] / 2;
  for (const w of wide) {
    mid.push(a + w / 2);
    a += w;
    peg.push(a);
  }
  return { mid, wide, peg };
}

export const mod = (n: number, m: number) => ((n % m) + m) % m;
/** the same angle, -180 to 180 */
export const near = (a: number) => mod(a + 180, 360) - 180;

/** Which slice is under the flapper when the disc has turned this far. */
export function under(ring: Ring, turned: number): number {
  const u = mod(-turned - (ring.mid[0] - ring.wide[0] / 2), 360);
  let edge = 0;
  for (let i = 0; i < ring.wide.length; i++) {
    edge += ring.wide[i];
    if (u < edge) return i;
  }
  return ring.wide.length - 1;
}

/** How the disc is made. Times are seconds, angles degrees. */
export type Feel = {
  /** the bearing: a steady drag, and one that grows with speed */
  drag: number;
  air: number;
  /** the flapper: how stiff, per degree it is bent */
  spring: number;
  /** a peg meets the flapper this far before the top, and slips past this far after it */
  meet: number;
  slip: number;
  /** what the flapper takes out of a rocking wheel */
  rub: number;
};

export const DISC: Feel = { drag: 21, air: 0.62, spring: 21, meet: 3.4, slip: 1.2, rub: 2.6 };

/** One click of a peg past the flapper: when (s), which slice came up, how fast the disc was going (deg/s). */
export type Click = { t: number; i: number; v: number };

/** A turn worked out to its end. */
export type Turn = {
  from: number;
  /** how hard it was flung (deg/s) */
  speed: number;
  to: number;
  /** how long until it stands still (s) */
  time: number;
  /** the slice it stops on */
  index: number;
  clicks: Click[];
  /** where the disc is, how fast it goes and how far the flapper is bent (deg), `t` seconds in */
  at(t: number): { turned: number; speed: number; bend: number };
};

const STEP = 1 / 960;
/** one kept position every so many steps (1/120 s) */
const KEEP = 8;
/** a turn is over by then, whatever happens */
const LONGEST = 12;

/** Fling the disc from `from` at `speed` (deg/s, clockwise is positive) and see it through. */
export function turn(ring: Ring, from: number, speed: number, feel: Feel = DISC): Turn {
  const { drag, air, spring, meet, slip, rub } = feel;
  const pegs = ring.peg;
  const n = pegs.length;
  // one slice has nothing to click past
  const many = n > 1;
  let a = from;
  let v = speed;
  let t = 0;
  // the peg the flapper is bent round, and which way it is being pushed (0: hanging free)
  let held = -1;
  let side = 0;
  const kept: number[] = [];
  const bends: number[] = [];
  const speeds: number[] = [];
  const clicks: Click[] = [];
  const bend = () => (side ? near(pegs[held] + a) + side * meet : 0);
  // set down with a peg already leaning on the flapper (it stopped that way last time)
  if (many)
    for (let i = 0; i < n; i++) {
      const r = near(pegs[i] + a);
      if (r > -meet && r < meet) {
        held = i;
        side = r < 0 ? 1 : -1;
        break;
      }
    }
  let k = 0;
  for (;;) {
    if (k % KEEP === 0) {
      kept.push(a);
      bends.push(bend());
      speeds.push(v);
    }
    const push = side ? -spring * bend() : 0;
    const way = v > 0 ? 1 : v < 0 ? -1 : 0;
    const slow = drag + air * way * v + (side ? rub * way * v : 0);
    let next = v + push * STEP;
    // friction can stop it, never turn it round
    const cut = slow * STEP;
    next = next > cut ? next - cut : next < -cut ? next + cut : 0;
    if (next === 0 && way === 0) break;
    v = next;
    const was = a;
    a += v * STEP;
    k++;
    t = k * STEP;
    if (many) {
      if (side) {
        const r = near(pegs[held] + a);
        if (side * r >= slip) {
          // past it: the flapper snaps back, and what bent it is gone
          clicks.push({ t, i: under(ring, a), v: v < 0 ? -v : v });
          held = -1;
          side = 0;
        } else if (side * r < -meet) {
          held = -1;
          side = 0;
        }
      }
      if (!side) {
        // the next peg to reach the flapper, coming the way the disc turns
        const w = v > 0 ? 1 : -1;
        for (let i = 0; i < n; i++) {
          const r1 = near(pegs[i] + a);
          const r0 = r1 - (a - was);
          if (w * r0 < -meet && w * r1 >= -meet && w * r1 < 90) {
            if (w * r1 >= slip) {
              // so fast that it was met and passed in one step
              const lost = spring * (meet + slip) * (meet + slip);
              const e = v * v - lost;
              v = e > 0 ? w * Math.sqrt(e) : 0;
              clicks.push({ t, i: under(ring, a), v: v < 0 ? -v : v });
            } else {
              held = i;
              side = w;
            }
            break;
          }
        }
      }
    }
    if (t >= LONGEST) break;
  }
  kept.push(a);
  bends.push(bend());
  speeds.push(0);
  const last = kept.length - 1;
  const gap = STEP * KEEP;
  const time = t;
  return {
    from,
    speed,
    to: a,
    time,
    index: under(ring, a),
    clicks,
    at(s) {
      if (s <= 0) return { turned: from, speed, bend: bends[0] };
      if (s >= time) return { turned: a, speed: 0, bend: bends[last] };
      const f = s / gap;
      const i = Math.min(last - 1, Math.floor(f));
      // the last kept position is where it stopped, which isn't a whole gap after the one before
      const span = i === last - 1 ? time - i * gap || gap : gap;
      const p = Math.min(1, (s - i * gap) / span);
      return { turned: kept[i] + (kept[i + 1] - kept[i]) * p, speed: speeds[i] + (speeds[i + 1] - speeds[i]) * p, bend: bends[i] + (bends[i + 1] - bends[i]) * p };
    },
  };
}

/** Less than this and the hand only nudged the wheel: a nudge decides nothing. */
export const MIN_TRAVEL = 270;

/** The disc takes this long to turn over to its other side, with a breath before it spins again (ms). */
export const TURN_OVER = 1050;
/** How long the wheel shows what it stopped on before what it means begins (ms). */
export const SHOW = 1250;

/**
 * A speed that stops on slice `index` when the disc starts from `from`: for a phone that says where
 * its wheel stopped and not how hard it was flung (one still on an older page). `rand` is 0 to 1.
 */
export function speedTo(ring: Ring, from: number, index: number, rand: () => number): number {
  let speed = 0;
  for (let i = 0; i < 400; i++) {
    speed = 1100 + 700 * rand();
    if (turn(ring, from, speed).index === index) return speed;
  }
  return speed;
}
