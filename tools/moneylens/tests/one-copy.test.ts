/**
 * One opening of this device's copy for all the screens of an open vault (web/app/ui/room.ts), and a copy whose storage
 * a phone closed behind it (src/web/idbcache.ts). The browser's locks and storage are stand-ins, as in
 * tests/cache-turns.test.ts; the real ones are scripts/check-cache.ts's and scripts/check-app.ts's. Everything is invented.
 */
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { openCache } from "../src/web/idbcache";
import { BOOK } from "../src/app/ledger";
import { MemoryCache, MemoryRemote } from "../src/vault/memory";
import { Store, type Remote, type Synced } from "../src/vault/sync";
import { closeRoom, LINGER_MS, openRoom, priced, renewing, roomRemote, sendOn, type Room } from "../web/app/ui/room";
import { idOf, testVault } from "./vaulthelp";

const turns = async (n = 4): Promise<void> => { for (let i = 0; i < n; i++) await new Promise((resolve) => setImmediate(resolve)); };
/** Waits for what the browser's cryptography does in its own time, without the clock (a test may have stopped it). */
const until = async (holds: () => Promise<boolean>, what: string): Promise<void> => {
  for (const start = process.hrtime.bigint(); process.hrtime.bigint() - start < 5_000_000_000n; ) {
    if (await holds()) return;
    await turns(1);
  }
  assert.fail(what);
};
const account = (n: number) => ({ id: idOf(n), kind: "chequing", currency: "CAD", name: `Invented ${n}` });

/**
 * A browser with locks and storage of its own; `disk` is what the storage holds, `refuse` makes it refuse to be read or
 * written, and with `hold` it takes until then to be emptied.
 */
async function inBrowser(t: TestContext, run: (it: { locks: Set<string>; disk: MemoryCache; opens: () => number; closes: () => number; refuse: (now: "save" | "load" | null) => void; hold: (until: Promise<void>) => void }) => Promise<void>): Promise<void> {
  const before = [Object.getOwnPropertyDescriptor(globalThis, "navigator"), Object.getOwnPropertyDescriptor(globalThis, "indexedDB")];
  const locks = new Set<string>();
  let opens = 0, closes = 0, refusing: "save" | "load" | null = null, held: Promise<void> | null = null;
  class Disk extends MemoryCache {
    override async load(): ReturnType<MemoryCache["load"]> {
      if (refusing === "load") throw new Error("invented: the storage is broken");
      return super.load();
    }
    override async save(...args: Parameters<MemoryCache["save"]>): Promise<void> {
      if (refusing === "save") throw new DOMException("invented: the disk is full", "QuotaExceededError");
      return super.save(...args);
    }
    override async clear(): Promise<void> {
      await held;
      return super.clear();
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
    await run({ locks, disk, opens: () => opens, closes: () => closes, refuse: (now) => (refusing = now), hold: (until) => (held = until) });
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

test("what this device would not write is there on the next screen, which is told so as it looks at the server, and it is written once the device lets it", async (t) => {
  await inBrowser(t, async ({ disk, refuse }) => {
    const vault = await testVault(), remote = new MemoryRemote(vault.id);
    const first = got(await openRoom(vault));
    first.store.add("account", BOOK, account(1));
    refuse("save");
    first.release();
    // (whether the refusal is known yet or not: the review of #1856, finding 4)
    for (const known of [false, true]) {
      if (known) await turns();
      const next = got(await openRoom(vault));
      assert.equal(next.store, first.store);
      assert.equal(next.store.list("account").length, 1);
      await assert.rejects(next.store.sync(remote), /the disk is full/, "nothing is sent that is not on this device, and the screen can say why");
      next.release();
    }
    assert.equal(await disk.load(), null);
    refuse(null);
    const later = got(await openRoom(vault));
    const synced = await later.store.sync(remote);
    assert.deepEqual([synced.ok, synced.sent, later.store.status().pending], [true, 1, 0]);
    assert.equal((await disk.load())!.chunks.length, 1);
    later.release();
  });
});

test("with no screen left, the copy does not close on a change this device would not write: it stays until it is written, or the vault closes", async (t) => {
  await inBrowser(t, async ({ locks, disk, refuse }) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const vault = await testVault();
    const first = got(await openRoom(vault));
    first.store.add("account", BOOK, account(1));
    refuse("save");
    first.release();
    // (half a minute on a menu, and then more: the second review of #1856, finding 3)
    for (let n = 0; n < 3; n++) {
      t.mock.timers.tick(LINGER_MS);
      await turns(40);
      assert.equal(locks.size, 1);
    }
    const later = got(await openRoom(vault));
    assert.equal(later.store, first.store);
    assert.equal(later.store.list("account").length, 1);
    refuse(null);
    later.release();
    t.mock.timers.tick(LINGER_MS);
    await until(async () => locks.size === 0, "written, and then let go of");
    assert.equal((await disk.load())!.chunks.length, 1);
    // the vault closing does not wait for it
    const again = got(await openRoom(vault));
    again.store.add("account", BOOK, account(2));
    refuse("save");
    again.release();
    closeRoom();
    await until(async () => locks.size === 0, "let go of all the same");
    t.mock.timers.reset();
  });
});

test("a recovery that takes long holds the copy itself, whatever screen is shown: it is not closed under it, and what comes later still waits for it", async (t) => {
  await inBrowser(t, async ({ locks, opens }) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const vault = await testVault(), server = new MemoryRemote(vault.id);
    const privacy = got(await openRoom(vault));
    privacy.store.add("account", BOOK, account(1));
    let answer!: () => void;
    const slow = new Promise<void>((resolve) => (answer = resolve));
    const renewal = renewing(privacy.store.putBack({ pull: async (id, since) => { await slow; return server.pull(id, since); }, push: (id, writes) => server.push(id, writes) }));
    privacy.release();
    // (the second review of #1856, finding 4)
    for (let n = 0; n < 2; n++) t.mock.timers.tick(LINGER_MS), await turns(20);
    let here = false;
    const coming = openRoom(vault).finally(() => (here = true));
    t.mock.timers.tick(LINGER_MS);
    await turns(20);
    assert.deepEqual([here, opens(), locks.size], [false, 1, 1]);
    answer();
    const done = await renewal;
    assert.deepEqual([done.ok, done.sent], [true, 1]);
    const next = got(await coming);
    assert.deepEqual([next.store === privacy.store, next.store.list("account").length, opens()], [false, 1, 2]);
    next.release();
    t.mock.timers.tick(LINGER_MS);
    await until(async () => locks.size === 0, "let go of once nobody holds it");
    t.mock.timers.reset();
  });
});

test("a vault that closes while its copy is being opened: no screen gets it, whatever this device answers then, and nothing holds it", async (t) => {
  await inBrowser(t, async ({ locks, refuse }) => {
    const vault = await testVault();
    for (const how of ["opens", "does not open", "keeps nothing"]) {
      if (how === "does not open") refuse("load");
      const locksWere = navigator.locks;
      if (how === "keeps nothing") Object.defineProperty(navigator, "locks", { configurable: true, value: undefined });
      const coming = [openRoom(vault), openRoom(vault)].map((room) => assert.rejects(room, how));
      if (how === "keeps nothing") Object.defineProperty(navigator, "locks", { configurable: true, value: locksWere }); // (the second one would find it: the second review of #1856, finding 8)
      closeRoom();
      await Promise.all(coming);
      refuse(null);
      await until(async () => locks.size === 0, how);
    }
  });
});

test("while the records are put anew no other screen has them: one that comes waits for the end, and it and every later one opens the copy afresh", async (t) => {
  await inBrowser(t, async ({ hold, opens, locks }) => {
    const vault = await testVault(), remote = new MemoryRemote(vault.id);
    const privacy = got(await openRoom(vault));
    privacy.store.add("account", BOOK, account(1));
    assert.ok((await privacy.store.sync(remote)).ok);
    let go!: () => void;
    hold(new Promise((resolve) => (go = resolve)));
    const renewal = renewing(privacy.store.useServer(remote));
    // the person goes on to other screens before it is done (the review of #1856, finding 1)
    privacy.release();
    let came = 0;
    const coming = [openRoom(vault), openRoom(vault)].map((room) => room.finally(() => came++));
    await turns(20);
    assert.deepEqual([came, opens()], [0, 1]);
    go();
    assert.ok((await renewal).ok);
    const [budgets, home] = (await Promise.all(coming)).map(got) as [Room, Room];
    assert.equal(budgets.store, home.store);
    assert.notEqual(budgets.store, privacy.store);
    assert.deepEqual([budgets.store.list("account").length, opens(), locks.size], [1, 2, 1]);
    // what is changed there stays
    budgets.store.add("account", BOOK, account(2));
    budgets.release();
    home.release();
    closeRoom();
    const later = got(await openRoom(vault));
    assert.equal(later.store.list("account").length, 2);
    later.release();
  });
});

test("a screen still waiting for its copy when the vault closes does not open it after all", async (t) => {
  await inBrowser(t, async ({ hold, opens, locks }) => {
    const vault = await testVault(), remote = new MemoryRemote(vault.id);
    const privacy = got(await openRoom(vault));
    let go!: () => void;
    hold(new Promise((resolve) => (go = resolve)));
    const renewal = renewing(privacy.store.useServer(remote)).catch(() => null);
    privacy.release();
    const coming = assert.rejects(openRoom(vault), /vault closed/);
    await turns();
    closeRoom();
    go();
    await renewal;
    await coming;
    await until(async () => locks.size === 0, "let go of");
    assert.equal(opens(), 1);
  });
});

test("a vault that closes does not wait for the server: all its screens still ask is cut off, and the copy is let go of with everything written", async (t) => {
  await inBrowser(t, async ({ locks, disk, closes }) => {
    const asked: AbortSignal[] = [];
    t.mock.method(globalThis, "fetch", (_: unknown, init: RequestInit) => new Promise((_, reject) => {
      const signal = init.signal!, cut = (): void => reject(new DOMException("invented: cut off", "AbortError"));
      asked.push(signal);
      if (signal.aborted) cut();
      else signal.addEventListener("abort", cut); // (a dead line: no answer else)
    }));
    const vault = await testVault();
    const outcomes: Promise<string>[] = [];
    const look = (room: Room): void => void outcomes.push(room.store.sync(roomRemote()).then((synced: Synced) => (synced.ok ? "ok" : synced.why), () => "refused"));
    // three screens, one after the other, each looking at the server as it opens (the review of #1856, finding 3)
    for (let n = 1; n <= 3; n++) {
      const room = got(await openRoom(vault));
      look(room);
      await turns();
      room.store.add("account", BOOK, account(n));
      room.release();
    }
    assert.equal(asked.length, 1);
    await until(async () => (await disk.load())?.chunks.length === 1, "what was changed is written while the server is silent");
    const last = got(await openRoom(vault));
    last.store.add("account", BOOK, account(4));
    closeRoom();
    await until(async () => locks.size === 0 && closes() === 1, "let go of at once");
    assert.ok(asked.every((signal) => signal.aborted));
    for (const outcome of await Promise.all(outcomes)) assert.notEqual(outcome, "ok");
    const again = got(await openRoom(vault));
    assert.equal(again.store.list("account").length, 4);
    // (and the next vault's screens ask as ever)
    look(again);
    await turns();
    assert.equal(asked.at(-1)!.aborted, false);
    again.release();
  });
});

test("what is written down on a screen without a look at the server: whether this device has it is said, and it goes to the server of that vault or none", async (t) => {
  await inBrowser(t, async ({ refuse }) => {
    const signals: AbortSignal[] = [];
    t.mock.method(globalThis, "fetch", async (_: unknown, init: RequestInit) => { signals.push(init.signal!); throw new TypeError("invented: no network"); });
    const vault = await testVault();
    const room = got(await openRoom(vault));
    room.store.add("account", BOOK, account(1));
    assert.equal(await sendOn(room.store), true, "kept, though not sent");
    refuse("save");
    room.store.add("account", BOOK, account(2));
    assert.equal(await sendOn(room.store), false);
    refuse(null);
    // the vault closes while it is being written: what is asked then is asked for the vault that closed (the second review of #1856, finding 7)
    const sending = sendOn(room.store);
    closeRoom();
    await sending;
    assert.equal(signals.at(-1)!.aborted, true);
  });
});

test("whatever comes of the exchange rates, a screen gets its records", async () => {
  await priced({ list: () => { throw new Error("invented"); } } as unknown as Store);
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
    // two at once too (the review of #1856, finding 7)
    const [one, two] = (await Promise.all([openRoom(vault), openRoom(vault)])).map(got) as [Room, Room];
    assert.deepEqual([one.cache, two.cache], ["none", "none"]);
    assert.notEqual(one.store, two.store);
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
