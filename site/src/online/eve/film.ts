/**
 * The big screen's own film of the year (Steve, 2026-12-30: 「我会给你一些我朋友的2026年的视频和照片」): one video file, chosen on that
 * screen and kept in its browser. It never leaves it: friends' faces don't go up to the site, nor to anybody's phone. The page
 * opened again (a refresh, the iPad asleep for a while) still has it. A browser that can't keep it has it as long as the page.
 */
export type Film = { file: Blob; name: string; at: number };

let opened: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  opened ??= new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open("changle-eve", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("film");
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
const store = async (mode: IDBTransactionMode) => (await open()).transaction("film", mode).objectStore("film");

/** gone by itself after this long: it is for one night */
const DAYS = 10;

/** Puts it by; false: this browser can't, it lasts as long as the page. */
export async function keepFilm(film: Film): Promise<boolean> {
  try {
    await asked((await store("readwrite")).put(film, "film"));
    return true;
  } catch {
    return false;
  }
}
export async function keptFilm(): Promise<Film | null> {
  try {
    const f = await asked((await store("readonly")).get("film") as IDBRequest<Film | undefined>);
    if (!f || !(f.file instanceof Blob)) return null;
    if (Date.now() - f.at > DAYS * 86_400_000) {
      await dropFilm();
      return null;
    }
    return f;
  } catch {
    return null;
  }
}
export async function dropFilm(): Promise<void> {
  try {
    await asked((await store("readwrite")).clear());
  } catch {
    /* nothing kept */
  }
}
