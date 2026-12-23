/**
 * Everyone's 公仔 on their account (src/shared/toy.ts; made at /me/toy): what it wears, and its
 * portraits, drawn on the phone that dressed it. Like the AI figure it stays when another face shows,
 * so putting it back is one tap: `shown` says whether it's the face people see now.
 */
import { rowsIn, SEAT, SEATED } from "../src/shared/seat";
import { checkToy, type Toy } from "../src/shared/toy";

type Row = Record<string, SqlStorageValue>;

export function toyTables(sql: SqlStorage) {
  sql.exec(
    `CREATE TABLE IF NOT EXISTS toys (user_id TEXT PRIMARY KEY, toy TEXT NOT NULL, mime TEXT NOT NULL, full BLOB NOT NULL, round BLOB NOT NULL, cut BLOB, cut_mime TEXT NOT NULL DEFAULT '', shown INTEGER NOT NULL DEFAULT 1, ver INTEGER NOT NULL DEFAULT 1, updated_at INTEGER NOT NULL)`,
  );
  // `seat`: it at a table, in every mood (src/shared/seat.ts); none for one saved before there was one
  const has = sql.exec(`PRAGMA table_info(toys)`).toArray().map((r) => r.name);
  if (!has.includes("seat")) sql.exec(`ALTER TABLE toys ADD COLUMN seat BLOB`);
  // how many rows of moods it has: the first ones had three
  if (!has.includes("seat_rows")) sql.exec(`ALTER TABLE toys ADD COLUMN seat_rows INTEGER NOT NULL DEFAULT 3`);
}

/** `seated`: there's a picture of it at a table, with every mood there is now. `fg`: the version of its see-through picture for the games' stages, 0 for none (far above the AI figures' own numbers, so no phone keeps the wrong one; from SEATED up, there's one of it at a table as well) */
export type HerToy = { toy: Toy; shown: boolean; seated: boolean; fg: number };
const STAGE = 1_000_000;

export function toyOf(sql: SqlStorage, id: string): HerToy | null {
  const r = sql.exec(`SELECT toy, shown, cut IS NOT NULL AS has_cut, seat IS NOT NULL AS has_seat, seat_rows, ver FROM toys WHERE user_id = ?`, id).toArray()[0] as Row | undefined;
  if (!r) return null;
  let raw: unknown = null;
  try {
    raw = JSON.parse(String(r.toy));
  } catch {
    /* the first toy, then */
  }
  const shown = Number(r.shown) === 1;
  const seat = Number(r.has_seat) === 1;
  return { toy: checkToy(raw), shown, seated: seat && Number(r.seat_rows) >= SEAT.rows, fg: shown && Number(r.has_cut) === 1 ? (seat ? SEATED : STAGE) + Number(r.ver) : 0 };
}

type Picture = { bytes: ArrayBuffer; mime: string };

/** Kept, and the face people see from now on. */
export function keepToy(sql: SqlStorage, id: string, t: { toy: Toy; full: ArrayBuffer; round: ArrayBuffer; mime: string; cut: Picture | null; /** a JPEG (shared/seat.ts) */ seat: ArrayBuffer | null }, now: number) {
  sql.exec(
    `INSERT INTO toys (user_id, toy, mime, full, round, cut, cut_mime, seat, seat_rows, shown, ver, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?) ON CONFLICT(user_id) DO UPDATE SET toy = excluded.toy, mime = excluded.mime, full = excluded.full, round = excluded.round, cut = excluded.cut, cut_mime = excluded.cut_mime, seat = excluded.seat, seat_rows = excluded.seat_rows, shown = 1, ver = toys.ver + 1, updated_at = excluded.updated_at`,
    id,
    JSON.stringify(t.toy),
    t.mime,
    t.full,
    t.round,
    t.cut?.bytes ?? null,
    t.cut?.mime ?? "",
    t.seat,
    t.seat ? rowsIn(t.seat) : 0,
    now,
  );
  newFace(sql, id);
}

/** It at a table, for a toy saved before there was such a picture, or whose has fewer moods. False: there's no toy. */
export function seatToy(sql: SqlStorage, id: string, seat: ArrayBuffer): boolean {
  if (!sql.exec(`SELECT user_id FROM toys WHERE user_id = ?`, id).toArray().length) return false;
  sql.exec(`UPDATE toys SET seat = ?, seat_rows = ?, ver = ver + 1 WHERE user_id = ?`, seat, rowsIn(seat), id);
  return true;
}

/** Back on show. False: there isn't one. */
export function showToy(sql: SqlStorage, id: string): boolean {
  if (!sql.exec(`SELECT user_id FROM toys WHERE user_id = ?`, id).toArray().length) return false;
  sql.exec(`UPDATE toys SET shown = 1 WHERE user_id = ?`, id);
  newFace(sql, id);
  return true;
}
/** Another face shows now (or none); it's kept. */
export function hideToy(sql: SqlStorage, id: string) {
  sql.exec(`UPDATE toys SET shown = 0 WHERE user_id = ?`, id);
}

/** the picture asked for, while the toy is the face they show */
export function toyPicture(sql: SqlStorage, id: string, which: "round" | "full" | "cut" | "seat"): Picture | null {
  const col = which === "cut" ? "cut AS data, cut_mime AS mime" : which === "seat" ? "seat AS data, 'image/jpeg' AS mime" : `${which} AS data, mime`;
  const r = sql.exec(`SELECT ${col} FROM toys WHERE user_id = ? AND shown = 1`, id).toArray()[0] as Row | undefined;
  return r?.data ? { bytes: r.data as ArrayBuffer, mime: String(r.mime) || "image/jpeg" } : null;
}

/** every phone asks for the new picture: they're kept for good under their number */
function newFace(sql: SqlStorage, id: string) {
  sql.exec(`UPDATE users SET av = ABS(av) + 1 WHERE id = ?`, id);
}
