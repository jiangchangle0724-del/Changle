/**
 * The files Alipay and WeChat Pay export (src/core/walletfile.ts), read through the front door. Every one here is made
 * up, in the apps' columns and words (tests/walletsamples.ts, SEC-12).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "../src/app/importing";
import { kindOfCsv } from "../src/app/whose";
import { CATEGORIES, classify } from "../src/core/classify";
import { findDuplicates } from "../src/core/dedupe";
import type { ParsedStatement } from "../src/core/model";
import { decodeText } from "../src/core/text";
import { alipayFile, alipayText, wechatFile, wechatText, type Row } from "./walletsamples";
import { gbk } from "./workbook";

const HINTS = { currency: "CAD", today: "2026-12-24" };
const read = (bytes: Uint8Array): ParsedStatement => {
  const reading = readFile(bytes, HINTS);
  assert.ok(reading.is === "read", JSON.stringify(reading));
  assert.equal(reading.statements.length, 1);
  assert.equal(reading.layout, undefined, "there is no layout to ask about");
  return reading.statements[0]!;
};
const lines = ({ lines }: ParsedStatement): string[] => lines.map((l) => [l.posted, (l.amount / 100).toFixed(2), l.description, l.memo ?? "", l.trade ?? ""].join(" | "));
const BOOK = { categories: CATEGORIES, rules: [], aliases: [] };
const filed = ({ lines }: ParsedStatement): (string | null)[] => lines.map((line) => classify({ account: "a", ...line }, BOOK).category);

const DINNER: Row = { at: "2026-12-23 18:22:10", kind: "餐饮美食", who: "一碗半米粉", what: "到店消费", way: "支出", yuan: 18 };
const PHONE: Row = { at: "2026-12-22 09:30:00", kind: "充值缴费", who: "编造的电信", what: "话费充值", way: "支出", yuan: 25.5, by: "木星银行储蓄卡(1234)" };
const FRIEND: Row = { at: "2026-12-21 20:01:00", kind: "转账红包", who: "小满", what: "转账", way: "收入", yuan: 50 };

test("Alipay's file, in GB 18030: what went out and came in, by whom, filed as Alipay files it, and it adds up", () => {
  for (const bytes of [alipayFile([DINNER, PHONE, FRIEND]), new TextEncoder().encode(alipayText([DINNER, PHONE, FRIEND]))]) {
    const statement = read(bytes);
    assert.deepEqual(statement.account, { kind: "chequing", currency: "CNY", wallet: "alipay" });
    assert.deepEqual([statement.parser, statement.from, statement.to, statement.off, statement.unread], ["alipay-csv", "2026-12-01", "2026-12-24", 0, 0]);
    assert.deepEqual(lines(statement), ["2026-12-21 | 50.00 | 小满 | 转账 | 转账", "2026-12-22 | -25.50 | 编造的电信 | 话费充值 | 充值缴费", "2026-12-23 | -18.00 | 一碗半米粉 | 到店消费 | 餐饮美食"]);
    assert.deepEqual(filed(statement), [null, "utilities", "dining"]);
    assert.deepEqual(statement.lines.map((l) => l.ref), ["@2026-12-21 20:01 5000", "@2026-12-22 09:30 2550", "@2026-12-23 18:22 1800"]);
  }
});

test("what the person is called and which account it is are not kept", () => {
  const words = JSON.stringify(read(alipayFile([DINNER])));
  for (const word of ["编造\"", "invented@", "inv***", "2200140"]) assert.ok(!words.includes(word), word);
});

test("Alipay: paid back whole is neither spent nor come in; paid back in part lowers what it was spent on", () => {
  const order = "2026122022001400001234567890", closed: Row = { at: "2026-12-20 12:00:00", kind: "服饰装扮", who: "编造的衣服店", what: "毛衣", way: "不计收支", yuan: 199, state: "交易关闭", order };
  const back: Row = { ...closed, at: "2026-12-21 09:00:00", kind: "退款", what: "退款-毛衣", state: "退款成功", order: `${order}*987` };
  assert.deepEqual(lines(read(alipayFile([DINNER, back, closed]))), ["2026-12-23 | -18.00 | 一碗半米粉 | 到店消费 | 餐饮美食"]);
  // (its number says nothing of what it is for: the same shop, as much, and since closed)
  assert.deepEqual(lines(read(alipayFile([DINNER, { ...back, order: "1" }, closed]))).length, 1);
  // (what it is for is not in the file)
  assert.deepEqual(lines(read(alipayFile([DINNER, back]))), ["2026-12-21 | 199.00 | 编造的衣服店 | 退款-毛衣 | 退款", "2026-12-23 | -18.00 | 一碗半米粉 | 到店消费 | 餐饮美食"]);
  const bought: Row = { ...closed, way: "支出", state: "交易成功" }, part = read(alipayFile([{ ...back, yuan: 20 }, bought]));
  assert.deepEqual(lines(part), ["2026-12-20 | -199.00 | 编造的衣服店 | 毛衣 | 服饰装扮", "2026-12-21 | 20.00 | 编造的衣服店 | 退款-毛衣 | 服饰装扮"]);
  assert.deepEqual(filed(part), ["shopping", "shopping"]);
  assert.equal(part.off, 0);
});

test("Alipay: an order never paid is none, and money that only moves is a move", () => {
  const moves: Row[] = [
    { at: "2026-12-19 08:00:00", kind: "日用百货", who: "编造的小店", what: "没有付的订单", way: "不计收支", yuan: 66, state: "交易关闭" },
    { at: "2026-12-18 08:00:00", kind: "账户存取", who: "编造", what: "余额宝-自动转入", way: "不计收支", yuan: 300 },
    { at: "2026-12-17 08:00:00", kind: "账户存取", who: "木星银行", what: "提现-快速提现", way: "不计收支", yuan: 200 },
    { at: "2026-12-16 08:00:00", kind: "账户存取", who: "木星银行", what: "充值-普通充值", way: "不计收支", yuan: 100 },
    { at: "2026-12-15 08:00:00", kind: "信用借还", who: "花呗", what: "花呗自动还款-2026年12月账单", way: "不计收支", yuan: 512.3, state: "还款成功" },
    { at: "2026-12-14 08:00:00", kind: "投资理财", who: "编造的基金", what: "买入", way: "不计收支", yuan: 1000 },
    { at: "2026-12-13 08:00:00", kind: "其他", who: "编造的信用卡", what: "信用卡还款", way: "不计收支", yuan: 700 },
  ];
  const statement = read(alipayFile(moves));
  assert.deepEqual(lines(statement), [
    "2026-12-13 | -700.00 | 编造的信用卡 | 信用卡还款 | ", "2026-12-14 | -1000.00 | 编造的基金 | 买入 | 投资理财", "2026-12-15 | -512.30 | 花呗 | 花呗自动还款-2026年12月账单 | 信用借还",
    "2026-12-16 | 100.00 | 木星银行 | 充值-普通充值 | 账户存取", "2026-12-17 | -200.00 | 木星银行 | 提现-快速提现 | 账户存取",
  ]);
  const apart = new Set(CATEGORIES.filter((c) => c.kind === "transfer").map((c) => c.id));
  assert.ok(filed(statement).slice(1).every((id) => apart.has(id!)), JSON.stringify(filed(statement)));
  assert.equal(statement.off, 0, "none of it is in what the file says was spent");
});

test("WeChat Pay's workbook and its older CSV read the same, whether its times are words or Excel's days", () => {
  const rows: Row[] = [
    { at: "2026-12-22 16:48:07", kind: "商户消费", who: "云朵咖啡", what: "到店消费", way: "支出", yuan: 25.5 },
    { at: "2026-12-22 08:12:01", kind: "扫二维码付款", who: "地铁出行", what: "/", way: "支出", yuan: 2.4, state: "已转账" },
    { at: "2026-12-21 20:01:09", kind: "转账", who: "小满", what: "/", way: "收入", yuan: 50, state: "已存入零钱" },
    { at: "2026-12-20 10:00:00", kind: "微信红包", who: "/", what: "/", way: "收入", yuan: 8.88, state: "已存入零钱" },
    { at: "2026-12-19 10:00:00", kind: "零钱提现", who: "木星银行", what: "/", way: "/", yuan: 100, state: "提现已到账" },
    { at: "2026-12-18 10:00:00", kind: "转入零钱通-来自零钱", who: "/", what: "/", way: "/", yuan: 300 },
    { at: "2026-12-17 10:00:00", kind: "信用卡还款", who: "编造的卡", what: "/", way: "/", yuan: 700 },
  ];
  const said = [
    "2026-12-17 | -700.00 | 信用卡还款 | 编造的卡 | ", "2026-12-19 | -100.00 | 零钱提现 | 木星银行 | 账户存取", "2026-12-20 | 8.88 | 微信红包 |  | 红包", "2026-12-21 | 50.00 | 小满 | 转账 | ",
    "2026-12-22 | -2.40 | 地铁出行 | 扫二维码付款 | ", "2026-12-22 | -25.50 | 云朵咖啡 | 到店消费 | ",
  ];
  for (const bytes of [wechatFile(rows), wechatFile(rows, { asDays: true }), new TextEncoder().encode(wechatText(rows))]) {
    const statement = read(bytes);
    assert.deepEqual(statement.account, { kind: "chequing", currency: "CNY", wallet: "wechat" });
    assert.deepEqual([statement.parser, statement.from, statement.to, statement.off, statement.unread], ["wechat-csv", "2026-12-01", "2026-12-24", 0, 0]);
    assert.deepEqual(lines(statement), said);
    assert.deepEqual(filed(statement).slice(1), ["transfer", "other-income", null, "transport", "dining"]);
  }
});

test("WeChat Pay: paid back whole is neither, whoever it says it is from; in part, it lowers what was spent there", () => {
  const paid: Row = { at: "2026-12-20 12:00:00", kind: "商户消费", who: "云朵咖啡", what: "外卖", way: "支出", yuan: 30, state: "已全额退款" };
  const back: Row = { at: "2026-12-20 12:30:00", kind: "云朵咖啡-退款", who: "云朵咖啡", what: "外卖", way: "收入", yuan: 30, state: "已全额退款" };
  const other: Row = { ...paid, at: "2026-12-20 12:10:00", who: "编造的面馆" }, others: Row = { ...back, kind: "编造的面馆-退款", who: "/", what: "/" };
  const lunch: Row = { at: "2026-12-19 12:00:00", kind: "商户消费", who: "编造的面馆", what: "午饭", way: "支出", yuan: 22 };
  assert.deepEqual(lines(read(wechatFile([lunch, back, paid]))), ["2026-12-19 | -22.00 | 编造的面馆 | 午饭 | "]);
  assert.equal(lines(read(wechatFile([lunch, back, others, other, paid]))).length, 1, "two of the same price, each its own");
  assert.equal(lines(read(wechatFile([lunch, { ...back, kind: "商户消费-退款", who: "/" }, paid]))).length, 1, "a refund that names nobody");
  const part = read(wechatFile([{ ...back, yuan: 5 }, { ...paid, state: "已退款(￥5.00)" }]));
  assert.deepEqual(lines(part), ["2026-12-20 | -30.00 | 云朵咖啡 | 外卖 | ", "2026-12-20 | 5.00 | 云朵咖啡 | 云朵咖啡-退款 | "]);
  assert.deepEqual(filed(part), ["dining", "dining"]);
  // (a gift never opened comes back)
  const gift: Row = { at: "2026-12-10 12:00:00", kind: "微信红包", who: "发给小满", what: "/", way: "支出", yuan: 6.66, state: "已全额退款" };
  assert.equal(lines(read(wechatFile([lunch, gift, { ...gift, at: "2026-12-11 12:00:00", kind: "微信红包-退款", who: "/", way: "收入" }]))).length, 1);
});

test("how far what was read is from the totals in the file", () => {
  assert.equal(read(alipayFile([DINNER, FRIEND], { top: [DINNER, PHONE, FRIEND] })).off, 2550);
  assert.equal(read(wechatFile([DINNER], { top: [DINNER, FRIEND] })).off, 5000);
  const without = alipayText([DINNER]).split("\r\n").filter((line) => !/^(?:收入|支出)：/.test(line)).join("\r\n");
  assert.equal(read(gbk(without)).off, undefined, "a file that does not say has nothing to be checked against");
});

test("a row with a time and an amount that cannot be read is said, its numbers masked", () => {
  const text = alipayText([DINNER, PHONE]).replace(",25.50,", ",约二十五,").replace("木星银行储蓄卡(1234)", "木星银行 6200111122223333");
  const statement = read(gbk(text));
  assert.equal(statement.unread, 1);
  assert.match(statement.unreadWords![0]!, /编造的电信/);
  assert.ok(!statement.unreadWords![0]!.includes("6200111122223333"));
  assert.equal(statement.off, 2550);
});

test("two alike in one minute are two, known apart the same way from any file", () => {
  const ride: Row = { at: "2026-12-22 08:12:01", kind: "商户消费", who: "地铁出行", what: "乘车", way: "支出", yuan: 2.4 };
  assert.deepEqual(read(wechatFile([ride, { ...ride, at: "2026-12-22 08:12:40" }, { ...ride, at: "2026-12-22 08:30:00" }])).lines.map((l) => l.ref), ["@2026-12-22 08:12 240", "@2026-12-22 08:12 240 2", "@2026-12-22 08:30 240"]);
});

test("the same payment from a picture and from the file is one; a few minutes or whole hours apart is asked about; anything else is two", () => {
  const { lines: incoming } = read(alipayFile([DINNER])), held = (ref: string, posted = "2026-12-23") => [{ id: "h", posted, amount: -1800, description: "一碗半米粉", ref }, { id: "later", posted: "2026-12-24", amount: -1, description: "x" }];
  assert.deepEqual(findDuplicates(held("@2026-12-23 18:22 1800"), incoming).exact, [{ index: 0, held: "h", by: "ref" }]);
  for (const [ref, posted] of [["@2026-12-23 18:24 1800"], ["@2026-12-23 18:12 1800"], ["@2026-12-23 02:22 1800"], ["@2026-12-24 02:22 1800", "2026-12-24"]] as const) assert.deepEqual(findDuplicates(held(ref, posted), incoming).likely.map((d) => d.held), ["h"], ref);
  for (const ref of ["@2026-12-22 18:22 1800", "@2026-12-23 18:33 1800", "@2026-12-23 17:20 1800", "@2026-12-23 18:22 1800 2", "@2026-12-23 08:00 1800"]) assert.deepEqual(findDuplicates(held(ref), incoming).fresh, [0], ref);
});

test("a table with some of their words and not their columns is any bank's", () => {
  const table = "交易时间,摘要,收/支,金额,余额\n2026-10-02,编造的店,支出,12.50,987.50\n2026-10-03,工资,收入,1200.00,2187.50\n2026-10-14,编造的店,支出,84.31,2103.19\n";
  const reading = readFile(new TextEncoder().encode(table), { ...HINTS, currency: "CNY" });
  assert.ok(reading.is !== "read" || reading.statements[0]!.parser === "csv");
  assert.equal(kindOfCsv(read(wechatFile([DINNER, PHONE]))), "chequing", "and theirs is never a card's");
});

test("GB 18030 is taken only for what says something in Chinese; French in Windows-1252 stays French", () => {
  assert.equal(decodeText(gbk("交易时间,金额\n2026-12-22,25.50\n")), "交易时间,金额\n2026-12-22,25.50\n");
  const french = "Date,Libellé,Débit\n2026-10-02,ÉPICERIE ÉÉ À LA CÔTE,12.50\n2026-10-03,DÉPÔT PRÉAUTORISÉ,\n", latin = new Uint8Array([...french].map((c) => c.charCodeAt(0)));
  assert.equal(decodeText(latin), french);
});
