/**
 * One opening of this device's copy for all the screens of an open vault (web/app/ui/room.ts), and a copy whose storage
 * a phone closed behind it (src/web/idbcache.ts). The browser's locks and storage are stand-ins, as in
 * tests/cache-turns.test.ts; the real ones are scripts/check-cache.ts's and scripts/check-app.ts's. Everything is invented.
 */
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { openCache } from "../src/web/idbcache";
import { BOOK } from "../src/app/ledger";
import { MemoryCache } from "../src/vault/memory";
import { Store, type Remote } from "../src/vault/sync";
import { closeRoom, LINGER_MS, openRoom, type Room } from "../web/app/ui/room";
import { idOf, testVault } from "./vaulthelp";

const turns = async (n = 4): Promise<void> => { for (let i = 0; i < n; i++) await new Promise((resolve) => setImmediate(resolve)); };
/** Waits for what the browser's cryptography does in its own time, without the clock (a test may have stopped it). */
const until = async (holds: () => Promise<boolean>, what: string): Promise<void> => {
  for (let i = 0; i < 500; i++) {
    if (await holds()) return;
    await turns(1);
  }
  assert.fail(what);
};
const account = (n: number) => ({ id: idOf(n), kind: "chequing", currency: "CAD", name: `Invented ${n}` });

/** A browser with locks and storage of its own; `disk` is what the storage holds, and `refuse` makes it refuse to be read or written. */
async function inBrowser(t: TestContext, run: (it: { locks: Set<string>; disk: MemoryCache; opens: () => number; closes: () => number; refuse: (now: "save" | "load" | null) => void }) => Promise<void>): Promise<void> {
  const before = [Object.getOwnPropertyDescriptor(globalThis, "navigator"), Object.getOwnPropertyDescriptor(globalThis, "indexedDB")];
  const locks = new Set<string>();
  let opens = 0, closes = 0, refusing: "save" | "load" | null = null;
  class Disk extends MemoryCache {
    override async load(): ReturnType<MemoryCache["load"]> {
      if (refusing === "load") throw new Error("invented: the storage is broken");
      return super.load();
    }
    override async save(...args: Parameters<MemoryCache["save"]>): Promise<void> {
      if (refusing === "save") throw new DOMException("invented: the disk is full", "QuotaExceededError");
      return super.save(...args);
    }
  }
  const disk = new Disk();
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { locks: {
    async request(name: string, _options: { ifAvailable: boolean }, callback: (lock: object | null) => unknown) {
      if (locks.has(name)) return callback(null);
      locks.add(name);
      try { return await callback({ name }); } finally { locks.delete(name); }
    },
  } } });
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: {
    open() {
      opens++;
      const request = { result: { close: () => void closes++ }, onsuccess: null as null | (() => void) };
      queueMicrotask(() => request.onsuccess?.());
      return request;
    },
  } });
  const realOpen = Store.open.bind(Store);
  const opening = t.mock.method(Store, "open", (vault: Parameters<typeof Store.open>[0]) => realOpen(vault, disk));
  try {
    await run({ locks, disk, opens: () => opens, closes: () => closes, refuse: (now) => (refusing = now) });
  } finally {
    refusing = null;
    closeRoom();
    await turns();
    opening.mock.restore();
    for (const [index, name] of ["navigator", "indexedDB"].entries()) {
      const descriptor = before[index];
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
}
const got = (room: Room | "taken"): Room => (assert.notEqual(room, "taken"), room as Room);

test("the next screen has the last one's records at once, while what the last one was sending still waits for its answer", async (t) => {
  await inBrowser(t, async ({ locks, opens }) => {
    const vault = await testVault();
    const first = got(await openRoom(vault));
    let answer!: () => void;
    const silent: Remote = { pull: () => new Promise((_, reject) => { answer = () => reject(new Error("invented: no answer")); }), push: async () => assert.fail("nothing is sent before the answer") };
    const sending = first.store.sync(silent);
    await turns(1);
    assert.ok(first.store.add("account", BOOK, account(1)).ok);
    first.release();
    const next = got(await openRoom(vault));
    assert.equal(next.store, first.store);
    assert.equal(next.store.list("account").length, 1);
    assert.deepEqual([opens(), locks.size], [1, 1]);
    // letting go twice is letting go once: the next screen still holds it
    first.release();
    answer();
    assert.equal((await sending).ok, false);
    next.release();
  });
});

test("with no screen holding it the copy stays open for half a minute, for the next one; then it is let go, and another tab can take it", async (t) => {
  await inBrowser(t, async ({ locks, disk, opens, closes }) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const vault = await testVault();
    const first = got(await openRoom(vault));
    first.store.add("account", BOOK, account(1));
    first.release();
    await until(async () => ((await disk.load())?.chunks.length ?? 0) > 0, "what the screen changed is written as it goes, not half a minute later");
    t.mock.timers.tick(LINGER_MS - 1);
    const next = got(await openRoom(vault)); // a menu, say, and then the next screen
    assert.equal(next.store, first.store);
    t.mock.timers.tick(LINGER_MS * 2);
    await turns();
    assert.deepEqual([locks.size, closes()], [1, 0], "held while a screen shows it, however long");
    next.release();
    t.mock.timers.tick(LINGER_MS);
    await until(async () => locks.size === 0 && closes() === 1, "let go of, once");
    const later = got(await openRoom(vault));
    assert.notEqual(later.store, first.store);
    assert.equal(later.store.list("account").length, 1, "read from the device");
    assert.equal(opens(), 2);
    later.release();
    t.mock.timers.reset();
  });
});

test("a vault that locks or goes takes its records with it at once, once what was changed is written; the next vault opens a copy of its own", async (t) => {
  await inBrowser(t, async ({ locks, disk, opens, closes }) => {
    const vault = await testVault();
    const first = got(await openRoom(vault));
    first.store.add("account", BOOK, account(1));
    first.release();
    closeRoom();
    closeRoom(); // (nothing is open: nothing happens)
    await until(async () => locks.size === 0 && closes() === 1, "closed at once");
    assert.ok((await disk.load())!.chunks.length > 0);
    const again = got(await openRoom(vault));
    assert.notEqual(again.store, first.store);
    // another vault, without being told that the one before it went: the copy is closed first all the same
    const other = got(await openRoom(await testVault()));
    assert.notEqual(other.store, again.store);
    assert.deepEqual([opens(), closes(), locks.size], [3, 2, 1]);
    again.release();
    other.release();
  });
});

test("a copy another tab has, or one that will not open, is asked for again by the next screen", async (t) => {
  await inBrowser(t, async ({ locks, opens, refuse }) => {
    const vault = await testVault();
    locks.add("moneylens/cache");
    assert.equal(await openRoom(vault), "taken");
    locks.clear();
    const room = got(await openRoom(vault));
    room.release();
    closeRoom();
    await until(async () => locks.size === 0, "let go of");
    refuse("load");
    await assert.rejects(openRoom(vault), /broken/);
    await until(async () => locks.size === 0, "let go of, not held by a screen that has nothing");
    refuse(null);
    got(await openRoom(vault)).release();
    assert.equal(opens(), 3);
  });
});

test("a copy that will not be written is opened anew for the next screen, so that what it shows is what this device holds", async (t) => {
  await inBrowser(t, async ({ refuse }) => {
    const vault = await testVault();
    const first = got(await openRoom(vault));
    first.store.add("account", BOOK, account(1));
    refuse("save");
    first.release();
    await first.store.flush().catch(() => undefined); // (in turn: after the one the screen's going asked for)
    await turns();
    const next = got(await openRoom(vault));
    assert.notEqual(next.store, first.store);
    assert.equal(next.store.list("account").length, 0);
    refuse(null);
    // it takes writes again: kept, and shared again
    next.store.add("account", BOOK, account(2));
    next.release();
    await next.store.flush();
    await turns();
    const third = got(await openRoom(vault));
    assert.equal(third.store, next.store);
    third.release();
  });
});

test("a window that keeps nothing: each screen has a copy of its own in memory, as it always had", async () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: {} });
  try {
    const vault = await testVault();
    const first = got(await openRoom(vault));
    assert.equal(first.cache, "none");
    first.release();
    const next = got(await openRoom(vault));
    assert.notEqual(next.store, first.store);
    next.release();
  } finally {
    closeRoom();
    if (had) Object.defineProperty(globalThis, "navigator", had);
    else Reflect.deleteProperty(globalThis, "navigator");
  }
});

test("storage that a phone closed behind a page left for long is opened again, once; what was let go of is not", async () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  let opens = 0, gone = false, cleared = 0;
  const connection = () => {
    let closed = false;
    return {
      close: () => void (closed = true),
      transaction() {
        if (closed || gone) throw new DOMException("invented: the connection is closing", "InvalidStateError");
        const tx = { oncomplete: null as null | (() => void), objectStore: () => ({ clear: () => void cleared++ }) };
        queueMicrotask(() => tx.oncomplete?.());
        return tx;
      },
    };
  };
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: {
    open() {
      opens++;
      if (opens > 1) gone = false; // (a new connection works again)
      const request = { result: connection(), onsuccess: null as null | (() => void) };
      queueMicrotask(() => request.onsuccess?.());
      return request;
    },
  } });
  try {
    const cache = await openCache("invented");
    await cache.clear();
    assert.deepEqual([opens, cleared], [1, 2]);
    gone = true;
    await cache.clear();
    assert.deepEqual([opens, cleared], [2, 4], "opened again, and the work done there");
    cache.close();
    await assert.rejects(cache.clear(), (error: unknown) => error instanceof DOMException && error.name === "InvalidStateError");
    assert.equal(opens, 2, "a copy this page let go of is not opened behind its back");
  } finally {
    if (had) Object.defineProperty(globalThis, "indexedDB", had);
    else Reflect.deleteProperty(globalThis, "indexedDB");
  }
});
