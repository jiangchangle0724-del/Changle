// A game is started from a changle.ca table, and the table can end it: its host takes everyone back
// to the lobby there ("回大厅"), on the table's own page. A phone inside the game is on this page and
// hears nothing of that, so it asks the table what it is on, every few seconds, and follows it out.
import { onChangle } from "./base";

/**
 * How often a phone in the game asks its table what it is on. Short, so that people are out a
 * moment after the host, and so that a host who ends the game and opens it again straight away
 * (the table is in its lobby for the few seconds between) is still seen.
 */
export const TABLE_CHECK = 3000;

/** How long the notice that the game was ended stays up before the page goes back to the table. */
export const TABLE_LEAVE = 1500;

/**
 * Where changle.ca's tables answer for themselves: the site's room server. A computer running the
 * game on its own has no tables; a test names its stand-in (`bt.tables`).
 */
export function tablesAt(): string | null {
  if (onChangle()) return "https://rooms.changle.ca";
  try {
    return localStorage.getItem("bt.tables");
  } catch {
    return null;
  }
}

/**
 * What a table says about itself (`/room/CODE/info`), read for a phone in 到此一游: true when the
 * table is there and no longer on this game (back in its lobby, or on to another game). No answer,
 * a table that is gone, or one still on the game: stay.
 */
export function tableMovedOn(info: unknown): boolean {
  if (!info || typeof info !== "object") return false;
  const { exists, game } = info as { exists?: unknown; game?: unknown };
  return exists === true && game !== "trip";
}

/**
 * The table to follow, for whoever sees this view of the room: the one the game was started from,
 * until the game is over. The last screen stays: its results are there to be read and saved, and
 * its own buttons lead back to the table.
 */
export const followsTable = (v: { table: string | null; phase: string } | null | undefined): string | null => (v && v.table && v.phase !== "over" ? v.table : null);

/**
 * Keep an eye on the table: `gone` is called, once, when it has moved on. It is asked every few
 * seconds while the page is showing, and at once when it shows again (a phone back out of a
 * pocket). Returns the way to stop.
 */
export function followTable(table: string, gone: () => void, every = TABLE_CHECK): () => void {
  const at = tablesAt();
  if (!at) return () => {};
  let live = true;
  let asking = false;
  const ask = async () => {
    if (!live || asking || document.visibilityState === "hidden") return;
    asking = true;
    try {
      const res = await fetch(`${at}/room/${table}/info`, { cache: "no-store" });
      if (live && res.ok && tableMovedOn(await res.json())) {
        live = false;
        gone();
      }
    } catch {
      // out of signal, or the answer made no sense: asked again in a few seconds
    } finally {
      asking = false;
    }
  };
  const timer = setInterval(() => void ask(), every);
  const shown = () => void ask();
  document.addEventListener("visibilitychange", shown);
  void ask();
  return () => {
    live = false;
    clearInterval(timer);
    document.removeEventListener("visibilitychange", shown);
  };
}
