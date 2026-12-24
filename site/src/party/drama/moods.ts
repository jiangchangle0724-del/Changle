import type { DramaView } from "../../shared/protocol";
import type { Mood } from "./puppetArt";

/** `MOODS` (data/drama.ts), in order, as the puppets' faces; slow motion is a sleepy one. */
const MOOD_FACE: Mood[] = ["cry", "laugh", "angry", "shy", "scared", "love", "drunk", "sleepy"];

/** The moods called from the house that are still up, on the actors' faces (the latest wins). */
export function moodFaces(live: NonNullable<DramaView["calls"]>): Record<string, Mood> {
  const out: Record<string, Mood> = {};
  for (const c of live) if (c.kind === "mood" && c.to && MOOD_FACE[c.mood]) out[c.to] = MOOD_FACE[c.mood];
  return out;
}

/** While 剧情反转 is being told everybody looks guilty (by their place on the stage: it gives nobody away). */
const GUILTY: Mood[] = ["scared", "sly", "shy", "sad"];
export const twistFaces = (cast: DramaView["cast"]): Record<string, Mood> => Object.fromEntries(cast.map((c, i) => [c.pid, GUILTY[i % GUILTY.length]]));

/** Faces at the reveal: nervous through the drum roll, then the culprit smug or in tears, the best proud. */
export function revealMoods(v: Pick<DramaView, "cast" | "mode" | "result">, step: number): Record<string, Mood> {
  const r = v.result;
  if (!r) return {};
  const out: Record<string, Mood> = {};
  for (const { pid } of v.cast) out[pid] = step === 0 ? "scared" : "calm";
  if (step >= 1 && r.culprit && v.mode === "show" && !r.quiet) out[r.culprit] = r.caught ? "cry" : "sly";
  if (step >= 3) for (const pid of r.best) if (pid !== r.culprit || !r.caught) out[pid] = "proud";
  return out;
}
