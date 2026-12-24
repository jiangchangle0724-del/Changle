// 到此一游 is one of changle.ca's games: it lives at changle.ca/trip, and a game is started from a
// changle.ca table (an online room there). Every page, file and server call of the game sits under
// BASE; the table it came from is where its back buttons lead.

export const BASE = "/trip";

/** What each folder of files (and each script loaded later) holds, as a short mark: it goes into their
 * addresses, so a browser can keep a file without asking again, and a changed one is fetched. (The build
 * writes them, scripts/build.mjs; a test or a single-file page has none.) */
declare const __FILES__: Record<string, string>;
const MARKS: Record<string, string> = typeof __FILES__ === "undefined" ? {} : __FILES__;

/** Whether the game's pictures are there to ask for: not on a single-file page, opened from a folder. */
export const served = Object.keys(MARKS).length > 0;

/** The address of one of the game's files: `file("3d/click.toy")`, `file("world3d.js")`. */
export function file(path: string): string {
  const mark = MARKS[path.split("/")[0]];
  return `${BASE}/${path}${mark ? `?v=${mark}` : ""}`;
}

/** On changle.ca itself (not a computer running the game on its own for development or tests). */
export const onChangle = () => typeof location !== "undefined" && /(^|\.)changle\.ca$/.test(location.hostname);

const TABLE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/;

/** The changle.ca table code, from the room or from the link that brought this phone here. */
export function tableFrom(view: { table?: string | null } | null | undefined): string | null {
  if (view?.table && TABLE_RE.test(view.table)) return view.table;
  try {
    const q = new URLSearchParams(location.search).get("table")?.toUpperCase();
    if (q && TABLE_RE.test(q)) {
      sessionStorage.setItem("bt.table", q);
      return q;
    }
    const kept = sessionStorage.getItem("bt.table");
    return kept && TABLE_RE.test(kept) ? kept : null;
  } catch {
    return null;
  }
}

/** The changle.ca table's page: a phone's seat there, or the big screen's. */
export const tableUrl = (table: string, screen = false) => (screen ? `/tv/${table}` : `/#/r/${table}`);

/**
 * 变回玩家 on the big screen: this device plays from now on. At a table it sits down there first, and the table sends it
 * in as it does every phone; the note is what the table's page looks for then (site/src/online/config.ts, Intent).
 */
export function playHere(code: string, table: string | null) {
  try {
    if (table) sessionStorage.setItem("lazysusan.intent", JSON.stringify({ code: table, create: false, name: "", play: true }));
  } catch {
    // private mode: it sits down as anyone would
  }
  location.href = table ? `/t/${table}` : `${BASE}/r/${code}`;
}

/** The link that brings someone new to this game: the table on changle.ca when there is one. (`from`: how
 * it reached them, a code scanned or a link sent, for the site's own count of what brings people.) */
export const joinUrl = (code: string, table: string | null, from: "qr" | "friend") => `${location.origin}${table ? `/t/${table}` : `${BASE}/r/${code}`}?from=${from}`;

/**
 * Go back to the changle.ca table. `over` tells the table this game has ended, so the host's phone
 * closes it there and everyone lands back in the table's lobby.
 */
export function backToTable(table: string, opts: { screen?: boolean; over?: string } = {}) {
  try {
    if (opts.over) sessionStorage.setItem("trip.over", opts.over);
  } catch {
    // private mode: the host closes the game at the table by hand
  }
  location.href = tableUrl(table, opts.screen);
}
