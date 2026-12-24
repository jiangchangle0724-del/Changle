/**
 * What a PDF spells out for a glyph that is no letter by itself, the minus and the figures of some fonts as a browser
 * prints them: read as what it says, with PDF.js's worker as the app is built with it (scripts/spelled.mjs).
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after } from "node:test";
import { pathToFileURL } from "node:url";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { spelled } from "../scripts/spelled.mjs";
import { cellsOf } from "../src/core/pdfcells";
import { linesOf } from "../src/core/pdftext";
import { pdfPages, type PdfLib } from "../src/web/pdf";
import { makePdf } from "./pdfmake";

const own = readFileSync(new URL("../node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url), "utf8");
const folder = mkdtempSync(join(tmpdir(), "moneylens-worker-"));
writeFileSync(join(folder, "worker.mjs"), spelled(own));
(pdfjs as unknown as { GlobalWorkerOptions: { workerSrc: string } }).GlobalWorkerOptions.workerSrc = pathToFileURL(join(folder, "worker.mjs")).href;
after(() => rmSync(folder, { recursive: true, force: true }));

/** The cells of the one line this draws. */
async function cells(draws: string): Promise<string[]> {
  const read = await pdfPages(pdfjs as unknown as PdfLib, makePdf([{ runs: [{ text: "BALANCE", x: 400, y: 92 }], draws }]));
  assert.ok(read.ok);
  const lines = linesOf(read.pages[0]!);
  assert.equal(lines.length, 1);
  return cellsOf(lines[0]!).map((cell) => cell.text);
}
/** Text at a place, the glyphs inside it as they are written. */
const text = (inside: string, x = 72): string => `BT /F1 9 Tf 1 0 0 1 ${x} 700 Tm ${inside} ET`;
const glyph = (as: string, drawn: string): string => `/Span << /ActualText ${as} >> BDC (${drawn}) Tj EMC`;

test("a glyph that the file spells out is read as what it says: a minus, figures of one width", async () => {
  assert.deepEqual(await cells(text("(~) Tj ($710.00) Tj")), ["~$710.00", "BALANCE"], "nothing spelled out");
  for (const minus of ["<FEFF2212>", "(-)", "<2D>"]) assert.deepEqual(await cells(text(`${glyph(minus, "~")} ($710.00) Tj`)), ["-$710.00", "BALANCE"], minus);
  assert.deepEqual(await cells(text(`${glyph("(7)", "a")} ${glyph("(1)", "b")} ${glyph("(0)", "c")} (.00) Tj`)), ["710.00", "BALANCE"]);
  assert.deepEqual(await cells(text(`($) Tj ${glyph("(71)", "ab")} (0.00) Tj`)), ["$710.00", "BALANCE"]);
  // (a mark within a mark: the one outside says nothing of its own)
  assert.deepEqual(await cells(`/P << /MCID 0 >> BDC ${text(`${glyph("(-)", "~")} (12.34) Tj`)} EMC`), ["-12.34", "BALANCE"]);
});

test("what says more of a whole line, or of nothing on it, leaves the line as it is drawn", async () => {
  assert.deepEqual(await cells(text(`/Span << /ActualText (Transactions of the month of November) >> BDC (KITEFIELD BOOKS) Tj EMC`)), ["KITEFIELD BOOKS", "BALANCE"]);
  assert.deepEqual(await cells(`/Span << /ActualText (-) >> BDC EMC ${text("(12.34) Tj")}`), ["12.34", "BALANCE"]);
  assert.deepEqual(await cells(`${text("(12.34) Tj")} EMC`), ["12.34", "BALANCE"]);
});

test("a worker written another way stops the build, rather than losing the minus again", () => {
  assert.notEqual(spelled(own), own);
  assert.throws(() => spelled(own.replaceAll("beginMarkedContentProps", "beginMarkedContentOther")), /spelled\.mjs/);
  assert.throws(() => spelled("self.x=1"), /spelled\.mjs/);
});
