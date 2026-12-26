/**
 * A payment app's bill read off pictures of it (src/core/shots.ts): from what is written where, to payments. Every
 * picture here is made up, as pieces of text at places (SEC-12); what finds them on a real one is tests/ocr.test.ts's.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { CATEGORIES, classify } from "../src/core/classify";
import { amountOf, dayInName, dayInside, dayTaken, missingOf, putRight, readShots, statementOf, whenOf, type Bill, type Piece, type Shot } from "../src/core/shots";

const DAY = "2026-12-24";
const at = (text: string, x: number, y: number, x1: number, tall = 0.05, sure = 1): Piece => ({ x, y, x1, y1: y + tall, text, sure });
type More = { kind?: string; state?: string; beside?: string; sure?: number };
/** One row of a list, its name at `y`: the name with the amount across from it, what it is filed under, the time, and what became of it. */
const row = (y: number, name: string, time: string, amount: string, { kind, state, beside, sure }: More = {}): Piece[] => {
  const low = kind ? 0.12 : 0.07;
  return [
    at(name, 0.17, y, 0.5), at(amount, 0.82, y, 0.96, 0.05, sure), ...(kind ? [at(kind, 0.17, y + 0.065, 0.28, 0.035)] : []), at(time, 0.17, y + low, 0.36, 0.035),
    ...(state ? [at(state, 0.17, y + low + 0.05, 0.36, 0.035)] : []), ...(beside ? [at(beside, 0.8, y + 0.065, 0.96, 0.035)] : []),
  ];
};
const shot = (pieces: Piece[], day = DAY): Shot => ({ pieces, height: 2.17, day });
const WECHAT = [at("账单", 0.45, 0.16, 0.55), at("全部账单", 0.04, 0.28, 0.2, 0.04), at("查找交易", 0.3, 0.28, 0.44, 0.04)];
const ALIPAY = [at("账单", 0.45, 0.16, 0.55), at("筛选", 0.88, 0.16, 0.96), ...["全部", "支出", "转账", "退款", "订单"].map((tab, i) => at(tab, 0.04 + i * 0.13, 0.28, 0.12 + i * 0.13, 0.04))];
const month = (y: number, name: string, sums: string): Piece[] => [at(name, 0.04, y, 0.3), at(sums, 0.04, y + 0.07, 0.6, 0.035)];
const only = (shots: Shot[]): Bill => {
  const read = readShots(shots);
  assert.ok(read.ok, JSON.stringify(read));
  assert.equal(read.bills.length, 1);
  return read.bills[0]!;
};
const paid = (bill: Bill): string[] => bill.paid.map((p) => `${p.posted} ${p.time} ${p.amount} ${p.name}`);

test("an amount as an app prints it, and the way it says it went", () => {
  for (const [text, fen, way] of [["-25.50", 2550, -1], ["+1,234.00", 123400, 1], ["¥12.00", 1200, 0], ["25.50元", 2550, 0], ["- 25.50", 2550, -1], ["－25.50", 2550, -1], ["-￥0.01", 1, -1], ["一25.50", 2550, -1], ["-1.234.56", 123456, -1]] as const)
    assert.deepEqual(amountOf(text), { fen, way }, text);
  for (const text of ["25", "-25.5", "12:30", "12-22", "3件", "-25.505", "2550", "支出 ¥25.50", ""]) assert.equal(amountOf(text), null, text);
});

test("a time as an app prints it: a day by its number, by how long ago, or by its name in English", () => {
  const said = { month: 12, day: 22, time: "16:48" };
  for (const text of ["12月22日 16:48", "12月22日16:48", "12-22 16:48", "12-2216:48", "Dec 22 16:48", "22 Dec 16:48", "Dec 22, 16:48", "12月22日 16：48"]) assert.deepEqual(whenOf(text), said, text);
  assert.deepEqual(whenOf("2025-12-22 16:48:05"), { year: 2025, ...said });
  assert.deepEqual(whenOf("2025年12月22日 16:48:05"), { year: 2025, ...said });
  assert.deepEqual([whenOf("今天 9:05"), whenOf("昨天 16:48"), whenOf("Yesterday 16:48")], [{ before: 0, time: "09:05" }, { before: 1, time: "16:48" }, { before: 1, time: "16:48" }]);
  for (const text of ["16:48", "支付时间", "24:10 12-22", "12月22日", "云朵咖啡 16:48", "25:10"]) assert.equal(whenOf(text), null, text);
});

test("a list with a time under each name: its payments, what came in, what each month came to, whose it is", () => {
  const bill = only([shot([...WECHAT, ...month(0.36, "2026年12月", "支出¥37.50 收入¥100.00"), ...row(0.6, "云朵咖啡", "12月22日 16:48", "-25.50"), ...row(0.8, "青禾生鲜", "12月21日 09:05", "-12.00"), ...row(1.0, "转账-来自小满", "12月20日 20:01", "+100.00")])]);
  assert.equal(bill.app, "wechat");
  assert.deepEqual(paid(bill), ["2026-12-20 20:01 10000 转账-来自小满", "2026-12-21 09:05 -1200 青禾生鲜", "2026-12-22 16:48 -2550 云朵咖啡"]);
  assert.deepEqual(bill.months, [{ month: "2026-12", out: 3750, in: 10000 }]);
  const { statement, where } = statementOf(bill);
  assert.deepEqual([statement.parser, statement.account, statement.from, statement.to, statement.unread, statement.warnings], ["wechat-shot", { kind: "chequing", currency: "CNY", wallet: "wechat" }, "2026-12-20", "2026-12-22", 0, []]);
  assert.deepEqual(statement.lines, [
    { posted: "2026-12-20", amount: 10000, description: "小满", memo: "转账", ref: "@2026-12-20 20:01 10000" },
    { posted: "2026-12-21", amount: -1200, description: "青禾生鲜", ref: "@2026-12-21 09:05 1200" },
    { posted: "2026-12-22", amount: -2550, description: "云朵咖啡", ref: "@2026-12-22 16:48 2550" },
  ]);
  // (where each stands, for showing that part of the picture)
  const stands = where.get("@2026-12-22 16:48 2550")!;
  assert.ok(stands.shot === 0 && stands.y > 0.5 && stands.y < 0.6 && stands.y1 > 0.7 && stands.y1 < 0.8, JSON.stringify(stands));
  assert.equal(missingOf(statement.months![0]!, statement.lines), null);
});

test("a list with the app's own kinds: they file its lines, and today and yesterday go by the day the picture was taken", () => {
  const bill = only([shot([...ALIPAY, ...month(0.36, "12月", "支出 ¥80.40 收入 ¥0.00"), ...row(0.6, "一碗半米粉", "今天 12:05", "-18.00", { kind: "餐饮美食" }), ...row(0.85, "地铁出行", "昨天 08:12", "-2.40", { kind: "交通出行" }), ...row(1.1, "松果超市", "12-02 19:30", "-60.00", { kind: "日用百货" })], "2026-12-20")]);
  assert.equal(bill.app, "alipay");
  assert.deepEqual(paid(bill), ["2026-12-02 19:30 -6000 松果超市", "2026-12-19 08:12 -240 地铁出行", "2026-12-20 12:05 -1800 一碗半米粉"]);
  assert.deepEqual(statementOf(bill).statement.lines.map((l) => l.trade), ["日用百货", "交通出行", "餐饮美食"]);
  // (a month with no year is the last such month there has been)
  assert.deepEqual(only([shot([...ALIPAY, ...month(0.36, "12月", "支出 ¥18.00"), ...row(0.6, "一碗半米粉", "12-30 12:05", "-18.00", { kind: "餐饮美食" })], "2027-01-03")]).months, [{ month: "2026-12", out: 1800 }]);
  assert.equal(only([shot([...ALIPAY, ...row(0.6, "一碗半米粉", "12-30 12:05", "-18.00", { kind: "餐饮美食" })], "2027-01-03")]).paid[0]!.posted, "2026-12-30");
});

test("the same pages in English", () => {
  const wechat = only([shot([at("Transactions", 0.4, 0.16, 0.6), at("All Transactions", 0.04, 0.28, 0.3, 0.04), ...month(0.36, "December 2026", "Expense ¥￥25.50  Income ￥0.00"), ...row(0.6, "云朵咖啡", "Dec 22 16:48", "-25.50"), ...row(0.8, "Mori Coffee", "Dec 21 09:05", "-12.00", { state: "Fully refunded" })])]);
  assert.deepEqual([wechat.app, paid(wechat), wechat.months, wechat.back], ["wechat", ["2026-12-22 16:48 -2550 云朵咖啡"], [{ month: "2026-12", out: 2550, in: 0 }], 1]);
  const alipay = only([shot([at("Bills", 0.45, 0.16, 0.55), at("All", 0.04, 0.28, 0.1, 0.04), at("Expenses", 0.15, 0.28, 0.32, 0.04), ...row(0.6, "云朵咖啡", "Today 08:48", "-25.50", { kind: "Dining" }), ...row(0.85, "青禾生鲜", "12-21 09:05", "-12.00", { kind: "Groceries" })])]);
  assert.deepEqual([alipay.app, paid(alipay), alipay.paid.map((p) => p.kind)], ["alipay", ["2026-12-21 09:05 -1200 青禾生鲜", "2026-12-24 08:48 -2550 云朵咖啡"], ["Groceries", "Dining"]]);
});

test("paid and paid back whole: neither is there, and it is said; paid back in part, both are", () => {
  const list = [
    ...row(0.5, "云朵咖啡-退款", "12月22日 17:00", "+25.50"), ...row(0.7, "云朵咖啡", "12月22日 16:48", "-25.50", { state: "已全额退款" }), ...row(0.95, "青禾生鲜-退款", "12月21日 10:00", "+3.00"),
    ...row(1.15, "青禾生鲜", "12月21日 09:05", "-12.00", { state: "已退款(￥3.00)" }), ...row(1.4, "小满书店", "12月20日 09:05", "-40.00", { state: "交易关闭" }),
  ];
  const bill = only([shot([...WECHAT, ...list])]);
  assert.deepEqual(paid(bill), ["2026-12-21 09:05 -1200 青禾生鲜", "2026-12-21 10:00 300 青禾生鲜-退款"]);
  assert.deepEqual([bill.back, bill.returned], [1, { "2026-12": 2550 }]);
  // (the app may count what was paid back, or not: either is right)
  const { lines } = statementOf(bill).statement;
  assert.deepEqual([3750, 1200, 5000, 1000].map((out) => missingOf({ month: "2026-12", out }, lines, bill.returned["2026-12"])), [null, null, 3800, -200]);
  // the other app says it beside the amount
  assert.deepEqual(paid(only([shot([...ALIPAY, ...row(0.6, "暖冬服饰", "12-20 11:00", "-99.00", { kind: "服饰装扮", beside: "退款成功" }), ...row(0.85, "桃桃家水果", "12-19 11:00", "-9.00", { kind: "餐饮美食" })])])), ["2026-12-19 11:00 -900 桃桃家水果", "2026-12-20 11:00 -9900 暖冬服饰"]);
});

test("money that only moves: within the app it is no line; to the person's bank and back it is a move, never spending", () => {
  const bill = only([shot([...WECHAT, ...row(0.5, "零钱提现", "12月22日 17:00", "500.00"), ...row(0.7, "转入零钱通-来自零钱", "12月22日 16:48", "300.00"), ...row(0.9, "零钱充值", "12月21日 10:00", "200.00"), ...row(1.1, "信用卡还款", "12月20日 10:00", "800.00"), ...row(1.3, "云朵咖啡", "12月19日 10:00", "-25.50")])]);
  const { statement, where } = statementOf(bill), book = { categories: CATEGORIES, rules: [], aliases: [] };
  assert.deepEqual(statement.lines.map((l) => [l.description, l.amount, classify({ account: "a", ...l }, book).category]), [
    ["云朵咖啡", -2550, "dining"], ["信用卡还款", -80000, null], ["零钱充值", 20000, "transfer"], ["零钱提现", -50000, "transfer"],
  ]);
  // (which way it went is not on the picture: to be looked at)
  assert.deepEqual([...where].filter(([, w]) => w.unsure).map(([ref]) => ref), ["@2026-12-20 10:00 80000", "@2026-12-21 10:00 20000", "@2026-12-22 17:00 50000"]);
  assert.deepEqual(statement.warnings, ["read-with-doubt"]);
  assert.equal(missingOf({ month: "2026-12", out: 2550 }, statement.lines), null);
  // what was bought on the app's own credit is in the list: paying that back is no spending of its own
  const credit = statementOf(only([shot([...ALIPAY, ...row(0.6, "花呗主动还款", "12-20 11:00", "99.00", { kind: "信用借还" }), ...row(0.85, "转账给小满", "12-19 11:00", "-9.00", { kind: "转账红包" })])])).statement.lines;
  assert.deepEqual(credit.map((l) => [l.description, classify({ account: "a", ...l }, book).category]), [["小满", null], ["花呗主动还款", "card-payment"]]);
});

test("a list scrolled past: a payment on two pictures is one, and what one edge cut is whole on the next", () => {
  const a = shot([...WECHAT, ...row(0.6, "云朵咖啡", "12月22日 16:48", "-25.50"), ...row(1.2, "地铁出行", "12月22日 08:12", "-2.40"), at("青禾生鲜", 0.17, 2.1, 0.5), at("-12.00", 0.82, 2.1, 0.96)]);
  // (under the bar that stays: the row's time alone, with a tab where its name would be)
  const b = shot([...WECHAT, at("12月22日 16:48", 0.17, 0.34, 0.36, 0.035), ...row(0.45, "地铁出行", "12月22日 08:12", "-2.40"), ...row(0.7, "青禾生鲜", "12月21日 09:05", "-12.00"), ...row(0.95, "地铁出行", "12月21日 08:12", "-2.40")]);
  for (const shots of [[a, b], [b, a]]) {
    const bill = only(shots);
    assert.deepEqual(paid(bill), ["2026-12-21 08:12 -240 地铁出行", "2026-12-21 09:05 -1200 青禾生鲜", "2026-12-22 08:12 -240 地铁出行", "2026-12-22 16:48 -2550 云朵咖啡"]);
    assert.deepEqual(bill.cut, []);
  }
  // one picture alone: what it cuts is said, and is no payment
  assert.deepEqual([paid(only([a])).length, only([a]).cut, only([b]).cut], [2, ["青禾生鲜 ¥12.00"], ["2026-12-22 16:48"]]);
  assert.equal(statementOf(only([a])).statement.unread, 1);
  // two alike in one minute are two when a single picture shows two, on however many pictures
  const twice = shot([...WECHAT, ...row(0.6, "自动贩卖机", "12月22日 16:48", "-3.00"), ...row(0.8, "自动贩卖机", "12月22日 16:48", "-3.00")]);
  assert.deepEqual(statementOf(only([twice, twice])).statement.lines.map((l) => l.ref), ["@2026-12-22 16:48 300", "@2026-12-22 16:48 300 2"]);
  // (the surer reading of the two is the one kept, whichever comes first; and a name cut short gives way to the whole one)
  const poor = shot([...WECHAT, ...row(0.6, "云朵咖…", "12月22日 16:48", "-25.50", { sure: 0.5 })]), good = shot([...WECHAT, ...row(0.6, "云朵咖啡", "12月22日 16:48", "-25.50")]);
  for (const shots of [[poor, good], [good, poor]]) assert.deepEqual([paid(only(shots)), only(shots).paid[0]!.unsure], [["2026-12-22 16:48 -2550 云朵咖啡"], undefined]);
});

test("a name found as one line with its amount is two again", () => {
  assert.deepEqual(paid(only([shot([...WECHAT, at("好邻居大药房连锁有限公司第12分店 -1,025.50", 0.17, 0.6, 0.96), at("12月22日 16:48", 0.17, 0.67, 0.36, 0.035)])])), ["2026-12-22 16:48 -102550 好邻居大药房连锁有限公司第12分店"]);
});

test("the page of one payment: what it came to, whom it was to, and when", () => {
  const wechat = [at("云朵咖啡", 0.4, 0.4, 0.6), at("-25.50", 0.35, 0.5, 0.65, 0.1), at("当前状态", 0.05, 0.8, 0.2, 0.04), at("支付成功", 0.3, 0.8, 0.45, 0.04), at("支付时间", 0.05, 0.9, 0.2, 0.04), at("2026年12月22日 16:48:07", 0.3, 0.9, 0.7, 0.04), at("商户全称", 0.05, 1, 0.2, 0.04), at("杭州云朵餐饮管理有限公司", 0.3, 1, 0.8, 0.04), at("交易单号", 0.05, 1.1, 0.2, 0.04)];
  assert.deepEqual([only([shot(wechat)]).app, paid(only([shot(wechat)]))], ["wechat", ["2026-12-22 16:48 -2550 云朵咖啡"]]);
  const alipay = [at("一碗半米粉", 0.4, 0.4, 0.6), at("-18.00", 0.35, 0.5, 0.65, 0.1), at("交易成功", 0.42, 0.62, 0.58, 0.04), at("支付时间", 0.05, 0.8, 0.2, 0.04), at("2026-12-20 12:05:31", 0.6, 0.8, 0.95, 0.04), at("订单号", 0.05, 0.9, 0.18, 0.04), at("账单分类", 0.05, 1, 0.2, 0.04), at("餐饮美食", 0.8, 1, 0.95, 0.04)];
  // (the same payment on its own page and in the list is one)
  const list = shot([...ALIPAY, ...row(0.6, "一碗半米粉", "12-20 12:05", "-18.00", { kind: "餐饮美食" })]);
  assert.deepEqual(statementOf(only([shot(alipay), list])).statement.lines, [{ posted: "2026-12-20", amount: -1800, description: "一碗半米粉", trade: "餐饮美食", ref: "@2026-12-20 12:05 1800" }]);
});

test("two apps' pictures chosen together are two bills; what is neither's is no bill, and one with no whole payment says so", () => {
  const read = readShots([shot([...WECHAT, ...row(0.6, "云朵咖啡", "12月22日 16:48", "-25.50")]), shot([...ALIPAY, ...row(0.6, "一碗半米粉", "12-20 12:05", "-18.00", { kind: "餐饮美食" })])]);
  assert.deepEqual(read.ok && read.bills.map((b) => [b.app, b.paid.length]), [["alipay", 1], ["wechat", 1]]);
  assert.deepEqual(readShots([shot([at("今天天气不错", 0.2, 0.4, 0.8), at("25.50", 0.4, 0.9, 0.6)])]), { ok: false, why: "not-a-bill" });
  assert.deepEqual(readShots([]), { ok: false, why: "not-a-bill" });
  assert.deepEqual(readShots([shot([...WECHAT, at("12月22日 16:48", 0.17, 0.5, 0.36, 0.035)])]), { ok: false, why: "no-lines" });
});

test("a day that has not come is no payment's; numbers in a name are masked", () => {
  assert.deepEqual(only([shot([...WECHAT, ...row(0.6, "云朵咖啡", "2026年12月30日 16:48", "-25.50"), ...row(0.8, "手机充值-13900000021", "12月21日 09:05", "-50.00")])]).cut, ["16:48 云朵咖啡 ¥25.50"]);
  assert.ok(!/139000/.test(JSON.stringify(statementOf(only([shot([...WECHAT, ...row(0.8, "手机充值-13900000021", "12月21日 09:05", "-50.00")])])))));
});

test("a line put right: it keeps its place, its minute and its picture, is known by what it is now, and is in doubt no more", () => {
  const first = statementOf(only([shot([...WECHAT, ...row(0.6, "云朵咖啡", "12月22日 16:48", "-25.50", { sure: 0.5 }), ...row(0.8, "青禾生鲜", "12月21日 09:05", "-12.00")])]));
  assert.deepEqual([first.statement.warnings, first.where.get("@2026-12-22 16:48 2550")!.unsure], [["read-with-doubt"], true]);
  const right = putRight(first, 1, { posted: "2026-12-23", amount: -2650, description: "云朵咖啡馆" });
  assert.deepEqual(right.statement.lines[1], { posted: "2026-12-23", amount: -2650, description: "云朵咖啡馆", ref: "@2026-12-23 16:48 2650" });
  assert.deepEqual([right.statement.lines[0], right.statement.from, right.statement.to, right.statement.warnings], [first.statement.lines[0], "2026-12-21", "2026-12-23", []]);
  assert.deepEqual([right.where.get("@2026-12-23 16:48 2650")!.shot, right.where.get("@2026-12-23 16:48 2650")!.unsure, right.where.has("@2026-12-22 16:48 2550")], [0, undefined, false]);
  // (nothing of the reading before it has changed)
  assert.equal(first.statement.lines[1]!.amount, -2550);
  // two that become alike are still two
  const alike = putRight({ statement: { ...first.statement, lines: [{ posted: DAY, amount: -100, description: "a", ref: `@${DAY} 09:05 100` }, { posted: DAY, amount: -200, description: "b", ref: `@${DAY} 09:05 200` }] }, where: new Map() }, 1, { posted: DAY, amount: -100, description: "b" });
  assert.deepEqual(alike.statement.lines.map((l) => l.ref), [`@${DAY} 09:05 100`, `@${DAY} 09:05 100 2`]);
});

test("the day a picture was taken: what its name says, what is written in it, when the file changed, and never a day to come", () => {
  for (const [name, day] of [["Screenshot_20261222-164805.png", "2026-12-22"], ["截屏2026-12-22 16.48.05.png", "2026-12-22"], ["Screenshot_2026-12-22-16-48-05-123_com.example.jpg", "2026-12-22"], ["IMG_0123.PNG", null], ["mmexport1766400000000.jpg", null], ["20269999.png", null]] as const) assert.equal(dayInName(name), day, name);
  const bytes = (text: string): Uint8Array => new Uint8Array([0, 255, ...new TextEncoder().encode(text), 0]);
  assert.deepEqual([dayInside(bytes("Exif 2026:12:21 09:05:00")), dayInside(bytes("<photoshop:DateCreated>2026-12-20T09:05:00</photoshop:DateCreated>")), dayInside(bytes('xmp:CreateDate="2026-12-19T09:05:00"')), dayInside(bytes("nothing"))], ["2026-12-21", "2026-12-20", "2026-12-19", null]);
  const dayAt = (time: number): string => new Date(time).toISOString().slice(0, 10), changed = Date.UTC(2026, 11, 18);
  assert.equal(dayTaken({ name: "a 2026-12-22.png", lastModified: changed, bytes: bytes("2026:12:21 09:05:00") }, DAY, dayAt), "2026-12-22");
  assert.equal(dayTaken({ name: "a.png", lastModified: changed, bytes: bytes("2026:12:21 09:05:00") }, DAY, dayAt), "2026-12-21");
  assert.equal(dayTaken({ name: "a.png", lastModified: changed, bytes: bytes("") }, DAY, dayAt), "2026-12-18");
  assert.equal(dayTaken({ name: "a 2027-01-02.png", bytes: bytes("") }, DAY, dayAt), DAY);
});
