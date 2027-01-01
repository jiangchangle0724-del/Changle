// How things will stand (ask.ts, `aheadStands`): what there is at a month's end or on another day, what is left after a
// bill, whether it is enough, and when a card is to be paid. Every figure is the calendar's own (calendar.ts). Every
// account, payer and amount here is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { ask, ideasOf, type AskResult, type Told } from "../src/app/ask";
import { balancesOn, netWorth } from "../src/app/balances";
import { cardsAhead, lastPlanned, monthPlan, thenOf } from "../src/app/calendar";
import { fillDemo } from "../src/app/demo";
import { homeOf } from "../src/app/home";
import { groupOf } from "../src/app/ledger";
import { openLedger } from "../src/app/relationships";
import { endAt, nextDay } from "../src/app/when";
import { addDays, monthOf } from "../src/core/dates";
import { newId } from "../src/core/ids";
import { MemoryCache } from "../src/vault/memory";
import type { Store } from "../src/vault/sync";
import { testVault } from "./vaulthelp";

const today = "2026-12-22";
async function demo(on = today): Promise<Store> {
  const store = await openLedger(await testVault(), new MemoryCache());
  fillDemo(store, on);
  return store;
}
function told<A extends Told["about"]>(store: Store, q: string, about: A, on = today): Told & { about: A } {
  const r: AskResult = ask(q, store, on);
  assert.ok(r.status === "told" && r.told.about === about, `${q}: ${r.status === "told" ? r.told.about : r.status}`);
  return (r as Extract<AskResult, { status: "told" }>).told as Told & { about: A };
}

/** Pay on the 5th and the 20th, rent on the 1st, a phone on a card that is paid off on the 12th; `had` at November's end. */
async function tight(had: number): Promise<Store> {
  const store = await openLedger(await testVault(), new MemoryCache());
  const [bank, card] = [newId(), newId()];
  const account = (id: string, name: string, kind: "chequing" | "credit", balance: number) => assert.ok(store.add("account", "profile", { id, kind, name, institution: "maple", currency: "CAD", balance: { on: "2026-11-30", amount: balance } }).ok);
  const line = (account: string, posted: string, description: string, amount: number, category?: string, pair?: string): string => {
    const id = newId();
    assert.ok(store.add("txn", groupOf(account), { id, account, posted, description, amount, ...(category ? { category } : {}), ...(pair ? { pair } : {}) }).ok);
    return id;
  };
  account(bank, "Maple daily", "chequing", had);
  account(card, "Maple card", "credit", -6000);
  for (const m of ["08", "09", "10", "11", "12"]) {
    line(bank, `2026-${m}-01`, "ALDER COURT RENT", -180000, "housing");
    line(bank, `2026-${m}-05`, "BRIGHT FOUNDRY PAYROLL", 100000, "pay");
    line(card, `2026-${m}-08`, "PINWHEEL MOBILE", -6000, "utilities");
    line(bank, `2026-${m}-12`, "CARD PAYMENT MAPLE", -6000, "card-payment");
    line(bank, `2026-${m}-20`, "BRIGHT FOUNDRY PAYROLL", 100000, "pay");
  }
  return store;
}

test("a month's end, and the next of a day said without its year", () => {
  for (const [said, day] of [["月底", "2026-12-31"], ["这个月底", "2026-12-31"], ["上个月底", "2026-11-30"], ["上月末", "2026-11-30"], ["下个月底", "2027-01-31"], ["下月底", "2027-01-31"], ["11月底", "2026-11-30"], ["1 月底", "2027-01-31"], ["十月底", "2026-10-31"],
    ["2025年2月底", "2025-02-28"], ["年底", "2026-12-31"], ["去年底", "2025-12-31"], ["明年底", "2027-12-31"], ["at the end of the month", "2026-12-31"], ["by the end of next month", "2027-01-31"], ["the end of last month", "2026-11-30"], ["end of november", "2026-11-30"],
    ["at the end of february", "2027-02-28"], ["end of march 2025", "2025-03-31"], ["month end", "2026-12-31"], ["at the end of the year", "2026-12-31"], ["last year end", "2025-12-31"]] as const) assert.deepEqual(endAt(said, today), { length: said.length, day }, said);
  assert.equal(endAt("月份", today), undefined);
  for (const [said, day, next] of [["15号", "2026-12-15", "2027-01-15"], ["the 15th", "2026-12-15", "2027-01-15"], ["1月5号", "2026-01-05", "2027-01-05"], ["january 5", "2026-01-05", "2027-01-05"], ["周五", "2026-12-18", "2026-12-25"], ["friday", "2026-12-18", "2026-12-25"],
    ["昨天", "2026-12-21", "2026-12-21"], ["yesterday", "2026-12-21", "2026-12-21"], ["2025年1月5号", "2025-01-05", "2025-01-05"], ["today", today, today]] as const) assert.equal(nextDay(said, day, today), next, said);
});

test("what the account will have is the calendar's figure on every day it looks ahead to, and what lands adds up to it", async () => {
  for (const on of [today, "2026-12-31", "2027-01-01", "2027-02-27"]) {
    const store = await demo(on), last = lastPlanned(on);
    for (let day = on; day <= last; day = addDays(day, 1)) {
      const [x] = thenOf(store, on, day), plan = monthPlan(store, on, monthOf(day))[0]!, at = plan.days.find((d) => d.day === day)!;
      assert.ok(x, `${on}: ${day}`);
      assert.equal(x.balance, at.balance, `${on}: ${day}`);
      assert.equal(x.now + x.items.reduce((n, d) => n + (d.kind === "pay" ? d.amount : -d.amount), 0), x.balance, `${on}: ${day}`);
      assert.deepEqual([x.daily.at(-1), x.daily.length], [x.balance, Math.round((Date.parse(day) - Date.parse(on)) / 86_400_000) + 1]);
      assert.ok(x.items.every((d) => !d.landed && d.account === x.account.id && d.day <= day));
    }
    assert.deepEqual(thenOf(store, on, addDays(last, 1)), [], "no further than the next month's end");
    assert.deepEqual(thenOf(store, on, addDays(on, -1)), [], "a day gone by is the records'");
  }
});

test("the end of this month, of the next, a day by its date and the day before pay", async () => {
  const store = await demo();
  for (const [q, on] of [["月底账户还剩多少", "2026-12-31"], ["这个月底我还有多少钱", "2026-12-31"], ["付完账单还剩多少", "2026-12-31"], ["下个月底我会有多少钱", "2027-01-31"], ["1月15号我有多少钱", "2027-01-15"], ["15号我还有多少钱", "2027-01-15"], ["发工资前还有多少钱", "2026-12-31"], ["支票账户下个月底有多少钱", "2027-01-31"],
    ["How much will I have at the end of the month?", "2026-12-31"], ["what will my balance be", "2026-12-31"], ["how much will I have on January 15", "2027-01-15"], ["how much will I have next month", "2027-01-31"], ["how much is left after bills", "2026-12-31"], ["how much will I have before payday", "2026-12-31"]] as const) {
    const x = told(store, q, "then");
    assert.deepEqual([x.why, x.on, x.thens], ["day", on, thenOf(store, today, on)], q);
    assert.equal(x.thens.length, 1, q);
  }
  // further than the calendar looks ahead, it says so; another account than the one pay lands in is told as it is
  const far = told(store, "明年底我会有多少钱", "then"), savings = told(store, "储蓄账户月底有多少钱", "then");
  assert.ok(far.on > far.last && !far.thens.length);
  assert.deepEqual([savings.thens, savings.other?.kind], [[], "savings"]);
  // what may still be spent, and what this month will have cost, stay the questions they were
  assert.equal(told(store, "到月底还能花多少", "left").lefts.length, 1);
  assert.equal(told(store, "how much can I spend until the end of the month", "left").lefts.length, 1);
  const cost = ask("月底会花多少", store, today);
  assert.ok(cost.status === "answer" && cost.intent === "forecast");
  for (const q of ["上个月底花了多少", "how much did I spend after December", "12月后花了多少", "how much did I spend at the end of last month"]) assert.equal(ask(q, store, today).status, "unknown", q);
});

test("a day gone by is what the accounts had then, beside what they have now", async () => {
  const store = await demo(), home = homeOf(store, today, 6);
  const end = told(store, "上个月底我有多少钱", "have");
  assert.deepEqual([end.on, end.all, end.totals[0]!.amount, end.totals[0]!.now], ["2026-11-30", true, netWorth(store, today).totals[0]!.months.at(-1)!.amount, home.worth[0]!.today]);
  assert.deepEqual(new Map(end.accounts.map((a) => [a.id, a.balance])), new Map([...balancesOn(store, "2026-11-30")].map(([id, had]) => [id, had?.amount ?? null])));
  for (const [q, on] of [["12月5号账户里有多少钱", "2026-12-05"], ["昨天我有多少钱", "2026-12-21"], ["15号我有多少钱", "2026-12-15"], ["what was my balance at the end of November", "2026-11-30"], ["how much did I have on December 5", "2026-12-05"]] as const) assert.equal(told(store, q, "have").on, on, q);
  const one = told(store, "支票账户上个月底有多少钱", "have");
  assert.equal(one.accounts.length, 1);
  assert.equal(one.totals[0]!.amount, monthPlan(store, today, "2026-11")[0]!.days.at(-1)!.balance);
  // before the first statement nothing is known, and no total is made up
  const before = told(store, "2025年2月底我有多少钱", "have");
  assert.equal(before.totals[0]!.amount, null);
  assert.equal(told(store, "今天我有多少钱", "have").on, undefined);
});

test("enough or not: after the bill that is named, or on the lowest day", async () => {
  const store = await demo();
  for (const q of ["钱够付房租吗", "付得起房租吗", "付完房租还剩多少", "付完房租之后还有多少钱", "can I afford rent", "do I have enough for rent", "How much will I have left after rent?"]) {
    const x = told(store, q, "then");
    assert.deepEqual([x.why, x.on, x.bill?.day, x.thens[0]!.items.at(-1)!.name], ["bill", "2027-01-01", "2027-01-01", x.bill?.name], q);
    assert.equal(x.enough, !/付完|after/.test(q), q);
  }
  for (const [q, on] of [["钱够付账单吗", "2027-01-21"], ["够不够付下个月的账单", "2027-01-31"], ["钱够撑到发工资吗", "2026-12-31"], ["能撑到月底吗", "2026-12-31"], ["会透支吗", "2027-01-21"], ["will I run out of money", "2027-01-21"], ["can I make it to payday", "2026-12-31"], ["Do I have enough for my next bills?", "2027-01-21"]] as const) {
    const x = told(store, q, "then");
    assert.deepEqual([x.why, x.on], ["enough", on], q);
  }
  // one price is a thing to buy, as before
  assert.deepEqual(told(store, "够付 500 吗", "left").cost, { amount: 50000, currency: "CAD" });

  // $500 at November's end, less December's rent, with two pays and the card off it: $640 on the 22nd, and rent is $1,800
  const short = await tight(50000), rent = told(short, "钱够付房租吗", "then");
  assert.deepEqual([rent.thens[0]!.now, rent.on, rent.thens[0]!.balance], [64000, "2027-01-01", 64000 - 180000]);
  const lowest = told(short, "钱够付接下来的账单吗", "then").thens[0]!;
  assert.deepEqual([lowest.daily.findIndex((n) => n < 0), Math.min(...lowest.daily)], [10, -116000]);
  const well = told(await tight(300000), "钱够付房租吗", "then");
  assert.ok(well.thens[0]!.balance > 0);
  // a bill on a card leaves the account when the card is paid
  const phone = told(short, "够付话费吗", "then");
  assert.deepEqual([phone.other?.kind, phone.thens, phone.bill?.amount], ["credit", [], 6000]);
});

test("when a card is to be paid, and what is owed on it now", async () => {
  const store = await demo(), next = cardsAhead(store, today, today, lastPlanned(today));
  // (on the twenty-fourth, as each month; its statement gives it until the day after)
  assert.deepEqual(next[0]!.items.map((d) => [d.day, d.by]), [["2026-12-24", "2026-12-25"], ["2027-01-24", undefined]]);
  for (const q of ["信用卡什么时候还", "信用卡几号还", "什么时候还卡", "还款日是哪天", "下次还信用卡是什么时候", "下个月要还多少信用卡", "信用卡账单什么时候付", "When is my credit card due?", "next credit card payment", "credit card due date", "when do I pay my credit card"]) {
    const x = told(store, q, "card"), one = next[0]!.items[q.includes("下个月") ? 1 : 0]!;
    assert.deepEqual([x.ahead[0]!.items.map((d) => [d.day, d.amount, d.by]), x.owed.map((a) => a.kind)], [[[one.day, one.amount, one.by]], ["credit"]], q);
    assert.equal(x.ahead[0]!.items[0]!.to, x.owed[0]!.id, "the payment is known to be that card's");
  }
  assert.equal(told(store, "信用卡欠多少", "owe").accounts.length, 1);
  assert.equal(told(store, "how much do I owe on my card", "owe").accounts.length, 1);
  assert.equal(told(store, "钱够还信用卡吗", "then").bill?.kind, "card");
  // paid from an account by the bank's words alone: the day is known, and the card it went to is not
  const worded = told(await tight(300000), "信用卡什么时候还", "card");
  assert.deepEqual(worded.ahead[0]!.items.map((d) => [d.day, d.to]), [["2027-01-12", undefined]]);
  // nobody has a card here
  const none = await openLedger(await testVault(), new MemoryCache());
  assert.deepEqual(told(none, "信用卡什么时候还", "card"), { about: "card", ahead: [], owed: [] });
  assert.deepEqual(told(none, "月底我有多少钱", "then").thens, []);
});

test("no bill in the next thirty days: the next one there is, unless an end was said", async () => {
  const store = await openLedger(await testVault(), new MemoryCache()), bank = newId();
  assert.ok(store.add("account", "profile", { id: bank, kind: "chequing", name: "Maple daily", institution: "maple", currency: "CAD", balance: { on: "2027-01-02", amount: 300_000 } }).ok);
  for (const day of ["2026-09-02", "2026-10-02", "2026-11-02", "2026-12-02", "2027-01-02"]) assert.ok(store.add("txn", groupOf(bank), { id: newId(), account: bank, posted: day, description: "ALDER COURT RENT", amount: -180000, category: "housing" }).ok);
  for (const q of ["接下来要付哪些账单", "what bills are coming up"]) {
    const r = told(store, q, "bills", "2027-01-02");
    assert.deepEqual([r.to, r.ahead.flatMap((a) => a.items.map((d) => d.day))], ["2027-02-02", ["2027-02-02"]], q);
  }
  const month = told(store, "未来30天要付什么", "bills", "2027-01-02");
  assert.deepEqual([month.to, month.ahead], ["2027-02-01", []]);
});

test("the end that is offered to be asked about still has something to land by it", async () => {
  assert.ok(ideasOf(await demo(), today).some((i) => i.idea === "endNext"), "nothing regular is left of the demo's December");
  assert.ok(ideasOf(await demo("2026-12-07"), "2026-12-07").some((i) => i.idea === "end"));
});
