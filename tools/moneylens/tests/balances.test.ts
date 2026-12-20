// C63. Every name, date and amount is invented.
import assert from "node:assert/strict";
import { test } from "node:test";
import { historyOf, netWorth } from "../src/app/balances";
import { BOOK, groupOf, setBalance, setExcluded } from "../src/app/ledger";
import type { Account, ImportRecord, Txn } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const bank: Account = { id: idOf(1), name: "Paper boat", kind: "chequing", currency: "CAD" };
const card: Account = { id: idOf(2), name: "Cloud", kind: "credit", currency: "CAD" };
const end = "2028-02-29", today = "2028-03-02";
function statement(n: number, from: string, to: string, closing?: number, account = bank.id): ImportRecord {
  return { id: idOf(n), account, parser: "invented", at: to + "T00:00:00.000Z", from, to, lines: 1,
    duplicates: 0, reconciliation: "unchecked", ...(closing === undefined ? {} : { closing }) };
}
function line(n: number, posted: string, amount: number, extra: Partial<Txn> = {}): Txn {
  return { id: idOf(n), account: bank.id, description: "Sprout", posted, amount, ...extra };
}

test("posted signs, not purchase dates or categories, move the balance in both directions", () => {
  const record = statement(10, "2028-02-01", end, 9100);
  const next = statement(11, "2028-03-01", "2028-03-31");
  const history = historyOf(bank, [next, record], [
    line(13, today, 351, { importId: next.id, pair: idOf(21) }),
    line(12, end, -900, { importId: record.id, date: "2028-02-26", splits: [{ category: "other", amount: -900 }] }),
    line(14, "2028-02-28", 200, { importId: record.id }),
    line(15, "2028-03-06", -281, { importId: next.id }),
  ]);
  assert.equal(history.on("2028-02-27")?.amount, 9800);
  assert.equal(history.on("2028-02-28")?.amount, 10000);
  assert.equal(history.on(end)?.amount, 9100);
  assert.deepEqual(history.on(today), { amount: 9451, anchor: { source: "statement", on: end, amount: 9100 } });
  assert.equal(history.on("2028-03-31")?.amount, 9170);
  assert.equal(history.on("2028-04-01"), null);
});

test("choose by day, then saved time and id, with a same-day typed correction taking priority", () => {
  const older = statement(10, "2028-02-01", end, 480);
  const newer = { ...statement(11, "2028-02-15", end, 500), at: "2028-03-01T01:00:00.000Z" };
  const tie = { ...newer, id: idOf(12), closing: 501 };
  const winner = tie.id > newer.id ? 501 : 500;
  for (const records of [[tie, older, newer], [older, newer, tie]]) {
    const withDate = (on: string) => historyOf({ ...bank, balance: { on, amount: 0 } }, records, [line(15, "2028-03-01", 3)]);
    assert.equal(withDate("2028-02-28").on(end)?.amount, winner);
    assert.equal(withDate(end).on(end)?.anchor.source, "typed");
    assert.equal(withDate("2028-03-01").on(end)?.amount, -3);
    assert.equal(withDate("2028-03-01").on("2028-03-01")?.amount, 0);
  }
});

test("a manual line covers just its own day, and old CSV rows give a period but no invented closing date", () => {
  const undated = { ...statement(10, "2028-02-01", end, 800), from: undefined, to: undefined };
  const lines = [line(12, "2028-02-01", 250, { importId: undated.id }), line(13, end, -90, { importId: undated.id }),
    line(14, "2028-03-01", -100), line(15, "2028-03-03", -200)];
  assert.equal(historyOf(bank, [undated], lines).on(end), null);
  const history = historyOf({ ...bank, balance: { on: end, amount: 1000 } }, [undated], lines);
  assert.equal(history.on("2028-02-14")?.amount, 1090);
  assert.equal(history.on("2028-03-01")?.amount, 900);
  assert.equal(history.on(today), null);
  assert.equal(history.on("2028-03-03"), null, "no inference across the missing day");
});

test("a typed amount by itself does not overwrite yesterday's closing, or count impossible days", () => {
  const record = statement(10, "2028-02-01", end, 8000);
  const typed = { ...bank, balance: { amount: 9000, on: "2028-03-01" } };
  const history = historyOf(typed, [record], [line(20, today, -230)]);
  assert.equal(history.on(end)?.amount, 8000);
  assert.equal(history.on(today)?.amount, 8770);
  const covered = historyOf(typed, [record], [line(21, "2028-02-30", 9000), line(22, "2028-03-01", 1000)]);
  assert.equal(covered.on("2028-02-30"), null);
  assert.equal(covered.on(end)?.amount, 8000);
});

test("month ends respect gaps, closed, merged and excluded accounts, debt and separate currencies", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  for (const account of [bank, card, { ...bank, id: idOf(3), currency: "JPY" }, { ...bank, id: idOf(4), excluded: true },
    { ...bank, id: idOf(5), closed: true }, { ...card, id: idOf(6), mergedInto: card.id }]) {
    assert.ok(store.add("account", BOOK, account).ok);
  }
  for (const record of [statement(10, "2027-12-01", "2027-12-31", 8000),
    statement(11, "2028-02-01", today, 9600), statement(12, "2027-12-01", today, -3000, card.id)]) {
    assert.ok(store.add("import", BOOK, record).ok);
  }
  assert.ok(store.add("txn", groupOf(bank.id), line(20, today, 500, { importId: idOf(11) })).ok);
  assert.ok(setBalance(store, idOf(3), 400, today).ok);
  const { holdings, totals } = netWorth(store, today);
  assert.equal(holdings.length, 4);
  assert.equal(holdings.find((h) => h.account.id === card.id)?.today?.amount, -3000);
  assert.deepEqual(totals.map((n) => [n.currency, n.today, n.change]), [["CAD", 6600, 500], ["JPY", 400, null]]);
  assert.equal(totals[0]!.months.length, 12);
  assert.equal(totals[0]!.months[0]!.on, "2027-03-31");
  assert.deepEqual(totals[0]!.months.slice(-3), [
    { on: "2027-12-31", amount: 5000 }, { on: "2028-01-31", amount: null }, { on: end, amount: 6100 },
  ]);
  assert.ok(setExcluded(store, idOf(4), false).ok);
  assert.equal(netWorth(store, today).totals[0]!.today, null, "never present a partial sum as net worth");
  assert.ok(setExcluded(store, idOf(3), true).ok);
  assert.deepEqual(netWorth(store, today).totals.map((n) => n.currency), ["CAD"]);
});

test("no accounts, no anchor and a real zero are distinct", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  assert.deepEqual(netWorth(store, today), { holdings: [], totals: [] });
  assert.ok(store.add("account", BOOK, bank).ok);
  assert.ok(store.add("import", BOOK, statement(12, "2028-02-01", today)).ok);
  assert.equal(netWorth(store, today).totals[0]!.today, null);
  assert.ok(setBalance(store, bank.id, 0, today).ok);
  assert.equal(netWorth(store, today).totals[0]!.today, 0);
  assert.equal(netWorth(store, today).totals[0]!.change, 0);
});

test("statements end before today: the latest known balance stands in, with its day, and no change is claimed (C63 review)", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  assert.ok(store.add("account", BOOK, bank).ok);
  assert.ok(store.add("import", BOOK, statement(12, "2028-02-01", end, 9100)).ok);
  const later = "2028-03-20";
  const { holdings, totals } = netWorth(store, later);
  assert.deepEqual(holdings[0]!.today, { amount: 9100, anchor: { source: "statement", on: end, amount: 9100 }, asOf: end });
  assert.equal(totals[0]!.today, 9100);
  assert.equal(totals[0]!.asOf, end);
  assert.equal(totals[0]!.change, null);
  assert.equal(historyOf(bank, [statement(12, "2028-02-01", end, 9100)], []).on(later), null, "on() itself still never guesses past the records");
});
