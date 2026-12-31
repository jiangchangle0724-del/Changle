/**
 * The front door for a statement file: tell what it is from its bytes (IMP-4), hand it to the
 * reader for that format (IMP-3), and get back statements to preview, or one reason it was
 * refused. A refused file leaves nothing behind (T-11). This runs in the browser only: the file is
 * never uploaded (IMP-1, IMP-7).
 *
 * There is no list of banks (IN-2, as the operator settled it on 2026-11-19). The readers are by
 * format: OFX and QFX say what they hold; a CSV file's layout is worked out from the file and
 * confirmed by the person in the preview (anycsv.ts). An Excel workbook's first sheet is read as a
 * CSV file (xlsx.ts; xls.ts, for old ones and web pages given out as one), and so is a QIF (qif.ts). A parser written for one layout can still be registered, and is tried first,
 * where the general reader would get an export wrong: the two payment apps' are (walletfile.ts).
 */
import { readAnyCsv, readCsvAs, type CsvHints } from "./anycsv";
import { CsvError, filled, parseCsv } from "./csv";
import type { AccountKind, CsvLayout, ImportError, ParsedStatement, ReadResult } from "./model";
import { MAX_LINES, readOfx } from "./ofx";
import { qifText } from "./qif";
import { sniff } from "./sniff";
import { decodeText } from "./text";
import { WALLET_PARSERS } from "./walletfile";
import { markupText, oldSheetText } from "./xls";
import { sheetText } from "./xlsx";

/** A parser for one bank's CSV layout: how to recognize it, and how to read it. */
export type CsvParser = {
  /** The parser's name, kept with every import it reads: "<bank>-<kind>-csv". */
  id: string;
  /** What separates this bank's fields. */
  delimiter?: "," | ";" | "\t";
  /** Words its files have, looked for before anything of a file is taken apart for it. */
  words?: readonly string[];
  /** Is this file in this bank's layout? Told from its header row and the shape of its rows, never guessed loosely. */
  matches(rows: readonly string[][]): boolean;
  /** The statement in it. Null when the file breaks the layout it was recognized by. */
  read(rows: readonly string[][]): ParsedStatement | null;
};

/** Parsers for one layout each. None of a bank's: the general reader takes every bank's file. */
export const CSV_PARSERS: readonly CsvParser[] = WALLET_PARSERS;

/** Every named parser (IMP-3), for the import screen to list what is read: "csv" is the general CSV reader. */
export const PARSER_IDS: readonly string[] = ["ofx", "csv", "pdf", ...CSV_PARSERS.map((p) => p.id)];

/** What the caller may know before the file is read. */
export type ReadOptions = CsvHints & {
  /** Parsers for single banks, tried before the general CSV reader. */
  csvParsers?: readonly CsvParser[];
  /** A CSV layout to read with: the one kept with the account from an earlier file, or the one a person just corrected in the preview. */
  layout?: CsvLayout;
};

/** A table's text: a text file's own, or a QIF's or the first sheet of an Excel workbook as CSV; or why there is none. `kind`: of the account, where the file says it. */
export function textOf(bytes: Uint8Array): { ok: true; text: string; kind?: AccountKind } | { ok: false; error: ImportError } {
  const what = sniff(bytes);
  if (what.kind === "unsupported") {
    // (an old workbook; and a web page with a statement's table in it, which banks give out as one. Any other page is none)
    if (what.why === "spreadsheet") { const sheet = oldSheetText(bytes); return sheet.ok ? sheet : { ok: false, error: sheet.why === "locked" ? "locked-sheet" : "not-a-statement" }; }
    if (what.why === "web-page") { const text = markupText(decodeText(bytes)); return text ? { ok: true, text } : { ok: false, error: "not-a-statement" }; }
    if (what.why !== "archive") return { ok: false, error: what.why === "empty" ? "empty" : what.why === "too-big" ? "too-big" : "not-a-statement" };
    const sheet = sheetText(bytes);
    return sheet.ok ? sheet : { ok: false, error: "archive" };
  }
  if (what.kind === "pdf") return { ok: false, error: "pdf-not-yet" };
  try {
    const text = decodeText(bytes);
    return { ok: true, ...(qifText(text) ?? { text: (/^[\s\ufeff]*</.test(text) && markupText(text)) || text }) };
  } catch {
    return { ok: false, error: "malformed" };
  }
}

export function readStatementFile(bytes: Uint8Array, options: ReadOptions = {}): ReadResult {
  if (sniff(bytes).kind === "ofx") return readOfx(bytes);
  const whole = textOf(bytes);
  if (!whole.ok) return whole;
  const { text } = whole;
  try {
    for (const parser of options.csvParsers ?? CSV_PARSERS) {
      if (parser.words?.some((word) => !text.includes(word))) continue;
      const rows = filled(parseCsv(text, { delimiter: parser.delimiter ?? ",", maxRows: MAX_LINES + 100 }));
      if (!parser.matches(rows)) continue;
      const statement = parser.read(rows);
      if (!statement) return { ok: false, error: "malformed" };
      if (!statement.lines.length) return { ok: false, error: "no-lines" };
      return { ok: true, statements: [statement] };
    }
  } catch (e) {
    return { ok: false, error: e instanceof CsvError && e.code === "too-many-rows" ? "too-long" : "malformed" };
  }
  if (options.layout) {
    // a kept layout that no longer fits (the bank changed its export) is not forced onto the file: it is worked out afresh
    const kept = readCsvAs(text, options.layout, options);
    if (kept.ok || kept.error !== "layout-unclear") return kept;
  }
  return readAnyCsv(text, options);
}
