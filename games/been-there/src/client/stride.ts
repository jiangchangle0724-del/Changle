/** A walk published by the board. Start is in performance.now() ms, per in ms per space. It goes along the ring
 * beside the spaces (`mid`, board units from the middle); where it ends, among the others there, is `fan`
 * degrees on from its last space's middle and `ring` from the board's. */
export interface Walk {
  from: number;
  delta: number;
  start: number;
  per: number;
  mid: number;
  fan: number;
  ring: number;
}

/** Over this many spaces one steps from where it stood among the others onto its line, and at the end aside to
 * its place: in less it would go back for a moment, against the way it walks. */
const ASIDE = 2;

/**
 * Where a walk's line is, `done` spaces along: on its ring, and over its last spaces aside to where it will
 * stand there (`near`: how much of that is done, 0 to 1). `left`: how much is left of the way onto the line
 * from where it stood.
 */
export function lineAt({ delta, mid, fan, ring }: Pick<Walk, "delta" | "mid" | "fan" | "ring">, done: number): { fan: number; ring: number; near: number; left: number } {
  const steps = Math.abs(delta);
  const over = Math.max(1, Math.min(ASIDE, steps));
  const smooth = (x: number) => {
    const p = Math.max(0, Math.min(1, x));
    return p * p * (3 - 2 * p);
  };
  const near = smooth((done - steps + over) / over);
  return { fan: fan * near, ring: mid + (ring - mid) * near, near, left: 1 - smooth(done / over) };
}

/**
 * How far along a walk of `steps` spaces a traveler on foot is, `k` spaces' time into it (both in
 * spaces). The 2D token hops from space to space, easing into each one; a person walking doesn't stop
 * at every space, and done that way stopped and started nearly seven times a second. This is one
 * stride for the whole walk: speeding up over the first space's time at most, an even pace, slowing
 * into the last. It leaves and arrives when the hops do.
 */
export function stride(k: number, steps: number): number {
  if (!(steps > 0)) return 0;
  const x = Math.max(0, Math.min(k, steps));
  // (the time, in spaces, it speeds up for and slows down for; a walk of one space is all of both)
  const a = Math.min(1, steps / 2);
  const v = steps / (steps - a);
  if (x < a) return (v * x * x) / (2 * a);
  if (x > steps - a) return steps - (v * (steps - x) * (steps - x)) / (2 * a);
  return v * (x - a / 2);
}

/** When (in spaces' time) a walk of `steps` spaces is `s` spaces along: `stride` the other way round. */
export function when(s: number, steps: number): number {
  if (!(steps > 0)) return 0;
  const x = Math.max(0, Math.min(s, steps));
  const a = Math.min(1, steps / 2);
  const v = steps / (steps - a);
  if (x < (v * a) / 2) return Math.sqrt((2 * a * x) / v);
  if (steps - x < (v * a) / 2) return steps - Math.sqrt((2 * a * (steps - x)) / v);
  return x / v + a / 2;
}

/**
 * A toy goes from space to space in bounds, one to a space: which one it is in `k` spaces' time into a
 * walk of `steps` (counted from 0), and how far through it by the clock (0 its feet on the space it
 * leaves, 1 on the next). By the clock, not the distance: what goes up in the air comes down at its own
 * pace, however the walk speeds up and slows down under it.
 */
export function bound(k: number, steps: number): { n: number; u: number } {
  if (!(steps > 0)) return { n: 0, u: 0 };
  const n = Math.max(0, Math.min(steps - 1, Math.floor(stride(k, steps) + 1e-9)));
  const [a, b] = [when(n, steps), when(n + 1, steps)];
  return { n, u: Math.max(0, Math.min(1, (k - a) / Math.max(1e-6, b - a))) };
}
