// Reading a chosen file whole (IMP-1 to IMP-4): a CSV or an OFX file in the readers' worker; a PDF's text by PDF.js
// first, and that in the worker too (src/web/readerload.ts, src/web/pdf.ts). Each has a clock: a file made to be slow
// keeps no page from answering. Nothing of the file is kept but in this page's memory, and nothing of it is sent.
import type { Hints, Reading, Refusal } from "../../../src/app/importing";
import type { PdfPage } from "../../../src/core/pdftext";
import { reconcile } from "../../../src/core/reconcile";
import { MAX_FILE_BYTES } from "../../../src/core/sniff";
import { pdfPages } from "../../../src/web/pdf";
import { isScan, pdfPictures } from "../../../src/web/pdfdraw";
import { saysUsDollars } from "../../../src/app/batch";
import { endPdfReader, pdfReader } from "../../../src/web/pdfload";
import { readIn } from "../../../src/web/readerload";
import type { Pasted } from "../../../src/core/pasted";
import { pagesOf, widestOf } from "./pictures";

/**
 * What a file holds; a PDF's comes with its pages' text, to be read again as another kind of account or currency. A
 * scan's comes with its pages as pictures, still to be read: `reading` is then what its own words made, if it has any.
 */
export type Whole = { reading: Reading; pages?: readonly PdfPage[]; pictures?: readonly File[] };

/** How well a file was read: not at all; as something; or as statements that all agree with their own balances. */
const how = ({ reading }: Whole): number =>
  reading.is !== "read" ? 0 : reading.statements.every((s) => !s.unread && reconcile(s.lines, s.opening, s.closing).status === "reconciled") ? 2 : 1;
/**
 * Of what a scan's pictures say and what its own words did, the better; the pictures where they are as good, since each
 * line can be held against them. Where there is nothing in either, the file itself says why, unless nothing here can read pictures.
 */
export function better(pictures: Whole[], { pictures: _, ...own }: Whole): Whole[] {
  const most = Math.max(...pictures.map(how)), unable = pictures.some(({ reading }) => reading.is === "refused" && reading.why === "no-picture-reader");
  return how(own) > most || (!most && !unable && own.reading.is === "refused") ? [own] : pictures;
}

const refused = (why: Refusal): Whole => ({ reading: { is: "refused", why } });

/** A scan's pages, drawn by a worker that opens what scanners write; it is put away as soon as it has. */
async function drawn(file: File, bytes: Uint8Array, here: () => boolean, password?: string): Promise<Whole | null> {
  let made;
  try {
    const lib = await pdfReader(true);
    if (!here()) return null;
    made = await pdfPictures(lib, bytes, file, { wide: widestOf, password, here });
  } catch {
    return here() ? refused("no-pdf-reader") : null;
  }
  endPdfReader();
  if (!here()) return null;
  return made.ok ? { ...refused("no-text"), pictures: made.pictures } : refused(made.error === "too-long" ? "long-scan" : made.error);
}

/** What was copied off a bank's own page (src/core/pasted.ts), read in the worker as a file is. */
export async function readPasted(pasted: Pasted, hints: Hints, here: () => boolean): Promise<Whole | null> {
  const read = await readIn({ op: "pasted", pasted, hints });
  if (!here()) return null;
  return read.is === "pasted" ? { reading: read.reading, ...(read.page && read.scan ? { pages: pagesOf(read.page, read.scan) } : {}) } : { reading: read };
}

/** For PDFs that ask for a password: those that opened one before, while the screen is there, and how the person is asked for another (`wrong`: the last one given was not it; null: it stays shut). */
export type Keys = { had: string[]; ask: (name: string, wrong: boolean) => Promise<string | null> };

/**
 * `here`: whether the screen still waits for it. Once it does not (the vault locked, the person left or chose another
 * file), nothing more is done with it, and the answer is null. `pdf`: told once it turns out to be a PDF, which can take
 * a moment. `keys`: for one with a password.
 */
export async function readWhole(file: File, hints: Hints, here: () => boolean, pdf: () => void = () => undefined, keys?: Keys): Promise<Whole | null> {
  // (a file past the readers' limit is refused before a byte of it is read: a video of a few gigabytes would end the page)
  if (file.size > MAX_FILE_BYTES) return refused("too-big");
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return refused("malformed");
  }
  if (!here()) return null;
  if (!hints.kind && saysUsDollars(file.name)) hints = { ...hints, currency: "USD" };
  const first = await readIn({ op: "file", bytes, hints });
  if (!here()) return null;
  if (first.is !== "pdf") return { reading: first };
  pdf();
  let lib;
  try {
    lib = await pdfReader();
  } catch {
    return refused("no-pdf-reader");
  }
  // (the screen went while PDF.js was coming up: the file is not handed to a worker nobody waits for)
  if (!here()) return null;
  let pages = await pdfPages(lib, bytes), key: string | undefined;
  const shut = (): boolean => !pages.ok && pages.error === "locked" && here();
  // (several of one bank's have one password: what opened the last is tried before the person is asked again)
  for (const password of [...(keys?.had ?? [])]) if (shut()) pages = await pdfPages(lib, bytes, {}, (key = password));
  for (let wrong = false; keys && shut(); wrong = true) {
    const password = await keys.ask(file.name, wrong);
    if (password === null || !here()) break;
    pages = await pdfPages(lib, bytes, {}, (key = password));
    if (pages.ok || pages.error === "no-text") keys.had.unshift(password);
  }
  if (!pages.ok) {
    // (one that ran past its time may still be busy with the file, and would keep the next one waiting: IMP-4)
    if (pages.error === "too-slow") endPdfReader();
    if (!here()) return null;
    return pages.error === "no-text" ? drawn(file, bytes, here, key) : refused(pages.error);
  }
  if (!here()) return null;
  const reading = await readIn({ op: "pages", pages: pages.pages, hints });
  if (!here()) return null;
  const own: Whole = { reading, pages: pages.pages };
  // (what it says is no statement, or one that does not agree with itself: it can be a scan all the same, with a line the scanner
  // put there, or with what it took each page to say)
  if (how(own) === 2 || (reading.is === "refused" && reading.why === "for-others") || !(await isScan(lib, bytes, key)) || !here()) return here() ? own : null;
  const scan = await drawn(file, bytes, here, key);
  return !here() ? null : scan?.pictures ? { ...own, pictures: scan.pictures } : own;
}
