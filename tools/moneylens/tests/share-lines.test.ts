// The lines behind a line of the overview's "where the money went" (Steve, 2026-12-12: pressed again, it opens that
// category's transactions, where each can be filed again). Only invented accounts, merchants and lines (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK, groupOf } from "../src/app/ledger";
import { overviewOf } from "../src/app/overview";
import { choose, listed } from "../src/app/transactions";
import type { Txn } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const A = idOf(1), B = idOf(2), US = idOf(3), SHUT = idOf(4), TODAY = "2026-11-28", MONTH = "2026-11";

async function vault() {
  const store = await Store.open(await testVault(), new MemoryCache());
  let serial = 100;
  const account = (id: string, currency = "CAD", closed = false) => assert.ok(store.add("account", BOOK, { id, currency, closed, kind: "chequing", name: "Invented account " + id.slice(0, 4) }).ok);
  const line = (posted: string, amount: number, fields: Partial<Txn> = {}): Txn => {
    const txn: Txn = { id: idOf(++serial), account: A, posted, amount, description: "INVENTED UNKNOWN SHOP", ...fields };
    assert.ok(store.add("txn", groupOf(txn.account), txn as unknown as Value).ok);
    return txn;
  };
  for (const [id, currency, closed] of [[A, "CAD", false], [B, "CAD", false], [US, "USD", false], [SHUT, "CAD", true]] as const) account(id, currency, closed);
  // eating out: two meals, a refund, one in another account, one split with groceries
  line("2026-11-02", -4250, { category: "dining", description: "INVENTED NOODLE HOUSE" });
  line("2026-11-09", -1875, { category: "dining", description: "INVENTED DUMPLING BAR" });
  line("2026-11-10", 500, { category: "dining", description: "INVENTED DUMPLING BAR REFUND" });
  line("2026-11-12", -3300, { account: B, category: "dining", description: "INVENTED HOTPOT" });
  line("2026-11-14", -9000, { description: "INVENTED MARKET AND CAFE", splits: [{ category: "groceries", amount: -6000 }, { category: "dining", amount: -3000 }] });
  // not eating out this month: another month, another currency, a closed account, a move, groceries, unsorted
  line("2026-10-30", -2000, { category: "dining", description: "INVENTED OCTOBER DINNER" });
  line("2026-11-03", -1500, { account: US, category: "dining", description: "INVENTED US DINER" });
  line("2026-11-04", -2500, { account: SHUT, category: "dining", description: "INVENTED CLOSED CARD DINNER" });
  const out = line("2026-11-05", -10000, { description: "INVENTED TRANSFER TO SAVINGS" });
  const into = line("2026-11-05", 10000, { account: B, description: "INVENTED TRANSFER FROM CHEQUING" });
  assert.ok(store.change(out.id, { pair: into.id }).ok && store.change(into.id, { pair: out.id }).ok);
  line("2026-11-06", -6400, { category: "groceries", description: "INVENTED GREENGROCER" });
  line("2026-11-07", -777, { description: "INVENTED UNKNOWN KIOSK" });
  line("2026-11-08", 999, { description: "INVENTED UNKNOWN DEPOSIT" });
  return { store, line };
}

test("each category's lines add up to the overview's figure for it, unsorted spending included", async () => {
  const { store } = await vault();
  const cad = overviewOf(store, { month: MONTH, today: TODAY }).currencies.find((c) => c.currency === "CAD")!;
  assert.ok(cad.spending.length >= 3);
  for (const share of cad.spending) {
    const found = listed(store, { share: { month: MONTH, currency: "CAD", category: share.category } });
    assert.equal(found.spent, share.amount, `${share.category}`);
    assert.equal(found.total, found.rows.length);
  }
  const usd = overviewOf(store, { month: MONTH, today: TODAY }).currencies.find((c) => c.currency === "USD")!;
  assert.equal(listed(store, { share: { month: MONTH, currency: "USD", category: "dining" } }).spent, usd.spending.find((s) => s.category === "dining")!.amount);
});

test("eating out: its meals, refund and split part; not the other month, currency, closed account or a move", async () => {
  const { store } = await vault();
  const found = listed(store, { share: { month: MONTH, currency: "CAD", category: "dining" } });
  assert.deepEqual(found.rows.map((r) => r.txn.description), ["INVENTED MARKET AND CAFE", "INVENTED HOTPOT", "INVENTED DUMPLING BAR REFUND", "INVENTED DUMPLING BAR", "INVENTED NOODLE HOUSE"]);
  assert.equal(found.spent, 4250 + 1875 - 500 + 3300 + 3000);
  // unsorted spending: what went out unfiled, not what came in
  const unsorted = listed(store, { share: { month: MONTH, currency: "CAD", category: null } });
  assert.deepEqual(unsorted.rows.map((r) => r.txn.description), ["INVENTED UNKNOWN KIOSK"]);
  // an account chosen and a search narrow it further; the plain list is unchanged
  assert.deepEqual(listed(store, { account: B, share: { month: MONTH, currency: "CAD", category: "dining" } }).rows.map((r) => r.txn.description), ["INVENTED HOTPOT"]);
  assert.deepEqual(listed(store, { search: "dumpling", share: { month: MONTH, currency: "CAD", category: "dining" } }).spent, 1875 - 500);
  assert.equal(listed(store).spent, undefined);
});

test("a line filed elsewhere while looking stays listed, and no longer counts", async () => {
  const { store } = await vault();
  const share = { month: MONTH, currency: "CAD", category: "dining" };
  const hotpot = listed(store, { share }).rows.find((r) => r.txn.description === "INVENTED HOTPOT")!.txn;
  assert.ok(choose(store, hotpot.id, "groceries").ok);
  assert.ok(!listed(store, { share }).rows.some((r) => r.txn.id === hotpot.id));
  const kept = listed(store, { share, keep: new Set([hotpot.id]) });
  assert.ok(kept.rows.some((r) => r.txn.id === hotpot.id && r.classified.category === "groceries"));
  assert.equal(kept.spent, 4250 + 1875 - 500 + 3000);
  assert.equal(kept.spent, overviewOf(store, { month: MONTH, today: TODAY }).currencies.find((c) => c.currency === "CAD")!.spending.find((s) => s.category === "dining")!.amount);
});
