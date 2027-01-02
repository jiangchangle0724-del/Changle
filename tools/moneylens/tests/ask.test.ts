// C76. All accounts, amounts, descriptions and questions are invented.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ask, closest } from "../src/app/ask";
import { insightsOf } from "../src/app/insights";
import { BOOK, groupOf, setExcluded, txns } from "../src/app/ledger";
import type { Txn } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const today = "2026-12-16", day = idOf(1), card = idOf(2);
async function fixture() {
  const store = await Store.open(await testVault(), new MemoryCache());
  const account = (id: string, name: string, currency = "CAD", closed = false) => {
    assert.ok(store.add("account", BOOK, { id, name, currency, closed, kind: id === card ? "credit" : "chequing" }).ok);
  };
  function line(n: number, date: string, description: string, amount: number, category: string, fields: Partial<Txn> = {}) {
    const txn = { id: idOf(n), account: day, posted: "2026-" + date, description, amount, category, ...fields };
    assert.ok(store.add("txn", groupOf(txn.account), txn).ok);
  }
  account(day, "River Day");
  account(card, "山谷卡");
  line(10, "10-04", "Cloud Music", -1200, "subscriptions");
  line(11, "10-10", "Lake Bistro", -1500, "dining");
  line(12, "10-11", "November Books", -100, "shopping");
  line(13, "10-12", "Over 100 Club", -2500, "shopping");
  line(14, "10-13", "Income Tree", -600, "shopping");
  line(15, "10-14", "外食花店", -1100, "shopping");
  line(16, "10-15", "昨天书屋", -600, "shopping");

  line(20, "11-02", "Moon Bowl", -5000, "dining");
  line(21, "11-03", "Cedar Grill", -3000, "dining", { account: card });
  line(22, "11-04", "Cloud Music", -1200, "subscriptions");
  line(23, "11-05", "Moon Bowl", 500, "dining"); // Refund.
  line(24, "11-07", "River Works", 230000, "pay");
  line(25, "11-09", "River Fee", -400, "fees");
  line(26, "11-10", "Costco", -11000, "groceries");

  line(30, "12-04", "Cloud Music", -1200, "subscriptions");
  line(31, "12-05", "Late Lunch", -7000, "dining");
  line(32, "12-14", "Moon Bowl", -2500, "dining");
  line(33, "12-15", "Costco", -4200, "groceries");
  line(34, "12-16", "Ferry", -1200, "transport");
  // Reach C69's activity minimum without affecting spending or the next bill.
  for (let n = 40; n < 55; n++) line(n, "12-01", "River Works", 100, "pay");
  return { store, account, line };
}

type Answer = Extract<ReturnType<typeof ask>, { status: "answer" }>;
function answer(store: Store, question: string): Answer {
  const result = ask(question, store, today);
  assert.equal(result.status, "answer", question);
  return result;
}

function chip(kind: Answer["chips"][number]["kind"], zh: string, en = zh) {
  return { kind, zh, en };
}
const last = chip("time", "上个月", "last month"), prev = chip("time", "上月", "last month");
const current = chip("time", "这个月", "this month"), now = chip("time", "本月", "this month");
const out = chip("category", "外食", "dining"), food = chip("category", "买菜", "groceries");
const sub = chip("kind", "订阅", "subscriptions"), income = chip("kind", "收入", "income");
const costco = chip("merchant", "Costco"), music = chip("merchant", "Cloud Music");
const meals = [20, 21, 23], dining = [11, ...meals, 31, 32], recurring = [10, 22, 30], december = [30, 31, 32, 33, 34];

// Each pair has independently specified words for each chip, one intent, and a
// fixed answer (minor units except counts) with the exact supporting record ids.
type Pair = [string, string, Answer["intent"], ReturnType<typeof chip>[], number, number[]];
const pairs: Pair[] = [
  ["上个月外食花了多少", "How much did I spend on dining last month?", "total", [last, out], 7500, meals],
  ["上月餐饮多少钱？", "How much spent on eating out last month?", "total", [prev, chip("category", "餐饮", "eating out")], 7500, meals],
  ["11月买菜花了多少", "How much on groceries in November?", "total", [chip("time", "11月", "November"), food], 11000, [26]],
  ["2026年10月购物花了多少", "How much did I spend on shopping in October 2026?", "total", [chip("time", "2026年10月", "October 2026"), chip("category", "购物", "shopping")], 4900, [12, 13, 14, 15, 16]],
  ["这个月外食多少", "How much on dining this month?", "total", [current, out], 9500, [31, 32]],
  ["这个月超市花了多少", "How much did I spend on grocery this month?", "total", [current, chip("category", "超市", "grocery")], 4200, [33]],
  ["昨天花了多少", "How much did I spend yesterday?", "total", [chip("time", "昨天", "yesterday")], 4200, [33]],
  ["今天交通花了多少", "How much did I spend on transport today?", "total", [chip("time", "今天", "today"), chip("category", "交通", "transport")], 1200, [34]],
  ["这周花了多少", "How much did I spend this week?", "total", [chip("time", "这周", "this week")], 7900, [32, 33, 34]],
  ["今年外食多少", "How much have I spent on dining this year?", "total", [chip("time", "今年", "this year"), out], 18500, dining],
  ["上个月收入多少", "How much income last month?", "total", [last, income], 230000, [24]],
  ["上个月工资有多少", "How much salary last month?", "total", [last, chip("category", "工资", "salary")], 230000, [24]],
  ["上月手续费多少", "How much did I spend on fees last month?", "total", [prev, chip("category", "手续费", "fees")], 400, [25]],
  ["上个月 Costco 花了多少", "How much did I spend at Costco last month?", "total", [last, costco], 11000, [26]],
  ["上月 Moon Bowl 花了多少", "How much spent at Moon Bowl last month?", "total", [prev, chip("merchant", "Moon Bowl")], 4500, [20, 23]],
  ["上月 River Day 外食花了多少", "How much on dining last month on River Day?", "total", [prev, chip("account", "River Day"), out], 4500, [20, 23]],
  ["山谷卡上个月外食花了多少", "How much did I spend on dining last month on 山谷卡?", "total", [chip("account", "山谷卡"), last, out], 3000, [21]],
  ["November Books 花了多少", "How much did I spend at November Books?", "total", [chip("merchant", "November Books")], 100, [12]],
  ["Over 100 Club 花了多少", "How much spent at Over 100 Club?", "total", [chip("merchant", "Over 100 Club")], 2500, [13]],
  ["Income Tree 花了多少", "How much did I spend at Income Tree?", "total", [chip("merchant", "Income Tree")], 600, [14]],
  ["外食花店花了多少", "How much did I spend at 外食花店?", "total", [chip("merchant", "外食花店")], 1100, [15]],
  ["昨天书屋花了多少", "How much did I spend at 昨天书屋?", "total", [chip("merchant", "昨天书屋")], 600, [16]],

  // (two meals, and what was given back of one of them: no third)
  ["上个月外食有几笔", "How many dining transactions last month?", "count", [last, out], 2, meals],
  ["这个月外食几次", "How many times did I spend on dining this month?", "count", [current, out], 2, [31, 32]],
  ["Costco 有几笔", "How many transactions at Costco?", "count", [costco], 2, [26, 33]],
  ["上月超过50的有几笔", "How many transactions over $50 last month?", "count", [prev, chip("amount", "超过50", "over $50")], 1, [26]],
  ["本月外食低于50有几笔", "How many dining transactions under 50 this month?", "count", [now, out, chip("amount", "低于50", "under 50")], 1, [32]],
  ["上月外食30到50有几笔", "How many dining transactions between $30 and $50 last month?", "count", [prev, out, chip("amount", "30到50", "between $30 and $50")], 2, [20, 21]],
  ["上个月 $50 有几笔", "How many $50 transactions last month?", "count", [last, chip("amount", "$50")], 1, [20]],
  ["上月收入几笔", "How many income transactions last month?", "count", [prev, income], 1, [24]],

  // (what was given back makes them cheaper, and is no third to share it by)
  ["上个月外食平均多少", "What was my average dining last month?", "average", [last, out], 3750, meals],
  ["本月外食平均多少", "Average dining this month?", "average", [now, out], 4750, [31, 32]],
  // (over whole months: this one is not over, and a month with none of it counts as nothing)
  ["平均每个月外食花了多少", "Average dining per month?", "average", [out], 4500, [11, ...meals]],
  ["买菜每个月多少", "How much on groceries per month?", "average", [food], 5500, [26]],
  ["本月外食和上月比", "Dining this month vs last month", "compare", [now, out, prev], 9500, [31, 32]],
  ["上月比本月外食少多少", "Dining last month compared to this month", "compare", [prev, now, out], 7500, meals],
  ["这个月买菜比上个月多多少", "Groceries this month compared with last month", "compare", [current, food, last], 4200, [33]],
  ["最大一笔外食", "Biggest dining purchase", "extreme", [out], 7000, [31]],
  ["哪个月外食花得最多", "Which month did I spend the most on dining?", "extreme", [out], 9500, [31, 32]],
  ["哪个月买菜最少", "Which month did I spend the least on groceries?", "extreme", [food], 11000, [26]],
  ["今年我在哪家店花得最多？", "Which merchant did I spend the most at this year?", "extreme", [chip("time", "今年", "this year")], 15200, [26, 33]],
  ["上个月有哪些外食", "Show dining last month", "list", [last, out], 7500, meals],
  ["有什么订阅", "Show subscriptions", "recurring", [sub], 1200, recurring],
  ["本月有哪些订阅", "Which subscriptions this month?", "list", [now, sub], 1200, [30]],
  ["外食趋势", "Dining over time", "trend", [out], 18500, dining],
  ["这几个月买菜趋势", "Groceries over time", "trend", [food], 15200, [26, 33]],
  ["月底会花多少", "How much will I spend by the end of the month?", "forecast", [], 30069, december],
  ["请问这个月会花多少钱？", "How much will I spend this month?", "forecast", [current], 30069, december],
  ["订阅一年多少钱", "How much are my subscriptions a year?", "yearly", [sub], 14400, recurring],
  ["Cloud Music 一年多少钱", "How much is Cloud Music a year?", "yearly", [music], 14400, recurring],
];

test("Ask understands at least forty distinct questions in each language, including mixed questions", async () => {
  const { store } = await fixture();
  const before = structuredClone(store.everything()), changes = store.changes;
  assert.ok(pairs.length >= 40);
  assert.equal(new Set(pairs.flatMap(([zh, en]) => [zh, en])).size, pairs.length * 2);
  for (const [zh, en, intent, chips, value, ids] of pairs) {
    for (const lang of ["zh", "en"] as const) {
      const question = lang === "zh" ? zh : en;
      const a = answer(store, question);
      assert.equal(a.intent, intent, question);
      assert.deepEqual(a.chips.map((c) => c.kind + ":" + c.text.toLowerCase()).sort(),
        chips.map((c) => c.kind + ":" + c[lang].toLowerCase()).sort(), question);
      assert.equal(a.results.length, 1, question);
      const figure = a.results[0]!;
      assert.equal(figure.currency, "CAD", question);
      assert.equal(figure.value, value, question);
      assert.deepEqual([...figure.ids].sort(), ids.map(idOf).sort(), question);
      assert.equal(figure.count, ids.length, question);
      if (["total", "list", "trend", "extreme"].includes(intent)) {
        const sum = txns(store).filter((t) => figure.ids.includes(t.id)).reduce((n, t) => n + t.amount, 0);
        assert.equal(a.income ? sum : -sum, value, question);
      }
    }
  }
  assert.equal(store.changes, changes);
  assert.deepEqual(store.everything(), before);
});

test("comparison baselines, charts, annual run rate and C69's forecast describe the numbers", async () => {
  const { store } = await fixture();
  const first = (question: string) => answer(store, question).results[0]!;
  assert.equal(first("本月外食和上月比").baseline, 7500);
  assert.equal(first("Dining last month compared to this month").baseline, 9500);
  assert.equal(first("Groceries this month compared with last month").baseline, 11000);
  assert.deepEqual(first("外食趋势").bars, [
    { label: "2026-10", value: 1500 }, { label: "2026-11", value: 7500 }, { label: "2026-12", value: 9500 },
  ]);
  assert.equal(first("Average dining per month?").months, 2);
  assert.equal(first("哪个月外食花得最多").label, "2026-12");
  assert.equal(first("今年我在哪家店花得最多？").label?.toLowerCase(), "costco");
  assert.equal(first("Cloud Music 一年多少钱").value, 12 * 1200);
  assert.equal(first("What does Cloud Music cost a year?").value, 12 * 1200);
  const forecast = insightsOf(store, today).find((item) => item.kind === "forecast");
  assert.ok(forecast);
  assert.equal(first("月底会花多少").value, forecast.amount);
  assert.deepEqual(ask("外食趋势", store, today), ask("外食趋势", store, today));
});

test("removing an individual chip changes only that condition", async () => {
  const { store } = await fixture();
  const [time] = answer(store, "How much did I spend last month?").chips;
  assert.equal(answer(store, time!.without).results[0]?.value, 43800);
  const a = answer(store, "上个月外食花了多少");
  for (const [kind, value] of [["category", 20100], ["time", 18500]] as const) {
    const chip = a.chips.find((c) => c.kind === kind)!;
    const next = answer(store, chip.without);
    assert.equal(next.intent, "total");
    assert.deepEqual(next.chips.map((c) => c.kind), [kind === "category" ? "time" : "category"]);
    assert.equal(next.results[0]?.value, value);
  }
});

test("category and merchant comparisons hold the period fixed and open the first side", async () => {
  const { store } = await fixture();
  for (const q of ["上个月外食和买菜比", "Dining vs groceries last month"]) {
    const a = answer(store, q);
    assert.equal(a.intent, "compare");
    assert.deepEqual(a.chips.map((c) => c.kind).sort(), ["category", "category", "time"]);
    const [f] = a.results;
    assert.deepEqual([f?.value, f?.baseline], [7500, 11000]);
    assert.deepEqual(f?.ids.slice().sort(), meals.map(idOf).sort());
    const other = answer(store, a.chips.find(c => c.kind === "category")!.without);
    assert.equal(other.intent, "total");
    assert.equal(other.results[0]?.value, 11000);
  }
  for (const q of ["上月 Moon Bowl 和 Cedar Grill 比", "Moon Bowl vs Cedar Grill last month"]) {
    const a = answer(store, q);
    assert.equal(a.intent, "compare");
    assert.deepEqual(a.chips.map((c) => c.kind).sort(), ["merchant", "merchant", "time"]);
    const [f] = a.results;
    assert.deepEqual([f?.value, f?.baseline], [4500, 3000]);
    assert.deepEqual(f?.ids.slice().sort(), [20, 23].map(idOf).sort());
  }
});

test("only the relevant split part, less refunds, with no moves, closed, excluded or future lines", async () => {
  const { store, account, line } = await fixture();
  account(idOf(3), "Harbour", "USD");
  account(idOf(4), "Retired", "CAD", true);
  account(idOf(5), "Hidden");
  assert.ok(setExcluded(store, idOf(5), true).ok);
  line(60, "11-01", "Harbour Cafe", -500, "dining", { account: idOf(3) });
  line(61, "11-03", "Closed Cafe", -75000, "dining", { account: idOf(4) });
  line(62, "11-09", "Hidden Cafe", -85000, "dining", { account: idOf(5) });
  line(63, "11-20", "Credit payment", -60000, "card-payment"); // (since the card's own first line: before it, it would be what was spent)
  line(64, "11-10", "Own transfer", -90000, "transfer");
  line(65, "11-12", "Pair out", -40000, "dining", { pair: idOf(66) });
  line(66, "11-12", "Pair in", 40000, "pay", { account: card, pair: idOf(65) });
  line(67, "11-13", "Market", -6200, "shopping", {
    splits: [{ amount: -5000, category: "groceries" }, { amount: -1200, category: "dining" }],
  });
  line(68, "12-31", "Future Cafe", -10000, "dining");
  const totals = (q: string) => answer(store, q).results.map((r) => [r.currency, r.value, [...r.ids].sort()]).sort();
  assert.deepEqual(totals("上个月外食花了多少"), [
    ["CAD", 8700, [...meals, 67].map(idOf).sort()], ["USD", 500, [idOf(60)]],
  ]);
  assert.deepEqual(totals("How much did I spend last month?"), [
    ["CAD", 26300, [20, 21, 22, 23, 25, 26, 67].map(idOf).sort()], ["USD", 500, [idOf(60)]],
  ]);
  assert.deepEqual(totals("上个月收入多少"), [["CAD", 230000, [idOf(24)]]]);
  assert.deepEqual(totals("本月外食花了多少"), [["CAD", 9500, [31, 32].map(idOf).sort()]]);
});

test("the evidence shows only matched split parts with their original signs", async () => {
  const { store, line } = await fixture();
  line(70, "11-10", "Cloud Market", -6200, "shopping", {
    splits: [{ amount: -5000, category: "groceries" }, { amount: -1200, category: "dining" }],
  });
  line(71, "11-14", "Cloud Market", 1000, "shopping", {
    splits: [{ amount: 800, category: "groceries" }, { amount: 200, category: "dining" }],
  });
  line(72, "11-15", "River Works", 60000, "pay", {
    splits: [{ amount: 50000, category: "pay" }, { amount: 10000, category: "interest" }],
  });
  const first = (q: string) => answer(store, q).results[0]!;
  const dining = first("上个月外食花了多少");
  assert.deepEqual(dining.parts, new Map([[idOf(70), -1200], [idOf(71), 200]]));
  assert.deepEqual(first("Dining last month vs this month").parts, dining.parts);
  assert.deepEqual(first("How much salary last month?").parts, new Map([[idOf(72), 50000]]));
  assert.equal(first("How much did I spend last month?").parts, undefined);
  const signed = txns(store).filter(t => dining.ids.includes(t.id)).map(t => dining.parts?.get(t.id) ?? t.amount);
  assert.equal(-signed.reduce((a, b) => a + b, 0), dining.value);
  assert.equal(dining.value, 8500);
});

test("‘make’ means income in a money question and keeps its ordinary meaning for purchases", async () => {
  const { store } = await fixture();
  const earned = answer(store, "How much did I make last month?");
  assert.equal(answer(store, "What was my income last month?").results[0]?.value, 230000);
  assert.equal(earned.income, true);
  assert.deepEqual(earned.chips.map((c) => c.text), ["last month"]);
  assert.equal(earned.results[0]?.value, 230000);
  const purchases = answer(store, "How many purchases did I make this month?");
  assert.equal(purchases.income, false);
  assert.equal(purchases.results[0]?.value, 5);
});

test("an unknown unit gets a clarification and unsupported questions cannot silently drop words", async () => {
  const { store } = await fixture();
  for (const q of ["11", "１１", "11 花了多少", "11买菜花了多少", "How much did I spend 11?"]) {
    assert.deepEqual(ask(q, store, today), { status: "ambiguous", number: "11" }, q);
  }
  for (const q of ["有哪些11月的流水", "Show November transactions"]) {
    assert.equal(answer(store, q).results[0]?.value, 20100, q);
  }
  for (const q of ["有哪些$11的流水", "Show $11 transactions"]) {
    assert.equal(answer(store, q).results[0]?.value, 1100, q);
  }
  assert.equal(ask("How much did I spend on dining 10 and 11?", store, today).status, "ambiguous");
  for (const q of ["", "下雨吗", "明天天气怎么样", "上个月外星花了多少", "外食多少卡路里", "上个月外食为什么下雨",
    "how much sleep did I get?", "how much dining in Atlantis?", "how many stars last month?",
    "what's the weather?", "spendington", "show me a film", "How much did I spend on income?",
    "How much will I spend on groceries by the end of the month?", "请问".repeat(46) + "上个月外食花了多少卡路里"]) {
    assert.equal(ask(q, store, today).status, "unknown", q);
  }
});

test("date-shaped or separate numbers cannot silently become an amount range or a single number", async () => {
  const { store } = await fixture();
  for (const q of ["11-12 花了多少", "How much did I spend in 2026-11?", "11 12 花了多少", "How much did I spend 11 12?"]) {
    assert.equal(ask(q, store, today).status, "unknown", q);
  }
  const range = answer(store, "Show $11-$12 transactions");
  assert.deepEqual(range.chips.map(c => [c.kind, c.text]), [["amount", "$11-$12"]]);
  assert.equal(range.results[0]?.value, 5900);
  assert.deepEqual(range.results[0]?.ids.slice().sort(), [10, 15, 22, 30, 34].map(idOf).sort());
  assert.equal(answer(store, "Show $10-$11 transactions").results[0]?.value, 1100);
});

test("a merchant named exactly like a filter cannot silently answer a different question", async () => {
  const { store, line } = await fixture();
  line(80, "10-15", "November", -4299, "shopping");
  line(81, "10-17", "Over 100", -349, "shopping");
  for (const q of ["How much did I spend at November?", "在November花了多少", "How much did I spend at Over 100?", "在 Over 100 花了多少"]) {
    assert.equal(ask(q, store, today).status, "unknown", q);
  }
  assert.deepEqual(answer(store, "How much did I spend at November Books?").results[0]?.ids, [idOf(12)]);
  assert.deepEqual(answer(store, "Over 100 Club 花了多少").results[0]?.ids, [idOf(13)]);
});

test("a missing charge history cannot produce a yearly price or month-end forecast", async () => {
  const { store } = await fixture();
  assert.deepEqual(answer(store, "How much is Costco a year?").results, []);
  const empty = await Store.open(await testVault(), new MemoryCache());
  assert.deepEqual(answer(empty, "月底会花多少").results, []);
  assert.deepEqual(answer(empty, "上个月外食花了多少").results, []);
});

test("only the closest three of what could be asked are offered for an unknown question", () => {
  const choices = ["上个月外食花了多少", "买菜趋势", "订阅一年多少钱", "上月 Costco 花了多少", "月底会花多少"];
  const near = closest("上月 Costco 花了多少啊", choices);
  assert.equal(near.length, 3);
  assert.equal(near[0], choices[3]);
  assert.ok(near.every((q) => choices.includes(q)));
  assert.equal(new Set(near).size, 3);
});

test("somebody who only ever pays is asked about by name: what they paid, and when; a shop's is still what was spent there", async () => {
  const { store, line } = await fixture();
  line(60, "11-20", "Cedar Grill", 900, "dining", { account: card }); // (a shop that gave something back is a shop)
  for (const [q, value] of [["how much did River Works pay me in November", 230000], ["11 月 River Works 给了我多少", 230000], ["River Works 11 月发了多少钱", 230000], ["how much money from River Works in November", 230000], ["Cedar Grill 11 月多少钱", 2100], ["how much did I pay Cedar Grill in November", 2100]] as const) {
    const a = answer(store, q);
    assert.deepEqual([a.income, a.results.map((r) => r.value)], [q.includes("River"), [value]], q);
  }
  for (const [q, on] of [["when did River Works pay me", "2026-12-01"], ["River Works 什么时候给的钱", "2026-12-01"], ["River Works 什么时候发给我的", "2026-12-01"], ["Late Lunch 什么时候付的", "2026-12-05"], ["when did I last pay Cedar Grill", "2026-11-03"]] as const) {
    const a = answer(store, q);
    assert.deepEqual([a.intent, a.results[0]!.on], ["latest", on], q);
  }
});
