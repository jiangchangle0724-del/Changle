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

// ---- walking under it

/**
 * Walking under (走过去): they lean to the bar's angle, and then walk. A body bobs as it walks, a few
 * degrees every step, and nobody walks lower than they can lean, so from there on this much higher will
 * do. Once they have taken a step they are under the bar, and coming up further than that is up in it...
 */
export const WALK_GIVE = 8;
/** ...and up in the bar is up in it for this long (ms). */
export const WALK_HIT_MS = 350;
/** The coach calls them back down from this far over the bar's angle. */
export const WALK_WARN = 3;
/** The swing down to the bar isn't a step: they count from this long (ms) after getting there. */
export const WALK_SETTLE_MS = 250;
/**
 * Some people walk so softly that the phone hardly feels it. The longer they have been down there without
 * a step (ms), the less of one will do: from what steps.ts asks for down to nearly half of it.
 */
const SOFT_FROM_MS = 2500;
const SOFT_TILL_MS = 6000;
export const riseFor = (rise: number, waited: number) => rise * (1 - 0.45 * clamp01((waited - SOFT_FROM_MS) / (SOFT_TILL_MS - SOFT_FROM_MS)));

/** Low enough to walk? Reached at the bar's angle, as any bar is; once there, left only WALK_GIVE above it. */
export const underBar = (was: boolean, lean: number, target: number) => (was ? lean >= target - WALK_GIVE : atBar(false, lean, target));

/** How long (ms) somebody walking under has been up in the bar, `dt` ms on: it counts up in it and back down twice as fast below. WALK_HIT_MS knocks it down. */
export const hitAfter = (ms: number, lean: number, target: number, dt: number) => Math.max(0, lean < target - WALK_GIVE ? ms + dt : ms - 2 * dt);

/** How near hitting it: 0 down to WALK_WARN over the bar's angle, 1 in the bar. */
export const nearHit = (lean: number, target: number) => clamp01((target - lean - WALK_WARN) / (WALK_GIVE - WALK_WARN));

// ---- the phone going onto the chest

/**
 * Nobody can press "ready" and then turn the phone round onto their chest in the two seconds before
 * the count ends, with a drink in the other hand (Steve, 2026-12-21: 「使用简单轻松易懂」). The phone
 * can tell by itself: it was being read, its screen toward a face and tipped up to it, and then it was
 * turned to face the other way, stood upright and held still. That is a phone on a chest, or one being
 * shown to somebody; the count-in that follows is given up the moment it's turned back.
 *
 * It takes the compass part of the readings (alpha) as well: only how far it turned counts, never where
 * north is, so a phone whose compass is off does as well. A phone that doesn't give one has the button.
 */

const RAD = Math.PI / 180;
/** Being read: the screen tipped up at least this far, for this long, facing the same way to within this much. */
const READ_TIP = 24;
const READ_MS = 220;
const READ_WANDER = 28;
/** On the chest: upright within this much, the screen tipped up no more than a chest slopes, and turned at least this far from where it was read... */
const CHEST_TIP = 27;
const CHEST_BOW = -16;
const CHEST_TURN = 105;
/** ...held still (within this many degrees) this long, no more than this long after it was last read. */
export const CHEST_MS = 650;
const CHEST_STILL = 5;
const READ_KEPT_MS = 9000;
/** Off it again: turned back this far, or tipped this much, for this long. */
const OFF_TURN = 65;
const OFF_TIP = 46;
const OFF_MS = 260;

export type Held = { /** which way the screen faces along the ground (degrees, from wherever this phone counts), null when it faces straight up */ heading: number | null; /** how far up the screen faces (90: lying flat) */ tip: number; /** how upright the phone stands (1: straight up, 0: on its side, -1: upside down) */ upright: number; /** the way the screen faces, in the room */ facing: [number, number, number] };

/** How a phone is held, from its three angles (degrees): where its screen faces, worked out from the whole turn, because near upright the angles themselves jump about. */
export function heldAt(alpha: number, beta: number, gamma: number): Held {
  const [a, b, g] = [alpha * RAD, beta * RAD, gamma * RAD];
  const x = Math.cos(a) * Math.sin(g) + Math.sin(a) * Math.sin(b) * Math.cos(g);
  const y = Math.sin(a) * Math.sin(g) - Math.cos(a) * Math.sin(b) * Math.cos(g);
  const z = Math.cos(b) * Math.cos(g);
  const flat = Math.hypot(x, y);
  return { heading: flat < 0.2 ? null : Math.atan2(y, x) / RAD, tip: Math.asin(Math.max(-1, Math.min(1, z))) / RAD, upright: Math.sin(b), facing: [x, y, z] };
}

/** Standing on its end, either one: turned round over its top it lands on the chest upside down, and does as well (sensors.ts, `wayUp`). */
const stands = (h: Held) => Math.abs(h.upright) >= 0.84;

const between = (a: number, b: number) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);
const apart = (a: [number, number, number], b: [number, number, number]) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) / RAD;

/**
 * Watches for a phone being turned round onto a chest. `add` takes every reading and its time (ms) and
 * says how it stands: `on` 0 to 1 while it's held there (1: it's on), `off` true once it has left again
 * after being on. `again` forgets it all, for the next person.
 */
export function chestWatch() {
  /** the way it faces now while it's tipped up to someone, since when; and the last way it did that for a moment: how it was read */
  let facing: { heading: number; from: number } | null = null;
  let read: { heading: number; at: number } | null = null;
  let still: { at: number; facing: [number, number, number] } | null = null;
  let there: { heading: number } | null = null;
  let gone = 0;
  return {
    add(h: Held, t: number): { on: number; off: boolean } {
      if (there) {
        const left = h.tip > OFF_TIP || (h.heading !== null && between(h.heading, there.heading) > OFF_TURN);
        if (!left) gone = 0;
        else if (!gone) gone = t;
        else if (t - gone >= OFF_MS) {
          there = null;
          still = null;
          gone = 0;
          return { on: 0, off: true };
        }
        return { on: 1, off: false };
      }
      if (h.heading !== null && h.tip >= READ_TIP && h.upright > 0.12) {
        // (on the way round it faces every way for an instant, and that isn't reading it)
        if (!facing || between(facing.heading, h.heading) > READ_WANDER) facing = { heading: h.heading, from: t };
        if (t - facing.from >= READ_MS) read = { heading: facing.heading, at: t };
        still = null;
        return { on: 0, off: false };
      }
      facing = null;
      const chest = h.heading !== null && h.tip <= CHEST_TIP && h.tip >= CHEST_BOW && stands(h);
      const turned = !!read && t - read.at < READ_KEPT_MS && h.heading !== null && between(read.heading, h.heading) >= CHEST_TURN;
      if (!chest || !turned) {
        still = null;
        return { on: 0, off: false };
      }
      if (!still || apart(still.facing, h.facing) > CHEST_STILL) still = { at: t, facing: h.facing };
      const on = Math.min(1, (t - still.at) / CHEST_MS);
      if (on >= 1) there = { heading: h.heading! };
      return { on, off: false };
    },
    /** It is on a chest, facing this way (told, not worked out). */
    put(heading: number) {
      facing = read = still = null;
      there = { heading };
      gone = 0;
    },
    again() {
      facing = read = still = there = null;
      gone = 0;
    },
  };
}

/** The phone left the last player's chest: turned away from it this long. */
const AWAY_MS = 150;
/** Somebody playing alone never takes it off: standing straight again this long, they're ready for the next bar. */
const SAME_MS = 1500;

/**
 * `chestWatch` for a phone that goes from hand to hand. When a turn ends the phone is still on that
 * player's chest, and coming up from a lean it looks like being read (tipped up, held), so nothing
 * counts until it has turned away from the way it faced there: somebody has taken it (`taken`, once).
 * `played` says how it is held as a turn begins (on that player's chest), `over` that the turn has ended
 * (and gives back whether that chest is one it can be taken off: false when nobody knows how it faced).
 * With `same` it is the same player's turn again: standing straight and still with it on is enough.
 */
export function handover() {
  const watch = chestWatch();
  let home: number | null = null;
  let waiting = false;
  let away = 0;
  let still: { at: number; facing: [number, number, number] } | null = null;
  return {
    played(h: Held) {
      if (h.heading !== null) home = h.heading;
    },
    over(): boolean {
      watch.again();
      waiting = home !== null;
      away = 0;
      still = null;
      return waiting;
    },
    add(h: Held, t: number, same = false): { on: number; off: boolean; taken?: true } {
      if (!waiting) return watch.add(h, t);
      if (h.heading !== null && between(h.heading, home!) > OFF_TURN) {
        away ||= t;
        if (t - away < AWAY_MS) return { on: 0, off: false };
        waiting = false;
        watch.again();
        return { on: 0, off: false, taken: true };
      }
      away = 0;
      if (!same || h.heading === null || h.tip > CHEST_TIP || h.tip < CHEST_BOW || !stands(h)) {
        still = null;
        return { on: 0, off: false };
      }
      if (!still || apart(still.facing, h.facing) > CHEST_STILL) still = { at: t, facing: h.facing };
      const on = Math.min(1, (t - still.at) / SAME_MS);
      if (on >= 1) {
        waiting = false;
        watch.put(h.heading);
      }
      return { on, off: false };
    },
    again() {
      watch.again();
      home = null;
      waiting = false;
    },
  };
}
