/**
 * 顶住了: what a phone on a forehead can tell. Numbers only, so that the test can drive it (tests/topoff.test.ts);
 * the sensors are in cup.ts. The push and the twist are weighed as 端稳了 does (party/spill/judge.ts).
 *
 * Water: level is however the phone lay when it had settled. So many degrees off that are dry (more once some has
 * gone); past them it runs, and the further over, the faster. The lean is smoothed over a sixth of a second, so a
 * footstep doesn't count, and only a real shake splashes.
 * Falling: a phone in the air weighs nothing, and walking never makes it that. Landing on its face, or hard after
 * a turn, is a fall as well.
 */
import { degreesApart } from "../sensors";
import { joltOf } from "../spill/judge";
import { GLASSES, type Glass } from "../../shared/topoff/rules";

export type Up = [number, number, number];
export type Reading = {
  t: number;
  /** which way is up, in the phone's axes */
  up: Up;
  /** m/s², gravity taken out; degrees a second */
  acc: number;
  rot: number;
  /** m/s², gravity and all: 9.8 on a table, 0 in the air. Null on a phone that doesn't say */
  weight: number | null;
};

const LEAN_MS = 160;
/** the share of a glass that runs out in a second, for each degree past dry */
export const POUR = 0.0085;
const STEEPER = 1.15;
/** a glass that has lost some may lean this much further, at most */
const EASIER = 9;
/** a shake this hard splashes: a brisk walk is about 1.6 */
export const SPLASH = 3.6;
const SPLASH_MS = 50;
const SPLASH_REST = 350;
/** no weight for this long is a fall, wherever it lands */
export const AIR = 3.2;
const AIR_LONG = 170;
const AIR_SHORT = 50;
const LAND_MS = 700;
const LAND = 22;
/** it lies on its side or its face */
const OVER = 82;
const OVER_MS = 260;

export const tiltOf = (up: Up) => degreesApart(up, [0, 0, 1]);

/** Which way is up, seen from a phone for which `level` counts as lying flat: the turn that lays `level` flat, done to `up`. */
export function seenFrom(level: Up, up: Up): Up {
  const [x, y, z] = level;
  const along = x * up[0] + y * up[1] + z * up[2];
  // (standing on its head from there: any way round will do)
  const k = (along + up[2]) / Math.max(1e-6, 1 + z);
  return [up[0] - x * k, up[1] - y * k, up[2] - (z + 1) * k + 2 * along];
}

/** Lying flat enough and still: then it may count down. Feed every reading; true while it lies well, `steady` ms of it. */
export function settling(need = 1400) {
  let since = -1;
  let last = -1;
  let sum: Up = [0, 0, 0];
  let ema = 0;
  return {
    feed(r: Reading): boolean {
      if (last >= 0 && r.t - last > 400) since = -1;
      const dt = last < 0 ? 16 : Math.max(1, Math.min(100, r.t - last));
      last = r.t;
      ema += (joltOf(r.acc, r.rot) - ema) * (1 - Math.exp(-dt / 90));
      const flat = tiltOf(r.up) < 28;
      // (once it lies still it takes more than a breath to undo it)
      if (!flat || ema > (since < 0 ? 0.55 : 0.95)) {
        since = -1;
        sum = [0, 0, 0];
        return false;
      }
      if (since < 0) since = r.t;
      sum = [sum[0] * 0.98 + r.up[0], sum[1] * 0.98 + r.up[1], sum[2] * 0.98 + r.up[2]];
      return r.t - since >= need;
    },
    /** how it lay, over the last second or so: from here on, that is level. Null while it hasn't lain well at all */
    level(): Up | null {
      const n = Math.hypot(...sum);
      return n ? [sum[0] / n, sum[1] / n, sum[2] / n] : null;
    },
  };
}

export type Fate = "drop" | "dry" | null;

export function glassJudge(kind: Glass, level: Up) {
  const { dry } = GLASSES[kind];
  let last = -1;
  let lean = 0;
  let left = 1;
  let running = 0;
  let jolt = 0;
  let splashed = -1e9;
  let air = -1;
  let flew = -1e9;
  let flewLong = 0;
  let over = -1;
  /** the last few seconds, for what was in it before the phone was taken down */
  const past: { t: number; left: number }[] = [];
  return {
    feed(r: Reading): Fate {
      if (last >= 0 && r.t - last > 400) {
        air = over = -1;
        jolt = 0;
      }
      const dt = last < 0 ? 16 : Math.max(1, Math.min(100, r.t - last));
      last = r.t;

      // in the air, and landing
      if (r.weight !== null) {
        if (r.weight < AIR) {
          if (air < 0) air = r.t;
          flewLong = r.t - air;
          if (flewLong >= AIR_LONG) return "drop";
          if (flewLong >= AIR_SHORT) flew = r.t;
        } else {
          air = -1;
          if (r.t - flew < LAND_MS && r.weight > LAND) return "drop";
        }
      }
      if (tiltOf(r.up) <= OVER) over = -1;
      else if (over < 0) over = r.t;
      else if (r.t - over >= OVER_MS) return "drop";

      lean += (degreesApart(r.up, level) - lean) * (1 - Math.exp(-dt / LEAN_MS));
      const off = lean - dry - EASIER * (1 - left);
      running = off > 0 ? POUR * off ** STEEPER : 0;
      left -= (running * dt) / 1000;

      jolt += (joltOf(r.acc, r.rot) - jolt) * (1 - Math.exp(-dt / SPLASH_MS));
      if (jolt > SPLASH && r.t - splashed > SPLASH_REST) {
        splashed = r.t;
        left -= Math.min(0.12, 0.03 * (jolt - SPLASH + 1));
      }
      past.push({ t: r.t, left });
      while (past.length > 2 && r.t - past[1].t > GRACE) past.shift();
      if (left <= 0.004) {
        left = 0;
        return "dry";
      }
      return null;
    },
    /** 1 as it was served, 0 empty */
    get left() {
      return left;
    },
    /** what was in it before a hand took it down: the last second and a half don't count */
    get home() {
      return Math.max(left, past[0]?.left ?? left);
    },
    /** 0 dry, 1 pouring */
    get danger() {
      return Math.max(0, Math.min(1, Math.max((lean / dry - 0.55) / 0.9, running * 4)));
    },
    /** glasses a second */
    get running() {
      return running;
    },
    get lean() {
      return lean;
    },
    get splashedAt() {
      return splashed;
    },
  };
}
export const GRACE = 1500;

/**
 * Fingers on the glass. The skin of a forehead reaches the screen from its edge, so a touch that starts there isn't
 * a hand; one in the middle is. The first tap is a warning; the second, or one held for half a second, is holding on.
 */
export const EDGE = 26;
export const HOLD = 500;
export function handJudge() {
  let warned = false;
  let since = -1;
  return {
    down(x: number, y: number, w: number, h: number, t: number): "warn" | "hand" | null {
      if (x < EDGE || y < EDGE || x > w - EDGE || y > h - EDGE) return null;
      since = t;
      if (warned) return "hand";
      warned = true;
      return "warn";
    },
    up() {
      since = -1;
    },
    /** true once a finger has stayed too long */
    held: (t: number) => since >= 0 && t - since >= HOLD,
  };
}
