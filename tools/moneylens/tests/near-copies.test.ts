// C61: the same charge imported twice from two kinds of statement, worded a little differently. Invented data only.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK, groupOf, imports } from "../src/app/ledger";
import { nearTwice, notACopy, putBack, removeNearTwice, twice } from "../src/app/transactions";
import type { Txn } from "../src/core/model";
import type { Value } from "../src/vault/records";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const A = idOf(301), I = idOf(401), J = idOf(402);
const DAY = "2026-11-09";
let next = 500;

async function store(): Promise<Store> {
  const s = await Store.open(await testVault(), new MemoryCache());
  assert.ok(s.add("account", BOOK, { id: A, name: "Invented card", currency: "CAD", kind: "credit" }).ok);
  for (const [id, at] of [[I, "2026-11-20T00:00:00Z"], [J, "2026-12-01T00:00:00Z"]] as const)
    assert.ok(s.add("import", BOOK, { id, account: A, parser: "invented", at, lines: 10, duplicates: 0, reconciliation: "unchecked" }).ok);
  return s;
}
function line(s: Store, importId: string, description: string, amount: number, fields: Partial<Txn> = {}): string {
  const id = idOf(next++);
  const t = { id, account: A, posted: DAY, amount, description, importId, parser: "invented", ...fields };
  assert.ok(s.add("txn", groupOf(A), t as unknown as Value).ok);
  return id;
}
const pairs = (s: Store) => nearTwice(s).map((r) => [r.txn.id, r.keeps.id]);

test("a city and province or state added by one export: glued or spaced, found across two imports", async () => {
  const s = await store();
  const a = line(s, I, "MAPLE* CLOUD SUB", -3136), b = line(s, J, "MAPLE* CLOUD SUB TORONTOON", -3136);
  const c = line(s, I, "NORTHWIND", -14597), d = line(s, J, "NORTHWIND VANCOUVER BC", -14597);
  assert.deepEqual(pairs(s).sort(), [[b, a], [d, c]].sort(), "the later import's line is the copy");
  assert.deepEqual(twice(s), [], "not exact copies");
});

test("the same known merchant on the same day and amount, from two imports", async () => {
  const s = await store();
  const a = line(s, I, "NETFLIX.COM", -1999), b = line(s, J, "NETFLIX INTERNATIONAL", -1999);
  assert.deepEqual(pairs(s), [[b, a]]);
});

test("not near copies: one import, another day or amount, no word boundary, a tail that isn't a place, a guessed merchant", async () => {
  const s = await store();
  line(s, I, "NORTHWIND", -500); line(s, I, "NORTHWIND VANCOUVER BC", -500); // one import: two charges
  line(s, I, "ACME", -100); line(s, J, "ACME VANCOUVER BC", -100, { posted: "2026-11-10" });
  line(s, I, "ACME", -101); line(s, J, "ACME VANCOUVER BC", -102);
  line(s, I, "NORTHWIND", -700); line(s, J, "NORTHWINDOW", -700);
  line(s, I, "AMAZON", -1499); line(s, J, "AMAZON PRIME", -1499);
  line(s, I, "ZORBLAX", -800); line(s, J, "ZORBLAX STORE", -800);
  assert.deepEqual(pairs(s), []);
});

test("an exact copy stays with twice(); three lines against one give one copy", async () => {
  const s = await store();
  line(s, I, "COMET", -999); line(s, J, "COMET", -999);
  assert.equal(twice(s).length, 1);
  assert.deepEqual(nearTwice(s), []);
  const one = line(s, I, "NORTHWIND", -700), two = line(s, J, "NORTHWIND VANCOUVER BC", -700);
  line(s, J, "NORTHWIND VANCOUVER BC", -700);
  assert.deepEqual(pairs(s), [[two, one]]);
});

test("the line the person touched stays, even from the later import", async () => {
  const s = await store();
  const a = line(s, I, "NORTHWIND", -14597), b = line(s, J, "NORTHWIND VANCOUVER BC", -14597, { category: "shopping" });
  assert.deepEqual(pairs(s), [[a, b]]);
});

test("not a copy: both lines remember it and the pair is never offered again", async () => {
  const s = await store();
  const a = line(s, I, "NORTHWIND", -14597), b = line(s, J, "NORTHWIND VANCOUVER BC", -14597);
  assert.equal(notACopy(s, a, b).ok, false, "only the pair as offered");
  assert.ok(notACopy(s, b, a).ok);
  assert.deepEqual(s.get(a)!.notWith, [b]);
  assert.deepEqual(s.get(b)!.notWith, [a]);
  assert.deepEqual(nearTwice(s), []);
});

test("removing a near copy counts it as a duplicate of its import, and undo puts it back", async () => {
  const s = await store();
  line(s, I, "NORTHWIND", -14597);
  const b = line(s, J, "NORTHWIND VANCOUVER BC", -14597);
  assert.equal(removeNearTwice(s, [idOf(999)]).ok, false);
  const result = removeNearTwice(s, [b]);
  assert.ok(result.ok);
  assert.equal(s.get(b), undefined);
  const record = imports(s).find((r) => r.id === J)!;
  assert.equal(record.lines, 9);
  assert.equal(record.duplicates, 1);
  assert.ok(putBack(s, result.removed, result.records).ok);
  assert.ok(s.get(b));
  assert.equal(imports(s).find((r) => r.id === J)!.duplicates, 0);
});

test("two payments read off pictures: of different minutes never copies, of the same minute one and the same", async () => {
  const s = await store();
  line(s, I, "地铁出行", -240, { ref: "@2026-11-09 08:12 240" }); line(s, J, "地铁出行", -240, { ref: "@2026-11-09 18:40 240" });
  assert.deepEqual(pairs(s), []);
  const a = line(s, I, "云朵咖啡", -2550, { ref: "@2026-11-09 16:48 2550" }), b = line(s, J, "云朵珈琲", -2550, { ref: "@2026-11-09 16:48 2550" });
  assert.deepEqual(pairs(s), [[b, a]]);
});
