// Independent C16 second-look tests at a2cdf973. All records and words are invented.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK, bookOf, groupOf } from "../src/app/ledger";
import { choose, listed, makeRule, noteOn, offerRule, shownOf, takeBack } from "../src/app/transactions";
import { MemoryCache, MemoryRemote } from "../src/vault/memory";
import { Store, type Remote } from "../src/vault/sync";
import { closeRoom, openRoom } from "../web/app/ui/room";
import { idOf, testVault } from "./vaulthelp";

const A = idOf(1), B = idOf(2), X = idOf(3), Y = idOf(4), Z = idOf(5);
const phrase = "INVENTED ORBIT CAFE";
const turn = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

function seed(store: Store): void {
  for (const [id, name] of [[A, "Invented first account"], [B, "Invented second account"]]) {
    assert.ok(store.add("account", BOOK, { id: id!, name: name!, kind: "chequing", currency: "CAD" }).ok);
  }
  for (const [id, account, posted] of [[X, A, "2026-10-01"], [Y, B, "2026-10-02"], [Z, A, "2026-10-03"]]) {
    assert.ok(store.add("txn", groupOf(account!), { id: id!, account: account!, posted: posted!, amount: -123, description: phrase }).ok);
  }
}

async function filled() {
  const vault = await testVault();
  const cache = new MemoryCache();
  const store = await Store.open(vault, cache);
  seed(store);
  return { vault, cache, store };
}

test("finding 1 regression: future clocks, a rule arriving after preview, and missing/invalid times; preview and saved precedence agree", async () => {
  const { store } = await filled();
  assert.ok(choose(store, Z, "health").ok);
  for (const [id, made] of [[idOf(10), "2040-01-01T00:00:00Z"], [idOf(11), "not a date"]]) {
    assert.ok(store.add("rule", BOOK, { id: id!, text: phrase, category: "housing", made: made! }).ok);
  }
  assert.ok(store.add("rule", BOOK, { id: idOf(12), text: phrase, category: "utilities" }).ok);
  const offer = offerRule(store, phrase, "dining")!;
  assert.ok(offer);
  assert.deepEqual(offer.changes.map((c) => [c.txn.id, c.from.category, c.to.category]), [[Y, "housing", "dining"], [X, "housing", "dining"]]);
  assert.ok(store.add("rule", BOOK, { id: idOf(13), text: phrase, category: "transport", made: "2050-01-01T00:00:00Z" }).ok);
  const beforeMaking = listed(store).rows.map((r) => [r.txn.id, r.classified.category]);
  assert.ok(makeRule(store, offer.rule).ok);
  assert.equal(bookOf(store).rules[0]!.id, offer.rule.id);
  for (const change of offer.changes) assert.equal(shownOf(store, change.txn.id)!.classified.category, change.to.category);
  assert.equal(shownOf(store, Z)!.classified.category, "health");
  assert.ok(takeBack(store, offer.rule.id).ok);
  assert.deepEqual(listed(store).rows.map((r) => [r.txn.id, r.classified.category]), beforeMaking);
});

test("edits target only their transaction; rules cannot remove other record kinds; encrypted cache and server reopen with the same choices", async () => {
  const { vault, cache, store } = await filled();
  const originals = structuredClone(store.everything());
  for (const id of [A, B, idOf(99)]) {
    assert.deepEqual(choose(store, id, "dining"), { ok: false, why: "unknown" });
    assert.deepEqual(noteOn(store, id, "invented"), { ok: false, why: "unknown" });
  }
  for (const id of [A, X]) assert.deepEqual(takeBack(store, id), { ok: false, why: "unknown" });
  assert.deepEqual(choose(store, X, "missing"), { ok: false, why: "invalid" });
  assert.deepEqual(store.everything(), originals);
  const words = '<img src=x onerror="invented()"> https://invented.invalid/ a+ (a+)+$';
  assert.ok(noteOn(store, X, words).ok);
  assert.ok(choose(store, X, "health").ok);
  assert.deepEqual(store.get(Y), originals.find((r) => r.value.id === Y)!.value);
  assert.deepEqual(store.get(A), originals.find((r) => r.value.id === A)!.value);
  assert.deepEqual(listed(store, { search: "INVENTED INVALID" }).rows.map((r) => r.txn.id), [X]);
  assert.equal(offerRule(store, "(a+)+$", "dining")!.changes.length, 0);
  const offer = offerRule(store, phrase, "dining")!;
  assert.ok(makeRule(store, offer.rule).ok);
  await store.flush();
  const remote = new MemoryRemote(vault.id);
  assert.ok((await store.sync(remote)).ok);
  const reopened = await Store.open(vault, cache);
  const otherDevice = await Store.open(vault, new MemoryCache());
  assert.ok((await otherDevice.sync(remote)).ok);
  for (const copy of [reopened, otherDevice]) {
    assert.equal(shownOf(copy, X)!.txn.note, words);
    assert.equal(shownOf(copy, X)!.classified.category, "health");
    assert.equal(shownOf(copy, Y)!.classified.category, "dining");
    assert.equal(shownOf(copy, Z)!.classified.category, "dining");
  }
  for (const bytes of [...cache.everything(), ...remote.everything()]) {
    const text = new TextDecoder().decode(bytes);
    assert.equal(text.includes(words), false);
    assert.equal(text.includes(phrase), false);
  }
  assert.ok(choose(reopened, X, null).ok);
  assert.equal(shownOf(reopened, X)!.classified.category, "dining");
});

test("finding 2 regression: leaving during the first pull loses no queued edit: the next room has them at once, and the lock and the open cache are kept until they are sealed", async (t) => {
  // Real Store/room/holdCache code; browser lock/open/close and disk storage are stand-ins.
  // Disk transactions themselves are covered by the author's browser checks, not this stand-in.
  const vault = await testVault();
  let closed = true, opens = 0, closes = 0;
  const locks = new Set<string>();
  class Disk extends MemoryCache {
    override async save(...args: Parameters<MemoryCache["save"]>): Promise<void> {
      assert.equal(closed, false, "no save may run after its connection was closed");
      return super.save(...args);
    }
  }
  const disk = new Disk();
  const before = [Object.getOwnPropertyDescriptor(globalThis, "navigator"), Object.getOwnPropertyDescriptor(globalThis, "indexedDB")];
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { locks: {
    async request(name: string, options: { ifAvailable: boolean }, callback: (lock: object | null) => unknown) {
      assert.equal(options.ifAvailable, true);
      if (locks.has(name)) return callback(null);
      locks.add(name);
      try { return await callback({ name }); } finally { locks.delete(name); }
    },
  } } });
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: {
    open() {
      opens++;
      closed = false;
      const request = { result: { close() { closed = true; closes++; } }, onsuccess: null as null | (() => void) };
      queueMicrotask(() => request.onsuccess?.());
      return request;
    },
  } });
  const realOpen = Store.open.bind(Store);
  const opening = t.mock.method(Store, "open", (v: Parameters<typeof Store.open>[0]) => realOpen(v, disk));
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => { resume = resolve; });
  let entered!: () => void;
  const started = new Promise<void>((resolve) => { entered = resolve; });
  let first: Awaited<ReturnType<typeof openRoom>> | undefined;
  let next: Awaited<ReturnType<typeof openRoom>> | undefined;
  try {
    first = await openRoom(vault);
    assert.notEqual(first, "taken");
    if (first === "taken") return;
    seed(first.store);
    await first.store.flush();
    const remote: Remote = {
      async pull() { entered(); await gate; throw new Error("invented offline answer"); },
      async push() { assert.fail("offline pull must never push"); },
    };
    const syncing = first.store.sync(remote);
    await started;
    assert.ok(choose(first.store, X, "health").ok);
    assert.ok(noteOn(first.store, X, "Invented edit accepted during pull").ok);
    const keeping = first.store.flush();
    first.release();
    // (since the screens of an open vault share one copy: the next screen has it while the pull is still unanswered)
    next = await openRoom(vault);
    assert.notEqual(next, "taken");
    if (next === "taken") return;
    assert.equal(next.store, first.store);
    assert.equal(shownOf(next.store, X)!.txn.note, "Invented edit accepted during pull");
    next.release();
    closeRoom(); // the vault goes now, with the pull still unanswered: nothing is closed before the edits are sealed
    await turn();
    assert.deepEqual([closed, closes, opens, locks.size], [false, 0, 1, 1]);
    let reopened = false;
    const nextOpening = openRoom(vault).then((room) => { reopened = true; return room; });
    await turn();
    assert.equal(reopened, false);
    resume();
    assert.equal((await syncing).ok, false);
    await keeping;
    next = await nextOpening;
    assert.notEqual(next, "taken");
    assert.deepEqual([closes, opens, locks.size], [1, 2, 1]);
    if (next !== "taken") {
      assert.equal(shownOf(next.store, X)!.classified.category, "health");
      assert.equal(shownOf(next.store, X)!.txn.note, "Invented edit accepted during pull");
    }
  } finally {
    resume();
    if (next && next !== "taken") next.release();
    else if (first && first !== "taken" && closes === 0) first.release();
    closeRoom();
    await turn();
    opening.mock.restore();
    for (const [index, name] of ["navigator", "indexedDB"].entries()) {
      const descriptor = before[index];
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
});

test("finding 3: a rule at the Date ceiling must not defeat the newly previewed rule", async () => {
  const { store } = await filled();
  // This valid, but extreme, timestamp can be read from a vault. Use a deterministic id tie-break.
  assert.ok(store.add("rule", BOOK, { id: idOf(0), text: phrase, category: "housing", made: new Date(8.64e15).toISOString() }).ok);
  const offer = offerRule(store, phrase, "dining")!;
  offer.rule.id = idOf(1000);
  assert.equal(offer.changes.length, 3);
  assert.ok(makeRule(store, offer.rule).ok);
  assert.equal(shownOf(store, X)!.classified.category, "dining");
});
