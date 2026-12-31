/**
 * The statement Alipay and WeChat Pay make for others to see, a PDF (src/core/walletpdf.ts): chosen as easily as the file
 * for one's own books, and refused until 31 December 2026. Its table is ruled, its columns so narrow that most cells take
 * two or three lines. Everything here is invented (SEC-12): what is known of it is what its columns are called.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFile, readPages } from "../src/app/importing";
import type { PdfPage, PdfRun } from "../src/core/pdftext";
import { rowsOf } from "../src/core/walletpdf";
import { dice } from "./seeded";

const WECHAT = ["交易单号", "交易时间", "交易类型", "收/支/其他", "交易方式", "金额(元)", "交易对方", "商户单号"], ALIPAY = ["收/支", "交易对方", "商品说明", "收/付款方式", "金额", "交易订单号", "商家订单号", "交易时间"];
/** How a table is set: the size of its type, the room in a cell, how far apart its lines are, where in a cell its lines stand, and whether a cell parts words. */
type Set = { h: number; pad: number; lead: number; top: boolean; middle: boolean; anywhere: boolean; letters: boolean; again: boolean; wide: readonly number[] };
const PLAIN: Set = { h: 8, pad: 3, lead: 11, top: false, middle: true, anywhere: true, letters: false, again: true, wide: [64, 44, 44, 34, 50, 44, 52, 62] };
const width = (text: string, h: number): number => [...text].reduce((sum, c) => sum + (/[\u2e80-\uffff]/.test(c) ? 1 : /\d/.test(c) ? 0.5 : /[A-Z]/.test(c) ? 0.66 : /[ .,:;/()-]/.test(c) ? 0.28 : 0.5), 0) * h;

/** Pages with such a table, under what stands over it and with a note after it. */
function pagesOf(app: "微信" | "支付宝", names: readonly string[], rows: readonly (readonly string[])[], set: Set = PLAIN): PdfPage[] {
  const { h, pad, lead, wide } = set, pages: PdfPage[] = [], edges = wide.reduce<number[]>((x, w) => [...x, x.at(-1)! + w + pad * 2], [30]);
  let runs: PdfRun[] = [], y = 40;
  const put = (text: string, x: number, at: number, size = h): void => {
    if (!set.letters) return void runs.push({ text, x, y: at, w: width(text, size), h: size });
    for (const c of text) { if (c !== " ") runs.push({ text: c, x, y: at, w: width(c, size), h: size }); x += width(c, size); }
  };
  const lines = (text: string, w: number): string[] => {
    const all: string[] = [];
    let line = "";
    for (const c of text) {
      if (line && width(line + c, h) > w + 0.01) { const at = set.anywhere ? -1 : line.lastIndexOf(" "); all.push(at > 0 ? line.slice(0, at) : line.trimEnd()); line = at > 0 ? line.slice(at + 1) + c : c.trim(); }
      else line += c;
    }
    return [...all, line].filter((part) => part !== "");
  };
  const row = (texts: readonly string[]) => {
    const cells = texts.map((text, i) => lines(text, wide[i]!)), tall = Math.max(1, ...cells.map((cell) => cell.length)) * lead;
    return { tall: tall + pad * 2, draw: () => cells.forEach((cell, i) => cell.forEach((line, n) => put(line, edges[i]! + pad + (set.middle ? (wide[i]! - width(line, h)) / 2 : 0), y + pad + (set.top ? 0 : (tall - cell.length * lead) / 2) + (n + 0.75) * lead))) };
  };
  const open = (): void => { runs = []; pages.push({ width: 595, height: 842, runs }); y = 40; }, head = row(names);
  open();
  put(`${app}交易流水证明`, 200, y, 15);
  put(`兹证明：样例(证件号码：***)，在其${app}账号 sample 中的交易明细信息如下：`, 30, y + 26);
  put("交易时间段：2026-12-01 00:00:00 至 2026-12-31 23:59:59", 30, y + 42);
  y += 60;
  head.draw(), y += head.tall;
  for (const one of rows) {
    const { tall, draw } = row(one);
    if (y + tall > 780) { put(`第 ${pages.length} 页`, 280, 822); open(); if (set.again) head.draw(), y += head.tall; }
    draw(), y += tall;
  }
  put("说明：1. 本证明仅供参考，不作其他用途，如有疑问请联系客服核实相关交易信息。", 30, y + 12);
  return pages;
}
const read = (pages: PdfPage[]) => { const got = readPages(pages, { currency: "CAD", today: "2027-01-02" }); assert.ok(got.is === "read", JSON.stringify(got)); return got.statements[0]!; };
const said = (pages: PdfPage[]) => read(pages).lines.map((line) => [line.posted, line.amount, line.description, line.ref]);

const MOVES = [
  ["2026-12-01 08:12:33", "商户消费", "支出", "零钱", "18.50", "雾角咖啡"], ["2026-12-02 19:40:02", "转账", "收入", "/", "200.00", "米拉"], ["2026-12-03 12:05:51", "扫二维码付款", "支出", "零钱通", "35.00", "苔石小馆"],
  ["2026-12-05 10:00:00", "零钱提现", "其他", "模型银行(4417)", "500.00", "模型银行(4417)"], ["2026-12-06 21:15:27", "雾角咖啡-退款", "收入", "/", "18.50", "雾角咖啡"], ["2026-12-09 18:22:10", "商户消费", "支出", "模型银行(4417)", "1268.00", "月窝电器专营店"],
] as const;
const order = (n: number): string => `4200002026${String(n).padStart(18, "0")}`;
const wechat = MOVES.map(([time, type, way, by, amount, who], i) => [order(i + 1), time, type, way, by, amount, who, way === "支出" ? `100005${String(i + 1).padStart(20, "0")}` : "/"]);
const alipay = MOVES.map(([time, type, way, , amount, who], i) => [way === "其他" ? "不计收支" : way, who, type.endsWith("退款") ? `退款-${who}订单` : `${who}订单`, way === "支出" ? "余额宝" : "", amount, type.endsWith("退款") ? `${order(1)}_1` : order(i + 1), `100005${String(i + 1).padStart(20, "0")}`, time]);
const WANT = [["2026-12-02", 20_000, "米拉"], ["2026-12-03", -3_500, "苔石小馆"], ["2026-12-05", -50_000], ["2026-12-09", -126_800, "月窝电器专营店"]];

test("the PDF of either app is read as a statement of its payments: which way, when and with whom, what was paid back whole left out", () => {
  for (const [app, names, rows] of [["微信", WECHAT, wechat], ["支付宝", ALIPAY, alipay]] as const) {
    const wide = app === "微信" ? PLAIN.wide : [34, 52, 62, 44, 40, 64, 64, 44], statement = read(pagesOf(app, names, rows, { ...PLAIN, wide }));
    assert.deepEqual(statement.lines.map((line, i) => [line.posted, line.amount, line.description].slice(0, WANT[i]!.length)), WANT, app);
    assert.deepEqual([statement.account.wallet, statement.account.currency, statement.from, statement.to, statement.unread], [app === "微信" ? "wechat" : "alipay", "CNY", "2026-12-01", "2026-12-31", 0]);
    // money put by or taken out only moves
    assert.equal(statement.lines[2]!.trade, "账户存取");
  }
});

test("a payment is the same one as in the file for one's own books, so that both can be brought in", () => {
  const csv = `微信支付账单明细\n起始时间：[2026-12-01 00:00:00] 终止时间：[2026-12-31 23:59:59]\n交易时间,交易类型,交易对方,商品,收/支,金额(元),支付方式,当前状态,交易单号,商户单号,备注\n${MOVES.map(([time, type, way, by, amount, who], i) => `${time},${type},${who},"/",${way === "其他" ? "/" : way},¥${amount},${by},${i === 0 ? "已全额退款" : "支付成功"},${order(i + 1)}\t,/,/`).join("\n")}\n`;
  const file = readFile(new TextEncoder().encode(csv), { currency: "CAD", today: "2027-01-02" });
  assert.ok(file.is === "read");
  assert.deepEqual(said(pagesOf("微信", WECHAT, wechat)), file.statements[0]!.lines.map((line) => [line.posted, line.amount, line.description, line.ref]));
});

test("characters a printer names by the radical they are made of are the characters", () => {
  const radicals = (text: string): string => text.replace(/支/g, "⽀").replace(/金/g, "⾦").replace(/方/g, "⽅").replace(/户/g, "⼾").replace(/民/g, "⺠").replace(/角/g, "⻆").replace(/石/g, "⽯");
  const pages = pagesOf("微信", WECHAT, wechat).map((page) => ({ ...page, runs: page.runs.map((run) => ({ ...run, text: radicals(run.text) })) }));
  assert.deepEqual(said(pages), said(pagesOf("微信", WECHAT, wechat)));
});

test("three hundred ruled tables, set every way: each payment is whole, over as many pages as it takes", () => {
  const WHO = ["雾角咖啡", "苔石小馆", "月窝电器专营店", "米拉", "Duskfog Coffee", "北岸蔬果生鲜连锁有限公司第三分店", "模型银行(4417)"], two = (n: number): string => String(n).padStart(2, "0");
  let tables = 0, long = 0;
  for (let k = 1; k <= 300; k++) {
    const { next, int, pick } = dice(k * 104_729), maybe = (p: number): boolean => next() < p, app = maybe(0.5) ? "微信" : "支付宝", names = app === "微信" ? WECHAT : ALIPAY, h = pick([6.5, 7.5, 8, 9]), pad = pick([2, 3, 4, 6]);
    const need = names.map((name) => (name === "交易时间" ? width("2026-12-05", h) : name.startsWith("金额") ? width("12,345.67", h) : name.startsWith("收/支") ? width("不计收", h) : h * 3.6) + 0.5), spare = 535 - need.reduce((a, b) => a + b, 0) - pad * 16;
    if (spare < 0) continue;
    const shares = names.map(() => next() + 0.3), all = shares.reduce((a, b) => a + b, 0), wide = need.map((w, i) => w + (spare * shares[i]!) / all), n = pick([1, 2, 6, 30, 80]);
    const rows = Array.from({ length: n }, (_, i) => {
      const time = `2026-12-${two(1 + Math.floor((i / n) * 30))} ${two(int(0, 23))}:${two(int(0, 59))}:${two(int(0, 59))}`, way = pick(["支出", "支出", "收入", app === "微信" ? "其他" : "不计收支"]), who = pick(WHO), amount = `${int(1, 12_000)}.${two(int(0, 99))}`, shop = maybe(0.8) ? `100005${String(int(1, 9e8)).padStart(20, "0")}` : "/";
      return app === "微信" ? [order(int(1, 9e8)), time, pick(["商户消费", "转账", "扫二维码付款"]), way, pick(["零钱", "模型银行(4417)", "/"]), amount, who, shop] : [way, who, `${who}订单${int(1, 99)}`, maybe(0.7) ? "余额宝" : "", amount, order(int(1, 9e8)), shop, time];
    });
    const pages = pagesOf(app, names, rows, { h, pad, lead: h * pick([1.2, 1.35, 1.5]), top: maybe(0.4), middle: maybe(0.5), anywhere: maybe(0.6), letters: maybe(0.2), again: maybe(0.7), wide }), got = rowsOf(pages);
    assert.deepEqual(got?.rows.map((row) => row.map((cell) => cell.replace(/ /g, ""))), rows.map((row) => row.map((cell) => cell.replace(/ /g, ""))), `table ${k}`);
    tables++;
    if (pages.length > 1) long++;
  }
  assert.ok(tables > 250 && long > 60, `${tables} tables, ${long} of more than one page`);
});

test("a bank's statement is none of theirs, and a page with their names and no payment is refused as before", () => {
  const bank: PdfPage[] = [{ width: 612, height: 792, runs: [{ text: "支付宝充值 交易时间 金额", x: 40, y: 40, w: 120, h: 8 }, { text: "Date", x: 40, y: 80, w: 20, h: 8 }, { text: "Description", x: 120, y: 80, w: 44, h: 8 }, { text: "Amount", x: 400, y: 80, w: 30, h: 8 }] }];
  assert.equal(rowsOf(bank), null);
  assert.equal(readPages(pagesOf("微信", WECHAT, []), { currency: "CAD", today: "2027-01-02" }).is, "refused");
});
