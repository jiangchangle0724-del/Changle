// How fast something was going when the finger let it go. A finger that has stopped sends nothing
// until it lifts, so what counts is the last moment before it lifted, not the last time it moved: a
// sheet or the table held still and then let go stays where it is.

/** Where the finger was, and when: `[milliseconds, place]`. */
export type Trace = readonly (readonly [number, number])[];
/** The last moment that counts, in milliseconds. */
const LATELY = 90;

/** The trace with where the finger is now, and what's too old to matter left out. */
export const traced = (at: Trace, when: number, place: number): Trace => [...at.filter(([then]) => when - then < LATELY), [when, place]];

/** The speed at `when`, in whatever the trace counts per millisecond; 0 for a finger that had stopped. */
export function letGo(at: Trace, when: number): number {
  const late = at.filter(([then]) => when - then < LATELY);
  if (late.length < 2) return 0;
  const [t0, p0] = late[0];
  const [t1, p1] = late[late.length - 1];
  // two reports in the same few milliseconds say nothing about a speed
  return t1 - t0 < 8 ? 0 : (p1 - p0) / (t1 - t0);
}
