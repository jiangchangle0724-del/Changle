/** Accounts in several currencies, told in one (src/app/onemoney.ts). Invented records and rates only (SEC-12). */
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { balancesOn, netWorth } from "../src/app/balances";
import { budgetsOf } from "../src/app/budgets";
import { removeBudget, setBudget } from "../src/app/budgetset";
import { homeOf } from "../src/app/home";
import { accounts, BOOK, groupOf, txns } from "../src/app/ledger";
import { mixOf } from "../src/app/mix";
import { goBy, inOne, moneyOf, rateOf, rawOf, setMoney, tellerOf, yearsWanted } from "../src/app/onemoney";
import { overviewOf } from "../src/app/overview";
import { ledgerTotals, queryLines } from "../src/app/query";
import { reportOf } from "../src/app/report";
import { reviewOf } from "../src/app/review";
import { ask } from "../src/app/ask";
import { counted, listed } from "../src/app/transactions";
import type { Txn } from "../src/core/model";
import { RateTable } from "../src/core/rates";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const CARD = idOf(1), WALLET = idOf(2), YEN = idOf(3), ODD = idOf(4), TODAY = "2026-11-20";
const RATES = () => new RateTable([{ year: 2026, days: ["01-02", "11-02", "11-10"], rates: { CNY: [0.25, 0.2, 0.22], JPY: [0.01, 0.01, 0.01], USD: [1.5, 1.5, 1.6] } }]);
afterEach(() => goBy(null));

async function book() {
  const store = await Store.open(await testVault(), new MemoryCache());
  let serial = 100;
  const account = (id: string, currency: string, fields: object = {}) => assert.ok(store.add("account", BOOK, { id, currency, kind: "chequing", name: `Invented ${currency}`, ...fields } as Value).ok);
  const line = (account: string, posted: string, amount: number, description: string, fields: Partial<Txn> = {}): string => {
    const id = idOf(++serial);
    assert.ok(store.add("txn", groupOf(account), { id, account, posted, amount, description, ...fields } as unknown as Value).ok);
    return id;
  };
  account(CARD, "CAD", { kind: "credit" });
  account(WALLET, "CNY");
  return { store, account, line };
}

test("with one currency, with no rates, or when they are to be kept apart, the book is itself", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  assert.ok(store.add("account", BOOK, { id: CARD, currency: "CAD", kind: "credit", name: "Card" }).ok);
  goBy(RATES());
  assert.equal(inOne(store), store);
  assert.deepEqual(yearsWanted(store, TODAY), []);
  assert.ok(store.add("account", BOOK, { id: WALLET, currency: "CNY", kind: "chequing", name: "Wallet" }).ok);
  assert.notEqual(inOne(store), store);
  assert.equal(inOne(inOne(store)), inOne(store), "told once is told");
  assert.equal(rawOf(inOne(store)), store);
  assert.ok(setMoney(store, { main: "CAD", apart: true }).ok);
  assert.equal(inOne(store), store);
  assert.deepEqual(yearsWanted(store, TODAY), []);
  assert.ok(setMoney(store, { main: "CAD", apart: false }).ok);
  assert.notEqual(inOne(store), store);
  assert.equal(store.list("money").length, 1, "the choice is one record, changed");
  goBy(null);
  assert.equal(inOne(store), store);
});

test("which currency they are told in: the person's choice, Canadian dollars when any account is in them, or that of most lines", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  assert.deepEqual(moneyOf(store), { main: "CAD", apart: false, chosen: false });
  for (const [id, currency] of [[WALLET, "CNY"], [YEN, "JPY"]] as const) assert.ok(store.add("account", BOOK, { id, currency, kind: "chequing", name: currency }).ok);
  assert.ok(store.add("txn", groupOf(YEN), { id: idOf(50), account: YEN, posted: "2026-11-03", amount: -900, description: "INVENTED NOODLES" }).ok);
  assert.equal(moneyOf(store).main, "JPY");
  assert.ok(store.add("account", BOOK, { id: CARD, currency: "CAD", kind: "credit", name: "Card" }).ok);
  assert.equal(moneyOf(store).main, "CAD");
  assert.ok(setMoney(store, { main: "USD", apart: false }).ok);
  assert.deepEqual(moneyOf(store), { main: "USD", apart: false, chosen: true });
  assert.equal(setMoney(store, { main: "dollars", apart: false }).ok, false);
  // (a record another device wrote is one that counts only if it says a currency and a time)
  assert.ok(store.add("money", BOOK, { id: idOf(60), main: "yuan", made: "2027-01-01T00:00:00.000Z" }).ok);
  assert.ok(store.add("money", BOOK, { id: idOf(61), main: "EUR", made: "one day" }).ok);
  assert.equal(moneyOf(store).main, "USD");
});

test("the years that are asked for go back to the first line in another currency, and to the year before in its first days", async () => {
  const { store, line } = await book();
  line(CARD, "2019-05-01", -100, "OLD SHOP");
  assert.deepEqual(yearsWanted(store, TODAY), [2026]);
  assert.deepEqual(yearsWanted(store, "2027-01-04"), [2027, 2026]);
  line(WALLET, "2024-05-01", -100, "OLD NOODLES");
  assert.deepEqual(yearsWanted(store, TODAY), [2026, 2025, 2024]);
});

test("a meal paid for in yuan is part of the month, at its own day's rate; the line itself stays as it is", async () => {
  const { store, line } = await book();
  line(CARD, "2026-11-03", -5000, "DINING PLACE", { category: "dining" });
  const early = line(WALLET, "2026-11-03", -10000, "面馆", { category: "dining" }), late = line(WALLET, "2026-11-12", -10000, "面馆", { category: "dining" });
  const cut = line(WALLET, "2026-11-12", -10001, "超市", { splits: [{ category: "groceries", amount: -3334 }, { category: "dining", amount: -6667 }] });
  const before = homeOf(store, TODAY, 6);
  assert.deepEqual(before.months.map((m) => [m.currency, m.months.at(-1)!.spending]).sort(), [["CAD", 5000], ["CNY", 30001]]);
  assert.equal(before.mixed, true);
  goBy(RATES());
  const home = homeOf(store, TODAY, 6);
  // ¥100 is $20 on the 3rd (the 2nd's rate), and $22 on the 12th (the 10th's); ¥100.01 is $22.00
  assert.deepEqual(home.months.map((m) => [m.currency, m.months.at(-1)!.spending]), [["CAD", 5000 + 2000 + 2200 + 2200]]);
  assert.deepEqual(home.months[0]!.months.at(-1)!.shares.map((s) => [s.category, s.amount]).sort(), [["dining", 5000 + 2000 + 2200 + (2200 - 733)], ["groceries", 733]]);
  assert.deepEqual(mixOf(store, "2026-11", TODAY), [{ currency: "CNY", spent: 30001, told: 6400 }]);
  // the accounts are still in their own currencies
  assert.deepEqual(home.accounts.map((a) => [a.currency, a.spent]), [["CAD", 5000], ["CNY", 30001]]);
  assert.equal(store.get(early)!.amount, -10000);
  assert.deepEqual(txns(store).filter((t) => t.account === WALLET).map((t) => t.amount).sort(), [-10000, -10000, -10001]);
  // every other sum agrees
  for (const [what, spent] of [["overview", overviewOf(store, { today: TODAY }).currencies.map((c) => c.totals.spending)], ["report", reportOf(store).currencies.map((c) => c.spending.total)], ["review", reviewOf(store, "2026-11", "2026-11-30").map((r) => r.spending)]] as const) assert.deepEqual(spent, [11400], what);
  // the lines behind a figure: their sum in one currency, each line in its own
  const share = { month: "2026-11", currency: "CAD", category: "dining" }, behind = listed(store, { share });
  assert.equal(behind.spent, 5000 + 2000 + 2200 + 1467);
  assert.deepEqual(new Set(behind.rows.map((r) => r.txn.id)).has(late), true);
  assert.deepEqual(behind.rows.filter((r) => r.account.id === WALLET).map((r) => [r.txn.amount, r.told!.amount, r.told!.currency]).sort(), [[-10000, -2000, "CAD"], [-10000, -2200, "CAD"], [-10001, -2200, "CAD"]]);
  const query = { search: "", today: TODAY, copies: [], near: [] };
  assert.equal(queryLines(store, { ...query, share }).spent, behind.spent);
  const found = queryLines(store, query);
  assert.deepEqual([...ledgerTotals(found.rows).all], [["CAD", -11400]]);
  assert.deepEqual(counted(found.rows.find((r) => r.txn.id === cut)!).splits!.map((p) => p.amount), [-733, -1467], "the parts still add up to the line");
  // (searched by what the receipt says, or by what it came to; a limit is in the currency of the sums)
  assert.deepEqual(["100.01", "超过 21", "20"].map((search) => queryLines(store, { ...query, search }).rows.length), [1, 3, 1]);
  assert.equal(ask("上个月花了多少", store, "2026-12-05").status, "answer");
});

test("a currency with no rates stays by itself, beside the rest", async () => {
  const { store, account, line } = await book();
  account(ODD, "THB");
  line(CARD, "2026-11-03", -5000, "SHOP");
  line(WALLET, "2026-11-03", -10000, "面馆");
  line(ODD, "2026-11-03", -30000, "INVENTED MARKET");
  goBy(RATES());
  assert.deepEqual(homeOf(store, TODAY, 6).months.map((m) => [m.currency, m.months.at(-1)!.spending]).sort(), [["CAD", 7000], ["THB", 30000]]);
});

test("what you have: each account in its own currency, the whole in one, a month's end at that day's rate", async () => {
  const { store, account } = await book();
  account(YEN, "USD", { balance: { amount: 100000, on: TODAY } });
  account(ODD, "CAD", { balance: { amount: 50000, on: TODAY } });
  assert.ok(store.change(CARD, { closed: true }).ok);
  assert.ok(store.change(WALLET, { closed: true }).ok);
  assert.deepEqual(netWorth(store, TODAY).totals.map((n) => [n.currency, n.today]), [["CAD", 50000], ["USD", 100000]]);
  goBy(RATES());
  const { holdings, totals } = netWorth(store, TODAY);
  assert.deepEqual(totals.map((n) => [n.currency, n.today]), [["CAD", 50000 + 160000]]);
  assert.deepEqual(holdings.map((h) => [h.account.currency, h.today!.amount, h.counted, h.worth]).sort(), [["CAD", 50000, "CAD", 50000], ["USD", 100000, "CAD", 160000]]);
  assert.deepEqual([...balancesOn(store, TODAY).values()].map((b) => [b!.amount, b!.worth]).sort(), [[100000, 160000], [50000, 50000]]);
});

test("a budget is in the currency of the sums; one set in another counts, told, until there is one in this", async () => {
  const { store, line } = await book();
  line(WALLET, "2026-11-12", -10000, "面馆", { category: "dining" });
  assert.ok(setBudget(store, { category: "dining", currency: "CNY", amount: 100000 }).ok);
  goBy(RATES());
  const told = inOne(store);
  assert.deepEqual(budgetsOf(told).map((b) => [b.currency, b.amount]), [["CAD", 22000]]);
  assert.deepEqual(homeOf(store, TODAY, 6).budgets.map((b) => [b.currency, b.spent, b.amount]), [["CAD", 2200, 22000]]);
  assert.ok(setBudget(store, { category: "dining", currency: "CAD", amount: 30000 }).ok);
  assert.deepEqual(budgetsOf(inOne(store)).map((b) => [b.currency, b.amount]), [["CAD", 30000]]);
  // (taken away, it does not come back as the other)
  assert.ok(removeBudget(store, "dining", "CAD").ok);
  assert.deepEqual(budgetsOf(inOne(store)), []);
  assert.equal(store.list("budget").length, 0);
});

test("told in another main currency; new rates are gone by at once", async () => {
  const { store, line } = await book();
  line(CARD, "2026-11-12", -1600, "SHOP", { category: "shopping" });
  goBy(RATES());
  assert.ok(setMoney(store, { main: "USD", apart: false }).ok);
  assert.deepEqual(homeOf(store, TODAY, 6).months.map((m) => [m.currency, m.months.at(-1)!.spending]), [["USD", 1000]]);
  assert.equal(rateOf("CNY", "USD", "2026-11-12"), 0.22 / 1.6);
  goBy(new RateTable([{ year: 2026, days: ["11-02"], rates: { USD: [2] , CNY: [0.2] } }]));
  assert.deepEqual(homeOf(store, TODAY, 6).months.map((m) => m.months.at(-1)!.spending), [800]);
  assert.equal(tellerOf(store)(txns(store)[0]!, accounts(store).find((a) => a.id === CARD)!)!.amount, -800);
});
