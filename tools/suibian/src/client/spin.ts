// The tie's turn, apart from the drawing so it can be tested: where the lazy Susan is, `k` of the way
// through (0 to 1), so that plate `to` of `n` is in front when it stops. The same on every phone.

/** Whole turns before it stops. */
const TURNS = 3;
/** How it dies down: fast at first, then a last stretch slow enough to hope through. */
const SLOWING = 3;

export function spinAngle(k: number, to: number, n: number): number {
  const stop = -(360 / n) * to - 360 * TURNS;
  const left = 1 - Math.max(0, Math.min(1, k));
  return stop * (1 - left ** SLOWING);
}
