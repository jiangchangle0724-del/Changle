// C19: invented imports, including pairs and refusals at every step of removal and undo.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK, groupOf, imports, txns } from "../src/app/ledger";
import { putImportBack, removeImport } from "../src/app/transactions";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const A = idOf(1), I = idOf(2), J = idOf(3), X = idOf(10), Y = idOf(11), P = idOf(12), M = idOf(13), Q = idOf(14);
const snapshot = (store: Store) => structuredClone(store.everything()).sort((a, b) => a.value.id.localeCompare(b.value.id));
async function filled() {
  const vault = await testVault(), cache = new MemoryCache();
  const store = await Store.open(vault, cache);
  store.add("account", BOOK, { id: A, name: "Invented", kind: "chequing", currency: "CAD" });
  for (const id of [I, J]) store.add("import", BOOK, { id, account: A, parser: "invented", at: "2026-10-01T00:00:00Z", from: "2026-09-01", to: "2026-09-30", lines: id === I ? 2 : 1, duplicates: 4, reconciliation: "reconciled", opening: 123, closing: 456, inventedExtra: "kept" });
  for (const [id, fields] of [[X, { importId: I, pair: P, note: "Invented note", splits: [{ amount: -40, category: "health" }, { amount: -60, category: null, note: "Part" }] }], [Y, { importId: I }], [P, { importId: J, pair: X }], [M, {}], [Q, { pair: Y }]] as const) {
    assert.ok(store.add("txn", groupOf(A), { id, account: A, posted: "2026-10-01", amount: -100, description: "Invented", ...fields }).ok);
  }
  return { store, vault, cache };
}

test("exactly the selected import and record go, manual/other imports stay, symmetric and incoming pairs clear; undo restores all fields and survives sealing", async () => {
  const { store, vault, cache } = await filled();
  const before = snapshot(store);
  const result = removeImport(store, I); assert.ok(result.ok); if (!result.ok) return;
  assert.deepEqual(result.removed.map((t) => t.id).sort(), [X, Y].sort());
  assert.equal(result.record.id, I);
  assert.deepEqual(imports(store).map((r) => r.id), [J]);
  assert.deepEqual(txns(store).map((t) => t.id).sort(), [P, M, Q].sort());
  assert.equal(store.get(P)?.pair, undefined); assert.equal(store.get(Q)?.pair, undefined);
  assert.deepEqual(store.get(M), before.find((r) => r.value.id === M)!.value);
  assert.ok(putImportBack(store, result.removed, result.record).ok);
  assert.deepEqual(snapshot(store), before);
  await store.flush();
  assert.deepEqual(snapshot(await Store.open(vault, cache)), before);
});

test("unknown ids (including other record kinds) change nothing, and empty imports can be removed and restored", async () => {
  const { store } = await filled(), before = snapshot(store);
  for (const id of [idOf(999), A, X]) assert.deepEqual(removeImport(store, id), { ok: false, why: "unknown" });
  assert.deepEqual(snapshot(store), before);
  store.add("import", BOOK, { id: idOf(99), account: A, parser: "invented", at: "2026-10-01", lines: 0 });
  const all = snapshot(store), result = removeImport(store, idOf(99)); assert.ok(result.ok); if (!result.ok) return;
  assert.deepEqual(result.removed, []);
  assert.ok(putImportBack(store, result.removed, result.record).ok);
  assert.deepEqual(snapshot(store), all);
});

test("undo keeps a partner's newer pairing, including the restored side, and ignores deleted partners", async () => {
  const { store } = await filled();
  const result = removeImport(store, I); assert.ok(result.ok); if (!result.ok) return;
  store.change(P, { pair: M }); store.change(M, { pair: P }); store.remove(Q);
  assert.ok(putImportBack(store, result.removed, result.record).ok);
  assert.equal(store.get(X)?.pair, undefined);
  assert.equal(store.get(P)?.pair, M); assert.equal(store.get(M)?.pair, P);
  assert.equal(store.get(Q), undefined);
});

test("pairs within the same import are restored together", async () => {
  const { store } = await filled(); store.change(X, { pair: Y }); store.change(Y, { pair: X });
  const before = snapshot(store), result = removeImport(store, I); assert.ok(result.ok); if (!result.ok) return;
  assert.ok(putImportBack(store, result.removed, result.record).ok); assert.deepEqual(snapshot(store), before);
});

for (const method of ["change", "remove"] as const) for (const nth of method === "change" ? [1, 2] : [1, 2, 3]) {
  test(`removeImport rolls back when ${method} ${nth} refuses`, async (t) => {
    const { store } = await filled(), before = snapshot(store); let calls = 0;
    if (method === "change") {
      const real = store.change.bind(store);
      t.mock.method(store, "change", (...args: Parameters<Store["change"]>) => ++calls === nth ? { ok: false as const, why: "full" as const } : real(...args));
    } else {
      const real = store.remove.bind(store);
      t.mock.method(store, "remove", (...args: Parameters<Store["remove"]>) => ++calls === nth ? { ok: false as const, why: "full" as const } : real(...args));
    }
    assert.deepEqual(removeImport(store, I), { ok: false, why: "full" }); assert.deepEqual(snapshot(store), before);
  });
}

for (const method of ["add", "change"] as const) for (const nth of method === "add" ? [1, 2, 3] : [1, 2]) {
  test(`putImportBack rolls back when ${method} ${nth} refuses`, async (t) => {
    const { store } = await filled(); const result = removeImport(store, I); assert.ok(result.ok); if (!result.ok) return;
    const before = snapshot(store); let calls = 0;
    if (method === "add") {
      const real = store.add.bind(store);
      t.mock.method(store, "add", (...args: Parameters<Store["add"]>) => ++calls === nth ? { ok: false as const, why: "full" as const } : real(...args));
    } else {
      const real = store.change.bind(store);
      t.mock.method(store, "change", (...args: Parameters<Store["change"]>) => ++calls === nth ? { ok: false as const, why: "full" as const } : real(...args));
    }
    assert.deepEqual(putImportBack(store, result.removed, result.record), { ok: false, why: "full" }); assert.deepEqual(snapshot(store), before);
  });
}

for (const why of ["unknown", "invalid", "too-big", "exists"] as const) test(`only full means full: ${why} is invalid on removal and restore`, async (t) => {
  const { store } = await filled(), before = snapshot(store);
  const refuse = t.mock.method(store, "remove", () => ({ ok: false as const, why }));
  assert.deepEqual(removeImport(store, I), { ok: false, why: "invalid" }); assert.deepEqual(snapshot(store), before); refuse.mock.restore();
  const result = removeImport(store, I); assert.ok(result.ok); if (!result.ok) return;
  const after = snapshot(store);
  t.mock.method(store, "add", () => ({ ok: false as const, why }));
  assert.deepEqual(putImportBack(store, result.removed, result.record), { ok: false, why: "invalid" }); assert.deepEqual(snapshot(store), after);
});

test("undo refuses collisions, duplicate ids, foreign lines and invalid payloads without partial work", async () => {
  const { store } = await filled(), result = removeImport(store, I); assert.ok(result.ok); if (!result.ok) return;
  const before = snapshot(store), bad = { ok: false, why: "invalid" };
  assert.deepEqual(putImportBack(store, [result.removed[0]!, result.removed[0]!], result.record), bad);
  assert.deepEqual(putImportBack(store, [{ ...result.removed[0]!, id: M }], result.record), bad);
  assert.deepEqual(putImportBack(store, [{ ...result.removed[0]!, importId: J }], result.record), bad);
  assert.deepEqual(putImportBack(store, [{ ...result.removed[0]!, description: "z".repeat(5000) }], result.record), bad);
  assert.deepEqual(putImportBack(store, result.removed, { ...result.record, id: "invalid" }), bad);
  assert.deepEqual(snapshot(store), before);
  assert.ok(putImportBack(store, result.removed, result.record).ok);
  const restored = snapshot(store);
  assert.deepEqual(putImportBack(store, result.removed, result.record), bad); assert.deepEqual(snapshot(store), restored);
});
