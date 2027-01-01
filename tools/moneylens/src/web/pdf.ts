/**
 * A PDF file to the runs of text on its pages (core/pdftext.ts), with PDF.js (IMP-4).
 *
 * PDF.js is used here for one thing: reading out the text and where it sits. Nothing is drawn (but for a scan, whose
 * pages are pictures: src/web/pdfdraw.ts), no font in the file is loaded into the page, no script in the file is run
 * (`isEvalSupported: false` closes CVE-2024-4367, in PDF.js before 4.2.67), and nothing is fetched. In the browser the
 * parsing itself runs in PDF.js's Web Worker; the caller sets that up and hands the library in, so
 * the same code runs under Node in the tests.
 *
 * A page's text is what reads the way most of it does: a code set up the margin and a stamp across the page would
 * otherwise stand in the middle of a statement's lines. A page set on its side is turned upright.
 *
 * Limits (IMP-4): 10 MB, 100 pages, 30 seconds. A file past one of them is refused, and so is a
 * PDF with no text in it (a scan) and one that needs a password.
 */
import { MAX_PDF_MS, MAX_PDF_PAGES, MAX_PDF_RUNS, MAX_RUN_CHARS, type PdfPage, type PdfRun } from "../core/pdftext";
import { MAX_FILE_BYTES } from "../core/sniff";

export type PdfError = "too-big" | "too-long" | "too-slow" | "locked" | "no-text" | "malformed";
export type PdfRead =
  | { ok: true; pages: PdfPage[] }
  | {
      ok: false;
      error: PdfError;
      /**
       * With "malformed": the kind of error the reader stopped with, by its name only (a message can quote the file).
       * PDF.js says "InvalidPDFException" of a file it cannot open at all; any other name is the reader's own trouble
       * with the file, which another program may open without complaint.
       */
      cause?: string;
      /** With "locked": it was given a password, and that was not its own. */
      wrong?: true;
    };

/** The part of PDF.js this file uses. */
type TextItem = {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
  /** Where marked content starts or ends; `said`: what the file says it reads as (put in by scripts/spelled.mjs). */
  type?: string;
  said?: unknown;
};
type Viewport = { width: number; height: number; convertToViewportPoint(x: number, y: number): number[] };
type Page = { getViewport(options: { scale: number }): Viewport; getTextContent(options?: object): Promise<{ items: TextItem[] }>; cleanup(): void };
type Doc = { numPages: number; getPage(n: number): Promise<Page> };
type Task = { promise: Promise<Doc>; destroy(): Promise<void> };
export type PdfLib = { getDocument(source: object): Task };

export type PdfLimits = { bytes?: number; pages?: number; ms?: number; runs?: number };

/** How long the reader is waited on to let a file go. */
const LET_GO_MS = 1000;

/** How a file is opened, whatever is wanted of it: nothing in it is run, no font of its own is put into the page, nothing is fetched. */
export const opening = (bytes: Uint8Array, password?: string): object => ({
  data: bytes.slice(), // PDF.js takes the buffer it is given: it gets a copy
  ...(password === undefined ? {} : { password }),
  isEvalSupported: false,
  disableFontFace: true,
  useSystemFonts: false,
  enableXfa: false,
  // (a page that names a font, a picture or a look the file lacks is read on: what else it says is there. What is
  // missing from a statement is seen in its sums)
  stopAtErrors: false,
  disableAutoFetch: true,
  disableStream: true,
  disableRange: true,
  verbosity: 0,
});
/** PDF.js asks its worker to let the file go, and waits for the answer. One still busy with a file that ran past the limit does not answer, so the wait is a short one: the caller ends such a worker (IMP-4). */
export async function letGo(task: { destroy(): Promise<void> } | undefined): Promise<void> {
  const gone = Promise.resolve().then(() => task?.destroy()).catch(() => undefined);
  await Promise.race([gone, new Promise((resolve) => setTimeout(resolve, LET_GO_MS))]);
}
/** What stopped the reader, as this file says it. */
export function stoppedBy(error: unknown, password: string | undefined): PdfRead & { ok: false } {
  const name = (error as { name?: unknown } | null)?.name;
  if (name === "PasswordException") return { ok: false, error: "locked", ...(password === undefined ? {} : { wrong: true }) };
  return { ok: false, error: "malformed", ...(typeof name === "string" && /^[A-Za-z]{1,40}$/.test(name) ? { cause: name } : {}) };
}

/** `password`: what the person says opens it. It goes to PDF.js's worker with the file, and is kept by neither. */
export async function pdfPages(lib: PdfLib, bytes: Uint8Array, limits: PdfLimits = {}, password?: string): Promise<PdfRead> {
  if (bytes.length > (limits.bytes ?? MAX_FILE_BYTES)) return { ok: false, error: "too-big" };
  let task: Task | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<PdfRead>((resolve) => {
    timer = setTimeout(() => resolve({ ok: false, error: "too-slow" }), limits.ms ?? MAX_PDF_MS);
  });
  const read = async (): Promise<PdfRead> => {
    task = lib.getDocument(opening(bytes, password));
    const doc = await task.promise;
    if (doc.numPages > (limits.pages ?? MAX_PDF_PAGES)) return { ok: false, error: "too-long" };
    const pages: PdfPage[] = [];
    let count = 0;
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const view = page.getViewport({ scale: 1 });
      const content = await page.getTextContent({ includeMarkedContent: true });
      const placed: (PdfRun & { turn: number })[] = [];
      for (const item of spelledOut(content.items)) {
        // (cut here, before it is posted out of this worker: a run longer than any line of a statement is no line of one; SEC-15, finding 6)
        const text = typeof item.str === "string" ? item.str.slice(0, MAX_RUN_CHARS) : "";
        const t = item.transform;
        if (text.trim() === "" || !t || t.length < 6) continue;
        const [x, y] = view.convertToViewportPoint(t[4]!, t[5]!);
        const h = Math.hypot(t[2]!, t[3]!) || item.height || 0;
        if (![x, y, h, item.width ?? 0].every(Number.isFinite)) continue;
        const [aheadX, aheadY] = view.convertToViewportPoint(t[4]! + t[0]!, t[5]! + t[1]!);
        const turn = turnOf(aheadX! - x!, aheadY! - y!);
        if (++count > (limits.runs ?? MAX_PDF_RUNS)) return { ok: false, error: "too-long" };
        if (turn !== null) placed.push({ text, x: x!, y: y!, w: round(item.width ?? 0), h: round(h), turn });
      }
      page.cleanup();
      pages.push(upright(placed, view.width, view.height));
    }
    return count === 0 ? { ok: false, error: "no-text" } : { ok: true, pages };
  };
  try {
    return await Promise.race([read(), late]);
  } catch (e) {
    return stoppedBy(e, password);
  } finally {
    clearTimeout(timer);
    await letGo(task);
  }
}

/** The most characters a glyph or two can stand for; what says more of a whole line or picture is no spelling. */
const MAX_SPELLED = 16;

/** A string of the file's own: two bytes a letter when it says so first, otherwise one. */
const decoded = (text: string): string =>
  text.startsWith("\xfe\xff") ? text.slice(2).replace(/([^])([^])/g, (_, high: string, low: string) => String.fromCharCode(high.charCodeAt(0) * 256 + low.charCodeAt(0))) : text;

/**
 * A page's text with what the file spells out for a glyph in the glyph's place: the figures and the minus of some fonts
 * are glyphs of their own, that no letter stands for.
 */
function spelledOut(items: readonly TextItem[]): TextItem[] {
  const out: TextItem[] = [];
  const open: { said: string | null; from: number }[] = [];
  for (const item of items) {
    if (item.type?.startsWith("begin")) open.push({ said: typeof item.said === "string" ? decoded(item.said) : null, from: out.length });
    else if (item.type !== undefined) {
      const mark = open.pop();
      if (!mark || mark.said === null || mark.said.length > MAX_SPELLED) continue;
      // (PDF.js puts a space where one text stands far from the next: that is not the glyph, nor where it stands)
      const within = out.slice(mark.from), seen = within.filter((glyph) => glyph.str?.trim()), glyphs = seen.length ? seen : within.slice(-1), [first] = glyphs;
      if (!first?.transform || glyphs.some((glyph) => glyph.transform?.slice(0, 4).join() !== first.transform!.slice(0, 4).join() || !level(first.transform!, glyph.transform!))) continue;
      out.splice(mark.from, within.length, { ...first, str: mark.said, width: glyphs.reduce((sum, glyph) => sum + (glyph.width ?? 0), 0) });
    } else out.push(item);
  }
  return out;
}

/** Do two texts stand on one line, whichever way it goes? */
const level = ([a, b, , , x, y]: number[], [, , , , x2, y2]: number[]): boolean => Math.abs((x2! - x!) * b! - (y2! - y!) * a!) <= 0.1 * (a! * a! + b! * b!);

/** How many quarter turns to the right a text that goes this way is set at (0 reads across, 1 down the page, 3 up it); null for one that slants. */
function turnOf(across: number, down: number): number | null {
  const [long, short] = [Math.max(Math.abs(across), Math.abs(down)), Math.min(Math.abs(across), Math.abs(down))];
  if (short > long * 0.1) return null;
  return long === Math.abs(across) ? (across < 0 ? 2 : 0) : down > 0 ? 1 : 3;
}

/** The page as it is read: the runs that go the way most of its letters do, turned to read across. */
function upright(placed: readonly (PdfRun & { turn: number })[], width: number, height: number): PdfPage {
  const letters = [0, 0, 0, 0];
  for (const run of placed) letters[run.turn]! += run.text.length;
  const most = letters.indexOf(Math.max(...letters));
  const runs = placed.filter((run) => run.turn === most).map(({ text, x, y, w, h }): PdfRun => {
    const [left, top] = most === 1 ? [y, width - x] : most === 2 ? [width - x, height - y] : most === 3 ? [height - y, x] : [x, y];
    return { text, x: round(left!), y: round(top!), w, h };
  });
  return most % 2 ? { width: round(height), height: round(width), runs } : { width: round(width), height: round(height), runs };
}

/** A tenth of a point is finer than any layout needs, and keeps a fixture small. */
const round = (n: number): number => Math.round(n * 10) / 10;
