// Invented records only (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { usualOf } from "../src/app/average";
import { budgetsOf, progressOf } from "../src/app/budgets";
import { setBudget } from "../src/app/budgetset";
import { hasActivity } from "../src/app/insightBasics";
import { dismissInsight, insightsOf, restoreKind, visibleInsights, type Insight } from "../src/app/insights";
import { BOOK, groupOf, setBalance, setExcluded } from "../src/app/ledger";
import { overviewData } from "../src/app/overview";
import { listed } from "../src/app/transactions";
import { summarize } from "../src/core/analytics";
import { addDays } from "../src/core/dates";
import type { Txn } from "../src/core/model";
import { MemoryCache, MemoryRemote } from "../src/vault/memory";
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
async function fixture(month: string | null = "2026-11") {
  const vault = await testVault();
  const store = await Store.open(vault, new MemoryCache());
  let serial = 100;
  const line = (posted: string, amount: number, fields: Partial<Txn> = {}) => {
    const txn: Txn = { id: idOf(++serial), account: A, posted, amount, description: `Invented shop ${serial}`, ...fields };
    assert.ok(store.add("txn", groupOf(txn.account), txn as unknown as Value).ok);
    return txn;
  };
  // Meet the activity floor without changing spending or net income: credits and reversals.
  const activity = (account: string, inMonth: string) => {
    for (let i = 0; i < 10; i++) for (const amount of [100, -100])
      line(inMonth + "-01", amount, { account, category: "pay", description: "Invented adjustment" });
  };
  const account = (id = A, currency = "CAD", closed = false) => {
    assert.ok(store.add("account", BOOK, { id, currency, closed, kind: "chequing", name: "Invented account" }).ok);
    if (month) activity(id, month);
  };
  const usual = (category: string, amount: number, fields: Partial<Txn> = {}) => {
    for (const month of ["08", "09", "10"]) line(`2026-${month}-05`, -amount, { category, ...fields });
  };
  account();
  return { store, vault, line, account, usual, activity };
}
const ofKind = <K extends Insight["kind"]>(store: Store, kind: K, today = TODAY) => insightsOf(store, today).filter((i): i is Extract<Insight, { kind: K }> => i.kind === kind);

test("no lines has no insights, including a kept account with no lines", async () => {
  assert.deepEqual(insightsOf((await fixture(null)).store, TODAY), []);
});

test("20 current lines per currency, excluding moves, future lines and excluded accounts", async () => {
  const { store, account, line } = await fixture(null);
  account(B, "USD"); account(idOf(3));
  assert.ok(setExcluded(store, idOf(3), true).ok);
  for (let n = 0; n < 19; n++) line(TODAY, -100, { category: "shopping" });
  line(TODAY, -10000, { account: B });
  line(TODAY, -10000, { account: idOf(3) });
  line(TODAY, -10000, { category: "transfer" });
  line("2026-11-11", -10000);
  line("2026-10-31", -10000);
  otherSide(store, line(TODAY, -10000, { pair: idOf(4243) }), idOf(4243));
  const eligible = () => hasActivity(overviewData(store, {
    from: "2026-11-01", to: "2026-11-30", asOf: TODAY,
  }), TODAY, new Set([idOf(3)]));
  assert.equal(eligible(), false);
  assert.deepEqual(insightsOf(store, TODAY), []);
  line(TODAY, -100);
  assert.equal(eligible(), true);
  assert.equal(ofKind(store, "over")[0]?.by, 2000);
  assert.ok(insightsOf(store, TODAY).every((i) => i.currency === "CAD"));
});

test("over and under describe this month only, through today; equal income and spending says neither", async () => {
  const { store, account, line } = await fixture(); account(B, "USD"); account(idOf(3), "EUR");
  line("2026-11-01", 10000, { category: "pay" }); line("2026-11-10", -15000, { category: "dining" });
  line("2026-11-11", 900000, { category: "pay" }); line("2026-10-10", -90000);
  line("2026-11-01", 20000, { account: B, category: "pay" }); line("2026-11-05", -10000, { account: B });
  line("2026-11-01", 100, { account: idOf(3) }); line("2026-11-05", -100, { account: idOf(3) });
  assert.deepEqual(ofKind(store, "over").map((i) => [i.currency, i.month, i.by]), [["CAD", "2026-11", 5000]]);
  assert.deepEqual(ofKind(store, "under").map((i) => [i.currency, i.month, i.by]), [["USD", "2026-11", 10000]]);
});

test("rise and fall include exactly 30% and exactly 50 dollars, excluding either smaller threshold", async () => {
  const { store, line, usual } = await fixture();
  usual("dining", 20000); line("2026-11-05", -26000, { category: "dining" });
  usual("shopping", 10000); line("2026-11-05", -5000, { category: "shopping" });
  assert.deepEqual(ofKind(store, "rise").map((i) => [i.category, i.now, i.usual]), [["dining", 26000, 20000]]);
  assert.deepEqual(ofKind(store, "fall").map((i) => [i.category, i.now, i.usual]), [["shopping", 5000, 10000]]);
  const small = await fixture(); small.usual("dining", 10000); small.line("2026-11-05", -14999, { category: "dining" });
  small.usual("shopping", 30000); small.line("2026-11-05", -38999, { category: "shopping" });
  small.usual("groceries", 20000); small.line("2026-11-05", -14001, { category: "groceries" });
  small.usual("health", 10000); small.line("2026-11-05", -5001, { category: "health" });
  assert.deepEqual(ofKind(small.store, "rise"), []); assert.deepEqual(ofKind(small.store, "fall"), []);
});

test("currency decimals scale the 50 threshold, including zero and three decimal currencies", async () => {
  const { store, line, usual, account } = await fixture(); account(B, "JPY"); account(idOf(3), "KWD");
  usual("dining", 100, { account: B }); line("2026-11-05", -150, { category: "dining", account: B });
  usual("health", 100, { account: B }); line("2026-11-05", -149, { category: "health", account: B });
  usual("dining", 200000, { account: idOf(3) }); line("2026-11-05", -260000, { category: "dining", account: idOf(3) });
  usual("health", 100000, { account: idOf(3) }); line("2026-11-05", -149999, { category: "health", account: idOf(3) });
  assert.deepEqual(ofKind(store, "rise").map((r) => [r.currency, r.now, r.usual]), [["KWD", 260000, 200000], ["JPY", 150, 100]]);
});

test("early-month usual averages the same days of precisely the three preceding whole months", async () => {
  const { store, line } = await fixture();
  for (const [month, amount] of [["08", 10000], ["09", 20000], ["10", 30000]] as const) {
    line(`2026-${month}-05`, -amount, { category: "dining" });
    line(`2026-${month}-11`, -90000, { category: "dining" });
  }
  line("2026-07-05", -900000, { category: "dining" });
  line("2026-11-10", -26000, { category: "dining" }); line("2026-11-11", -90000, { category: "dining" });
  assert.deepEqual(ofKind(store, "rise").map((i) => [i.category, i.now, i.usual]), [["dining", 26000, 20000]]);
});

test("the delayed home compares the same cents as the budget, including a refund and a rounded average", async (t) => {
  const { store, line, usual } = await fixture();
  usual("dining", 20000);
  line("2026-10-07", -2, { category: "dining" });
  line("2026-11-02", -30100, { category: "dining" });
  line("2026-11-03", 100, { category: "dining" });
  const [suggestion] = usualOf(store, TODAY);
  assert.equal(suggestion?.amount, 20001);
  assert.ok(setBudget(store, suggestion!).ok);
  const { entries, kindOf } = overviewData(store, { from: "2026-11-01", to: TODAY, asOf: TODAY });
  const [row] = progressOf(budgetsOf(store), summarize(entries, kindOf), TODAY);
  assert.deepEqual([row?.spent, row?.amount], [30000, 20001]);

  // The language table marks the document when first imported.
  const before = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: { documentElement: {} } });
  t.after(() => {
    if (before) Object.defineProperty(globalThis, "document", before);
    else Reflect.deleteProperty(globalThis, "document");
  });
  const { InsightSkeleton } = await import("../web/app/ui/Dashboard");
  const placeholder = InsightSkeleton();
  assert.equal(placeholder.props["aria-busy"], "true");
  assert.equal(placeholder.props["aria-hidden"], "true");
  const { insightText } = await import("../web/app/ui/Insights");
  const { setLang } = await import("../web/app/i18n");
  const [rise] = ofKind(store, "rise");
  assert.deepEqual([rise?.now, rise?.usual], [row?.spent, row?.amount]);
  setLang("en");
  assert.equal(insightText(rise!, () => "Dining", TODAY, new Set()),
    "Dining: $300.00 so far, $99.99 more than usual by now.");
  setLang("zh");
  assert.equal(insightText(rise!, () => "外食", TODAY, new Set()), "外食花了 $300.00，比平时这时多\u00a0$99.99。");
});

test("missing months do not turn an ordinary purchase into a rise", async () => {
  const { store, line } = await fixture();
  for (const month of ["10", "11"]) line(`2026-${month}-02`, -12000, { category: "groceries" });
  assert.deepEqual(ofKind(store, "rise"), []);
});

test("day three: a normal early shop stays quiet despite much larger end-of-month totals", async () => {
  const { store, line } = await fixture();
  for (const month of ["08", "09", "10", "11"]) {
    line(`2026-${month}-03`, -30000, { category: "groceries" });
    line(`2026-${month}-28`, -60000, { category: "groceries" });
  }
  assert.deepEqual(ofKind(store, "rise", "2026-11-03"), []);
  assert.deepEqual(ofKind(store, "fall", "2026-11-03"), []);
});

test("day comparison caps at shorter months' last day and supports a year boundary", async () => {
  const { store, line } = await fixture("2026-02");
  for (const day of ["2025-11-30", "2025-12-31", "2026-01-31"]) line(day, -20000, { category: "dining" });
  line("2026-02-28", -26000, { category: "dining" });
  // On February 28, the prior months' days 30/31 are outside the like-for-like window.
  assert.deepEqual(ofKind(store, "rise", "2026-02-28"), []);
  const end = await fixture("2026-03");
  for (const day of ["2025-12-31", "2026-01-31", "2026-02-28"]) end.line(day, -20000, { category: "dining" });
  end.line("2026-03-31", -26000, { category: "dining" });
  assert.equal(ofKind(end.store, "rise", "2026-03-31")[0]?.usual, 20000);
});

test("the full list keeps every change, largest absolute amount first with deterministic ties", async () => {
  const { store, line, usual, account } = await fixture(); account(B, "USD");
  usual("dining", 20000); line("2026-11-05", -26000, { category: "dining" });
  usual("shopping", 40000); line("2026-11-05", -20000, { category: "shopping" });
  usual("health", 30000, { account: B }); line("2026-11-05", -60000, { category: "health", account: B });
  const changes = insightsOf(store, TODAY).filter((i) => i.kind === "rise" || i.kind === "fall");
  assert.deepEqual(changes.map((i) => [i.kind, i.category, i.currency]), [["rise", "health", "USD"], ["fall", "shopping", "CAD"], ["rise", "dining", "CAD"]]);
  const tied = await fixture(); tied.usual("shopping", 20000); tied.usual("dining", 20000);
  tied.line("2026-11-05", -26000, { category: "shopping" }); tied.line("2026-11-05", -26000, { category: "dining" });
  assert.deepEqual(ofKind(tied.store, "rise").map((i) => i.category), ["dining", "shopping"]);
});

test("kept uses three full previous months, weighted income rather than monthly percentages, and keeps currencies apart", async () => {
  const { store, line, account } = await fixture(); account(B, "USD");
  for (const month of ["08", "09", "10"]) {
    line(`2026-${month}-01`, 100000, { category: "pay" }); line(`2026-${month}-25`, -82000, { category: "dining" });
    line(`2026-${month}-01`, 20000, { account: B, category: "pay" }); line(`2026-${month}-25`, -10000, { account: B });
  }
  line("2026-07-01", 900000); line("2026-11-01", -900000);
  assert.deepEqual(ofKind(store, "kept").map((i) => [i.currency, i.share, i.months]).sort(), [["CAD", 18, 3], ["USD", 50, 3]]);
  line("2026-10-25", 100000, { category: "pay" });
  assert.equal(ofKind(store, "kept").find((i) => i.currency === "CAD")?.share, 38.5);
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
  assert.deepEqual(ofKind(store, "recurring").map((i) => [i.currency, i.yearly, i.count]), [["CAD", 38400, 2], ["USD", 8400, 1]]);
});

test("excluded, closed or missing accounts and moves contribute no money or recurring insights", async () => {
  const { store, line, account } = await fixture(); account(B, "USD", true);
  account(idOf(3)); assert.ok(setExcluded(store, idOf(3), true).ok);
  line(TODAY, -1234);
  for (const month of ["08", "09", "10", "11"]) {
    line(`2026-${month}-01`, -70000, { account: idOf(3), category: "dining", description: "Invented Hidden Club" });
    line(`2026-${month}-01`, -50000, { account: B, category: "dining", description: "Invented Closed Club" });
    line(`2026-${month}-01`, 900000, { account: idOf(99), category: "pay" });
    otherSide(store, line(`2026-${month}-01`, -20000, { pair: idOf(2000 + Number(month)), category: "dining", description: "Invented Paired Club" }), idOf(2000 + Number(month)));
    otherSide(store, line(`2026-${month}-01`, 30000, { pair: idOf(2100 + Number(month)), category: "pay" }), idOf(2100 + Number(month)));
    line(`2026-${month}-01`, -40000, { category: "investing", description: "Invented Transfer Club" });
    line(`2026-${month}-01`, 20000, { category: "transfer" });
  }
  assert.equal(ofKind(store, "over")[0]?.by, 1234);
  assert.equal(ofKind(store, "forecast")[0]?.amount, 3702);
  assert.deepEqual(ofKind(store, "recurring"), []);
  assert.deepEqual(ofKind(store, "under"), []);
  assert.ok(insightsOf(store, TODAY).every((i) => i.currency === "CAD"));
});

test("splits, refunds, unsorted lines and user classification follow overview semantics, without writing the store", async () => {
  const { store, line } = await fixture();
  for (const month of ["08", "09", "10"]) line(`2026-${month}-05`, -25000, { splits: [{ category: "dining", amount: -20000 }, { category: "shopping", amount: -5000 }] });
  line("2026-11-05", -29000, { category: "dining" }); line("2026-11-05", 3000, { category: "dining" });
  line("2026-11-05", 50000); line("2026-11-05", -5000);
  const before = structuredClone(store.everything()), changes = store.changes;
  assert.deepEqual(ofKind(store, "rise").map((i) => [i.category, i.now, i.usual]), [["dining", 26000, 20000]]);
  assert.equal(ofKind(store, "under")[0]?.by, 19000);
  assert.deepEqual(store.everything(), before); assert.equal(store.changes, changes);
  assert.ok(store.add("rule", BOOK, { id: idOf(90), text: "Invented shop", category: "transfer" }).ok);
  // Manual dining categories still override the rule; unsorted lines now become moves.
  assert.equal(ofKind(store, "over")[0]?.by, 26000);
});

test("zero usual and net refunds do not invent a percentage; average presentation rounding never changes thresholds", async () => {
  const { store, line } = await fixture();
  line("2026-11-05", -20000, { category: "dining" });
  for (const month of ["08", "09", "10"]) line(`2026-${month}-05`, -20000, { category: "shopping" });
  line("2026-11-05", 10000, { category: "shopping" });
  assert.deepEqual(ofKind(store, "rise"), []); assert.deepEqual(ofKind(store, "fall"), []);
  const exact = await fixture();
  exact.line("2026-08-05", -20000, { category: "dining" }); exact.line("2026-09-05", -20000, { category: "dining" }); exact.line("2026-10-05", -20001, { category: "dining" });
  exact.line("2026-11-05", -26000, { category: "dining" });
  assert.deepEqual(ofKind(exact.store, "rise"), []);
});

test("a price change beyond 5% is still found after three charges at the old price", async () => {
  const { store, line, usual } = await fixture();
  for (const [description, amount] of [["Tin Moon", 1050], ["Tin Sun", 950], ["Blue Moon", 1051], ["Blue Sun", 949]] as const) {
    usual("shopping", 1000, { description });
    line("2026-11-05", -amount, { description, category: "shopping" });
  }
  assert.deepEqual(ofKind(store, "price").map((p) => [p.usual, p.amount]).sort(), [[1000, 1051], [1000, 949]]);
  assert.deepEqual(ofKind(store, "new"), []);
  assert.deepEqual(ofKind(store, "stopped", "2026-11-15"), [], "a changed price is still a payment");
});

test("a continuous weekly plan at a new price is neither a cancellation nor a new plan", async () => {
  const { store, line } = await fixture();
  for (let week = 0; week < 6; week++) {
    line(addDays("2026-10-10", 7 * week), week < 3 ? -1000 : -1200, { description: "Invented Weekly Cinema" });
  }
  const day = "2026-11-14";
  assert.deepEqual(ofKind(store, "new", day), []);
  assert.deepEqual(ofKind(store, "stopped", day), []);
  assert.equal(ofKind(store, "recurring", day)[0]?.count, 1);
});

test("a new monthly charge needs a third occurrence, and a missed one needs ten full days", async () => {
  const { store, line, usual } = await fixture();
  const description = "Blue Thistle Club";
  for (const month of ["10", "11"]) line(`2026-${month}-04`, -1300, { description });
  assert.deepEqual(ofKind(store, "new"), []);
  line("2026-09-04", -1300, { description });
  assert.equal(ofKind(store, "new")[0]?.amount, 1300);
  line("2026-08-04", -1300, { description });
  assert.deepEqual(ofKind(store, "new"), []);
  usual("shopping", 2000, { description: "Gold Thistle Club" });
  assert.deepEqual(ofKind(store, "stopped", "2026-11-14"), []);
  assert.deepEqual(ofKind(store, "stopped", "2026-11-15").map((i) => [i.due, i.amount]), [["2026-11-05", 2000]]);
});

test("a bill in seven days sees earlier bills on that account only, against the latest known balance", async () => {
  const { store, line, account } = await fixture(); account(B);
  for (const month of ["08", "09", "10"]) {
    line(`2026-${month}-12`, -3000, { description: "Invented Power" });
    line(`2026-${month}-17`, -4000, { description: "Invented Heat" });
    line(`2026-${month}-11`, -8000, { description: "Invented Water", account: B });
  }
  assert.deepEqual(ofKind(store, "bill"), [], "neither account has a balance");
  const forecast = ofKind(store, "forecast")[0]!;
  assert.ok("merchant" in forecast.pick, "only bills contribute, so open a bill");
  assert.equal(listed(store, { share: forecast.pick }).total, 3);
  const asOf = "2026-11-04";
  assert.ok(setBalance(store, A, 7000, asOf).ok);
  assert.deepEqual(ofKind(store, "bill"), [], "the two bills fit exactly");
  assert.ok(setBalance(store, A, 6999, asOf).ok);
  assert.deepEqual(ofKind(store, "bill", "2026-11-09"), [], "eight days away");
  assert.deepEqual(ofKind(store, "bill").map((b) => [b.account, b.asOf, b.balance, b.available, b.amount, b.due]),
    [["Invented account", asOf, 6999, 3999, 4000, "2026-11-17"]]);
});

test("the day-seven forecast projects ordinary spend and counts paid and upcoming bills once", async () => {
  const { store, line, account, usual } = await fixture(); account(B, "USD");
  usual("shopping", 2000, { description: "Invented Cinema" });
  line("2026-11-05", -2000, { category: "shopping", description: "Invented Cinema" });
  for (const month of ["08", "09", "10"]) line(`2026-${month}-20`, -5000, { description: "Invented Rail" });
  line("2026-11-02", -7000, { category: "groceries" });
  const forecast = (day: string) => ofKind(store, "forecast", day).find((i) => i.currency === "CAD");
  assert.equal(forecast("2026-11-06"), undefined);
  const result = forecast("2026-11-07");
  assert.deepEqual([result?.amount, result?.last, result?.budget], [37000, 7000, null]);
  assert.ok(setBudget(store, { category: "dining", currency: "CAD", amount: 10000 }).ok);
  assert.ok(setBudget(store, { category: "housing", currency: "CAD", amount: 20000 }).ok);
  assert.ok(setBudget(store, { category: "dining", currency: "USD", amount: 15000 }).ok);
  assert.equal(forecast("2026-11-07")?.budget, 30000);
});

test("the forecast counts each weekly bill, including today's until it posts", async () => {
  const { store, line } = await fixture();
  const description = "Invented Weekly Flowers";
  for (const day of ["2026-10-20", "2026-10-27", "2026-11-03"]) line(day, -1000, { description });
  // November 3 is paid, 10 due today, 17 and 24 still to come.
  assert.equal(ofKind(store, "forecast")[0]?.amount, 4000);
  line(TODAY, -1200, { description });
  assert.equal(ofKind(store, "forecast")[0]?.amount, 4600);
  assert.equal(ofKind(store, "recurring", "2026-11-18")[0]?.count, 1, "one day late after a price change");
});

test("where a month is heading is said while more is to come, and not on its last day, when it is what is spent", async () => {
  const { store, line } = await fixture();
  for (const day of ["02", "09", "16", "23", "30"]) line(`2026-11-${day}`, -4000, { category: "groceries", description: "Invented Grocer" });
  const at = (today: string) => [ofKind(store, "forecast", today)[0], visibleInsights(store, insightsOf(store, today)).visible.some((i) => i.kind === "forecast")] as const;
  const [before, told] = at("2026-11-24"), [last, repeated] = at("2026-11-30");
  assert.ok(before && before.amount > before.spent && told, "with six days to go");
  assert.deepEqual([last?.amount, last?.spent, repeated], [20000, 20000, false], "still there for a question, not told beside the same number");
});

test("one charge, one finding: a repriced subscription is not also an unusual charge", async () => {
  const { store, line } = await fixture();
  const description = "Invented Stream";
  for (const month of ["05", "06", "07", "08", "09", "10"]) line(`2026-${month}-03`, -1000, { category: "subscriptions", description });
  line("2026-11-03", -2500, { category: "subscriptions", description });
  assert.deepEqual(ofKind(store, "price").map((i) => [i.usual, i.amount]), [[1000, 2500]]);
  assert.deepEqual(ofKind(store, "recurring").map((i) => i.yearly), [12000], "and once at more than twice the usual, a year of it is still told by the usual");
  assert.deepEqual(ofKind(store, "unusual"), []);
});

test("an unusual charge must both double the usual monthly high and be the largest in six months", async () => {
  const { store, line } = await fixture();
  for (const month of ["05", "06", "07", "08", "09", "10"]) {
    line(`2026-${month}-10`, -10000, { category: "dining" });
    line(`2026-${month}-15`, month === "08" ? -30000 : -10000, { category: "shopping" });
  }
  line("2026-04-15", -40000, { category: "dining" });
  line(TODAY, -19999, { category: "dining" });
  line(TODAY, -20000, { category: "shopping" });
  assert.deepEqual(ofKind(store, "unusual"), []);
  line(TODAY, -20000, { category: "dining" });
  assert.deepEqual(ofKind(store, "unusual").map((i) => [i.category, i.amount, i.usual]), [["dining", 20000, 10000]]);
});

test("possible copies count exact and near matches across imports only", async () => {
  const { store, line } = await fixture();
  const first = idOf(401), second = idOf(402);
  line(TODAY, -1000, { description: "Invented Tram", importId: first });
  line(TODAY, -1000, { description: "Invented Tram", importId: first });
  line(TODAY, -2100, { description: "NORTHWIND", importId: first });
  assert.deepEqual(ofKind(store, "copies"), []);
  line(TODAY, -1000, { description: "Invented Tram", importId: second });
  line(TODAY, -2100, { description: "NORTHWIND VANCOUVER BC", importId: second });
  assert.deepEqual(ofKind(store, "copies").map((i) => [i.twice, i.nearTwice]), [[1, 1]]);
});

test("Monday compares a complete Monday–Sunday with the preceding eight weeks", async () => {
  const { store, line } = await fixture();
  const monday = "2026-11-16";
  line(monday, -80000, { category: "shopping" });
  line("2026-11-15", -3500, { category: "dining" });
  line("2026-11-09", -2500, { category: "health" });
  for (let n = 0; n < 7; n++) line(addDays(monday, -8 - 7 * n), -2000, { category: "health" });
  assert.deepEqual(ofKind(store, "weekly", monday), []);
  line(addDays(monday, -63), -6000, { category: "health" });
  line(addDays(monday, -64), -50000, { category: "shopping" });
  assert.deepEqual(ofKind(store, "weekly", monday).map((i) => [i.amount, i.category, i.average, i.change]), [[6000, "dining", 2500, 3500]]);
  assert.deepEqual(ofKind(store, "weekly", "2026-11-17"), []);
});

test("stable identities, drill-downs and ranking by severity then amount", async () => {
  const { store, line, usual } = await fixture();
  for (const month of ["08", "09", "10"]) line(`2026-${month}-12`, -3000, { description: "Invented Power" });
  assert.ok(setBalance(store, A, 1000, TODAY).ok);
  usual("health", 10000); line(TODAY, -19000, { category: "health" });
  const all = insightsOf(store, TODAY);
  const order = { warn: 0, notice: 1, info: 2 };
  assert.deepEqual(new Set(all.map((i) => i.severity)), new Set(["warn", "notice", "info"]));
  assert.equal(new Set(all.map((i) => i.id)).size, all.length);
  assert.deepEqual(all, insightsOf(store, TODAY));
  assert.deepEqual(all, [...all].sort((a, b) => order[a.severity] - order[b.severity] || b.rank - a.rank));
  for (const item of all) {
    assert.ok(item.id && Number.isFinite(item.rank));
    assert.equal(item.pick.currency, item.currency);
    assert.ok(listed(store, { share: item.pick }).total > 0, item.kind);
  }
  const rise = ofKind(store, "rise")[0]!;
  assert.deepEqual(rise.pick, { month: "2026-11", category: "health", currency: "CAD" });
  line(TODAY, -100, { category: "health" });
  assert.equal(ofKind(store, "rise")[0]?.id, rise.id);
});

test("monthly dismissals and muted kinds sync independently, including undo on another device", async () => {
  const { store, line, activity, vault } = await fixture();
  const next = "2026-12-10";
  line(TODAY, -1000);
  activity(A, "2026-12");
  line(next, -2000);
  const remote = new MemoryRemote(vault.id), other = await Store.open(vault, new MemoryCache());
  const sync = async (from: Store, to: Store) => {
    assert.ok((await from.sync(remote)).ok);
    assert.ok((await to.sync(remote)).ok);
  };
  const shown = (s: Store, day: string) => visibleInsights(s, insightsOf(s, day));
  const has = (s: Store, day: string, kind: Insight["kind"]) => shown(s, day).visible.some((i) => i.kind === kind);
  await sync(store, other);
  assert.ok(has(other, TODAY, "over"));
  dismissInsight(store, ofKind(store, "over")[0]!, "month");
  await sync(store, other);
  assert.equal(other.list("notice").length, 1);
  assert.ok(!has(other, TODAY, "over"));
  assert.ok(has(other, next, "over"));
  assert.deepEqual(shown(other, TODAY).muted, []);

  dismissInsight(other, ofKind(other, "forecast")[0]!, "kind");
  await sync(other, store);
  assert.deepEqual(shown(store, next).muted, ["forecast"]);
  assert.ok(!has(store, TODAY, "forecast"));
  assert.ok(!has(store, next, "forecast"));
  restoreKind(store, "forecast");
  await sync(store, other);
  assert.deepEqual(shown(other, TODAY).muted, []);
  assert.ok(has(other, TODAY, "forecast"));
  assert.ok(has(other, next, "forecast"));
  assert.ok(!has(other, TODAY, "over"), "undo affects only the muted kind");
});
