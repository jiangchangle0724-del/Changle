/**
 * How a lean is judged against a bar, in the small (parts.tsx does the measuring, coach.ts the
 * talking). Two things every tilt game learns the hard way, here in one place:
 *
 * - Hysteresis. A body at a deep lean shakes, and the sensor reads the shake. A bar reached is a
 *   bar reached: once at it, you're still at it until you come back up HYST_DEG past it, so a
 *   wobble on the line doesn't flip "there" and "not there" twenty times a second (and the coach
 *   doesn't say so each time).
 * - The hold fills and drains. A hold used to start again from nothing the instant the lean dipped
 *   under the bar; now it drains, DRAIN times as fast as it fills, so a dip costs a moment, not the
 *   whole hold, while standing up still empties it in no time. Hold steady (稳住) keeps its own rule:
 *   there a wobble starting the hold again is the game.
 *
 * And two things about the body the phone is on (Steve said yes to both on 2026-12-12):
 *
 * - Standing straight isn't zero. A chest slopes, more on one person than the next, so the phone on
 *   it reads a lean before anyone leans: five degrees on one, eighteen on another, who is then all
 *   but under the first bar standing still. The count-in is when everyone stands with the phone in
 *   place, so it is read too (`standingWatch`), and a lean is measured from there (`leanFrom`).
 * - Further is not better. Getting under the bar is leaning as far as it asks, not as far as you
 *   can: FALL_DEG past it is past the point of balance, and stay there and you go over backwards
 *   (`fallLine`, `pastAfter`), as in Mario Party's limbo. It makes a pass a matter of control.
 */

/** Once at the bar, this far back up still counts. */
export const HYST_DEG = 2;
/** Away from the bar, the hold drains this many times as fast as it fills. */
export const DRAIN = 2;

const clamp01 = (u: number) => Math.max(0, Math.min(1, u));

/** Moving bar: accumulate degrees × time and measured time; a tick with no reading counts as neither. */
export function followGapAfter(was: { sum: number; ms: number }, lean: number | undefined, at: number, dt: number) {
  if (lean === undefined || dt <= 0) return was;
  return { sum: was.sum + Math.abs(lean - at) * dt, ms: was.ms + dt };
}

/**
 * A bar at 90, the phone flat, is reached from here: the reading stops at 90, so nobody can lean
 * past that bar to be sure of it, and a phone lying a hair short of level would show 90° on the
 * gauge and never count. At that one bar, what the gauge shows is what counts.
 */
export const FLAT_REACH = 89.5;

/** At the bar? Reached at `target` (FLAT_REACH for a bar at 90); once there, left only under `target - HYST_DEG`. */
export const atBar = (was: boolean, lean: number, target: number) => (was ? lean >= target - HYST_DEG : lean >= Math.min(target, FLAT_REACH));

/** Tilted enough to the side asked for (right is positive, 0 asks for nothing)? Reached at `want`; once there, left only HYST_DEG back toward straight. */
export function atSide(was: boolean, side: number, want: number) {
  if (want === 0) return true;
  const give = was ? HYST_DEG : 0;
  return want > 0 ? side >= want - give : side <= want + give;
}

/** The hold's progress (0 to 1) after `dt` ms: filling at the bar, draining DRAIN times as fast away from it. */
export const holdAfter = (h: number, at: boolean, dt: number, holdMs: number) => clamp01(h + ((at ? dt : -DRAIN * dt) / Math.max(1, holdMs)));

// ---- standing straight

/** Standing straight may read this much (degrees of lean) and be left alone: that much slope is anyone's chest. */
export const STAND_FREE = 10;
/** The most a standing reading is taken to be, so never more than STAND_MOST - STAND_FREE comes off anyone's lean. */
export const STAND_MOST = 20;
/** A steady reading over this isn't someone standing straight (the phone is still in a hand, or they're leaning already): not taken. */
const STAND_LIMIT = 25;
/** Standing is a reading that stays within STEADY_DEG for STEADY_MS. */
const STEADY_MS = 400;
const STEADY_DEG = 3;
/**
 * Tipped forward more than this past upright (the phone's top toward the floor, deviceorientation's
 * beta over 90 + BOW_DEG) is a bow. A bow reads 0° of lean, and as the lowest steady reading it would
 * count as standing straight for the rest of the game and take nothing off: one bow in a count-in, and
 * a sloping chest kept its head start. (DeepSeek's second opinion, 2026-12-12.)
 */
export const BOW_DEG = 3;

/**
 * The lean that counts, for a phone that reads `standing` on its player standing straight (0 when
 * that isn't known). Up to STAND_FREE of standing lean stays as it is. Past that, standing straight
 * counts as STAND_FREE and flat is still flat (90: the bar on the floor has to stay reachable), with
 * everything between spread evenly; bending forward of standing shrinks to nothing the same way.
 */
export function leanFrom(raw: number, standing: number) {
  const s = Math.min(STAND_MOST, standing);
  if (!(s > STAND_FREE)) return raw;
  return raw <= s ? (raw * STAND_FREE) / s : STAND_FREE + ((raw - s) * (90 - STAND_FREE)) / (90 - s);
}

/**
 * Watches the readings of a count-in for someone standing still. `add` takes each reading (the lean,
 * the time in ms, and whether the phone is bowed forward: see BOW_DEG) and gives back the lean of the
 * steady stretch that reading completes, or null when the last STEADY_MS weren't steady (or were too
 * far back to be standing). A bow is never standing, and a stretch starts again after it.
 */
export function standingWatch() {
  const win: { t: number; lean: number }[] = [];
  return {
    add(lean: number, t: number, bowed = false): number | null {
      if (bowed) {
        win.length = 0;
        return null;
      }
      win.push({ t, lean });
      while (t - win[0].t > STEADY_MS) win.shift();
      // (a whole window's worth: the readings come every 50 ms or so, so the oldest left is nearly STEADY_MS old)
      if (win.length < 4 || t - win[0].t < STEADY_MS - 100) return null;
      let lo = Infinity;
      let hi = -Infinity;
      let sum = 0;
      for (const w of win) {
        lo = Math.min(lo, w.lean);
        hi = Math.max(hi, w.lean);
        sum += w.lean;
      }
      const mean = sum / win.length;
      return hi - lo <= STEADY_DEG && mean <= STAND_LIMIT ? mean : null;
    },
  };
}

/**
 * What a player reads standing straight, from what was known (`was`, undefined for nothing yet) and
 * one more steady stretch: the lowest of them. Someone who is already leaning a little in one
 * count-in (or still has the phone in a hand) reads high that once; the lowest is them standing.
 * (Bowing in a count-in reads lower still and so gets nothing taken off: that is only what everyone
 * had before there was any of this.)
 */
export const standingOf = (was: number | undefined, steady: number) => (was === undefined ? steady : Math.min(was, steady));

// ---- leaning too far

/** This far past the bar is too far... */
export const FALL_DEG = 20;
/** ...once you've been there this long (a swing past and straight back isn't a fall, and the reading runs a little late). */
export const FALL_MS = 350;
/**
 * The coach starts calling you back up this far past the bar (six degrees short of the fall line:
 * at ten, someone holding a comfortable lean a little past the bar, as anyone would, was nagged).
 */
export const FALL_WARN_DEG = 14;

/** Where this bar's fall line is (degrees of lean), or null when it has none: the reading stops at 90, so a bar within FALL_DEG of flat can't be overshot. */
export const fallLine = (target: number) => (target + FALL_DEG < 90 ? target + FALL_DEG : null);

/** How long (ms) the lean has been past the fall line, `dt` ms on: it counts up past the line and back down twice as fast this side of it. FALL_MS is a fall. */
export function pastAfter(ms: number, lean: number, target: number, dt: number) {
  const line = fallLine(target);
  if (line === null) return 0;
  return Math.max(0, lean > line ? ms + dt : ms - 2 * dt);
}

/** How near falling: 0 up to FALL_WARN_DEG past the bar, 1 at the fall line. */
export function nearFall(lean: number, target: number) {
  return fallLine(target) === null ? 0 : clamp01((lean - target - FALL_WARN_DEG) / (FALL_DEG - FALL_WARN_DEG));
}
