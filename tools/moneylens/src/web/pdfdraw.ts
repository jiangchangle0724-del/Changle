/**
 * A scan: a PDF whose pages are pictures, with no text to take out (or some a scanner added). Its pages are drawn, each as
 * large as a picture chosen by itself is read at, and go to the reader of pictures (IMP-4 as amended, 31 December 2026).
 *
 * Nothing in the file is run and nothing is fetched, as when its text is read (`opening` in pdf.ts); it is drawn on a
 * canvas nobody sees, on this device. What a scanner's kinds of picture are opened with is in the worker for scans
 * (web/app/pdfscans.ts). Limits: 10 MB, `MAX_DRAWN` pages, `PAGE_MS` for each.
 */
import { MAX_FILE_BYTES } from "../core/sniff";
import { letGo, opening, type PdfError, type PdfLib, stoppedBy } from "./pdf";

/** Each page is some seconds' reading: a statement has a handful. */
export const MAX_DRAWN = 24;
const PAGE_MS = 20_000;
/** No scanner makes a picture of more dots than this; what says it is one is not opened. */
const MOST_DOTS = 80_000_000;

type Drawn = {
  getViewport(options: { scale: number }): { width: number; height: number };
  /** What the page is drawn by, one step after the other; `OPS` has their numbers. */
  getOperatorList(options: object): Promise<{ fnArray: readonly number[]; argsArray: readonly unknown[] }>;
  render(options: object): { promise: Promise<void>; cancel(): void };
  cleanup(): void;
};
type Doc = { numPages: number; getPage(n: number): Promise<Drawn> };
type Matrix = readonly number[];

/** Not for the screen: drawn at once, and without what was written on the page later. */
const HOW = { intent: "print", annotationMode: 0 };
const times = (a: Matrix, b: Matrix): Matrix => [a[0]! * b[0]! + a[2]! * b[1]!, a[1]! * b[0]! + a[3]! * b[1]!, a[0]! * b[2]! + a[2]! * b[3]!, a[1]! * b[2]! + a[3]! * b[3]!, a[0]! * b[4]! + a[2]! * b[5]! + a[4]!, a[1]! * b[4]! + a[3]! * b[5]! + a[5]!];

/** How much of a page its pictures cover, from 0 to 1: a scanner can cut one into strips. */
export function pictured({ fnArray, argsArray }: { fnArray: readonly number[]; argsArray: readonly unknown[] }, ops: Readonly<Record<string, number>>, area: number): number {
  let at: Matrix = [1, 0, 0, 1, 0, 0], sum = 0;
  const kept: Matrix[] = [], matrix = (args: unknown): Matrix | null => (Array.isArray(args) || ArrayBuffer.isView(args) ? Array.from(args as ArrayLike<number>) : null);
  fnArray.forEach((fn, i) => {
    const args = argsArray[i];
    if (fn === ops.save) kept.push(at);
    else if (fn === ops.restore || fn === ops.paintFormXObjectEnd) at = kept.pop() ?? at;
    else if (fn === ops.transform) at = times(at, matrix(args) ?? [1, 0, 0, 1, 0, 0]);
    else if (fn === ops.paintFormXObjectBegin) kept.push(at), (at = times(at, matrix((args as unknown[] | null)?.[0]) ?? [1, 0, 0, 1, 0, 0]));
    else if (fn === ops.paintImageXObject || fn === ops.paintImageMaskXObject || fn === ops.paintInlineImageXObject) sum += Math.abs(at[0]! * at[3]! - at[1]! * at[2]!);
  });
  return Math.min(1, sum / area);
}

/** Some step's answer, or the end of the time one has. */
function clocked(): { timely: <T>(step: Promise<T>) => Promise<T>; stop: () => void } {
  let clock: ReturnType<typeof setTimeout> | undefined;
  return {
    timely: (step) => Promise.race([step, new Promise<never>((_, reject) => { clearTimeout(clock); clock = setTimeout(() => reject(new TooSlow()), PAGE_MS); })]),
    stop: () => clearTimeout(clock),
  };
}
class TooSlow extends Error {}

/** Is a PDF whose text is no statement a scan all the same, its first page a picture for the most part? A scanner can add words of its own, or what it took the page to say. */
export async function isScan(lib: PdfLib, bytes: Uint8Array, password?: string): Promise<boolean> {
  const task = lib.getDocument({ ...opening(bytes, password), maxImageSize: MOST_DOTS }), { timely, stop } = clocked();
  try {
    const page = await timely(((await timely(task.promise)) as unknown as Doc).getPage(1)), { width, height } = page.getViewport({ scale: 1 });
    return pictured(await timely(page.getOperatorList(HOW)), (lib as { OPS?: Readonly<Record<string, number>> }).OPS ?? {}, width * height) >= 0.5;
  } catch {
    return false;
  } finally {
    stop();
    await letGo(task);
  }
}

/** The pages of a PDF as pictures, or why there are none. `wide`: how many dots across a page of this size is drawn. `here`: whether anybody still waits. */
export async function pdfPictures(lib: PdfLib, bytes: Uint8Array, { name, lastModified }: { name: string; lastModified: number }, { wide, password, here = () => true }: { wide: (width: number, height: number) => number; password?: string | undefined; here?: () => boolean }): Promise<{ ok: true; pictures: File[] } | { ok: false; error: PdfError }> {
  if (bytes.length > MAX_FILE_BYTES) return { ok: false, error: "too-big" };
  const task = lib.getDocument({ ...opening(bytes, password), useWasm: false, maxImageSize: MOST_DOTS }), { timely, stop } = clocked();
  try {
    const doc = (await timely(task.promise)) as unknown as Doc, pictures: File[] = [];
    if (doc.numPages > MAX_DRAWN) return { ok: false, error: "too-long" };
    for (let n = 1; n <= doc.numPages && here(); n++) {
      const page = await timely(doc.getPage(n)), one = page.getViewport({ scale: 1 });
      if (!(one.width > 0 && one.height > 0)) return { ok: false, error: "malformed" };
      const viewport = page.getViewport({ scale: wide(one.width, one.height) / one.width }), canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const drawing = page.render({ canvas, viewport, background: "white", ...HOW });
      try {
        await timely(drawing.promise);
        const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.94));
        if (!blob) return { ok: false, error: "malformed" };
        pictures.push(new File([blob], `${name.replace(/\.pdf$/i, "")}-${n}.jpg`, { type: "image/jpeg", lastModified }));
      } catch (error) {
        drawing.cancel();
        throw error;
      } finally {
        // (an iPhone counts a canvas against the page until it is let go of)
        canvas.width = canvas.height = 0;
        page.cleanup();
      }
    }
    return { ok: true, pictures };
  } catch (error) {
    return { ok: false, error: error instanceof TooSlow ? "too-slow" : stoppedBy(error, password).error };
  } finally {
    stop();
    await letGo(task);
  }
}
