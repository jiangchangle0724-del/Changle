/**
 * One invented month, set on paper the ways bank and card statements are known to be laid out. Where things stand, and
 * the labels, are the layouts'; no bank is named (IN-2), and every shop, person, number and amount is invented (SEC-12),
 * so that the sums add up. Read in pdf-layouts.test.ts and, through the built page, in scripts/check-app.ts. The first
 * two layouts the PDF reader met are in pdfsamples.ts.
 */
import type { PdfPage, PdfRun } from "../src/core/pdftext";
import { tenth, width } from "./pdfsamples";

const at = (text: string, x: number, y: number, size = 9): PdfRun => ({ text, x, y, w: tenth(width(text, size)), h: size });
const ending = (text: string, edge: number, y: number, size = 9): PdfRun => ({ text, x: tenth(edge - width(text, size)), y, w: tenth(width(text, size)), h: size });
const page = (runs: PdfRun[]): PdfPage => ({ width: 612, height: 792, runs });
const money = (n: number): string => (Math.abs(n) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
/** A balance, below zero as some print it with a minus and some with OD. */
const left = (n: number, dollar = ""): string => `${n < 0 ? "-" : ""}${dollar}${money(n)}`;
const leftOd = (n: number): string => `${money(n)}${n < 0 ? "OD" : ""}`;

/** The ways a PDF can set the same words on the same page: each word by itself, letter by letter, in pieces cut anywhere, a hair off the line, in any order, or twice for what is bold. */
export const SET = ["word by word", "word by word, the spaces too", "letter by letter", "in pieces", "off the line", "in any order", "twice"] as const;
export function setAs(page: PdfPage, how: (typeof SET)[number], random: () => number): PdfPage {
  const runs = page.runs.flatMap((run): PdfRun[] => {
    const piece = (from: number, to: number): PdfRun => ({ ...run, text: run.text.slice(from, to), x: run.x + width(run.text.slice(0, from), run.h), w: width(run.text.slice(from, to), run.h) });
    if (how === "in any order") return [run];
    if (how === "off the line") return [{ ...run, y: run.y + (random() - 0.5) * 1.2 }];
    if (how === "twice") return [run, { ...run, x: run.x + 0.3 }];
    const cuts = [0];
    for (let i = 1; i < run.text.length; i++) if (how === "letter by letter" || (how === "in pieces" ? random() < 0.2 : run.text[i] === " " || run.text[i - 1] === " ")) cuts.push(i);
    const pieces = cuts.map((from, i) => piece(from, cuts[i + 1] ?? run.text.length));
    return how === "in pieces" || how === "word by word, the spaces too" ? pieces : pieces.filter((one) => one.text.trim() !== "");
  });
  if (how === "in any order") for (let i = runs.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [runs[i], runs[j]] = [runs[j]!, runs[i]!]; }
  return { ...page, runs };
}

export type Kind = "pay" | "shop" | "sent" | "bill" | "rent" | "cash" | "fee" | "thanks" | "refund";
export type Entry = { day: number; kind: Kind; who: string; amount: number; after: number };
export const month = (opening: number, entries: [day: number, kind: Kind, who: string, amount: number][]): Entry[] => {
  let after = opening;
  return entries.map(([day, kind, who, amount]) => ({ day, kind, who, amount, after: (after += amount) }));
};
export const OPEN = 100000;
export const BANK = month(OPEN, [
  [1, "pay", "CLOUDPEBBLE LTD", 245000], [3, "shop", "PEARBELL GROCER", -1234], [3, "sent", "MIRA", -5000], [3, "shop", "DUSKFOG COFFEE", -625], [11, "rent", "MOONBURROW HOMES", -175000], [14, "bill", "GLOWFERN ENERGY", -6400],
  [15, "pay", "CLOUDPEBBLE LTD", 245000], [15, "cash", "", -6000], [21, "fee", "", -1095], [22, "shop", "PEARBELL GROCER", -4510],
]);
export const OWED = -35912;
export const CARD = month(OWED, [
  [1, "shop", "BELLFERN MUSIC", -1199], [3, "shop", "DUSKFOG COFFEE", -625], [9, "thanks", "", 20000], [11, "shop", "MOSSPARCEL ONLINE", -8999], [14, "shop", "PEARBELL GROCER", -4510], [16, "refund", "MOSSPARCEL ONLINE", 8999], [19, "shop", "HOLLYHOCK ORCHARD", -2210],
]);
export const iso = (day: number): string => `2026-12-${String(day).padStart(2, "0")}`;
const firstOfDay = (entries: readonly Entry[], i: number): boolean => entries[i - 1]?.day !== entries[i]!.day;
const lastOfDay = (entries: readonly Entry[], i: number): boolean => entries[i + 1]?.day !== entries[i]!.day;

const HOW: Record<Exclude<Kind, "thanks" | "refund">, string> = { pay: "Payroll Deposit", shop: "Contactless Interac purchase - 4821", sent: "e-Transfer sent", rent: "Misc Payment", bill: "Online Banking payment - 4821", cash: "ATM withdrawal - 4821", fee: "Monthly fee" };
const SHORT: typeof HOW = { pay: "PAY", shop: "RETAIL PURCHASE 000001234567", sent: "E-TRANSFER 000000123456", rent: "PREAUTHORIZED DEBIT", bill: "INTERNET BILL PAY 000000123457", cash: "ATM WITHDRAWAL", fee: "SERVICE CHARGE MONTHLY FEE" };

/** A chequing account's: the day once, day before month; the name on a second line, with the amounts; the balance once a day. */
export function dayOnce(entries: readonly Entry[] = BANK, most = 6, again = true): PdfPage[] {
  const X = { date: 52, words: 95, out: 400, in: 480, balance: 560 };
  const head = (y: number): PdfRun[] => [at("Date", X.date, y), at("Description", X.words, y), ending("Withdrawals ($)", X.out, y), ending("Deposits ($)", X.in, y), ending("Balance ($)", X.balance, y)];
  const closing = entries.at(-1)!.after, sum = (way: 1 | -1): number => entries.reduce((n, e) => n + (Math.sign(e.amount) === way ? e.amount : 0), 0);
  let runs: PdfRun[] = [
    at("Your account statement", 52, 40, 14), at("From November 30, 2026 to December 31, 2026", 52, 60), at("Your account number:", 330, 60), at("02782-5551234", 430, 60),
    at("Ask us about our Visa cards", 330, 90), at("Your opening balance on November 30, 2026", 52, 110), ending("$1,000.00", 330, 110),
    at("Total deposits into your account", 52, 122), ending(`+ ${money(sum(1))}`, 330, 122), at("Total withdrawals from your account", 52, 134), ending(`- ${money(sum(-1))}`, 330, 134),
    at("Your closing balance on December 31, 2026", 52, 146), ending(`= ${left(closing, "$")}`, 330, 146),
    at("Details of your account activity", 52, 180, 12), ...head(196), at("Opening Balance", X.words, 210), ending("1,000.00", X.balance, 210),
  ];
  const pages = [runs];
  let y = 224;
  entries.forEach((e, i) => {
    const turned = i > 0 && i % most === 0;
    if (turned) {
      pages.push((runs = [at("From November 30, 2026 to December 31, 2026", 52, 40), at("Details of your account activity - continued", 52, 60, 12), ...head(76)]));
      y = 92;
    }
    if (firstOfDay(entries, i) || (turned && again)) runs.push(at(`${e.day} Dec`, X.date, y));
    runs.push(at(HOW[e.kind as "pay"], X.words, y));
    if (e.who) runs.push(at(e.who, X.words, (y += 10)));
    runs.push(ending(money(e.amount), e.amount < 0 ? X.out : X.in, y));
    if (lastOfDay(entries, i)) runs.push(ending(left(e.after), X.balance, y));
    y += 14;
  });
  runs.push(at("Closing Balance", X.words, y), ending(left(closing, "$"), X.balance, y), at("Please check this statement. Fees of $5.00 may apply.", 52, y + 40, 7));
  return pages.map(page);
}

/** A chequing account's: the wording first, the day after the amounts, the year only in the heading, the balance once a day. */
export function dayAfter(entries: readonly Entry[] = BANK, most = 5): PdfPage[] {
  const X = { words: 60, out: 290, in: 370, date: 400, balance: 540 };
  const says: typeof HOW = { pay: " PAY", shop: " _F", sent: "", rent: " MSP", bill: " BPY", cash: "", fee: "" };
  const head = (y: number): PdfRun[] => [at("Description", X.words, y), ending("Withdrawals", X.out, y), ending("Deposits", X.in, y), at("Date", X.date, y), ending("Balance", X.balance, y)];
  const line = (y: number, words: string, amount: number | null, day: string, after: number | null): PdfRun[] => [
    at(words, X.words, y), ...(amount === null ? [] : [ending(money(amount), amount < 0 ? X.out : X.in, y)]), at(day, X.date, y), ...(after === null ? [] : [ending(leftOd(after), X.balance, y)]),
  ];
  const day = (n: number): string => `DEC ${String(n).padStart(2, "0")}`, sum = (way: 1 | -1): number => entries.reduce((n, e) => n + (Math.sign(e.amount) === way ? e.amount : 0), 0);
  const top = (n: number): PdfRun[] => [at("Statement of Account", 400, 40, 12), at("Branch No.", 330, 70), at("Account No.", 390, 70), at("0096", 330, 82), at("0096-5551234", 390, 82), at("NOV 30/26 - DEC 31/26", 470, 82), at(`Page ${n}`, 500, 96), ...head(130)];
  const pages: PdfRun[][] = [];
  entries.forEach((e, i) => {
    if (i % most === 0) pages.push([...top(pages.length + 1), ...line(144, i ? "BALANCE FORWARD" : "STARTING BALANCE", null, i ? day(entries[i - 1]!.day) : "NOV 30", i ? entries[i - 1]!.after : OPEN)]);
    pages.at(-1)!.push(...line(158 + (i % most) * 12, e.kind === "sent" ? "SEND E-TFR ***abc" : e.kind === "cash" ? "ATM W/D 004821" : e.kind === "fee" ? "MONTHLY ACCOUNT FEE" : `${e.who}${says[e.kind as "pay"]}`, e.amount, day(e.day), lastOfDay(entries, i) ? e.after : null));
  });
  const end = 170 + most * 12;
  pages.at(-1)!.push(ending(money(sum(-1)), X.out, end), ending(money(sum(1)), X.in, end), at("Please report any errors within 30 days of the statement date.", X.words, end + 40, 7));
  return pages.map(page);
}

/** A chequing account's: the day once or on every line, the amounts on the first line, the name under it; a balance on every line. */
export function nameUnder(eachDay: boolean, entries: readonly Entry[] = BANK, most = 99): PdfPage[] {
  const X = { date: 50, words: 100, out: 390, in: 470, balance: 555 }, closing = entries.at(-1)!.after;
  const head = (y: number): PdfRun[] => [at("Transaction details", 50, y - 16, 12), at("Date", X.date, y), at("Description", X.words, y), ending("Withdrawals ($)", X.out, y), ending("Deposits ($)", X.in, y), ending("Balance ($)", X.balance, y)];
  let runs: PdfRun[] = [
    at("Account Statement", 50, 40, 14), at("For Dec 1 to Dec 31, 2026", 50, 58), at("Account number", 330, 58), at("55-51234", 420, 58), at("Opening balance on Dec 1, 2026", 50, 90), ending("$1,000.00", 300, 90),
    at("Closing balance on Dec 31, 2026", 50, 126), ending(`= ${left(closing, "$")}`, 300, 126), ...head(166), at("Dec 1", X.date, 180), at("Opening balance", X.words, 180), ending("$1,000.00", X.balance, 180),
  ];
  const pages = [runs];
  let y = 194;
  entries.forEach((e, i) => {
    if (i > 0 && i % most === 0) {
      runs.push(at("(continued on next page)", X.words, y, 7));
      const day = entries[i - 1]!.day;
      pages.push((runs = [at("For Dec 1 to Dec 31, 2026", 50, 40), ...head(80), at(`Dec ${day}`, X.date, 94), at("Balance forward", X.words, 94), ending(left(entries[i - 1]!.after, "$"), X.balance, 94)]));
      y = 108;
    }
    if (eachDay || (i === 0 ? e.day !== 1 : firstOfDay(entries, i))) runs.push(at(`Dec ${e.day}`, X.date, y));
    runs.push(at(SHORT[e.kind as "pay"], X.words, y), ending(money(e.amount), e.amount < 0 ? X.out : X.in, y), ending(left(e.after), X.balance, y));
    if (e.who) runs.push(at(e.who, X.words, (y += 10)));
    if (e.kind === "cash") runs.push(at("MAIN ST 1A23", X.words, (y += 10)));
    y += 13;
  });
  runs.push(at("Closing balance", X.words, y), ending(left(closing, "$"), X.balance, y));
  return pages.map(page);
}

/** Two dates to a line, the money as funds out and funds in. */
export function funds(): PdfPage[] {
  const X = { date: 50, posted: 100, words: 150, out: 400, in: 480, balance: 560 };
  const runs = [at("Statement period: Dec. 1, 2026 - Dec. 31, 2026", 50, 60), at("Trans. Date", X.date, 100), at("Eff. Date", X.posted, 100), at("Transaction", X.words, 100), ending("Funds out", X.out, 100), ending("Funds in", X.in, 100), ending("Balance", X.balance, 100),
    at("Dec. 1", X.date, 114), at("Dec. 1", X.posted, 114), at("Balance forward", X.words, 114), ending("1,000.00", X.balance, 114)];
  BANK.forEach((e, i) => runs.push(at(`Dec. ${e.day}`, X.date, 128 + i * 12), at(`Dec. ${e.day}`, X.posted, 128 + i * 12), at(`${SHORT[e.kind as "pay"]} ${e.who}`.trim(), X.words, 128 + i * 12), ending(money(e.amount), e.amount < 0 ? X.out : X.in, 128 + i * 12), ending(money(e.after), X.balance, 128 + i * 12)));
  return [page(runs)];
}

/** One column of amounts with no sign, and the balance after each: which way each went is in the balances. */
export function unsigned(): PdfPage[] {
  const X = { date: 50, words: 150, amount: 430, balance: 540 };
  const runs = [at("Statement period December 1, 2026 to December 31, 2026", 50, 60), at("Opening balance", 50, 80), ending("$1,000.00", 300, 80), at("Transaction Date", X.date, 110), at("Transaction Description", X.words, 110), ending("Amount ($)", X.amount, 110), ending("Balance ($)", X.balance, 110)];
  BANK.forEach((e, i) => runs.push(at(`${String(e.day).padStart(2, "0")} Dec 2026`, X.date, 124 + i * 12), at(e.who || HOW[e.kind as "pay"], X.words, 124 + i * 12), ending(money(e.amount), X.amount, 124 + i * 12), ending(money(e.after), X.balance, 124 + i * 12)));
  return [page(runs)];
}

const paid = (e: Entry): string => (e.kind === "thanks" ? "PAYMENT - THANK YOU" : `${e.who} VANCOUVER BC`);
const DUE = `$${money(CARD.at(-1)!.after)}`;

/** A card's: a number before the two dates, a minus after a payment. */
export function numbered(): PdfPage[] {
  const X = { ref: 50, date: 80, posted: 120, words: 165, amount: 420 };
  const runs = [at("Invented Visa Card", 50, 40, 14), at("Statement Period", 330, 60), at("Nov 24, 2026 - Dec 23, 2026", 420, 60), at("Account # 4537 555 123 456", 330, 72), at("Previous Balance", 50, 90), ending("$359.12", 300, 90), at("New Balance", 50, 102), ending(DUE, 300, 102), at("Credit Limit", 50, 114), ending("$5,000.00", 300, 114),
    at("Transactions since your last statement", 50, 140, 12), at("TRANS.", X.date, 154, 7), at("POST", X.posted, 154, 7), at("REF.#", X.ref, 162, 7), at("DATE", X.date, 162, 7), at("DATE", X.posted, 162, 7), at("DETAILS", X.words, 162, 7), ending("AMOUNT($)", X.amount, 162, 7), at("INVENTED PERSON - 4537 XXXX XXXX 3456", X.words, 176)];
  CARD.forEach((e, i) => runs.push(at(String(i + 1).padStart(3, "0"), X.ref, 190 + i * 12), at(`Dec ${e.day}`, X.date, 190 + i * 12), at(`Dec ${e.day + 1}`, X.posted, 190 + i * 12), at(paid(e), X.words, 190 + i * 12), ending(`${money(e.amount)}${e.amount > 0 ? "-" : ""}`, X.amount, 190 + i * 12)));
  runs.push(at("SUB-TOTAL", X.words, 290), ending("$150.00", X.amount, 290));
  return [page(runs)];
}

/** A card's: the names of the columns over two lines, two of them close enough to be one; a minus before a payment, a reference and a rate under a line. */
export function namesOverTwo(): PdfPage[] {
  const X = { date: 60, posted: 105, words: 155, amount: 410 };
  const runs = [at("INVENTED PERSON 4510 55** **** 1234", 60, 40), at("STATEMENT FROM NOV 24 TO DEC 23, 2026", 60, 56), at("PREVIOUS STATEMENT BALANCE", 440, 90, 7), ending("$359.12", 590, 90, 7), at("Payments & credits", 440, 100, 7), ending("-$289.99", 590, 100, 7), at("TOTAL NEW BALANCE", 440, 112, 7), ending(DUE, 590, 112, 7), at("Credit limit", 440, 124, 7), ending("$5,000.00", 590, 124, 7),
    at("TRANSACTION", X.date, 150, 7), at("POSTING", X.posted, 150, 7), at("ACTIVITY DESCRIPTION", X.words, 150, 7), ending("AMOUNT ($)", X.amount, 150, 7), at("DATE", X.date, 158, 7), at("DATE", X.posted, 158, 7)];
  let y = 172;
  CARD.forEach((e, i) => {
    runs.push(at(`DEC ${String(e.day).padStart(2, "0")}`, X.date, y), at(`DEC ${String(e.day + 1).padStart(2, "0")}`, X.posted, y), at(paid(e), X.words, y), ending(`${e.amount > 0 ? "-" : ""}$${money(e.amount)}`, X.amount, y));
    if (e.kind !== "thanks") runs.push(at(`5513442000000000000000${i}`, X.words, (y += 9), 7));
    if (e.who === "BELLFERN MUSIC") runs.push(at("Foreign Currency-USD 8.66 Exchange rate-1.384527", X.words, (y += 9), 7));
    y += 13;
  });
  runs.push(at("NEW BALANCE", X.words, y + 10), ending(DUE, X.amount, y + 10));
  return [page(runs)];
}

/** A card's: payments, interest and charges under headings of their own, a payment as a plain number, a column of categories (which one long name runs up to). */
export function headed(): PdfPage[] {
  const long = "HOLLYHOCK ORCHARD #120  NORTH VANCOUVER BC";
  const X = { date: 50, posted: 90, words: 135, extra: tenth(135 + width(long, 9) + 2), amount: 480 };
  const names = (y: number, extra: string): PdfRun[] => [at("Trans", X.date, y, 7), at("Post", X.posted, y, 7), at("date", X.date, y + 8, 7), at("date", X.posted, y + 8, 7), at("Description", X.words, y + 8, 7), ...(extra ? [at(extra, X.extra, y + 8, 7)] : []), ending("Amount($)", X.amount, y + 8, 7)];
  const line = (e: Entry, y: number, extra = ""): PdfRun[] => [at(`Dec ${String(e.day).padStart(2, "0")}`, X.date, y), at(`Dec ${String(e.day + 1).padStart(2, "0")}`, X.posted, y), at(e.kind === "thanks" ? "PAYMENT THANK YOU/PAIEMENT MERCI" : e.who === "HOLLYHOCK ORCHARD" ? long : `${e.who}   VANCOUVER    BC`, X.words, y), ...(extra ? [at(extra, X.extra, y)] : []), ending(`${e.kind === "refund" ? "-" : ""}${money(e.amount)}`, X.amount, y)];
  const one = [at("Invented Visa Card", 50, 40, 14), at("Account number", 330, 60), at("4502 XXXX XXXX 8739", 420, 60), at("Statement Date", 330, 76), at("December 23, 2026", 330, 88), at("Previous balance", 50, 110), ending("$359.12", 300, 110), at("Payments", 50, 122), ending("- $200.00", 300, 122), at("Total balance", 50, 134), ending(`= ${DUE}`, 300, 134)];
  const two = [at("Transactions from November 24 to December 23, 2026", 50, 40), at("Your payments", 50, 60, 12), ...names(74, ""), ...line(CARD[2]!, 96), at("Total payments", 50, 110), ending("$200.00", X.amount, 110), at("Your new charges and credits", 50, 140, 12), ...names(154, "Spend Categories"), at("Card number 4502 XXXX XXXX 8739", 50, 176)];
  CARD.filter((e) => e.kind !== "thanks").forEach((e, i) => two.push(...line(e, 190 + i * 12, "Retail and Grocery")));
  two.push(at("Total for 4502 XXXX XXXX 8739", 50, 280), ending("$-14.56", X.amount, 280));
  return [page(one), page(two)];
}
