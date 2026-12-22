import type { Hat } from "../../shared/looks";

/** What somebody's face says (Guest.tsx). idle: smiling and blinking; left, right, down: looking that way; the rest are what they say. */
export type Mood = "idle" | "left" | "right" | "down" | "happy" | "cheer" | "wave" | "wow" | "dizzy" | "squeeze" | "sleep";
export const FACE: Record<Mood, string> = { idle: "smile", left: "left", right: "right", down: "down", happy: "happy", cheer: "happy", wave: "happy", wow: "wow", dizzy: "dizzy", squeeze: "squeeze", sleep: "blink" };
/** hats that would poke out of the host's crown: they wait until it has gone to someone else */
export const TUCKED: Hat[] = ["party", "chef", "sprout", "halo"];
