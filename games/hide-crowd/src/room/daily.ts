// 今日一关 · Today's level: one a day, the same for everyone, worked out from the date alone: nobody keeps it
// anywhere. The place, how it's played and what's odd about it go round a list of measured ones (each a minute or
// so, got through by most people within a few goes), and so does the crowd: everyone's first go meets the same
// one, everyone's second the next. What counts is how long it took, so the first goal is always something to
// reach, and the other two (doing it cleanly, doing it fast) never keep a round going once it's reached.
import type { Goal, GoalKind, LevelSpec } from "./levels";

const DAY_MS = 86_400_000;
/** midnight in B.C., which keeps UTC-7 all year since March 2026 (an older phone doesn't know: AGENTS.md) */
const MIDNIGHT_MS = 7 * 3_600_000;
export const dayOf = (at: number): number => Math.floor((at - MIDNIGHT_MS) / DAY_MS);
export const dayStart = (day: number): number => day * DAY_MS + MIDNIGHT_MS;
/** the first of them: December 24, 2026 */
export const FIRST_DAY = 20_811;

/** a day's level has a number of its own among the levels: this and the day */
const FROM = 1_000_000;
export const dailyId = (day: number): number => FROM + day;
export const dayIn = (id: number): number | null => (id > FROM ? id - FROM : null);

const goal = (k: GoalKind, n = 0): Goal => ({ k, n });

/** Round and round, a day each: never the same place two days running, nor the same way to play three. (The first is one everybody knows, and gets through.) */
export const DAILIES: readonly LevelSpec[] = [
  { arena: "plaza", play: "statues", rivals: [1, 0, 1], laps: 2, goals: [goal("top", 3), goal("still", 0), goal("fast", 45)] },
  { arena: "metro", play: "crown", rivals: [0, 1, 0], crown: 40, crowd: 12, twists: ["few"], goals: [goal("worn", 18), goal("hidden", 1), goal("fast", 45)] },
  { arena: "gallery", play: "hot", rivals: [0, 1, 0, 1], lives: 2, goals: [goal("passes", 2), goal("burnt", 0), goal("fast", 60)] },
  { arena: "plaza", play: "classic", rivals: [0, 1, 0], seconds: 150, hearts: 3, crowd: 9, twists: ["few"], goals: [goal("tags", 2), goal("hidden", 0), goal("fast", 60)] },
  { arena: "market", play: "classic", rivals: [1, 0, 1], seconds: 150, hearts: 3, goals: [goal("quest", 2), goal("hidden", 1), goal("fast", 45)] },
  { arena: "metro", play: "statues", rivals: [1, 0, 1, 0], laps: 2, quick: 1.35, twists: ["quick"], goals: [goal("top", 3), goal("still", 0), goal("fast", 45)] },
  { arena: "gallery", play: "classic", rivals: [0, 1, 0], seconds: 150, fists: 12, twists: ["fists"], goals: [goal("tags", 2), goal("hidden", 1), goal("fast", 45)] },
  { arena: "plaza", play: "crown", rivals: [1, 0, 1], crown: 40, goals: [goal("worn", 18), goal("hidden", 1), goal("fast", 40)] },
  { arena: "metro", play: "classic", rivals: [0, 1, 1], seconds: 150, hearts: 3, twists: ["dark"], goals: [goal("tags", 2), goal("clean", 1), goal("fast", 50)] },
  { arena: "market", play: "hot", rivals: [1, 0, 1], lives: 3, fuse: 16, twists: ["fuse"], goals: [goal("passes", 2), goal("burnt", 0), goal("fast", 60)] },
  { arena: "gallery", play: "classic", rivals: [1, 1, 0], seconds: 150, hearts: 3, crowd: 22, twists: ["packed"], goals: [goal("tags", 2), goal("clean", 1), goal("fast", 55)] },
  { arena: "plaza", play: "classic", rivals: [1, 0, 1], seconds: 150, hearts: 3, goals: [goal("quest", 2), goal("hidden", 1), goal("fast", 50)] },
  { arena: "market", play: "statues", rivals: [1, 1, 0], laps: 2, goals: [goal("top", 3), goal("still", 0), goal("fast", 43)] },
  { arena: "gallery", play: "crown", rivals: [1, 1, 0], crown: 40, look: 3, twists: ["alike"], goals: [goal("worn", 18), goal("hidden", 1), goal("fast", 45)] },
  { arena: "metro", play: "classic", rivals: [1, 0, 0, 1], seconds: 150, hearts: 3, look: 11, twists: ["alike"], goals: [goal("tags", 2), goal("hidden", 1), goal("fast", 50)] },
  { arena: "plaza", play: "hot", rivals: [1, 0, 1, 0], lives: 2, goals: [goal("passes", 2), goal("burnt", 0), goal("fast", 75)] },
  { arena: "gallery", play: "classic", rivals: [1, 0, 1], seconds: 150, hearts: 3, goals: [goal("quest", 2), goal("hidden", 1), goal("fast", 48)] },
  { arena: "market", play: "crown", rivals: [1, 0, 1], crown: 40, crowd: 12, twists: ["few"], goals: [goal("worn", 18), goal("hidden", 1), goal("fast", 45)] },
  { arena: "plaza", play: "classic", rivals: [1, 1, 0, 0], seconds: 150, hearts: 3, crowd: 22, twists: ["packed"], goals: [goal("tags", 2), goal("clean", 1), goal("fast", 60)] },
  { arena: "gallery", play: "statues", rivals: [1, 0, 1, 1], laps: 2, quick: 1.2, twists: ["quick"], goals: [goal("top", 3), goal("still", 0), goal("fast", 45)] },
  { arena: "metro", play: "classic", rivals: [1, 0, 1], seconds: 150, hearts: 3, goals: [goal("quest", 2), goal("hidden", 1), goal("fast", 60)] },
  { arena: "market", play: "classic", rivals: [1, 1, 0, 1], seconds: 150, hearts: 3, goals: [goal("tags", 3), goal("clean", 1), goal("fast", 60)] },
  { arena: "plaza", play: "crown", rivals: [0, 1, 1], crown: 40, look: 7, twists: ["alike"], goals: [goal("worn", 18), goal("hidden", 1), goal("fast", 45)] },
  { arena: "metro", play: "hot", rivals: [1, 0, 1, 0], lives: 2, crowd: 14, goals: [goal("passes", 2), goal("burnt", 0), goal("fast", 75)] },
  { arena: "gallery", play: "classic", rivals: [1, 0, 1], seconds: 150, hearts: 3, crowd: 10, twists: ["few"], goals: [goal("tags", 2), goal("hidden", 0), goal("fast", 60)] },
  { arena: "plaza", play: "statues", rivals: [1, 1, 0, 1], laps: 3, goals: [goal("top", 3), goal("still", 0), goal("fast", 70)] },
  { arena: "metro", play: "crown", rivals: [1, 0, 1], crown: 40, goals: [goal("worn", 20), goal("hidden", 1), goal("fast", 50)] },
  { arena: "market", play: "classic", rivals: [1, 0, 0], seconds: 150, hearts: 3, look: 20, twists: ["alike"], goals: [goal("tags", 2), goal("clean", 1), goal("fast", 50)] }
];
export const dailyAt = (day: number): LevelSpec => DAILIES[(((day - FIRST_DAY) % DAILIES.length) + DAILIES.length) % DAILIES.length];

/** The crowd of a day's so-manieth go (0 the first): the same for everyone. */
export function crowdOf(day: number, go: number): number {
  let h = Math.imul(day ^ 0x5bd1e995, 0x01000193) ^ Math.imul(go + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) & 0x7fffffff;
}
