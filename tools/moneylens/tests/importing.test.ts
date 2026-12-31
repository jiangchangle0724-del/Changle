// What the import screen asks of the readers and of the person (src/app/importing.ts), and a file's whole way into the
// vault through it (ledger.ts). Every statement here is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { flipped, layoutOf, mayImport, questionsOf, withDateOrder } from "../src/app/answers";
import { readFile, readPages, reread, type Hints, type Reading } from "../src/app/importing";
import { accounts, txns } from "../src/app/ledger";
import { preview, save } from "../src/app/incoming";
import type { CsvLayout, ParsedStatement } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { pdfPages, type PdfLib } from "../src/web/pdf";
import { makePdf } from "./pdfmake";
import { CARD_SUMMARY, CARD_TABLE } from "./pdfsamples";
import { bankV1, bytesOf, latin1 } from "./samples";
import { testVault } from "./vaulthelp";

const lib = pdfjs as unknown as PdfLib;
const BANK: Hints = { kind: "chequing", currency: "CAD", today: "2026-11-28" };
const read = (reading: Reading): Reading & { is: "read" } => {
  assert.equal(reading.is, "read", JSON.stringify(reading).slice(0, 200));
  return reading as Reading & { is: "read" };
};
const lines = (statement: ParsedStatement): [string, number][] => statement.lines.map((line) => [line.posted, line.amount]);

/** No day past the twelfth, and no amount with a minus: the order of the day and the month, and the money's way, are both assumed. */
const OPEN = "Date,Description,Amount\n10/01/2026,CAFE MAPLE,4.50\n10/02/2026,NORTH SHORE GROCER,82.17\n10/05/2026,PAYROLL MAPLE CO,2500.00\n";

test("a file is read by what it is: a CSV or OFX file at once, a PDF for PDF.js first, and what is no statement refused", () => {
  const csv = read(readFile(bytesOf("Date,Description,Amount,Balance\n2026-10-01,PAYROLL,2500.00,3500.00\n2026-10-02,COFFEE,-4.50,3495.50\n2026-10-03,GROCER,-82.17,3413.33\n"), BANK));
  assert.equal(csv.from, "csv");
  assert.ok(csv.layout && csv.text?.startsWith("Date,"));
  assert.deepEqual(lines(csv.statements[0]!), [["2026-10-01", 250000], ["2026-10-02", -450], ["2026-10-03", -8217]]);
  const ofx = read(readFile(bytesOf(bankV1()), BANK));
  assert.deepEqual([ofx.from, "layout" in ofx, "text" in ofx], ["ofx", false, false]);
  assert.deepEqual(readFile(makePdf([{ runs: CARD_SUMMARY }]), BANK), { is: "pdf" });
  assert.deepEqual(readFile(new Uint8Array(0), BANK), { is: "refused", why: "empty" });
  assert.deepEqual(readFile(latin1("\x89PNG\r\n\x1a\nxxxxxxxx"), BANK), { is: "refused", why: "not-a-statement" });
  assert.deepEqual(readFile(bytesOf("just some words\nand more of them\n"), BANK), { is: "refused", why: "no-parser" });
});

test("what a CSV file leaves open is asked: each answer changes one field of the layout, and the file is read again with it", () => {
  const first = read(readFile(bytesOf(OPEN), BANK));
  const statement = first.statements[0]!;
  assert.deepEqual(questionsOf(statement), ["date-order", "sign"]);
  // as assumed: the month first, and amounts without a minus are money in
  assert.deepEqual(lines(statement), [["2026-10-01", 450], ["2026-10-02", 8217], ["2026-10-05", 250000]]);
  const layout = first.layout!;
  assert.deepEqual([layout.dateStyle, layout.amount.kind === "signed" && layout.amount.out], ["MDY", "minus"]);
  // the day first
  const days = read(reread(first.text!, withDateOrder(layout, "DMY"), BANK));
  assert.deepEqual(lines(days.statements[0]!), [["2026-01-10", 450], ["2026-02-10", 8217], ["2026-05-10", 250000]]);
  // the other way round: money out has no minus here
  const way = flipped(layout)!;
  const turned = read(reread(first.text!, way, BANK));
  assert.deepEqual(lines(turned.statements[0]!), [["2026-10-01", -450], ["2026-10-02", -8217], ["2026-10-05", -250000]]);
  // read as the person said, nothing is left to ask
  assert.deepEqual(questionsOf(turned.statements[0]!), []);
  assert.deepEqual(turned.layout, way);
  // two columns of money swap; money marked by a word of the file's own is not turned
  const split: CsvLayout = { ...layout, amount: { kind: "split", out: 2, in: 3 } };
  assert.deepEqual(flipped(split)!.amount, { kind: "split", out: 3, in: 2 });
  assert.equal(flipped({ ...layout, amount: { kind: "marked", column: 2, mark: 3 } }), null);
});

test("a table two readings fit is shown as a table, the person says which column is which, and it is read that way", () => {
  // two columns that each follow from the amounts: either could be the balance
  const text = "2026-10-01,PAYROLL,2500.00,3400.00,3500.00\n2026-10-02,COFFEE,-4.50,3395.50,3495.50\n2026-10-03,GROCER,-82.17,3313.33,3413.33\n";
  const unclear = readFile(bytesOf(text), BANK);
  assert.equal(unclear.is, "unclear");
  if (unclear.is !== "unclear") return;
  assert.deepEqual([unclear.table.width, unclear.table.names, unclear.table.rows.length], [5, null, 3]);
  const picked = layoutOf(unclear.table, { date: 0, dateStyle: "YMD", description: 1, money: { kind: "signed", column: 2, out: "minus" }, balance: 4 })!;
  assert.deepEqual([picked.header, picked.decimal, picked.balance], [false, ".", 4]);
  const done = read(reread(unclear.text, picked, BANK));
  assert.deepEqual(lines(done.statements[0]!), [["2026-10-01", 250000], ["2026-10-02", -450], ["2026-10-03", -8217]]);
  assert.deepEqual([done.statements[0]!.opening, done.statements[0]!.closing], [100000, 341333]);
  // what does not make a layout is not one: a column twice, a column that is not there, none picked
  for (const wrong of [
    { date: 0, dateStyle: "YMD", description: 0, money: { kind: "signed", column: 2, out: "minus" } },
    { date: 0, dateStyle: "YMD", description: 1, money: { kind: "split", out: 2, in: 2 } },
    { date: 0, dateStyle: "YMD", description: 1, money: { kind: "signed", column: 5, out: "minus" } },
    { date: -1, dateStyle: "YMD", description: 1, money: { kind: "signed", column: 2, out: "minus" } },
    { date: 0, dateStyle: "YMD", description: 1, money: { kind: "signed", column: 2, out: "minus" }, balance: 1 },
  ] as const)
    assert.equal(layoutOf(unclear.table, wrong), null, JSON.stringify(wrong));
  // amounts written with a decimal comma are read with one
  const comma = { delimiter: ";" as const, width: 3, names: ["Datum", "Text", "Betrag"], rows: [["2026-10-01", "CAFE", "-4,50"], ["2026-10-02", "LOHN", "2.500,00"]] };
  assert.equal(layoutOf(comma, { date: 0, dateStyle: "YMD", description: 1, money: { kind: "signed", column: 2, out: "minus" } })!.decimal, ",");
});

test("a PDF's pages, as PDF.js gives them, are read as a statement; a PDF that is no statement is refused", async () => {
  const pages = await pdfPages(lib, makePdf([{ runs: CARD_SUMMARY }, { runs: CARD_TABLE }]));
  assert.ok(pages.ok);
  const card = read(readPages(pages.pages, { kind: "credit", currency: "CAD", today: "2026-11-28" }));
  assert.deepEqual([card.from, card.statements.length, card.statements[0]!.account.last4, card.statements[0]!.lines.length], ["pdf", 1, "4821", 5]);
  const words = await pdfPages(lib, makePdf([{ runs: [{ text: "A LETTER WITH NO AMOUNTS IN IT", x: 72, y: 72 }] }]));
  assert.ok(words.ok);
  assert.equal(readPages(words.pages, BANK).is, "refused");
});

test("a file's whole way in: a new account, the layout kept with it, the same file again holds nothing new, and the next is read with the layout kept", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  const first = read(readFile(bytesOf(OPEN), BANK));
  const way = flipped(withDateOrder(first.layout!, "MDY"))!;
  const answered = read(reread(first.text!, way, BANK));
  // a new account: the preview is made for none, so that no line is taken for one it holds
  const shown = preview(store, answered.statements[0]!, "");
  assert.deepEqual([shown.account, shown.counts], [null, { fresh: 3, exact: 0, likely: 0 }]);
  assert.equal(await mayImport(), "ok");
  const saved = save(store, shown, { account: { name: "Maple chequing", kind: "chequing" }, layout: way });
  assert.ok(saved.ok);
  const [account] = accounts(store) as (ReturnType<typeof accounts>[number] & { layout?: CsvLayout })[];
  assert.deepEqual([account!.name, account!.layout], ["Maple chequing", way]);
  assert.equal(txns(store, account!.id).length, 3);
  // the same file again, read with the layout kept: nothing to ask, and nothing new
  const again = read(readFile(bytesOf(OPEN), { ...BANK, layout: account!.layout }));
  assert.deepEqual(questionsOf(again.statements[0]!), []);
  assert.deepEqual(lines(again.statements[0]!), lines(answered.statements[0]!));
  const twice = preview(store, again.statements[0]!, account!.id);
  assert.deepEqual(twice.counts, { fresh: 0, exact: 3, likely: 0 });
  assert.deepEqual(save(store, twice, { account: account!.id }), { ok: false, why: "nothing-new" });
  // a later file from the same bank, laid out the same way: read as the person said the first time
  const later = read(readFile(bytesOf("Date,Description,Amount\n11/02/2026,CAFE MAPLE,4.50\n11/03/2026,BOOKSHOP,21.00\n"), { ...BANK, layout: account!.layout }));
  assert.deepEqual(lines(later.statements[0]!), [["2026-11-02", -450], ["2026-11-03", -2100]]);
  const next = preview(store, later.statements[0]!, account!.id);
  assert.deepEqual(next.counts, { fresh: 2, exact: 0, likely: 0 });
  assert.ok(save(store, next, { account: account!.id }).ok);
  assert.equal(txns(store, account!.id).length, 5);
});

test("a layout keeps a mark of each column's name, not its words (IMP-6): the same names are read by it, others are worked out afresh, and a layout kept before marks is still matched by its words", () => {
  // invented: a header that names its holder, as an export now and then does
  const text = "Date,Description for Jordan Q Example,Amount,Balance\n2026-01-02,Coffee shop,-4.50,95.50\n2026-01-03,Grocery store,-20.00,75.50\n2026-01-04,Pay,100.00,175.50\n";
  const first = readFile(bytesOf(text), BANK);
  if (first.is !== "read" || !first.layout?.names) return assert.fail("no layout with names");
  const layout = first.layout;
  assert.ok(layout.names!.every((name) => /^~[0-9a-f]{16}$/.test(name)), JSON.stringify(layout.names));
  assert.doesNotMatch(JSON.stringify(layout.names), /Jordan|Example|Description|Date|Amount|Balance/i);
  // A kept layout the file is read by is told by what it does: here, the money the other way round from the file's
  // own balances (as a person might have said of a file that had none).
  const turned = flipped(layout)!;
  const amounts = (r: Reading): number[] | string => (r.is === "read" ? r.statements[0]!.lines.map((line) => line.amount) : r.is);
  const as = (file: string, kept: CsvLayout) => amounts(readFile(bytesOf(file), { ...BANK, layout: kept }));
  const fresh = [-450, -2000, 10000];
  const byKept = [450, 2000, -10000];
  assert.deepEqual(amounts(first), fresh);
  // the same header, in other letters and spaces, is the same names: read by the kept layout
  assert.deepEqual(as(text.replace("Description for Jordan Q Example", "description  FOR jordan q example"), turned), byKept);
  // another header is not: worked out afresh
  assert.deepEqual(as(text.replace("Date,", "Posted,"), turned), fresh);
  // a layout kept before marks: its names are the words, matched as words
  const words = { ...turned, names: ["Date", "Description for Jordan Q Example", "Amount", "Balance"] };
  assert.deepEqual(as(text, words), byKept);
  assert.deepEqual(as(text.replace("Date,", "Posted,"), words), fresh);
  // the columns a person names make the same marks
  const table = { delimiter: "," as const, width: 4, names: ["Date", "Description for Jordan Q Example", "Amount", "Balance"], rows: [["2026-01-02", "Coffee shop", "-4.50", "95.50"]] };
  const picked = layoutOf(table, { date: 0, dateStyle: "YMD", description: 1, money: { kind: "signed", column: 2, out: "minus" }, balance: 3 });
  assert.deepEqual(picked?.names, layout.names);
});
