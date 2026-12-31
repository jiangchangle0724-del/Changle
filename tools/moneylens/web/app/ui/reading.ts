// Reading a chosen file whole (IMP-1 to IMP-4): a CSV or an OFX file in the readers' worker; a PDF's text by PDF.js
// first, and that in the worker too (src/web/readerload.ts, src/web/pdf.ts). Each has a clock: a file made to be slow
// keeps no page from answering. Nothing of the file is kept but in this page's memory, and nothing of it is sent.
import type { Hints, Reading, Refusal } from "../../../src/app/importing";
import type { PdfPage } from "../../../src/core/pdftext";
import { MAX_FILE_BYTES } from "../../../src/core/sniff";
import { pdfPages } from "../../../src/web/pdf";
import { isScan, pdfPictures } from "../../../src/web/pdfdraw";
import { saysUsDollars } from "../../../src/app/batch";
import { endPdfReader, pdfReader } from "../../../src/web/pdfload";
import { readIn } from "../../../src/web/readerload";
import { widestOf } from "./pictures";

/** What a file holds; a PDF's comes with its pages' text, to be read again as another kind of account or currency; a scan's, with its pages as pictures, still to be read. */
export type Whole = { reading: Reading; pages?: readonly PdfPage[]; pictures?: readonly File[] };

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
  return made.ok ? { ...refused("no-text"), pictures: made.pictures } : refused(made.error);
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
  // (what it says is no statement: it can be a scan with a few words the scanner put there, or with what it took the page to say)
  if (here() && reading.is === "refused" && reading.why !== "for-others" && (await isScan(lib, bytes, key)) && here()) return drawn(file, bytes, here, key);
  return here() ? { reading, pages: pages.pages } : null;
}
