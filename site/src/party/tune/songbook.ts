import type { ListId } from "../../data/records";
import { checkRow, fromRow, knowMates, knowRecord, recordOf, type Song, type SongRow } from "../../shared/songs";
import { loadCharts } from "./charts";

/** One hand-picked record's songs: a few KB each (made by scripts/records.ts). */
const FILES = import.meta.glob<{ default: SongRow[] }>("../../data/records/*.ts");
const records = new Map<ListId, Promise<Song[]>>();
function loadRecord(id: ListId): Promise<Song[]> {
  let p = records.get(id);
  if (!p) {
    p = FILES[`../../data/records/${id}.ts`]()
      .then((m) => {
        knowRecord(
          id,
          m.default.map((r) => r[0]),
        );
        return m.default.map(fromRow);
      })
      .catch((e) => {
        records.delete(id);
        throw e;
      });
    records.set(id, p);
  }
  return p;
}

/** The hard level's wrong titles for a record: its singers' other songs (scripts/records.ts). */
const MATES = import.meta.glob<{ default: { of: Record<string, number[]>; rows: SongRow[] } }>("../../data/mates/*.ts");
async function loadMates(id: ListId) {
  const [songs, { default: m }] = await Promise.all([loadRecord(id), MATES[`../../data/mates/${id}.ts`]()]);
  const by = new Map([...songs, ...m.rows.map(fromRow)].map((s) => [s.id, s]));
  knowMates((s) => (m.of[s.id] ?? []).map((k) => by.get(k)).filter((x): x is Song => !!x));
}

/** The songs a pool draws from, and which of them every phone has: a record's own few, or the whole list. */
export function loadFor(pool: string, hard = false): Promise<{ all: Song[]; base: Song[] }> {
  const rec = recordOf(pool);
  if (rec) return Promise.all([loadRecord(rec), hard && loadMates(rec)]).then(([all]) => ({ all, base: all }));
  return loadSongbook().then((all) => ({ all, base: builtIn(all) }));
}

let book: Promise<Song[]> | null = null;
/** how many of the book's songs are the built-in list's (today's charts come after them) */
let built = 0;

/** The built-in song list (loaded on demand: it's big), plus today's charts when Apple answers in time. */
export function loadSongbook(): Promise<Song[]> {
  if (!book)
    book = (async () => {
      const [{ SONG_ROWS }, charts] = await Promise.all([import("../../data/songs"), loadCharts(4000)]);
      const list = SONG_ROWS.map(fromRow);
      built = list.length;
      const ids = new Set(list.map((s) => s.id));
      for (const r of charts.slice(0, 1000)) {
        const s = checkRow(r);
        if (s && !ids.has(s.id)) {
          ids.add(s.id);
          list.push(s);
        }
      }
      return list;
    })().catch((e) => {
      book = null;
      throw e;
    });
  return book;
}

/**
 * The built-in songs alone, without today's charts: every phone has the same ones, so a challenge's
 * songs and its four titles come from these (a phone tomorrow won't have today's charts).
 */
export const builtIn = (book: Song[]) => book.slice(0, built || book.length);
