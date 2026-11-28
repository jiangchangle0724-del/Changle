/**
 * One piece of reading, as the import screen sends it to the readers' worker and gets it back (web/app/reader.ts,
 * src/web/readerload.ts). What crosses is data only: the file's bytes or text, the pages PDF.js took out, what the
 * readers are told, a layout; and back, a Reading. Tested on Node (tests/readerload.test.ts).
 */
import type { CsvLayout } from "../core/model";
import type { PdfPage } from "../core/pdftext";
import { readFile, readPages, reread, type Hints, type Reading } from "./importing";

export type Job =
  /** A file's bytes, read by what they are. */
  | { op: "file"; bytes: Uint8Array; hints: Hints }
  /** A PDF's pages, as PDF.js took them out. */
  | { op: "pages"; pages: readonly PdfPage[]; hints: Hints }
  /** A CSV file's text, read again with a layout an answer changed or the person's columns made. */
  | { op: "again"; text: string; layout: CsvLayout; hints: Hints };

/** What the worker answers a job with. A reader that throws (none should) is a damaged file, not a worker that stops answering. */
export function answer(job: Job): Reading {
  try {
    if (job.op === "file") return readFile(job.bytes, job.hints);
    if (job.op === "pages") return readPages(job.pages, job.hints);
    if (job.op === "again") return reread(job.text, job.layout, job.hints);
  } catch {
    // (below)
  }
  return { is: "refused", why: "malformed" };
}
