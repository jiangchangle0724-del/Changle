/**
 * 打碟 · the TV's own shelf (Steve on Dec 22: "我自己上传的MP4视频为什么直接没了"): the song and video files
 * phones sent this computer, and its host's own, kept in this browser (IndexedDB), so the page opened
 * again (a refresh, a new version of the site, the TV asleep for a while) still has them; before, they
 * lived in the page's memory alone and went with it, off the 歌单 too. Never uploaded; gone by
 * themselves after a week, the oldest first when there are too many, and all at once with 清空.
 * A browser that can't keep them (a private window, a full disk): they last as long as the page, as before.
 */
import type { LocalSong } from "./LocalDj";

/** a file's row: the song as the booth knows it, whose table it came to, when, how big */
type Row = LocalSong & { table: string; at: number; size: number };

export const SHELF = { days: 7, bytes: 3 * 1024 * 1024 * 1024, files: 200 };

/** Which rows go: too old, then the oldest while there's too much of it. Pure, for the tests. */
export function outgrown(rows: { id: string; at: number; size: number }[], now: number): string[] {
  const out: string[] = [];
  let n = 0;
  let bytes = 0;
  for (const r of [...rows].sort((a, b) => b.at - a.at)) {
    n++;
    bytes += r.size;
    if (now - r.at > SHELF.days * 86_400_000 || n > SHELF.files || (bytes > SHELF.bytes && n > 1)) out.push(r.id);
  }
  return out;
}

let opened: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  opened ??= new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open("changle-dj-shelf", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("files", { keyPath: "id" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
    r.onblocked = () => no(new Error("blocked"));
  }).catch((e) => {
    opened = null;
    throw e;
  });
  return opened;
}
const asked = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
const store = async (mode: IDBTransactionMode) => (await open()).transaction("files", mode).objectStore("files");

/** Puts a file on the shelf; what no longer fits goes. Never throws. */
export async function keepFile(song: LocalSong, table: string): Promise<void> {
  try {
    const row: Row = { ...song, table, at: Date.now(), size: song.file.size };
    await asked((await store("readwrite")).put(row));
    void navigator.storage?.persist?.().catch(() => {});
    const rows = await asked((await store("readonly")).getAll() as IDBRequest<Row[]>);
    const gone = outgrown(rows, Date.now());
    if (gone.length) {
      const s = await store("readwrite");
      for (const id of gone) s.delete(id);
    }
  } catch {
    /* kept for as long as the page lives */
  }
}

/** Everything on the shelf, oldest first. One sent to another table (another night) is this computer's now, nobody's in particular. */
export async function shelved(table: string): Promise<LocalSong[]> {
  try {
    const rows = await asked((await store("readonly")).getAll() as IDBRequest<Row[]>);
    const gone = new Set(outgrown(rows, Date.now()));
    if (gone.size) {
      const s = await store("readwrite");
      for (const id of gone) s.delete(id);
    }
    return rows
      .filter((r) => !gone.has(r.id) && r.file instanceof Blob)
      .sort((a, b) => a.at - b.at)
      .map(({ table: t, at: _at, size: _size, by, ...song }) => (by && t === table ? { ...song, by } : song));
  } catch {
    return [];
  }
}

/** 清空. */
export async function clearShelf(): Promise<void> {
  try {
    await asked((await store("readwrite")).clear());
  } catch {
    /* nothing kept */
  }
}
