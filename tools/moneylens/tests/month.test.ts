// The home's months: each by category, the one it opens on, and how it stands against the month before. Invented
// records only (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { CATEGORIES, type CategoryKind } from "../src/core/classify";
import type { Day } from "../src/core/dates";
import { monthShown, monthsOf, standingOf, type MonthSum } from "../src/app/month";
import { namedOf, stackOf } from "../src/app/monthbars";

const kindOf = (id: string): CategoryKind | undefined => CATEGORIES.find((c) => c.id === id)?.kind;
type Line = { posted: Day; amount: number; currency: string; category: string | null; account: string; pair?: string };
const line = (posted: Day, category: string | null, amount: number, account = "a", currency = "CAD"): Line => ({ posted, category, amount: -amount, account, currency });
const told = (entries: Line[]) => ({ entries, kindOf });
const known = (to: Day, since: Day = "2026-01-02", account = "a") => new Map([[account, { to, since }]]);

test("the months run from the first with a line to this one, whatever is in them", () => {
  const months = monthsOf(told([line("2026-09-04", "housing", 100000), line("2026-11-02", "dining", 2000), line("2026-11-30", "dining", 500, "a", "USD")]), "CAD", "2026-12-21", 6);
  assert.deepEqual(months.map((m) => [m.month, m.spending, m.lines]), [["2026-09", 100000, 1], ["2026-10", 0, 0], ["2026-11", 2000, 1], ["2026-12", 0, 0]]);
  // at most as many as asked for, the latest ones; an old line on its own brings no empty months with it
  assert.deepEqual(monthsOf(told([line("2025-01-04", "housing", 100), line("2026-11-04", "housing", 100)]), "CAD", "2026-12-21", 12).map((m) => m.month), ["2026-11", "2026-12"]);
  assert.deepEqual(monthsOf(told([line("2025-01-04", "housing", 100)]), "CAD", "2026-12-21", 3).map((m) => m.month), ["2026-12"]);
  assert.deepEqual(monthsOf(told([]), "CAD", "2026-12-21", 6), []);
});

test("this month's figure stops at today; its categories hold the whole month, as its transactions do", () => {
  const [december] = monthsOf(told([line("2026-12-02", "groceries", 4000), line("2026-12-28", "dining", 1500)]), "CAD", "2026-12-21", 1);
  assert.equal(december!.spending, 4000);
  assert.deepEqual(december!.shares, [{ category: "groceries", amount: 4000 }, { category: "dining", amount: 1500 }]);
});

test("the home opens on the latest month with a line, but on this one only once half of it is known", () => {
  const months = (list: [string, number][]) => list.map(([month, lines]) => ({ month, lines, spending: 0, income: 0, net: 0, shares: [] }) satisfies MonthSum);
  const both = months([["2026-11", 30], ["2026-12", 4]]);
  assert.equal(monthShown(both, "2026-12-21", ["2026-12-20"]), "2026-12");
  // two cards, one known to the 5th and the other not in this month yet: the month before tells more
  assert.equal(monthShown(both, "2026-12-21", ["2026-12-05", "2026-11-28"]), "2026-11");
  // one of two up to date is half of it
  assert.equal(monthShown(both, "2026-12-21", ["2026-12-21", "2026-11-28"]), "2026-12");
  // nothing yet this month, however far the lines go; and nothing before it to show
  assert.equal(monthShown(months([["2026-11", 30], ["2026-12", 0]]), "2026-12-21", ["2026-12-21"]), "2026-11");
  assert.equal(monthShown(months([["2026-12", 4]]), "2026-12-21", ["2026-12-01"]), "2026-12");
  assert.equal(monthShown(months([["2026-11", 0], ["2026-12", 0]]), "2026-12-21"), "2026-12");
  assert.equal(monthShown([], "2026-12-21"), undefined);
});

test("so far this month against the same days of the last one, and the category that did it", () => {
  const lines = [
    line("2026-11-01", "housing", 175000), line("2026-11-10", "groceries", 8000), line("2026-11-25", "dining", 90000),
    line("2026-12-01", "housing", 175000), line("2026-12-10", "groceries", 8500), line("2026-12-18", "subscriptions", 9000),
  ];
  assert.deepEqual(standingOf(told(lines), "CAD", "2026-12", "2026-12-21", known("2026-12-20")), { span: "today", by: 9500, near: false, why: { category: "subscriptions", by: 9000 } });
  // lines nothing has filed are no reason, even when they did most of it
  const unfiled = [...lines, line("2026-12-11", null, 40000)];
  assert.deepEqual(standingOf(told(unfiled), "CAD", "2026-12", "2026-12-21", known("2026-12-20")), { span: "today", by: 49500, near: false });
  // a month gone by, whole against whole: nothing was known before November, so there is nothing to set it against
  assert.equal(standingOf(told(lines), "CAD", "2026-11", "2026-12-21", known("2026-12-20", "2026-11-01")), null);
});

test("each account over the days it is known for, and over the same days of the month before", () => {
  const lines = [
    // this card's statement reaches December 5
    line("2026-11-03", "dining", 5000, "card"), line("2026-11-20", "dining", 70000, "card"), line("2026-12-04", "dining", 9000, "card"),
    // this account is up to date
    line("2026-11-01", "housing", 175000, "bank"), line("2026-12-01", "housing", 175000, "bank"),
    // and this card is new: its lines are in the month's figure, not in the comparison
    line("2026-12-12", "travel", 60000, "new"),
  ];
  const reach = new Map([["card", { to: "2026-12-05", since: "2026-06-02" }], ["bank", { to: "2026-12-21", since: "2026-06-02" }], ["new", { to: "2026-12-20", since: "2026-12-12" }]]);
  assert.deepEqual(standingOf(told(lines), "CAD", "2026-12", "2026-12-21", reach), { span: "reach", by: 4000, near: true, why: { category: "dining", by: 4000 } });
  // a card with nothing in December yet: said by the span, and left out of both sides
  const without = new Map([...reach, ["card", { to: "2026-11-28", since: "2026-06-02" }]]);
  assert.equal(standingOf(told(lines), "CAD", "2026-12", "2026-12-21", without)!.span, "reach");
  assert.equal(standingOf(told(lines), "CAD", "2026-12", "2026-12-21", without)!.by, 0);
});

test("two whole months; a shorter month before; moves and income never count", () => {
  const lines = [
    line("2026-02-27", "dining", 10000), line("2026-02-28", "dining", 5000), line("2026-03-31", "dining", 6000), line("2026-03-02", "transfer", 500000),
    { ...line("2026-03-05", null, 90000), pair: "x" }, line("2026-03-15", "pay", -300000),
  ];
  assert.deepEqual(standingOf(told(lines), "CAD", "2026-03", "2026-04-20", known("2026-04-18")), { span: "whole", by: -9000, near: false, why: { category: "dining", by: -9000 } });
  // the 30th of March against the end of February
  assert.equal(standingOf(told(lines), "CAD", "2026-03", "2026-03-30", known("2026-03-30"))!.by, -15000);
  // nothing spent the month before: nothing to say
  assert.equal(standingOf(told([line("2026-03-15", "dining", 100)]), "CAD", "2026-03", "2026-03-30", known("2026-03-30")), null);
});

test("no single category explains a difference spread over many", () => {
  const many = ["dining", "groceries", "transport", "health", "travel", "gifts"];
  const lines = [...many.map((c) => line("2026-11-05", c, 10000)), ...many.map((c) => line("2026-12-05", c, 12000))];
  assert.deepEqual(standingOf(told(lines), "CAD", "2026-12", "2026-12-21", known("2026-12-21")), { span: "today", by: 12000, near: false });
});

test("the bars keep one order and one colour for each category, and draw the rest as one", () => {
  const share = (category: string | null, amount: number) => ({ category, amount });
  const month = (month: string, shares: { category: string | null; amount: number }[]): MonthSum => ({ month, shares, spending: 0, income: 0, net: 0, lines: 1 });
  const months = [
    month("2026-11", [share("dining", 900), share("housing", 500), share(null, 50), share("gifts", 10)]),
    month("2026-12", [share("housing", 800), share("travel", 300), share("dining", 100), share("fees", -40)]),
  ];
  const named = namedOf(months, 3);
  assert.deepEqual(named, ["housing", "dining", "travel"]);
  assert.deepEqual(stackOf(months[0]!.shares, named), [share("housing", 500), share("dining", 900), { category: null, amount: 60, rest: true }]);
  assert.deepEqual(stackOf(months[1]!.shares, named), [share("housing", 800), share("dining", 100), share("travel", 300)]);
  // too thin to be seen for what it is: with the rest
  assert.deepEqual(stackOf(months[1]!.shares, named, 200), [share("housing", 800), share("travel", 300), { category: null, amount: 100, rest: true }]);
  // not filed yet can be one of the largest: named as itself, not folded into the rest
  assert.deepEqual(namedOf([month("2026-12", [share(null, 900), share("dining", 1)])], 1), [null]);
  assert.deepEqual(stackOf([share(null, 900), share("dining", 1)], [null]), [share(null, 900), { category: null, amount: 1, rest: true }]);
});
