/**
 * What a statement's columns are called, and how its amounts are written, one way at a time, in a PDF and in a CSV: a
 * name nobody thought of had the whole file refused, and a minus where none was expected turned every line round
 * (31 December 2026). Everything here is invented (SEC-12).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { questionsOf } from "../src/app/answers";
import { readFile } from "../src/app/importing";
import type { ParsedStatement } from "../src/core/model";
import { readPdfStatement } from "../src/core/pdfstatement";
import type { PdfRun } from "../src/core/pdftext";
import { tenth, width } from "./pdfsamples";

const run = (text: string, x: number, y: number): PdfRun => ({ text, x, y, w: tenth(width(text, 8)), h: 8 }), ending = (text: string, right: number, y: number): PdfRun => ({ text, x: tenth(right - width(text, 8)), y, w: tenth(width(text, 8)), h: 8 });
const en = (c: number): string => (Math.abs(c) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ","), fr = (c: number): string => (Math.abs(c) / 100).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, " ");
type Line = readonly [day: string, words: string, amount: number];
const ACCOUNT: Line[] = [["Dec 3", "PEARBELL GROCER", -4_510], ["Dec 9", "PAYROLL CLOUDPEBBLE LTD", 190_000], ["Dec 12", "DUSKFOG COFFEE", -56], ["Dec 20", "MOSSBANK FUEL", -123_456]], CARD: Line[] = [["Dec 3", "PEARBELL GROCER", -4_510], ["Dec 9", "PAYMENT - THANK YOU", 130_000], ["Dec 12", "DUSKFOG COFFEE", -56], ["Dec 18", "MOONWARE REFUND", 2_050], ["Dec 20", "MOSSBANK FUEL", -123_456]];
const plus = en, minus = (c: number): string => `-${en(c)}`;

/** A PDF's page with these lines, each cell where its column is. */
function pdf(over: readonly string[], names: readonly (readonly [string, number])[], lines: readonly Line[], cells: (amount: number, left: number) => readonly (string | null)[]): ParsedStatement | string {
  let left = 100_000;
  const runs = [...over.map((text, i) => run(text, 40, 40 + i * 13)), run(names[0]![0], 40, 110), run(names[1]![0], 150, 110), ...names.slice(2).map(([name, right]) => ending(name, right, 110)),
    ...lines.flatMap(([day, words, amount], i) => [run(day, 40, 124 + i * 13), run(words, 150, 124 + i * 13), ...cells(amount, (left += amount)).flatMap((cell, n) => (cell === null ? [] : [ending(cell, names[n + 2]![1], 124 + i * 13)]))])];
  const got = readPdfStatement([{ width: 612, height: 792, runs }]);
  return got.ok ? got.statements[0]! : got.error;
}
const amounts = (statement: ParsedStatement | string): number[] | string => (typeof statement === "string" ? statement : statement.lines.map((line) => line.amount));
const OVER = ["Everyday chequing account", "Statement period: December 1, 2026 to December 31, 2026"], VISA = ["Sample Visa card", OVER[1]!], want = ACCOUNT.map((line) => line[2]), owed = CARD.map((line) => line[2]);
const twoWays = (amount: number, left: number): (string | null)[] => [amount < 0 ? plus(-amount) : null, amount > 0 ? plus(amount) : null, plus(left)];

test("a PDF's columns by any of the names they go by", () => {
  for (const [out, into] of [["Withdrawals ($)", "Deposits ($)"], ["Debits", "Credits"], ["DR", "CR"], ["Dr.", "Cr."], ["Money out", "Money in"], ["Paid out", "Paid in"], ["Cheques & debits", "Deposits & credits"], ["Payments", "Deposits"], ["Payments", "Receipts"], ["Subtractions", "Additions"], ["Amount out", "Amount in"], ["Out", "In"], ["Outgoing", "Incoming"], ["Spent", "Received"], ["Decrease", "Increase"], ["Money spent", "Money added"], ["Less", "Plus"], ["Taken out", "Put in"]] as const)
    assert.deepEqual(amounts(pdf(OVER, [["Date", 0], ["Description", 0], [out, 380], [into, 470], ["Balance", 570]], ACCOUNT, twoWays)), want, `${out} / ${into}`);
  for (const date of ["Date", "Trans. Date", "Posting Date", "Posted", "Processed", "Day", "When"]) assert.deepEqual(amounts(pdf(OVER, [[date, 0], ["Particulars", 0], ["Withdrawals", 380], ["Deposits", 470], ["Balance", 570]], ACCOUNT, twoWays)), want, date);
  // one column for both ways, by a name that says neither, or both: its sign was turned round under "Debit/Credit"
  for (const name of ["Amount ($)", "Amt.", "Value", "Sum", "CAD", "$", "+/-", "Debit/Credit", "Deposits/Withdrawals", "Withdrawals & deposits"]) {
    assert.deepEqual(amounts(pdf(OVER, [["Date", 0], ["Description", 0], [name, 450], ["Balance", 570]], ACCOUNT, (amount, left) => [amount < 0 ? minus(-amount) : plus(amount), plus(left)])), want, name);
    assert.deepEqual(amounts(pdf(VISA, [["Date", 0], ["Description", 0], [name, 500]], CARD, (amount) => [amount > 0 ? minus(amount) : plus(-amount)])), owed, `${name}, a card's`);
  }
});

test("a PDF's amounts however they are printed, and a minus that only says again what its column does", () => {
  const FORMS: readonly (readonly [string, (c: number) => string, (c: number) => string])[] = [["-$1.00", (c) => `$${en(c)}`, (c) => `-$${en(c)}`], ["$-1.00", (c) => `$${en(c)}`, (c) => `$-${en(c)}`], ["(1.00)", en, (c) => `(${en(c)})`], ["<1.00>", en, (c) => `<${en(c)}>`], ["1.00-", en, (c) => `${en(c)}-`], ["1.00 -", en, (c) => `${en(c)} -`], ["- $ 1.00", (c) => `$ ${en(c)}`, (c) => `- $ ${en(c)}`], ["− 1.00", en, (c) => `\u2212 ${en(c)}`], ["-1 000,00 $", (c) => `${fr(c)} $`, (c) => `-${fr(c)} $`],
    ["-1.00 CAD", (c) => `${en(c)} CAD`, (c) => `-${en(c)} CAD`], ["CAD -1.00", (c) => `CAD ${en(c)}`, (c) => `CAD -${en(c)}`], ["-1.00*", (c) => `${en(c)}*`, (c) => `-${en(c)}*`], ["-1'000.00", (c) => en(c).replace(/,/g, "'"), (c) => `-${en(c).replace(/,/g, "'")}`]];
  for (const [name, print, turned] of FORMS) {
    assert.deepEqual(amounts(pdf(VISA, [["Date", 0], ["Description", 0], ["Amount", 500]], CARD, (amount) => [amount > 0 ? turned(amount) : print(-amount)])), owed, `${name}, a card's`);
    assert.deepEqual(amounts(pdf(OVER, [["Date", 0], ["Description", 0], ["Amount", 450], ["Balance", 570]], ACCOUNT, (amount, left) => [amount < 0 ? turned(-amount) : print(amount), print(left)])), want, name);
    // (withdrawals with a minus under "Withdrawals" were money put in)
    for (const balance of [true, false]) assert.deepEqual(amounts(pdf(OVER, [["Date", 0], ["Description", 0], ["Withdrawals", 380], ["Deposits", 470], ...(balance ? [["Balance", 570] as const] : [])], ACCOUNT, (amount, left) => [amount < 0 ? turned(-amount) : null, amount > 0 ? print(amount) : null, ...(balance ? [print(left)] : [])])), want, `${name}, in its own column`);
  }
  for (const way of [(c: number): string => `${en(c)} CR`, (c: number): string => `${en(c)}CR`, (c: number): string => `CR ${en(c)}`]) assert.deepEqual(amounts(pdf(VISA, [["Date", 0], ["Description", 0], ["Amount", 500]], CARD, (amount) => [amount > 0 ? way(amount) : en(-amount)])), owed, way(100));
  // a payment that came back is still turned round, where the others of its column have no sign
  const back: Line[] = [["Dec 3", "PEARBELL GROCER", -4_510], ["Dec 5", "DUSKFOG COFFEE", -575], ["Dec 9", "PEARBELL GROCER REVERSED", 4_510]];
  assert.deepEqual(amounts(pdf(OVER, [["Date", 0], ["Description", 0], ["Withdrawals", 380], ["Deposits", 470], ["Balance", 570]], back, (amount, left) => [amount < 0 ? plus(-amount) : minus(amount), null, plus(left)])), [-4_510, -575, 4_510]);
});

/** A CSV with these columns, and what is read from it: its amounts, and what it leaves to ask. */
function csv(names: string, rows: readonly (readonly string[])[]): [number[], string[]] | string {
  const cell = (text: string): string => (/[",]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text), got = readFile(new TextEncoder().encode(`${names}\n${rows.map((row) => row.map(cell).join(",")).join("\n")}\n`), { currency: "CAD", today: "2027-01-05" });
  return got.is === "read" ? [got.statements[0]!.lines.map((line) => line.amount), questionsOf(got.statements[0]!)] : got.is === "refused" ? got.why : got.is;
}
const days = ACCOUNT.map((_, i) => `2026-12-${String(3 + i * 4).padStart(2, "0")}`);

test("a CSV's columns and marks by any of the names they go by, and Excel's ways of writing a text", () => {
  for (const [out, into] of [["Withdrawals", "Deposits"], ["DR", "CR"], ["Payments", "Deposits"], ["Payments", "Receipts"], ["Out", "In"], ["Outgoing", "Incoming"], ["Outflow", "Inflow"], ["Spent", "Received"], ["Expense", "Income"], ["Taken out", "Put in"]] as const) {
    assert.deepEqual(csv(`Date,Description,${out},${into}`, ACCOUNT.map(([, words, amount], i) => [days[i]!, words, ...twoWays(amount, 0).slice(0, 2).map((text) => text ?? "")])), [want, []], `${out} / ${into}`);
    // (a month with nothing put in: the one column that has amounts is still money out)
    assert.deepEqual(csv(`Date,Description,${out},${into}`, ACCOUNT.filter((line) => line[2] < 0).map(([, words, amount], i) => [days[i]!, words, plus(-amount), ""])), [want.filter((amount) => amount < 0), []], `${out}, and no ${into}`);
  }
  for (const [name, out, into] of [["Type", "Debit", "Credit"], ["CR/DR", "DR", "CR"], ["Direction", "OUT", "IN"], ["Sign", "-", "+"]] as const) assert.deepEqual(csv(`Date,Description,Amount,${name}`, ACCOUNT.map(([, words, amount], i) => [days[i]!, words, plus(Math.abs(amount)), amount < 0 ? out : into])), [want, []], name);
  // (a "-" down a whole column is what some files put where they have nothing)
  assert.deepEqual(csv("Date,Description,Amount,Note", ACCOUNT.map(([, words, amount], i) => [days[i]!, words, amount < 0 ? minus(-amount) : plus(amount), "-"])), [want, []]);
  for (const wrap of [(text: string): string => `'${text}`, (text: string): string => `="${text}"`]) assert.deepEqual(csv("Date,Description,Amount", ACCOUNT.map(([, words, amount], i) => [wrap(days[i]!), words, wrap(amount < 0 ? minus(-amount) : plus(amount))])), [want, []], wrap("1.00"));
  // three more ways to write a day
  for (const day of [(d: number): string => `Sat, Dec ${d}, 2026`, (d: number): string => `Dec ${d}th 2026`, (d: number): string => `12${d}2026`]) assert.deepEqual(csv("Date,Description,Amount", ACCOUNT.map(([, words, amount], i) => [day(14 + i), words, amount < 0 ? minus(-amount) : plus(amount)])), [want, []], day(14));
});
