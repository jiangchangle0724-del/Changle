// What a figure of a school's morning exercises is, in words: what it's called, how it's done, what's called on
// the counts, and on which of them you stand still. Written once, started to the left as the school does it; the
// same figure started to the right (`…-r`) is this one with its lefts and rights changed over (exercise.ts).
// The three sets: exercise.ts (七彩阳光), exercise-wd.ts (舞动青春), exercise-ff.ts (放飞理想).
import type { real } from "./realsteps";

export type Words = readonly [zh: string, en: string];
export interface Figure {
  name: Words;
  /** in one line (a teacher says it) */
  how: Words;
  ready: Words;
  lines: Parameters<typeof real>[2];
  /** called on the counts: of all of it, of the feet alone, of the hands alone */
  cue: string;
  feet: string;
  hands: string;
  /** the counts to stand still on */
  held: readonly number[];
  tip?: Words;
  slip?: Words;
  /** it's the same to both sides, or it goes to both: there's no other way round */
  once?: true;
  /** what it moves, when it isn't all of you */
  body?: "arms" | "arms+steps";
}
/** A set of exercises: its figures by their moves' ids, and which tempo each section goes at in its film (BPM), by the middle of the id. */
export interface ExerciseSet {
  figures: Readonly<Record<string, Figure>>;
  tempo: Readonly<Record<string, number>>;
}

// what they say over and over
export const DOWN: Words = ["手放下", "arms down"];
export const BACK: Words = ["收回来站好", "back to standing"];
export const STAND: Words = ["双脚并拢站直，手放在身体两边", "Feet together, standing tall, arms at your sides"];
export const FRONT: Words = ["双臂往前伸平", "both arms straight out in front"];
export const WIDE: Words = ["双臂往两边伸平", "both arms straight out to the sides"];
