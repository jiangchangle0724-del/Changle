// Camera positions are in spaces, on the walk's clock. No integration over
// frames: every screen gets the same pose at the stamp, even after a long frame.
import type { RidePlan } from "./ridePlan";

const AHEAD = 0.6;
const APPROACH = 1.5;
const KNOCK_MS = 160;

function smooth(x: number) {
  const p = Math.max(0, Math.min(1, x));
  return p * p * (3 - 2 * p);
}

/** Offset from the evenly moving point on this leg. As the last space runs
 * out, the offset loses exactly the speed the point still has, so their sum
 * comes to rest. The cubic joins the constant 0.6 with zero slope at d=1. */
export function lead(k: number, steps: number, dir: 1 | -1, rise = 1) {
  if (steps <= 1 || k <= 0 || k >= steps) return 0;
  const d = steps - k;
  const ahead = d >= 1 ? AHEAD : d * (1 - 0.2 * d * (1 + d));
  return dir * smooth(k / rise) * ahead;
}

/** The fraction of the close-up reached. A single step uses its whole length. */
export function arrival(k: number, steps: number) {
  return steps > 0 ? smooth(1 - (steps - k) / Math.min(steps, APPROACH)) : 0;
}

/** Down and back once, in CSS pixels. Peak at stamp contact, 80 ms after land. */
export function knock(ms: number) {
  return ms > 0 && ms < KNOCK_MS ? 3 * Math.sin(Math.PI * ms / KNOCK_MS) ** 2 : 0;
}

export interface Shot {
  /** Point to frame, and the point the table can actually turn to. */
  look: number;
  turn: number;
  zoom: number;
  lower: number;
  down: number;
}

/** From the start of the walk through the hold and the start of the pull-out.
 * turnMs is how long one space takes at the table's maximum angular speed. */
export function shotAt(
  plan: Pick<RidePlan, "legs" | "t">, t: number, lin: number, turnMs: number, tv: boolean,
): Shot {
  const last = plan.legs.length - 1;
  let j = last;
  while (j > 0 && t < plan.t.legs[j].at) j--;
  const { steps, dir } = plan.legs[j];
  const { at, per, cut } = plan.t.legs[j];
  // A cut changes pose under the existing fade. A pause holds the card's space.
  const k = cut ? (t - at >= cut / 2 ? steps : 0) : Math.min(steps, (t - at) / per);
  const amount = tv ? 0.5 : 1;
  const close = j === last ? amount * arrival(k, steps) : 0;
  // Keep looking at the stamped space if Immigration takes the token away.
  const point = t >= plan.t.land ? plan.legs[last].to : lin;

  // At 230 ms/space the walk alone uses 40 of the 60°/s. Ease the table's share
  // of the lead in over a longer distance when necessary (smooth's steepest
  // slope is 1.5). The camera frames the remainder without turning faster.
  const spare = per / turnMs - 1;
  const rise = spare > 0 ? Math.max(1, 1.5 * AHEAD / spare) : Infinity;
  return {
    look: point + amount * lead(k, steps, dir),
    turn: point + lead(k, steps, dir, rise),
    zoom: 1 + 0.06 * close,
    lower: 3 * close,
    down: amount * knock(t - plan.t.land),
  };
}
