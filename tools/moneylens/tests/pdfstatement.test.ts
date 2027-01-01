/**
 * The reader of statements in PDF (src/core/pdfstatement.ts). Every statement in here is made up
 * in this file (SEC-12, IMP-9). The first one is laid out like the first real statement the reader
 * met, a credit card's, as its invented copy showed it: the labels and where things stand are the
 * layout's, and every name, number and line is made up here, so that the sums add up.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import type { ParsedStatement, ReadResult } from "../src/core/model";
import { savings } from "../src/core/kinds";
import { readPdfStatement } from "../src/core/pdfstatement";
import type { PdfPage, PdfRun } from "../src/core/pdftext";
import { reconcile } from "../src/core/reconcile";
import { pdfPages, type PdfLib } from "../src/web/pdf";
import { makePdf } from "./pdfmake";
import { BANK_PAGE_1, BANK_PAGE_2, BANK_PAGE_3, CARD_SUMMARY, CARD_TABLE, tenth, width } from "./pdfsamples";
import { seeded } from "./seeded";

const lib = pdfjs as unknown as PdfLib;

/** The same two for a page built by hand, with no PDF in between. */
const run = (text: string, x: number, y: number, size = 9): PdfRun => ({ text, x, y, w: tenth(width(text, size)), h: size });
const endingRun = (text: string, edge: number, y: number, size = 9): PdfRun => ({ text, x: tenth(edge - width(text, size)), y, w: tenth(width(text, size)), h: size });
/** A text set word by word, each word a run of its own, a space apart. */
const spaced = (text: string, x: number, y: number, size = 9): PdfRun[] =>
  text.split(" ").map((word) => {
    const made = run(word, tenth(x), y, size);
    x += width(word, size) + 0.278 * size;
    return made;
  });
const page = (...runs: PdfRun[]): PdfPage => ({ width: 612, height: 792, runs });

const one = (read: ReadResult): ParsedStatement => {
  assert.ok(read.ok, read.ok ? "" : read.error);
  assert.equal(read.statements.length, 1);
  return read.statements[0]!;
};
const refused = (read: ReadResult): string => (read.ok ? "read" : read.error);
const amounts = (statement: ParsedStatement): number[] => statement.lines.map((line) => line.amount);

// ---------------------------------------------------------------------------------------------
// A credit card's statement
// ---------------------------------------------------------------------------------------------

test("a card's statement, through PDF.js: its lines, its balances, and the sums agree", async () => {
  const pages = await pdfPages(lib, makePdf([{ runs: CARD_SUMMARY }, { runs: CARD_TABLE }]));
  assert.ok(pages.ok);
  const statement = one(readPdfStatement(pages.pages));
  assert.deepEqual(statement.lines, [
    { posted: "2026-09-16", date: "2026-09-15", amount: -450, description: "CAFE MAPLE #12 VANCOUVER BC" },
    { posted: "2026-09-22", date: "2026-09-20", amount: -8217, description: "NORTH SHORE GROCER BURNABY BC" },
    // "CR" on a card is money in
    { posted: "2026-09-29", date: "2026-09-28", amount: 25000, description: "PAYMENT RECEIVED - THANK YOU" },
    // the line under a line is more of its wording
    { posted: "2026-10-02", date: "2026-09-30", amount: -1495, description: "ACME WIDGETS OF NOVA SCOTIA DARTMOUTH", memo: "NS" },
    // a card number in a description is cut to its last four digits (IMP-6)
    { posted: "2026-10-05", date: "2026-10-03", amount: -1075, description: "ONLINE STORE ****9012" },
  ]);
  // The statement says it is a Mastercard's; what is owed is a balance below zero. The lines for the subtotal and the
  // total, the card's own heading and the small print are not transactions.
  assert.deepEqual({ ...statement, lines: [] }, {
    parser: "pdf",
    account: { kind: "credit", currency: "CAD", last4: "4821" },
    from: "2026-09-15",
    to: "2026-10-14",
    closingAsOf: "2026-10-14",
    opening: -25000,
    closing: -11237,
    // what it asks for: by when, and the least (cardbill.ts)
    due: "2026-11-09",
    least: 1000,
    lines: [],
    unread: 0,
    warnings: [],
  });
  assert.deepEqual(reconcile(statement.lines, statement.opening, statement.closing), { status: "reconciled", opening: -25000, closing: -11237, sum: 13763 });
  // told that it is a card's, it reads the same; told that it is a bank account's, the same numbers read the other way and no longer add up
  assert.deepEqual(one(readPdfStatement(pages.pages, { kind: "credit" })), statement);
  const asBank = one(readPdfStatement(pages.pages, { kind: "chequing" }));
  assert.deepEqual(amounts(asBank), [450, 8217, 25000, 1495, 1075]);
  assert.equal(reconcile(asBank.lines, asBank.opening, asBank.closing).status, "mismatch");
});

test("a card's balance that says CR is in the cardholder's favour", () => {
  const summary = page(run("ABC Sample Visa", 52.7, 34), run("Previous balance", 80, 106), endingRun("$73.45 CR", 354, 106), run("Statement date", 376, 104), run("Nov. 14, 2026", 544, 104), run("New balance", 80, 187), endingRun("$19.15", 339, 187));
  const table = page(run("DATE", 54, 118, 6), run("DESCRIPTION", 142, 118, 6), endingRun("AMOUNT ($)", 400, 118, 6), run("Oct. 17", 54, 146), run("CAFE MAPLE", 142, 146), endingRun("92.60", 400, 146));
  const statement = one(readPdfStatement([summary, table]));
  assert.deepEqual([statement.opening, statement.closing, amounts(statement)], [7345, -1915, [-9260]]);
  assert.equal(reconcile(statement.lines, statement.opening, statement.closing).status, "reconciled");
  // one date column: it is the day the line was posted
  assert.deepEqual(statement.lines[0], { posted: "2026-10-17", amount: -9260, description: "CAFE MAPLE" });
});

// ---------------------------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------------------------

const head = (y: number): PdfRun[] => [run("Date", 54, y), run("Description", 142, y), endingRun("Amount", 400, y)];
const line = (date: string, words: string, amount: string, y: number): PdfRun[] => [run(date, 54, y), run(words, 142, y), endingRun(amount, 400, y)];

test("a date without a year takes the statement's: the latest year that is not past its end", () => {
  const read = (dated: string, ...dates: string[]): string[] => {
    const statement = one(readPdfStatement([page(run("Sample Visa", 54, 30), run("Statement date", 54, 60), run(dated, 200, 60), ...head(100), ...dates.flatMap((date, i) => line(date, "CAFE MAPLE", "4.50", 120 + i * 13)))]));
    return statement.lines.map((l) => l.posted);
  };
  // December's lines on January's statement are last year's
  assert.deepEqual(read("Jan. 5, 2027", "Dec. 8", "Dec. 31", "Jan. 2"), ["2026-12-08", "2026-12-31", "2027-01-02"]);
  // a line posted a few days after the statement's date is still this year's; one far past it is last year's
  assert.deepEqual(read("Oct. 14, 2026", "Oct. 14", "Oct. 20", "Nov. 30"), ["2025-11-30", "2026-10-14", "2026-10-20"]);
  // the day before the month, and French months
  assert.deepEqual(read("14 oct. 2026", "17 sept.", "2 oct"), ["2026-09-17", "2026-10-02"]);
  assert.deepEqual(read("2026-10-14", "Sep 17", "Oct2"), ["2026-09-17", "2026-10-02"]);
  // the 29th of February, in a year that has one and next to one that has none
  assert.deepEqual(read("Mar. 5, 2028", "Feb. 29"), ["2028-02-29"]);
  // a date with its year needs nothing from the statement
  const own = one(readPdfStatement([page(run("Sample Visa", 54, 30), ...head(100), ...line("Oct. 17, 2026", "CAFE MAPLE", "4.50", 120), ...line("2026-10-19", "CAFE MAPLE", "4.50", 133), ...line("20 Oct 2026", "CAFE MAPLE", "4.50", 146))]));
  assert.deepEqual(own.lines.map((l) => l.posted), ["2026-10-17", "2026-10-19", "2026-10-20"]);
  // without a year anywhere, the statement is not guessed at
  assert.equal(refused(readPdfStatement([page(run("Sample Visa", 54, 30), ...head(100), ...line("Oct. 17", "CAFE MAPLE", "4.50", 120))])), "layout-unclear");
  // and a day that is no day is a line that was not read
  const odd = one(readPdfStatement([page(run("Sample Visa", 54, 30), run("Statement date", 54, 60), run("Mar. 5, 2027", 200, 60), ...head(100), ...line("Feb. 29", "CAFE MAPLE", "4.50", 120), ...line("Feb. 28", "CAFE MAPLE", "4.50", 133))]));
  assert.deepEqual([odd.lines.length, odd.unread, odd.unreadWords, odd.warnings], [1, 1, ["Feb. 29 CAFE MAPLE"], ["no-closing-balance", "lines-left-out"]]);
});

test("dates in numbers only: the order of month and day is read off the lines, or said to be assumed", () => {
  const read = (...dates: string[]): ParsedStatement => one(readPdfStatement([page(run("Sample Visa", 54, 30), run("Statement date", 54, 60), run("Nov. 14, 2026", 200, 60), ...head(100), ...dates.flatMap((date, i) => line(date, "CAFE MAPLE", "4.50", 120 + i * 13)))]));
  // a 17 can only be a day
  assert.deepEqual(read("10/17", "11/02").lines.map((l) => l.posted), ["2026-10-17", "2026-11-02"]);
  assert.deepEqual(read("17/10", "02/11").lines.map((l) => l.posted), ["2026-10-17", "2026-11-02"]);
  assert.deepEqual(read("17/10/2026", "02/11/2026").lines.map((l) => l.posted), ["2026-10-17", "2026-11-02"]);
  assert.deepEqual(read("10/17", "11/02").warnings, ["no-closing-balance"]);
  // nothing settles it: month first, and the person is asked
  const open = read("03/04", "05/06");
  assert.deepEqual(open.lines.map((l) => l.posted), ["2026-03-04", "2026-05-06"]);
  assert.ok(open.warnings.includes("date-order-guessed"));
});

// ---------------------------------------------------------------------------------------------
// A bank account's statement
// ---------------------------------------------------------------------------------------------

test("the row of names says which column is money out, money in and the balance", () => {
  const names = [run("Date", 54, 100), run("Description", 110, 100), endingRun("Withdrawals ($)", 380, 100), endingRun("Deposits ($)", 470, 100), endingRun("Balance ($)", 560, 100)];
  const statement = one(
    readPdfStatement([
      page(
        run("Sample Bank", 54, 30),
        run("Chequing account statement", 54, 44),
        run("Account number: 00123-4567890", 54, 58),
        run("For the period Oct. 1, 2026 to Oct. 31, 2026", 54, 72),
        ...names,
        run("Oct. 1", 54, 120),
        run("Opening balance", 110, 120),
        endingRun("1,000.00", 560, 120),
        run("Oct. 2", 54, 133),
        run("CAFE MAPLE #12", 110, 133),
        endingRun("4.50", 380, 133),
        endingRun("995.50", 560, 133),
        run("Oct. 15", 54, 146),
        run("PAYROLL DEPOSIT ACME WIDGETS", 110, 146),
        endingRun("2,500.00", 470, 146),
        endingRun("3,495.50", 560, 146),
        run("Oct. 20", 54, 159),
        run("RENT", 110, 159),
        endingRun("3,600.00", 380, 159),
        endingRun("104.50 OD", 560 + 14, 159),
        run("Oct. 31", 54, 172),
        run("Closing balance", 110, 172),
        endingRun("104.50 OD", 560 + 14, 172),
      ),
      // what the small print on a later page names does not make the statement a card's
      page(run("Ask us about the Sample Bank Mastercard credit card.", 54, 100)),
    ]),
  );
  assert.deepEqual(statement.lines, [
    { posted: "2026-10-02", amount: -450, description: "CAFE MAPLE #12", balance: 99550 },
    { posted: "2026-10-15", amount: 250000, description: "PAYROLL DEPOSIT ACME WIDGETS", balance: 349550 },
    { posted: "2026-10-20", amount: -360000, description: "RENT", balance: -10450 },
  ]);
  // the two balances are lines of the table here, and are read as what they are
  assert.deepEqual([statement.opening, statement.closing, statement.from, statement.to, statement.unread, statement.warnings], [100000, -10450, "2026-10-01", "2026-10-31", 0, []]);
  // (its first page names it a chequing account's: said, and not asked)
  assert.deepEqual(statement.account, { currency: "CAD", kind: "chequing", last4: "7890" });
  assert.equal(reconcile(statement.lines, statement.opening, statement.closing).status, "reconciled");
});

/** What a statement says of its account: `words` side by side on a row near the top of its page, over a bank account's table or a card's. */
const accountIn = (words: readonly string[], card = false, under: PdfRun[] = []): ParsedStatement["account"] => one(readPdfStatement([page(
  // (in columns 200 apart, or further where one is longer than that)
  run(card ? "Sample credit card" : "Sample Bank", 54, 30), ...words.reduce<PdfRun[]>((row, text, i) => [...row, run(text, Math.max(54 + i * 200, i ? row[i - 1]!.x + row[i - 1]!.w + 24 : 0), 58)], []), ...under,
  run("For the period Oct. 1, 2026 to Oct. 31, 2026", 54, 82),
  run("Date", 54, 120), run("Description", 110, 120), ...(card ? [endingRun("Amount ($)", 560, 120)] : [endingRun("Withdrawals ($)", 380, 120), endingRun("Deposits ($)", 470, 120), endingRun("Balance ($)", 560, 120)]),
  run("Oct. 2", 54, 140), run("CAFE MAPLE #12", 110, 140), endingRun("4.50", card ? 560 : 380, 140), ...(card ? [] : [endingRun("995.50", 560, 140)]),
)])).account;

test("a number is what its label names, and nothing else of the row: not a page's, a day's, a branch's or a telephone's", () => {
  // (read with the rest of the row, a card had another number every month, or two cards one: the day beside them)
  for (const [words, last4] of [
    [["Card number: 4510 55** **** 1234", "Page 1 of 3"], "1234"],
    [["Card number", "4510 55** **** 1234", "Page 2 of 3"], "1234"],
    [["Account number: XXXX XXXX XXXX 1234", "Statement date Oct. 31, 2026"], "1234"],
    [["Account number XXXX-XXXXXX-X1234", "2026-10-31"], "1234"],
    [["Card number", "October 31, 2026"], undefined],
    // the four figures it ends in, where that is all there is; not those of the account it is paid from
    [["Sample Visa Card ending in 1234", "Payment from account ending in 1111"], "1234"],
    [["Account Ending 1-01234"], "1234"],
    [["Payment from account ending in 1111"], undefined],
    [["Chequing 1111111 will be debited"], undefined],
  ] as const) assert.deepEqual(accountIn(words, true), { currency: "CAD", kind: "credit", ...(last4 ? { last4 } : {}) }, words.join(" | "));
  for (const [words, last4] of [
    [["Account number: 1234567", "December 31, 2026"], "4567"],
    [["Account number: 1234567", "31/12/2026"], "4567"],
    [["Account number", "1234567", "1 of 4"], "4567"],
    [["Account number 1234567 Transit 00123"], "4567"],
    [["Transit 00123 Account number 1234567"], "4567"],
    [["Account number: 00123 1234567", "1 800 555-0199"], "4567"],
    // set in groups far apart, it goes on in the cells after
    [["Account number: 00123", "1234567"], "4567"],
    [["Branch 00123", "Account 1234567"], "4567"],
    [["Acct # 1234-567"], "4567"],
    [["Folio 1234567"], "4567"],
    [["Numero de compte : 1234567"], "4567"],
    [["账号：1234567", "2026-10-31"], "4567"],
    [["Your account", "604 555 0199"], undefined],
    [["Account activity to 2026-10-31"], undefined],
    [["Account 604 555 0199"], undefined],
    [["Debit card ending in 9876", "Account ending in 4567"], "4567"],
    [["Visa Debit ending in 9876"], undefined],
  ] as const) assert.equal(accountIn(words).last4, last4, words.join(" | "));
  // under its label, where nothing of a number stands beside it
  assert.equal(accountIn(["Account number", "Statement date"], false, [run("1234567", 54, 69), run("Oct. 31, 2026", 254, 69)]).last4, "4567");
});

test("on two thousand invented first pages the number is right, or is not given: never another one", () => {
  // the number said in many ways and places, among pages, days, telephones, branches, codes and limits
  const random = seeded(20261231), int = (a: number, b: number): number => a + Math.floor(random() * (b - a + 1)), pick = <T,>(of: readonly T[]): T => of[Math.floor(random() * of.length)]!;
  const digits = (n: number): string => Array.from({ length: n }, () => int(0, 9)).join("");
  const day = (): string => pick([`October ${int(1, 28)}, 2026`, `Nov. ${int(1, 28)}, 2026`, `2026-1${int(0, 2)}-${int(10, 28)}`, `0${int(1, 9)}/${int(10, 28)}/2026`, `${int(1, 28)} Dec 2026`, `${int(1, 28)}-Jan-2026`]);
  const other = (): string => pick([`Page ${int(1, 9)} of ${int(1, 9)}`, `${int(1, 9)} of ${int(2, 9)}`, `Page ${int(1, 9)}`, day(), `Statement date ${day()}`, `1 800 555 0${digits(3)}`, `(604) 555-0${digits(3)}`, `Call 604 555 0${digits(3)}`, `Branch ${digits(5)}`, `Credit limit $${int(1, 20)},000.00`, `V${int(1, 9)}N ${int(1, 9)}K${int(1, 9)}`, `${digits(6)}/${digits(3)}`]);
  const tally = { right: 0, none: 0 };
  for (let n = 0; n < 2_000; n++) {
    const card = random() < 0.5, last4 = `${int(3, 9)}${digits(3)}`, long = digits(int(3, 8)) + last4;
    const number = card ? pick([`XXXX XXXX XXXX ${last4}`, `${digits(4)} ${digits(2)}** **** ${last4}`, `XXXX-XXXXXX-X${last4}`, `${digits(4)} ${digits(4)} ${digits(4)} ${last4}`, `•••• ${last4}`]) : pick([long, `${digits(5)}-${long}`, `${digits(5)} ${long}`, `${digits(3)}-${digits(5)}-${long}`]);
    const label = card ? pick(["Card number", "Account number:", "Your card number", "Card no.", "Account #"]) : pick(["Account number:", "Account no.", "Account #", "Chequing account number", "Numero de compte :", "Acct no.", "Everyday Chequing Account", "Savings account no."]);
    // beside its label, in the next cell, under it, or with something else after it in its cell
    const way = int(0, 3), beside = way === 0 ? [`${label} ${number}`, other()] : way === 1 ? [label, number, other()] : way === 2 ? [label, other()] : [`${label} ${number} ${pick([`Transit ${digits(5)}`, "Page 1 of 4", day()])}`, other()];
    const under = [...(way === 2 ? [run(number, 54, 69)] : []), run(other(), 454, 69), run(other(), 54, 96)];
    const got = accountIn(beside, card, under).last4;
    assert.ok(got === undefined || got === last4, `${got} for ${last4}: ${beside.join(" | ")} / ${under.map((r) => r.text).join(" | ")}`);
    tally[got ? "right" : "none"]++;
  }
  assert.ok(tally.none <= 20, `not given ${tally.none} times`);
});

test("a bank account's statement says whether it is chequing or savings by the name beside its number, or by calling itself chequing", () => {
  for (const [words, kind, last4] of [
    [["Chequing account number 00123-1234567"], "chequing", "4567"],
    [["Everyday Chequing Account 00123-1234567"], "chequing", "4567"],
    [["Chequing 1234-5678-901"], "chequing", "8901"],
    [["Personal chequing"], "chequing", undefined],
    [["Account type", "Everyday Chequing"], "chequing", undefined],
    [["Compte-cheques 1234567"], "chequing", "4567"],
    [["支票账户 1234567"], "chequing", "4567"],
    [["Everyday Savings Account 1234567"], "savings", "4567"],
    [["Compte d'epargne no 1234567"], "savings", "4567"],
    [["Chequing 1234567", "Ask about our savings accounts"], undefined, "4567"],
    // what the account is called, whatever the bank's own name is and whatever it offers beside
    [["Willow Savings Credit Union", "Everyday chequing account"], "chequing", undefined],
    [["Willow Savings", "Statement of chequing account", "Ask about our savings accounts"], "chequing", undefined],
    [["Willow Savings", "Account type: Chequing"], "chequing", undefined],
    [["Willow Savings", "Student chequing", "Account number 00123-1234567"], "chequing", "4567"],
    [["Personal e-Savings 00123-1234567"], "savings", "4567"],
    // every bank offers some savings on its first page, and some chequing: neither is proof, and nor is a bank's own name
    [["High interest savings account"], undefined, undefined],
    [["Everyday chequing", "High interest savings account"], undefined, undefined],
    [["Open a chequing account today"], undefined, undefined],
    [["Linked chequing account"], undefined, undefined],
    [["Chequing accounts"], undefined, undefined],
    [["Willow Savings"], undefined, undefined],
    [["Willow Savings Bank"], undefined, undefined],
    [["Savings and chequing"], undefined, undefined],
    // (an amount beside the name is no number)
    [["Chequing", "3,495.50"], "chequing", undefined],
    [["Chequing 1000000.00"], "chequing", undefined],
  ] as const) assert.deepEqual(accountIn(words), { currency: "CAD", ...(kind ? { kind } : {}), ...(last4 ? { last4 } : {}) }, words.join(" | "));
});

test("which of two numbers is the month is seen from the period, where the lines leave it open", () => {
  // two lines of a savings account, both before the 12th: December 5 was May 12
  const days = (over: string, ...of: string[]) => { const { lines, warnings } = one(readPdfStatement([page(run("Sample Bank", 54, 30, 14), run("Savings account", 54, 48), run(over, 54, 66), run("Date", 54, 100), run("Description", 130, 100), endingRun("Withdrawals", 380, 100), endingRun("Deposits", 470, 100), endingRun("Balance", 560, 100),
    ...of.flatMap((day, i) => [run(day, 54, 120 + i * 13), run("Transfer from chequing", 130, 120 + i * 13), endingRun("50.00", 470, 120 + i * 13), endingRun(`1,${i + 1}50.00`, 560, 120 + i * 13)]))])); return [lines.map((line) => line.posted), warnings.includes("date-order-guessed")]; };
  const december = [["2026-12-05", "2026-12-09"], false];
  for (const [over, first, second] of [
    ["Statement period: December 1, 2026 to December 31, 2026", "05/12/2026", "09/12/2026"], ["Statement period: December 1, 2026 to December 31, 2026", "12/05/2026", "12/09/2026"], ["Statement period: December 1, 2026 to December 31, 2026", "05/12", "09/12"],
    ["Statement period: 01/12/2026 to 31/12/2026", "05/12/2026", "09/12/2026"], ["Statement date: December 31, 2026", "05-12-2026", "09-12-2026"], ["Du 1er décembre 2026 au 31 décembre 2026", "05/12/2026", "09/12/2026"],
    // (a period that leaves it open too is read the way that makes it one, and has the lines in it)
    ["Statement period: 10/11/2026 to 09/12/2026", "05/12/2026", "09/12/2026"],
  ] as const) assert.deepEqual(days(over, first, second), december, `${over} // ${first}`);
  assert.deepEqual(days("Statement period: December 1, 2026 to December 31, 2026", "12/12/2026"), [["2026-12-12"], false], "it makes no difference there, and nothing is asked");
  assert.deepEqual(days("Your savings", "05/12/2026", "09/12/2026"), [["2026-05-12", "2026-09-12"], true], "where nothing says, the month first, and it is said to be a guess");
});

test("an account called savings over its table is one where its lines are such an account's; with nothing said, the lines give it its name", () => {
  const put = (title: string, lines: readonly [string, string, string, string][]) => one(readPdfStatement([page(run("Willow Savings", 54, 30, 14), ...(title ? [run(title, 54, 52)] : []), run("Account number: 00123-1234567", 54, 66), run("For the period Oct. 1, 2026 to Oct. 31, 2026", 54, 82),
    run("Date", 54, 120), run("Description", 110, 120), endingRun("Withdrawals ($)", 380, 120), endingRun("Deposits ($)", 470, 120), endingRun("Balance ($)", 560, 120),
    ...lines.flatMap(([day, words, amount, balance], i) => [run(day, 54, 140 + i * 13), run(words, 110, 140 + i * 13), endingRun(amount, words.startsWith("Transfer to") || /[A-Z]{4}/.test(words) ? 380 : 470, 140 + i * 13), endingRun(balance, 560, 140 + i * 13)]))]));
  const by = [["Oct. 2", "Transfer from chequing", "250.00", "1,250.00"], ["Oct. 9", "Transfer to chequing", "100.00", "1,150.00"], ["Oct. 31", "Interest paid", "1.10", "1,151.10"]] as const, shop = [["Oct. 2", "PEARBELL GROCER", "45.00", "955.00"], ["Oct. 9", "DUSKFOG COFFEE", "5.00", "950.00"], ["Oct. 31", "Interest paid", "1.10", "951.10"]] as const;
  assert.equal(put("Primary savings account", by as never).account.kind, "savings");
  assert.equal(put("High interest savings account", shop as never).account.kind, undefined, "an offer, over a table of shops");
  assert.deepEqual([put("", by as never), put("", shop as never)].map((statement) => [statement.account.kind, savings(statement)]), [[undefined, true], [undefined, false]]);
});

test("two days side by side can be named without the word: Trans. and Post, whichever comes first", () => {
  for (const [names, posted, date] of [[["Trans.", "Post"], "2026-10-03", "2026-10-02"], [["Posted", "Trans"], "2026-10-02", "2026-10-03"], [["Transaction", "Posting"], "2026-10-03", "2026-10-02"]] as const) {
    const statement = one(readPdfStatement([page(run("Sample credit card", 54, 30), run("Statement period Oct. 1, 2026 to Oct. 31, 2026", 54, 50),
      run(names[0], 54, 100), run(names[1], 115, 100), run("Description", 200, 100), endingRun("Amount ($)", 560, 100),
      run("Oct 2", 54, 120), run("Oct 3", 115, 120), run("CAFE MAPLE #12", 200, 120), endingRun("4.50", 560, 120))]));
    assert.deepEqual(statement.lines, [{ posted, date, amount: -450, description: "CAFE MAPLE #12" }], names.join(" "));
  }
  // (a column of wording can be called "Transaction" too: with one day before it, it is that)
  const statement = one(readPdfStatement([page(run("Sample credit card", 54, 30), run("Statement period Oct. 1, 2026 to Oct. 31, 2026", 54, 50),
    run("Posted", 54, 100), run("Transaction date", 115, 100), run("Transaction", 200, 100), endingRun("Amount ($)", 560, 100), run("Oct 3", 54, 120), run("Oct 2", 115, 120), run("CAFE MAPLE #12", 200, 120), endingRun("4.50", 560, 120))]));
  assert.equal(statement.lines[0]!.description, "CAFE MAPLE #12");
});

test("a table that keeps a balance can give its day once, with one column for both ways too; a cheque's number in a column of its own is no wording", () => {
  const statement = one(readPdfStatement([page(run("Sample Bank", 54, 30), run("For the period Oct. 1, 2026 to Oct. 31, 2026", 54, 50),
    run("Date", 54, 100), run("Cheque no.", 100, 100), run("Description", 170, 100), endingRun("Amount ($)", 460, 100), endingRun("Balance ($)", 560, 100),
    run("Oct 1", 54, 113), run("Opening balance", 170, 113), endingRun("1,000.00", 560, 113),
    run("Oct 2", 54, 126), run("CAFE MAPLE #12", 170, 126), endingRun("-4.50", 460, 126), endingRun("995.50", 560, 126),
    run("0123", 100, 139), run("Cheque", 170, 139), endingRun("-95.50", 460, 139), endingRun("900.00", 560, 139),
    run("PAYROLL ACME WIDGETS", 170, 152), endingRun("2,000.00", 460, 152), endingRun("2,900.00", 560, 152),
    run("Oct 9", 54, 165), run("0124", 100, 165), run("Cheque", 170, 165), endingRun("-900.00", 460, 165), endingRun("2,000.00", 560, 165),
    run("Closing balance", 170, 178), endingRun("2,000.00", 560, 178))]));
  assert.deepEqual(statement.lines, [
    { posted: "2026-10-02", amount: -450, description: "CAFE MAPLE #12", balance: 99550 }, { posted: "2026-10-02", amount: -9550, description: "Cheque", balance: 90000 },
    { posted: "2026-10-02", amount: 200000, description: "PAYROLL ACME WIDGETS", balance: 290000 }, { posted: "2026-10-09", amount: -90000, description: "Cheque", balance: 200000 },
  ]);
  assert.deepEqual([statement.opening, statement.closing, statement.unread], [100000, 200000, 0]);
});

/** A statement of two accounts, each under its name: over a table of its own, or between the lines of one. Money moves from the first to the second. */
const twoIn = (names: readonly [string, string], own: boolean, cut = false): ParsedStatement[] => {
  const pages: PdfRun[][] = [[run("Sample Credit Union", 54, 30), run("Member statement October 1, 2026 to October 31, 2026", 54, 50), run("Member number 99887766", 54, 64)]];
  let y = 110;
  const put = (...runs: PdfRun[]): void => void pages.at(-1)!.push(...runs), head = (): void => put(run("Date", 54, y), run("Description", 120, y), endingRun("Withdrawals", 380, y), endingRun("Deposits", 470, y), endingRun("Balance", 560, y));
  if (!own) head(), (y += 14);
  for (const [name, opening, lines] of [[names[0], "1,000.00", [["Oct 2", "CAFE MAPLE #12", "4.50", "", "995.50"], ["Oct 20", "TRANSFER TO SAVINGS 7654321", "900.00", "", "95.50"]]], [names[1], "5,000.00", [["Oct 20", "TRANSFER FROM CHEQUING", "", "900.00", "5,900.00"], ["Oct 31", "INTEREST", "", "5.12", "5,905.12"]]]] as const) {
    put(run(name, 54, (y += 14)));
    if (cut && name === names[1]) pages.push([run("Sample Credit Union", 54, 30)]), (y = 50), head();
    if (own) (y += 16), head();
    put(run("Oct 1", 54, (y += 14)), run("Opening balance", 120, y), endingRun(opening, 560, y));
    for (const [day, words, out, into, left] of lines) put(run(day, 54, (y += 13)), run(words, 120, y), ...(out ? [endingRun(out, 380, y)] : []), ...(into ? [endingRun(into, 470, y)] : []), endingRun(left, 560, y));
    put(run("Oct 31", 54, (y += 13)), run("Closing balance", 120, y), endingRun(lines[1][4], 560, y));
  }
  const read = readPdfStatement(pages.map((runs) => page(...runs)));
  return read.ok ? read.statements : [];
};

test("two accounts in one statement are two, whichever way each is named, over its own table or between the lines of one", () => {
  const sums = [[100000, 9550, [-450, -90000]], [500000, 590512, [90000, 512]]];
  for (const [first, second, numbers] of [
    ["Everyday Chequing 1234567", "High Interest Savings 7654321", ["4567", "4321"]],
    ["Everyday Chequing # 1234567", "High Interest Savings # 7654321", ["4567", "4321"]],
    ["Chequing account number 1234567", "Savings account number 7654321", ["4567", "4321"]],
    ["Account 1234567 Everyday Chequing", "Account 7654321 Rainy Day Savings", ["4567", "4321"]],
    ["1234567 Everyday Chequing", "7654321 Rainy Day Savings", ["4567", "4321"]],
    ["Everyday Chequing (1234567)", "Rainy Day Savings (7654321)", ["4567", "4321"]],
    // one member's number for both, and none
    ["Everyday Chequing 1234567", "Rainy Day Savings 1234567", ["4567", "4567"]],
    ["CHEQUING", "SAVINGS", [undefined, undefined]],
  ] as const) for (const own of [true, false]) for (const cut of [false, true]) {
    const read = twoIn([first, second], own, cut), told = `${first} ${own ? "own" : "one"} ${cut ? "cut" : ""}`;
    assert.deepEqual(read.map((one) => [one.opening, one.closing, one.lines.map((line) => line.amount)]), sums, told);
    assert.deepEqual(read.map((one) => one.account.last4), numbers, told);
    assert.deepEqual(read.map((one) => one.account.kind), ["chequing", "savings"], told);
  }
});

test("one account stays one: its name again on every page, a line that names another account, a card's holders each with a table", () => {
  const head = (y: number): PdfRun[] => [run("Date", 54, y), run("Description", 120, y), endingRun("Withdrawals", 380, y), endingRun("Deposits", 470, y), endingRun("Balance", 560, y)];
  const read = readPdfStatement([
    page(run("Everyday Chequing 1234567", 54, 30), run("October 1, 2026 to October 31, 2026", 54, 50), ...head(100), run("Oct 1", 54, 113), run("Opening balance", 120, 113), endingRun("1,000.00", 560, 113), run("Oct 2", 54, 126), run("Transfer to", 120, 126), endingRun("4.50", 380, 126), endingRun("995.50", 560, 126), run("Rainy Day Savings 7654321", 120, 136)),
    page(run("Everyday Chequing 1234567 (continued)", 54, 80), ...head(100), run("Oct 9", 54, 113), run("PAYROLL ACME WIDGETS", 120, 113), endingRun("100.00", 470, 113), endingRun("1,095.50", 560, 113)),
  ]);
  assert.deepEqual(one(read).lines.map((line) => line.amount), [-450, 10000]);
  assert.equal(one(read).account.last4, "4567");
  const card = (y: number, name: string, amount: string): PdfRun[] => [run(name, 54, y), run("Date", 54, y + 14), run("Description", 120, y + 14), endingRun("Amount ($)", 560, y + 14), run("Oct 2", 54, y + 27), run("CAFE MAPLE #12", 120, y + 27), endingRun(amount, 560, y + 27)];
  assert.equal(one(readPdfStatement([page(run("Sample credit card, October 1, 2026 to October 31, 2026", 54, 30), run("Account number XXXX XXXX XXXX 1111", 54, 44), ...card(100, "MIRA FERNSBY Account 5555666", "4.50"), ...card(160, "TOBIAS WREN Account 7777888", "5.50"))])).lines.length, 2);
});

test("one column for both ways: a minus, brackets, CR and DR say which way; with none of them it is said to be assumed", () => {
  const read = (kind: "chequing" | "credit" | undefined, ...money: string[]): ParsedStatement =>
    one(readPdfStatement([page(run("Sample statement", 54, 30), run("Statement date", 54, 60), run("Nov. 14, 2026", 200, 60), ...head(100), ...money.flatMap((amount, i) => line("Oct. 17", "CAFE MAPLE", amount, 120 + i * 13)))], kind ? { kind } : {}));
  assert.deepEqual(amounts(read("chequing", "-4.50", "2,500.00", "(14.95)", "82.17-", "12.00 DR", "5.00 CR", "$1.25", "-$3.00")), [-450, 250000, -1495, -8217, -1200, 500, 125, -300]);
  assert.deepEqual(amounts(read("credit", "-4.50", "2,500.00", "(14.95)", "82.17-", "12.00 DR", "5.00 CR", "$1.25", "-$3.00")), [450, -250000, 1495, 8217, -1200, 500, -125, 300]);
  // not told the kind, and nothing on the first page says a card: read as a bank account's
  assert.deepEqual(amounts(read(undefined, "-4.50", "2,500.00")), [-450, 250000]);
  assert.deepEqual(read("chequing", "-4.50", "2,500.00").warnings, ["no-closing-balance"]);
  // every amount a plain number: on a bank account nothing says which way they went
  assert.deepEqual(read("chequing", "4.50", "2,500.00").warnings, ["sign-guessed", "no-closing-balance"]);
  assert.deepEqual(read("credit", "4.50", "2,500.00").warnings, ["no-closing-balance"]);
});

test("a statement in French: its labels, its months, and a comma for the cents", () => {
  const statement = one(
    readPdfStatement([
      page(
        run("Banque Exemple", 54, 30),
        run("Numéro de compte : 00123-4567890", 54, 58),
        run("Période du relevé : 1 oct. 2026 - 31 oct. 2026", 54, 72),
        run("Solde précédent", 54, 86),
        endingRun("1 000,00 $", 300, 86),
        run("Nouveau solde", 54, 99),
        endingRun("3 413,33 $", 300, 99),
        run("Date", 54, 120),
        run("Description", 110, 120),
        endingRun("Retraits", 380, 120),
        endingRun("Dépôts", 470, 120),
        endingRun("Solde", 560, 120),
        run("2 oct.", 54, 140),
        run("CAFÉ ÉRABLE", 110, 140),
        endingRun("4,50", 380, 140),
        endingRun("995,50", 560, 140),
        run("15 oct.", 54, 153),
        run("DÉPÔT DE PAIE", 110, 153),
        endingRun("2 500,00", 470, 153),
        endingRun("3 495,50", 560, 153),
        run("20 oct.", 54, 166),
        run("ÉPICERIE", 110, 166),
        endingRun("82,17", 380, 166),
        endingRun("3 413,33", 560, 166),
      ),
    ]),
  );
  assert.deepEqual(statement.lines.map((l) => [l.posted, l.amount, l.description, l.balance]), [
    ["2026-10-02", -450, "CAFÉ ÉRABLE", 99550],
    ["2026-10-15", 250000, "DÉPÔT DE PAIE", 349550],
    ["2026-10-20", -8217, "ÉPICERIE", 341333],
  ]);
  assert.deepEqual([statement.opening, statement.closing, statement.from, statement.to, statement.account.last4], [100000, 341333, "2026-10-01", "2026-10-31", "7890"]);
  assert.equal(reconcile(statement.lines, statement.opening, statement.closing).status, "reconciled");
});

test("newest first, with a balance after every line: turned round, and the balances say where it opened and closed", () => {
  const names = [run("Date", 54, 100), run("Description", 110, 100), endingRun("Withdrawals ($)", 380, 100), endingRun("Deposits ($)", 470, 100), endingRun("Balance ($)", 560, 100)];
  const rows = [
    [run("Oct. 20, 2026", 54, 120), run("NORTH SHORE GROCER", 130, 120), endingRun("82.17", 380, 120), endingRun("3,413.33", 560, 120)],
    [run("Oct. 15, 2026", 54, 133), run("PAYROLL DEPOSIT", 130, 133), endingRun("2,500.00", 470, 133), endingRun("3,495.50", 560, 133)],
    [run("Oct. 15, 2026", 54, 146), run("CAFE MAPLE #12", 130, 146), endingRun("4.50", 380, 146), endingRun("995.50", 560, 146)],
  ];
  const statement = one(readPdfStatement([page(run("Sample Bank", 54, 30), ...names, ...rows.flat())]));
  // (the two lines of the 15th keep the order the balances follow: the coffee came before the pay)
  assert.deepEqual(statement.lines.map((l) => [l.posted, l.amount, l.balance]), [
    ["2026-10-15", -450, 99550],
    ["2026-10-15", 250000, 349550],
    ["2026-10-20", -8217, 341333],
  ]);
  assert.deepEqual([statement.opening, statement.closing, statement.warnings], [100000, 341333, []]);
  // a balance that does not follow from the line before it says nothing about the rest
  const broken = one(readPdfStatement([page(run("Sample Bank", 54, 30), ...names, ...rows[0]!, run("Oct. 15, 2026", 54, 133), run("PAYROLL DEPOSIT", 130, 133), endingRun("2,500.00", 470, 133), endingRun("9,999.99", 560, 133), ...rows[2]!)]));
  assert.deepEqual([broken.opening, broken.closing, broken.warnings], [undefined, undefined, ["no-closing-balance"]]);
});

// ---------------------------------------------------------------------------------------------
// What is a line, and what is not
// ---------------------------------------------------------------------------------------------

test("lines set in other ways: one run for the whole line, a cell for each date, the amount against the words", () => {
  const dated = [run("Sample Visa", 54, 30), run("Statement date", 54, 60), run("Nov. 14, 2026", 200, 60)];
  // two columns of dates, named on one line; the second is the day it was posted unless the names say otherwise
  const names = [run("Trans date", 54, 100), run("Posting date", 110, 100), run("Details", 180, 100), endingRun("Amount", 500, 100)];
  const separate = one(readPdfStatement([page(...dated, ...names, run("Oct. 17", 54, 120), run("Oct. 21", 110, 120), run("CAFE MAPLE", 180, 120), endingRun("4.50", 500, 120))]));
  assert.deepEqual(separate.lines, [{ posted: "2026-10-21", date: "2026-10-17", amount: -450, description: "CAFE MAPLE" }]);
  const turned = [run("Posted", 54, 92), run("Date", 54, 100), run("Purchase", 110, 92), run("Date", 110, 100), run("Details", 180, 100), endingRun("Amount", 500, 100)];
  const other = one(readPdfStatement([page(...dated, ...turned, run("Oct. 21", 54, 120), run("Oct. 17", 110, 120), run("CAFE MAPLE", 180, 120), endingRun("4.50", 500, 120))]));
  assert.deepEqual(other.lines, [{ posted: "2026-10-21", date: "2026-10-17", amount: -450, description: "CAFE MAPLE" }]);
  // two columns named "Date" and nothing more: the second is the day it was posted
  const plainNames = [run("Date", 54, 100), run("Date", 110, 100), run("Details", 180, 100), endingRun("Amount", 500, 100)];
  const unnamed = one(readPdfStatement([page(...dated, ...plainNames, run("Oct. 17", 54, 120), run("Oct. 21", 110, 120), run("CAFE MAPLE", 180, 120), endingRun("4.50", 500, 120))]));
  assert.deepEqual(unnamed.lines, [{ posted: "2026-10-21", date: "2026-10-17", amount: -450, description: "CAFE MAPLE" }]);
  // the same day twice is one day
  const same = one(readPdfStatement([page(...dated, ...names, run("Oct. 17", 54, 120), run("Oct. 17", 110, 120), run("CAFE MAPLE", 180, 120), endingRun("4.50", 500, 120))]));
  assert.deepEqual(same.lines, [{ posted: "2026-10-17", amount: -450, description: "CAFE MAPLE" }]);
  // a whole line as one run of text: the dates are its start and the amount its end
  const whole = "Oct. 17 Oct. 21 CAFE MAPLE #12 VANCOUVER 4.50";
  const single = one(readPdfStatement([page(...dated, ...names, { text: whole, x: 54, y: 120, w: 446, h: 9 })]));
  assert.deepEqual(single.lines, [{ posted: "2026-10-21", date: "2026-10-17", amount: -450, description: "CAFE MAPLE #12 VANCOUVER" }]);
  // a number at the end of a description is not the amount: 12 has no cents, and a store's number stands far from the column
  const numbered = one(readPdfStatement([page(...dated, ...names, run("Oct. 17", 54, 120), run("Oct. 21", 110, 120), run("STORE 12", 180, 120), endingRun("4.50", 500, 120), run("Oct. 18", 54, 133), run("Oct. 22", 110, 133), run("STORE 0045 99.99", 180, 133), endingRun("7.25", 500, 133))]));
  assert.deepEqual(numbered.lines.map((l) => [l.amount, l.description]), [[-450, "STORE 12"], [-725, "STORE 0045 99.99"]]);
  // every word a run of its own, a space apart: words that stand together are still one name, one date, one amount
  const wordByWord = one(
    readPdfStatement([
      page(
        ...spaced("Sample Visa", 54, 30),
        ...spaced("Statement date", 54, 60),
        ...spaced("Nov. 14, 2026", 200, 60),
        ...spaced("Previous balance", 54, 73),
        endingRun("250.00", 380, 73),
        run("CR", 382.5, 73),
        ...spaced("New balance", 54, 86),
        endingRun("245.50", 380, 86),
        run("CR", 382.5, 86),
        ...spaced("Trans date", 54, 100),
        ...spaced("Posting date", 110, 100),
        run("Details", 180, 100),
        endingRun("Amount", 500, 100),
        ...spaced("Oct. 17", 54, 120),
        ...spaced("Oct. 21", 110, 120),
        ...spaced("CAFE MAPLE #12", 180, 120),
        endingRun("4.50", 500, 120),
      ),
    ]),
  );
  assert.deepEqual(wordByWord.lines, [{ posted: "2026-10-21", date: "2026-10-17", amount: -450, description: "CAFE MAPLE #12" }]);
  assert.deepEqual([wordByWord.opening, wordByWord.closing, reconcile(wordByWord.lines, wordByWord.opening, wordByWord.closing).status], [25000, 24550, "reconciled"]);
});

test("what is not a line is not read as one, and a line that could not be read is counted", () => {
  const top = [run("Sample Visa", 54, 30), run("Statement date", 54, 60), run("Nov. 14, 2026", 200, 60)];
  const statement = one(
    readPdfStatement([
      page(
        ...top,
        // a date and an amount before any table
        ...line("Oct. 1", "NOT IN A TABLE", "9.99", 80),
        ...head(100),
        ...line("Oct. 17", "CAFE MAPLE", "4.50", 120),
        // more wording under a line: three lines of it at most
        run("FOREIGN CURRENCY 3.25 USD @ 1.3846", 142, 129),
        run("SECOND LINE", 142, 138),
        run("THIRD LINE", 142, 147),
        run("FOURTH LINE", 142, 156),
        ...line("Oct. 18", "NORTH SHORE GROCER", "82.17", 170),
        // under a line, and starting too far left to be more of it
        run("Card number: XXXX XXXX XXXX 4821", 54, 179),
        ...line("Oct. 19", "ACME WIDGETS", "14.95", 192),
        // under a line, where descriptions start, and ending with an amount: a total, not wording
        run("Subtotal", 142, 201),
        endingRun("101.62", 400, 201),
        // a line that starts with a date and has no amount: counted
        run("Oct. 20", 54, 214),
        run("NO AMOUNT HERE", 142, 214),
        // a word and a number are not a date
        run("Items 12", 54, 227),
        endingRun("4.50", 400, 227),
        // a date that does not stand where the dates do
        run("Oct. 21 NOTE", 142, 240),
        endingRun("3.00", 400, 240),
        // an amount far from the column of amounts: counted
        run("Oct. 22", 54, 320),
        run("TOO FAR LEFT", 142, 320),
        endingRun("7.00", 300, 320),
        // a number with no cents at the end of a line is not its amount, even where the amounts stand: counted
        { text: "Oct. 23 STORE 12", x: 54, y: 333, w: 340, h: 9 },
      ),
      // the table goes on over the page without its row of names; a balance named in a sentence is not the statement's
      // and wording far below a line is not that line's
      page(...line("Oct. 24", "CAFE MAPLE", "1.00", 60), run("Thank you for being a customer", 142, 130), run("Total balance for purposes of interest", 54, 200), endingRun("$99.05", 400, 200), run("Total balance not yet due", 54, 214), endingRun("$1.00", 400, 214)),
    ]),
  );
  assert.deepEqual(statement.lines, [
    { posted: "2026-10-17", amount: -450, description: "CAFE MAPLE", memo: "FOREIGN CURRENCY 3.25 USD @ 1.3846 SECOND LINE THIRD LINE" },
    { posted: "2026-10-18", amount: -8217, description: "NORTH SHORE GROCER" },
    { posted: "2026-10-19", amount: -1495, description: "ACME WIDGETS" },
    { posted: "2026-10-24", amount: -100, description: "CAFE MAPLE" },
  ]);
  assert.deepEqual([statement.unread, statement.opening, statement.closing, statement.warnings], [3, undefined, undefined, ["no-closing-balance", "lines-left-out"]]);
  assert.deepEqual(statement.unreadWords, ["Oct. 20 NO AMOUNT HERE", "Oct. 22 TOO FAR LEFT 7.00", "Oct. 23 STORE 12"]);
  // A statement with no balances is put in the order of its days (one card's lines, then the next card's), and lines
  // of one day stay as they stood. One that lists the newest first is turned round before that.
  const cards = one(readPdfStatement([page(...top, ...head(100), ...line("Oct. 17", "A", "1.00", 120), ...line("Oct. 19", "C", "3.00", 133), ...line("Oct. 17", "B", "2.00", 146), ...line("Oct. 19", "D", "4.00", 159))]));
  assert.deepEqual(cards.lines.map((l) => l.description), ["A", "B", "C", "D"]);
  const newest = one(readPdfStatement([page(...top, ...head(100), ...line("Oct. 19", "D", "4.00", 120), ...line("Oct. 19", "C", "3.00", 133), ...line("Oct. 17", "B", "2.00", 146), ...line("Oct. 17", "A", "1.00", 159))]));
  assert.deepEqual(newest.lines.map((l) => l.description), ["A", "B", "C", "D"]);
});

test("a PDF that is no statement, or has no table this reader knows, is refused", () => {
  assert.equal(refused(readPdfStatement([])), "layout-unclear");
  assert.equal(refused(readPdfStatement([page(run("Dear customer, your statement is ready.", 54, 100))])), "layout-unclear");
  // lines with dates and amounts, and no row of names over them
  assert.equal(refused(readPdfStatement([page(run("Statement date", 54, 60), run("Nov. 14, 2026", 200, 60), ...line("Oct. 17", "CAFE MAPLE", "4.50", 120))])), "layout-unclear");
  // a row of names needs a date first and a column of money: these are not one
  for (const names of [
    [run("Description", 54, 100), run("Date", 200, 100), endingRun("Amount", 400, 100)],
    [run("Date", 54, 100), run("Description", 142, 100), run("Reference", 300, 100)],
    [run("Date", 54, 100), run("Description", 142, 100), endingRun("Balance", 400, 100)],
    [run("Date", 54, 100), endingRun("Amount", 400, 100)],
    [run("Date", 54, 100), run("Description", 142, 100), endingRun("Amount", 300, 100), endingRun("Debit", 400, 100)],
    [run("The date on which your statement is printed each month", 54, 100), run("Description", 345, 100), endingRun("Amount", 440, 100)],
  ])
    assert.equal(refused(readPdfStatement([page(run("Statement date", 54, 60), run("Nov. 14, 2026", 200, 60), ...names, ...line("Oct. 17", "CAFE MAPLE", "4.50", 120))])), "layout-unclear");
  // (a row of names with no money in it is no table of transactions, with or without lines under it)
  assert.equal(refused(readPdfStatement([page(run("Date", 54, 100), run("Description", 142, 100), run("Reference", 300, 100))])), "layout-unclear");
  // a table with nothing in it is a statement with no transactions
  assert.equal(refused(readPdfStatement([page(run("Statement date", 54, 60), run("Nov. 14, 2026", 200, 60), ...head(100))])), "no-lines");
});

test("whatever the pages hold, the reader answers and does not throw", () => {
  const random = seeded(11);
  const pick = <T>(from: readonly T[]): T => from[Math.floor(random() * from.length)]!;
  const WORDS = ["Date", "DATE", "Posting", "Description", "Amount", "Balance", "Withdrawals", "Deposits", "Oct. 17", "17 oct.", "10/17", "2026-10-17", "Oct. 17, 2026", "4.50", "$1,234.56", "1 234,56 $", "12.00 CR", "(3.00)", "-", "$", "CR", "Statement date", "Statement period", "Previous balance", "New balance", "Card number", "XXXX 1234", "CAFE MAPLE", "", " ", "é", "余额", "日期", "金额", "0", "99"];
  for (let round = 0; round < 400; round++) {
    const pages = Array.from({ length: 1 + Math.floor(random() * 3) }, () =>
      page(...Array.from({ length: Math.floor(random() * 40) }, () => ({ text: pick(WORDS) + (random() < 0.3 ? ` ${pick(WORDS)}` : ""), x: pick([54, 88, 142, 300, 365, 400, 470, 560]) + random() * 4, y: 20 + Math.floor(random() * 30) * 13, w: random() * 80, h: pick([0, 6, 9, 13]) }))),
    );
    const read = readPdfStatement(pages, pick([{}, { kind: "credit" as const }, { kind: "chequing" as const, currency: "USD" }]));
    if (read.ok) {
      for (const statement of read.statements) {
        assert.equal(statement.parser, "pdf");
        for (const l of statement.lines) assert.ok(/^\d{4}-\d\d-\d\d$/.test(l.posted) && Number.isSafeInteger(l.amount) && typeof l.description === "string");
      }
    } else assert.ok(["layout-unclear", "no-lines", "too-long"].includes(read.error), read.error);
  }
});

// ---------------------------------------------------------------------------------------------
// A bank's statement of two accounts (the second real layout the reader met, 20 December 2026)
// ---------------------------------------------------------------------------------------------

test("a bank's statement of a chequing and a savings account, through PDF.js: each its own statement, and the sums agree", async () => {
  const pages = await pdfPages(lib, makePdf([{ runs: BANK_PAGE_1 }, { runs: BANK_PAGE_2 }, { runs: BANK_PAGE_3 }]));
  assert.ok(pages.ok);
  const read = readPdfStatement(pages.pages);
  assert.ok(read.ok, read.ok ? "" : read.error);
  assert.equal(read.statements.length, 2);
  const [chequing, savings] = read.statements as [ParsedStatement, ParsedStatement];
  assert.deepEqual(chequing.account, { kind: "chequing", currency: "CAD", last4: "4567" });
  assert.deepEqual([chequing.from, chequing.to, chequing.opening, chequing.closing], ["2026-10-14", "2026-11-14", 2500, 31956]);
  // (money "deducted from your account" is out and "added to your account" in: the names are over two lines)
  assert.deepEqual(chequing.lines.map((l) => [l.posted, l.amount, l.balance]), [
    ["2026-10-16", 50000, 52500],
    ["2026-10-16", 12000, 64500],
    ["2026-10-17", -4544, 59956],
    ["2026-10-19", 125000, 184956],
    ["2026-10-20", -150000, 34956],
    ["2026-10-25", -3000, 31956],
  ]);
  assert.equal(chequing.lines[3]!.description, "Direct Deposit, SAMPLE WORKS PAY/PAY");
  assert.ok(!chequing.lines[2]!.description.includes("0001112223334445556"), "an account's number in a description is masked");
  assert.deepEqual([chequing.unread, chequing.warnings], [0, []]);
  assert.deepEqual(savings.account, { kind: "savings", currency: "CAD", last4: "6543" });
  assert.deepEqual([savings.opening, savings.closing, savings.lines.map((l) => [l.posted, l.amount, l.description])], [6000, 6005, [["2026-10-31", 5, "Interest Paid"]]]);
  for (const statement of read.statements) assert.equal(reconcile(statement.lines, statement.opening, statement.closing).status, "reconciled");
});
