// 闯关 · Levels (Steve, 2026-12-22: "关卡太少了"): thirty-two of them for one phone, eight at each of the four
// places, from one beginner in a park to the whole gauntlet. A level is a round of one of the ways to play
// with a twist to it and three goals, a star each: the first is what it takes to get through, the other two
// are for doing it well. It ends the moment nothing is left to win or to lose, so a try is a minute or so.
// Pure: practice's room runs one (room.ts), the page keeps the stars (client/levels.ts).
import { characterForOwner, FEAST_POINTS, livesFor, STALLS, stillIn, type ArenaId, type MatchState, type Mode } from "../engine";
import type { Level } from "./computers";
import { dailyAt, dayIn } from "./daily";

/**
 * What a goal counts. To reach (`tags`: players spotted; `quest`: the place's four spots, all of them;
 * `passes`: the dumpling handed on; `worn`: seconds with the crown), to come out on top of (`win`: first of
 * everyone; `top`: among the first so many), or not to go over (`clean`: passers-by hit; `hidden`: times
 * spotted, or robbed; `still`: times seen moving; `burnt`: times it went off in your hands; `fists`: punches
 * thrown; `fast`: seconds).
 */
export type GoalKind = "tags" | "quest" | "passes" | "worn" | "win" | "top" | "clean" | "hidden" | "still" | "burnt" | "fists" | "fast";
export interface Goal {
  k: GoalKind;
  /** how many, or no more than how many */
  n: number;
}
/** How one stands: done for good, lost for good, or still open (a limit that's kept so far, a number not reached yet). */
export interface GoalNow extends Goal {
  have: number;
  state: "open" | "done" | "lost";
}

/** What's odd about a level: everyone in the same clothes; night, and the station's lights keep going out; few passers-by, or a floor full of them; a quick caller; a short fuse; only so many punches; nothing to do but hide. */
export type Twist = "alike" | "dark" | "few" | "packed" | "quick" | "fuse" | "fists" | "hold";

export interface LevelSpec {
  arena: ArenaId;
  /** one of the ways to play, or the whole gauntlet */
  play: Mode | "gauntlet";
  rivals: readonly Level[];
  goals: readonly [Goal, Goal, Goal];
  twists?: readonly Twist[];
  /** 混战: this long at the most (seconds), and first to this many, if it's a race */
  seconds?: number;
  first?: number;
  /** punched this many times and it's lost */
  hearts?: number;
  /** 抢皇冠's seconds to wear, 木头人's times across and how quick it calls, 烫手团子's lives and fuse (seconds) */
  crown?: number;
  laps?: number;
  quick?: number;
  lives?: number;
  fuse?: number;
  /** so many passers-by; so many punches for you; everyone dressed as this one of the crowd's looks */
  crowd?: number;
  fists?: number;
  look?: number;
}

const goal = (k: GoalKind, n = 0): Goal => ({ k, n });

/** Eight at the seawall, eight in the transit hall, eight at the theatre, eight at the night market. */
export const LEVELS: readonly LevelSpec[] = [
  // ---- 海堤公园: what there is to do, one thing at a time
  { arena: "plaza", play: "classic", rivals: [-1, -1, -1], seconds: 120, crowd: 11, goals: [goal("tags", 1), goal("clean"), goal("fast", 45)] },
  { arena: "plaza", play: "statues", rivals: [-1, 0], laps: 1, goals: [goal("top", 2), goal("still", 0), goal("top", 1)] },
  { arena: "plaza", play: "classic", rivals: [-1, -1, 0], seconds: 150, hearts: 3, crowd: 14, goals: [goal("tags", 2), goal("hidden", 0), goal("clean", 1)] },
  { arena: "plaza", play: "hot", rivals: [-1, 0], lives: 1, goals: [goal("top", 2), goal("passes", 1), goal("win")] },
  { arena: "plaza", play: "classic", rivals: [0, 0], seconds: 120, goals: [goal("quest", 1), goal("hidden", 0), goal("fists", 0)] },
  { arena: "plaza", play: "crown", rivals: [-1, 0], crown: 18, goals: [goal("worn", 6), goal("win"), goal("hidden", 1)] },
  { arena: "plaza", play: "classic", rivals: [-1, -1, 0], seconds: 150, fists: 5, twists: ["fists"], goals: [goal("tags", 1), goal("tags", 2), goal("clean")] },
  { arena: "plaza", play: "classic", rivals: [-1, 0, 0], seconds: 180, first: 3, goals: [goal("win"), goal("hidden", 1), goal("clean", 1)] },
  // ---- 交通站厅: the lights go, the belts run
  { arena: "metro", play: "classic", rivals: [0, 1, 0], seconds: 150, hearts: 3, crowd: 14, twists: ["dark"], goals: [goal("tags", 2), goal("tags", 3), goal("hidden", 1)] },
  { arena: "metro", play: "statues", rivals: [0, 1, 0], laps: 2, goals: [goal("top", 2), goal("still", 0), goal("top", 1)] },
  { arena: "metro", play: "classic", rivals: [0, 1, 1], seconds: 60, twists: ["hold"], goals: [goal("hidden", 1), goal("hidden", 0), goal("tags", 1)] },
  { arena: "metro", play: "hot", rivals: [0, 1, 0], lives: 1, goals: [goal("top", 2), goal("passes", 2), goal("win")] },
  { arena: "metro", play: "crown", rivals: [0, 1, 0], crown: 22, goals: [goal("worn", 10), goal("win"), goal("hidden", 1)] },
  { arena: "metro", play: "classic", rivals: [0, 1, 1], seconds: 150, hearts: 3, crowd: 9, twists: ["few"], goals: [goal("tags", 3), goal("hidden", 1), goal("clean", 1)] },
  { arena: "metro", play: "statues", rivals: [1, 0, 1], laps: 2, quick: 1.35, twists: ["quick"], goals: [goal("top", 2), goal("still", 0), goal("top", 1)] },
  { arena: "metro", play: "hot", rivals: [1, 1, 1], lives: 2, goals: [goal("win"), goal("passes", 4), goal("burnt", 0)] },
  // ---- 庭院戏台: everyone in the same clothes, and better rivals
  { arena: "gallery", play: "classic", rivals: [1, 0, 1], seconds: 150, hearts: 3, look: 3, twists: ["alike"], goals: [goal("tags", 2), goal("tags", 3), goal("hidden", 1)] },
  { arena: "gallery", play: "crown", rivals: [1, 1, 1], crown: 25, goals: [goal("worn", 12), goal("win"), goal("hidden", 2)] },
  { arena: "gallery", play: "statues", rivals: [1, 1, 1, 1], laps: 2, goals: [goal("top", 2), goal("still", 0), goal("top", 1)] },
  { arena: "gallery", play: "classic", rivals: [1, 1, 1], seconds: 75, twists: ["hold"], goals: [goal("hidden", 1), goal("hidden", 0), goal("quest", 1)] },
  { arena: "gallery", play: "hot", rivals: [1, 1, 1], lives: 1, fuse: 13, twists: ["fuse"], goals: [goal("top", 2), goal("passes", 3), goal("win")] },
  { arena: "gallery", play: "classic", rivals: [1, 1, 1], seconds: 150, fists: 6, twists: ["fists"], goals: [goal("tags", 2), goal("tags", 3), goal("clean", 1)] },
  { arena: "gallery", play: "classic", rivals: [1, 1, 1], seconds: 150, hearts: 3, crowd: 22, twists: ["packed"], goals: [goal("tags", 3), goal("hidden", 1), goal("clean", 1)] },
  { arena: "gallery", play: "classic", rivals: [2], seconds: 180, first: 3, goals: [goal("win"), goal("hidden", 1), goal("clean", 1)] },
  // ---- 列治文夜市: all of it at once
  { arena: "market", play: "classic", rivals: [1, 1, 2], seconds: 120, hearts: 3, goals: [goal("tags", 3), goal("hidden", 1), goal("clean", 1)] },
  { arena: "market", play: "hot", rivals: [1, 2, 1, 1], lives: 1, goals: [goal("top", 2), goal("passes", 3), goal("win")] },
  { arena: "market", play: "crown", rivals: [1, 2, 1], crown: 30, crowd: 10, twists: ["few"], goals: [goal("worn", 15), goal("win"), goal("hidden", 1)] },
  { arena: "market", play: "classic", rivals: [2, 1, 1], seconds: 90, twists: ["hold"], goals: [goal("hidden", 2), goal("hidden", 1), goal("tags", 2)] },
  { arena: "market", play: "statues", rivals: [1, 2, 1, 1], laps: 2, quick: 1.6, twists: ["quick"], goals: [goal("top", 2), goal("still", 0), goal("top", 1)] },
  { arena: "market", play: "classic", rivals: [2, 2, 1], seconds: 180, hearts: 2, goals: [goal("quest", 3), goal("hidden", 0), goal("fists", 0)] },
  { arena: "market", play: "crown", rivals: [2, 1, 2], crown: 30, look: 20, twists: ["alike"], goals: [goal("worn", 15), goal("win"), goal("hidden", 2)] },
  { arena: "market", play: "gauntlet", rivals: [2, 2, 2, 2, 2, 2, 2], goals: [goal("top", 3), goal("top", 2), goal("win")] }
];

/** the lights go out this often in a level where they keep doing it */
const CUTS_EVERY_MS = 13_000;

/** a chapter is a place's eight */
export const CHAPTER = 8;
/** (or the level of a day: daily.ts) */
export const levelAt = (id: number): LevelSpec | null => {
  const day = dayIn(id);
  return day !== null ? dailyAt(day) : LEVELS[id - 1] ?? null;
};

/** How the round is made (engine createMatch), for the one playing it. */
export function levelRules(spec: LevelSpec, me: string) {
  return {
    ...(spec.play === "classic" ? { scoreToWin: spec.first ?? null, lastsMs: (spec.seconds ?? 180) * 1_000 } : {}),
    ...(spec.crown ? { goalMs: spec.crown * 1_000 } : {}),
    ...(spec.laps ? { laps: spec.laps } : {}),
    ...(spec.quick ? { quick: spec.quick } : {}),
    ...(spec.lives ? { lives: spec.lives } : {}),
    ...(spec.fuse ? { fuseMs: spec.fuse * 1_000 } : {}),
    ...(spec.crowd ? { crowd: spec.crowd } : {}),
    ...(spec.twists?.includes("dark") ? { cuts: CUTS_EVERY_MS } : {}),
    ...(spec.fists !== undefined ? { fists: { [me]: spec.fists } } : {})
  };
}

/** not to go over: kept until it's broken */
const LIMITS: ReadonlySet<GoalKind> = new Set(["clean", "hidden", "still", "burnt", "fists", "fast"]);
export const isLimit = (kind: GoalKind): boolean => LIMITS.has(kind);

function count(kind: GoalKind, game: MatchState, me: string, now: number): number {
  const body = characterForOwner(game, me);
  switch (kind) {
    case "tags":
      return (body?.score ?? 0) - (body?.feasts ?? 0) * FEAST_POINTS;
    case "quest":
      // (spot by spot)
      return (body?.feasts ?? 0) * STALLS.length + STALLS.filter((_, spot) => (body?.bites ?? 0) & (1 << spot)).length;
    case "passes":
      return body?.score ?? 0;
    case "worn":
      return Math.floor((game.crown?.kept[me] ?? 0) / 1_000);
    case "clean":
      return body?.fouls ?? 0;
    case "hidden":
      return body?.tagged ?? 0;
    case "still":
      return game.statues?.caught[me] ?? 0;
    case "burnt":
      return (game.hot ? livesOf(game) : 0) - (game.hot?.lives[me] ?? 0);
    case "fists":
      return body?.punches ?? 0;
    case "fast":
      return Math.max(0, Math.ceil((now - game.startedAt) / 1_000));
    default:
      return 0;
  }
}
/** how many lives everyone began with (the most anyone has had left, or lost) */
const livesOf = (game: MatchState): number => game.hot?.began ?? livesFor(game.roster?.length ?? 2);

/** Where `me` came or will come at the best: their place if it's settled, and whether it is. */
function placing(game: MatchState, me: string): { place: number; settled: boolean } {
  const over = game.phase === "over";
  if (game.home?.includes(me)) return { place: game.home.indexOf(me) + 1, settled: true };
  if (game.statues) return { place: (game.home?.length ?? 0) + 1, settled: over };
  const all = game.roster?.length ?? 0;
  const out = game.fallen?.indexOf(me) ?? -1;
  if (out >= 0) return { place: all - out, settled: true };
  // (still in: no worse than how many are)
  return { place: stillIn(game).length, settled: over };
}

/** How each goal stands. */
export function judge(spec: LevelSpec, game: MatchState, me: string, now: number): GoalNow[] {
  const over = game.phase === "over";
  const gone = !!game.fallen?.includes(me);
  const out = heartsLeft(spec, game, me) === 0;
  return spec.goals.map(({ k, n }, index): GoalNow => {
    const now_ = standing(k, n);
    // (no hearts left: whatever the first one wanted, it's lost)
    return index === 0 && out && now_.state !== "done" ? { ...now_, state: "lost" } : now_;
  });
  function standing(k: GoalKind, n: number): GoalNow {
    if (k === "win") {
      const won = over && game.winnerId === me;
      return { k, n, have: won ? 1 : 0, state: won ? "done" : over || gone || (game.home?.length && game.home[0] !== me) ? "lost" : "open" };
    }
    if (k === "top") {
      const { place, settled } = placing(game, me);
      // (木头人: nobody's in the first two until they're home; the others: as soon as no more than that are left)
      const done = place <= n && (settled ? !game.statues || !!game.home?.includes(me) : !game.statues);
      return { k, n, have: place, state: done ? "done" : settled || place > n && !!game.statues ? "lost" : "open" };
    }
    const have = count(k, game, me, now);
    if (isLimit(k)) return { k, n, have, state: have > n ? "lost" : "open" };
    return { k, n, have, state: have >= wanted({ k, n }) ? "done" : over || gone ? "lost" : "open" };
  }
}

/** How many a goal to reach takes: `n`, but for the side quest, whose four spots count one by one. */
export const wanted = ({ k, n }: Goal): number => (k === "quest" ? n * STALLS.length : n);

/** A level with hearts: how many are left (null: it has none). */
export function heartsLeft(spec: LevelSpec, game: MatchState | null, me: string): number | null {
  if (!spec.hearts) return null;
  return Math.max(0, spec.hearts - ((game && characterForOwner(game, me)?.tagged) || 0));
}

/**
 * Whether it's settled: got through (nothing left to go for), or not to be any more (null: play on). A level that
 * is about not being found lasts its whole time.
 */
export function settled(goals: readonly GoalNow[]): "through" | "failed" | null {
  const [main, ...rest] = goals;
  if (main.state === "lost") return "failed";
  if (main.state !== "done") return null;
  return rest.some((item) => item.state === "open" && !isLimit(item.k)) ? null : "through";
}

/** Once it's over: got through or not, and a star for each goal (none without the first). */
export function starsOf(goals: readonly GoalNow[]): { passed: boolean; stars: [boolean, boolean, boolean] } {
  const kept = (item: GoalNow) => item.state === "done" || (item.state === "open" && isLimit(item.k));
  const passed = kept(goals[0]);
  return { passed, stars: [passed, passed && kept(goals[1]), passed && kept(goals[2])] };
}

/** The last level is a whole gauntlet: how each goal stands by where `me` is in it (`place`: once it's over for them). */
export function judgeGauntlet(spec: LevelSpec, alive: number, place: number | null, champion: boolean): GoalNow[] {
  return spec.goals.map(({ k, n }): GoalNow => {
    const best = place ?? alive;
    if (k === "win") return { k, n, have: champion ? 1 : 0, state: champion ? "done" : place !== null ? "lost" : "open" };
    return { k, n, have: best, state: best <= n ? "done" : place !== null ? "lost" : "open" };
  });
}
