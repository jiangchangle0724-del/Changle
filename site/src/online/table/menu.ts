import { GAME_BY_ID, type GameId, type GameMeta } from "../../games/registry";
import { ONLINE_GAMES } from "../../shared/protocol";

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
