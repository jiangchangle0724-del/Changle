/**
 * When a card has to be paid by, and the least that has to be paid, as its statement says (cardbill.ts): every name for
 * it, in a list, in one piece, in a box, or in a sentence, with the day written every way; and the other days a page has,
 * which are none of it. Everything here is invented (SEC-12).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readPdfStatement } from "../src/core/pdfstatement";
import type { PdfRun } from "../src/core/pdftext";
import { tenth, width } from "./pdfsamples";

const run = (text: string, x: number, y: number): PdfRun => ({ text, x, y, w: tenth(width(text, 9)), h: 9 });
const ending = (text: string, edge: number, y: number): PdfRun => ({ text, x: tenth(edge - width(text, 9)), y, w: tenth(width(text, 9)), h: 9 });

type Way = "list" | "one" | "beside" | "box" | "tall";
const WAYS: readonly Way[] = ["list", "one", "beside", "box", "tall"];
/** A card's page, its period 25 November to 24 December 2026, with these names and what they name set one way. */
function page(facts: readonly [name: string, value: string][], way: Way, more: readonly string[] = [], decimal: "." | "," = ".") {
  const cents = (text: string): string => (decimal === "," ? text.replace(",", " ").replace(".", ",") : text), runs: PdfRun[] = [run("Sample credit card", 54, 26), run("Statement period: November 25, 2026 to December 24, 2026", 54, 44), run("Previous balance", 54, 60), ending(cents("$100.00"), 290, 60), run("New balance", 54, 73), ending(cents("$1,623.31"), 290, 73)];
  let y = 96;
  if (way === "list") facts.forEach(([name, value], i) => runs.push(run(name, 330, 60 + i * 13), ending(value, 570, 60 + i * 13)));
  else if (way === "box" || way === "tall") {
    facts.forEach(([name, value], i) => {
      const x = 54 + (i * 520) / facts.length, cut = way === "tall" ? name.lastIndexOf(" ") : -1;
      runs.push(...(cut > 0 ? [run(name.slice(0, cut), x, y), run(name.slice(cut + 1), x, y + 11)] : [run(name, x, y)]), run(value, x, y + (way === "tall" ? 24 : 12)));
    });
    y += 40;
  } else for (const [name, value] of facts) runs.push(...(way === "one" ? [run(`${name} ${value}`, 54, y)] : [run(name, 54, y), run(value, 54 + width(name, 9) + 16, y)])), (y += 13);
  for (const line of more) runs.push(run(line, 54, (y += 11)));
  y += 30;
  runs.push(run("Date", 54, y), run("Description", 130, y), ending("Amount ($)", 560, y));
  for (const [day, words, amount] of [["Nov 28", "CAFE MAPLE #12", "1,423.31"], ["Dec 10", "PAYMENT - THANK YOU", "-100.00"], ["Dec 20", "ACME WIDGETS", "200.00"]] as const) runs.push(run(day, 54, (y += 13)), run(words, 130, y), ending(cents(amount), 560, y));
  return { width: 612, height: 792, runs };
}
const asked = (...of: Parameters<typeof page>) => {
  const got = readPdfStatement([page(...of)], { today: "2026-12-31" });
  assert.ok(got.ok, JSON.stringify(got));
  const [card] = got.statements;
  assert.deepEqual([card!.account.kind, card!.opening, card!.closing, card!.lines.length], ["credit", -10000, -162331, 3], `the rest is read as it was: ${JSON.stringify(of[0])} ${of[1]}`);
  return [card!.due, card!.least];
};

const DUE = ["Payment due date", "PAYMENT DUE DATE:", "Your payment due date", "Payment due", "Payment due by", "Payment is due by", "Due date", "Due by", "Minimum payment due date", "Minimum payment due by", "Please pay by", "Pay by", "Please pay this amount by", "Next payment due date", "Payment date", "Payment required by", "Payment must be received by", "To avoid interest, pay by", "Pay your new balance by", "Payment due date (mm/dd/yyyy)",
  "Date d'échéance", "Date d’échéance du paiement", "Date limite de paiement", "Paiement dû le", "Paiement exigible le", "À payer avant le", "Payable au plus tard le", "到期还款日", "最后还款日", "还款日", "本期还款日", "缴款截止日", "到期還款日", "付款到期日"];
const LEAST = ["Minimum payment", "MINIMUM PAYMENT DUE", "Your minimum payment:", "Minimum amount due", "Total minimum payment due", "Minimum monthly payment", "Min. payment due", "Minimum payment owing", "Paiement minimum", "Paiement minimum exigible", "Montant minimum dû", "最低还款额", "本期最低还款额", "最低應繳金額"];

test("the day a card has to be paid by is read under every name, in every way a page sets it", () => {
  const wrong: string[] = [];
  for (const name of DUE) for (const way of WAYS) {
    const [due, least] = asked([["Minimum payment", "$48.00"], [name, "January 14, 2027"], ["Credit limit", "$5,000.00"]], way);
    if (due !== "2027-01-14" || least !== 4800) wrong.push(`${name} (${way}): ${due}, ${least}`);
  }
  assert.deepEqual(wrong, []);
});

test("so is the least that has to be paid", () => {
  const wrong: string[] = [];
  for (const name of LEAST) for (const way of WAYS) {
    const [due, least] = asked([["Payment due date", "Jan 14, 2027"], [name, "$1,048.00"], ["Credit limit", "$5,000.00"]], way);
    if (due !== "2027-01-14" || least !== 104800) wrong.push(`${name} (${way}): ${due}, ${least}`);
  }
  assert.deepEqual(wrong, []);
});

test("its day is read however it is written, and one without its year is the next there is", () => {
  const wrong: string[] = [];
  for (const day of ["January 14, 2027", "Jan 14, 2027", "JAN 14, 2027", "Jan. 14, 2027", "14 Jan 2027", "14JAN2027", "14-Jan-27", "2027-01-14", "2027/01/14", "01/14/2027", "01/14/27", "01-14-2027", "Jan 14", "JAN. 14", "14 janvier 2027", "14 janv. 2027", "2027年1月14日", "2027年01月14日", "Thursday, January 14, 2027"]) for (const way of WAYS) {
    const [due] = asked([["Minimum payment", "$48.00"], ["Payment due date", day]], way);
    if (due !== "2027-01-14") wrong.push(`${day} (${way}): ${due}`);
  }
  assert.deepEqual(wrong, []);
});

test("a sentence can say both, also over two lines", () => {
  for (const [lines, due, least] of [
    [["Your minimum payment of $48.00 is due by January 14, 2027."], "2027-01-14", 4800],
    [["Your minimum payment of $48.00 is due", "by January 14, 2027. Thank you."], "2027-01-14", 4800],
    [["Please pay $1,623.31 by January 14, 2027 to avoid interest charges on your purchases."], "2027-01-14", undefined],
    [["To avoid interest, pay your new balance in full by Jan 14, 2027."], "2027-01-14", undefined],
    [["Make at least your minimum payment of $48.00 on or before Jan 14, 2027"], "2027-01-14", 4800],
    [["Votre paiement minimum de 48,00 $ doit être reçu au plus tard le 14 janvier 2027."], "2027-01-14", 4800],
  ] as [string[], string, number | undefined][]) assert.deepEqual(asked([["Credit limit", lines[0]!.includes("48,00") ? "5 000,00 $" : "$5,000.00"]], "beside", lines, lines[0]!.includes("48,00") ? "," : "."), [due, least], lines.join(" / "));
});

test("a page's other days are none of it", () => {
  const nothing = [undefined, undefined];
  for (const lines of [
    ["Your next statement date is January 24, 2027."], ["Statement date: January 24, 2027"], ["Your points expire on January 31, 2027."], ["This offer ends January 31, 2027. Pay with your card to take part."],
    ["Promotional rate of 1.99% on balance transfers until January 31, 2027"], ["Payments received after January 14, 2027 show on your next statement."], ["Your last payment was received on December 10, 2026."], ["New rates are effective January 15, 2027."], ["If we receive your payment late, by January 20, 2027, you lose your rate"],
  ]) assert.deepEqual(asked([["Credit limit", "$5,000.00"]], "beside", lines), nothing, lines[0]);
  // (nor one that cannot be it: before the statement's end, on it, or months later)
  for (const day of ["December 10, 2026", "December 24, 2026", "December 26, 2026", "March 14, 2027", "January 14, 2026"]) assert.deepEqual(asked([["Payment due date", day]], "beside"), nothing, day);
  // (the amount beside a name is no day of it, and the next name's day is not this one's)
  assert.deepEqual(asked([["Total payment due", "$48.00"], ["Next statement", "January 24, 2027"]], "box"), nothing);
  assert.deepEqual(asked([["Amount past due", "$12.00"], ["Annual fee due", "$120.00"]], "list"), nothing);
});
