// When a stick is said on at once: as it's pushed, let go of, or turned sharply. The rest of a thumb's
// wandering goes out on the clock, 20 times a second (Controls, WarmPad): the same few messages, only
// the ones that matter don't wait up to 50 ms for their turn.
type Vec = { x: number; y: number };

/** never two within this long, however the thumb twitches */
export const SOON_MS = 16;
/** a turn of more than 25 degrees, or a third of the way from a stroll to a run */
const TURN = Math.cos((25 * Math.PI) / 180);
const PACE = 0.3;

export function turned(from: Vec, to: Vec): boolean {
  const a = Math.hypot(from.x, from.y);
  const b = Math.hypot(to.x, to.y);
  if (!a || !b) return a !== b;
  return Math.abs(a - b) > PACE || (from.x * to.x + from.y * to.y) / (a * b) < TURN;
}
