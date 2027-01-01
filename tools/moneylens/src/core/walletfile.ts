/**
 * The files Alipay and WeChat Pay give a person of their own payments ("用于个人对账"): Alipay's a CSV in GB 18030,
 * WeChat Pay's an .xlsx (a CSV before 2025). Both begin with a page of words (whose it is, the days it covers, how many
 * went out and what they came to) and only then the table. The general reader would take them for a card's: which way
 * the money went is a word in a column of its own, and some lines are money that only moves, or was paid back.
 *
 * A payment is known by its minute and its amount (`refOf`), as one read off a picture is (shots.ts), so the same
 * payment from either is one. The totals at the top are what everything read is checked against (`off`).
 */
import { isDay, makeDay, type Day } from "./dates";
import type { ParsedLine, ParsedStatement } from "./model";
import { parseAmount } from "./amounts";
import type { CsvParser } from "./read";
import { refOf, WITHIN } from "./shots";
import { maskNumbers, tidy } from "./text";

type Rows = readonly string[][];
const cellOf = (row: readonly string[], at: number): string => tidy((row[at] ?? "").replace(/^"|"$/g, ""), 200);
/** Where the table's own first row is: the one that names the columns both files have. */
const headAt = (rows: Rows, ...also: string[]): number => rows.slice(0, 60).findIndex((row) => { const names = row.map((cell) => cell.trim()); return ["交易时间", "收/支", ...also].every((name) => names.includes(name)) && names.some((name) => name.startsWith("金额")); });

/** "2026-12-22 16:48:07" as a day and its minute. */
function whenOf(text: string): { posted: Day; time: string } | null {
  const found = /^(20\d\d)[-/](\d{1,2})[-/](\d{1,2})[ T]+(\d{1,2}):(\d\d)/.exec(text), posted = found && makeDay(Number(found[1]), Number(found[2]), Number(found[3]));
  return posted ? { posted, time: `${found[4]!.padStart(2, "0")}:${found[5]}` } : null;
}
const fenOf = (text: string): number | null => { const read = parseAmount(text.replace(/[¥￥元\s]/g, ""), "CNY"); return read === null ? null : Math.abs(read); };

/** One row of the table. `way`: out, in, or neither as the app has it. `state`: what became of it. */
type Paid = { posted: Day; time: string; fen: number; way: -1 | 0 | 1; who: string; what: string; type: string; state: string; order: string };
const blank = (text: string): boolean => text === "" || text === "/" || text === "-";

function tableOf(rows: Rows, head: number, columns: { type: string; who: string; what: string; state: string; order: string }): { paid: Paid[]; unread: string[] } {
  const names = rows[head]!.map((cell) => cell.trim()), at = (name: string): number => names.findIndex((n) => n === name || n.startsWith(`${name}(`));
  const place = { time: at("交易时间"), way: at("收/支"), fen: names.findIndex((n) => n.startsWith("金额")), type: at(columns.type), who: at(columns.who), what: at(columns.what), state: at(columns.state), order: at(columns.order) };
  const paid: Paid[] = [], unread: string[] = [];
  for (const row of rows.slice(head + 1)) {
    const when = whenOf(cellOf(row, place.time)), fen = fenOf(cellOf(row, place.fen)), way = cellOf(row, place.way);
    if (when && fen !== null) paid.push({ ...when, fen, way: way === "支出" ? -1 : way === "收入" ? 1 : 0, type: cellOf(row, place.type), who: cellOf(row, place.who), what: cellOf(row, place.what), state: cellOf(row, place.state), order: cellOf(row, place.order) });
    // (a line of dashes, or of words under the table, is none of it)
    else if (when || (fen !== null && row.length > 5)) unread.push(tidy(maskNumbers(row.filter((cell) => cell.trim()).join(" ")), 120));
  }
  return { paid, unread };
}

/** Paid and paid back whole: neither is there. `ways`: how a refund is known to be a payment's, the surest first. */
function withoutReturned(paid: readonly Paid[], isRefund: (p: Paid) => boolean, ...ways: ((refund: Paid, payment: Paid) => boolean)[]): { left: Paid[]; from: Map<Paid, Paid> } {
  const gone = new Set<Paid>(), from = new Map<Paid, Paid>(), refunds = paid.filter(isRefund);
  for (const ofPayment of ways) for (const refund of refunds) {
    if (gone.has(refund) || from.has(refund)) continue;
    const payment = paid.find((p) => !gone.has(p) && !isRefund(p) && p.fen >= refund.fen && ofPayment(refund, p));
    if (!payment) continue;
    if (payment.fen === refund.fen) gone.add(payment).add(refund);
    else from.set(refund, payment);
  }
  return { left: paid.filter((p) => !gone.has(p)), from };
}
const before = (one: Paid, other: Paid): boolean => one.posted + one.time <= other.posted + other.time;

/** What the page of words says: the days it covers, and what went out and came in. */
function said(rows: Rows, head: number): { from?: Day; to?: Day; out?: number; in?: number } {
  const words = rows.slice(0, head).map((row) => row.join(" ")).join("\n"), day = (label: string): Day | undefined => { const d = new RegExp(`${label}[^\\d\\n]{0,4}(20\\d\\d-\\d\\d-\\d\\d)`).exec(words)?.[1]; return d && isDay(d) ? d : undefined; };
  const sum = (label: string): number | undefined => { const n = new RegExp(`(?:^|\\n| )${label}[:：]\\s*\\d+\\s*笔\\s*([\\d,.]+)\\s*元`).exec(words)?.[1]; return n === undefined ? undefined : fenOf(n) ?? undefined; };
  const from = day("起始(?:时间|日期)"), to = day("终止(?:时间|日期)"), out = sum("支出"), into = sum("收入");
  return { ...(from ? { from } : {}), ...(to ? { to } : {}), ...(out === undefined ? {} : { out }), ...(into === undefined ? {} : { in: into }) };
}

/** A line as it is kept: its amount signed, whom it was to, what the app files it under, and what it was for. */
type Kept = Pick<ParsedLine, "amount" | "description" | "memo" | "trade">;
function statementOf(app: "alipay" | "wechat", rows: Rows, head: number, table: { paid: Paid[]; unread: string[] }, left: readonly Paid[], keep: (p: Paid) => Kept | null): ParsedStatement {
  const top = said(rows, head), lines: ParsedLine[] = [], refs = new Set<string>();
  for (const p of [...left].sort((a, b) => (a.posted + a.time < b.posted + b.time ? -1 : a.posted + a.time > b.posted + b.time ? 1 : 0))) {
    const kept = keep(p);
    if (!kept || kept.amount === 0) continue;
    const ref = refOf(p.posted, p.time, kept.amount, (one) => refs.has(one)), { memo, trade } = kept;
    refs.add(ref);
    lines.push({ posted: p.posted, amount: kept.amount, description: tidy(maskNumbers(kept.description), 80), ...(memo && memo !== kept.description ? { memo: tidy(maskNumbers(memo), 80) } : {}), ...(trade ? { trade } : {}), ref });
  }
  const sums = (way: -1 | 1): number => table.paid.reduce((all, p) => all + (p.way === way ? p.fen : 0), 0);
  const off = [[top.out, sums(-1)], [top.in, sums(1)]].reduce((all, [says, read]) => all + (says === undefined ? 0 : Math.abs(says - read!)), 0);
  const { from = lines[0]?.posted, to = lines.at(-1)?.posted } = top;
  return {
    parser: `${app}-csv`, account: { kind: "chequing", currency: "CNY", wallet: app }, ...(from ? { from } : {}), ...(to ? { to } : {}), lines, unread: table.unread.length,
    ...(table.unread.length ? { unreadWords: table.unread.slice(0, 5) } : {}), warnings: [], ...(top.out !== undefined || top.in !== undefined ? { off } : {}),
  };
}

const ALIPAY: CsvParser = {
  id: "alipay-csv",
  words: ["交易时间", "收/支", "交易分类"],
  matches: (rows) => headAt(rows, "交易分类", "交易对方") >= 0,
  read(rows) {
    const head = headAt(rows, "交易分类", "交易对方"), table = tableOf(rows, head, { type: "交易分类", who: "交易对方", what: "商品说明", state: "交易状态", order: "交易订单号" });
    const isRefund = (p: Paid): boolean => p.type === "退款" || /^退款/.test(p.what) || p.state === "退款成功";
    // (a refund's number begins with the number of what it is for; where it does not, a payment since closed, to the same shop for as much, is it)
    const { left, from } = withoutReturned(table.paid, isRefund, (refund, p) => p.order.length > 10 && refund.order.startsWith(p.order),
      (refund, p) => p.state === "交易关闭" && p.fen === refund.fen && p.who === refund.who && before(p, refund));
    return statementOf("alipay", rows, head, table, left, (p) => {
      const who = blank(p.who) ? p.what || p.type : p.who, memo = blank(p.what) ? undefined : p.what, words = `${who} ${p.what}`;
      if (isRefund(p)) { const of = from.get(p); return { amount: p.fen, description: who, memo: memo ?? "退款", trade: of && !blank(of.type) ? of.type : "退款" }; }
      // (never paid)
      if (p.state === "交易关闭" || /失败|等待付款|已关闭/.test(p.state)) return null;
      const trade = /信用卡/.test(words) ? undefined : p.type === "转账红包" && !/红包/.test(words) ? "转账" : blank(p.type) ? undefined : p.type;
      if (p.way) return { amount: p.way * p.fen, description: who, memo, trade };
      if (WITHIN.test(words)) return null;
      // Neither in nor out, as the app has it: put in from a card or taken out to one, borrowed or paid back, put by.
      return { amount: /充值|赎回|卖出|放款|转出到余额/.test(words) && p.type !== "充值缴费" ? p.fen : -p.fen, description: who, memo, trade: /^(?:账户存取|信用借还|投资理财)$/.test(p.type) || trade === undefined ? trade : "账户存取" };
    });
  },
};

const WECHAT: CsvParser = {
  id: "wechat-csv",
  words: ["交易时间", "收/支", "当前状态"],
  matches: (rows) => headAt(rows, "交易类型", "当前状态") >= 0,
  read(rows) {
    const head = headAt(rows, "交易类型", "当前状态"), table = tableOf(rows, head, { type: "交易类型", who: "交易对方", what: "商品", state: "当前状态", order: "交易单号" });
    const isRefund = (p: Paid): boolean => /退款$/.test(p.type), whole = (p: Paid): boolean => /全额退款|已退还/.test(p.state);
    const { left } = withoutReturned(table.paid, isRefund, ...[true, false].map((named) => (refund: Paid, p: Paid): boolean => p.way === -1 && whole(p) && p.fen === refund.fen && before(p, refund) && (!named || p.who === refund.who || refund.type.startsWith(p.who))));
    return statementOf("wechat", rows, head, table, left.filter((p) => !(p.way === -1 && whole(p))), (p) => {
      const plain = p.type === "商户消费", who = !blank(p.who) ? p.who : !blank(p.what) ? p.what : p.type;
      const memo = plain ? (blank(p.what) ? undefined : p.what) : p.type, trade = /红包/.test(p.type) ? "红包" : undefined;
      if (p.way) return { amount: p.way * p.fen, description: who, memo, trade };
      if (WITHIN.test(p.type) || /支付失败|已关闭/.test(p.state)) return null;
      const card = /信用卡/.test(`${p.type} ${who}`);
      return { amount: /充值|赎回|转入到零钱/.test(p.type) ? p.fen : -p.fen, description: card || blank(p.who) || /提现|充值/.test(p.type) ? p.type : who, memo: blank(p.who) ? undefined : p.who, ...(card ? {} : { trade: /理财通/.test(p.type) ? "投资理财" : "账户存取" }) };
    });
  },
};

/** The two of them, for read.ts. */
export const WALLET_PARSERS: readonly CsvParser[] = [ALIPAY, WECHAT];
