import { GAME_BY_ID, type GameId } from "./registry";

/** The last few games played on this phone, newest first: the table and the next dish (menu.ts) serve others before them. */
const PLAYED = "changle.played";

export function readPlayed(): GameId[] {
  try {
    const list = JSON.parse(localStorage.getItem(PLAYED) ?? "[]");
    return Array.isArray(list) ? list.filter((id): id is GameId => typeof id === "string" && id in GAME_BY_ID) : [];
  } catch {
    return [];
  }
}

export function rememberPlayed(id: GameId) {
  try {
    localStorage.setItem(PLAYED, JSON.stringify([id, ...readPlayed().filter((x) => x !== id)].slice(0, 5)));
  } catch {
    /* private window: nothing to remember with */
  }
}
