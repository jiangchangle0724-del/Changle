import type { GameId } from "../games/registry";

/** The games with a page and a server of their own: a phone's address in one of their rooms, and where the server is. */
const ROOMS: { game: GameId; at: RegExp; server: string }[] = [
  { game: "hide", at: /^\/hide\/r\/(\d{4})$/, server: "/hide" },
  { game: "trip", at: /^\/trip\/r\/(\d{4})$/, server: "/trip" },
  { game: "dance", at: /^\/party\/join$/, server: "/party" },
  { game: "hangon", at: /^\/hang-on\/pad\/$/, server: "/hang-on" },
];
const LETTERS = /^[A-HJ-NP-Z2-9]{4}$/;

export type RoomLeft = { game: GameId; /** the way back in, as it was left */ href: string; /** where its server says how it's going */ ask: string };

/**
 * The room of such a game that this page was opened from, by the address it came from (`document.referrer`): its 大厅 is
 * sometimes a slip too, and whoever came in by the game's own link has no table to go back to.
 */
export function roomLeft(from: string, origin: string): RoomLeft | null {
  let url: URL;
  try {
    url = new URL(from);
  } catch {
    return null;
  }
  if (url.origin !== origin) return null;
  for (const { game, at, server } of ROOMS) {
    const it = at.exec(url.pathname);
    if (!it) continue;
    const code = it[1] ?? url.searchParams.get("code")?.toUpperCase() ?? "";
    return it[1] || LETTERS.test(code) ? { game, href: url.pathname + url.search, ask: `${server}/api/rooms/${code}` } : null;
  }
  return null;
}
