// Invented transactions, balances and search phrases only.
import assert from "node:assert/strict";
import test from "node:test";
import { historyOf } from "../src/app/balances";
import { ledgerTotals, recentSearches, runningBalances } from "../src/app/query";
import type { Account, ImportRecord, Txn } from "../src/core/model";

const bank: Account = { id: "river", name: "River", kind: "chequing", currency: "CAD" };
const usd: Account = { ...bank, id: "sky", currency: "USD" };
const end = "2026-10-31";
const line = (id: string, amount: number, posted = end, account = bank): Txn =>
  ({ account: account.id, id, description: "Fern", amount, posted });

test("totals include the rest of the last day beyond page 1, net refunds and keep currencies apart", () => {
  const matches = Array.from({ length: 121 }, (_, i) => ({ account: bank, txn: line(String(i), -33) }));
  matches.push({ account: usd, txn: line("usd", 45, end, usd) }, { account: bank, txn: line("refund", 95, "2026-10-30") });
  const totals = ledgerTotals(matches);
  assert.deepEqual([...totals.all], [["CAD", -3898], ["USD", 45]]);
  assert.deepEqual([...totals.days.get(end)!], [["CAD", -3993], ["USD", 45]]);
  assert.equal(ledgerTotals([]).all.size, 0);
});

test("a search keeps five distinct completed phrases, newest first, without recording blanks", () => {
  const previous = ["外食", "over 50", "订阅", "yesterday", "10月"];
  const next = recentSearches(previous, "  Over    50  ");
  assert.deepEqual(next, ["Over 50", "外食", "订阅", "yesterday", "10月"]);
  assert.deepEqual(recentSearches(next, "  "), next);
  assert.deepEqual(recentSearches(next, "转账"), ["转账", "Over 50", "外食", "订阅", "yesterday"]);
  assert.equal(previous[0], "外食");
});

test("after each posting agrees with C63 on closing days, even with hidden rows, transfers, splits and gaps", () => {
  const records: ImportRecord[] = [end, "2026-11-01"].map((to, i) => ({
    id: "file" + i, account: bank.id, parser: "invented", at: to + "T00:00:00Z", from: to, to, lines: 2,
    closing: i ? -350 : 0, duplicates: 0, reconciliation: "unchecked",
  }));
  const lines = [line("c", 150), { ...line("b", -50), splits: [{ category: "other", amount: -50 }] },
    { ...line("a", 500), pair: "transfer" }, line("d", -350, "2026-11-01"), line("e", -7, "2026-11-03")];
  const after = runningBalances(bank, records, lines, lines);
  const c63 = historyOf(bank, records, lines);
  assert.equal(after.get("a"), c63.on(end)?.amount);
  assert.equal(after.get("a"), 0);
  assert.equal(after.get("b"), -500);
  assert.equal(after.get("c"), -450);
  assert.equal(after.get("d"), c63.on("2026-11-01")?.amount);
  assert.equal(after.has("e"), false);
  assert.equal(runningBalances(bank, records, lines, [lines[0]!]).get("c"), -450);
});
