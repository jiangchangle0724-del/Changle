// The best score each song has had on this phone, kept on it and nowhere else: the stars on its cover,
// and how many there are in all.
import { starsOf } from "../../shared/stars";

const KEY = "party:best";
let kept: Record<string, number> | null = null;

function all(): Record<string, number> {
  if (kept) return kept;
  kept = {};
  try {
    const was = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, unknown>;
    for (const [id, score] of Object.entries(was)) if (typeof score === "number" && score > 0 && score <= 100) kept[id] = score;
  } catch {
    // no storage: only for this visit
  }
  return kept;
}

/** 0 to 100; 0: not danced yet. */
export const bestScore = (id: string): number => all()[id] ?? 0;
export const bestStars = (id: string): number => starsOf(bestScore(id)).stars;
export const starsInAll = (ids: readonly string[]): number => ids.reduce((n, id) => n + bestStars(id), 0);

export function keepBest(id: string, score: number): void {
  if (score <= bestScore(id)) return;
  all()[id] = Math.round(score);
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // fine
  }
}
