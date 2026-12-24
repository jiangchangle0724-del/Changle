/**
 * 端稳了: how a phone knows its bowl has spilled. Numbers only, so that the test can drive it
 * (tests/spill.test.ts); the sensor is in useBowl.ts.
 *
 * A reading's jolt adds the push (acceleration without gravity) and the twist together. It is smoothed over
 * 50 ms, what this phone reads lying still is taken off, and it has to stay over the music's bar for 80 ms:
 * a single wild reading is not a spill. Walking with the phone flat in the hand pushes it by about
 * 1 m/s², and an elbow in the ribs by ten.
 * Tipped over far enough, a bowl empties too, however gently: so nobody plays with the phone in a pocket.
 */
import { EASE_MS, fullness, type Gear } from "../../shared/spill/rules";

const PUSH = 2.5;
const TWIST = 150;
export const BAR: Record<Gear, number> = { slow: 1, fast: 2.7 };
/** how much lower the bars are once the bowl is brim-full */
const FULL = 0.45;
const SMOOTH_MS = 50;
export const HOLD_MS = 80;
/** past this many degrees from flat it pours out, after this long */
export const TIP = 58;
const TIP_MS = 250;
/** no phone's own noise is worth more than this much of a jolt */
const MOST_NOISE = 0.45;

export const joltOf = (acc: number, rot: number) => acc / PUSH + rot / TWIST;

/** The bar at this moment of the round. `since`: ms since the gear changed. */
export function barAt(gear: Gear, since: number, ms: number) {
  const eased = gear === "slow" && ms > since && since < EASE_MS ? BAR.fast + (BAR.slow - BAR.fast) * (since / EASE_MS) ** 2 : BAR[gear];
  return eased * (1 - FULL * fullness(ms));
}

/** The three seconds of holding still: this phone's noise, and whether it was held still at all. */
export function calibration() {
  const seen: number[] = [];
  return {
    feed(jolt: number) {
      if (Number.isFinite(jolt)) seen.push(jolt);
    },
    get heard() {
      return seen.length;
    },
    /** the middle reading: a jump during the three seconds doesn't make a phone deaf */
    noise() {
      if (!seen.length) return 0;
      const s = [...seen].sort((a, b) => a - b);
      return Math.min(MOST_NOISE, s[s.length >> 1]);
    },
  };
}

export function bowlJudge(noise: number) {
  let ema = 0;
  let last = -1;
  let over = -1;
  let tipped = -1;
  return {
    /** Feed every reading; true once it has spilled. `tilt`: degrees from lying flat. */
    feed(jolt: number, tilt: number, t: number, bar: number): boolean {
      // (a gap: the page was away, what came before is not part of this)
      if (last >= 0 && t - last > 400) {
        ema = 0;
        over = tipped = -1;
      }
      const dt = last < 0 ? 16 : Math.max(1, Math.min(100, t - last));
      last = t;
      ema += (Math.max(0, jolt - noise) - ema) * (1 - Math.exp(-dt / SMOOTH_MS));
      if (ema <= bar) over = -1;
      else if (over < 0) over = t;
      if (tilt <= TIP) tipped = -1;
      else if (tipped < 0) tipped = t;
      return (over >= 0 && t - over >= HOLD_MS) || (tipped >= 0 && t - tipped >= TIP_MS);
    },
    get jolt() {
      return ema;
    },
  };
}
