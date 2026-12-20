/** A walk published by the board. Start is in performance.now() ms, per in ms per space.
 * The fan (degrees) and ring (board units) keep a traveler in its own slot on a shared space. */
export interface Walk {
  from: number;
  delta: number;
  start: number;
  per: number;
  fan: number;
  ring: number;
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
