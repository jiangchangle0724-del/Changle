import { mod } from "../../home/round";
import { GAME_BY_ID, type GameId, type GameMeta } from "../../games/registry";
import { ONLINE_GAMES, ONLINE_MIN, type GameView, type SeatView } from "../../shared/protocol";

/** Easy to start with a crowd that has only just sat down: these are at the front of the table first. */
const FIRST: GameId[] = ["truth", "undercover", "draw", "king", "superlatives", "wheel", "rogue", "drama", "prompts", "punchline", "tune", "dice", "lastcard", "dance"];

/**
 * The dishes on an online table, in the same order on every phone and the TV. A hidden game (the DJ
 * booth, once) has a dish only while it is the one up.
 */
export function dishes(front: GameId): GameMeta[] {
  const rank = (id: GameId) => (FIRST.includes(id) ? FIRST.indexOf(id) : FIRST.length + ONLINE_GAMES.indexOf(id));
  return ONLINE_GAMES.filter((id) => !GAME_BY_ID[id].hidden || id === front)
    .sort((a, b) => rank(a) - rank(b))
    .map((id) => GAME_BY_ID[id]);
}

/** One that needs its big screen first (打碟), or takes everyone to a stage of its own (一起跳), is picked on purpose: the table never turns to it by itself. */
export const plain = (g: GameMeta) => !g.hidden && !g.speaker && !g.stage;
/** What the table may turn to by itself (随便转, 下一道) with this many people. */
export const servable = (g: GameMeta, players: number) => plain(g) && players >= ONLINE_MIN[g.id] && players <= g.maxPlayers;

/** What kind of a time it is: at the glass, on your feet, with the head (as in games/menu.ts, one phone's 下一道). */
const kind = (g: GameMeta) => (g.category === "online" ? "brain" : g.category);

/**
 * 下一道: what a table that has just finished `after` gets next. A dish somebody asked for, the most asked for
 * first; else the nearest one on that nobody has had tonight (`had`, oldest first), of another kind than the last;
 * and once everything has been round, the one it is longest ago.
 */
export function nextDish(games: GameMeta[], seats: readonly SeatView[], had: readonly GameId[], after: GameId): GameMeta | undefined {
  const players = seats.filter((s) => !s.watch).length;
  const from = games.findIndex((g) => g.id === after);
  const round = games.map((_, i) => games[mod(from + 1 + i, games.length)]).filter((g) => g.id !== after && servable(g, players));
  const asked = (g: GameMeta) => seats.filter((s) => s.want === g.id).length;
  const best = Math.max(0, ...round.map(asked));
  if (best) return round.find((g) => asked(g) === best);
  const fresh = round.filter((g) => !had.includes(g.id));
  if (fresh.length) return fresh.find((g) => kind(g) !== kind(GAME_BY_ID[after])) ?? fresh[0];
  return [...round].sort((a, b) => had.lastIndexOf(a.id) - had.lastIndexOf(b.id))[0];
}

const LAST = ["end", "ceremony", "final"];
/** A game's last screen, the one with 再来一局 on it. (The games that go round and round, like 真心话大冒险, have none.) */
export const isOver = (v: GameView | null | undefined) => !!v && "phase" in v && LAST.includes(v.phase);

/* ---------- between a game and the table (this page only) ---------- */

/** the evening as the lobby last had it: during a game the server doesn't send it */
let tonight: GameId[] = [];
export const keepTonight = (games: GameId[]) => (tonight = games);
export const readTonight = () => tonight;

/** the game this phone has just come from, and the dish its host said was next */
let back: { from: GameId; to?: GameId } | null = null;
export const leaving = (from: GameId, to?: GameId) => (back = { from, to: to ?? (back?.from === from ? back.to : undefined) });
export const cameBack = () => back;
export const settled = () => (back = null);
