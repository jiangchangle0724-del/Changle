// C17: every person, account, statement and word below is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK, bookOf, groupOf, madeAt, txns } from "../src/app/ledger";
import { preview } from "../src/app/incoming";
import { addLine, NOTE_MAX, putBack, removeLine, removeTwice, splitLine, twice, type Entered, type Part } from "../src/app/transactions";
import { summarize } from "../src/core/analytics";
import type { Txn } from "../src/core/model";
import { MAX_MINOR } from "../src/core/money";
import type { Value } from "../src/vault/records";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const A = idOf(101), B = idOf(102), X = idOf(103), Y = idOf(104), OTHER = idOf(105);
const I = idOf(201), J = idOf(202), K = idOf(203);
const TODAY = "2026-11-28";
const entered: Entered = { account: A, posted: "2026-10-03", amount: -10000, description: "INVENTED COMET STATIONERY" };
const parts: Part[] = [{ category: "shopping", amount: -6000 }, { category: null, amount: -4000 }];
const snapshot = (store: Store) => structuredClone(store.everything()).sort((a, b) => a.value.id.localeCompare(b.value.id));
async function filled() {
  const vault = await testVault(), cache = new MemoryCache();
  const store = await Store.open(vault, cache);
  for (const [id, name] of [[A, "Invented first"], [B, "Invented second"]]) assert.ok(store.add("account", BOOK, { id: id!, name: name!, currency: "CAD", kind: "chequing" }).ok);
  assert.ok(store.add("txn", groupOf(A), { id: X, ...entered, note: "Original invented note", category: "health" }).ok);
  assert.ok(store.add("txn", groupOf(B), { id: OTHER, ...entered, account: B }).ok);
  return { store, vault, cache };
}
function line(store: Store, id: string, importId?: string, fields: Record<string, unknown> = {}) {
  const t = { ...entered, id, ...(importId ? { importId, parser: "invented" } : {}), ...fields } as Txn;
  assert.ok(store.add("txn", groupOf(t.account), t as unknown as Value).ok);
}
function record(store: Store, id: string, lines: number, at = "2026-10-01T00:00:00Z") {
  assert.ok(store.add("import", BOOK, { id, account: A, parser: "invented", at, lines, duplicates: 2, reconciliation: "unchecked", from: "2026-10-01", closing: 12345 }).ok);
}
async function doubled() {
  const f = await filled();
  record(f.store, I, 2); record(f.store, J, 2, "2026-10-02T00:00:00Z");
  line(f.store, idOf(301), I); line(f.store, idOf(302), I);
  line(f.store, idOf(303), J); line(f.store, idOf(304), J);
  return f;
}

test("split stores only parts, tidies and omits empty notes, removes the split, and totals count each part", async () => {
  const { store, vault, cache } = await filled();
  const before = snapshot(store), original = store.get(X)!;
  assert.deepEqual(splitLine(store, X, [{ ...parts[0]!, note: `  invented\n ${"a".repeat(250)} ` }, { ...parts[1]!, note: " \n " }]), { ok: true });
  const txn = txns(store).find((t) => t.id === X)!;
  assert.equal(txn.splits![0]!.note!.length, NOTE_MAX);
  assert.ok(txn.splits![0]!.note!.startsWith("invented a"));
  assert.equal(Object.hasOwn(txn.splits![1]!, "note"), false);
  const { splits: _splits, ...rest } = txn;
  assert.deepEqual(rest, original);
  const totals = summarize([{ ...txn, category: "health", currency: "CAD" }], (id) => bookOf(store).categories.find((c) => c.id === id)?.kind).CAD!;
  assert.equal(totals.spending, 10000); assert.equal(totals.byCategory.shopping, 6000); assert.equal(totals.unsortedOut, 4000); assert.equal(totals.count, 1);
  await store.flush();
  const reopened = await Store.open(vault, cache);
  assert.deepEqual(reopened.get(X), store.get(X));
  assert.deepEqual(splitLine(store, X, null), { ok: true });
  assert.deepEqual(snapshot(store), before);
});

for (const [name, bad] of [
  ["one part", [{ category: null, amount: -10000 }]],
  ["no parts", []],
  ["thirteen parts", [{ category: null, amount: -9988 }, ...Array.from({ length: 12 }, () => ({ category: null, amount: -1 }))]],
  ["zero", [{ category: null, amount: 0 }, { category: null, amount: -10000 }]],
  ["opposite sign", [{ category: null, amount: 100 }, { category: null, amount: -10100 }]],
  ["fraction", [{ category: null, amount: -6000.5 }, { category: null, amount: -3999.5 }]],
  ["unsafe", [{ category: null, amount: -Number.MAX_SAFE_INTEGER - 1 }, { category: null, amount: -1 }]],
  ["NaN", [{ category: null, amount: NaN }, { category: null, amount: -1 }]],
  ["wrong total", [{ category: null, amount: -6000 }, { category: null, amount: -3999 }]],
  ["unknown category", [{ category: "missing", amount: -6000 }, { category: null, amount: -4000 }]],
] as [string, Part[]][]) test(`split refuses ${name} without touching any record`, async () => {
  const { store } = await filled(), before = snapshot(store);
  assert.deepEqual(splitLine(store, X, bad), { ok: false, why: "invalid" }); assert.deepEqual(snapshot(store), before);
});

test("split unknown and paired lines are refused, even when taking a split away", async () => {
  const { store } = await filled();
  assert.deepEqual(splitLine(store, idOf(999), parts), { ok: false, why: "unknown" });
  assert.deepEqual(splitLine(store, A, parts), { ok: false, why: "unknown" });
  store.change(X, { pair: OTHER }); const before = snapshot(store);
  for (const p of [parts, null]) assert.deepEqual(splitLine(store, X, p), { ok: false, why: "invalid" });
  assert.deepEqual(snapshot(store), before);
});

test("split accepts twelve positive parts and a custom category; rejects an overflowing sum", async () => {
  const { store } = await filled();
  // Category record ids are vault ids, as for all other records.
  const custom = idOf(801);
  assert.ok(store.add("category", BOOK, { id: custom, kind: "expense", zh: "虚构", en: "Invented" }).ok);
  store.change(X, { amount: 12 });
  assert.ok(splitLine(store, X, Array.from({ length: 12 }, () => ({ amount: 1, category: custom }))).ok);
  store.change(X, { amount: Number.MAX_SAFE_INTEGER });
  const before = snapshot(store);
  assert.deepEqual(splitLine(store, X, [{ amount: Number.MAX_SAFE_INTEGER, category: null }, { amount: 1, category: null }]), { ok: false, why: "invalid" });
  assert.deepEqual(snapshot(store), before);
});

for (const [name, fields] of [
  ["future", { posted: "2026-11-29" }], ["too early", { posted: "1899-12-31" }], ["impossible day", { posted: "2026-02-30" }], ["non-day", { posted: "2026-1-01" }],
  ["zero", { amount: 0 }], ["fraction", { amount: 0.5 }], ["unsafe", { amount: Number.MAX_SAFE_INTEGER + 1 }], ["too large", { amount: MAX_MINOR + 1 }], ["too negative", { amount: -MAX_MINOR - 1 }], ["NaN", { amount: NaN }],
  ["empty description", { description: " \n\u200b " }], ["long description", { description: "z".repeat(201) }], ["unknown category", { category: "missing" }],
] as [string, Partial<Entered>][]) test(`enter refuses ${name} without changing the vault`, async () => {
  const { store } = await filled(), before = snapshot(store);
  assert.deepEqual(addLine(store, { ...entered, ...fields }, TODAY), { ok: false, why: "invalid" }); assert.deepEqual(snapshot(store), before);
});

test("enter unknown and closed accounts, and an invalid today, are refused", async () => {
  const { store } = await filled();
  assert.deepEqual(addLine(store, { ...entered, account: idOf(999) }, TODAY), { ok: false, why: "unknown" });
  assert.deepEqual(addLine(store, { ...entered, account: X }, TODAY), { ok: false, why: "unknown" });
  assert.deepEqual(addLine(store, entered, "not a day"), { ok: false, why: "invalid" });
  store.change(A, { closed: true }); const before = snapshot(store);
  assert.deepEqual(addLine(store, entered, TODAY), { ok: false, why: "invalid" }); assert.deepEqual(snapshot(store), before);
});

test("enter generates distinct ids, keeps only manual fields, tidies words, handles limits and optional fields, and survives sealed reopen", async () => {
  const { store, vault, cache } = await filled(); const before = snapshot(store);
  const one = addLine(store, { ...entered, posted: "1900-01-01", description: "  INVENTED\n COMET  ", category: "shopping", note: "  invented\n note  " }, TODAY);
  const two = addLine(store, { ...entered, posted: TODAY, amount: MAX_MINOR, description: "x".repeat(200), category: null, note: " " }, TODAY);
  const three = addLine(store, { ...entered, amount: -MAX_MINOR, note: "n".repeat(201) }, TODAY);
  assert.ok(one.ok && two.ok && three.ok); if (!one.ok || !two.ok || !three.ok) return;
  assert.equal(new Set([X, one.id, two.id, three.id]).size, 4);
  assert.deepEqual(store.get(one.id), { ...entered, posted: "1900-01-01", id: one.id, description: "INVENTED COMET", category: "shopping", note: "invented note" });
  for (const id of [one.id, two.id, three.id]) { assert.equal(Object.hasOwn(store.get(id)!, "importId"), false); assert.equal(Object.hasOwn(store.get(id)!, "parser"), false); }
  for (const field of ["category", "note"]) assert.equal(Object.hasOwn(store.get(two.id)!, field), false);
  assert.equal((store.get(three.id)!.note as string).length, NOTE_MAX);
  for (const r of before) assert.deepEqual(store.get(r.value.id), r.value);
  await store.flush(); const again = await Store.open(vault, cache); assert.deepEqual(snapshot(again), snapshot(store));
  for (const bytes of cache.everything()) assert.equal(new TextDecoder().decode(bytes).includes("INVENTED COMET"), false);
});

test("import preview marks a manually entered matching line as likely", async () => {
  const { store } = await filled();
  const result = addLine(store, { ...entered, description: "INVENTED ASTEROID", posted: "2026-10-12" }, TODAY); assert.ok(result.ok);
  const p = preview(store, { parser: "invented", account: { currency: "CAD", kind: "chequing" }, lines: [{ posted: "2026-10-12", description: "INVENTED ASTEROID PURCHASE", amount: -10000 }], unread: 0, warnings: [] }, A);
  assert.equal(p.rows[0]!.status, "likely"); if (result.ok) assert.equal(p.rows[0]!.held, result.id);
});

test("remove manual line clears all incoming pairs, including across accounts, and undo restores every value", async () => {
  const { store } = await filled(); line(store, Y, undefined, { pair: X }); store.change(OTHER, { pair: X }); store.change(X, { pair: OTHER });
  const before = snapshot(store); const result = removeLine(store, X); assert.ok(result.ok); if (!result.ok) return;
  assert.equal(store.get(X), undefined); assert.equal(store.get(Y)!.pair, undefined); assert.equal(store.get(OTHER)!.pair, undefined);
  assert.deepEqual(putBack(store, [result.removed], []), { ok: true }); assert.deepEqual(snapshot(store), before);
  // Undo entry uses the same manual-only removal.
  const added = addLine(store, entered, TODAY); assert.ok(added.ok); if (added.ok) assert.ok(removeLine(store, added.id).ok);
  assert.deepEqual(snapshot(store), before);
});

test("remove refuses imported lines and unknown ids, including ids of other record kinds", async () => {
  const { store } = await filled(); line(store, Y, I); const before = snapshot(store);
  assert.deepEqual(removeLine(store, Y), { ok: false, why: "invalid" });
  for (const id of [A, idOf(999)]) assert.deepEqual(removeLine(store, id), { ok: false, why: "unknown" });
  assert.deepEqual(snapshot(store), before);
});

test("twice keeps all purchases in the largest import, uses its smallest line id, and returns newest first", async () => {
  const { store } = await filled(); record(store, I, 1); record(store, J, 2, "2026-10-02T00:00:00Z");
  line(store, idOf(301), I); line(store, idOf(302), J); line(store, idOf(303), J);
  line(store, idOf(304), I, { posted: "2026-10-04" }); line(store, idOf(305), J, { posted: "2026-10-04" });
  const result = twice(store);
  assert.deepEqual(result.map((r) => [r.txn.id, r.keeps]), [[idOf(305), idOf(304)], [idOf(301), [idOf(302), idOf(303)].sort()[0]]]);
  assert.ok(result.every((r) => r.account.id === A)); assert.deepEqual(twice(store, B), []);
});

test("twice ties use earliest import time, missing records last, then smallest import id", async () => {
  for (const mode of ["earliest", "missing", "ids", "no records"] as const) {
    const { store } = await filled();
    if (mode !== "no records") record(store, J, 1, "2026-10-01T00:00:00Z");
    if (mode !== "missing" && mode !== "no records") record(store, I, 1, mode === "earliest" ? "2026-10-02T00:00:00Z" : "2026-10-01T00:00:00Z");
    line(store, idOf(301), I); line(store, idOf(302), J);
    const keep = mode === "earliest" || mode === "missing" ? J : [I, J].sort()[0];
    assert.equal(twice(store)[0]!.txn.importId, keep === I ? J : I, mode);
  }
});

for (const [field, value] of [["account", B], ["posted", "2026-10-04"], ["amount", -9999], ["description", "invented comet stationery"], ["memo", "invented memo"], ["ref", "invented ref"]] as const) test(`twice compares ${field} exactly`, async () => {
  const { store } = await filled(); line(store, idOf(301), I); line(store, idOf(302), J, { [field]: value }); assert.deepEqual(twice(store), []);
});

test("twice treats absent memo and ref as empty, ignores annotations and parser, and never flags manual or same-import purchases", async () => {
  const { store } = await filled();
  line(store, idOf(301), I); line(store, idOf(302), I); assert.deepEqual(twice(store), []);
  line(store, idOf(303), J, { memo: "", ref: "", parser: "different", category: "health", note: "invented", splits: parts });
  assert.deepEqual(twice(store).map((r) => r.txn.id), [idOf(303)]);
  assert.equal(twice(store).some((r) => r.txn.id === X), false);
});

test("remove twice updates only affected import counts, clears pairs, and undo restores records and lines exactly", async () => {
  const { store } = await doubled(); record(store, K, 9); store.change(OTHER, { pair: idOf(303) });
  const before = snapshot(store); const result = removeTwice(store, twice(store).map((r) => r.txn.id)); assert.ok(result.ok); if (!result.ok) return;
  assert.deepEqual(result.removed.map((t) => t.id).sort(), [idOf(303), idOf(304)].sort());
  assert.deepEqual(result.records.map((r) => r.id), [J]);
  assert.equal(store.get(J)!.lines, 0); assert.equal(store.get(J)!.duplicates, 4); assert.equal(store.get(J)!.lines as number + (store.get(J)!.duplicates as number), 4);
  assert.equal(store.get(OTHER)!.pair, undefined); assert.deepEqual(twice(store), []);
  for (const r of before.filter((r) => ![J, OTHER, idOf(303), idOf(304)].includes(r.value.id))) assert.deepEqual(store.get(r.value.id), r.value);
  assert.ok(putBack(store, result.removed, result.records).ok); assert.deepEqual(snapshot(store), before);
});

test("remove twice can remove a subset and copies in several imports without changing the keeper", async () => {
  const { store } = await doubled(); record(store, K, 1); line(store, idOf(305), K);
  const before = snapshot(store), ids = [idOf(303), idOf(305)]; const result = removeTwice(store, ids); assert.ok(result.ok); if (!result.ok) return;
  assert.equal(store.get(J)!.lines, 1); assert.equal(store.get(K)!.lines, 0); assert.ok(store.get(idOf(304)));
  assert.equal(result.records.length, 2); assert.ok(putBack(store, result.removed, result.records).ok); assert.deepEqual(snapshot(store), before);
});

test("remove twice validates every id against current copies before removing anything, including duplicate and stale ids", async () => {
  const { store } = await doubled();
  for (const ids of [[idOf(303), X], [idOf(301)], [idOf(999)], [A], [idOf(303), idOf(303)]]) {
    const before = snapshot(store); assert.deepEqual(removeTwice(store, ids), { ok: false, why: "invalid" }); assert.deepEqual(snapshot(store), before);
  }
  const result = removeTwice(store, [idOf(303)]); assert.ok(result.ok);
  const before = snapshot(store); assert.deepEqual(removeTwice(store, [idOf(303)]), { ok: false, why: "invalid" }); assert.deepEqual(snapshot(store), before);
  assert.deepEqual(removeTwice(store, []), { ok: true, removed: [], records: [] });
});

test("missing import records do not prevent removing copies or undo", async () => {
  const { store } = await filled(); line(store, idOf(301), I); line(store, idOf(302), J);
  const before = snapshot(store), result = removeTwice(store, twice(store).map((r) => r.txn.id)); assert.ok(result.ok); if (!result.ok) return;
  assert.deepEqual(result.records, []); assert.ok(putBack(store, result.removed, result.records).ok); assert.deepEqual(snapshot(store), before);
});

test("enter accepts a custom category and two-place, zero-place and three-place currencies stay in minor units", async () => {
  const { store } = await filled(), category = idOf(901);
  assert.ok(store.add("category", BOOK, { id: category, kind: "expense", zh: "虚构分类", en: "Invented category" }).ok);
  for (const currency of ["CAD", "JPY", "KWD"]) {
    assert.ok(store.change(A, { currency }).ok);
    const added = addLine(store, { ...entered, amount: 12345, category }, TODAY); assert.ok(added.ok);
    if (added.ok) { assert.equal(store.get(added.id)!.amount, 12345); assert.equal(store.get(added.id)!.category, category); }
  }
});

test("removing copies in one account leaves another account's copies and counts untouched", async () => {
  const { store } = await doubled();
  for (const [id, importId] of [[idOf(401), idOf(501)], [idOf(402), idOf(502)]]) {
    record(store, importId!, 1); store.change(importId!, { account: B }); line(store, id!, importId!, { account: B });
  }
  const before = snapshot(store), ids = twice(store, A).map((r) => r.txn.id), otherCopies = twice(store, B);
  assert.equal(otherCopies.length, 1); assert.ok(removeTwice(store, ids).ok);
  assert.deepEqual(twice(store, B), otherCopies);
  for (const id of [idOf(401), idOf(402), idOf(501), idOf(502)]) assert.deepEqual(store.get(id), before.find((r) => r.value.id === id)!.value);
});

test("copies in three imports roll back every earlier count when a later import change refuses", async (t) => {
  const { store } = await doubled(); record(store, K, 1); line(store, idOf(305), K);
  const before = snapshot(store), real = store.change.bind(store); let calls = 0;
  t.mock.method(store, "change", (...args: Parameters<Store["change"]>) => ++calls === 2 ? { ok: false as const, why: "full" as const } : real(...args));
  assert.deepEqual(removeTwice(store, [idOf(303), idOf(305)]), { ok: false, why: "full" }); assert.deepEqual(snapshot(store), before);
});

test("undo imports and lines survives a sealed cache reopen", async () => {
  const { store, vault, cache } = await doubled(); const before = snapshot(store);
  const removed = removeTwice(store, twice(store).map((r) => r.txn.id)); assert.ok(removed.ok); if (!removed.ok) return;
  await store.flush(); const again = await Store.open(vault, cache);
  assert.equal(twice(again).length, 0); assert.equal(again.get(J)!.lines, 0);
  assert.ok(putBack(again, removed.removed, removed.records).ok); await again.flush();
  assert.deepEqual(snapshot(await Store.open(vault, cache)), before);
});

test("undo puts whole import records back as they were, including optional and unknown fields", async () => {
  const { store } = await doubled(); store.change(J, { inventedExtra: "original", opening: 25 });
  const before = snapshot(store), result = removeTwice(store, [idOf(303)]); assert.ok(result.ok); if (!result.ok) return;
  store.change(J, { inventedExtra: "later", inventedLater: true, opening: undefined, at: "2026-10-03T00:00:00Z" });
  assert.ok(putBack(store, result.removed, result.records).ok); assert.deepEqual(snapshot(store), before);
});

test("single mutations report full and leave every record alone when the store refuses", async (t) => {
  const { store } = await filled(), before = snapshot(store);
  const add = t.mock.method(store, "add", () => ({ ok: false as const, why: "full" as const }));
  assert.deepEqual(addLine(store, entered, TODAY), { ok: false, why: "full" }); add.mock.restore();
  const change = t.mock.method(store, "change", () => ({ ok: false as const, why: "full" as const }));
  assert.deepEqual(splitLine(store, X, parts), { ok: false, why: "full" }); change.mock.restore();
  assert.deepEqual(snapshot(store), before);
});

for (const nth of [1, 2, 3]) test(`removal rolls back when change ${nth} refuses (pairs and import counts)`, async (t) => {
  const { store } = await doubled(); store.change(OTHER, { pair: idOf(303) }); line(store, Y, undefined, { pair: idOf(304) });
  const before = snapshot(store), real = store.change.bind(store); let calls = 0;
  t.mock.method(store, "change", (...args: Parameters<Store["change"]>) => ++calls === nth ? { ok: false as const, why: "full" as const } : real(...args));
  assert.deepEqual(removeTwice(store, [idOf(303), idOf(304)]), { ok: false, why: "full" }); assert.deepEqual(snapshot(store), before);
});

test("removeLine rolls back earlier pair clears when a later change refuses", async (t) => {
  const { store } = await filled(); store.change(OTHER, { pair: X }); line(store, Y, undefined, { pair: X });
  const before = snapshot(store), real = store.change.bind(store); let calls = 0;
  t.mock.method(store, "change", (...args: Parameters<Store["change"]>) => ++calls === 2 ? { ok: false as const, why: "full" as const } : real(...args));
  assert.deepEqual(removeLine(store, X), { ok: false, why: "invalid" }); assert.deepEqual(snapshot(store), before);
});

test("removal rolls back a partially removed set when a removal refuses", async (t) => {
  const { store } = await doubled(), before = snapshot(store), real = store.remove.bind(store); let calls = 0;
  t.mock.method(store, "remove", (id: string) => ++calls === 2 ? { ok: false as const, why: "unknown" as const } : real(id));
  assert.deepEqual(removeTwice(store, [idOf(303), idOf(304)]), { ok: false, why: "invalid" }); assert.deepEqual(snapshot(store), before);
});

for (const method of ["add", "change"] as const) test(`undo rolls back when ${method} refuses part way`, async (t) => {
  const { store } = await doubled(); store.change(OTHER, { pair: idOf(303) });
  const removed = removeTwice(store, [idOf(303), idOf(304)]); assert.ok(removed.ok); if (!removed.ok) return;
  const before = snapshot(store); let calls = 0;
  if (method === "add") {
    const real = store.add.bind(store);
    t.mock.method(store, "add", (...args: Parameters<Store["add"]>) => ++calls === 2 ? { ok: false as const, why: "full" as const } : real(...args));
  } else {
    const real = store.change.bind(store);
    t.mock.method(store, "change", (...args: Parameters<Store["change"]>) => ++calls === 2 ? { ok: false as const, why: "full" as const } : real(...args));
  }
  assert.deepEqual(putBack(store, removed.removed, removed.records), { ok: false, why: "full" }); assert.deepEqual(snapshot(store), before);
});

test("undo refuses existing ids, duplicate ids, missing import records and oversized records before changes", async () => {
  const { store } = await doubled(); const removed = removeTwice(store, [idOf(303), idOf(304)]); assert.ok(removed.ok); if (!removed.ok) return;
  const before = snapshot(store);
  assert.deepEqual(putBack(store, [txns(store)[0]!], []), { ok: false, why: "invalid" });
  assert.deepEqual(putBack(store, [removed.removed[0]!, removed.removed[0]!], []), { ok: false, why: "invalid" });
  assert.deepEqual(putBack(store, removed.removed, [{ ...removed.records[0]!, id: idOf(999) }]), { ok: false, why: "invalid" });
  assert.deepEqual(putBack(store, [{ ...removed.removed[0]!, description: "z".repeat(5000) }], []), { ok: false, why: "invalid" });
  assert.deepEqual(snapshot(store), before);
});

test("madeAt rejects only times past one day before the ceiling, as well as missing and invalid times", () => {
  const rule = { id: I, category: "shopping" };
  assert.equal(madeAt({ ...rule, made: new Date(8.64e15 - 86_400_000).toISOString() }), 8.64e15 - 86_400_000);
  assert.equal(madeAt({ ...rule, made: new Date(8.64e15 - 86_400_000 + 1).toISOString() }), -Infinity);
  assert.equal(madeAt({ ...rule, made: "invalid" }), -Infinity); assert.equal(madeAt(rule), -Infinity);
});

test("removing copies whose import count would go below zero answers invalid without changes", async () => {
  const { store } = await doubled(); store.change(J, { lines: 1 });
  const before = snapshot(store);
  assert.deepEqual(removeTwice(store, [idOf(303), idOf(304)]), { ok: false, why: "invalid" });
  assert.deepEqual(snapshot(store), before);
});

for (const why of ["unknown", "invalid", "too-big"] as const) test(`removeTwice and putBack answer invalid for a store refusal of ${why}`, async (t) => {
  const { store } = await doubled();
  const before = snapshot(store);
  const change = t.mock.method(store, "change", () => ({ ok: false as const, why }));
  assert.deepEqual(removeTwice(store, [idOf(303)]), { ok: false, why: "invalid" });
  assert.deepEqual(snapshot(store), before); change.mock.restore();
  const removed = removeTwice(store, [idOf(303)]); assert.ok(removed.ok); if (!removed.ok) return;
  const after = snapshot(store);
  t.mock.method(store, "add", () => ({ ok: false as const, why }));
  assert.deepEqual(putBack(store, removed.removed, removed.records), { ok: false, why: "invalid" });
  assert.deepEqual(snapshot(store), after);
});
