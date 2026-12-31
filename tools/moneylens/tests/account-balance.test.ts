// C63: invented accounts and statements only.
import assert from "node:assert/strict";
import { test } from "node:test";
import { settingsJson } from "../src/app/export";
import { accounts, BOOK, imports, setBalance, setExcluded } from "../src/app/ledger";
import { preview, save } from "../src/app/incoming";
import { readAnyCsv } from "../src/core/anycsv";
import { MemoryCache, MemoryRemote } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const card = { id: idOf(1), name: "Invented card", kind: "credit", currency: "CAD" };
const today = "2026-12-19";

test("an old account opens unchanged, then its signed balance and exclusion survive sync, export and restore", async () => {
  const vault = await testVault(), cache = new MemoryCache(), remote = new MemoryRemote(vault.id);
  const original = await Store.open(vault, cache);
  assert.ok(original.add("account", BOOK, card).ok);
  await original.flush();
  const store = await Store.open(vault, cache);
  assert.deepEqual(accounts(store), [card]);
  assert.ok((await store.sync(remote)).ok);
  const before = remote.snapshot();
  const other = await Store.open(vault, new MemoryCache());
  assert.ok((await other.sync(remote)).ok);
  assert.ok(setBalance(store, card.id, -2301, today).ok);
  assert.ok(setExcluded(other, card.id, true).ok);
  assert.ok((await store.sync(remote)).ok);
  assert.ok((await other.sync(remote)).ok);
  assert.ok((await store.sync(remote)).ok);
  const expected = [{ ...card, balance: { amount: -2301, on: today }, excluded: true }];
  assert.deepEqual(accounts(other), expected);
  assert.deepEqual(accounts(await Store.open(vault, cache)), expected);
  const exported = JSON.parse(settingsJson(store, today)).accounts;
  assert.deepEqual(exported, expected);
  const copy = await Store.open(vault, new MemoryCache());
  assert.ok(copy.add("account", BOOK, exported[0]!).ok);
  assert.deepEqual(accounts(copy), expected);

  remote.restore(before);
  const rolledBack = await store.sync(remote);
  assert.ok(!rolledBack.ok && rolledBack.why === "server-older");
  assert.ok((await store.putBack(remote)).ok);
  const recovered = await Store.open(vault, new MemoryCache());
  assert.ok((await recovered.sync(remote)).ok);
  assert.deepEqual(accounts(recovered), expected);
  assert.ok(setExcluded(recovered, card.id, false).ok);
  assert.ok(setBalance(recovered, card.id, 0, "2026-12-20").ok);
  assert.deepEqual(accounts(recovered), [{ ...card, balance: { amount: 0, on: "2026-12-20" } }]);
});

test("invalid values cannot be written or trusted on read, and never hide the account", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  assert.ok(store.add("account", BOOK, card).ok);
  assert.ok(store.add("account", BOOK, { ...card, id: idOf(2), closed: true }).ok);
  assert.ok(store.add("rule", BOOK, { ...card, id: idOf(3) }).ok);
  const before = store.changes;
  for (const n of [0.5, NaN, 1e14]) assert.equal(setBalance(store, card.id, n, today).ok, false);
  assert.equal(setBalance(store, card.id, 1, "2026-02-29").ok, false);
  assert.equal(setExcluded(store, card.id, "yes" as unknown as boolean).ok, false);
  for (const id of [idOf(2), idOf(3), idOf(4)]) {
    assert.equal(setBalance(store, id, 1, today).ok, false);
    assert.equal(setExcluded(store, id, true).ok, false);
  }
  assert.equal(store.changes, before);
  for (const balance of [null, "wrong", { amount: 0.5, on: today }, { amount: 1, on: "2026-02-29" }]) {
    assert.ok(store.change(card.id, { balance, excluded: "yes" }).ok);
    assert.deepEqual(accounts(store).find((a) => a.id === card.id), card);
    assert.deepEqual(JSON.parse(settingsJson(store, today)).accounts.find((a: typeof card) => a.id === card.id), card);
  }
});

test("a CSV keeps its posted span and the day of its closing balance, even with overlapping lines", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  const first = readAnyCsv("Date,Description,Amount\n2026-10-05,Sprig,-1.00\n2026-10-08,Twig,2.00\n2026-10-10,Branch,-3.00");
  assert.ok(first.ok);
  const saved = save(store, preview(store, first.statements[0]!), { account: { kind: "chequing", name: "Invented chequing" } });
  assert.ok(saved.ok);
  const plain = imports(store)[0]!;
  assert.deepEqual([plain.from, plain.to, plain.closing], ["2026-10-05", "2026-10-10", undefined]);
  const next = readAnyCsv("Date,Description,Amount,Balance\n2026-10-20,Sapling,-1.00,11.00\n2026-10-17,Tree,2.00,12.00\n2026-10-10,Branch,-3.00,10.00");
  assert.ok(next.ok);
  const second = save(store, preview(store, next.statements[0]!, saved.account), { account: saved.account });
  assert.ok(second.ok);
  const held = imports(store).find((r) => r.id === second.importId)!;
  assert.deepEqual([held.from, held.to, held.closing, held.duplicates], ["2026-10-10", "2026-10-20", 1100, 1]);
  const undated = { ...next.statements[0]!, closingAsOf: undefined };
  const third = save(store, preview(store, undated), { account: { kind: "chequing", name: "Undated balance" } });
  assert.ok(third.ok);
  assert.equal(imports(store).find((r) => r.id === third.importId)!.to, undefined);
});
