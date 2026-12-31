import { GAME_BY_ID, GAMES, type GameId, type GameMeta } from "./registry";

/** Every game there is a dish for: with the family at the table, none that is for drinking (one with an edition for the family isn't, then). */
export const onTheTable = (family: boolean) => GAMES.filter((g) => g.ready && !g.hidden && (!family || g.category !== "drink" || g.family));

/** What kind its tile says it is: with the family nothing is for drinking, and an edition for them goes with the games for the head. */
export const kindFor = (g: GameMeta, family: boolean): GameMeta["category"] => (family && g.category === "drink" ? "brain" : g.category);

/** playable on one phone by this many people */
export const fits = (g: GameMeta, n: number) => n >= (g.solo?.min ?? g.minPlayers) && n <= g.maxPlayers;

/** Easy to start, fun at any size: what the table serves first. */
const STARTERS: GameId[] = ["truth", "undercover", "king", "superlatives", "prompts", "draw", "rogue", "postit", "wheel", "dice", "tune", "drama", "strike", "passphrase", "saynext", "punchline", "limbo", "freeze", "spill", "topoff", "shot", "crack", "euchre", "trip"];

/** Every game on the board, the ones that suit this many people first, what was played last further round. */
export function menu(board: GameMeta[], n: number, played: GameId[]): GameMeta[] {
  const rank = (g: GameMeta) => {
    const i = STARTERS.indexOf(g.id);
    return (i < 0 ? 40 : i) + (played.slice(0, 2).includes(g.id) ? 20 : 0) + (fits(g, n) && !g.speaker && !g.stage ? 0 : 100);
  };
  return [...board].sort((a, b) => rank(a) - rank(b));
}

/** What kind of a time it is: at the glass, with the head, on your feet. (On one phone, an online game is one for the head.) */
const kind = (g: GameMeta) => (g.category === "online" ? "brain" : g.category);

/**
 * What to serve after a game: a few that the same people can start on this phone at once. Not one they
 * have just had, while there are others; and of different kinds, another kind than the last one first.
 */
export function nextUp(after: GameId, n: number, played: GameId[], family: boolean, many = 3): GameMeta[] {
  const can = menu(onTheTable(family), n, played).filter((g) => g.id !== after && fits(g, n) && n <= (g.solo?.max ?? n) && !g.speaker && !g.stage);
  const fresh = can.filter((g) => !played.includes(g.id));
  const left = fresh.length >= many ? fresh : can;
  const kinds = [kind(GAME_BY_ID[after])];
  const picks: GameMeta[] = [];
  while (picks.length < Math.min(many, left.length)) {
    const rest = left.filter((g) => !picks.includes(g));
    const g = rest.find((x) => !kinds.includes(kind(x))) ?? rest[0];
    picks.push(g);
    kinds.push(kind(g));
  }
  return picks;
}
