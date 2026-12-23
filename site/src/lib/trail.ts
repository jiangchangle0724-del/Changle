/*
 * A finger's way across something it throws, by the events' own clock.
 *
 * Motion's `drag` hears the finger once a frame. On a slow phone, or while the last animation is still
 * landing, a quick flick is over before the next frame: it has gone nowhere, at no speed, and what was
 * thrown falls back (at 60 ms a frame that was half of all quick flicks). So keep the way yourself: `step`
 * on pointerdown, on every pointermove and where it's let go, and ask `speedOf` how fast that was. Where it
 * is then is the finger's own place too, not where the last frame drew the thing.
 */
export type Speed = { x: number; y: number };
export type Trail = { x: number; y: number; t: number }[];

export const step = (e: { clientX: number; clientY: number; timeStamp: number }) => ({ x: e.clientX, y: e.clientY, t: e.timeStamp });

/** How fast (px/s) it was going when it was let go: over its last tenth of a second. One that stopped first throws nothing. */
export function speedOf(trail: Trail): Speed {
  const end = trail[trail.length - 1];
  let i = trail.length - 2;
  // (two steps a moment apart say little: one more back)
  while (i > 0 && (end.t - trail[i - 1].t <= 100 || end.t - trail[i].t < 24)) i--;
  const ms = i < 0 ? 0 : end.t - trail[i].t;
  return ms > 0 ? { x: ((end.x - trail[i].x) / ms) * 1000, y: ((end.y - trail[i].y) / ms) * 1000 } : { x: 0, y: 0 };
}
