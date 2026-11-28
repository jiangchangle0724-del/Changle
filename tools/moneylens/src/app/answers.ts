/**
 * What the import screen asks of the person about a file, and what the answers make: the questions a CSV file leaves
 * open, the layout an answer changes, the layout of a table whose columns the person names, and the membership hook.
 * Light, and in the app's own script; the readers themselves are in a worker (importing.ts, web/app/reader.ts).
 */
import type { DateStyle } from "../core/dates";
import { headerMark } from "../core/marks";
import type { CsvLayout, ParsedStatement } from "../core/model";
import type { Table } from "./importing";

/** What a statement leaves for the person to say, as the reader assumed it: the order of the day and the month, and which way the money went. */
export type Question = "date-order" | "sign";

export function questionsOf(statement: ParsedStatement): Question[] {
  return [...(statement.warnings.includes("date-order-guessed") ? (["date-order"] as const) : []), ...(statement.warnings.includes("sign-guessed") ? (["sign"] as const) : [])];
}

/** The layout with the day and the month read in this order. */
export function withDateOrder(layout: CsvLayout, order: "MDY" | "DMY"): CsvLayout {
  return { ...layout, dateStyle: order };
}

/** The layout with money out and money in the other way round: the sign that is money out, or the two columns swapped. Null where the file's own words say which way. */
export function flipped(layout: CsvLayout): CsvLayout | null {
  const amount = layout.amount;
  if (amount.kind === "signed") return { ...layout, amount: { ...amount, out: amount.out === "minus" ? "plus" : "minus" } };
  if (amount.kind === "split") return { ...layout, amount: { kind: "split", out: amount.in, in: amount.out } };
  return null;
}

/** What the person says of a table's columns, when the reader could not tell. */
export type Picks = {
  date: number;
  dateStyle: DateStyle;
  description: number;
  money: { kind: "signed"; column: number; out: "minus" | "plus" } | { kind: "split"; out: number; in: number };
  balance?: number;
};

/** The mark before the cents in these columns: a comma where the amounts are written "12,50" or "1.234,50", else a point. */
function decimalOf(table: Table, columns: readonly number[]): "." | "," {
  let comma = 0;
  let point = 0;
  for (const row of table.rows)
    for (const c of columns) {
      const cell = (row[c] ?? "").replace(/[\s$€£¥]/g, "");
      if (/^[-+(]?[\d.]*\d,\d{1,2}\)?-?$/.test(cell)) comma++;
      else if (/^[-+(]?[\d,]*\d\.\d{1,2}\)?-?$/.test(cell)) point++;
    }
  return comma > point ? "," : ".";
}

/** The layout of a table the person has said the columns of; null when what was said does not make one (a column twice, one that is not there). */
export function layoutOf(table: Table, picks: Picks): CsvLayout | null {
  const money = picks.money.kind === "signed" ? [picks.money.column] : [picks.money.out, picks.money.in];
  const used = [picks.date, picks.description, ...money, ...(picks.balance !== undefined ? [picks.balance] : [])];
  if (used.some((c) => !Number.isInteger(c) || c < 0 || c >= table.width) || new Set(used).size !== used.length) return null;
  return {
    delimiter: table.delimiter,
    width: table.width,
    header: table.names !== null,
    ...(table.names ? { names: table.names.map(headerMark) } : {}),
    date: picks.date,
    dateStyle: picks.dateStyle,
    description: [picks.description],
    amount: picks.money.kind === "signed" ? { kind: "signed", columns: [{ column: picks.money.column }], out: picks.money.out } : { kind: "split", out: picks.money.out, in: picks.money.in },
    decimal: decimalOf(table, money),
    ...(picks.balance !== undefined ? { balance: picks.balance } : {}),
  };
}

/**
 * May this account import one more statement? Always, for now. Steve's rule of 26 November 2026 (docs/membership.md):
 * an imported statement counts as one use, three are free and members have no limit, and none is counted while
 * MoneyLens is open by invitation. When it opens to everyone this asks the accounts service (`MEMBER.use(uid,
 * "moneylens")`) through the server, before the statement is saved; only the count is told, never anything of the file.
 */
export async function mayImport(): Promise<"ok"> {
  return "ok";
}
