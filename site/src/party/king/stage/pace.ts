/**
 * 国王游戏 · is this screen keeping up? Told how long each picture took to come, it says when the court has to be
 * drawn less sharp, and how much too slow it is: a TV that manages five pictures a second says so within two
 * seconds, not twenty.
 */

/** too slow by a little, by a lot, or hopelessly */
export type Behind = "some" | "much" | "far";

/** pictures this far apart on average (ms), at sixty a second and at thirty */
const LIMITS = { full: { some: 25, much: 40, far: 62 }, half: { some: 42, much: 55, far: 75 } } as const;
/** a gap like this alone says nothing: a sheet opening, another app in front. The next one in a row counts */
const GAP = 110;
/** so many pictures are looked at, or this long (ms) and at least a few, whichever comes first */
const LOOK = { frames: 45, ms: 1500, least: 4 };
/** left out first: a new court (or a new sharpness) gets its things together */
const FIRST = { frames: 40, ms: 900 };
const AGAIN = { frames: 20, ms: 400 };

export function makePace(half = false) {
  const limit = LIMITS[half ? "half" : "full"];
  let settle = { ...FIRST };
  let sum = 0;
  let n = 0;
  let gap = false;
  return {
    /** the page was away, or it's drawing slowly on purpose: nothing to judge by */
    rest() {
      sum = 0;
      n = 0;
      gap = false;
    },
    /** it's drawn differently from here on: a moment to settle */
    changed() {
      settle = { ...AGAIN };
      sum = 0;
      n = 0;
    },
    /** this picture came `ms` after the last one */
    took(ms: number): Behind | null {
      const alone = ms > GAP && !gap;
      gap = ms > GAP;
      if (alone) return null;
      if (settle.frames > 0 && settle.ms > 0) {
        settle.frames -= 1;
        settle.ms -= ms;
        return null;
      }
      sum += ms;
      n += 1;
      if (n < LOOK.frames && (sum < LOOK.ms || n < LOOK.least)) return null;
      const mean = sum / n;
      sum = 0;
      n = 0;
      return mean > limit.far ? "far" : mean > limit.much ? "much" : mean > limit.some ? "some" : null;
    },
  };
}
