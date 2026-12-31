/**
 * Old Excel workbooks (src/core/xls.ts), and the tables of web pages given out under their name. Those made here were held
 * against LibreOffice's and read by another program when the reader was written; these are written by the test (SEC-12).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "../src/app/importing";
import { parseCsv } from "../src/core/csv";
import { markupText, oldSheetText } from "../src/core/xls";
import { inSectors, type OldCell, oldWorkbook } from "./oldbook";
import { dice } from "./seeded";
import { excelDay } from "./workbook";

const rowsIn = (bytes: Uint8Array): string[][] => { const got = oldSheetText(bytes); assert.ok(got.ok, JSON.stringify(got)); return parseCsv(got.text, { delimiter: ",", maxRows: 70_000 }); };
const STATEMENT: OldCell[][] = [["Transaction Details"], [], ["Date", "Date Processed", "Description", "Amount"], [{ days: excelDay("2026-12-05") }, { days: excelDay("2026-12-06"), own: true }, "PEARBELL GROCER", 45.1], [{ days: excelDay("2026-12-09") }, { days: excelDay("2026-12-09") }, "雾角咖啡", 5.75], [{ days: excelDay("2026-12-20") }, { days: excelDay("2026-12-21") }, "PAYMENT RECEIVED - THANK YOU", -120]];

test("a card's old Excel file is read as its CSV would be", () => {
  const read = readFile(oldWorkbook([{ rows: STATEMENT }]), { currency: "CAD", today: "2027-01-04" });
  assert.ok(read.is === "read", JSON.stringify(read));
  const { account, lines } = read.statements[0]!;
  assert.equal(account.kind, "credit");
  assert.deepEqual(lines.map((line) => [line.posted, line.amount, line.description]), [["2026-12-06", -4_510, "PEARBELL GROCER"], ["2026-12-09", -575, "雾角咖啡"], ["2026-12-21", 12_000, "PAYMENT RECEIVED - THANK YOU"]]);
});

test("numbers, days, texts and what formulas came to, of the first sheet that is shown", () => {
  const cells: OldCell[][] = [["a, \"b\"", 1234.56, -0.05, 1e9 + 0.25, { came: 12.5 }, { came: "came to" }, null, "end"], [{ days: excelDay("2026-02-28 09:30:15") }, { days: 0.5 }]];
  const want = [["a, \"b\"", "1234.56", "-0.05", "1000000000.25", "12.5", "came to", "", "end"], ["2026-02-28 09:30:15", "12:00:00"]];
  assert.deepEqual(rowsIn(oldWorkbook([{ rows: [["not this one"]], hidden: true }, { rows: [["nor a chart"]], chart: true }, { rows: cells }, { rows: [["nor the next"]] }])), want);
  assert.deepEqual(rowsIn(oldWorkbook([{ rows: cells }], { old: true })), want, "as Excel 95 wrote it");
  assert.deepEqual(rowsIn(oldWorkbook([{ rows: [[{ days: excelDay("2026-12-05") - 1_462 }]] }], { from1904: true })), [["2026-12-05"]], "counted from 1904, as a Mac's were");
});

test("a hundred invented workbooks, short and long, their texts broken anywhere: every cell is what was put in it", () => {
  for (let k = 1; k <= 100; k++) {
    const { next, int, pick } = dice(k * 7_907), word = (): string => Array.from({ length: int(1, 30) }, () => pick(["PEARBELL ", "x", "é", "咖啡", "12", "\"", ","])).join("").trim() || "x";
    const rows = Array.from({ length: pick([1, 5, 60, 400]) }, () => Array.from({ length: int(1, 7) }, (): OldCell => (next() < 0.1 ? null : next() < 0.5 ? word() : next() < 0.5 ? int(-99_999, 99_999) / 100 : { days: int(40_000, 47_000) })));
    const want = rows.map((row) => row.map((cell) => (cell === null ? "" : typeof cell === "string" ? cell.replace(/\s+/g, " ").trim() : typeof cell === "number" ? String(cell) : new Date(Date.UTC(1899, 11, 30) + (cell as { days: number }).days * 86_400_000).toISOString().slice(0, 10))));
    const got = rowsIn(oldWorkbook([{ rows }], { most: pick([40, 512, 8_224]) })), bare = (table: string[][]): string[][] => table.map((row) => { const cells = row.map((cell) => cell.replace(/\s+/g, " ")); while (cells.length && cells.at(-1) === "") cells.pop(); return cells; });
    while (want.length && want.at(-1)!.every((cell) => cell === "")) want.pop();
    assert.deepEqual(bare(got), bare(want), `workbook ${k}`);
  }
});

test("one with a password is said to have one, and what is no workbook, or is damaged, is refused and never hangs", () => {
  const shut = readFile(oldWorkbook([{ rows: STATEMENT }], { password: true }), { currency: "CAD", today: "2027-01-04" });
  assert.deepEqual(shut, { is: "refused", why: "locked-sheet" });
  // (a new workbook with a password is a file of the old kind, with the new one sealed in it)
  assert.deepEqual(oldSheetText(inSectors("EncryptedPackage", new Uint8Array(5_000))), { ok: false, why: "locked" });
  assert.deepEqual(readFile(inSectors("WordDocument", new Uint8Array(5_000)), { currency: "CAD", today: "2027-01-04" }), { is: "refused", why: "not-a-statement" });
  const whole = oldWorkbook([{ rows: Array.from({ length: 300 }, (_, i) => [`text ${i}`, i, { days: 46_000 + i }]) }]), t = performance.now();
  for (let k = 1; k <= 400; k++) {
    const { int } = dice(k * 31), bytes = whole.slice(0, k % 5 === 0 ? int(8, whole.length) : whole.length);
    for (let i = 0; i < 12; i++) bytes[int(8, k % 2 ? Math.min(2_000, bytes.length - 1) : bytes.length - 1)] = int(0, 255);
    const got = oldSheetText(bytes);
    assert.ok(got.ok ? got.text.length < 5e7 : got.why);
  }
  assert.ok(performance.now() - t < 20_000);
});

test("a web page's table, and Excel 2003's XML, given out as .xls; and a page to sign in on, which is none", () => {
  const page = `<html><head><style>td{color:red}</style><script>if (a<b) document.write("<table><tr><td>x</td></tr></table>")</script></head><body><table border=1><tr><th colspan="2">Activity</th></tr><tr><th>Date<th>Description<th>Debit<th>Credit</tr>
    <tr><td>2026-12-05</td><td>PEARBELL &amp; SONS<br/>GROCER</td><td align=right>45.10</td><td>&nbsp;</td></tr><tr><td>2026-12-09</td><td><b>MIRA FERNSBY</b></td><td>&nbsp;</td><td align=right>1,200.00</td></tr></table></body></html>`;
  const read = readFile(new TextEncoder().encode(page), { currency: "CAD", today: "2027-01-04" });
  assert.ok(read.is === "read", JSON.stringify(read));
  assert.deepEqual(read.statements[0]!.lines.map((line) => [line.posted, line.amount, line.description]), [["2026-12-05", -4_510, "PEARBELL & SONS GROCER"], ["2026-12-09", 120_000, "MIRA FERNSBY"]]);
  const xml = `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="A"><Table><Row><Cell><Data ss:Type="String">Date</Data></Cell><Cell><Data ss:Type="String">Description</Data></Cell><Cell ss:Index="4"><Data ss:Type="String">Amount</Data></Cell></Row><Row><Cell><Data ss:Type="DateTime">2026-12-05T00:00:00.000</Data></Cell><Cell><Data ss:Type="String">PEARBELL &quot;GROCER&quot;</Data></Cell><Cell ss:Index="4"><Data ss:Type="Number">-45.1</Data></Cell></Row></Table></Worksheet></Workbook>`;
  assert.equal(markupText(xml), "Date,Description,,Amount\n2026-12-05,\"PEARBELL \"\"GROCER\"\"\",,-45.1\n");
  assert.deepEqual(readFile(new TextEncoder().encode("<!doctype html><html><body><table><tr><td>Card number<td><input></tr><tr><td>© 2026 Sample Bank</td></tr></table></body></html>"), { currency: "CAD", today: "2027-01-04" }), { is: "refused", why: "not-a-statement" });
});
