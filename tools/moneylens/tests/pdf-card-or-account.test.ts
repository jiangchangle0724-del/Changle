/**
 * A card's statement, or a bank account's (src/core/pdfstatement.ts)? Cards are named all over a bank account's: in its
 * lines ("Visa Debit purchase", a card paid), and in what its page offers. Taken for a card's, everything bought would be
 * money in. Every statement here is made up in this file, and no bank is named (SEC-12, IN-2).
 */
import assert from "node:assert/strict";
import test from "node:test";
import type { ParsedStatement } from "../src/core/model";
import { readPdfStatement } from "../src/core/pdfstatement";
import type { PdfRun } from "../src/core/pdftext";
import { tenth, width } from "./pdfsamples";
import { dice } from "./seeded";

const run = (text: string, x: number, y: number, h = 8): PdfRun => ({ text, x, y, w: tenth(width(text, h)), h });
const ending = (text: string, right: number, y: number): PdfRun => ({ text, x: tenth(right - width(text, 8)), y, w: tenth(width(text, 8)), h: 8 });

/** A page: what stands over the table, the names of its columns with where each ends, and its lines, day, words and what is under each name. */
function read(over: readonly (readonly [string, string?])[], names: readonly [string, number][], lines: readonly (readonly [number, string, ...(string | undefined)[]])[]): ParsedStatement {
  const top = 60 + over.length * 13, runs = [
    ...over.flatMap(([words, amount], i) => [run(words, 40, 40 + i * 13), ...(amount ? [ending(amount, 260, 40 + i * 13)] : [])]), run("Date", 40, top), run("Description", 100, top), ...names.map(([name, right]) => ending(name, right, top)),
    ...lines.flatMap(([day, words, ...amounts], i) => [run(`Dec ${String(day).padStart(2, "0")}`, 40, top + 13 + i * 13), run(words, 100, top + 13 + i * 13), ...amounts.flatMap((amount, n) => (amount ? [ending(amount, names[n]![1], top + 13 + i * 13)] : []))]),
  ];
  const result = readPdfStatement([{ width: 612, height: 792, runs }]);
  assert.ok(result.ok, JSON.stringify(result));
  return result.statements[0]!;
}
const PERIOD = ["Statement period: December 1, 2026 to December 31, 2026"] as const;
const said = (statement: ParsedStatement) => [statement.account.kind, statement.lines.map((line) => line.amount), statement.warnings.filter((warning) => warning === "sign-guessed")];

test("a bank account that names cards, in its lines and beside them, is a bank account", () => {
  const lines = [[1, "Payroll deposit", "2,450.00", "3,450.00"], [2, "Visa Debit purchase DUSKFOG", "-5.75", "3,444.25"], [3, "Credit card payment", "-400.00", "3,044.25"], [4, "Bill payment MASTERCARD", "-120.00", "2,924.25"], [9, "PEARBELL GROCER", "-84.25", "2,840.00"]] as const;
  const want = [245_000, -575, -40_000, -12_000, -8_425];
  for (const over of [[["Sample Bank"], ["Everyday chequing account"], PERIOD], [["Sample Bank"], ["Account activity"], ["Get a Visa card today"], PERIOD], [["Sample Bank"], ["Credit cards"], ["Chequing", "2,840.00"], ["Rewards Visa", "412.50"], PERIOD]] as const) {
    assert.deepEqual(said(read(over, [["Amount ($)", 470], ["Balance ($)", 570]], lines))[1], want, over.map(([words]) => words).join(" | "));
    assert.deepEqual(said(read(over, [["Amount ($)", 560]], lines.map(([day, words, amount]) => [day, words, amount])))[1], want, "with no balance beside the lines");
  }
  assert.equal(read([["Sample Bank"], ["Everyday chequing account"], PERIOD], [["Amount ($)", 470], ["Balance ($)", 570]], lines).account.kind, "chequing");
});

test("a card's is a card's, however it prints what was bought, in one column or two", () => {
  const over = [["Sample Bank"], ["Rewards Mastercard"], ["Previous balance", "412.50"], ["New balance", "102.50"], PERIOD] as const, want = ["credit", [-6_000, -3_000, 40_000], []];
  assert.deepEqual(said(read(over, [["Amount ($)", 560]], [[2, "PEARBELL GROCER", "60.00"], [3, "DUSKFOG COFFEE", "30.00"], [9, "PAYMENT - THANK YOU", "-400.00"]])), want);
  assert.deepEqual(said(read(over, [["Amount ($)", 560]], [[2, "PEARBELL GROCER", "-60.00"], [3, "DUSKFOG COFFEE", "-30.00"], [9, "PAYMENT - THANK YOU", "400.00"]])), want, "with a minus");
  for (const names of [["Charges ($)", "Payments ($)"], ["Debit", "Credit"], ["Debit", "Payments"], ["Purchases", "Payments and credits"]] as const)
    assert.deepEqual(said(read(over, [[names[0], 460], [names[1], 560]], [[2, "PEARBELL GROCER", "60.00"], [3, "DUSKFOG COFFEE", "30.00"], [9, "PAYMENT - THANK YOU", undefined, "400.00"]])), want, names.join(" | "));
  // (payments beside deposits are money out of an account)
  assert.deepEqual(said(read([["Sample Bank"], ["Statement of account"], PERIOD], [["Payments", 380], ["Deposits", 470], ["Balance", 560]], [[2, "PEARBELL GROCER", "60.00", undefined, "940.00"], [3, "Payroll", undefined, "900.00", "1,840.00"], [9, "DUSKFOG COFFEE", "4.00", undefined, "1,836.00"]]))[1], [-6_000, 90_000, -400]);
});

test("amounts printed with no sign go the way their balances do, also where no opening balance is given", () => {
  const statement = read([["Sample Bank"], ["Student chequing"], PERIOD], [["Amount", 470], ["Balance", 570]], [[1, "PEARBELL GROCER", "60.00", "940.00"], [2, "e-Transfer received", "25.00", "965.00"], [3, "Visa Debit purchase MOSSBANK", "40.00", "925.00"], [4, "Interest paid", "0.10", "925.10"]]);
  assert.deepEqual(said(statement), ["chequing", [-6_000, 2_500, -4_000, 10], []]);
  assert.deepEqual([statement.opening, statement.closing], [100_000, 92_510]);
});

test("eight hundred invented statements, accounts' and cards', printed in every way: not one is turned round", () => {
  const SHOPS = ["PEARBELL GROCER", "DUSKFOG COFFEE", "MOSSBANK FUEL", "STREAMBOX", "QUILLMOSS SUSHI"], money = (n: number): string => (Math.abs(n) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  let known = 0;
  for (let k = 1; k <= 800; k++) {
    const { next, int, pick } = dice(k * 7919), maybe = (p: number): boolean => next() < p, card = maybe(0.45), two = maybe(0.25), beside = maybe(card ? 0.2 : 0.7), minusIsOut = !card || maybe(0.2), after = maybe(0.2);
    const over: [string, string?][] = [[pick(["Sample Bank", "Willow Savings", "Fernhill Credit Union"])], [card ? pick(["Sample Visa card", "Rewards Mastercard", "Your credit card statement"]) : pick(["Everyday chequing account", "Student Chequing", "Account activity"])]];
    if (card ? maybe(0.5) : maybe(0.4)) over.push(card ? pick([["Credit limit", "5,000.00"], ["Pay from your chequing account"], ["Minimum payment", "10.00"]] as [string, string?][]) : [pick(["Get a Visa card today", "Ask about our credit cards", "Your debit card number: **** 4821", "Visa Debit card"])]);
    // (a bank's website lists the other accounts beside. A card there that prints what was bought with a minus and thanks for nothing could be any of them: its amounts are right all the same)
    if (!(card && minusIsOut) && maybe(0.3)) for (const [name, amount] of [["Everyday Chequing 4821", "1,204.11"], ["Rewards Visa 9012", "88.20"]] as const) over.push([name, amount]);
    let left = card ? int(10_000, 90_000) : int(900_000, 1_400_000), day = 1;
    const opening = left, want: number[] = [], lines = Array.from({ length: int(5, 18) }, (_, i) => {
      const into = i > 1 && maybe(card ? 0.12 : 0.25), amount = int(500, 40_000) * (into ? 1 : -1);
      day = Math.min(31, day + int(0, 2));
      want.push(amount);
      left += card ? -amount : amount;
      const printed = minusIsOut ? amount : -amount, sign = printed < 0 ? (after ? `${money(printed)}-` : `-${money(printed)}`) : money(printed);
      const words = card ? (into ? pick(["PAYMENT - THANK YOU", "ONLINE BANKING PAYMENT"]) : pick(SHOPS)) : into ? pick(["Payroll deposit", "e-Transfer received", "Interest paid"]) : pick([...SHOPS, "Visa Debit purchase DUSKFOG", "Credit card payment", "Bill payment MASTERCARD", "Monthly fee"]);
      return [day, words, ...(two ? [into ? undefined : money(amount), into ? money(amount) : undefined] : [sign]), ...(beside ? [money(left)] : [])] as const;
    });
    if (maybe(0.5)) over.push([card ? "Previous balance" : "Opening balance", money(opening)], [card ? "New balance" : "Closing balance", money(left)]);
    over.push([...PERIOD]);
    const statement = read(over, [...((two ? [[card ? "Charges" : "Withdrawals", 380], [card ? "Payments" : "Deposits", 470]] : [["Amount ($)", 470]]) as [string, number][]), ...(beside ? [["Balance ($)", 570] as [string, number]] : [])], lines);
    const about = `${k}: ${over.map((words) => words.join(" ")).join(" | ")} // ${lines.map((line) => line.join(" ")).join(" | ")}`;
    assert.deepEqual(statement.lines.map((line) => line.amount), want, about);
    if (statement.account.kind) known++, assert.equal(statement.account.kind === "credit", card, about);
  }
  assert.ok(known > 600, `${known} of 800 say whose they are`);
});
