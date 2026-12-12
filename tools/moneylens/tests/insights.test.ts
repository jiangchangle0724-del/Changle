// Invented records only (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { insightsOf, type Insight } from "../src/app/insights";
import { BOOK, groupOf } from "../src/app/ledger";
import type { Txn } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

/** The other side of a move, in an account not kept here: since C45 a pair counts only when both lines name each other. */
const OTHER = idOf(4242);
const otherSide = (store: Store, of: Txn, id: string): Txn => {
  assert.ok(store.add("txn", groupOf(OTHER), { id, account: OTHER, posted: of.posted, amount: -of.amount, description: "INVENTED OTHER SIDE", pair: of.id } as unknown as Value).ok);
  return of;
};


const A = idOf(1), B = idOf(2), TODAY = "2026-11-10";
async function fixture() {
  const store = await Store.open(await testVault(), new MemoryCache());
  let serial = 100;
  const account = (id = A, currency = "CAD", closed = false) => assert.ok(store.add("account", BOOK, { id, currency, closed, kind: "chequing", name: "Invented account" }).ok);
  const line = (posted: string, amount: number, fields: Partial<Txn> = {}) => {
    const txn: Txn = { id: idOf(++serial), account: A, posted, amount, description: `Invented shop ${serial}`, ...fields };
    assert.ok(store.add("txn", groupOf(txn.account), txn as unknown as Value).ok);
    return txn;
  };
  const usual = (category: string, amount: number, fields: Partial<Txn> = {}) => {
    for (const month of ["08", "09", "10"]) line(`2026-${month}-05`, -amount, { category, ...fields });
  };
  account();
  return { store, line, account, usual };
}
const ofKind = <K extends Insight["kind"]>(store: Store, kind: K, today = TODAY) => insightsOf(store, today).filter((i): i is Extract<Insight, { kind: K }> => i.kind === kind);

test("no lines has no insights, including a kept account with no lines", async () => {
  assert.deepEqual(insightsOf((await fixture()).store, TODAY), []);
});

test("over and under describe this month only, through today; equal income and spending says neither", async () => {
  const { store, account, line } = await fixture(); account(B, "USD"); account(idOf(3), "EUR");
  line("2026-11-01", 10000, { category: "pay" }); line("2026-11-10", -15000, { category: "dining" });
  line("2026-11-11", 900000, { category: "pay" }); line("2026-10-10", -90000);
  line("2026-11-01", 20000, { account: B, category: "pay" }); line("2026-11-05", -10000, { account: B });
  line("2026-11-01", 100, { account: idOf(3) }); line("2026-11-05", -100, { account: idOf(3) });
  assert.deepEqual(insightsOf(store, TODAY).slice(0, 2), [
    { kind: "over", currency: "CAD", month: "2026-11", by: 5000 },
    { kind: "under", currency: "USD", month: "2026-11", by: 10000 },
  ]);
  assert.equal(ofKind(store, "over").length, 1); assert.equal(ofKind(store, "under").length, 1);
});

test("rise and fall include exactly 25% and exactly 50 dollars, excluding either smaller threshold", async () => {
  const { store, line, usual } = await fixture();
  usual("dining", 20000); line("2026-11-05", -25000, { category: "dining" });
  usual("shopping", 20000); line("2026-11-05", -15000, { category: "shopping" });
  assert.deepEqual(ofKind(store, "rise"), [{ kind: "rise", category: "dining", currency: "CAD", now: 25000, usual: 20000 }]);
  assert.deepEqual(ofKind(store, "fall"), [{ kind: "fall", category: "shopping", currency: "CAD", now: 15000, usual: 20000 }]);
  const small = await fixture(); small.usual("dining", 10000); small.line("2026-11-05", -14999, { category: "dining" });
  small.usual("shopping", 30000); small.line("2026-11-05", -35000, { category: "shopping" });
  small.usual("health", 10000); small.line("2026-11-05", -5001, { category: "health" });
  assert.deepEqual(ofKind(small.store, "rise"), []); assert.deepEqual(ofKind(small.store, "fall"), []);
});

test("currency decimals scale the 50 threshold, including zero and three decimal currencies", async () => {
  const { store, line, usual, account } = await fixture(); account(B, "JPY"); account(idOf(3), "KWD");
  usual("dining", 200, { account: B }); line("2026-11-05", -250, { category: "dining", account: B });
  usual("health", 100, { account: B }); line("2026-11-05", -149, { category: "health", account: B });
  usual("dining", 200000, { account: idOf(3) }); line("2026-11-05", -250000, { category: "dining", account: idOf(3) });
  usual("health", 100000, { account: idOf(3) }); line("2026-11-05", -149999, { category: "health", account: idOf(3) });
  assert.deepEqual(ofKind(store, "rise").map((r) => [r.currency, r.now, r.usual]), [["KWD", 250000, 200000], ["JPY", 250, 200]]);
});

test("early-month usual averages the same days of precisely the three preceding whole months", async () => {
  const { store, line } = await fixture();
  for (const [month, amount] of [["08", 10000], ["09", 20000], ["10", 30000]] as const) {
    line(`2026-${month}-05`, -amount, { category: "dining" });
    line(`2026-${month}-11`, -90000, { category: "dining" });
  }
  line("2026-07-05", -900000, { category: "dining" });
  line("2026-11-10", -25000, { category: "dining" }); line("2026-11-11", -90000, { category: "dining" });
  assert.deepEqual(ofKind(store, "rise"), [{ kind: "rise", category: "dining", currency: "CAD", now: 25000, usual: 20000 }]);
});

test("day comparison caps at shorter months' last day and supports a year boundary", async () => {
  const { store, line } = await fixture();
  for (const day of ["2025-11-30", "2025-12-31", "2026-01-31"]) line(day, -20000, { category: "dining" });
  line("2026-02-28", -25000, { category: "dining" });
  // On February 28, the prior months' days 30/31 are outside the like-for-like window.
  assert.deepEqual(ofKind(store, "rise", "2026-02-28"), []);
  const end = await fixture();
  for (const day of ["2025-12-31", "2026-01-31", "2026-02-28"]) end.line(day, -20000, { category: "dining" });
  end.line("2026-03-31", -25000, { category: "dining" });
  assert.equal(ofKind(end.store, "rise", "2026-03-31")[0]?.usual, 20000);
});

test("changes sort largest absolute amount first, tie by currency/category, and stop at two globally", async () => {
  const { store, line, usual, account } = await fixture(); account(B, "USD");
  usual("dining", 20000); line("2026-11-05", -25000, { category: "dining" });
  usual("shopping", 40000); line("2026-11-05", -20000, { category: "shopping" });
  usual("health", 30000, { account: B }); line("2026-11-05", -60000, { category: "health", account: B });
  assert.deepEqual(insightsOf(store, TODAY).filter((i) => i.kind === "rise" || i.kind === "fall").map((i) => [i.kind, "category" in i ? i.category : "", i.currency]), [["rise", "health", "USD"], ["fall", "shopping", "CAD"]]);
  const tied = await fixture(); tied.usual("shopping", 20000); tied.usual("dining", 20000);
  tied.line("2026-11-05", -25000, { category: "shopping" }); tied.line("2026-11-05", -25000, { category: "dining" });
  assert.deepEqual(ofKind(tied.store, "rise").map((i) => i.category), ["dining", "shopping"]);
});

test("kept uses three full previous months, weighted income rather than monthly percentages, and keeps currencies apart", async () => {
  const { store, line, account } = await fixture(); account(B, "USD");
  for (const month of ["08", "09", "10"]) {
    line(`2026-${month}-01`, 100000, { category: "pay" }); line(`2026-${month}-25`, -82000, { category: "dining" });
    line(`2026-${month}-01`, 20000, { account: B, category: "pay" }); line(`2026-${month}-25`, -10000, { account: B });
  }
  line("2026-07-01", 900000); line("2026-11-01", -900000);
  assert.deepEqual(ofKind(store, "kept"), [{ kind: "kept", currency: "CAD", share: 18, months: 3 }, { kind: "kept", currency: "USD", share: 50, months: 3 }]);
  line("2026-10-25", 100000, { category: "pay" });
  assert.equal(ofKind(store, "kept")[0]?.share, 38.5);
});

test("no positive historical income or a negative kept amount produces no kept assertion", async () => {
  const { store, line } = await fixture(); line("2026-10-01", -10000);
  assert.deepEqual(ofKind(store, "kept"), []);
  line("2026-10-01", 5000, { category: "pay" }); assert.deepEqual(ofKind(store, "kept"), []);
});

test("recurring sums active own-currency patterns, excluding ended and future patterns", async () => {
  const { store, line, account } = await fixture(); account(B, "USD");
  for (const month of ["09", "10", "11"]) {
    line(`2026-${month}-01`, -1200, { description: "Invented Moon Club" });
    line(`2026-${month}-01`, -2000, { description: "Invented Sun Club" });
    line(`2026-${month}-01`, -700, { account: B, description: "Invented Moon Club" });
    line(`2026-${month}-11`, -9000, { description: "Invented Future Club" });
  }
  for (const month of ["01", "02", "03"]) line(`2026-${month}-01`, -10000, { description: "Invented Ended Club" });
  assert.deepEqual(ofKind(store, "recurring"), [{ kind: "recurring", currency: "CAD", yearly: 38400, count: 2 }, { kind: "recurring", currency: "USD", yearly: 8400, count: 1 }]);
});

test("closed or missing accounts and paired or transfer-category moves contribute no money or recurring insights", async () => {
  const { store, line, account } = await fixture(); account(B, "USD", true);
  for (const month of ["08", "09", "10", "11"]) {
    line(`2026-${month}-01`, -50000, { account: B, category: "dining", description: "Invented Closed Club" });
    line(`2026-${month}-01`, 900000, { account: idOf(99), category: "pay" });
    otherSide(store, line(`2026-${month}-01`, -20000, { pair: idOf(2000 + Number(month)), category: "dining", description: "Invented Paired Club" }), idOf(2000 + Number(month)));
    otherSide(store, line(`2026-${month}-01`, 30000, { pair: idOf(2100 + Number(month)), category: "pay" }), idOf(2100 + Number(month)));
    line(`2026-${month}-01`, -40000, { category: "investing", description: "Invented Transfer Club" });
    line(`2026-${month}-01`, 20000, { category: "transfer" });
  }
  assert.deepEqual(insightsOf(store, TODAY), []);
});

test("splits, refunds, unsorted lines and user classification follow overview semantics, without writing the store", async () => {
  const { store, line } = await fixture();
  for (const month of ["08", "09", "10"]) line(`2026-${month}-05`, -25000, { splits: [{ category: "dining", amount: -20000 }, { category: "shopping", amount: -5000 }] });
  line("2026-11-05", -28000, { category: "dining" }); line("2026-11-05", 3000, { category: "dining" });
  line("2026-11-05", 50000); line("2026-11-05", -5000);
  const before = structuredClone(store.everything()), changes = store.changes;
  assert.deepEqual(ofKind(store, "rise"), [{ kind: "rise", category: "dining", currency: "CAD", now: 25000, usual: 20000 }]);
  assert.equal(ofKind(store, "under")[0]?.by, 20000);
  assert.deepEqual(store.everything(), before); assert.equal(store.changes, changes);
  assert.ok(store.add("rule", BOOK, { id: idOf(90), text: "Invented shop", category: "transfer" }).ok);
  // Manual dining categories still override the rule; unsorted lines now become moves.
  assert.equal(ofKind(store, "over")[0]?.by, 25000);
});

test("zero usual and net refunds do not invent a percentage; average presentation rounding never changes thresholds", async () => {
  const { store, line } = await fixture();
  line("2026-11-05", -20000, { category: "dining" });
  for (const month of ["08", "09", "10"]) line(`2026-${month}-05`, -20000, { category: "shopping" });
  line("2026-11-05", 10000, { category: "shopping" });
  assert.deepEqual(ofKind(store, "rise"), []); assert.deepEqual(ofKind(store, "fall"), []);
  const exact = await fixture();
  exact.line("2026-08-05", -20000, { category: "dining" }); exact.line("2026-09-05", -20000, { category: "dining" }); exact.line("2026-10-05", -20001, { category: "dining" });
  exact.line("2026-11-05", -25000, { category: "dining" });
  assert.deepEqual(ofKind(exact.store, "rise"), []);
});
