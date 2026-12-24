/** Bills as Alipay and WeChat Pay export them, in their columns and their words. Every shop, name, number and amount is made up. */
import { type Cell, excelDay, gbk, workbook } from "./workbook";

export type Row = { at: string; kind: string; who: string; what: string; way: "支出" | "收入" | "不计收支" | "/"; yuan: number; by?: string; state?: string; order?: string };
let count = 0;
const number = (row: Row): string => row.order ?? `${row.at.slice(0, 10).replace(/-/g, "")}22001400${String(++count).padStart(12, "0")}`;
const yuan = (n: number): string => n.toFixed(2);
const sums = (rows: readonly Row[], way: Row["way"]): string => { const those = rows.filter((row) => row.way === way); return `${those.length}笔 ${yuan(those.reduce((all, row) => all + Math.round(row.yuan * 100), 0) / 100)}元`; };

/** Alipay's CSV as text; `alipayFile` is its bytes, in GB 18030 as the app sends it. `top`: the rows its totals are of, when a row is to be missing. */
export function alipayText(rows: readonly Row[], { from = "2026-12-01", to = "2026-12-24", top = rows }: { from?: string; to?: string; top?: readonly Row[] } = {}): string {
  return [
    "-".repeat(84), "导出信息：", "姓名：编造", "支付宝账户：invented@example.com", `起始时间：[${from} 00:00:00]    终止时间：[${to} 23:59:59]`, "导出交易类型：[全部]", `导出时间：[${to} 10:33:55]`,
    `共${top.length}笔记录`, `收入：${sums(top, "收入")}`, `支出：${sums(top, "支出")}`, `不计收支：${sums(top, "不计收支")}`, "", "特别提示：", "1.这一段话是编的，真的文件里是另外几条。", "",
    `${"-".repeat(24)}电子客户回单${"-".repeat(24)}`, "交易时间,交易分类,交易对方,对方账号,商品说明,收/支,金额,收/付款方式,交易状态,交易订单号,商家订单号,备注,",
    ...rows.map((row) => [row.at, row.kind, row.who, "inv***@example.com", row.what, row.way, yuan(row.yuan), row.by ?? "余额", row.state ?? "交易成功", `${number(row)}\t`, `T${++count}\t`, "", ""].join(",")), "",
  ].join("\r\n");
}
export const alipayFile = (rows: readonly Row[], also?: Parameters<typeof alipayText>[1]): Uint8Array => gbk(alipayText(rows, also));

const HEAD = ["交易时间", "交易类型", "交易对方", "商品", "收/支", "金额(元)", "支付方式", "当前状态", "交易单号", "商户单号", "备注"];
const pageOf = (rows: readonly Row[], from: string, to: string, top: readonly Row[]): string[] => [
  "微信支付账单明细", "微信昵称：[编造]", `起始时间：[${from} 00:00:00] 终止时间：[${to} 23:59:59]`, "导出类型：[全部]", `导出时间：[${to} 10:33:55]`, "", `共${top.length}笔记录`,
  `收入：${sums(top, "收入")}`, `支出：${sums(top, "支出")}`, `中性交易：${sums(top, "/")}`, "注：", "1. 充值/提现/理财通购买/零钱通存取/信用卡还款等交易，将计入中性交易", "2. 这一条是编的", "", "----------------------微信支付账单明细列表--------------------",
];
/** WeChat Pay's file since 2025, an .xlsx. `asDays`: with its times kept as Excel's days and its amounts as numbers. */
export function wechatFile(rows: readonly Row[], { from = "2026-12-01", to = "2026-12-24", asDays = false, top = rows }: { from?: string; to?: string; asDays?: boolean; top?: readonly Row[] } = {}): Uint8Array {
  return workbook([[
    ...pageOf(rows, from, to, top).map((words): Cell[] => (words ? [words] : [])), HEAD,
    ...rows.map((row): Cell[] => [asDays ? { days: excelDay(row.at) } : row.at, row.kind, row.who, row.what, row.way, asDays ? row.yuan : `¥${yuan(row.yuan)}`, row.by ?? "零钱", row.state ?? "支付成功", number(row), `${++count}`, "/"]),
  ]]);
}
/** WeChat Pay's file before that, a CSV in UTF-8 with its mark in front. */
export const wechatText = (rows: readonly Row[], { from = "2026-12-01", to = "2026-12-24" } = {}): string => `\ufeff${[
  ...pageOf(rows, from, to, rows).map((words) => `${words}${",".repeat(8)}`), HEAD.join(","),
  ...rows.map((row) => [row.at, row.kind, row.who, `"${row.what}"`, row.way, `¥${yuan(row.yuan)}`, row.by ?? "零钱", row.state ?? "支付成功", `"${number(row)}\t"`, `"${++count}\t"`, '"/"'].join(",")),
].join("\r\n")}\r\n`;
