/** A shop's receipt, off a photograph of it (src/core/receipt.ts): whose, when, how much, paid how. Every shop, name and sum is invented (SEC-12). */
import assert from "node:assert/strict";
import test from "node:test";
import { cashThen, enter, heldAlready } from "../src/app/entry";
import { answer } from "../src/app/readerjob";
import { receiptOf, type Receipt } from "../src/core/receipt";
import type { Piece, Shot } from "../src/core/shots";
import { emptyBook } from "./triphelp";

/** A slip as a picture of it is read: a row of words, or words with an amount across from them; "# " before what is set large. `doubt`: read, but hardly. */
type Line = string | readonly [string, string];
function slip(lines: readonly Line[], day = "2026-12-30", doubt: readonly number[] = []): Shot {
  const pieces: Piece[] = [];
  let y = 0.06;
  lines.forEach((line, i) => {
    const [left, right] = typeof line === "string" ? [line] : line, large = left.startsWith("# "), text = large ? left.slice(2) : left, tall = large ? 0.075 : 0.042, sure = doubt.includes(i) ? 0.5 : 0.98;
    const wide = (said: string): number => [...said].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e80 ? 1 : 0.55), 0) * tall * 0.72;
    if (text) pieces.push({ x: right ? 0.08 : Math.max(0.04, 0.5 - wide(text) / 2), x1: right ? 0.08 + wide(text) : Math.min(0.96, 0.5 + wide(text) / 2), y, y1: y + tall, text, sure });
    if (right) pieces.push({ x: 0.92 - wide(right), x1: 0.92, y, y1: y + tall, text: right, sure });
    y += tall * 1.35;
  });
  return { pieces, height: y + 0.06, day };
}
const read = (lines: readonly Line[], day?: string, doubt?: readonly number[]): Omit<Receipt, "where"> | null => { const r = receiptOf(slip(lines, day, doubt)); if (!r) return null; const { where: _, ...rest } = r; return rest; };

test("a market's, paid in cash: what it came to is not what was handed over, and its own sums say so", () => {
  const lines: Line[] = ["# EMBERLEAF MARKET", "1234 MAPLE ST", "VANCOUVER BC V5K 0A1", "604-555-0142", "12/29/2026 16:42", ["APPLES", "3.20"], ["RICE 8KG", "12.99"], ["SUBTOTAL", "16.19"], ["GST", "0.81"], ["TOTAL", "$17.00"], ["CASH", "20.00"], ["CHANGE", "3.00"], "THANK YOU"];
  assert.deepEqual(read(lines), { who: "Emberleaf Market", day: "2026-12-29", total: 1700, currency: "CAD", paid: "cash" });
  const { where } = receiptOf(slip(lines))!;
  // (where that stands, so that it can be shown; and sure of it, since two other sums say the same)
  const row = slip(lines).pieces.find((p) => p.text === "$17.00")!;
  assert.ok(where!.y <= row.y + 0.005 && where!.y1 >= row.y1 - 0.01 && !where!.unsure, JSON.stringify({ where, row }));
});

test("at a table, by card, with a tip: the last total is what was paid, and the card's last four digits say whose", () => {
  assert.deepEqual(read(["BAMBOOLIGHT NOODLES", "88 Alder Way, Burnaby, BC", "Dec 27, 2026 7:15 PM", "Table 12", ["Noodles", "18.00"], ["Dumplings", "24.00"], ["Sub Total", "42.00"], ["GST 5%", "2.10"], ["Total", "44.10"], ["Tip", "7.90"], ["Total", "52.00"], "VISA ************4417", "APPROVED 00"]),
    { who: "Bamboolight Noodles", day: "2026-12-27", total: 5200, paid: "card", last4: "4417" });
});

test("in Chinese, with its English name under it; cash and what came back", () => {
  assert.deepEqual(read(["# 雾灯小馆", "FOGLAMP KITCHEN", "8888 No. 3 Rd, Richmond, BC", "2026-12-28 19:05", ["云吞面", "$16.00"], ["叉烧饭", "$42.00"], ["小计", "$58.00"], ["GST", "$2.90"], ["合计", "$60.90"], ["现金", "$70.00"], ["找零", "$9.10"]]),
    { who: "雾灯小馆 FOGLAMP KITCHEN", day: "2026-12-28", total: 6090, dollars: true, paid: "cash" });
  assert.deepEqual(read(["竹影便利", "日期 2026年12月20日", "合计：88元", "支付宝"]), { who: "竹影便利", day: "2026-12-20", total: 8800, currency: "CNY", paid: "alipay" });
});

test("a pump's, a till's last line set large with its amount under it, and letters read for figures", () => {
  assert.deepEqual(read(["LANTERN GAS #114", "29DEC2026 08:11", ["PUMP 4 REGULAR", "38.332L"], ["SALE", "$65.12"], "INTERAC CHEQUING", "CARD NUMBER: *******8890"]), { who: "Lantern Gas", day: "2026-12-29", total: 6512, dollars: true, paid: "card", last4: "8890" });
  assert.deepEqual(read(["SPROUTLAMP CAFE", "30/12/26", ["LATTE", "5.25"], ["T0TAL", ""], "# $5.51"]), { who: "Sproutlamp Cafe", day: "2026-12-30", total: 551, dollars: true });
  assert.equal(read(["SPROUTLAMP CAFE", ["SUBT0TAL", "10.00"], ["TAX", "0.50"], ["TOTAI", "10.50"]])!.total, 1050);
});

test("cash goes to the nearest five cents: what was paid is what was handed over, less the change; and in French", () => {
  assert.deepEqual(read(["MOSSGATE HARDWARE", "2026-12-30", ["SUBTOTAL", "45.55"], ["GST", "2.28"], ["TOTAL", "47.83"], ["ROUNDING", "0.02"], ["CASH", "50.00"], ["CHANGE", "2.15"]]), { who: "Mossgate Hardware", day: "2026-12-30", total: 4785, paid: "cash" });
  assert.deepEqual(read(["BOULANGERIE GIVRE", "Montréal, QC", "2026-12-28", ["SOUS-TOTAL", "10,00 $"], ["TPS", "0,50 $"], ["TVQ", "1,00 $"], ["TOTAL", "11,50 $"], ["COMPTANT", "20,00 $"], ["MONNAIE", "8,50 $"]]), { who: "Boulangerie Givre", day: "2026-12-28", total: 1150, currency: "CAD", paid: "cash" });
  assert.equal(read(["DUSKFOG COFFEE", ["LATTE", "5.25"], ["AMT DUE", "5.51"]])!.total, 551);
});

test("which money it is in: taxes that only Canada has, an address, or its sign; words that end like a country's do not say so", () => {
  const money = (...lines: Line[]): (string | boolean | undefined)[] => { const r = read(["DUSKFOG COFFEE", ...lines])!; return [r.currency, r.dollars]; };
  assert.deepEqual(money(["AMOUNT $12.00", ""], ["DISCOUNT $2.00", ""], ["BONUS $1.00", ""], ["MC $12.00", ""], ["TOTAL", "$12.00"]), [undefined, true]);
  assert.deepEqual(money(["ラーメン", "$18.00"], ["PST 7%", "$1.26"], ["TOTAL", "$20.16"]), ["CAD", undefined]);
  assert.deepEqual(money("VANCOUVER, B.C. V5K 0A1", ["TOTAL", "20.16"]), ["CAD", undefined]);
  assert.deepEqual(money(["ラーメン", "$18.00"], ["TOTAL", "$18.00"]), [undefined, true]);
  assert.deepEqual(money(["ラーメン", "1,200"], ["合計", "1,200"]), ["JPY", undefined]);
  assert.deepEqual(money(["合计", "¥ 20.00"]), ["CNY", undefined]);
  assert.deepEqual(money(["TOTAL", "US$ 20.00"]), ["USD", undefined]);
  assert.deepEqual(money(["TOTAL", "20.00"]), [undefined, undefined]);
});

test("one that does not say is in what cash was in around that day, where its sign allows; else in what is usual", async () => {
  const { store } = await emptyBook(), cash = (money: string, posted: string, amount: number): void => { assert.ok(enter(store, { by: { cash: money }, posted, amount, description: "Noodles", category: null, note: "" }, `Cash in ${money}`, "2026-12-30").ok); };
  cash("CNY", "2026-11-20", -5000);
  assert.deepEqual([cashThen(store, "2026-11-26", "CAD"), cashThen(store, "2026-11-26", "CAD", true), cashThen(store, "2026-12-26", "CAD")], ["CNY", "CAD", "CAD"]);
  cash("USD", "2026-11-25", -2000);
  assert.deepEqual([cashThen(store, "2026-11-26", "CAD", true), cashThen(store, "2026-11-19", "CAD"), cashThen(store, "2027-01-01", "CNY", true)], ["USD", "CNY", "CAD"]);
});

test("a day written in figures is the last it can be by the day of the picture", () => {
  const on = (said: string, day: string): string | undefined => read(["DUSKFOG COFFEE", said, ["TOTAL", "4.20"]], day)!.day;
  assert.deepEqual([on("01/02/27", "2027-01-02"), on("02/01/27", "2027-01-02"), on("12/11/26 9:02", "2026-12-30"), on("26-12-29", "2026-12-30"), on("31.12.2026", "2027-01-01"), on("DEC.31/26", "2027-01-01"), on("2031-05-05", "2026-12-30")],
    ["2027-01-02", "2027-01-02", "2026-12-11", "2026-12-29", "2026-12-31", "2026-12-31", undefined]);
});

test("money of other countries: its name where a receipt has one, whole amounts where it has no cents", () => {
  assert.deepEqual(read(["GULLPIER CHOWDER", "Seattle, WA 98101", "12/22/2026", ["TOTAL USD", "31.40"]]), { who: "Gullpier Chowder", day: "2026-12-22", total: 3140, currency: "USD" });
  assert.deepEqual(read(["こもれび麺", "2026/12/05", ["ラーメン", "¥1,080"], ["合計", "¥1,280"]]), { who: "こもれび麺", day: "2026-12-05", total: 1280, currency: "JPY" });
  assert.equal(receiptOf(slip(["DUSKFOG COFFEE", ["TOTAL", "4.20"]]), "USD")!.currency, undefined);
});

test("doubt is said where nothing else on it says the same; what is no receipt is none", () => {
  const lines: Line[] = ["DUSKFOG COFFEE", ["LATTE", "5.25"], ["TOTAL", "5.51"]];
  assert.equal(receiptOf(slip(lines, undefined, [2]))!.where!.unsure, true);
  assert.equal(receiptOf(slip(lines))!.where!.unsure, undefined);
  assert.equal(receiptOf(slip([...lines.slice(0, 2), ["SUBTOTAL", "5.25"], ["GST", "0.26"], ["TOTAL", "5.51"]], undefined, [4]))!.where!.unsure, undefined);
  for (const none of [["Chequing", "December 2026", ["Dec 2 QUILLCRATE", "45.20"], ["Dec 3 PAPERKITE", "12.00"]], ["Happy New Year", "2027"], []] as Line[][]) assert.equal(receiptOf(slip(none)), null);
});

test("asked of the readers' worker; and what is here already is not written down twice", async () => {
  const lines: Line[] = ["BAMBOOLIGHT NOODLES", "Dec 27, 2026", ["Total", "44.10"], ["Tip", "7.90"], ["Total", "52.00"], "VISA ************4417"];
  const said = answer({ op: "receipt", shot: slip(lines), usual: "CAD" });
  assert.ok(said.is === "receipt" && said.receipt?.total === 5200, JSON.stringify(said));
  assert.deepEqual(answer({ op: "receipt", shot: slip(["Happy New Year"]), usual: "CAD" }), { is: "receipt", receipt: null });
  const { store, put } = await emptyBook(), held = (amount: number, day: string, currency = "CAD"): string | undefined => heldAlready(store, { amount, currency, day })?.id;
  // (the card's line came two days later; one as much from the week before is another)
  put("2026-12-19", 5200, "DUSKFOG COFFEE VANCOUVER BC"); const it = put("2026-12-29", 5200, "BAMBOOLIGHT NOODLES BURNABY BC"); put("2027-01-02", 5200, "DUSKFOG COFFEE VANCOUVER BC");
  assert.deepEqual([held(5200, "2026-12-27"), held(5200, "2026-12-27", "USD"), held(5201, "2026-12-27"), held(5200, "2026-12-10")], [it, undefined, undefined, undefined]);
});
