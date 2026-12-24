// 藏在人群里 is one of changle.ca's games: it lives at changle.ca/hide, and a game is started from a
// changle.ca table (an online room there). Every page, file and server call of the game sits under
// BASE; the table it came from is where its back buttons lead.

export const BASE = "/hide";

/** the art's files, each with a mark of what's in it (scripts/build.mjs); none when the code runs unbuilt, in the tests */
declare const ART_MARKS: Record<string, string> | undefined;
/**
 * A picture, a model or a sound's address. The mark changes with the file, so a phone keeps what it has
 * for good (dist/client/_headers) and fetches again only what a release changed.
 */
export const art = (name: string): string => {
  const mark = typeof ART_MARKS === "undefined" ? undefined : ART_MARKS[name];
  return `${BASE}/art/${name}${mark ? `?v=${mark}` : ""}`;
};

/** On changle.ca itself (not a computer running the game on its own for development or tests). */
export const onChangle = () => typeof location !== "undefined" && /(^|\.)changle\.ca$/.test(location.hostname);

const TABLE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/;

function session(key: string, value?: string | null): string | null {
  try {
    if (value === undefined) return sessionStorage.getItem(key);
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    // no session storage: every visit counts as the first
  }
  return null;
}

/** The changle.ca table code: from the room, or from the link that brought this phone here. */
export function tableFrom(view: { table?: string | null } | null | undefined): string | null {
  if (view?.table && TABLE_RE.test(view.table)) return view.table;
  try {
    const asked = new URLSearchParams(location.search).get("table")?.toUpperCase();
    if (asked && TABLE_RE.test(asked)) {
      session("hc.table", asked);
      return asked;
    }
  } catch {
    // no address to read
  }
  const kept = session("hc.table");
  return kept && TABLE_RE.test(kept) ? kept : null;
}

/** The changle.ca table's page: a phone's seat there, or the big screen's. */
export const tableUrl = (table: string, screen = false) => (screen ? `/tv/${table}` : `/t/${table}`);

/**
 * 变回玩家 on the big screen: this device plays from now on. At a table it sits down there first, and the table sends it
 * in as it does every phone; the note is what the table's page looks for then (site/src/online/config.ts, Intent).
 */
export function playHere(code: string, table: string | null) {
  if (table) session("lazysusan.intent", JSON.stringify({ code: table, create: false, name: "", play: true }));
  location.href = table ? tableUrl(table) : `${BASE}/r/${code}`;
}

/** The link that brings someone new to this game: the table on changle.ca when there is one. */
export const joinUrl = (code: string, table: string | null) => (table ? `${location.origin}/t/${table}` : `${location.origin}${BASE}/r/${code}`);

/** This game's big screen, for a TV or a computer. */
export const screenUrl = (code: string, table: string | null) => `${BASE}/tv/${code}${table ? `?table=${table}` : ""}`;

/**
 * Go back to the changle.ca table. `over` tells the table the game has ended, so the host's phone
 * closes it there and everyone lands back in the table's lobby.
 */
export function backToTable(table: string, opts: { screen?: boolean; over?: string } = {}) {
  if (opts.over) session(opts.screen ? "hide.over.tv" : "hide.over", opts.over);
  location.href = tableUrl(table, opts.screen);
}

export type Route =
  | { kind: "home" }
  | { kind: "room"; code: string; role: "player" | "screen" }
  /** by yourself; `today`: it opens on 今日一关 (ui/Today.tsx), maybe with a friend's time to beat (?c=) */
  | { kind: "practice"; today?: true }
  | { kind: "credits" };

/** Which page this is, from the address. */
export function routeOf(pathname: string): Route {
  const path = pathname.startsWith(BASE) ? pathname.slice(BASE.length) || "/" : pathname;
  let match = /^\/tv\/(\d{4})\/?$/.exec(path);
  if (match) return { kind: "room", code: match[1], role: "screen" };
  match = /^\/r\/(\d{4})\/?$/.exec(path);
  if (match) return { kind: "room", code: match[1], role: "player" };
  if (/^\/practice\/?$/.test(path)) return { kind: "practice" };
  if (/^\/today\/?$/.test(path)) return { kind: "practice", today: true };
  if (/^\/credits\/?$/.test(path)) return { kind: "credits" };
  return { kind: "home" };
}
