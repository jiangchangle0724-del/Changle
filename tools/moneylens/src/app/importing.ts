/**
 * Bringing a statement file in (IMP-1 to IMP-6): what the import screen asks of the readers, and of the person.
 *
 * The screen asks first which account the file is for. Its kind and currency are what the readers need: a card's
 * file reads the other way round from a bank account's (README, "What a screen that imports a file has to do"). The
 * file is read in this browser, a PDF's text by PDF.js in a worker (web/pdf.ts, web/pdfload.ts); nothing of it is sent
 * anywhere, and nothing of it is kept but what the person saves (ledger.ts), sealed in the vault.
 *
 * A CSV file can leave two things open. They are questions for the person (`questionsOf`), and an answer changes one
 * field of the layout (`withDateOrder`, `flipped`), with which the file is read again (`reread`). A file laid out so
 * that two readings both make sense is shown to the person as a table, the person says which column is which
 * (`layoutOf`), and the file is read with that. A layout the person confirmed is kept with the account (ledger.ts,
 * `Choice.layout`) and given to the reader with that account's next file (`Hints.layout`).
 *
 * Nothing here touches the page or the network, so all of it is tested on Node (tests/importing.test.ts).
 */
import { csvPreview, headerMark, readCsvAs } from "../core/anycsv";
import type { DateStyle, Day } from "../core/dates";
import type { AccountKind, CsvLayout, ImportError, ParsedStatement, ReadResult } from "../core/model";
import { readPdfStatement } from "../core/pdfstatement";
import type { PdfPage } from "../core/pdftext";
import { readStatementFile } from "../core/read";
import { sniff } from "../core/sniff";
import { decodeText } from "../core/text";
import type { PdfError } from "../web/pdf";

/** What the readers are told before they read: the account's kind and currency, today, and the layout kept with the account. */
export type Hints = { kind: AccountKind; currency: string; today: Day; layout?: CsvLayout };

/** The table of a CSV file whose layout the reader could not settle, as the person is shown it: cut down, with numbers masked (anycsv.ts). */
export type Table = { delimiter: CsvLayout["delimiter"]; width: number; names: string[] | null; rows: string[][] };

/** Why a file was not read: the reader's reason, a PDF's, or no PDF reader in this browser. */
export type Refusal = ImportError | PdfError | "no-pdf-reader";

export type Reading =
  /** Not read, for this reason. */
  | { is: "refused"; why: Refusal }
  /** A PDF: its text is to be taken out first (web/pdf.ts) and handed to `readPages`. */
  | { is: "pdf" }
  /** A table whose layout two readings fit: the person says which column is which (`layoutOf`). `text` is the file's, for reading it again. */
  | { is: "unclear"; text: string; table: Table }
  /** Read: one statement for each account in the file. A CSV file's comes with the layout it was read with, and its text, to be read again with an answer. */
  | { is: "read"; from: "csv" | "ofx" | "pdf"; statements: ParsedStatement[]; layout?: CsvLayout; text?: string };

const hinted = (hints: Hints) => ({ kind: hints.kind, currency: hints.currency, today: hints.today, ...(hints.layout ? { layout: hints.layout } : {}) });

/** A CSV reading as a Reading: refused, unclear (with the table to show), or read. */
function ofCsv(text: string, read: ReadResult): Reading {
  if (read.ok) return { is: "read", from: "csv", statements: read.statements, ...(read.layout ? { layout: read.layout } : {}), text };
  if (read.error !== "layout-unclear") return { is: "refused", why: read.error };
  const table = csvPreview(text);
  return table ? { is: "unclear", text, table } : { is: "refused", why: "layout-unclear" };
}

/** Reads a file's bytes: a CSV or OFX file at once; a PDF is answered `pdf`, for its pages to be read by PDF.js first. */
export function readFile(bytes: Uint8Array, hints: Hints): Reading {
  const what = sniff(bytes);
  if (what.kind === "pdf") return { is: "pdf" };
  const read = readStatementFile(bytes, hinted(hints));
  if (what.kind !== "text") return read.ok ? { is: "read", from: "ofx", statements: read.statements } : { is: "refused", why: read.error };
  // (decoded again here, as the reader decoded it: the text is kept only in memory, to read the file again with an answer)
  let text: string;
  try {
    text = decodeText(bytes);
  } catch {
    return { is: "refused", why: read.ok ? "malformed" : read.error };
  }
  return ofCsv(text, read);
}

/** Reads a PDF's pages, as PDF.js gave them (web/pdf.ts). */
export function readPages(pages: readonly PdfPage[], hints: Hints): Reading {
  const read = readPdfStatement(pages, { kind: hints.kind, currency: hints.currency });
  return read.ok ? { is: "read", from: "pdf", statements: read.statements } : { is: "refused", why: read.error };
}

/** Reads a CSV file's text again with a layout: one the person corrected with an answer, or made by saying which column is which. */
export function reread(text: string, layout: CsvLayout, hints: Hints): Reading {
  return ofCsv(text, readCsvAs(text, layout, hinted({ ...hints, layout: undefined })));
}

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
