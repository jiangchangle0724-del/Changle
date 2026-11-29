// Records of exports (card C26, VAULT-5). Invented records only (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { lastExport, recordExport, reminderOf } from "../src/app/exports";
import { BOOK } from "../src/app/ledger";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 10, 29, 12, 0, 0);
const at = (daysAgo: number): string => new Date(NOW - daysAgo * DAY).toISOString();

const fresh = async (): Promise<Store> => Store.open(await testVault(), new MemoryCache());
/** An export record as another device (or another version of the app) might have written it. */
let serial = 1000;
const record = (store: Store, fields: Record<string, unknown>, id = idOf(++serial)): void =>
  assert.ok(store.add("export", BOOK, { id, what: "transactions", made: at(1), ...fields } as Value).ok);

test("each export adds a record of its kind and time, in the book's group", async () => {
  const store = await fresh();
  assert.equal(store.list("export").length, 0);
  assert.deepEqual(recordExport(store, "transactions", NOW), { ok: true });
  assert.deepEqual(recordExport(store, "settings", NOW + 1000), { ok: true });
  const made = store.list("export");
  assert.equal(made.length, 2);
  assert.deepEqual(made.map((v) => v.what).sort(), ["settings", "transactions"]);
  assert.deepEqual(made.map((v) => v.made).sort(), [new Date(NOW).toISOString(), new Date(NOW + 1000).toISOString()]);
  assert.equal(new Set(made.map((v) => v.id)).size, 2, "each has an id of its own");
  assert.ok(made.every((v) => Object.keys(v).sort().join() === "id,made,what"));
});

test("with no export, there is no last one, and the reminder says none", async () => {
  const store = await fresh();
  assert.equal(lastExport(store), undefined);
  assert.deepEqual(reminderOf(store, NOW), { kind: "none" });
});

test("lastExport takes the newest, whichever its kind", async () => {
  const store = await fresh();
  record(store, { what: "settings", made: at(40) }, idOf(1));
  record(store, { what: "transactions", made: at(3) }, idOf(2));
  record(store, { what: "settings", made: at(10) }, idOf(3));
  assert.deepEqual(lastExport(store), { id: idOf(2), what: "transactions", made: at(3) });
  recordExport(store, "settings", NOW);
  assert.equal(lastExport(store)?.what, "settings");
  assert.equal(lastExport(store)?.made, new Date(NOW).toISOString());
});

test("at the same time, the smaller id is the one", async () => {
  const store = await fresh();
  record(store, { what: "settings", made: at(2) }, idOf(9));
  record(store, { what: "transactions", made: at(2) }, idOf(4));
  assert.equal(lastExport(store)?.id, idOf(4));
});

test("records that do not fit are left out, not trusted", async () => {
  const store = await fresh();
  const good = idOf(1);
  record(store, { what: "settings", made: at(50) }, good);
  const bad: Record<string, unknown>[] = [
    { what: "everything" }, { what: 5 }, { what: null }, { what: "Transactions" },
    { made: "yesterday" }, { made: "2026-11-28" }, { made: 5 }, { made: null }, { made: "2026-11-28T10:00:00+02:00" }, { made: "+275760-09-13T00:00:00.000Z" },
  ];
  for (const fields of bad) record(store, fields);
  assert.ok(store.add("export", BOOK, { id: idOf(800), what: "settings" } as Value).ok); // no time
  assert.ok(store.add("export", BOOK, { id: idOf(801), made: at(1) } as Value).ok); // no kind
  assert.equal(lastExport(store)?.id, good, "only the one that fits counts, though newer ones are there");
  assert.equal(store.list("export").length, 13, "the others stay in the store");
  assert.deepEqual(reminderOf(store, NOW), { kind: "old", days: 50 });
});

test("the 30 days' edge: at 29 and 30 days nothing is said, at 31 the days are", async () => {
  for (const [days, said] of [[0, null], [29, null], [30, null], [31, { kind: "old", days: 31 }], [45, { kind: "old", days: 45 }]] as const) {
    const store = await fresh();
    record(store, { made: at(days) });
    assert.deepEqual(reminderOf(store, NOW), said, `${days} days ago`);
  }
  // a little over 30 days is still 30 whole days; a whole day more is not
  const store = await fresh();
  record(store, { made: new Date(NOW - 30 * DAY - DAY / 2).toISOString() });
  assert.equal(reminderOf(store, NOW), null);
  const later = await fresh();
  record(later, { made: new Date(NOW - 31 * DAY).toISOString() });
  assert.deepEqual(reminderOf(later, NOW), { kind: "old", days: 31 });
});

test("an export dated after now (a clock set back) counts as made today", async () => {
  const store = await fresh();
  record(store, { made: new Date(NOW + 5 * DAY).toISOString() });
  assert.equal(reminderOf(store, NOW), null);
  record(store, { made: new Date(NOW + 45 * DAY).toISOString() });
  assert.equal(reminderOf(store, NOW), null, "however far ahead");
});

test("a record whose time is not a time is never the last export, even the first one read", async () => {
  const store = await fresh();
  record(store, { what: "settings", made: "yesterday" });
  assert.equal(lastExport(store), undefined);
  assert.deepEqual(reminderOf(store, NOW), { kind: "none" });
  record(store, { what: "settings", made: at(2) });
  assert.equal(lastExport(store)!.made, at(2));
});

test("an old export is the reminder only until a new one is made", async () => {
  const store = await fresh();
  record(store, { made: at(90) });
  assert.deepEqual(reminderOf(store, NOW), { kind: "old", days: 90 });
  recordExport(store, "transactions", NOW);
  assert.equal(reminderOf(store, NOW), null);
});
