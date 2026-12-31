// The list someone pasted on the 开店 page before they had a shop (T121): kept on this phone while they apply and wait, for
// the shop's own editor to put in (ui/PasteSheet.tsx), and gone once it has, or after a month. The editor opens with it
// once by itself; closed without adding, it's there again only when it's asked for.
const KEY = "tuan.list";
/** What a price list may be chosen from (T190, ui/table-text.ts): with those that can't be read, which are told what to do instead. */
export const TABLE_FILES =
  ".xlsx,.xlsm,.xls,.csv,.tsv,.txt,.docx,.doc,.numbers,.pdf,text/csv,text/comma-separated-values,text/plain,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const FOR_MS = 30 * 86_400_000;

interface Kept {
  text: string;
  at: number;
  seen?: boolean;
}
function read(): Kept | null {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Kept> | null;
    if (kept && typeof kept.text === "string" && typeof kept.at === "number" && Date.now() - kept.at < FOR_MS) return kept as Kept;
    if (kept) dropList();
  } catch {
    // (not there, or not one)
  }
  return null;
}
function write(kept: Kept): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // (no room, or none allowed: it can be pasted again)
  }
}

/** (as much as is read of one: src/engine/paste.ts) */
export const keepList = (text: string): void => write({ text: text.slice(0, 80_000), at: Date.now() });
/** The list kept here, or "". */
export const keptList = (): string => read()?.text ?? "";
/** One's here that no editor has opened with yet. */
export const listWaits = (): boolean => {
  const kept = read();
  return kept !== null && !kept.seen;
};
export function sawList(): void {
  const kept = read();
  if (kept && !kept.seen) write({ ...kept, seen: true });
}
export function dropList(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // (then it isn't there)
  }
  void keepPictures([]);
}

/** Where the pictures of a price list that was a file (T191) are kept beside it: they're too much for the store above. */
const store = (mode: IDBTransactionMode): Promise<IDBObjectStore> =>
  new Promise((done, fail) => {
    const asked = indexedDB.open(KEY, 1);
    asked.onupgradeneeded = () => asked.result.createObjectStore("pictures");
    asked.onsuccess = () => done(asked.result.transaction("pictures", mode).objectStore("pictures"));
    asked.onerror = () => fail(asked.error);
  });
/** In place of the ones that were there; none: they're let go. (Their bytes, not the files: Safari won't keep those in a private window.) */
export async function keepPictures(pictures: readonly Blob[]): Promise<void> {
  try {
    const bytes = await Promise.all(pictures.map(async (one) => ({ type: one.type, data: await one.arrayBuffer() })));
    const kept = await store("readwrite");
    if (bytes.length) kept.put(bytes, "last");
    else kept.clear();
  } catch {
    // (no room, or none allowed: the file can be chosen again)
  }
}
export const keptPictures = (): Promise<readonly Blob[]> =>
  store("readonly")
    .then((kept) => new Promise<readonly Blob[]>((done) => {
      const asked = kept.get("last") as IDBRequest<{ type: string; data: ArrayBuffer }[] | undefined>;
      asked.onsuccess = () => done((asked.result ?? []).map(({ type, data }) => new Blob([data], { type })));
      asked.onerror = () => done([]);
    }))
    .catch(() => []);
