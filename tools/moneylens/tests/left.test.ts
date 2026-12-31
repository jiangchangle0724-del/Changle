// C77: how much is left to spend this month, and the calendar of what's coming. Invented records only (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, type Day } from "../src/core/dates";
import { findRecurring } from "../src/core/recurring";
import { dayOfSlot } from "../src/core/rhythm";
import { setGoal } from "../src/app/goalset";
import { monthPlan } from "../src/app/calendar";
import { billDays, isLeft, leftData, leftToSpend, payDays, paysOf, type Left, type Line } from "../src/app/left";
import { comingRound, seriesOf } from "../src/app/series";
import { BOOK, groupOf } from "../src/app/ledger";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

let serial = 0;
const pay = (posted: Day, amount = 200000, merchant = "Invented Works pay", currency = "CAD"): Line =>
  ({ id: idOf(++serial), posted, amount, currency, merchant, account: "a" });

test("pay twice a month, on the 1st and the 15th, even when one comes a day early", () => {
  const lines = ["2026-09-01", "2026-09-15", "2026-10-01", "2026-10-15", "2026-10-31", "2026-11-13", "2026-12-01"].map((d) => pay(d));
  const [found] = paysOf(lines, "2026-12-10");
  assert.equal(found?.rhythm, "twice");
  assert.deepEqual(found?.slots, { at: [1, 15], weekend: -1 }, "on the Friday before a weekend");
  const days = payDays(found!, lines, "2026-12-01", "2026-12-31", "2026-12-10");
  assert.deepEqual(days.map((d) => [d.day, d.landed, d.early]), [["2026-12-01", true, undefined], ["2026-12-15", false, undefined], ["2026-12-31", false, true]], "January's 1st is a holiday");
  // the 1st's pay, come on the 31st before: November's 1st has come
  assert.deepEqual(payDays(found!, lines, "2026-11-01", "2026-11-30", "2026-11-30").map((d) => [d.day, d.landed]), [["2026-11-13", true]]);
});

test("pay on a month's last day: February's 28th, and Friday the 30th before a Saturday the 31st", () => {
  const lines = ["2026-08-31", "2026-09-30", "2026-10-30", "2026-11-30"].map((d) => pay(d));
  const [found] = paysOf(lines, "2026-12-10");
  assert.equal(found?.rhythm, "monthly");
  assert.deepEqual(found?.slots, { at: [31], weekend: -1 });
  assert.equal(dayOfSlot("2027-02", 31), "2027-02-28");
  assert.equal(dayOfSlot("2028-02", 31), "2028-02-29");
  assert.deepEqual(payDays(found!, lines, "2026-12-01", "2026-12-31", "2026-12-10").map((d) => d.day), ["2026-12-31"]);
  assert.deepEqual(payDays(found!, lines, "2027-02-01", "2027-02-28", "2026-12-10").map((d) => d.day), ["2027-02-26"], "the 28th is a Sunday");
});

test("every two weeks, every week; and what is not pay: no rhythm, a few cents, or stopped", () => {
  const fortnight = Array.from({ length: 7 }, (_, i) => pay(addDays("2026-09-04", 14 * i)));
  const [two] = paysOf(fortnight, "2026-12-10");
  assert.equal(two?.rhythm, "fortnightly");
  assert.deepEqual(payDays(two!, fortnight, "2026-12-01", "2026-12-31", "2026-12-10").map((d) => [d.day, d.landed]), [["2026-12-11", false], ["2026-12-25", false]]);
  const weekly = Array.from({ length: 8 }, (_, i) => pay(addDays("2026-10-16", 7 * i), 40000, "Invented Cafe shifts"));
  assert.equal(paysOf(weekly, "2026-12-10")[0]?.rhythm, "weekly");
  const odd = ["2026-09-03", "2026-09-29", "2026-10-07", "2026-11-19", "2026-11-23"].map((d) => pay(d, 50000, "Invented friend"));
  assert.deepEqual(paysOf(odd, "2026-12-10"), []);
  const interest = ["2026-09-30", "2026-10-31", "2026-11-30"].map((d) => pay(d, 37, "Invented interest"));
  assert.deepEqual(paysOf(interest, "2026-12-10"), [], "a few cents of interest is not pay");
  const stopped = ["2026-06-01", "2026-06-15", "2026-07-01", "2026-07-15", "2026-08-01"].map((d) => pay(d));
  assert.deepEqual(paysOf(stopped, "2026-12-10"), [], "pay that stopped in August is not still coming");
});

test("what a charge is expected to take next: its new price, but not a one-off's, until that has come twice", () => {
  const charge = (posted: Day, cents: number): Line => pay(posted, -cents, "Invented Cloud box");
  const usual = [["2026-08-09", 1000], ["2026-09-09", 1000], ["2026-10-09", 1000]] as const;
  const next = (...later: (readonly [Day, number])[]): [number, number, number] => {
    const lines = [...usual, ...later].map(([day, cents]) => charge(day, cents)), today = addDays(later.at(-1)?.[0] ?? "2026-10-09", 5);
    const [found] = comingRound(lines, today), [series] = seriesOf(lines, () => today);
    const coming = billDays(found!, lines, today, addDays(today, 40), today).filter((d) => !d.landed);
    return [coming[0]!.amount, series!.typical, series!.yearly];
  };
  assert.deepEqual(next(), [1000, 1000, 12000]);
  assert.deepEqual(next(["2026-11-09", 1300]), [1300, 1300, 15600], "a dearer plan is the price from now on");
  assert.deepEqual(next(["2026-11-09", 60000]), [1000, 1000, 12000], "sixty times as much, once, is not");
  assert.deepEqual(next(["2026-11-09", 100]), [1000, 1000, 12000], "nor a tenth of it");
  assert.deepEqual(next(["2026-11-09", 2600], ["2026-12-09", 2600]), [2600, 2600, 31200], "twice, it is");
});

/** Three months of an invented household: pay twice a month into chequing, rent from chequing, a phone bill and a
 *  subscription on the card, groceries at different shops; a savings goal with a day and one without. */
async function household(today: Day, opts: { phoneEarly?: boolean; usd?: "pay" | "none"; short?: boolean; opening?: number } = {}) {
  const store = await Store.open(await testVault(), new MemoryCache());
  let n = 1000;
  const account = (name: string, kind: string, currency = "CAD"): string => {
    const id = idOf(++n);
    assert.ok(store.add("account", BOOK, { id, currency, closed: false, kind, name }).ok);
    return id;
  };
  const line = (account: string, posted: Day, amount: number, description: string, category?: string) => {
    if (posted > today) return;
    assert.ok(store.add("txn", groupOf(account), { id: idOf(++n), account, posted, amount, description, ...(category ? { category } : {}) } as unknown as Value).ok);
  };
  const imported = (account: string, from: Day, to: Day, balances?: { opening: number; closing: number }) => {
    assert.ok(store.add("import", BOOK, { id: idOf(++n), account, parser: "csv", at: `${to}T12:00:00.000Z`, from, to, lines: 1, duplicates: 0, reconciliation: balances ? "reconciled" : "unchecked", ...balances } as unknown as Value).ok);
  };
  const chequing = account("Invented chequing", "chequing"), card = account("Invented card", "credit"), savings = account("Invented savings", "savings");
  const start = opts.short ? "2026-11-01" : "2026-09-01";
  for (const d of ["2026-09-01", "2026-09-15", "2026-10-01", "2026-10-15", "2026-10-31", "2026-11-13", "2026-12-01"]) if (d >= start) line(chequing, d, 200000, "Invented Works pay", "pay");
  for (const d of ["2026-09-12", "2026-10-12", "2026-11-12"]) if (d >= start) line(chequing, d, -300000, "Invented Landlord rent", "housing");
  for (const d of ["2026-09-20", "2026-10-20", "2026-11-20", ...(opts.phoneEarly ? ["2026-12-08"] : [])]) if (d >= start) line(card, d, -5000, "Invented Mobile", "utilities");
  for (const d of ["2026-09-05", "2026-10-05", "2026-11-05", "2026-12-05"]) if (d >= start) line(card, d, -1000, "Invented Stream", "subscriptions");
  ["2026-09-03", "2026-09-17", "2026-10-03", "2026-10-17", "2026-11-03", "2026-11-17", "2026-12-03", "2026-12-09"].forEach((d, i) => {
    if (d >= start) line(card, d, -(7000 + 500 * i), `Invented Market ${"ABCDEFGH"[i]}`, "groceries");
  });
  // chequing: Nov 30's balance is on its statement; then a few lines more
  const opening = opts.opening ?? 50000;
  imported(chequing, start, "2026-11-30", { opening, closing: opts.short ? opening + 200000 + 200000 - 300000 : opening + 1200000 - 900000 });
  imported(chequing, "2026-12-01", today);
  imported(card, start, today);
  imported(savings, "2026-11-01", "2026-11-30", { opening: 90000, closing: 100000 });
  assert.ok(setGoal(store, { name: "Invented trip", target: 400000, account: savings, by: "2027-05-31" }).ok);
  assert.ok(setGoal(store, { name: "Invented rainy day", target: 900000, account: savings }).ok);
  if (opts.usd) {
    const usd = account("Invented US chequing", "chequing", "USD");
    for (const d of ["2026-09-25", "2026-10-26", "2026-11-25"]) line(usd, d, opts.usd === "pay" ? 120000 : 0, "Invented Remote pay", "pay");
    for (const d of ["2026-09-28", "2026-10-28", "2026-11-28", "2026-12-04"]) line(usd, d, -2000, `Invented Shop ${d}`, "groceries");
    imported(usd, "2026-09-01", today);
  }
  return { store, chequing, card };
}

const one = (all: ReturnType<typeof leftToSpend>, currency: string): Left => {
  const found = all.find((l) => l.currency === currency);
  assert.ok(found && isLeft(found), `${currency}: ${JSON.stringify(found)}`);
  return found;
};

test("this month's figure: pay in and still to come, less what was spent, the bills still to come and the goal with a day", async () => {
  const today = "2026-12-10";
  const { store } = await household(today);
  const left = one(leftToSpend(store, today), "CAD");
  assert.equal(left.through, today);
  assert.equal(left.fresh, true);
  assert.equal(left.earned, 200000, "December 1st's pay");
  assert.deepEqual(left.expected.map((d) => [d.day, d.amount]), [["2026-12-15", 200000]]);
  // the subscription on the 5th and two shops (7000 + 500 × 6, 7000 + 500 × 7)
  assert.equal(left.spent, 1000 + 10000 + 10500);
  assert.deepEqual(left.bills.map((d) => [d.day, d.name, d.amount]), [["2026-12-12", "Invented Landlord rent", 300000], ["2026-12-20", "Invented Mobile", 5000]]);
  // 300,000 more by May 31st, from November 30th's balance: six months, 50,000 a month; the goal without a day counts for nothing
  assert.deepEqual(left.goals.map((g) => [g.name, g.amount]), [["Invented trip", 50000]]);
  assert.equal(left.left, 200000 + 200000 - 21500 - 300000 - 5000 - 50000);
  assert.equal(left.daysLeft, 22);
  assert.equal(left.perDay, Math.floor(left.left / 22));
});

test("a bill already paid early this month is not still to come", async () => {
  const today = "2026-12-10";
  const left = one(leftToSpend((await household(today, { phoneEarly: true })).store, today), "CAD");
  assert.deepEqual(left.bills.map((d) => d.name), ["Invented Landlord rent"]);
  assert.equal(left.spent, 1000 + 10000 + 10500 + 5000);
});

test("two currencies apart; no figure without pay that keeps coming, or with under two months of lines", async () => {
  const today = "2026-12-10";
  const both = leftToSpend((await household(today, { usd: "pay" })).store, today);
  const usd = one(both, "USD");
  assert.deepEqual([usd.earned, usd.expected.map((d) => [d.day, d.amount])], [0, [["2026-12-28", 120000]]], "on the working day after: October's came on Monday the 26th, and this one is Christmas");
  assert.equal(usd.spent, 2000);
  assert.equal(one(both, "CAD").earned, 200000, "each currency on its own");
  const none = leftToSpend((await household(today, { usd: "none" })).store, today);
  assert.deepEqual(none.find((l) => l.currency === "USD"), { currency: "USD", missing: "pay" });
  const short = leftToSpend((await household(today, { short: true })).store, today);
  assert.deepEqual(short.find((l) => l.currency === "CAD"), { currency: "CAD", missing: "history" });
});

test("lines that stop before today: worked out to their last day, with no amount a day", async () => {
  const { store } = await household("2026-12-10");
  const left = one(leftToSpend(store, "2026-12-20"), "CAD");
  assert.equal(left.through, "2026-12-10");
  assert.equal(left.fresh, false);
  assert.equal(left.perDay, null);
  assert.deepEqual(left.expected.map((d) => d.day), ["2026-12-15"], "pay after the lines stop is still to come");
});

test("the calendar: its days match findRecurring and the pay; the balance from the statement's, below zero before payday", async () => {
  const today = "2026-12-10";
  const { store, chequing } = await household(today);
  const data = leftData(store, today);
  const [plan] = monthPlan(store, today, "2026-12", data);
  assert.ok(plan);
  const on = (day: Day) => plan.days.find((d) => d.day === day)!.items.map((i) => `${i.kind} ${i.name} ${i.amount}${i.landed ? "" : " ?"}`);
  assert.deepEqual(on("2026-12-01"), ["pay Invented Works pay 200000"]);
  assert.deepEqual(on("2026-12-05"), ["bill Invented Stream 1000"]);
  assert.deepEqual(on("2026-12-12"), ["bill Invented Landlord rent 300000 ?"]);
  assert.deepEqual(on("2026-12-15"), ["pay Invented Works pay 200000 ?"]);
  // every bill expected matches a recurring charge's next day
  const recurring = findRecurring(data.charges.filter((c) => c.posted <= today), today).filter((r) => r.active);
  for (const d of plan.days) for (const i of d.items) if (i.kind === "bill" && !i.landed) assert.ok(recurring.some((r) => r.merchant === i.name), i.name);
  // November 30th: 350,000; December 1st's pay; rent on the 12th takes it below zero until the 15th's pay
  assert.equal(plan.account?.id, chequing);
  assert.equal(plan.account?.known, "2026-12-10", "known as far as the lines reach, projected after them");
  assert.equal(plan.days[0]!.balance, 350000 + 200000);
  assert.equal(plan.days[11]!.balance, 550000 - 300000);
  assert.deepEqual(plan.low, []);
  const [january] = monthPlan(store, today, "2027-01", data);
  assert.deepEqual(on("2026-12-31"), ["pay Invented Works pay 200000 ?"], "the 1st's, before New Year's Day");
  assert.deepEqual(january!.days.filter((d) => d.items.length).map((d) => d.day), ["2027-01-05", "2027-01-12", "2027-01-15", "2027-01-20"]);
  assert.ok(january!.days.every((d) => typeof d.balance === "number"), "next month's balance is projected too");
  assert.equal(january!.account?.known, "2026-12-31", "and none of it is known");
  // a month gone by, as its statement and lines have it: 450,000, the rent on the 12th, the pay on the 13th
  const [november] = monthPlan(store, today, "2026-11", data);
  assert.deepEqual([0, 10, 11, 12, 29].map((i) => november!.days[i]!.balance), [450000, 450000, 150000, 350000, 350000]);
  assert.deepEqual([november!.account?.known, november!.low], ["2026-11-30", []]);
  // before the first line nothing is known, and nothing is said
  const [august] = monthPlan(store, today, "2026-08", data);
  assert.equal(august!.account, undefined);
  assert.ok(august!.days.every((d) => d.balance === undefined));
  // from 50,000 on November 30th: the rent on the 12th is more than is there until the 15th's pay
  const low = await household(today, { opening: -250000 });
  assert.deepEqual(monthPlan(low.store, today, "2026-12")[0]!.low, ["2026-12-12", "2026-12-13", "2026-12-14"]);
});

test("the calendar's balance: a card paid off every month and money put by leave the account too, and are in no figure of what is left", async () => {
  const today = "2026-12-10";
  const plain = await household(today), { store, chequing, card } = await household(today);
  const savings = store.list("account").find((a) => a.name === "Invented savings")!.id;
  let n = 9000;
  const moved = (day: Day, amount: number, to: string, pairKind: "card-payment" | "transfer") => {
    const out = idOf(++n), into = idOf(++n);
    for (const [id, account, sum, pair] of [[out, chequing, -amount, into], [into, to, amount, out]] as const)
      assert.ok(store.add("txn", groupOf(account), { id, account, posted: day, amount: sum, description: "Invented move", pair, pairKind } as unknown as Value).ok);
  };
  for (const [day, amount] of [["2026-09-25", 41000], ["2026-10-25", 56000], ["2026-11-25", 48000]] as const) moved(day, amount, card, "card-payment");
  for (const day of ["2026-09-16", "2026-10-16", "2026-11-16"]) moved(day, 25000, savings, "transfer");
  const [plan] = monthPlan(store, today, "2026-12"), [before] = monthPlan(plain.store, today, "2026-12");
  const on = (day: Day) => plan!.days.find((d) => d.day === day)!;
  assert.deepEqual(on("2026-12-16").items, [{ day: "2026-12-16", name: "Invented savings", amount: 25000, account: chequing, kind: "move", landed: false, to: savings }]);
  assert.deepEqual(on("2026-12-25").items, [{ day: "2026-12-25", name: "Invented card", amount: 48000, account: chequing, kind: "card", landed: false, about: true, to: card }], "about the usual of three payments");
  // the pay on the 15th first; then each of them takes the balance down by itself
  const was = (day: Day) => before!.days.find((d) => d.day === day)!.balance!;
  assert.deepEqual(["2026-12-15", "2026-12-16", "2026-12-24", "2026-12-25", "2026-12-31"].map((d) => on(d).balance! - was(d)), [0, -25000, -25000, -73000, -73000]);
  // what is left to spend is what it was: paying the card is not spending twice
  const figures = (s: typeof store) => (({ left, spent, earned, bills, perDay }) => ({ left, spent, earned, bills, perDay }))(one(leftToSpend(s, today), "CAD"));
  assert.deepEqual(figures(store).left, figures(plain.store).left);
  assert.deepEqual(figures(store).bills.map((b) => [b.day, b.name, b.amount]), figures(plain.store).bills.map((b) => [b.day, b.name, b.amount]));
});
