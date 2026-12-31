/**
 * The days of a PDF statement (src/core/pdfcells.ts, `DATE_FORMS`; pdfstatement.ts, `orderOf`, `yearOf`): every way they
 * are printed, by every way the page says what they are of. Each wrong one is a purchase in another month or another year,
 * and nothing in the sums would tell. Everything here is invented (SEC-12).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { type PdfHints, readPdfStatement } from "../src/core/pdfstatement";
import type { PdfPage, PdfRun } from "../src/core/pdftext";
import { tenth, width } from "./pdfsamples";

const run = (text: string, x: number, y: number, h = 8): PdfRun => ({ text, x, y, w: tenth(width(text, h)), h });
const endingRun = (text: string, right: number, y: number): PdfRun => ({ text, x: tenth(right - width(text, 8)), y, w: tenth(width(text, 8)), h: 8 });
const page = (...runs: PdfRun[]): PdfPage[] => [{ width: 612, height: 792, runs }];
/** A bank account's page with these lines over its table, and these days in it. */
const sheet = (over: readonly string[], days: readonly string[], words: readonly string[] = [], names = "Date"): PdfPage[] => page(run("Sample Bank", 40, 30, 14), run("Everyday chequing", 40, 48), ...over.map((text, i) => run(text, 40, 62 + i * 11)),
  run(names, 40, 110), run("Description", 150, 110), endingRun("Withdrawals", 400, 110), endingRun("Deposits", 480, 110), endingRun("Balance", 570, 110),
  ...days.flatMap((day, i) => [run(day, 40, 123 + i * 13), run(words[i] ?? "PEARBELL GROCER", 150, 123 + i * 13), endingRun("10.00", 400, 123 + i * 13), endingRun(`${900 - i * 10}.00`, 570, 123 + i * 13)]));
const read = (pages: PdfPage[], hints: PdfHints = {}): { days: string[]; words: string[]; asks: boolean } | string => {
  const got = readPdfStatement(pages, hints);
  if (!got.ok) return got.error;
  const [{ lines, warnings }] = got.statements as [(typeof got.statements)[number]];
  return { days: lines.map((line) => line.posted), words: lines.map((line) => line.description), asks: warnings.includes("date-order-guessed") };
};

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"], two = (n: number): string => String(n).padStart(2, "0"), named = (m: number): string => MONTHS[m - 1]![0]! + MONTHS[m - 1]!.slice(1).toLowerCase();
const FORMS: Record<string, (y: number, m: number, d: number) => string> = {
  "Dec 5": (_, m, d) => `${named(m)} ${d}`, "DEC05": (_, m, d) => MONTHS[m - 1]! + two(d), "Dec-05": (_, m, d) => `${named(m)}-${two(d)}`, "5 Dec": (_, m, d) => `${d} ${named(m)}`, "05DEC": (_, m, d) => two(d) + MONTHS[m - 1]!, "Sat, Dec 5": (y, m, d) => `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${named(m)} ${d}`,
  "DEC 05/26": (y, m, d) => `${MONTHS[m - 1]} ${two(d)}/${y % 100}`, "05DEC2026": (y, m, d) => two(d) + MONTHS[m - 1] + y, "05DEC26": (y, m, d) => two(d) + MONTHS[m - 1] + (y % 100), "05-DEC-26": (y, m, d) => `${two(d)}-${MONTHS[m - 1]}-${y % 100}`, "Dec-05-2026": (y, m, d) => `${named(m)}-${two(d)}-${y}`, "2026 Dec 05": (y, m, d) => `${y} ${named(m)} ${two(d)}`,
  "20261205": (y, m, d) => `${y}${two(m)}${two(d)}`, "2026 12 05": (y, m, d) => `${y} ${two(m)} ${two(d)}`, "05 12 2026": (y, m, d) => `${two(d)} ${two(m)} ${y}`, "12/05": (_, m, d) => `${two(m)}/${two(d)}`, "05/12": (_, m, d) => `${two(d)}/${two(m)}`, "12-05": (_, m, d) => `${two(m)}-${two(d)}`, "12 05": (_, m, d) => `${two(m)} ${two(d)}`, "05 12": (_, m, d) => `${two(d)} ${two(m)}`,
};
const LINES = [[2026, 11, 24], [2026, 12, 3], [2026, 12, 9], [2026, 12, 20]] as const, WANT = LINES.map(([y, m, d]) => `${y}-${two(m)}-${two(d)}`);

test("a day is read however it is printed, and the wording after it is whole", () => {
  for (const over of ["Statement period: November 22, 2026 to December 21, 2026", "NOV 22/26 - DEC 21/26", "22NOV2026 to 21DEC2026", "2026-11-22 - 2026-12-21", "20261122 - 20261221", "11/22/2026 - 12/21/2026", "22/11/2026 - 21/12/2026", "Statement date 21DEC2026", "December 2026"])
    for (const [name, form] of Object.entries(FORMS)) assert.deepEqual(read(sheet([over], LINES.map(([y, m, d]) => form(y, m, d)))), { days: WANT, words: WANT.map(() => "PEARBELL GROCER"), asks: false }, `${name} // ${over}`);
});

test("two numbers after a day are not a second day, unless the first is written so", () => {
  const shop = ["7-11 FERNHOLLOW", "24 07 CONVENIENCE", "11-12 STUDIO", "10 12 LOUNGE"], over = ["Statement period: December 1, 2026 to December 31, 2026"];
  const table = (days: readonly string[]): PdfPage[] => page(run("Sample Visa", 40, 30, 14), run(over[0]!, 40, 62), run("Trans. date", 40, 110), run("Post. date", 100, 110), run("Description", 160, 110), endingRun("Amount ($)", 480, 110),
    ...days.flatMap((day, i) => [run(day, 40, 123 + i * 13), run(shop[i]!, 160, 123 + i * 13), endingRun("10.00", 480, 123 + i * 13)]));
  assert.deepEqual(read(table(["Dec 5", "Dec 6", "Dec 7", "Dec 8"])), { days: ["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08"], words: shop, asks: false });
  // (both days in one run, of the same two numbers each)
  const twice = page(run("Sample Visa", 40, 30, 14), run(over[0]!, 40, 62), run("Trans. date", 40, 110), run("Post. date", 100, 110), run("Description", 160, 110), endingRun("Amount ($)", 480, 110), run("05 12", 40, 123), run("06 12", 100, 123), run("DUSKFOG COFFEE", 160, 123), endingRun("10.00", 480, 123), run("21 12", 40, 136), run("22 12", 100, 136), run("MOSSBANK FUEL", 160, 136), endingRun("20.00", 480, 136));
  assert.deepEqual(read(twice), { days: ["2026-12-06", "2026-12-22"], words: ["DUSKFOG COFFEE", "MOSSBANK FUEL"], asks: false });
});

test("the year of a day without one is what makes one statement of them", () => {
  const days = ["Dec 3", "Dec 9", "Dec 20", "Dec 29"], want = { days: ["2026-12-03", "2026-12-09", "2026-12-20", "2026-12-29"], words: days.map(() => "PEARBELL GROCER"), asks: false }, today = "2027-01-04";
  // (all but the first days of the month were a year too early: what the page gives first is the day it began)
  for (const over of [["From: December 1, 2026", "To: December 31, 2026"], ["From: 12/01/2026", "To: 12/31/2026"], ["From: December 1, 2026 To: December 31, 2026"], ["Opening date December 1, 2026   Closing date December 31, 2026"], ["Statement period", "12/01/2026 - 12/31/2026"], ["Period beginning December 1, 2026"],
    ["Account opened March 3, 2015", "Prepared on January 2, 2027"], ["Customer since May 2011", "December 2026"], ["Maturity date: June 1, 2031", "As of December 31, 2026"], ["Your next statement: January 31, 2027"], ["Payment due January 21, 2027"]])
    assert.deepEqual(read(sheet(over, days), { today }), want, over.join(" / "));
  // and over the end of a year
  assert.deepEqual(read(sheet(["From: December 20, 2026", "To: January 19, 2027"], ["Dec 22", "Dec 30", "Jan 2", "Jan 18"])), { ...want, days: ["2026-12-22", "2026-12-30", "2027-01-02", "2027-01-18"] });
  // a year's statement is longer than any of that, and keeps the year it says
  assert.deepEqual(read(sheet(["Statement period: January 1, 2026 to December 31, 2026"], ["Jan 4", "May 9", "Dec 29"])), { days: ["2026-01-04", "2026-05-09", "2026-12-29"], words: want.words.slice(1), asks: false });
});

test("which of two numbers is the month: what the page calls it, or what makes one statement of the lines", () => {
  const want = (...days: string[]) => ({ days, words: days.map(() => "PEARBELL GROCER"), asks: false });
  assert.deepEqual(read(sheet(["2026"], ["05/12/2026", "09/12/2026"], [], "Date (DD/MM/YYYY)")), want("2026-12-05", "2026-12-09"));
  assert.deepEqual(read(sheet(["2026"], ["05/12/2026", "09/12/2026"], [], "Date (MM/DD/YYYY)")), want("2026-05-12", "2026-09-12"));
  assert.deepEqual(read(sheet(["December 2026"], ["05 12", "09 12"], [], "Date J M")), want("2026-12-05", "2026-12-09"));
  // (nothing said: five days of December, or the 12th of five months)
  assert.deepEqual(read(sheet(["2026"], ["01/12/2026", "03/12/2026", "05/12/2026", "09/12/2026", "11/12/2026"])), want("2026-12-01", "2026-12-03", "2026-12-05", "2026-12-09", "2026-12-11"));
  // two of them can be either: the person is asked, and what they say is what is read
  const open = sheet(["2026"], ["05/12/2026", "06/12/2026"]);
  assert.deepEqual(read(open), { ...want("2026-05-12", "2026-06-12"), asks: true });
  assert.deepEqual(read(open, { days: "DMY" }), want("2026-12-05", "2026-12-06"));
  assert.deepEqual(read(open, { days: "MDY" }), want("2026-05-12", "2026-06-12"));
});

test("amounts with no sign and no balance: the person is asked which way they went, and is taken at their word", () => {
  const plain = (...over: PdfRun[]): PdfPage[] => page(run("Sample Bank", 40, 30, 14), run("Everyday chequing", 40, 48), run("Statement period: December 1, 2026 to December 31, 2026", 40, 62), ...over, run("Date", 40, 110), run("Description", 150, 110), endingRun("Amount", 480, 110), run("Dec 5", 40, 123), run("MIRA FERNSBY", 150, 123), endingRun("40.00", 480, 123), run("Dec 9", 40, 136), run("OAKLEDGE HALL", 150, 136), endingRun("60.00", 480, 136));
  const amounts = (pages: PdfPage[], hints: PdfHints = {}): [number[], boolean] => { const got = readPdfStatement(pages, hints); assert.ok(got.ok); return [got.statements[0]!.lines.map((line) => line.amount), got.statements[0]!.warnings.includes("sign-guessed")]; };
  assert.deepEqual(amounts(plain(), { kind: "chequing" }), [[4_000, 6_000], true]);
  assert.deepEqual(amounts(plain(), { kind: "chequing", turned: true }), [[-4_000, -6_000], false]);
  assert.deepEqual(amounts(plain(), { kind: "chequing", turned: false }), [[4_000, 6_000], false]);
  // what it began and ended with says it by itself
  const balances = (from: string, to: string): PdfRun[] => [run("Opening balance", 40, 76), endingRun(from, 300, 76), run("Closing balance", 40, 88), endingRun(to, 300, 88)];
  assert.deepEqual(amounts(plain(...balances("500.00", "600.00")), { kind: "chequing" }), [[4_000, 6_000], false]);
  assert.deepEqual(amounts(plain(...balances("500.00", "400.00")), { kind: "chequing" }), [[-4_000, -6_000], false]);
});
