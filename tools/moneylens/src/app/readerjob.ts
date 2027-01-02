/**
 * One piece of reading, as the import screen sends it to the readers' worker and gets it back (web/app/reader.ts,
 * src/web/readerload.ts). What crosses is data only: the file's bytes or text, the pages PDF.js took out, what the
 * readers are told, a layout; and back, a Reading. Tested on Node (tests/readerload.test.ts).
 */
import type { CsvLayout } from "../core/model";
import type { Pasted } from "../core/pasted";
import type { PdfPage } from "../core/pdftext";
import { receiptOf, type Receipt } from "../core/receipt";
import type { Scan } from "../core/scans";
import type { Shot } from "../core/shots";
import { unzip, type Unzipped } from "../core/zip";
import { readFile, readPages, readPasted, readPictured, reread, type Hints, type Reading } from "./importing";

export type Job =
  /** A file's bytes, read by what they are. */
  | { op: "file"; bytes: Uint8Array; hints: Hints }
  /** A PDF's pages, as PDF.js took them out; or those pictures were made into, with what of them. */
  | { op: "pages"; pages: readonly PdfPage[]; hints: Hints; scan?: Omit<Scan, "pages"> }
  /** What was read on pictures of a bank's statement, or of several. */
  | { op: "pictures"; shots: readonly Shot[]; hints: Hints }
  /** What was copied off a bank's own page. */
  | { op: "pasted"; pasted: Pasted; hints: Hints }
  /** What was read on a picture of a shop's receipt; `usual`: the money of one that names none. */
  | { op: "receipt"; shot: Shot; usual: string }
  /** A CSV file's text, read again with a layout an answer changed or the person's columns made. */
  | { op: "again"; text: string; layout: CsvLayout; hints: Hints }
  /** A zip's bytes, for the statements in it; `password`: what the person says opens it. */
  | { op: "unzip"; bytes: Uint8Array; password?: string };
/** What a job is answered with. */
export type Answer<J extends Job = Job> = J extends { op: "unzip" } ? Exclude<Unzipped, { is: "none" }> | (Reading & { is: "refused" })
  : J extends { op: "pasted" } ? ({ is: "pasted" } & ReturnType<typeof readPasted>) | (Reading & { is: "refused" })
  : J extends { op: "receipt" } ? { is: "receipt"; receipt: Receipt | null } | (Reading & { is: "refused" })
  : J extends { op: "pictures" } ? { is: "pictures"; found: { reading: Reading; scan: Scan }[] } | (Reading & { is: "refused" }) : Reading;

/** What the worker answers a job with. A reader that throws (none should) is a damaged file, not a worker that stops answering. */
export function answer(job: Job): Answer {
  try {
    if (job.op === "file") return readFile(job.bytes, job.hints);
    if (job.op === "pages") return readPages(job.pages, job.hints, job.scan);
    if (job.op === "pictures") return { is: "pictures", found: readPictured(job.shots, job.hints) };
    if (job.op === "pasted") return { is: "pasted", ...readPasted(job.pasted, job.hints) };
    if (job.op === "receipt") return { is: "receipt", receipt: receiptOf(job.shot, job.usual) };
    if (job.op === "again") return reread(job.text, job.layout, job.hints);
    if (job.op === "unzip") {
      const opened = unzip(job.bytes, job.password);
      return opened.is === "none" ? { is: "refused", why: "archive" } : opened;
    }
  } catch {
    // (below)
  }
  return { is: "refused", why: "malformed" };
}
