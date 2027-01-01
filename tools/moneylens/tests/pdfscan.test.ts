/**
 * A PDF whose pages are pictures (src/web/pdfdraw.ts): told from one with text, its pages made into pictures within their
 * limits, and what scanners write opened by what is in the worker for scans (scripts/spelled.mjs, web/app/pdfscans.ts).
 * Every page is made up here (SEC-12). Drawing itself needs a browser: scripts/check-app.ts.
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after } from "node:test";
import { pathToFileURL } from "node:url";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { spelled, unpacked } from "../scripts/spelled.mjs";
import { opening, pdfPages, type PdfLib } from "../src/web/pdf";
import { isScan, MAX_DRAWN, pdfPictures, pictured } from "../src/web/pdfdraw";
import { makePdf, type MadePage } from "./pdfmake";

const own = readFileSync(new URL("../node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url), "utf8"), folder = mkdtempSync(join(tmpdir(), "moneylens-scans-"));
writeFileSync(join(folder, "worker.mjs"), unpacked(spelled(own)));
(pdfjs as unknown as { GlobalWorkerOptions: { workerSrc: string } }).GlobalWorkerOptions.workerSrc = pathToFileURL(join(folder, "worker.mjs")).href;
const g = globalThis as Record<string, unknown>;
g.MoneyLensScans = Object.fromEntries(await Promise.all(["jbig2", "openjpeg"].map(async (name) => [`${name}_nowasm_fallback.js`, ((await import(`../node_modules/pdfjs-dist/wasm/${name}_nowasm_fallback.js`)) as { default: unknown }).default])));
after(() => rmSync(folder, { recursive: true, force: true }));
const lib = pdfjs as unknown as PdfLib, bytes = (text: string): Uint8Array => new Uint8Array(Buffer.from(text, "base64"));

/** Black on white, 64 by 48: a block and a bar, 704 dots of black. As a fax codes it, and as JPEG 2000. */
const FAX = { says: "/Width 64 /Height 48 /ColorSpace /DeviceGray /BitsPerComponent 1 /Filter /CCITTFaxDecode /DecodeParms << /K -1 /Columns 64 /Rows 48 /BlackIs1 true >>", bytes: bytes("JqB4b//8ijf/////////+P//kUL//x///+ACACA=") };
const J2K = { says: "/Width 64 /Height 48 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /JPXDecode", bytes: bytes("/0//UQApAAAAAABAAAAAMAAAAAAAAAAAAAAAQAAAADAAAAAAAAAAAAABBwEB/1IADAAAAAEAAQQEAAH/XAAHQEBISFD/ZAAlAAFDcmVhdGVkIGJ5IE9wZW5KUEVHIHZlcnNpb24gMi41LjT/kAAKAAAAAAHtAAH/k9+GnoApIj9y62NKUoM0c6RyDBnufP8aHGjBMAC1E5s4XlIZtR05PTT14Z0yfRW33GfYAAGEhLl/RFSbpSsxJE1mZmZlxoAR+Ul8hBDdFEHsZwT96IRovwm3rnn/fs2wn/9s2FX9AAwkIp+dRhIRzCAGUhHuGDCQjJ58Fh+91xtBMSk5znOc5znOc5z4YNPUWkEZAAAYSES3MowkI5hADKQj3DBhIRk8+Cw/e642gmJSc5znOc5znOc58MGnPCFWap2pQAMJCJbmUYSEcwgBlIRzCAGUhFtclyz/IQzbOZjEpOc5znOc5znOc5+cHT/mReAAAAwkIxAkYSEhAaAYSEe4YMJCX2cYd5zbvWpSc5znOc5znOdExD5l1AAAAMJCMQJGEhIQGgGEhHuGDCQl9nGHec271qUnOc5znOc5znRMQ8/Arn4K8PtEwI9N+9GkBgRzCCFNK54rTBmyRyf1bGCIeyES4Tb7NYUXvvYJvoeCljIO/38uQzjT/yEb6AFK3R1FfXOa8ypaS7D3iwwkJUqv8kdlhPOIi/euaZVUZY0ROg8zMDzNIjelQR0vO5C0o82IPaVAjVQjQglLmxB7SoEamzqIJS5sQe0qBGck1tdbzVD339mjTiXCpqS2Bdhu/9k=") };
const over = (w: number, h: number, x = 0, y = 0): string => `q ${w} 0 0 ${h} ${x} ${y} cm /X1 Do Q`;
const words = [{ text: "Everyday chequing account", x: 40, y: 60 }, { text: "Statement period Dec 1, 2026 to Dec 31, 2026", x: 40, y: 80 }];

test("what scanners write is opened with what is in the worker for scans: a fax's coding, and JPEG 2000", async () => {
  for (const [name, picture, dark] of [["fax", FAX, 704], ["jpeg 2000", J2K, 704]] as const) {
    const task = lib.getDocument({ ...opening(makePdf([{ runs: [], picture, draws: over(612, 792) }])), useWasm: false });
    const page = (await (await task.promise).getPage(1)) as unknown as { getOperatorList(how: object): Promise<{ fnArray: number[]; argsArray: unknown[][] }>; objs: { get(name: string, come: (seen: { width: number; height: number; data: Uint8Array }) => void): void } };
    const { fnArray, argsArray } = await page.getOperatorList({ intent: "print", annotationMode: 0 }), at = fnArray.indexOf((pdfjs as unknown as { OPS: Record<string, number> }).OPS.paintImageXObject!);
    assert.ok(at >= 0, `${name}: nothing was drawn`);
    const { width, height, data } = await new Promise<{ width: number; height: number; data: Uint8Array }>((come) => page.objs.get(argsArray[at]![0] as string, come)), each = data.length / (width * height);
    // (one bit a dot, or one byte or more for each)
    const black = each < 1 ? width * height - [...data].reduce((sum, byte) => sum + byte.toString(2).replace(/0/g, "").length, 0) : Array.from({ length: width * height }, (_, i) => data[i * each]!).filter((v) => v < 128).length;
    assert.deepEqual([width, height, black], [64, 48, dark], name);
    await task.destroy();
  }
});

test("a scan is told from a PDF with text by how much of its first page is a picture, in one piece or in strips", async () => {
  const scan = async (page: Partial<MadePage>): Promise<boolean> => isScan(lib, makePdf([{ runs: words, picture: FAX, ...page }]));
  assert.equal(await scan({ draws: over(612, 792) }), true);
  assert.equal(await scan({ draws: over(560, 700, 20, 40), rotate: 90 }), true);
  assert.equal(await scan({ draws: [0, 1, 2, 3].map((n) => over(612, 198, 0, n * 198)).join("\n") }), true);
  assert.equal(await scan({ draws: over(140, 50, 40, 720) }), false, "a bank's own mark");
  assert.equal(await scan({}), false);
  assert.equal(await isScan(lib, new Uint8Array([1, 2, 3])), false);
  // (and one with nothing on it but the picture has no text to take out)
  assert.deepEqual(await pdfPages(lib, makePdf([{ runs: [], picture: FAX, draws: over(612, 792) }])), { ok: false, error: "no-text" });
  // what is moved and turned on the way to the page is followed
  const OPS = { save: 1, restore: 2, transform: 3, paintImageXObject: 4, paintFormXObjectBegin: 5, paintFormXObjectEnd: 6, paintImageMaskXObject: 7, paintInlineImageXObject: 8 };
  const of = (...steps: [number, unknown?][]): number => Math.round(pictured({ fnArray: steps.map(([fn]) => fn), argsArray: steps.map(([, args]) => args) }, OPS, 10_000) * 100);
  assert.equal(of([3, [0, 100, -50, 0, 100, 0]], [4]), 50);
  assert.equal(of([1], [3, [100, 0, 0, 100, 0, 0]], [2], [4]), 0);
  assert.equal(of([5, [new Float32Array([2, 0, 0, 2, 0, 0])]], [1], [3, [25, 0, 0, 50, 0, 0]], [7], [2], [6], [3, [50, 0, 0, 50, 0, 0]], [8]), 75);
  assert.equal(of([3, [300, 0, 0, 300, 0, 0]], [4]), 100);
});

test("a scan's pages are made into pictures as wide as they are to be, one after the other, within their limits", async () => {
  const was = Object.getOwnPropertyDescriptor(g, "document"), drawn: { width: number; height: number; scale: number }[] = [], canvases: { width: number; height: number }[] = [];
  g.document = { createElement: () => { const canvas = { width: 0, height: 0, toBlob: (done: (dots: Blob) => void) => done(new Blob([`${canvas.width}x${canvas.height}`])) }; canvases.push(canvas); return canvas; } };
  const paper = (sizes: readonly (readonly [number, number])[], how: { fails?: number; opens?: unknown } = {}): PdfLib => ({ getDocument: () => ({
    promise: how.opens === undefined ? Promise.resolve({ numPages: sizes.length, getPage: async (n: number) => ({
      getViewport: ({ scale }: { scale: number }) => ({ width: sizes[n - 1]![0] * scale, height: sizes[n - 1]![1] * scale, scale }), cleanup: () => undefined,
      render: ({ viewport, canvas }: { viewport: { width: number; height: number; scale: number }; canvas: { width: number } }) => { drawn.push({ ...viewport, width: canvas.width }); return { promise: n === how.fails ? Promise.reject(new Error("no such picture")) : Promise.resolve(), cancel: () => undefined }; },
    }) }) : Promise.reject(how.opens), destroy: async () => undefined }) }) as unknown as PdfLib;
  const file = { name: "Scan 12.PDF", lastModified: 1_798_000_000_000 }, wide = (w: number, h: number): number => (w > h ? 2560 : 1440);
  try {
    const made = await pdfPictures(paper([[612, 792], [792, 612]]), new Uint8Array(4), file, { wide });
    assert.ok(made.ok);
    assert.deepEqual(made.pictures.map((picture) => [picture.name, picture.type, picture.lastModified]), [["Scan 12-1.jpg", "image/jpeg", file.lastModified], ["Scan 12-2.jpg", "image/jpeg", file.lastModified]]);
    assert.deepEqual(await Promise.all(made.pictures.map((picture) => picture.text())), ["1440x1864", "2560x1978"]);
    // (none of them is held on to)
    assert.ok(canvases.length === 2 && canvases.every((canvas) => canvas.width === 0 && canvas.height === 0));
    // nobody waits any more: the pages after that are not drawn
    let asked = 0;
    drawn.length = 0;
    await pdfPictures(paper(Array.from({ length: 9 }, () => [612, 792] as const)), new Uint8Array(4), file, { wide, here: () => ++asked < 4 });
    assert.equal(drawn.length, 3);
    const why = async (paper: PdfLib, bytes = new Uint8Array(4)): Promise<string> => { const made = await pdfPictures(paper, bytes, file, { wide }); return made.ok ? "drawn" : made.error; };
    assert.equal(await why(paper(Array.from({ length: MAX_DRAWN + 1 }, () => [612, 792] as const))), "too-long");
    assert.equal(await why(paper([[612, 792]]), new Uint8Array(10 * 1024 * 1024 + 1)), "too-big");
    assert.equal(await why(paper([[612, 792], [612, 792]], { fails: 2 })), "malformed");
    assert.equal(await why(paper([[0, 792]])), "malformed");
    assert.equal(await why(paper([], { opens: Object.assign(new Error("locked"), { name: "PasswordException" }) })), "locked");
    assert.ok(canvases.every((canvas) => canvas.width === 0 && canvas.height === 0));
  } finally {
    if (was) Object.defineProperty(g, "document", was);
    else delete g.document;
  }
});

test("the build stops, instead of doing nothing, where PDF.js asks for its parts in another way", () => {
  assert.throws(() => unpacked("await(import(`${x}other.js`))"), /in 0 places/);
  assert.equal((unpacked(own).match(/MoneyLensScans/g) ?? []).length, 1);
});
