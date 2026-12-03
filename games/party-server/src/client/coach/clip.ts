// The results' highlight (本场高光), chosen: the best eight beats a camera player danced, from what the
// TV kept of their dance (their joints as they came, and each beat's rating). Pure: replay.ts plays it.

/** What the TV kept of one player's dance: their joints as they came, and each beat's rating as it came (page clock, ms). */
export interface Take {
  frames: { at: number; p: number[] }[];
  rated: { at: number; r: number; gold: boolean }[];
}

export interface Clip {
  id: string;
  frames: { at: number; p: number[] }[];
  rated: { at: number; r: number; gold: boolean }[];
  /** the clip's span (page clock, ms) */
  from: number;
  to: number;
  /** of its beats, how many PERFECT (or gold) */
  perfect: number;
  beats: number;
}

/** A take's frames are kept at most this many (about five minutes) */
export const TAKE_FRAMES = 4000;
/** How many beats a highlight is */
const SPAN = 8;
/** A beat's rating comes this long after the player danced it (the camera's judging, the room) */
export const LAG_MS = 700;
/** The replay's speed */

/**
 * The best eight beats in a row anyone danced with their camera (by their ratings: PERFECT 4 down to
 * MISS 0, a gold move got one more), and their joints then. Null when nobody's take has eight rated
 * beats and the frames to show them.
 */
export function bestClip(takes: ReadonlyMap<string, Take>, beatMs: number): Clip | null {
  let best: (Clip & { score: number }) | null = null;
  for (const [id, take] of takes) {
    const r = take.rated;
    if (r.length < SPAN || take.frames.length < 10) continue;
    for (let i = 0; i + SPAN <= r.length; i++) {
      let score = 0;
      for (let k = i; k < i + SPAN; k++) score += r[k]!.r + (r[k]!.gold ? 1 : 0);
      if (best && score <= best.score) continue;
      const from = r[i]!.at - LAG_MS - beatMs / 2;
      const to = r[i + SPAN - 1]!.at - LAG_MS + beatMs / 2;
      const frames = take.frames.filter((f) => f.at >= from && f.at <= to);
      if (frames.length < 10) continue;
      const rated = r.slice(i, i + SPAN);
      best = { id, frames, rated, from, to, perfect: rated.filter((x) => x.r === 4 || x.gold).length, beats: SPAN, score };
    }
  }
  if (!best) return null;
  const { score: _, ...clip } = best;
  return clip;
}
