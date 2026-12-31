// Invented statements only. A batch is exactly what the person confirmed, even when merchant names overlap.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK, groupOf } from "../src/app/ledger";
import { queued, sortSure, undoSure } from "../src/app/sorting";
import { MemoryCache } from "../src/vault/memory";
import { entryOf, MAX_ENTRY_BYTES } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const now = 1_800_000_000_000;
async function sample() {
  const store = await Store.open(await testVault(), new MemoryCache(), { now: () => now });
  const account = idOf(1);
  assert.ok(store.add("account", BOOK, { id: account, name: "Invented", kind: "chequing", currency: "CAD" }).ok);
  let n = 1;
  const add = (description: string, category?: string, amount = -1200) => {
    const id = idOf(++n);
    const posted = `2026-10-${String(n).padStart(2, "0")}`;
    assert.ok(store.add("txn", groupOf(account), { id, account, posted, amount, description, ...(category ? { category } : {}) }).ok);
    return id;
  };
  for (const place of ["ROSEWING", "SANDLOON", "LARKSILL", "BLUEHATCH"]) {
    add(`${place} VELVETSPOON`, "dining");
    add(`${place} ORBITLOOM`, "shopping");
  }
  const meal = add("QUILLWORT VELVETSPOON #12");
  const skipped = add("QUILLWORT VELVETSPOON #23");
  const credit = add("QUILLWORT VELVETSPOON #12", undefined, 1200);
  const goods = add("CLOUDFINCH ORBITLOOM");
  const hint = add("PONDLEAF BAKERY");
  return { store, meal, goods, skipped, credit, hint };
}

test("only reviewed sure picks are filed, with no rule spilling into a skip, a credit or a hint, and one undo", async () => {
  const { store, meal, goods, skipped, credit, hint } = await sample();
  const before = queued(store);
  const sure = before.filter((w) => w.guesses[0]?.confidence === "sure");
  assert.deepEqual(new Set(sure.map((w) => w.row.txn.id)), new Set([meal, goods, skipped]));
  assert.ok(before.find((w) => w.row.txn.id === hint)?.guess);
  const result = sortSure(store, before.filter((w) => w.row.txn.id !== skipped));
  assert.ok(result.ok);
  assert.equal(result.batch.length, 2);
  assert.equal(store.get(meal)?.category, "dining");
  assert.equal(store.get(goods)?.category, "shopping");
  assert.deepEqual(store.list("rule"), []);
  assert.deepEqual(new Set(queued(store).map((w) => w.row.txn.id)), new Set([skipped, credit, hint]));
  assert.ok(undoSure(store, result.batch).ok);
  assert.deepEqual(queued(store), before);
});

test("a changed line invalidates confirmation or undo as a whole, while an unrelated note survives undo", async () => {
  const { store, meal, goods } = await sample();
  const reviewed = queued(store);
  assert.ok(store.change(goods, { amount: -1300 }).ok);
  assert.equal(sortSure(store, reviewed).ok, false);
  assert.equal(store.get(meal)?.category, undefined);
  const result = sortSure(store, queued(store));
  assert.ok(result.ok);
  assert.ok(store.change(goods, { category: "family", note: "invented" }).ok);
  assert.equal(undoSure(store, result.batch).ok, false);
  assert.equal(store.get(meal)?.category, "dining");
  assert.equal(store.get(goods)?.category, "family");
  assert.ok(store.change(goods, { category: "shopping" }).ok);
  assert.ok(undoSure(store, result.batch).ok);
  assert.equal(store.get(goods)?.note, "invented");
});

test("a line too full for its category rolls back the entire batch", async () => {
  const { store, goods } = await sample();
  const size = entryOf("txn", now, { ...store.get(goods)!, note: "" })!.size;
  assert.ok(store.change(goods, { note: "x".repeat(MAX_ENTRY_BYTES - size) }).ok);
  const before = queued(store);
  assert.notEqual(before[0]?.row.txn.id, goods);
  assert.equal(sortSure(store, before).ok, false);
  assert.deepEqual(queued(store), before);
});
