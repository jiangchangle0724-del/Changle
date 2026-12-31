/**
 * A PDF file to the runs of text on its pages (src/web/pdf.ts), with PDF.js under Node. Every PDF
 * here is written by the test (tests/pdfmake.ts): none is a bank's (SEC-12).
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { MAX_RUN_CHARS } from "../src/core/pdftext";
import { sniff } from "../src/core/sniff";
import { pdfPages, type PdfLib } from "../src/web/pdf";
import { makePdf } from "./pdfmake";

const lib = pdfjs as unknown as PdfLib;

test("a PDF's text comes out as runs, each where it sits on its page", async () => {
  const bytes = makePdf([
    { runs: [{ text: "Opening balance", x: 72, y: 100 }, { text: "1,000.00", x: 500, y: 100 }, { text: "Oct 02", x: 72, y: 114 }, { text: "CAFE (MAPLE) #12", x: 130, y: 114 }, { text: "4.50", x: 420, y: 114, size: 12 }] },
    { width: 792, height: 612, runs: [{ text: "Page 2", x: 40, y: 30 }] },
  ]);
  assert.deepEqual(sniff(bytes), { kind: "pdf" });
  const read = await pdfPages(lib, bytes);
  assert.ok(read.ok);
  assert.deepEqual(read.pages.map((page) => [page.width, page.height]), [[612, 792], [792, 612]]);
  assert.deepEqual(
    read.pages[0]!.runs.map((run) => [run.text, run.x, run.y, run.h]),
    [["Opening balance", 72, 100, 9], ["1,000.00", 500, 100, 9], ["Oct 02", 72, 114, 9], ["CAFE (MAPLE) #12", 130, 114, 9], ["4.50", 420, 114, 12]],
  );
  // a run has a width: the reader tells columns apart by where a number ends
  assert.ok(read.pages[0]!.runs.every((run) => run.w > 10 && run.w < 100));
  assert.deepEqual(read.pages[1]!.runs.map((run) => [run.text, run.x, run.y]), [["Page 2", 40, 30]]);
});

test("a page's text is what reads the way most of it does: no code up the margin, no stamp across, and a page on its side turned upright", async () => {
  const lines = [{ text: "Oct 02", x: 72, y: 114 }, { text: "CAFE MAPLE", x: 130, y: 114 }, { text: "4.50", x: 420, y: 114 }, { text: "Oct 03", x: 72, y: 126 }, { text: "NORTH SHORE GROCER", x: 130, y: 126 }, { text: "82.17", x: 416, y: 126 }];
  const pagesOf = async (page: Parameters<typeof makePdf>[0][number]) => {
    const read = await pdfPages(lib, makePdf([page]));
    assert.ok(read.ok);
    return read.pages;
  };
  const [plain] = await pagesOf({ runs: lines });
  assert.deepEqual(plain!.runs.map((run) => [run.text, run.x, run.y]), lines.map((run) => [run.text, run.x, run.y]));
  assert.deepEqual(await pagesOf({ runs: [...lines, { text: "INV10001_1234567", x: 20, y: 114, size: 6, turn: 90 }, { text: "INV10001_1234567", x: 600, y: 114, size: 6, turn: -90 }, { text: "COPY", x: 200, y: 160, size: 90, turn: 45 }] }), [plain]);
  // the same page printed on its side, either way, and upside down; and one the file says to show turned
  const near = (got: typeof plain, how: string): void => {
    assert.deepEqual([got!.width, got!.height], [612, 792], how);
    assert.deepEqual(got!.runs.map((run) => run.text), lines.map((run) => run.text), how);
    got!.runs.forEach((run, i) => assert.ok(Math.abs(run.x - lines[i]!.x) < 0.2 && Math.abs(run.y - lines[i]!.y) < 0.2 && Math.abs(run.w - plain!.runs[i]!.w) < 0.2, `${how}: ${JSON.stringify(run)}`));
  };
  near((await pagesOf({ width: 792, height: 612, runs: lines.map((run) => ({ ...run, x: run.y, y: 612 - run.x, turn: 90 })) }))[0], "reading up");
  near((await pagesOf({ width: 792, height: 612, runs: lines.map((run) => ({ ...run, x: 792 - run.y, y: run.x, turn: -90 })) }))[0], "reading down");
  near((await pagesOf({ runs: lines.map((run) => ({ ...run, x: 612 - run.x, y: 792 - run.y, turn: 180 })) }))[0], "upside down");
  near((await pagesOf({ width: 792, height: 612, rotate: 90, runs: lines.map((run) => ({ ...run, x: run.y, y: 612 - run.x, turn: 90 })) }))[0], "shown turned");
});

test("a page that names a font, a picture or a look its file does not have is read on, every word of it", async () => {
  const runs = [{ text: "Oct 02", x: 72, y: 114 }, { text: "CAFE MAPLE", x: 130, y: 114 }, { text: "4.50", x: 420, y: 114 }];
  const texts = async (draws?: string) => {
    const read = await pdfPages(lib, makePdf([{ runs, ...(draws ? { draws } : {}) }]));
    assert.ok(read.ok, draws);
    return read.pages[0]!.runs.map((run) => run.text);
  };
  const all = await texts();
  assert.deepEqual(all, runs.map((run) => run.text));
  for (const draws of ["/Lost gs", "/Lost Do", "/Lost sh", "/Lost cs 1 scn"]) assert.deepEqual(await texts(draws), all, draws);
  assert.deepEqual(await texts("BT /Lost 9 Tf 1 0 0 1 72 700 Tm (KITEFIELD BOOKS) Tj ET"), ["KITEFIELD BOOKS", ...all]);
});

test("a PDF past the limits, or not readable, is refused (IMP-4, T-11)", async () => {
  const error = async (bytes: Uint8Array, limits = {}): Promise<string> => {
    const read = await pdfPages(lib, bytes, limits);
    return read.ok ? "ok" : read.error;
  };
  const one = makePdf([{ runs: [{ text: "Balance", x: 72, y: 100 }] }]);
  assert.equal(await error(one), "ok");
  assert.equal(await error(one, { bytes: 100 }), "too-big");
  assert.equal(await error(makePdf([{ runs: [{ text: "1", x: 72, y: 100 }] }, { runs: [{ text: "2", x: 72, y: 100 }] }, { runs: [{ text: "3", x: 72, y: 100 }] }]), { pages: 2 }), "too-long");
  assert.equal(await error(makePdf([{ runs: Array.from({ length: 30 }, (_, i) => ({ text: `run ${i}`, x: 72, y: 20 + i * 12 })) }]), { runs: 20 }), "too-long");
  // a file that never finishes is given up on, and what was started for it is torn down
  let destroyed = 0;
  const stuck: PdfLib = { getDocument: () => ({ promise: new Promise(() => {}), destroy: async () => void destroyed++ }) };
  assert.deepEqual(await pdfPages(stuck, one, { ms: 20 }), { ok: false, error: "too-slow" });
  assert.equal(destroyed, 1);
  // A reader still busy with the file never answers when told to let it go. The page is not held up by that: the wait
  // for the answer is a short one, and whoever started the reader ends it.
  const deaf: PdfLib = { getDocument: () => ({ promise: new Promise(() => {}), destroy: () => new Promise(() => {}) }) };
  const began = Date.now();
  assert.deepEqual(await pdfPages(deaf, one, { ms: 20 }), { ok: false, error: "too-slow" });
  assert.ok(Date.now() - began < 5000, "waited on a reader that does not answer");
  // (and one that fails at being told so changes nothing)
  const rude: PdfLib = {
    getDocument: () => ({
      promise: new Promise(() => {}),
      destroy: () => {
        throw new Error("gone already");
      },
    }),
  };
  assert.deepEqual(await pdfPages(rude, one, { ms: 20 }), { ok: false, error: "too-slow" });
  // one that needs a password
  const locked: PdfLib = { getDocument: () => ({ promise: Promise.reject(Object.assign(new Error("No password given"), { name: "PasswordException" })), destroy: async () => {} }) };
  assert.deepEqual(await pdfPages(locked, one), { ok: false, error: "locked" });
  assert.deepEqual(await pdfPages(locked, one, {}, "fern"), { ok: false, error: "locked", wrong: true });
  // a scan has pages and no text
  assert.equal(await error(makePdf([{ runs: [] }, { runs: [] }])), "no-text");
  // not a PDF inside, or cut short
  assert.equal(await error(new TextEncoder().encode("%PDF-1.4\nnot really a pdf")), "malformed");
  assert.equal(await error(one.slice(0, 200)), "malformed");
  assert.equal(await error(new Uint8Array(0)), "malformed");
  // PDF.js's own verdict on such a file comes with its name: the file cannot be opened at all
  assert.deepEqual(await pdfPages(lib, new TextEncoder().encode("%PDF-1.4\nnot really a pdf")), { ok: false, error: "malformed", cause: "InvalidPDFException" });
  // Any other error is the reader's own trouble with the file, told apart by its name. Only a name is passed on, and only
  // one that is a plain word: an error's message can quote the file (OBS-1).
  const failing = (name: unknown): PdfLib => ({ getDocument: () => ({ promise: Promise.reject(Object.assign(new Error("CAFE MAPLE 4.50"), { name })), destroy: async () => {} }) });
  assert.deepEqual(await pdfPages(failing("TypeError"), one), { ok: false, error: "malformed", cause: "TypeError" });
  assert.deepEqual(await pdfPages(failing("CAFE MAPLE 4.50"), one), { ok: false, error: "malformed" });
  assert.deepEqual(await pdfPages(failing(42), one), { ok: false, error: "malformed" });
});

test("a run of text longer than any line of a statement is cut before it leaves the worker (SEC-15, finding 6)", async () => {
  // (PDF.js breaks a long line written by pdfmake.ts into pieces, so one item as long as a crafted file's is given here)
  const items = [
    { str: "X".repeat(MAX_RUN_CHARS + 500), transform: [10, 0, 0, 10, 10, 700], width: 400, height: 10 },
    { str: "4.50", transform: [10, 0, 0, 10, 500, 680], width: 20, height: 10 },
  ];
  const page = { getViewport: () => ({ width: 612, height: 792, convertToViewportPoint: (x: number, y: number) => [x, 792 - y] }), getTextContent: async () => ({ items }), cleanup: () => undefined };
  const crafted: PdfLib = { getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => page }), destroy: async () => undefined }) };
  const read = await pdfPages(crafted, new Uint8Array(10));
  assert.ok(read.ok);
  assert.deepEqual(read.pages[0]!.runs.map((run) => run.text.length), [MAX_RUN_CHARS, 4]);
});

test("a statement with a password opens with it, and with no other", async () => {
  const pages = [{ runs: [{ text: "Willow Savings", x: 72, y: 72 }, { text: "$1,204.17", x: 300, y: 90 }] }], shut = makePdf(pages, "fern0612");
  assert.ok(!Buffer.from(shut).includes("Willow"), "what it says is not in it as it stands");
  assert.deepEqual(await pdfPages(lib, shut), { ok: false, error: "locked" });
  assert.deepEqual(await pdfPages(lib, shut, {}, "fern"), { ok: false, error: "locked", wrong: true });
  assert.deepEqual(await pdfPages(lib, shut, {}, "fern0612"), await pdfPages(lib, makePdf(pages)));
  // (one that anyone may open, and only its maker may change, asks for nothing)
  assert.deepEqual(await pdfPages(lib, makePdf(pages, "")), await pdfPages(lib, makePdf(pages)));
});
