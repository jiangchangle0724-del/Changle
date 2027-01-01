/**
 * Asked in more of the words people use (asked.ts, feasts.ts, ask.ts): a festival by its name, the day with the most, how
 * often, what part of it all, whether it went up, the first time, how long it lasts, what there is to look at. Every
 * name, shop and amount here is invented (SEC-12).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { ask, ideasOf, type AskFigure } from "../src/app/ask";
import { feastAt, yearBefore } from "../src/app/feasts";
import { BOOK, groupOf } from "../src/app/ledger";
import { unitOf } from "../src/app/when";
import { newId } from "../src/core/ids";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { testVault } from "./vaulthelp";

const TODAY = "2026-12-31", CARD = newId(), BANK = newId();
type Row = readonly [posted: string, amount: number, description: string, category?: string, more?: Record<string, unknown>];
async function book(...rows: Row[]): Promise<Store> {
  const store = await Store.open(await testVault(), new MemoryCache());
  for (const [id, kind, name] of [[CARD, "credit", "Pebble card"], [BANK, "chequing", "Pebble chequing"]] as const) assert.ok(store.add("account", BOOK, { id, kind, name, currency: "CAD" }).ok);
  for (const [posted, amount, description, category, more] of rows) assert.ok(store.add("txn", groupOf(CARD), { id: newId(), account: CARD, posted, amount, description, ...(category ? { category } : {}), ...more }).ok, description);
  return store;
}
const monthly = (from: number, to: number, day: string, amount: number, what: string, category: string): Row[] => Array.from({ length: to - from + 1 }, (_, i) => [`2026-${String(from + i).padStart(2, "0")}-${day}`, amount, what, category] as const);
const figures = (store: Store, q: string, today = TODAY): AskFigure[] => { const a = ask(q, store, today); assert.ok(a.status === "answer", `${q}: ${JSON.stringify(a)}`); return a.results; };
const days = (q: string, today = TODAY): string | undefined => { const f = feastAt(q, today); return f && f.length === q.length ? `${f.when.from}..${f.when.to}` : undefined; };

test("a festival or a season is the days people spend for it, the latest there has been when no year is said", () => {
  for (const [q, want] of [
    ["圣诞节", "2026-12-20..2026-12-26"], ["over christmas", "2026-12-20..2026-12-26"], ["去年圣诞节", "2025-12-20..2025-12-26"], ["christmas last year", "2025-12-20..2025-12-26"], ["the holidays", "2026-12-20..2027-01-01"], ["boxing day", "2026-12-26..2026-12-26"],
    // (Canada's Thanksgiving, with its weekend; and the long weekend that Black Friday begins)
    ["感恩节", "2026-10-10..2026-10-12"], ["thanksgiving", "2026-10-10..2026-10-12"], ["黑五", "2026-11-27..2026-11-30"], ["cyber monday", "2026-11-30..2026-11-30"], ["halloween", "2026-10-31..2026-10-31"],
    ["春节", "2026-02-16..2026-02-23"], ["中秋节", "2026-09-25..2026-09-25"], ["端午节", "2026-06-19..2026-06-19"], ["easter", "2026-04-03..2026-04-06"], ["母亲节", "2026-05-10..2026-05-10"], ["father's day", "2026-06-21..2026-06-21"],
    ["夏天", "2026-06-01..2026-08-31"], ["last summer", "2026-06-01..2026-08-31"], ["summer 2025", "2025-06-01..2025-08-31"], ["暑假", "2026-07-01..2026-08-31"], ["this winter", "2026-12-01..2027-02-28"], ["双十一", "2026-11-01..2026-11-11"],
  ] as const) assert.equal(days(q), want, q);
  // (before it has come, the one before it)
  assert.equal(days("圣诞节", "2026-12-10"), "2025-12-20..2025-12-26");
  assert.equal(days("the holidays", "2027-01-03"), "2026-12-20..2027-01-01");
  assert.equal(days("过年", "2027-02-08"), "2027-02-05..2027-02-12");
  for (const q of ["fall", "falling", "christmassy", "618"]) assert.equal(feastAt(q, TODAY), undefined, q);
  assert.ok(feastAt("fall spending", TODAY) && feastAt("last fall", TODAY));
});

test("the lunar festivals are on the days a calendar has them, but for two new years that begin within minutes of midnight", () => {
  const calendar = new Intl.DateTimeFormat("en-US-u-ca-chinese", { month: "numeric", day: "numeric", timeZone: "Asia/Shanghai" });
  const on = (day: string): string => calendar.format(new Date(`${day}T04:00:00Z`));
  for (let y = 2020; y < 2036; y++) {
    const [year, boats, moon] = ["春节", "端午节", "中秋节"].map((q) => feastAt(`${y} 年${q}`, "2036-12-31")!.when);
    const first = new Date(Date.parse(`${year!.from}T00:00:00Z`) + 864e5).toISOString().slice(0, 10);
    if (y !== 2027 && y !== 2030) assert.equal(on(first), "1/1", first);
    assert.equal(on(boats!.from), "5/5");
    assert.equal(on(moon!.from), "8/15");
  }
});

test("the same time a year before: a whole month, or as many days of one that is not over", () => {
  assert.deepEqual([yearBefore(unitOf("month", 1, TODAY), TODAY).from, yearBefore(unitOf("month", 1, TODAY), TODAY).to], ["2025-11-01", "2025-11-30"]);
  const now = yearBefore(unitOf("month", 0, "2026-12-15"), "2026-12-15");
  assert.deepEqual([now.from, now.to, now.unit], ["2025-12-01", "2025-12-15", undefined]);
});

test("a festival's spending is what went out on its days, and the answer knows which those are", async () => {
  const store = await book(["2026-12-19", -1000, "LUMENBROOK TOYS", "gifts"], ["2026-12-20", -2000, "LUMENBROOK TOYS", "gifts"], ["2026-12-26", -4000, "QUILLCRATE HOME", "shopping"], ["2026-12-27", -8000, "QUILLCRATE HOME", "shopping"], ["2025-12-24", -500, "LUMENBROOK TOYS", "gifts"]);
  for (const q of ["圣诞节花了多少", "how much did I spend over Christmas"]) {
    const a = ask(q, store, TODAY);
    assert.ok(a.status === "answer" && a.when?.named, q);
    assert.deepEqual([a.results.map((f) => f.value), a.when.from, a.when.to], [[6000], "2026-12-20", "2026-12-26"], q);
  }
  assert.deepEqual(figures(store, "去年圣诞节花了多少").map((f) => f.value), [500]);
  assert.deepEqual(figures(store, "Boxing Day 买了什么").map((f) => f.value), [4000]);
  assert.deepEqual(figures(store, "这个月比去年同期多花了多少").map((f) => [f.value, f.baseline]), [[15000, 500]]);
  assert.ok(ideasOf(store, TODAY).some((i) => i.idea === "christmas"));
  assert.ok(!ideasOf(store, "2027-02-01").some((i) => i.idea === "christmas"));
});

test("the day with the most, and the one with the least; of one month, or of one kind", async () => {
  const store = await book(["2026-11-03", -2000, "VELVETSPOON", "dining"], ["2026-11-03", -3500, "HAYBALE MARKET", "groceries"], ["2026-11-09", -4000, "VELVETSPOON", "dining"], ["2026-12-05", -9000, "QUILLCRATE HOME", "shopping"], ["2026-12-06", -700, "VELVETSPOON", "dining"]);
  const day = (q: string) => { const [f] = figures(store, q); return [f!.extreme, f!.label, f!.value, f!.count]; };
  for (const q of ["哪天花得最多", "花最多的一天是哪天", "which day did I spend the most", "biggest spending day"]) assert.deepEqual(day(q), ["day", "2026-12-05", 9000, 1], q);
  assert.deepEqual(day("上个月哪天花得最多"), ["day", "2026-11-03", 5500, 2]);
  assert.deepEqual(day("外食花得最多的一天"), ["day", "2026-11-09", 4000, 1]);
  assert.deepEqual(day("花最少的一天"), ["day", "2026-12-06", 700, 1]);
  assert.deepEqual(figures(store, "花得最多的一个月").map((f) => [f.extreme, f.label]), [["month", "2026-12"]]);
});

test("how often: the days between one time and the next; so many a month; and what was given back is no time of its own", async () => {
  const store = await book(...[1, 11, 21].map((d): Row => [`2026-11-${String(d).padStart(2, "0")}`, -1500, "VELVETSPOON", "dining"]), ["2026-11-21", -400, "VELVETSPOON", "dining"], ["2026-11-25", 300, "VELVETSPOON", "dining"], ["2026-10-02", -1000, "HAYBALE MARKET", "groceries"]);
  for (const q of ["多久去一次 Velvetspoon", "how often do I go to Velvetspoon"]) {
    const [f] = figures(store, q);
    assert.deepEqual([f!.every, f!.value, f!.on], [10, 4, "2026-11-21"], q);
  }
  // (one time by itself is no rhythm)
  assert.deepEqual(figures(store, "多久买一次菜").map((f) => [f.every, f.value]), [[undefined, 1]]);
  // (tenths of a time: four in two whole months)
  assert.deepEqual(figures(store, "一个月去几次 Velvetspoon").map((f) => [f.often, f.value, f.months]), [[true, 20, 2]]);
});

test("what part of it: of what went out in a month, or of what came in over the whole ones", async () => {
  const store = await book(...monthly(6, 12, "01", -150000, "MOONBURROW RENT", "housing"), ...monthly(6, 12, "15", 500000, "CLOUDPEBBLE PAY", "pay"), ...monthly(6, 12, "20", -50000, "HAYBALE MARKET", "groceries"));
  for (const q of ["房租占多少", "what percent of my spending is rent"]) { const [f] = figures(store, q); assert.deepEqual([f!.value, f!.whole, f!.ofIncome], [150000, 200000, undefined], q); }
  for (const q of ["房租占收入多少", "收入的百分之多少花在房租上", "what share of my income goes to rent", "how much of my income goes to rent"]) { const [f] = figures(store, q); assert.deepEqual([f!.value, f!.whole, f!.ofIncome], [6 * 150000, 6 * 500000, true], q); }
  // (of every kind, where none is named)
  const all = ask("支出占比", store, TODAY);
  assert.ok(all.status === "answer" && all.intent === "where");
});

test("whether it went up: what it was and is, and since when; what only varies is told month by month", async () => {
  const store = await book(...monthly(5, 9, "04", -999, "RUFFLECLOUD", "subscriptions"), ...monthly(10, 12, "04", -1299, "RUFFLECLOUD", "subscriptions"), ...monthly(5, 12, "09", -599, "BELLFERN MUSIC", "subscriptions"),
    ...monthly(5, 12, "01", -150000, "MOONBURROW RENT", "housing"), ...[4100, 5300, 3900, 6200, 4800, 5600, 4300, 6900].map((n, i): Row => [`2026-${String(5 + i).padStart(2, "0")}-12`, -n, "HAYBALE MARKET", "groceries"]));
  for (const q of ["哪些订阅涨价了", "did any subscription go up", "which subscriptions got more expensive"]) {
    const [f] = figures(store, q);
    assert.deepEqual([f!.rises!.map((r) => [r.merchant, r.from, r.to, r.on]), f!.steady!.length], [[["RUFFLECLOUD", 999, 1299, "2026-10-04"]], 2], q);
  }
  for (const q of ["房租涨了吗", "did my rent go up"]) assert.deepEqual(figures(store, q).map((f) => [f.rises, f.steady!.map((s) => s.amount)]), [[[], [150000]]], q);
  const food = ask("买菜涨了吗", store, TODAY);
  assert.ok(food.status === "answer" && food.intent === "trend");
  // (a pay that went up)
  const paid = await book(...monthly(5, 9, "15", 400000, "CLOUDPEBBLE PAY", "pay"), ...monthly(10, 12, "15", 430000, "CLOUDPEBBLE PAY", "pay"));
  const a = ask("工资涨了吗", paid, TODAY);
  assert.ok(a.status === "answer" && a.income);
  assert.deepEqual(a.results[0]!.rises!.map((r) => [r.from, r.to, r.on]), [[400000, 430000, "2026-10-15"]]);
});

test("the first time there is, and not the day something was given back", async () => {
  const store = await book(["2026-07-02", 500, "VELVETSPOON", "dining"], ["2026-07-09", -1500, "VELVETSPOON", "dining"], ["2026-09-01", -2500, "VELVETSPOON", "dining"]);
  for (const q of ["第一次去 Velvetspoon 是什么时候", "when was the first time I went to Velvetspoon"]) assert.deepEqual(figures(store, q).map((f) => [f.on, f.value]), [["2026-07-09", 1500]], q);
});

test("a weekend's day against a day between, without the rent", async () => {
  // (2026-11: nine days of weekend, twenty-one between; and the same lines in October)
  const store = await book(...monthly(8, 12, "02", -150000, "MOONBURROW RENT", "housing"), ["2026-11-07", -9000, "VELVETSPOON", "dining"], ["2026-11-08", -900, "VELVETSPOON", "dining"], ["2026-11-10", -4200, "HAYBALE MARKET", "groceries"]);
  for (const q of ["周末花得多还是平时多", "周末和工作日哪个花得多", "do I spend more on weekends"]) {
    const [f] = figures(store, q), a = ask(q, store, TODAY);
    assert.ok(a.status === "answer" && a.intent === "compare" && f!.week, q);
    // (August to November: 122 days, 36 of them at a weekend... each side over its own)
    assert.ok(f!.value > f!.baseline!, q);
    assert.equal(f!.count, 3, "the rent is not among them");
  }
});

test("how long it lasts, where to look first, and what there is to notice, each from what the book already says", async () => {
  const store = await book(...monthly(7, 12, "04", -999, "RUFFLECLOUD", "subscriptions"), ...monthly(7, 12, "20", -99001, "HAYBALE MARKET", "groceries"), ["2026-10-30", -1500, "MONTHLY ACCOUNT FEE", "fees"]);
  const told = (q: string) => { const a = ask(q, store, TODAY); assert.ok(a.status === "told", q); return a.told; };
  for (const q of ["哪里可以省", "how can I save money"]) {
    const t = told(q);
    assert.ok(t.about === "save", q);
    assert.deepEqual(t.sums.map((s) => [s.what, s.n, s.yearly]), [["subscriptions", 1, 999 * 12], ["fees", 1, 1500]], q);
  }
  // (with no balance it is the question of what there is)
  assert.equal(told("存款够用几个月").about, "have");
  assert.equal(told("有什么要注意的").about, "findings");
});

test("a shop by half of its name in two scripts, or by how it begins; two of them can be set against each other", async () => {
  const store = await book(["2026-12-03", -2000, "绒勺小馆 VELVETSPOON MEAL", "dining"], ["2026-12-04", -3000, "竹灯汤面 BAMBOOLIGHT NOODLES", "dining"], ["2026-12-05", -500, "OTTERBROOK HARDWARE RICHMOND", "shopping"]);
  for (const [q, value] of [["绒勺小馆花了多少", 2000], ["how much did I spend at Velvetspoon Meal", 2000], ["Otterbrook 花了多少", 500]] as const) assert.deepEqual(figures(store, q).map((f) => f.value), [value], q);
  assert.deepEqual(figures(store, "绒勺小馆和竹灯汤面哪个花得多").map((f) => [f.value, f.baseline]), [[2000, 3000]]);
});

test("money sent and received between people, cash, and what was paid in another currency", async () => {
  const store = await book(["2026-12-02", 3000, "INTERAC E-TRANSFER FROM MIRA FERNSBY"], ["2026-12-03", 1200, "INTERAC E-TRANSFER FROM JUNIPER FALLOW"], ["2026-12-04", -4500, "INTERAC E-TRANSFER TO MIRA FERNSBY"], ["2026-12-05", -6000, "ATM WITHDRAWAL 004412"], ["2026-12-06", -2700, "LUMENBROOK TOYS", "shopping", { foreign: { currency: "USD", amount: -2000 } }]);
  for (const q of ["谁给我转过钱", "who sent me money", "e-transfers received"]) { const a = ask(q, store, TODAY); assert.ok(a.status === "answer" && a.income, q); assert.deepEqual([a.results.map((f) => f.value), a.results[0]!.bars.length], [[4200], 2], q); }
  for (const [q, value] of [["一共转给别人多少钱", 4500], ["how much have I sent by e-transfer", 4500], ["取了多少现金", 6000], ["外币消费", 2700], ["foreign transactions", 2700]] as const) assert.deepEqual(figures(store, q).map((f) => f.value), [value], q);
});
