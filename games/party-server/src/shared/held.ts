// Where in a move you stand still: on the counts the teacher calls 停, and the silent ones after it, and on
// those a drill holds its position through. Standing still there is dancing it right, so nobody loses a beat
// for it: a held beat counts as the beat before it did (taps.ts), and a gold move is never one (show.ts).
import { EXERCISE_HELD } from "./exercise";
import { STEPS } from "./steps";

const cache = new Map<string, readonly number[]>();
/** The counts (1 to 8) of a move that are held. */
export function heldCounts(id: string): readonly number[] {
  let held = cache.get(id);
  if (!held) cache.set(id, (held = EXERCISE_HELD[id] ?? called(STEPS[id]?.cue)));
  return held;
}
function called(cue: (string | null)[] | undefined): number[] {
  if (!cue?.includes("hold")) return [];
  const out: number[] = [];
  // (twice round: a hold at the end of a short call goes on into its silent start)
  let holding = false;
  for (let k = 0; k < 16; k++) {
    const c = cue[k % cue.length]!;
    holding = c === "hold" || (c === null && holding);
    if (k >= 8 && holding) out.push(k - 7);
  }
  return out;
}

/** A drill's figure ends with its arms down again (7, and 8 held): what's worth a gold move in it comes on 5, where it's all stretched out. */
export const drilled = (id: string): boolean => !!EXERCISE_HELD[id];
