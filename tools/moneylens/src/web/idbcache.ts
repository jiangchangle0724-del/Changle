/**
 * This device's copy of the vault, in the browser's own storage (IndexedDB): the `Cache` that
 * vault/sync.ts asks for. It holds what `Kept` holds and nothing else: sealed blobs, their ids
 * and version numbers, the vault's id and how far the last pull reached. No key, no record, no
 * field (VAULT-3, VAULT-4, T-24). The store seals before it saves; nothing here could unseal.
 *
 * One page at a time. Two tabs of one browser share this storage, and each would keep its own
 * picture of it in memory and write over the other's. So a page takes the cache with `holdCache`,
 * which gives it to one page and tells any other that it is taken. The hold ends when the page
 * lets go or goes away, however it goes (it is a Web Lock, kept by the browser, not a note in
 * storage that a crash would leave behind).
 *
 * Safari empties a site's storage after seven days without a visit, and a private window keeps
 * none. So this is a cache: the server's copy is the durable one, and what only this device
 * holds has to be shown as such.
 */
import type { Cache, Kept } from "../vault/sync";

const META = "meta";
const CHUNKS = "chunks";
/** The one record in `meta`. */
const IT = "vault";

type Meta = { vault: string; cursor: number };

const asked = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("cache: the browser's storage refused"));
  });

const finished = (tx: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = tx.onerror = () => reject(tx.error ?? new Error("cache: nothing was written"));
  });

const isBlob = (x: unknown): x is Uint8Array => x instanceof Uint8Array;

/** Opens the cache. Use `holdCache` in a page: this alone does not stop a second tab. */
export async function openCache(name: string): Promise<Cache & { close(): void }> {
  let shut = false;
  const connect = async (): Promise<IDBDatabase> => {
    const opening = indexedDB.open(name, 1);
    opening.onupgradeneeded = () => {
      opening.result.createObjectStore(META);
      opening.result.createObjectStore(CHUNKS, { keyPath: "id" });
    };
    const made = await asked(opening);
    // another page asking for a newer layout must not wait on this one for ever
    made.onversionchange = () => made.close();
    return made;
  };
  let db = await connect();
  /**
   * One piece of work on the storage. A phone may close the storage of a page left in the background for long; the page
   * still holds the copy (`holdCache`), so it is opened again, once, and the work done there. The work starts its
   * transaction before it waits for anything: a connection that was closed refuses that, and nothing was begun.
   */
  const on = async <T>(work: (db: IDBDatabase) => Promise<T>): Promise<T> => {
    try {
      return await work(db);
    } catch (error) {
      if (shut || !(error instanceof DOMException) || error.name !== "InvalidStateError") throw error;
      db = await connect();
      if (shut) db.close(); // (let go of meanwhile: the work below is refused, as it would have been)
      return work(db);
    }
  };

  return {
    load: () => on(async (db) => {
      const tx = db.transaction([META, CHUNKS], "readonly");
      const [meta, chunks] = await Promise.all([asked(tx.objectStore(META).get(IT) as IDBRequest<Meta | undefined>), asked(tx.objectStore(CHUNKS).getAll() as IDBRequest<unknown[]>)]);
      if (!meta || typeof meta.vault !== "string") return null;
      // Whatever is in storage is handed on as it is and checked by the store, which drops what makes no sense.
      const kept: Kept[] = [];
      for (const x of chunks) {
        const c = x as Partial<Kept>;
        kept.push({ id: c.id as string, version: c.version as number, ...(isBlob(c.base) ? { base: c.base } : {}), ...(isBlob(c.local) ? { local: c.local } : {}), ...(isBlob(c.sent) ? { sent: c.sent } : {}) });
      }
      return { vault: meta.vault, cursor: meta.cursor, chunks: kept };
    }),

    /** One transaction: all of it is written or none of it. It is on disk when this returns. */
    save: (vault, change) => on(async (db) => {
      const tx = db.transaction([META, CHUNKS], "readwrite", { durability: "strict" });
      const end = finished(tx);
      const meta = tx.objectStore(META);
      const chunks = tx.objectStore(CHUNKS);
      const was = meta.get(IT) as IDBRequest<Meta | undefined>;
      let failure: unknown;
      was.onsuccess = () => {
        try {
          // a cache holds one vault; the store empties it before it uses it for another
          if (was.result && was.result.vault !== vault) throw new Error("cache: it holds another vault");
          meta.put({ vault, cursor: change.cursor } satisfies Meta, IT);
          for (const kept of change.put) chunks.put({ id: kept.id, version: kept.version, ...(kept.base ? { base: kept.base } : {}), ...(kept.local ? { local: kept.local } : {}), ...(kept.sent ? { sent: kept.sent } : {}) } satisfies Kept);
          for (const id of change.drop) chunks.delete(id);
        } catch (error) {
          // Whatever was asked for before this goes with it: a save is all or nothing.
          failure = error;
          tx.abort();
        }
      };
      try {
        await end;
      } catch (error) {
        throw failure ?? error;
      }
    }),

    clear: () => on(async (db) => {
      const tx = db.transaction([META, CHUNKS], "readwrite", { durability: "strict" });
      const end = finished(tx);
      tx.objectStore(META).clear();
      tx.objectStore(CHUNKS).clear();
      await end;
    }),

    close() {
      shut = true;
      db.close();
    },
  };
}

/**
 * `release(after)`: lets go of the copy once `after` has settled (what the screen was still writing into it: its last
 * flush), and at once without it. Until then this page does not take the copy again (`holdCache` waits), so the next
 * screen opens what the last one wrote (the review of the transactions screen, finding 2).
 */
export type Held = { cache: Cache; release(after?: Promise<unknown>): void };

/**
 * This page's copy, held or being taken by a screen, until that screen lets it go: the next to take it waits for that.
 * A screen that goes while it is still taking the copy lets it go once it has it, so the next waits for that too;
 * otherwise a quick step from one screen to the next found the copy held by the first and called it "another tab".
 */
let letting: Promise<void> = Promise.resolve();
/**
 * How long a screen waits for the one before it to let go of the copy, before asking for it anyway: a screen that never
 * lets go then makes the next one see the copy taken, as before, rather than wait without a word (the review of 1.22,
 * finding 5).
 */
export const TURN_WAIT_MS = 10_000;

/**
 * Empties this device's copy when the account holds no vault (it was erased, here or elsewhere): what a vault left
 * on a device goes with it, sealed or not. Not when another tab of this browser holds the copy, or the browser keeps
 * nothing: then there is nothing to be done from here. True: a copy was there, and was emptied.
 */
export async function forgetCache(name = "moneylens"): Promise<boolean> {
  const held = await holdCache(name);
  if (typeof held !== "object") return false;
  try {
    if ((await held.cache.load()) === null) return false;
    await held.cache.clear();
    return true;
  } catch {
    return false;
  } finally {
    held.release();
  }
}

/**
 * Takes this device's cache for this page. "taken": another page of this browser has it (say so,
 * and let the person go to that page). "unavailable": this browser gives the page no storage it
 * can hold alone (a private window, storage switched off, a very old browser); the app can run
 * on a cache in memory and say that nothing is kept on this device.
 */
export async function holdCache(name = "moneylens", wait = TURN_WAIT_MS): Promise<Held | "taken" | "unavailable"> {
  if (typeof navigator === "undefined" || !navigator.locks || typeof indexedDB === "undefined") return "unavailable";
  // (a screen of this page that went, or is going, is done with the copy first: what it was writing is written, then
  // let go of; and the next screen to ask waits for this one in the same way)
  let settle!: () => void;
  const settled = new Promise<void>((resolve) => (settle = resolve));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const waited = Promise.race([letting, new Promise<void>((resolve) => (timer = setTimeout(resolve, wait)))]).finally(() => clearTimeout(timer));
  letting = waited.then(() => settled);
  await waited;
  let release!: () => void;
  const until = new Promise<void>((resolve) => (release = resolve));
  // Three answers, kept apart: the lock was given; another page has it; or the browser would not say (a policy that
  // refuses locks, say), which is no storage this page can hold alone and not "another tab".
  const got = await new Promise<"held" | "taken" | "unavailable">((resolve) => {
    try {
      navigator.locks
        // the lock is held for as long as the promise the callback returns is pending
        .request(`${name}/cache`, { ifAvailable: true }, (lock) => {
          resolve(lock ? "held" : "taken");
          return lock ? until : undefined;
        })
        .catch(() => resolve("unavailable"));
    } catch {
      resolve("unavailable");
    }
  });
  if (got !== "held") {
    settle();
    return got;
  }
  try {
    const cache = await openCache(name);
    let gone = false;
    return {
      cache,
      release(after) {
        if (gone) return;
        gone = true;
        void Promise.resolve(after)
          .catch(() => undefined)
          .then(() => {
            try {
              cache.close();
            } finally {
              release();
              settle();
            }
          });
      },
    };
  } catch {
    release();
    settle();
    return "unavailable";
  }
}
