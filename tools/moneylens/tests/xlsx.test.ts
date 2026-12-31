/** An Excel workbook's first sheet as CSV text (src/core/xlsx.ts), and the zip it comes in. Every sheet here is invented (SEC-12). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { constants, deflateRawSync } from "node:zlib";
import { readFile } from "../src/app/importing";
import { sheetText } from "../src/core/xlsx";
import { inflate } from "../src/core/zip";
import { column, excelDay, workbook, zipOf, type Cell } from "./workbook";

const text = (bytes: Uint8Array): string => {
  const read = sheetText(bytes);
  assert.ok(read.ok, JSON.stringify(read));
  return read.text;
};
/** Numbers that look like chance, the same every time. */
const chance = (seed: number) => (): number => ((seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648), seed / 2_147_483_648);

test("words, numbers, days and times, as Excel writes them and as other programs do", () => {
  const rows: Cell[][] = [["Date", "What", "Amount"], [{ days: excelDay("2026-12-22 16:48:07") }, 'MAPLE "CAFE", LANGLEY', -25.5], [{ days: excelDay("2026-12-03"), style: 1 }, "a & b < c\nd", 1234.56], [null, "", { days: 0.75, style: 5 }], [], ["last", null, 0.1 + 0.2]];
  const said = `Date,What,Amount\n2026-12-22 16:48:07,"MAPLE ""CAFE"", LANGLEY",-25.5\n2026-12-03,"a & b < c\nd",1234.56\n,,18:00:00\n\nlast,,0.3\n`;
  assert.equal(text(workbook([rows])), said);
  assert.equal(text(workbook([rows], { inline: true })), said, "with its words in the cells themselves");
  assert.equal(text(workbook([rows], { prefix: "x" })), said, "with a prefix on every name");
});

test("the first sheet is the one the workbook names first, whichever file it is in", () => {
  assert.equal(text(workbook([[["first"]], [["second"]], [["third"]]], { first: 3 })), "first\n");
});

test("a workbook that counts its days from 1904, and Excel's own mistake about 1900", () => {
  const day = excelDay("2026-12-22");
  assert.equal(text(workbook([[[{ days: day - 1462, style: 1 }]]], { from1904: true })), "2026-12-22\n");
  assert.equal(text(workbook([[[{ days: 59, style: 1 }], [{ days: 61, style: 1 }]]])), "1900-02-28\n1900-03-01\n");
});

test("columns past Z, and what is past the limit left out", () => {
  assert.deepEqual([0, 25, 26, 51, 52, 701, 702].map(column), ["A", "Z", "AA", "AZ", "BA", "ZZ", "AAA"]);
  const wide = Array.from({ length: 130 }, (_, i): Cell => `c${i}`);
  assert.equal(text(workbook([[wide]])).trim().split(",").length, 100);
});

test("what a Japanese name sounds like is not read as part of it, and a formula is what it came to", () => {
  const sheet = `<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1"><f>SUM(A1:A9)</f><v>12.5</v></c><c r="C1" t="str"><f>A1</f><v>said</v></c><c r="D1" t="b"><v>1</v></c></row></sheetData></worksheet>`;
  const strings = `<sst><si><r><t>東京</t></r><r><t xml:space="preserve"> 店</t></r><rPh sb="0" eb="2"><t>トウキョウ</t></rPh><phoneticPr fontId="1"/></si></sst>`;
  assert.equal(text(zipOf([{ name: "xl/worksheets/sheet1.xml", from: sheet }, { name: "xl/sharedStrings.xml", from: strings }])), "東京 店,12.5,said,1\n");
});

test("a zip with a password, a zip of something else, and what is no zip", () => {
  assert.deepEqual(sheetText(zipOf([{ name: "支付宝交易明细.csv", from: "x", lock: { password: "123456" } }])), { ok: false, why: "locked" });
  assert.deepEqual(sheetText(zipOf([{ name: "word/document.xml", from: "<w/>" }])), { ok: false, why: "no-sheet" });
  assert.deepEqual(sheetText(new TextEncoder().encode("PK\x03\x04 and nothing more")), { ok: false, why: "no-sheet" });
  assert.deepEqual(sheetText(new Uint8Array()), { ok: false, why: "no-sheet" });
});

test("a zip that says less than it holds, or far more, is not unpacked past what it says", () => {
  const sheet = `<worksheet><sheetData>${"<row><c><v>1</v></c></row>".repeat(5000)}</sheetData></worksheet>`, name = "xl/worksheets/sheet1.xml";
  assert.ok(sheetText(zipOf([{ name, from: sheet }])).ok);
  for (const size of [0, 10, sheet.length - 1, sheet.length + 1, 41 * 1024 * 1024, 0xffffffff]) assert.deepEqual(sheetText(zipOf([{ name, from: sheet, size }])), { ok: false, why: "no-sheet" }, String(size));
});

test("a damaged workbook is refused or read, and never waited for", () => {
  const whole = workbook([Array.from({ length: 60 }, (_, i): Cell[] => [{ days: 46_000 + i, style: 1 }, `MAPLE ${i % 7}`, i * 1.25])]), next = chance(7), start = Date.now();
  for (let i = 0; i < 400; i++) {
    const bytes = whole.slice(0, i % 4 ? whole.length : Math.floor(next() * whole.length));
    for (let n = 0; n < 1 + (i % 5); n++) bytes[Math.floor(next() * bytes.length)] = Math.floor(next() * 256);
    const read = sheetText(bytes);
    assert.equal(typeof read.ok, "boolean");
  }
  assert.ok(Date.now() - start < 10_000);
});

test("unpacks what zlib packs, however it was packed", () => {
  const next = chance(42);
  for (let i = 0; i < 300; i++) {
    const length = Math.floor(next() ** 3 * 40_000), kinds = 1 + Math.floor(next() * (i % 3 ? 8 : 256)), plain = new Uint8Array(length).map(() => Math.floor(next() * kinds));
    // (long repeats, for spans that lie far back)
    if (i % 4 === 0 && length > 2000) plain.set(plain.subarray(0, Math.floor(length / 3)), Math.floor(length / 2));
    const strategy = i % 5 === 0 ? constants.Z_FIXED : i % 7 === 0 ? constants.Z_HUFFMAN_ONLY : constants.Z_DEFAULT_STRATEGY;
    const packed = deflateRawSync(plain, { level: i % 10, strategy, memLevel: 1 + (i % 9) });
    assert.deepEqual(Buffer.from(inflate(new Uint8Array(packed), length)), Buffer.from(plain), `${i}`);
  }
  assert.throws(() => inflate(new Uint8Array([0x07]), 1));
  assert.throws(() => inflate(new Uint8Array(), 0));
});

test("a bank's statement in a workbook is read as its CSV is, layout and all", () => {
  const lines: [string, string, number, number][] = [["2026-10-02", "MAPLE CAFE", -12.5, 987.5], ["2026-10-03", "MAPLE PAYROLL", 1200, 2187.5], ["2026-10-14", "INVENTED GROCER, LANGLEY", -84.31, 2103.19], ["2026-10-29", "MAPLE TRANSIT", -3.15, 2100.04]];
  const hints = { currency: "CAD", today: "2026-12-21" }, head = ["Date", "Description", "Amount", "Balance"];
  const csv = readFile(new TextEncoder().encode(`${head.join(",")}\n${lines.map(([day, what, amount, left]) => [day, `"${what}"`, amount.toFixed(2), left.toFixed(2)].join(",")).join("\n")}\n`), hints);
  for (const days of [false, true]) {
    const xlsx = readFile(workbook([[head, ...lines.map(([day, ...rest]): Cell[] => [days ? { days: excelDay(day), style: 1 } : day, ...rest])], [["Another sheet"]]]), hints);
    assert.ok(csv.is === "read" && xlsx.is === "read");
    assert.deepEqual(xlsx.statements, csv.statements);
    assert.deepEqual(xlsx.layout, csv.layout);
  }
});

test("what is no workbook is said to be a zip, and an old one with nothing in it is no statement", () => {
  const hints = { currency: "CAD", today: "2026-12-21" };
  assert.deepEqual(readFile(zipOf([{ name: "a.csv", from: "x", lock: { password: "123456" } }]), hints), { is: "refused", why: "archive" });
  assert.deepEqual(readFile(zipOf([{ name: "a.pdf", from: "%PDF" }]), hints), { is: "refused", why: "archive" });
  assert.deepEqual(readFile(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0, 0, 0]), hints), { is: "refused", why: "not-a-statement" });
  assert.deepEqual(readFile(workbook([[["Nothing", "that is a statement"]]]), hints).is, "refused");
});
