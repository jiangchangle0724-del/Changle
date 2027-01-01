/**
 * Bringing a statement file in (IMP-1 to IMP-6): what the import screen asks of the readers, and of the person.
 *
 * The screen starts with the file. CSV evidence suggests its kind before its signs are settled; a known account's
 * kind and kept layout can then be supplied for another reading. A card's file reads the other way round. The
 * file is read in this browser, a PDF's text by PDF.js in a worker (web/pdf.ts, web/pdfload.ts); nothing of it is sent
 * anywhere, and nothing of it is kept but what the person saves (ledger.ts), sealed in the vault.
 *
 * A CSV file can leave two things open. They are questions for the person (answers.ts), and an answer changes one
 * field of the layout, with which the file is read again (`reread`). A file laid out so that two readings both make
 * sense is shown to the person as a table, the person says which column is which (answers.ts, `layoutOf`), and the
 * file is read with that. A layout the person confirmed is kept with the account (ledger.ts, `Choice.layout`) and
 * given to the reader with that account's next file (`Hints.layout`).
 *
 * These are the readers, and they run in a worker of the page's own with a clock (web/app/reader.ts,
 * src/web/readerload.ts): a file made to be slow keeps no page from answering, and the readers are loaded only when a
 * file is read (UX-7). Nothing here touches the page or the network, so all of it is tested on Node
 * (tests/importing.test.ts).
 */
import { csvPreview, readCsvAs } from "../core/anycsv";
import type { Day } from "../core/dates";
import type { AccountKind, CsvLayout, ImportError, ParsedStatement, ReadResult } from "../core/model";
import { type PdfHints, readPdfStatement } from "../core/pdfstatement";
import { readScan, readScans, type Scan, type ScanRead } from "../core/scans";
import type { Shot, Where } from "../core/shots";
import type { PdfPage } from "../core/pdftext";
import { type Pasted, pastedAs } from "../core/pasted";
import { readStatementFile, textOf } from "../core/read";
import { sniff } from "../core/sniff";
import { isWalletPdf, readWalletPdf } from "../core/walletpdf";
import type { PdfError } from "../web/pdf";
import { kindOfCsv } from "./whose";

/** A known kind when available (otherwise inferred from CSV evidence or PDF text), currency, today, and a kept layout. */
export type Hints = { kind?: AccountKind; currency: string; today: Day; layout?: CsvLayout } & Answers;
/** What the person says of what a PDF leaves open (a CSV's answers are in its layout): the order of its days' numbers, and that its amounts without a sign went out. */
export type Answers = Pick<PdfHints, "days" | "turned">;

/** The table of a CSV file whose layout the reader could not settle, as the person is shown it: cut down, with numbers masked (anycsv.ts). */
export type Table = { delimiter: CsvLayout["delimiter"]; width: number; names: string[] | null; rows: string[][] };

/** Why a file was not read: the reader's reason, a PDF's, no PDF reader in this browser, or no readers' worker (src/web/readerload.ts). */
export type Refusal = ImportError | PdfError | "no-pdf-reader" | "no-reader"
  /** A PDF whose pages are pictures, with more of them than are read at once (web/pdfdraw.ts). */
  | "long-scan"
  /** A PDF of Alipay's or WeChat Pay's for others to see, that could not be read (walletpdf.ts). */
  | "for-others"
  /** Of pictures (web/app/ui/pictures.ts): none of a payment app's bill, none with a payment whole on it, one that is no picture, nothing on this device that can read them. */
  | "not-a-bill" | "a-receipt" | "no-payments" | "no-picture" | "no-picture-reader"
  /** What was pasted has no transactions in it (core/pasted.ts). */
  | "nothing-pasted";

export type Reading =
  /** Not read, for this reason. */
  | { is: "refused"; why: Refusal }
  /** A PDF: its text is to be taken out first (web/pdf.ts) and handed to `readPages`. */
  | { is: "pdf" }
  /** A table whose layout two readings fit: the person says which column is which (`layoutOf`). `text` is the file's, for reading it again. */
  | { is: "unclear"; text: string; table: Table }
  /** Read: one statement for each account in the file. A CSV file's comes with the layout it was read with, and its text, to be read again with an answer. */
  | { is: "read"; from: "csv" | "ofx" | "pdf" | "shots"; statements: ParsedStatement[]; layout?: CsvLayout; text?: string; /** of statements off pictures, a bank's: where on which picture each line is */ where?: (Where | null)[][] };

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
  if (what.kind === "ofx") return read.ok ? { is: "read", from: "ofx", statements: read.statements } : { is: "refused", why: read.error };
  // (decoded again here, as the reader decoded it: the text is kept only in memory, to read the file again with an answer)
  const whole = textOf(bytes);
  if (!whole.ok) return { is: "refused", why: read.ok ? "malformed" : read.error };
  const { text } = whole;
  if (!hints.kind && read.ok) {
    const table = csvPreview(text) ?? undefined;
    const kinds = read.statements.map((statement) => whole.kind ?? kindOfCsv(statement, table, read.layout));
    // Re-infer the layout too: changing the kind can reverse signs and printed balances.
    if (kinds.includes("credit")) return ofCsv(text, readStatementFile(bytes, hinted({ ...hints, kind: "credit" })));
    return ofCsv(text, { ...read, statements: read.statements.map((statement, i) => ({ ...statement, account: { ...statement.account, kind: kinds[i]! } })) });
  }
  return ofCsv(text, read);
}

const saidOf = ({ kind, currency, today, days, turned }: Hints): PdfHints => ({ kind, currency, today, days, turned });
/** What pages made of pictures say, as a Reading. */
const ofScan = ({ read, where }: ScanRead): Reading => (read.ok ? { is: "read", from: "pdf", statements: read.statements, where } : { is: "refused", why: "not-a-bill" });

/** Reads what stands on pictures of a bank's statement (scans.ts): each statement there is on them, with the pages it was read from, to be read again with an answer. */
export const readPictured = (shots: readonly Shot[], hints: Hints): { reading: Reading; scan: Scan }[] => readScans(shots, saidOf(hints)).map(({ scan, ...read }) => ({ reading: ofScan(read), scan }));

/** Reads a PDF's pages, as PDF.js gave them (web/pdf.ts); or the pages pictures were made into (`scan`: what of them). */
export function readPages(pages: readonly PdfPage[], hints: Hints, scan?: Omit<Scan, "pages">): Reading {
  if (scan) return ofScan(readScan({ pages: [...pages], ...scan }, saidOf(hints)));
  // (the statement Alipay or WeChat Pay makes for others to see, a PDF too: its payments are read as the file for one's own books is)
  const wallet = readWalletPdf(pages);
  if (wallet) return { is: "read", from: "pdf", statements: [wallet] };
  const read = readPdfStatement(pages, saidOf(hints));
  // (one of theirs that is set out in some other way: the file for one's own books can be read)
  return read.ok ? { is: "read", from: "pdf", statements: read.statements } : { is: "refused", why: isWalletPdf(pages) ? "for-others" : read.error };
}

/** Reads what was pasted off a bank's page: a table as a file with the same in it is read, a list as one off a picture of it is. `page`, `scan`: what the list was made into, to be read again with an answer. */
export function readPasted(pasted: Pasted, hints: Hints): { reading: Reading; page?: PdfPage; scan?: Omit<Scan, "pages"> } {
  const as = pastedAs(pasted, hints.today);
  if (!as) return { reading: { is: "refused", why: "nothing-pasted" } };
  if (as.is === "table") return { reading: readFile(new TextEncoder().encode(as.text), hints) };
  const scan = { pasted: true as const, parts: [[{ shot: 0, from: -Infinity, down: 0 }]], falls: [null], low: [], ...(as.pending ? { pending: true } : {}) };
  return { reading: readPages([as.page], hints, scan), page: as.page, scan };
}

/** Reads a CSV file's text again with a layout: one the person corrected with an answer, or made by saying which column is which. */
export function reread(text: string, layout: CsvLayout, hints: Hints): Reading {
  const read = readCsvAs(text, layout, hinted({ ...hints, layout: undefined }));
  if (hints.kind || !read.ok) return ofCsv(text, read);
  const table = csvPreview(text) ?? undefined;
  // The person explicitly picked the columns/signs. Keep those; infer only the missing account kind.
  return ofCsv(text, { ...read, statements: read.statements.map((statement) => ({ ...statement,
    account: { ...statement.account, kind: kindOfCsv(statement, table) } })) });
}
