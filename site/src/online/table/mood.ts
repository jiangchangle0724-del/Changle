import type { Hat } from "../../shared/looks";

/** What somebody's face says (Guest.tsx). idle: smiling and blinking; left, right, down: looking that way; the rest are what they say. */
export type Mood = "idle" | "left" | "right" | "down" | "happy" | "cheer" | "wave" | "wow" | "dizzy" | "squeeze" | "sleep" | Word;
/** The words shouted across the table (useCrowd.ts), acted out: 干杯 with a glass up, 喝 drinking it, 哈哈, 好. */
type Word = "toast" | "drink" | "laugh" | "love";
/** Only somebody's own 公仔 has a picture of these; a 团子, and a 公仔 drawn before there were any, does this. */
export const PLAIN: Record<Word, Exclude<Mood, Word>> = { toast: "cheer", drink: "wow", laugh: "squeeze", love: "happy" };
export const plain = (m: Mood) => PLAIN[m as Word] ?? (m as Exclude<Mood, Word>);
export const FACE: Record<Mood, string> = { idle: "smile", left: "left", right: "right", down: "down", happy: "happy", cheer: "happy", wave: "happy", wow: "wow", dizzy: "dizzy", squeeze: "squeeze", sleep: "blink", toast: "happy", drink: "wow", laugh: "squeeze", love: "happy" };
/** nothing is happening to them: a mood they have put on shows on their face (feel.ts) */
export const RESTS: readonly string[] = ["idle", "left", "right", "down"];
/** hats that would poke out of the host's crown: they wait until it has gone to someone else */
export const TUCKED: Hat[] = ["party", "chef", "sprout", "halo"];
