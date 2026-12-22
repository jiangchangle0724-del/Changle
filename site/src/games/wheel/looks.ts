import type { Slice } from "../../data/wheel";

/**
 * 命运转盘 · what each slice looks like: the wheel's colours, in the order of the rainbow so that any
 * number of slices reads as one wheel (the toy on the game's card has the same), and the toy that
 * stands for each thing a slice can do (public/art/v1/wheel, drawn by scripts/art/wheel.py).
 */

/** The site's gels round the colour circle. Night text reads on every one of them (docs/DESIGN.md). */
const ROUND = ["#ff6b5e", "#ff8c42", "#ffb82e", "#f5df3b", "#b6e83a", "#4be38f", "#22d3a6", "#2ed3d9", "#31b9ff", "#5b9bff", "#8c86ff", "#b072ff", "#e765f0", "#ff5fa2"];

/** `n` colours evenly round the circle, never two alike next to each other. */
export function colorsFor(n: number): string[] {
  if (n <= 0) return [];
  // with only a few slices neighbours sit far apart; past the circle's own number it goes round again
  return Array.from({ length: n }, (_, i) => ROUND[Math.floor((i * ROUND.length) / Math.min(n, ROUND.length)) % ROUND.length]);
}

/** The toy on a slice. A slice the table wrote itself picks one by what it says, or gets the star. */
export type Toy = "sip" | "two" | "full" | "pick" | "neighbors" | "all" | "safe" | "truth" | "dare" | "again" | "star" | "sing" | "animal" | "praise" | "squat" | "mimic" | "joke" | "dance" | "photo";
const BUILT_IN = new Set<string>(["sip", "two", "full", "pick", "neighbors", "all", "safe", "truth", "dare", "again"]);
const TASKS: Record<string, Toy> = { "task-sing": "sing", "task-animal": "animal", "task-compliment": "praise", "task-squats": "squat", "task-impersonate": "mimic", "task-joke": "joke" };

export function toyOf(s: Pick<Slice, "id" | "kind">): Toy {
  if (BUILT_IN.has(s.id)) return s.id as Toy;
  if (TASKS[s.id]) return TASKS[s.id];
  if (s.kind === "truth" || s.kind === "dare" || s.kind === "safe" || s.kind === "again") return s.kind;
  return "star";
}
