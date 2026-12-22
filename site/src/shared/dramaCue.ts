/**
 * 戏精大赏 · 跟读 (Dec 21): an act goes line by line, the way karaoke does. The phone of whoever has
 * the line lights up with it, they read it out and tap, and it's the next person's turn; the big
 * screen puts it up like a TV drama's subtitle. Nobody learns lines beforehand, and nobody wonders
 * whose turn it is.
 *
 * The rules keep only how many cues the act on now has (`cuePlan`) and which one it is on; what each
 * one says is worked out on the screen (party/drama/cues.ts), in its own language.
 */
export type CueKind =
  /** a scene with a script (新手): each turn, one actor's line and the question they throw */
  | "line"
  /** a reading, one line of it at a time */
  | "read"
  /** a duel: one after the other */
  | "turn"
  /** a scene in the actors' own words: the story's next step, for everyone on stage */
  | "beat";

export type CuePlan = {
  kind: CueKind;
  /** how many cues; past the last one the stage is free */
  n: number;
  /** the cue the plot twist lands with (none: no twist in this act) */
  twist: number | null;
};

/** Every scene and famous scene has four steps (tests/engine.test.ts holds them to it). */
export const STEPS = 4;

/**
 * How the act on now is cut up. `script`: its actors have lines to read; `lines`: how many a reading has.
 * A scripted scene goes round the cast once for each step; alone on stage, an actor's line and
 * the question after it are two cues, so neither is a mouthful.
 */
export function cuePlan(a: { mode: "show" | "pk" | "classic" | "read"; cast: number; script: boolean; lines?: number }): CuePlan {
  if (a.mode === "read") return { kind: "read", n: Math.max(1, a.lines ?? 1), twist: null };
  if (a.mode === "pk") return { kind: "turn", n: Math.max(1, a.cast), twist: null };
  if (a.mode === "classic") return { kind: "beat", n: STEPS, twist: null };
  if (!a.script) return { kind: "beat", n: STEPS, twist: STEPS / 2 };
  const each = a.cast === 1 ? 2 : a.cast;
  return { kind: "line", n: STEPS * each, twist: (STEPS / 2) * each };
}

/** Which of the four steps a cue belongs to, and whose turn it is (`who`: a place in the cast; null: everyone's). */
export function cueAt(kind: CueKind, i: number, cast: number): { step: number; who: number | null } {
  if (kind === "read") return { step: 0, who: 0 };
  if (kind === "turn") return { step: i, who: Math.min(i, cast - 1) };
  if (kind === "beat") return { step: Math.min(i, STEPS - 1), who: null };
  const each = cast === 1 ? 2 : cast;
  return { step: Math.min(Math.floor(i / each), STEPS - 1), who: cast === 1 ? 0 : i % cast };
}

/** The most a scripted act runs: about this long a turn, then the free minute (`FREE_MS`). */
export const TURN_MS = 22_000;
/** 自由发挥: once the last line is read, this long to go on in their own words before the vote. */
export const FREE_MS = 60_000;
