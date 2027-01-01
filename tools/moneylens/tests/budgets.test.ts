// Budgets (card C24). Invented records only (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { usualOf } from "../src/app/average";
import { budgetsOf, progressOf, type Budget } from "../src/app/budgets";
import { firstBudgets, removeBudget, setBudget } from "../src/app/budgetset";
import { settingsJson } from "../src/app/export";
import { BOOK, groupOf } from "../src/app/ledger";
import { billsOf } from "../src/app/left";
import { overviewData, paceOf } from "../src/app/overview";
import { summarize } from "../src/core/analytics";
import { addDays, addMonths, monthOf, type Day } from "../src/core/dates";
import type { Txn } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

// (i18n marks the document's language as it is loaded)
Object.defineProperty(globalThis, "document", { configurable: true, value: { documentElement: {} } });
const { budgetSpent } = await import("../web/app/ui/rings");
const { setLang } = await import("../web/app/i18n");

/** The other side of a move, in an account not kept here: since C45 a pair counts only when both lines name each other. */
const OTHER = idOf(4242);
const otherSide = (store: Store, of: Txn, id: string): Txn => {
  assert.ok(store.add("txn", groupOf(OTHER), { id, account: OTHER, posted: of.posted, amount: -of.amount, description: "INVENTED OTHER SIDE", pair: of.id } as unknown as Value).ok);
  return of;
};


const A = idOf(1), U = idOf(2), E = idOf(3), TODAY = "2026-11-15", MADE = "2026-11-01T00:00:00.000Z";

async function fixture() {
  const store = await Store.open(await testVault(), new MemoryCache());
  let serial = 100;
  const account = (id: string, currency: string, closed = false) => assert.ok(store.add("account", BOOK, { id, currency, closed, kind: "chequing", name: "Invented account" }).ok);
  const line = (posted: string, amount: number, fields: Partial<Txn> = {}): Txn => {
    const txn: Txn = { id: idOf(++serial), account: A, posted, amount, description: `Invented shop ${serial}`, ...fields };
    assert.ok(store.add("txn", groupOf(txn.account), txn as unknown as Value).ok);
    return txn;
  };
  /** A budget record as another device (or another version of the app) might have written it. */
  const record = (fields: Record<string, unknown>, id = idOf(++serial)): string => {
    assert.ok(store.add("budget", BOOK, { id, category: "dining", currency: "CAD", amount: 40000, made: MADE, ...fields } as Value).ok);
    return id;
  };
  account(A, "CAD");
  return { store, line, record, account };
}
/** The dashboard's totals for this month: summarize from the 1st to today, as Dashboard.tsx makes them. */
function totalsOf(store: Store, today: Day) {
  const first = `${monthOf(today)}-01`;
  const data = overviewData(store, { from: addMonths(first, -14), to: today, asOf: today });
  return summarize(data.entries, data.kindOf, { from: first, to: today });
}
const budget = (category: string, amount: number, currency = "CAD"): Budget => ({ id: idOf(900), category, currency, amount, made: MADE });

test("a budget counts only with an expense category, the currency of an open account, a whole amount above 0 and a time", async () => {
  const { store, record, account } = await fixture();
  account(U, "USD"); account(E, "EUR", true);
  const pets = idOf(70);
  assert.ok(store.add("category", BOOK, { id: pets, kind: "expense", zh: "宠物", en: "Pets" }).ok);
  const good = [record({ category: "dining" }), record({ category: pets }), record({ category: "groceries", currency: "USD" }), record({ category: "housing", made: "2026-11-01T08:30:00Z" })];
  for (const fields of [
    { category: "unknown" }, { category: "pay" }, { category: "investing" }, { category: 7 }, { category: "transport", currency: "GBP" },
    { category: "transport", currency: "EUR" }, { category: "transport", currency: 1 }, { category: "transport", amount: 0 }, { category: "transport", amount: -500 },
    { category: "transport", amount: 12.5 }, { category: "transport", amount: 1e14 }, { category: "transport", amount: "400" }, { category: "transport", made: "yesterday" },
    { category: "transport", made: "2026-11-01" }, { category: "transport", made: 5 }, { category: "transport", made: "+275760-09-13T00:00:00.000Z" },
  ]) record(fields);
  assert.ok(store.add("budget", BOOK, { id: idOf(800), category: "transport", currency: "CAD", amount: 100 } as Value).ok); // no time
  assert.deepEqual(budgetsOf(store).map((b) => b.id).sort(), good.sort());
  assert.equal(store.list("budget").length, good.length + 17, "the ones that do not count stay in the store");
});

test("of two for the same category and currency, the newest counts; at the same time, the smaller id", async () => {
  const { store, record } = await fixture();
  const older = record({ made: "2026-11-01T00:00:00.000Z" });
  const newer = record({ made: "2026-11-02T00:00:00.000Z", amount: 50000 });
  assert.deepEqual(budgetsOf(store).map((b) => [b.id, b.amount]), [[newer, 50000]]);
  assert.notEqual(older, newer);
  const [x, y] = [idOf(700), idOf(701)].sort();
  record({ category: "groceries", made: MADE, amount: 1 }, y!);
  record({ category: "groceries", made: MADE, amount: 2 }, x!);
  assert.equal(budgetsOf(store).find((b) => b.category === "groceries")!.id, x);
});

test("setBudget adds one, then changes the one that counts; another for the pair is left, and does not count", async () => {
  const { store, record } = await fixture();
  assert.deepEqual(setBudget(store, { category: "dining", currency: "CAD", amount: 40000 }), { ok: true });
  const [first] = budgetsOf(store);
  assert.equal(first!.amount, 40000); assert.equal(store.list("budget").length, 1);
  assert.deepEqual(setBudget(store, { category: "dining", currency: "CAD", amount: 45050 }), { ok: true });
  assert.deepEqual(budgetsOf(store).map((b) => [b.id, b.amount]), [[first!.id, 45050]]);
  assert.equal(store.list("budget").length, 1);
  // another device's, newer, and one whose time is not a time (it must not stop the newest time being found)
  const newer = record({ made: "2030-01-01T00:00:00.000Z", amount: 100 }); record({ made: "yesterday" });
  record({ category: "groceries" });
  assert.deepEqual(setBudget(store, { category: "dining", currency: "CAD", amount: 30000 }), { ok: true });
  assert.deepEqual(budgetsOf(store).filter((b) => b.category === "dining").map((b) => [b.id, b.amount]), [[newer, 30000]]);
  assert.equal(store.list("budget").filter((v) => v.category === "dining").length, 3, "the others stay, and do not count");
  assert.equal(budgetsOf(store).length, 2, "another category's budget stays");
});

test("a budget set after a newer one from a device whose clock is ahead comes just after it, and counts", async () => {
  const { store, record } = await fixture();
  record({ made: "2030-01-01T00:00:00.000Z", amount: 100 });
  assert.ok(setBudget(store, { category: "dining", currency: "CAD", amount: 200 }).ok);
  assert.deepEqual(budgetsOf(store).map((b) => [b.amount, b.made]), [[200, "2030-01-01T00:00:00.001Z"]]);
  const at = Date.parse(budgetsOf(store)[0]!.made);
  assert.ok(setBudget(store, { category: "dining", currency: "CAD", amount: 300 }).ok);
  assert.ok(Date.parse(budgetsOf(store)[0]!.made) > at);
  // (and one after the last time this form can say is given that time: the newest still, and the only one left)
  record({ category: "housing", made: "9999-12-31T23:59:59.999Z", amount: 100 });
  assert.ok(setBudget(store, { category: "housing", currency: "CAD", amount: 200 }).ok);
  assert.deepEqual(budgetsOf(store).filter((b) => b.category === "housing").map((b) => [b.amount, b.made]), [[200, "9999-12-31T23:59:59.999Z"]]);
  assert.equal(store.list("budget").filter((v) => v.category === "housing").length, 1);
  const now = Date.now();
  assert.ok(setBudget(store, { category: "groceries", currency: "CAD", amount: 300 }).ok);
  assert.ok(Math.abs(Date.parse(budgetsOf(store).find((b) => b.category === "groceries")!.made) - now) < 60_000, "otherwise it is now");
});

test("setBudget with wrong input writes nothing", async () => {
  const { store, account } = await fixture();
  account(E, "EUR", true);
  const before = store.status().records;
  for (const b of [
    { category: "pay", currency: "CAD", amount: 100 }, { category: "investing", currency: "CAD", amount: 100 }, { category: "nope", currency: "CAD", amount: 100 },
    { category: "dining", currency: "USD", amount: 100 }, { category: "dining", currency: "EUR", amount: 100 }, { category: "dining", currency: "CAD", amount: 0 },
    { category: "dining", currency: "CAD", amount: -1 }, { category: "dining", currency: "CAD", amount: 0.5 }, { category: "dining", currency: "CAD", amount: 1e14 },
    { category: "dining", currency: "CAD", amount: Number.NaN }, null as unknown as { category: string; currency: string; amount: number },
  ]) assert.deepEqual(setBudget(store, b), { ok: false, why: "invalid" }, JSON.stringify(b));
  assert.equal(store.status().records, before);
});

test("removeBudget removes every record for the pair, and only those", async () => {
  const { store, record } = await fixture();
  record({}); record({ made: "2026-11-03T00:00:00.000Z" }); record({ amount: -1 }); const other = record({ category: "groceries" });
  assert.deepEqual(removeBudget(store, "dining", "CAD"), { ok: true });
  assert.deepEqual(store.list("budget").map((v) => v.id), [other]);
  assert.deepEqual(removeBudget(store, "dining", "CAD"), { ok: false, why: "unknown" });
  assert.deepEqual(removeBudget(store, "pay", "CAD"), { ok: false, why: "invalid" });
  assert.deepEqual(removeBudget(store, "groceries", "USD"), { ok: false, why: "invalid" });
  assert.equal(store.list("budget").length, 1);
});

test("spent is what the ring shows for the category: a split part, a refund and a move as summarize counts them", async () => {
  const { store, line } = await fixture();
  line("2026-11-02", -10000, { category: "dining" });
  line("2026-11-03", -6000, { category: "groceries", splits: [{ category: "dining", amount: -2500 }, { category: "groceries", amount: -3500 }] });
  line("2026-11-04", 1500, { category: "dining" }); // a refund
  const moved = line("2026-11-05", -50000, { category: "dining" });
  line("2026-11-05", 50000, { account: A, category: "dining", pair: moved.id });
  assert.ok(store.change(moved.id, { pair: idOf(999) }).ok); // the move's other side
  line("2026-11-16", -9900, { category: "dining" }); // after today
  line("2026-10-31", -9900, { category: "dining" }); // last month
  const totals = totalsOf(store, TODAY);
  const [p] = progressOf([budget("dining", 40000)], totals, TODAY);
  assert.equal(p!.spent, totals.CAD!.byCategory.dining);
  assert.equal(p!.spent, 10000 + 2500 - 1500);
  assert.equal(p!.left, 40000 - 11000);
});

test("spent is never below 0: a month whose refunds are larger used none of the budget", async () => {
  const { store, line } = await fixture();
  line("2026-11-02", -1000, { category: "dining" }); line("2026-11-03", 3000, { category: "dining" });
  const [p] = progressOf([budget("dining", 40000)], totalsOf(store, TODAY), TODAY);
  assert.deepEqual([p!.spent, p!.left, p!.state], [0, 40000, "within"]);
});

test("expected is the amount's part for the days gone, today included, rounded down; February too", () => {
  const at = (today: Day, amount = 31000) => progressOf([budget("dining", amount)], {}, today)[0]!.expected;
  assert.equal(at("2026-12-01"), 1000); assert.equal(at("2026-12-15"), 15000); assert.equal(at("2026-12-31"), 31000);
  assert.equal(at("2026-11-01", 40000), 1333); assert.equal(at("2026-11-30", 40000), 40000);
  assert.equal(at("2026-02-14", 28000), 14000); assert.equal(at("2026-02-28", 28000), 28000); assert.equal(at("2028-02-29", 29000), 29000);
  assert.equal(at("2026-02-01", 100), 3);
});

test("the states and their edges: over above the amount; ahead from a tenth of it past expected", () => {
  const today = "2026-11-15"; // expected for 30000: 15000
  const state = (spent: number, amount = 30000) => progressOf([budget("dining", amount)], { CAD: { byCategory: { dining: spent } } } as never, today)[0]!;
  assert.equal(state(18000).state, "ahead"); // exactly a tenth past
  assert.equal(state(17999).state, "within");
  assert.equal(state(30000).state, "ahead"); // exactly the amount is not over
  assert.deepEqual([state(30001).state, state(30001).left], ["over", -1]);
  assert.equal(state(0).state, "within");
  assert.equal(state(1, 1).state, "ahead");
});

test("progress is in order: over, ahead, within; the largest share used first; then by category and currency", () => {
  const totals = { CAD: { byCategory: { dining: 50000, groceries: 39000, housing: 20000, utilities: 10000, travel: 0 } }, USD: { byCategory: { dining: 50000 } } } as never;
  const shown = progressOf([budget("travel", 100), budget("utilities", 100000), budget("housing", 30000), budget("dining", 40000), budget("groceries", 40000), budget("dining", 40000, "USD")], totals, "2026-11-15");
  assert.deepEqual(shown.map((p) => `${p.state} ${p.category} ${p.currency}`), [
    "over dining CAD", "over dining USD", "ahead groceries CAD", "ahead housing CAD", "within utilities CAD", "within travel CAD",
  ]);
});

test("currencies are kept apart, and a closed account's lines are left out", async () => {
  const { store, line, account } = await fixture();
  account(U, "USD"); account(E, "CAD", true);
  line("2026-11-02", -10000, { category: "dining" });
  line("2026-11-02", -7000, { account: U, category: "dining" });
  line("2026-11-02", -99000, { account: E, category: "dining" });
  const shown = progressOf([budget("dining", 20000), budget("dining", 20000, "USD")], totalsOf(store, TODAY), TODAY);
  assert.deepEqual(shown.map((p) => [p.currency, p.spent]), [["CAD", 10000], ["USD", 7000]]);
});

test("usual is a month's average of the three whole months before this one, months with no lines included", async () => {
  const { store, line } = await fixture();
  line("2026-08-05", -30000, { category: "dining" }); line("2026-10-05", -60000, { category: "dining" }); // September: none
  line("2026-10-06", -1000, { category: "groceries" }); line("2026-10-07", 1000, { category: "groceries" }); // net nothing
  line("2026-07-31", -90000, { category: "travel" }); // before the three months
  line("2026-11-02", -5000, { category: "health" }); // this month only
  line("2026-10-08", 400000, { category: "pay" }); // income
  assert.deepEqual(usualOf(store, TODAY), [{ category: "dining", currency: "CAD", amount: 30000 }]);
  line("2026-09-30", -1, { category: "dining" });
  assert.equal(usualOf(store, TODAY)[0]!.amount, 30000, "rounded to the nearest unit (down)");
  line("2026-09-29", -1, { category: "dining" });
  assert.equal(usualOf(store, TODAY)[0]!.amount, 30001, "rounded to the nearest unit (up)");
  line("2026-09-28", -1, { category: "shopping" }); // a unit in three months rounds to nothing: no usual
  assert.deepEqual(usualOf(store, TODAY).map((u) => u.category), ["dining"]);
});

test("the settings file holds the budgets that count, sorted, their amounts as decimals", async () => {
  const { store, record, account } = await fixture();
  account(U, "USD");
  record({ category: "groceries", amount: 45050 }); record({ category: "dining", amount: 40000, currency: "USD" }); record({ category: "dining", amount: 100 });
  record({ category: "pay", amount: 100 });
  const { budgets } = JSON.parse(settingsJson(store, "2026-11-15"));
  assert.deepEqual(budgets, [
    { category: "dining", currency: "CAD", amount: "1.00" }, { category: "dining", currency: "USD", amount: "400.00" }, { category: "groceries", currency: "CAD", amount: "450.50" },
  ]);
});

test("the pace line, day by day, is the same as summarizing from the start to each day (a split, a refund, a move)", async () => {
  const { store, line, account } = await fixture();
  account(U, "USD");
  line("2026-10-31", -800, { category: "dining" });
  line("2026-11-01", -10000, { category: "dining" });
  line("2026-11-03", -6000, { category: "groceries", splits: [{ category: "dining", amount: -2500 }, { category: "pay", amount: -3500 }] });
  line("2026-11-03", 1500, { category: "dining" });
  otherSide(store, line("2026-11-04", -50000, { category: "dining", pair: idOf(998) }), idOf(998));
  line("2026-11-04", -700);
  line("2026-11-06", -4200, { account: U, category: "dining" });
  line("2026-11-09", 300);
  const first = "2026-11-01", today = "2026-11-10";
  const data = overviewData(store, { from: addMonths(first, -14), to: today, asOf: today });
  for (const currency of ["CAD", "USD", "EUR"]) {
    const old: number[] = [];
    for (let day = first; day <= today; day = addDays(day, 1)) old.push(summarize(data.entries, data.kindOf, { from: first, to: day })[currency]?.spending ?? 0);
    assert.deepEqual(paceOf(data.entries, data.kindOf, currency, first, today), old, currency);
  }
  assert.deepEqual(paceOf(data.entries, data.kindOf, "CAD", first, today).slice(0, 4), [10000, 10000, 11000, 11700]);
});

test("a first set of budgets: the averages rounded up, largest first, without the small change or what is set already", async () => {
  const { store, line } = await fixture();
  const usual = [
    { category: "groceries", currency: "CAD", amount: 41237 }, { category: "housing", currency: "CAD", amount: 175000 },
    { category: "dining", currency: "CAD", amount: 9601 }, { category: "transport", currency: "CAD", amount: 12000 },
    { category: "fees", currency: "CAD", amount: 400 }, { category: "groceries", currency: "USD", amount: 5000 },
  ];
  line("2026-08-05", -1000); line("2026-10-05", -1000);
  assert.deepEqual(firstBudgets(store, usual, "CAD", TODAY), [], "September has no lines yet: its average would be too low");
  line("2026-09-05", -1000);
  assert.deepEqual(firstBudgets(store, usual, "CAD", TODAY).map((u) => [u.category, u.amount]), [["housing", 175000], ["groceries", 42000], ["transport", 12000], ["dining", 10000]]);
  assert.ok(setBudget(store, { category: "housing", currency: "CAD", amount: 200000 }).ok);
  assert.deepEqual(firstBudgets(store, usual, "CAD", TODAY).map((u) => u.category), ["groceries", "transport", "dining"]);
  assert.deepEqual(firstBudgets(store, usual, "USD", TODAY), [], "no lines in that currency");
  assert.deepEqual(firstBudgets(store, [], "CAD", TODAY), []);
});

// ---- the month's bills (left.ts, billsOf): they come on their day, whatever the days gone say
/** Rent on the 1st, a gym on the 5th and a phone bill on the 20th, for four months; and a shop now and then. */
async function withBills() {
  const made = await fixture(), { store, line } = made;
  for (const month of ["2026-08", "2026-09", "2026-10", "2026-11"]) {
    line(`${month}-01`, -180000, { description: "INVENTED RENT", category: "housing" });
    line(`${month}-05`, -4000, { description: "INVENTED GYM", category: "health" });
    if (month !== "2026-11") line(`${month}-20`, -6500, { description: "INVENTED PHONE", category: "utilities" });
  }
  for (const [day, amount] of [["2026-08-03", -2500], ["2026-09-17", -7010], ["2026-10-09", -3340], ["2026-11-02", -5120]] as const) line(day, amount, { category: "groceries", description: "INVENTED GREENGROCER" });
  // (so that the account is known to the 10th)
  line("2026-11-10", -900, { category: "dining" });
  return { ...made, store };
}

test("what a month has of bills that keep coming: those that came and those still to come, by what they are filed under", async () => {
  const { store } = await withBills();
  assert.deepEqual([...billsOf(store, "2026-11-10")].sort(), [["health|CAD", { came: 4000, coming: 0 }], ["housing|CAD", { came: 180000, coming: 0 }], ["utilities|CAD", { came: 0, coming: 6500 }]]);
  // before any of them: all of it is to come
  assert.deepEqual(billsOf(store, "2026-10-31").get("housing|CAD"), { came: 180000, coming: 0 });
  assert.deepEqual([...billsOf(store, "2026-12-01").keys()].sort(), ["health|CAD", "housing|CAD", "utilities|CAD"]);
});

test("rent paid on the 1st is where it should be by then, and what a budget has beside its bills goes by the days", async () => {
  const { store } = await withBills(), today = "2026-11-10", totals = totalsOf(store, today), bills = billsOf(store, today);
  const at = (category: string, amount: number) => progressOf([budget(category, amount)], totals, today, bills)[0]!;
  // without the bills, rent was far ahead of a third of the month
  assert.equal(progressOf([budget("housing", 190000)], totals, today)[0]!.state, "ahead");
  assert.deepEqual([at("housing", 190000).state, at("housing", 190000).expected], ["within", 180000 + Math.floor((10000 * 10) / 30)]);
  // a bill still to come is no part of what goes by the days, and is told
  assert.deepEqual([at("utilities", 9500).coming, at("utilities", 9500).expected, at("utilities", 9500).state], [6500, 1000, "within"]);
  // one that goes past what is left is said before it comes
  assert.deepEqual([at("utilities", 6000).state, at("utilities", 6000).left], ["ahead", 6000]);
  // and one over already stays so
  assert.equal(at("housing", 170000).state, "over");
});

test("in a month's first week one large shop is no sign of anything; half of the month's money is", () => {
  const state = (spent: number, today: Day) => progressOf([budget("groceries", 30000)], { CAD: { byCategory: { groceries: spent } } } as never, today)[0]!.state;
  assert.deepEqual([state(9000, "2026-11-02"), state(14900, "2026-11-06"), state(15000, "2026-11-02"), state(31000, "2026-11-02")], ["within", "within", "ahead", "over"]);
  assert.deepEqual([state(9900, "2026-11-06"), state(10000, "2026-11-07")], ["within", "ahead"]);
});

test("a budget's row says one thing more: the bills that go past it, how far it is ahead, or what is still to come", () => {
  const p = (spent: number, coming: number, state: "within" | "ahead" | "over", expected = 0) => budgetSpent({ category: "utilities", currency: "CAD", amount: 10000, spent, left: 10000 - spent, coming, expected, state });
  setLang("en");
  assert.deepEqual([p(2000, 0, "within"), p(2000, 6500, "within"), p(5000, 6500, "ahead"), p(6000, 1000, "ahead", 3000), p(12000, 1000, "over")],
    ["$20.00 of $100.00", "$20.00 of $100.00 · $65.00 in bills to come", "$50.00 of $100.00 · $65.00 in bills to come, $15.00 over by then", "$60.00 of $100.00 · $30.00 ahead of the days so far", "$120.00 of $100.00 · $10.00 in bills to come"]);
  setLang("zh");
  assert.deepEqual([p(5000, 6500, "ahead"), p(2000, 6500, "within")], ["花了 $50.00，预算 $100.00 · 还有 $65.00 的账单要来，会超 $15.00", "花了 $20.00，预算 $100.00 · 还有 $65.00 的账单要来"]);
});
