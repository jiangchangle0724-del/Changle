/**
 * What a statement says of itself over its table, its two balances and its period, on some thousands of invented first
 * pages (SEC-12): the names banks give them, in English and in French, in a list, in one piece with the amount, beside it,
 * or in a box whose names stand over their amounts; and on a card's, when it is due and the least that has to be paid;
 * among limits and sentences that name a balance too. Each is read right or not at all, and here all of them are read: a wrong one costs the person a look at a statement
 * that was fine, and one not read leaves it unchecked. A seed makes the same pages each time.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { addDays, addMonths, type Day } from "../src/core/dates";
import { readPdfStatement } from "../src/core/pdfstatement";
import type { PdfRun } from "../src/core/pdftext";
import { reconcile } from "../src/core/reconcile";
import { tenth, width } from "./pdfsamples";
import { seeded } from "./seeded";

const run = (text: string, x: number, y: number): PdfRun => ({ text, x, y, w: tenth(width(text, 9)), h: 9 });
const ending = (text: string, edge: number, y: number): PdfRun => ({ text, x: tenth(edge - width(text, 9)), y, w: tenth(width(text, 9)), h: 9 });
const capital = (text: string): string => text[0]!.toUpperCase() + text.slice(1);

type Tongue = {
  months: string[]; short: string[]; decimal: "." | ","; long: (day: Day) => string;
  opening: Record<"card" | "bank", string[]>; closing: Record<"card" | "bank", string[]>;
  period: ((from: Day, to: Day) => string)[]; around: ((amount: string, due: string) => string)[]; others: [string, "amount" | "due"][];
  shops: string[]; paid: string; pay: string; head: { card: string[]; bank: string[] };
};
const [year, month, date] = [(day: Day) => day.slice(0, 4), (day: Day) => Number(day.slice(5, 7)) - 1, (day: Day) => Number(day.slice(8))];
const EN: Tongue = {
  months: "January February March April May June July August September October November December".split(" "), short: "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "), decimal: ".",
  long: (day) => `${EN.months[month(day)]} ${date(day)}, ${year(day)}`,
  opening: { card: ["Previous balance", "Previous Balance:", "Your previous balance", "Previous statement balance", "Balance from last statement", "Balance forward", "Opening balance"], bank: ["Opening balance", "Your opening balance", "Balance forward", "Starting balance"] },
  closing: { card: ["New balance", "New Balance:", "Your new balance", "Total new balance", "Statement balance", "Total account balance", "Closing balance"], bank: ["Closing balance", "Your closing balance", "Ending balance", "Final balance"] },
  period: [(a, b) => `Statement period: ${EN.long(a)} to ${EN.long(b)}`, (a, b) => `${EN.short[month(a)]} ${date(a)}, ${year(a)} - ${EN.short[month(b)]} ${date(b)}, ${year(b)}`, (a, b) => `Period covered by this statement ${EN.short[month(a)]} ${date(a)} - ${EN.short[month(b)]} ${date(b)}, ${year(b)}`, (a, b) => `Billing period: ${a} to ${b}`],
  around: [(n, due) => `Your new balance of ${n} is due on ${due}.`, () => "Total balance for purposes of interest $0.00", (n) => `Purchases balance ${n}`, () => "New balance not yet due", (n) => `Total payment due ${n}`],
  others: [["Minimum payment", "amount"], ["Payment due date", "due"], ["Credit limit", "amount"], ["Available credit", "amount"]],
  shops: ["CAFE MAPLE #12", "NORTH SHORE GROCER", "ACME WIDGETS"], paid: "PAYMENT - THANK YOU", pay: "PAYROLL ACME WIDGETS", head: { card: ["Date", "Description", "Amount ($)"], bank: ["Date", "Description", "Withdrawals ($)", "Deposits ($)", "Balance ($)"] },
};
const FR: Tongue = {
  months: "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(" "), short: "janv. févr. mars avr. mai juin juill. août sept. oct. nov. déc.".split(" "), decimal: ",",
  long: (day) => `${date(day) === 1 ? "1er" : date(day)} ${FR.months[month(day)]} ${year(day)}`,
  opening: { card: ["Solde précédent", "Votre solde précédent :", "Ancien solde", "Solde du relevé précédent"], bank: ["Solde d’ouverture", "Solde reporté", "Solde précédent", "Solde au début"] },
  closing: { card: ["Nouveau solde", "Votre nouveau solde :", "Solde du relevé", "Solde total"], bank: ["Solde de clôture", "Solde de fermeture", "Solde à la fin"] },
  period: [(a, b) => `Période du ${FR.long(a)} au ${FR.long(b)}`, (a, b) => `Relevé du ${FR.long(a)} au ${FR.long(b)}`, (a, b) => `Période : ${a} au ${b}`],
  around: [(n) => `Solde moyen ${n}`, () => "Intérêts sur le solde précédent 1,23 $"],
  others: [["Paiement minimum", "amount"], ["Date d'échéance", "due"], ["Limite de crédit", "amount"], ["Crédit disponible", "amount"]],
  shops: ["CAFE DU COIN #12", "MARCHE NORD", "ACME WIDGETS"], paid: "PAIEMENT - MERCI", pay: "PAIE ACME WIDGETS", head: { card: ["Date", "Description", "Montant ($)"], bank: ["Date", "Description", "Retraits ($)", "Dépôts ($)", "Solde ($)"] },
};

/** One invented page, and what it says. */
function pageOf(tongue: Tongue, random: () => number) {
  const int = (a: number, b: number): number => a + Math.floor(random() * (b - a + 1)), pick = <T,>(of: readonly T[]): T => of[Math.floor(random() * of.length)]!;
  const card = random() < 0.5, kind = card ? "card" as const : "bank" as const, from = `2026-${String(int(1, 12)).padStart(2, "0")}-${String(card ? int(2, 26) : 1).padStart(2, "0")}`, to = addDays(addMonths(from, 1), -1);
  const grouped = (cents: number): string => (Math.abs(cents) / 100).toFixed(2).replace(".", tongue.decimal).replace(/\B(?=(\d{3})+(?!\d))/g, tongue.decimal === "," ? " " : ",");
  const sign = card ? pick(["CR", "-"]) : "-", dollar = random() < 0.6, money = (cents: number, bare = false): string => {
    const text = bare || !dollar ? grouped(cents) : tongue.decimal === "," ? `${grouped(cents)} $` : `$${grouped(cents)}`;
    return cents >= 0 ? text : sign === "CR" ? `${text} CR` : `-${text}`;
  };
  // what is owed, on a card, and what is there, in a bank account: above zero as printed
  const opening = int(1, 400_000), rows = Array.from({ length: int(2, 6) }, () => ({ day: addDays(from, int(0, 26)), words: pick(tongue.shops), out: int(100, 30_000) }));
  rows.push({ day: addDays(from, 13), words: card ? tongue.paid : tongue.pay, out: -int(1_000, 90_000) });
  rows.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  const closing = rows.reduce((sum, row) => sum + (card ? row.out : -row.out), opening), by = addDays(to, 21), due = tongue.long(by), least = int(1_000, 90_000);
  const period = pick(tongue.period)(from, to), first = pick(tongue.opening[kind]), last = pick(tongue.closing[kind]);
  const all: [string, string][] = [[first, money(opening)], [last, money(closing)]], others = card ? tongue.others.map(([name, what]): [string, string] => [name, what === "due" ? due : name === tongue.others[0]![0] ? money(least) : money(int(1_000, 900_000))]) : [];
  const runs = [run(card ? "Sample credit card, carte de credit" : "Sample Bank", 54, 26), run(period, 54, 44), ...(random() < 0.5 ? [run(`Date ${due}`, 440, 44)] : [])], way = pick(["list", "one", "beside", "box", "tall"]);
  let y = 70;
  const put = (...made: PdfRun[]) => void runs.push(...made);
  if (way === "list") {
    all.forEach(([name, amount], i) => put(run(name, 54, y + i * 13), ending(amount, 290, y + i * 13)));
    others.forEach(([name, amount], i) => put(run(name, 330, y + i * 13), ending(amount, 570, y + i * 13)));
    y += 52;
  } else if (way === "box" || way === "tall") {
    for (const of of [all, others]) {
      of.forEach(([name, amount], i) => {
        const x = 54 + (i * 520) / of.length, cut = way === "tall" ? name.lastIndexOf(" ") : -1;
        put(...(cut > 0 ? [run(name.slice(0, cut), x, y), run(name.slice(cut + 1), x, y + 11)] : [run(name, x, y)]), run(amount, x, y + (way === "tall" ? 24 : 12)));
      });
      y += way === "tall" ? 46 : 34;
    }
  } else for (const [name, amount] of [...all, ...others]) put(...(way === "one" ? [run(`${name} ${amount}`, 54, y)] : [run(name, 54, y), run(amount, 54 + width(name, 9) + 16, y)])), y += 13;
  if (random() < 0.6) put(run(pick(tongue.around)(money(int(1_000, 90_000)), due), 54, (y += 13)));
  y += 26;
  const names = tongue.head[kind], short = (day: Day): string => (tongue === FR ? `${date(day)} ${FR.short[month(day)]}` : `${EN.short[month(day)]} ${date(day)}`);
  put(run(names[0]!, 54, y), run(names[1]!, 130, y), ...names.slice(2).map((name, i) => ending(name, card ? 560 : [380, 470, 560][i]!, y)));
  let have = opening;
  for (const { day, words, out } of rows) {
    y += 13;
    have -= out;
    put(run(short(day), 54, y), run(words, 130, y), ...(card ? [ending(money(out, true), 560, y)] : [ending(money(Math.abs(out), true), out > 0 ? 380 : 470, y), ending(money(have, true), 560, y)]));
  }
  return { runs, lines: rows.map((row) => -row.out), says: { from, to, opening: card ? -opening : opening, closing: card ? -closing || 0 : closing, due: card ? by : undefined, least: card ? least : undefined }, told: `${way}: ${capital(period)} | ${first} ${money(opening)} | ${last} ${money(closing)}` };
}

for (const [name, tongue, pages] of [["English", EN, 1_500], ["French", FR, 1_000]] as const)
  test(`the balances and the period of ${pages} invented ${name} first pages are read, each as it is said, and the sums agree`, () => {
    const random = seeded(tongue === EN ? 311226 : 262113);
    for (let n = 0; n < pages; n++) {
      const { runs, lines, says, told } = pageOf(tongue, random), read = readPdfStatement([{ width: 612, height: 792, runs }], { currency: "CAD" });
      assert.ok(read.ok, `${told}: ${read.ok ? "" : read.error}`);
      const [one] = read.statements;
      assert.deepEqual({ from: one!.from, to: one!.to, opening: one!.opening, closing: one!.closing, due: one!.due, least: one!.least }, says, told);
      assert.deepEqual(one!.lines.map((line) => line.amount).sort(), [...lines].sort(), told);
      assert.equal(reconcile(one!.lines, one!.opening, one!.closing).status, "reconciled", told);
    }
  });
