/**
 * Is somebody walking? (Steve, 2026-12-24: 「不知道 motion 能不能识别到人在走路，我想弄个高难度的 lean
 * back 之后再往前走，像是真的过了那个杆子」.) The phone on their chest rises and falls a little with
 * every step, however low they are, and that is what this counts: `stepCounter` takes the motion
 * sensor's readings one by one and says which of them completes a step.
 *
 * What it can't tell is how far they went: a step on the spot is a step. (Nothing a web page gets to
 * read from a phone measures a metre or two.) So the game asks for steps, not for metres.
 *
 * The numbers come from people, not from a guess: the chest sensor of the MHEALTH recordings (Banos,
 * Garcia and Saez, CC BY 4.0, archive.ics.uci.edu/dataset/319), a minute of walking, standing, bending
 * and more from each of nine. Walking, it counts what the sensor on their ankle has (98 to 100 steps in
 * a hundred, whoever it is), and still does (99 to 105) when the same walk is played at half the speed,
 * its pushes a quarter as strong. Standing still it counts one in five minutes, and bending over and
 * back up one in a hundred times. tests/limbo-steps.test.ts has a few seconds of them. Nobody has recorded
 * people walking bent over backwards: that these numbers fit them too is for a real phone to say.
 */

export type V3 = readonly [number, number, number];
/** One reading: the push on the phone with the earth's pull in it and, from a phone that can tell the two apart, without (m/s²); `t` in ms. */
export type Push = { t: number; all: V3; own?: V3 | null };

/** (nothing at all, to the last digit, is a phone without a gyroscope saying that it can't tell) */
const told = (a: DeviceMotionEventAcceleration | null): V3 | null => (a && a.x !== null && a.y !== null && a.z !== null && (a.x || a.y || a.z) ? [a.x, a.y, a.z] : null);
/** What a phone's motion sensor has just said, as `stepCounter` takes it; null when that was nothing. */
export function pushOf(e: DeviceMotionEvent, t: number): Push | null {
  const all = told(e.accelerationIncludingGravity);
  return all && { t, all, own: told(e.acceleration) };
}

/** A step is a rise of the push along the pull, smoothed as below, of at least this much (m/s²)... */
export const STEP_RISE = 0.55;
/** ...and of at least this share of what the last ones were like: a strong step has an echo, and that isn't another... */
const STEP_SHARE = 0.4;
/** ...and not sooner than this after the last one: bent over backwards nobody does more than three and a half a second. */
const STEP_GAP_MS = 280;
/** What is slower than steps (a sway) and what is quicker (a shake) comes out: over so many seconds. */
const SLOW_S = 0.4;
const QUICK_S = 0.07;
/**
 * Leaning this much further back (degrees), or less far, within this long (ms) is the body bending, down to the
 * bar or up from it, and no step; and so is turning any way at all, but twice as much of it: swaying from side to
 * side is how anybody walks bent over backwards.
 */
const BEND_DEG = 12;
const TURN_DEG = 24;
const BEND_MS = 400;
/** Which way is down, from a phone that can't say: the pull averaged over so many seconds, for the push and (quicker) for the bending. */
const DOWN_S = 0.8;
const TURN_S = 0.2;

type M3 = [number, number, number];
const unit = (v: V3): M3 => {
  const n = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
};
const COS_TURN = Math.cos((TURN_DEG * Math.PI) / 180);
/** How far the phone lies back, from which way the pull goes (degrees; which sign it has is the phone's own affair). */
const lying = (way: M3) => (Math.asin(Math.max(-1, Math.min(1, way[2]))) * 180) / Math.PI;

/**
 * Counts steps. `add` takes every reading, and gives back true for the one that completes a step; `rise`
 * is how big a rise has to be just now (STEP_RISE). `calm` starts it afresh.
 */
export function stepCounter() {
  /** the pull as it is, for the push; and as it was lately, for the bending */
  let down: M3 | null = null;
  let facing: M3 = [0, 0, 0];
  let lately: { t: number; way: M3 }[] = [];
  let last = 0;
  /** how far apart the readings come (s): several can arrive at once when the page was busy, and they weren't taken at once */
  let apart = 0;
  let quick = 0;
  let slow = 0;
  /** the lowest it has been while waiting for a rise; the highest since, while waiting for it to fall */
  let turn = 0;
  let rising = true;
  let at = -1e9;
  /** what a step has been like lately */
  let usual = 0;
  return {
    add({ t, all, own }: Push, rise = STEP_RISE): boolean {
      const gap = Math.max(0, (t - last) / 1000);
      last = t;
      if (!down || gap > 1) {
        // (the first one, or the first in a long time)
        down = own ? [all[0] - own[0], all[1] - own[1], all[2] - own[2]] : [all[0], all[1], all[2]];
        facing = [...down];
        lately = [];
        apart = quick = slow = turn = usual = 0;
        rising = true;
        return false;
      }
      apart += (gap - apart) * (apart ? 0.08 : 1);
      const dt = Math.min(0.1, apart);
      if (own) {
        for (let i = 0; i < 3; i++) down[i] = all[i] - own[i];
        facing = down;
      } else {
        const k = 1 - Math.exp(-dt / DOWN_S);
        const q = 1 - Math.exp(-dt / TURN_S);
        for (let i = 0; i < 3; i++) {
          down[i] += (all[i] - down[i]) * k;
          facing[i] += (all[i] - facing[i]) * q;
        }
      }
      const way = unit(facing);
      lately.push({ t, way });
      while (t - lately[0].t > BEND_MS) lately.shift();
      const was = lately[0].way;
      const bending = Math.abs(lying(way) - lying(was)) > BEND_DEG || way[0] * was[0] + way[1] * was[1] + way[2] * was[2] < COS_TURN;
      // (up and down is along the pull, whichever way the phone hangs, and whichever sign it gives the two)
      const d = unit(down);
      let push = 0;
      for (let i = 0; i < 3; i++) push += (own ? own[i] : all[i] - down[i]) * d[i];
      quick += (push - quick) * (1 - Math.exp(-dt / QUICK_S));
      slow += (push - slow) * (1 - Math.exp(-dt / SLOW_S));
      const s = quick - slow;
      usual *= Math.exp(-dt / 3);
      const need = Math.max(rise, usual * STEP_SHARE);
      if (!rising) {
        if (s > turn) {
          usual += s - turn;
          turn = s;
        }
        if (turn - s > need * 0.7) {
          rising = true;
          turn = s;
        }
        return false;
      }
      turn = Math.min(turn, s);
      if (s - turn <= need) return false;
      const from = turn;
      rising = false;
      turn = s;
      if (bending || t - at < STEP_GAP_MS) return false;
      at = t;
      usual = Math.max(usual, s - from);
      return true;
    },
    /** What went before doesn't count: they have only just got to where steps do. */
    calm() {
      rising = true;
      turn = quick - slow;
    },
  };
}
