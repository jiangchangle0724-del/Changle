/**
 * Books unlike the demo's: only cards, somebody back after months away, more given back than spent, a balance missing.
 * What the records do not say is never told as nothing, and what they do say is told of the time they tell of.
 * Everything in here is invented.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { ask } from "../src/app/ask";
import { usualOf, usualSpan } from "../src/app/average";
import { netWorth } from "../src/app/balances";
import { firstBudgets } from "../src/app/budgetset";
import { homeOf } from "../src/app/home";
import { leftToSpend } from "../src/app/left";
import { accounts, groupOf, txns } from "../src/app/ledger";
import { preview, save } from "../src/app/incoming";
import { overviewData, overviewOf } from "../src/app/overview";
import { allKnown, paidOver, reachOf, stoppedAt } from "../src/app/reach";
import { reportOf } from "../src/app/report";
import { storyOf } from "../src/app/yearstory";
import { addDays, addMonths, type Day } from "../src/core/dates";
import { newId } from "../src/core/ids";
import type { ParsedLine, Wallet } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { testVault } from "./vaulthelp";

// (the page's words are set for the language of the page they are on: there has to be one)
Object.defineProperty(globalThis, "document", { configurable: true, value: { documentElement: {} } });
const { setLang } = await import("../web/app/first-words");
const { dayText } = await import("../web/app/ui/meters");
const { monthName, monthSaid, monthText, wholeOf } = await import("../web/app/ui/charts");

const TODAY = "2026-12-22";
type Acc = { name: string; kind: "chequing" | "credit" | "savings"; last4: string; wallet?: Wallet };
const CHEQUING: Acc = { name: "Invented chequing", kind: "chequing", last4: "1234" }, CARD: Acc = { name: "Invented card", kind: "credit", last4: "4821" };
const empty = async (): Promise<Store> => Store.open(await testVault(), new MemoryCache());
const lastOf = (month: string): Day => addDays(addMonths(`${month}-01`, 1), -1);

/** One statement of an account, imported the day after it ends. */
function bring(store: Store, acc: Acc, from: Day, to: Day, lines: [day: Day, amount: number, text: string][], balances: { opening?: number; closing?: number } = {}): void {
  const parsed = lines.map(([posted, amount, description]): ParsedLine => ({ posted, amount, description })).sort((a, b) => a.posted.localeCompare(b.posted));
  const account = { kind: acc.kind, currency: "CAD", last4: acc.last4, ...(acc.wallet ? { wallet: acc.wallet } : {}) };
  const known = accounts(store).find((a) => a.name === acc.name)?.id;
  const shown = preview(store, { parser: "csv", account, from, to, lines: parsed, unread: 0, warnings: [], ...balances }, known ?? "");
  const done = save(store, shown, { account: known ?? { name: acc.name, kind: acc.kind }, alsoNew: shown.rows.map((_, i) => i) }, new Date(`${addDays(to, 1)}T20:00:00Z`));
  assert.ok(done.ok, `${acc.name} ${from}`);
}
const month = (m: number): string => `2026-${String(m).padStart(2, "0")}`;
/** A month's shopping: 900.00 in all, 600.00 of it at the grocer's. */
const shopping = (m: number): [Day, number, string][] => [3, 9, 15, 21, 27].flatMap((d): [Day, number, string][] => [[`${month(m)}-${String(d).padStart(2, "0")}`, -12_000, "SAFEWAY 0012"], [`${month(m)}-${String(d).padStart(2, "0")}`, -6_000, "TIM HORTONS 2811"]]);
const pay = (m: number): [Day, number, string] => [`${month(m)}-01`, 250_000, "INVENTED FOUNDRY PAYROLL"];
const told = (store: Store, question: string) => { const said = ask(question, store, TODAY); assert.equal(said.status, "told", question); return said as Extract<ReturnType<typeof ask>, { status: "told" }>; };

test("with only cards here nobody is told that nothing came in, nor that all they spent was too much", async () => {
  const store = await empty();
  for (let m = 8; m <= 11; m++) bring(store, CARD, `${month(m)}-01`, lastOf(month(m)), [...shopping(m), [`${month(m)}-20`, 90_000, "PAYMENT THANK YOU"], [`${month(m)}-22`, 2_000, "SAFEWAY 0012 REFUND"]]);
  const home = homeOf(store, TODAY, 6), november = home.months[0]!.months.find((x) => x.month === "2026-11")!;
  assert.equal(november.known, false, "what came in is not known");
  assert.equal(november.spending, 88_000);
  assert.deepEqual(told(store, "11 月存了多少").told, { about: "blind", part: false });
  const report = reportOf(store, "2026").currencies[0]!;
  assert.ok(report.known.every((k) => !k));
  assert.equal(storyOf(store, "2026", TODAY)!.whole.known, false);
  assert.notEqual(storyOf(store, "2026", TODAY)!.meaning, "kept");
});

test("what came in is known in the months a pay account's statements reach, and in no other; interest and a red packet are no pay", async () => {
  const store = await empty();
  for (let m = 8; m <= 10; m++) bring(store, CHEQUING, `${month(m)}-01`, lastOf(month(m)), [pay(m), [`${month(m)}-02`, -120_000, "INVENTED COURT RENT"]]);
  for (let m = 8; m <= 12; m++) bring(store, CARD, `${month(m)}-01`, m === 12 ? TODAY : lastOf(month(m)), shopping(m).filter(([d]) => d <= TODAY));
  assert.deepEqual(homeOf(store, TODAY, 6).months[0]!.months.map((x) => [x.month, x.known !== false]), [["2026-08", true], ["2026-09", true], ["2026-10", true], ["2026-11", false], ["2026-12", false]]);

  const savings = await empty();
  bring(savings, { name: "Savings", kind: "savings", last4: "5566" }, "2026-11-01", "2026-11-30", [["2026-11-30", 4_210, "INTEREST"]]);
  bring(savings, { name: "Wallet", kind: "chequing", last4: "0001", wallet: "wechat" }, "2026-11-01", "2026-11-30", [["2026-11-05", 8_800, "INVENTED RED PACKET"]]);
  bring(savings, CARD, "2026-11-01", "2026-11-30", shopping(11));
  const data = overviewData(savings, { from: "2026-11-01", to: "2026-11-30", asOf: TODAY });
  assert.equal(paidOver(savings, reachOf(savings, TODAY), data)("CAD", "2026-11-01", "2026-11-30"), false);
});

test("somebody back after months away: the home opens on the months that are known, and what is usual is of those", async () => {
  const store = await empty();
  let have = 300_000;
  for (let m = 3; m <= 9; m++) {
    const lines = [pay(m), ...shopping(m)], closing = have + lines.reduce((sum, [, amount]) => sum + amount, 0);
    bring(store, CHEQUING, `${month(m)}-01`, lastOf(month(m)), lines, { opening: have, closing });
    have = closing;
  }
  const reach = reachOf(store, TODAY);
  assert.deepEqual([stoppedAt(reach, TODAY), allKnown(reach, TODAY)], ["2026-09-30", "2026-09-30"]);
  assert.equal(stoppedAt(reach, "2026-11-20"), null, "less than two months is only a statement that is late");
  const home = homeOf(store, TODAY, 6).months[0]!;
  assert.deepEqual([home.first, home.months.map((x) => x.month)], ["2026-09", [4, 5, 6, 7, 8, 9].map(month)], "no bare stems for the months nobody has told of");
  // (of July to September, not of three months with nothing in them)
  assert.deepEqual(usualSpan(store, TODAY, "CAD"), { from: "2026-07", to: "2026-09" });
  assert.deepEqual(usualOf(store, TODAY).map((u) => [u.category, u.amount]).sort(), [["dining", 30_000], ["groceries", 60_000]]);
  assert.equal(firstBudgets(store, usualOf(store, TODAY), "CAD", TODAY).length, 2);
  assert.equal(usualSpan(store, "2026-10-12", "CAD"), null);
  assert.deepEqual(leftToSpend(store, TODAY), [{ currency: "CAD", missing: "recent", through: "2026-09-30" }]);
  assert.deepEqual((told(store, "这个月还能花多少").told as { none?: unknown }).none, { missing: "recent", through: "2026-09-30" });
  for (const question of ["下个月底大约还有多少钱", "接下来要付哪些账单", "what bills are coming up"]) assert.deepEqual(told(store, question).cover, { to: "2026-09-30" }, question);
  const nothing = ask("这个月花了多少", store, TODAY);
  assert.ok(nothing.status === "answer" && nothing.results.length === 0);
  assert.deepEqual(nothing.cover, { to: "2026-09-30" });
  const some = ask("9 月花了多少", store, TODAY);
  assert.ok(some.status === "answer" && some.results[0]!.value === 90_000 && some.cover === undefined);
  const story = storyOf(store, "2026", TODAY)!;
  // (one who went on writing down what they paid in cash was not away)
  const cash = await empty();
  bring(cash, CHEQUING, "2026-08-01", "2026-08-31", [pay(8), ...shopping(8)]);
  bring(cash, { name: "Cash", kind: "chequing", last4: "0001", wallet: "cash" }, "2026-12-01", TODAY, [["2026-12-06", -4_000, "INVENTED NIGHT MARKET"]]);
  assert.equal(homeOf(cash, TODAY, 6).months[0]!.months.at(-1)!.month, "2026-12");
  assert.deepEqual([story.months[0]!.month, story.months.at(-1)!.month, story.months.length], ["2026-03", "2026-09", 7], "a year's flowers end where its lines do");
});

test("somebody new: what is usual is of the whole months there are, and of none before there is one", async () => {
  const two = await empty();
  for (const m of [10, 11]) bring(two, CARD, `${month(m)}-01`, lastOf(month(m)), shopping(m));
  bring(two, CARD, "2026-12-01", TODAY, shopping(12).filter(([d]) => d <= TODAY));
  assert.deepEqual(usualSpan(two, TODAY, "CAD"), { from: "2026-10", to: "2026-11" });
  assert.deepEqual(usualOf(two, TODAY).map((u) => [u.category, u.amount]).sort(), [["dining", 30_000], ["groceries", 60_000]], "over two months, not three with one that nobody told of");
  assert.equal(firstBudgets(two, usualOf(two, TODAY), "CAD", TODAY).length, 2);

  // one whole month is told as that month's, and is too little to set everything by
  const one = await empty();
  bring(one, CARD, "2026-11-03", "2026-12-02", [...shopping(11), ["2026-12-02", -4_000, "SAFEWAY 0012"]]);
  assert.deepEqual(usualSpan(one, "2026-12-05", "CAD"), { from: "2026-11", to: "2026-11" });
  assert.deepEqual(usualOf(one, "2026-12-05").map((u) => [u.category, u.amount]).sort(), [["dining", 30_000], ["groceries", 60_000]]);
  assert.deepEqual(firstBudgets(one, usualOf(one, "2026-12-05"), "CAD", "2026-12-05"), []);

  // begun in the middle of a month, there is no whole one yet; what was written down by hand before does not make one
  const none = await empty();
  bring(none, CARD, "2026-11-20", "2026-12-19", [...shopping(11), ...shopping(12)].filter(([d]) => d >= "2026-11-20" && d <= "2026-12-19"));
  assert.deepEqual([usualOf(none, TODAY), usualSpan(none, TODAY, "CAD")], [[], null]);
  const cash = newId();
  assert.ok(none.add("account", "profile", { id: cash, kind: "chequing", name: "Cash", currency: "CAD", wallet: "cash" }).ok);
  assert.ok(none.add("txn", groupOf(cash), { id: newId(), account: cash, posted: "2026-08-02", description: "Night market", amount: -1_500, category: "dining" }).ok);
  assert.deepEqual([usualOf(none, TODAY), usualSpan(none, TODAY, "CAD")], [[], null]);
});

test("somebody new is told how much of a time the statements tell of: on the home, in the year, in an answer", async () => {
  // (one statement of a chequing account, 12 November to 11 December, seen on the 22nd)
  const store = await empty();
  bring(store, CHEQUING, "2026-11-12", "2026-12-11", [["2026-11-15", 245_000, "INVENTED FOUNDRY PAYROLL"], ["2026-12-01", -150_000, "ALDER COURT RENT"], ["2026-12-05", -4_000, "SAFEWAY 0012"]]);
  const home = homeOf(store, TODAY, 6).months[0]!;
  assert.deepEqual([home.standing("2026-11"), home.standing("2026-12")], [{ since: "2026-11-12" }, { to: "2026-12-12" }]);
  assert.equal(reportOf(store, "2026").currencies[0]!.since, "2026-11-12");
  // (day by day it stops where they do, not on a level line to today)
  assert.deepEqual([overviewOf(store, { month: "2026-12", today: TODAY }).currencies[0]!.current.length, overviewOf(store, { month: "2026-11", today: TODAY }).currencies[0]!.current.length], [12, 30]);
  const cover = (question: string) => { const it = ask(question, store, TODAY); assert.ok(it.status === "answer", question); return [it.results.length, it.cover]; };
  assert.deepEqual(cover("这个月花了多少"), [1, { to: "2026-12-12" }]);
  assert.deepEqual(cover("今年一共花了多少"), [1, { since: "2026-11-12", to: "2026-12-12" }]);
  assert.deepEqual(cover("去年花了多少"), [0, { since: "2026-11-12" }]);
  assert.deepEqual(cover("12 月 5 日花了多少"), [1, undefined], "a day they do tell of");
  // what is only written down by hand is no statement that begins or ends
  const hand = await empty(), cash = newId();
  assert.ok(hand.add("account", "profile", { id: cash, kind: "chequing", name: "Cash", currency: "CAD", wallet: "cash" }).ok);
  assert.ok(hand.add("txn", groupOf(cash), { id: newId(), account: cash, posted: "2026-12-10", description: "Night market", amount: -1_500, category: "dining" }).ok);
  assert.deepEqual([homeOf(hand, TODAY, 6).months[0]!.standing("2026-12"), reportOf(hand, "2026").currencies[0]!.since], [null, undefined]);
  // seen while it is all there, there is nothing to add
  assert.equal(homeOf(store, "2026-12-13", 6).months[0]!.standing("2026-12"), null);
});

test("statements that end on days of their own: the last of them, or that one of them ends early", async () => {
  const store = await empty();
  bring(store, CARD, "2026-11-05", "2026-12-04", shopping(11).slice(2));
  bring(store, { name: "Second card", kind: "credit", last4: "9077" }, "2026-11-20", "2026-12-19", shopping(12).filter(([d]) => d <= "2026-12-19"));
  const said = (question: string, today: Day) => { const it = ask(question, store, today); assert.ok(it.status === "answer" && it.results.length === 0, question); return it.cover; };
  // (each is a download, fetched the day after its last line: it tells of that day too)
  assert.deepEqual(said("今天花了多少", TODAY), { to: "2026-12-20" }, "after the last of them");
  assert.deepEqual(said("12 月 7 日花了多少", TODAY), { to: "2026-12-05", some: true }, "between the two");
  assert.equal(said("11 月 5 日花了多少", TODAY), undefined, "both tell of that day: nothing was spent");
});

test("back after more than a year, there is still a home", async () => {
  const store = await empty();
  for (let m = 1; m <= 6; m++) bring(store, CHEQUING, `2025-0${m}-01`, lastOf(`2025-0${m}`), [pay(m), ...shopping(m)].map(([d, n, w]) => [`2025${d.slice(4)}`, n, w]));
  const home = homeOf(store, TODAY, 6).months[0]!;
  assert.deepEqual([home.first, home.months.length], ["2025-06", 6]);
  assert.equal(txns(store).length, 66);
});

test("a total is said to wait for the balances that are missing, and cash that nobody counted is none of them", async () => {
  const store = await empty();
  bring(store, CARD, "2026-11-20", "2026-12-19", shopping(12).filter(([d]) => d <= "2026-12-19"), { opening: 0, closing: -54_000 });
  bring(store, CHEQUING, "2026-12-01", TODAY, [pay(12)]);
  bring(store, { name: "Cash", kind: "chequing", last4: "0001", wallet: "cash" }, "2026-12-01", TODAY, [["2026-12-06", -4_000, "INVENTED NIGHT MARKET"]]);
  const [net] = netWorth(store, TODAY).totals;
  assert.deepEqual([net!.today, net!.missing], [null, 1]);
});

test("shares are of all that went out: a refund larger than a month's shopping makes nothing 300% of it", () => {
  assert.equal(wholeOf([{ category: "dining", amount: 3_900 }, { category: "shopping", amount: -48_900 }], -45_000), 3_900);
  assert.equal(wholeOf([{ category: "dining", amount: 3_900 }, { category: "shopping", amount: 6_100 }], 10_000), 10_000);
});

test("no line ends inside a date, and an old month is said with its year", () => {
  setLang("zh");
  assert.equal(dayText("2026-12-20", TODAY), "12\u00a0月\u00a020\u00a0日");
  assert.equal(monthText("2026-12"), "2026\u00a0年\u00a012\u00a0月");
  assert.equal(monthName("2026-09"), "9\u00a0月");
  assert.deepEqual([monthSaid("2026-01", TODAY), monthSaid("2025-08", TODAY), monthSaid("2026-11", "2027-01-05")], [monthName("2026-01"), monthText("2025-08"), monthName("2026-11")]);
});
