/**
 * Asked in more of the words people use (asked.ts, feasts.ts, ask.ts): a festival by its name, the day with the most, how
 * often, what part of it all, whether it went up, the first time, how long it lasts, what there is to look at. Every
 * name, shop and amount here is invented (SEC-12).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { ask, closest, ideasOf, respelled, withoutRest, type AskFigure } from "../src/app/ask";
import { fillDemo } from "../src/app/demo";
import { feastAt, yearBefore } from "../src/app/feasts";
import { accounts, BOOK, groupOf, txns } from "../src/app/ledger";
import { openLedger } from "../src/app/relationships";
import { statementsDue } from "../src/app/statements";
import { unitOf } from "../src/app/when";
import { WAYS } from "../web/app/ui/ask-ways";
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

const demo = async (): Promise<Store> => { const store = await openLedger(await testVault(), new MemoryCache()); fillDemo(store, TODAY); return store; };
const told = (store: Store, q: string, today = TODAY) => { const a = ask(q, store, today); assert.ok(a.status === "told", `${q}: ${JSON.stringify(a)}`); return a.told; };

test("a part of a month, a long weekend, and the week before a festival", () => {
  for (const [q, want] of [
    ["十二月中旬", "2026-12-11..2026-12-20"], ["上旬", "2026-12-01..2026-12-10"], ["11 月下旬", "2026-11-21..2026-11-30"], ["上个月最后一周", "2026-11-24..2026-11-30"], ["十一月第一周", "2026-11-01..2026-11-07"], ["十月的第三个星期", "2026-10-15..2026-10-21"],
    ["first week of december", "2026-12-01..2026-12-07"], ["the last two weeks of november", "2026-11-17..2026-11-30"], ["mid-december", "2026-12-11..2026-12-20"], ["late november", "2026-11-21..2026-11-30"], ["the second half of october", "2026-10-16..2026-10-31"],
    // (B.C.'s, Saturday to Monday)
    ["上个长周末", "2026-10-10..2026-10-12"], ["last long weekend", "2026-10-10..2026-10-12"], ["family day", "2026-02-16..2026-02-16"], ["victoria day", "2026-05-18..2026-05-18"], ["bc day", "2026-08-03..2026-08-03"], ["labour day", "2026-09-07..2026-09-07"],
    ["圣诞节前一周", "2026-12-13..2026-12-19"], ["the week before christmas", "2026-12-13..2026-12-19"], ["the day after halloween", "2026-11-01..2026-11-01"], ["圣诞节那几天", "2026-12-20..2026-12-26"], ["半年来", "2026-07-01..2026-12-31"],
  ] as const) assert.equal(days(q), want, q);
  // (Victoria Day is the Monday before the 25th of May, whichever day that is)
  assert.deepEqual([2025, 2027, 2028].map((y) => feastAt(`victoria day ${y}`, "2029-01-01")!.when.from), ["2025-05-19", "2027-05-24", "2028-05-22"]);
  // (in the first days of a year 「今年夏天」 is the one that has been; 「明年」 has none)
  assert.equal(days("今年夏天", "2027-01-02"), "2026-06-01..2026-08-31");
  assert.equal(days("今年春节", "2027-01-02"), "2026-02-16..2026-02-23");
  // ("last Christmas" is not the one that is hardly over, whichever side of New Year it is asked on)
  for (const day of ["2026-12-31", "2027-01-02"]) assert.deepEqual([days("last christmas", day), days("this christmas", day)], ["2025-12-20..2025-12-26", "2026-12-20..2026-12-26"], day);
  // one that has not begun is none
  assert.equal(feastAt("下旬", "2026-12-15"), undefined);
  assert.equal(days("长周末", "2026-09-06"), "2026-09-05..2026-09-07");
  assert.equal(days("上个长周末", "2026-09-06"), "2026-08-01..2026-08-03");
});

test("the month that kept the most or the least is one of the whole months, and what was kept can stand beside the month before", async () => {
  const store = await demo(), each = [7, 8, 9, 10, 11].map((m) => ({ month: `2026-${String(m).padStart(2, "0")}`, value: figures(store, `${m} 月存了多少`)[0]!.value }));
  const [most] = figures(store, "哪个月存得最多"), [least] = figures(store, "which month did I save the least");
  assert.deepEqual([most!.label, most!.value], Object.values(each.reduce((a, b) => (b.value > a.value ? b : a))));
  assert.deepEqual([least!.label, least!.value], Object.values(each.reduce((a, b) => (b.value < a.value ? b : a))));
  assert.deepEqual(most!.bars.map((b) => b.label), each.map((e) => e.month));
  // the later of two months is told, with the earlier beside it
  for (const q of ["上个月比前一个月多存了多少", "did I save more than last month"]) { const [f] = figures(store, q); assert.deepEqual([f!.value, f!.baseline], [each[4]!.value, each[3]!.value], q); }
  // (what came in and what went out, by the verbs for them)
  for (const q of ["我 11 月赚了多少花了多少", "收入和支出 11 月"]) assert.equal(figures(store, q)[0]!.value, each[4]!.value, q);
  const [paid] = figures(store, "highest income month");
  assert.ok(paid!.extreme === "month" && paid!.bars.every((b) => b.value <= paid!.value));
});

test("how long until so much is put aside is at what a month keeps; a Chinese number is read as one", async () => {
  const store = await demo(), [each] = figures(store, "平均每个月存多少");
  for (const [q, amount] of [["再存多久能到一万", 1_000_000], ["存一万五要多久", 1_500_000], ["how long to save $10,000", 1_000_000], ["多久能存到 2000 块", 200_000]] as const) {
    const t = told(store, q);
    assert.ok(t.about === "saveup" && t.amount === amount && t.each === each!.value && t.months === each!.months, q);
  }
  // (a goal by its name is the goal's own answer)
  assert.equal(told(store, "什么时候能存到目标").about, "goals");
});

test("the days with nothing spent are the ones no line of spending is on, as far as the statements go", async () => {
  const store = await demo(), t = told(store, "这个月有几天没花钱"), kinds = new Set(figures(store, "这个月花了多少")[0]!.ids), busy = new Set(txns(store).filter((l) => kinds.has(l.id) && l.amount < 0).map((l) => l.posted));
  assert.ok(t.about === "quiet" && t.of === 31);
  assert.deepEqual(t.days, Array.from({ length: 31 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`).filter((d) => !busy.has(d)));
  const november = told(store, "no spend days in november");
  assert.ok(november.about === "quiet" && november.of === 30 && november.days.every((d) => d.startsWith("2026-11")));
});

test("which statements are missing and when the next can be had is what the home says", async () => {
  const store = await demo();
  for (const q of ["缺哪些账单", "账单日是哪天", "when is my next statement", "which statements are missing"]) {
    const t = told(store, q), due = statementsDue(store, TODAY);
    assert.ok(t.about === "statements", q);
    assert.deepEqual(t.items.map((i) => [i.account, i.last, i.missing, i.next?.ready]), due.map((s) => [s.account, s.last, s.missing.length, s.next?.ready]));
  }
});

test("a side nothing was paid to is nothing; a time the records do not have is not", async () => {
  const store = await book(...monthly(8, 12, "05", -2000, "NOODLE BAR", "dining"), ["2026-12-20", -900, "NOODLE BAR", "dining"]);
  const [f] = figures(store, "外卖和堂食哪个花得多");
  assert.deepEqual([f!.value, f!.baseline], [0, 10900]);
  // (the book begins in August: there is no Christmas before this one to set it against)
  assert.deepEqual(figures(store, "去年圣诞和今年圣诞哪个花得多"), []);
  // and where the records do have the month, a month with none of it is nothing
  const two = await book(...monthly(7, 12, "05", -2000, "NOODLE BAR", "dining"), ...monthly(7, 12, "09", -1000, "BUS PASS", "transport"), ["2026-12-20", -900, "PAPER LANTERN FILMS", "entertainment"]);
  assert.deepEqual(figures(two, "这个月娱乐比上个月花得多吗").map((x) => [x.value, x.baseline]), [[900, 0]]);
});

test("an amount that is about so much is a tenth to either side, and the answer says which", async () => {
  const store = await book(["2026-12-02", -4500, "A"], ["2026-12-03", -5500, "B"], ["2026-12-04", -4499, "C"], ["2026-12-05", -5501, "D"]);
  for (const q of ["50 块左右的有哪些", "anything around $50"]) {
    const a = ask(q, store, TODAY);
    assert.ok(a.status === "answer" && a.results[0]!.count === 2, q);
    assert.match(a.chips[0]!.text, /45.+55/);
  }
  assert.equal(figures(store, "exactly $45")[0]!.count, 1);
});

test("the account the most was spent from, a card that was paid off, and what was moved into savings", async () => {
  const store = await demo(), [most] = figures(store, "哪张卡花得最多"), ids = accounts(store).map((a) => a.id);
  assert.ok(most!.extreme === "account" && most!.bars.length === 3 && most!.bars.every((b) => ids.includes(b.account!) && b.value <= most!.value));
  assert.equal(most!.bars.reduce((n, b) => n + b.value, 0), figures(store, "一共花了多少")[0]!.value);
  for (const q of ["信用卡还了吗", "did I pay my credit card"]) { const [f] = figures(store, q); assert.deepEqual([f!.on, f!.value], ["2026-12-24", 99778], q); }
  const savings = accounts(store).find((a) => a.kind === "savings")!.id, moved = figures(store, "how much did I move to savings")[0]!, by = new Map(txns(store).map((l) => [l.id, l]));
  assert.ok(moved.count > 0 && moved.ids.every((id) => by.get(id)!.account === savings && by.get(id)!.amount > 0));
});

test("what there was when a past month ended, and what is to be paid in a month that is still to come", async () => {
  const store = await demo();
  for (const q of ["上个月我有多少钱", "how much did I have last month", "how much was I worth last month", "月初的时候我有多少钱"]) { const t = told(store, q); assert.ok(t.about === "have" && t.on === "2026-11-30", q); }
  const began = told(store, "年初的时候我有多少钱");
  assert.ok(began.about === "have" && began.on === "2025-12-31");
  const february = told(store, "二月份有什么要付的");
  assert.ok(february.about === "bills" && february.from === "2027-02-01" && february.to === "2027-02-28");
  assert.ok(february.ahead.flatMap((a) => a.items).every((d) => d.day >= february.from && d.day <= february.to) && february.ahead.length > 0);
});

test("a shop that is new is one there have been records for a season without", async () => {
  const store = await book(...monthly(6, 12, "05", -2000, "NOODLE BAR", "dining"), ["2026-07-08", -700, "OLD TEA ROOM", "dining"], ["2026-12-15", -900, "PAPER LANTERN CAFE", "dining"], ["2026-12-16", -1100, "PAPER LANTERN CAFE", "dining"], ["2026-12-20", -4000, "QUILL STUDIO", "shopping"]);
  const all = figures(store, "这个月去了哪些新店")[0]!;
  assert.deepEqual(all.lines!.map((l) => l.posted).sort(), ["2026-12-15", "2026-12-20"]);
  assert.equal(figures(store, "这个月去了哪些新餐厅")[0]!.count, 1);
  // (in the first season every shop would be new)
  assert.deepEqual(figures(store, "八月去了哪些新店", TODAY), []);
});

test("what no statement says is said so: what was bought in a shop; and no payment is ever said to be missing", async () => {
  const store = await demo();
  for (const q of ["水果花了多少", "how much did I spend on snacks"]) assert.equal(told(store, q).about, "inside", q);
  for (const q of ["有没有逾期", "is anything overdue"]) assert.equal(told(store, q).about, "card", q);
});

test("a word that is not understood is named, and left out only when the person says so; what is left is a question with an answer", async () => {
  const store = await demo();
  for (const [q, words, bare] of [
    ["这学期外食花了多少？", ["这学期"], "外食花了多少"], ["和小明吃饭花了多少", ["小明"], "吃饭花了多少"], ["这学期的外食一共多少", ["这学期"], "外食一共多少"], ["how much did I spend on groceries with Juno", ["Juno"], "how much did I spend on groceries"], ["买菜花得值不值", ["值不值"], "买菜花得"],
  ] as const) {
    assert.equal(ask(q, store, TODAY).status, "unknown", q);
    assert.deepEqual(withoutRest(q, store, TODAY), { words: [...words], question: bare }, q);
    assert.ok(ask(bare, store, TODAY).status !== "unknown", bare);
  }
  // nothing of it is left to ask, or nothing was strange in it
  for (const q of ["天气怎么样", "给爸妈转了多少钱", "how much is a typical dinner", "what is the meaning of life", "这个月花了多少", ""]) assert.equal(withoutRest(q, store, TODAY), null, q);
  // (only what is close to it is offered as close; what few of them have says more than what they all have)
  assert.deepEqual(closest("天气怎么样", ["这个月花了多少", "哪里可以省"], 0.28), []);
  const [zh, en] = [WAYS.map((w) => w[0]), WAYS.map((w) => w[1])];
  for (const [q, near] of [["给爸妈转了多少钱", "谁给我转过钱？"], ["信用卡还剩多少额度", "信用卡还了吗？"], ["这学期外食花了多少", "这个月外食花了多少？"]] as const) assert.equal(closest(q, zh)[0], near, q);
  for (const [q, near] of [["fixed vs variable costs", "What are my fixed costs?"], ["how much did I spend on grocries", "How much do I spend on groceries a month?"], ["wher did my mony go", "Where did my money go?"]] as const) assert.equal(closest(q, en)[0], near, q);
});

test("a slip in the spelling is offered put right, of a word it knows or of a shop's own name; and never taken for granted", async () => {
  const store = await demo();
  for (const [q, word, question] of [
    ["how much did I spend on grocries", "groceries", "how much did I spend on groceries"], ["my subscritpions", "subscriptions", "my subscriptions"], ["how much did I spend at Velvetspon", "Velvetspoon", "how much did I spend at Velvetspoon"], ["dining in Novmber", "November", "dining in November"],
  ] as const) {
    assert.equal(ask(q, store, TODAY).status, "unknown", q);
    assert.deepEqual(respelled(q, store, TODAY), { word, question }, q);
  }
  // another word altogether, two of them, or none that is strange
  for (const q of ["how much did I spend on dragons", "stock gains on bonds", "how much did I spend this month", "这学期花了多少"]) assert.equal(respelled(q, store, TODAY), null, q);
});

test("a month that is over, and the months that went over, are held to the budgets there are now", async () => {
  const store = await demo();
  for (const q of ["上个月超预算了吗", "did I go over budget last month"]) {
    const t = told(store, q);
    assert.ok(t.about === "budget" && t.month?.from === "2026-11-01" && t.budgets.length === 3, q);
    for (const b of t.budgets) {
      const [spent] = figures(store, `11 月${{ dining: "外食", groceries: "买菜", shopping: "购物" }[b.category]}花了多少`);
      assert.deepEqual([b.spent, b.left], [spent!.value, b.amount - spent!.value], b.category);
    }
  }
  for (const q of ["今年哪个月超预算了", "which months was I over budget"]) {
    const t = told(store, q);
    assert.ok(t.about === "overMonths" && t.of === 5, q);
    for (const month of ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]) {
      const then = told(store, `${Number(month.slice(5))} 月超预算了吗`), over = then.about === "budget" ? then.budgets.filter((b) => b.left < 0) : [];
      assert.equal(t.months.find((m) => m.month === month)?.by ?? 0, over.reduce((n, b) => n - b.left, 0), month);
    }
  }
});

test("what there is beside what there was is a balance, never a sum of spending; and what is drunk is no word to be left out", async () => {
  const store = await demo();
  for (const q of ["存款比上个月多了吗", "are my savings growing", "我的钱都在哪个账户"]) assert.equal(told(store, q).about, "have", q);
  const all = figures(store, "一共花了多少")[0]!.value;
  for (const q of ["喝的花了多少", "drinks spending", "穿的花了多少"]) { const a = ask(q, store, TODAY); assert.ok(a.status === "answer" && a.chips.length > 0 && (a.results[0]?.value ?? 0) < all, q); }
  assert.deepEqual([days("三个月前"), days("two years ago"), days("a week ago"), days("the weekend")], ["2026-09-01..2026-09-30", "2024-01-01..2024-12-31", "2026-12-21..2026-12-27", "2026-12-26..2026-12-27"]);
});

test("refunds are money that came back, and what is still to come is told as that", async () => {
  const store = await demo();
  for (const q of ["有哪些退款", "退了多少钱", "list my refunds", "how much was refunded", "上个月退款多少", "外食退款", "dining refunds"]) {
    const [back] = figures(store, q);
    assert.deepEqual([back!.value, back!.count, back!.lines!.map((l) => [l.posted, l.amount])], [1800, 1, [["2026-11-26", 1800]]], q);
  }
  for (const q of ["最近有没有退款", "any refunds this month", "买菜退了多少", "refunds from amazon"]) assert.deepEqual(figures(store, q), [], q);
  for (const q of ["上次退款是什么时候", "when was my last refund"]) { const [last] = figures(store, q); assert.deepEqual([last!.value, last!.on, last!.extreme], [1800, "2026-11-26", "line"], q); }
  for (const q of ["退款到了吗", "退款到账了吗", "还没退的钱", "did my refund come through", "退款什么时候到"]) assert.equal(told(store, q).about, "waiting", q);
  // (a benefit that is paid is no purchase given back)
  for (const q of ["GST 退了多少", "how much GST refund did I get"]) { const a = ask(q, store, TODAY); assert.ok(a.status === "answer" && a.income && !a.chips.some((c) => c.of), q); }
  for (const q of ["退税到了吗", "did my tax refund come"]) assert.notDeepEqual(ask(q, store, TODAY), ask("有哪些退款", store, TODAY), q);
});

test("amounts as they are typed in a hurry, presents before the day, and money that somebody gave", async () => {
  const store = await demo();
  for (const q of ["能存到三万吗", "能存到3w吗", "can I save 30k by the end of the year", "how long to save $30k"]) { const t = told(store, q); assert.ok(t.about === "saveup" && t.amount === 3_000_000, q); }
  assert.deepEqual(figures(store, "purchases over 1k")[0]!.count, figures(store, "超过一千的")[0]!.count);
  for (const q of ["圣诞礼物花了多少", "how much were my christmas gifts"]) assert.deepEqual(figures(store, q).map((f) => f.value), figures(store, "12 月礼物花了多少").map((f) => f.value), q);
  // (what somebody gave is never the sum of what was spent)
  for (const q of ["谁给了我多少", "给了我多少", "did anyone send me money"]) { const a = ask(q, store, TODAY); assert.ok(a.status === "answer" && a.income && a.results[0]!.value === 3560, q); }
  assert.deepEqual(figures(store, "公司给了我多少")[0]!.value, figures(store, "工资一共多少")[0]!.value);
  assert.deepEqual(withoutRest("爸妈给了我多少", store, TODAY), { words: ["爸妈"], question: "给了我多少" });
});

test("interest that was charged is not the interest an account earns, and the hour of a payment cannot be told", async () => {
  const store = await demo();
  for (const q of ["交了多少利息", "信用卡利息多少", "how much interest did I pay", "interest charges this year"]) { const a = ask(q, store, TODAY); assert.ok(a.status === "answer" && !a.income && !a.results.length && a.chips.some((c) => c.of === "interest"), q); }
  for (const q of ["赚了多少利息", "how much interest did I earn"]) { const a = ask(q, store, TODAY); assert.ok(a.status === "answer" && a.income && a.results[0]!.value === 1305, q); }
  for (const q of ["晚上花得多吗", "早上买咖啡花了多少", "how much do I spend at night"]) { const t = told(store, q); assert.ok(t.about === "inside" && t.hours, q); }
  for (const q of ["水果花了多少", "how much on snacks"]) { const t = told(store, q); assert.ok(t.about === "inside" && !t.hours, q); }
});

test("this festival beside the last one is two years', in the weeks after it too", async () => {
  for (const day of ["2026-12-31", "2027-01-01", "2027-01-20"]) {
    const store = await openLedger(await testVault(), new MemoryCache());
    fillDemo(store, day);
    for (const q of ["今年圣诞和去年圣诞哪个花得多", "this Christmas vs last Christmas"]) {
      const a = ask(q, store, day);
      assert.ok(a.status === "answer" && a.intent === "compare", `${day} ${q}`);
      assert.deepEqual(a.chips.filter((c) => c.kind === "time").map((c) => c.when!.from).sort(), ["2025-12-20", "2026-12-20"], `${day} ${q}`);
    }
  }
});

test("two months, each by its name, and where the difference is", async () => {
  const store = await demo(), [why] = figures(store, "为什么十月比九月花得多");
  assert.ok(why!.standing!.by > 0 && why!.moved!.length > 0);
  for (const q of ["十月比九月多花在哪", "why did I spend more in October than in September", "why was October higher than September", "where did I spend more in October than September"]) assert.deepEqual(figures(store, q)[0]!.standing, why!.standing, q);
  // (and where a month lies between them)
  for (const q of ["为什么十一月比九月花得多", "why was November higher than September"]) {
    const [f] = figures(store, q), of = (m: string): number => figures(store, `${m} 月花了多少`)[0]!.value;
    assert.deepEqual([f!.month, f!.then?.from, f!.standing!.by, f!.standing!.span], ["2026-11", "2026-09-01", of("11") - of("9"), "whole"], q);
    assert.equal(f!.moved!.reduce((n, m) => n + m.by, 0), f!.standing!.by, q);
  }
});

test("a month of last year, by itself and beside this year's, and as it is said in January", async () => {
  const store = await demo();
  for (const q of ["去年12月花了多少", "去年十二月花了多少", "how much did I spend in December last year", "last December spending"]) assert.deepEqual(figures(store, q).map((f) => [f.value, f.count]), [[7200, 1]], q);
  for (const q of ["去年12月和今年12月比", "去年十二月和今年十二月哪个花得多", "December this year vs last year", "last December vs this December"]) { const a = ask(q, store, TODAY); assert.ok(a.status === "answer" && a.intent === "compare" && a.chips.filter((c) => c.kind === "time").length === 2, q);
    // (only the card was there a year ago: the accounts the rent and a bit of cash came from are on neither side, and the card says so)
    assert.equal(a.results[0]!.apart, 2, q); }
  assert.equal(figures(store, "这个月和上个月比")[0]!.apart, undefined);
  const later = await openLedger(await testVault(), new MemoryCache());
  fillDemo(later, "2027-01-02");
  for (const q of ["去年12月花了多少", "上个月花了多少", "how much did I spend last December"]) { const a = ask(q, later, "2027-01-02"); assert.ok(a.status === "answer" && a.results[0]!.count > 20, q); }
  assert.deepEqual(ask("去年12月外食花了多少", later, "2027-01-02").status, "answer");
});

test("over several months an average is a month's, and a visit's only where that is said", async () => {
  const store = await demo(), [each] = figures(store, "平均每个月花多少");
  for (const q of ["最近三个月平均花多少", "average over the last 3 months", "今年平均花多少"]) { const [f] = figures(store, q); assert.ok(f!.months! >= 2 && Math.abs(f!.value - each!.value) < each!.value / 5, `${q} ${f!.value}`); }
  for (const q of ["今年外食平均每次多少", "average per visit to restaurants this year"]) { const [f] = figures(store, q); assert.ok(!f!.months && f!.times! > 20 && f!.value < 5000, q); }
});

test("than last month means this month beside it, in either order of the words", async () => {
  const store = await demo(), [is] = figures(store, "比上个月多花了多少");
  for (const q of ["how much more did I spend than last month", "did I spend more than last month", "how much less did I spend than last month", "how much more did I spend this month than last month"]) { const [f] = figures(store, q); assert.deepEqual([f!.value, f!.baseline], [is!.value, is!.baseline], q); }
  assert.equal(figures(store, "biggest 3 expenses")[0]!.top, 3);
  assert.deepEqual(figures(store, "movies this year")[0]!.value, figures(store, "今年看电影花了多少")[0]!.value);
  for (const q of ["what bills are coming next month", "下个月要交哪些钱"]) { const t = told(store, q); assert.ok(t.about === "bills" && t.from === "2027-01-01" && t.to === "2027-01-31", q); }
});
