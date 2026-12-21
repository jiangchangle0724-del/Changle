/**
 * A statement in PDF made up for the tests (SEC-12, IMP-9): a credit card's, laid out like the first real statement
 * the PDF reader met, as its invented copy showed it. The labels and where things stand are the layout's; every name,
 * number and line is made up here, so that its sums add up. Read in tests/pdfstatement.test.ts, and through the built
 * page in scripts/check-page.ts.
 */
import type { MadeRun } from "./pdfmake";

/** Helvetica's widths, in thousandths of the type's size, for what amounts are written with; a letter is taken as an average one. */
export const WIDE: Readonly<Record<string, number>> = { " ": 278, ".": 278, ",": 278, "-": 333, "(": 333, ")": 333, "+": 584, $: 556, C: 722, R: 722, D: 722 };
export const width = (text: string, size: number): number => ([...text].reduce((n, c) => n + (WIDE[c] ?? 556), 0) * size) / 1000;
export const tenth = (n: number): number => Math.round(n * 10) / 10;
/** A run for `makePdf`, and one that ends at `edge` as a column of amounts does. */
export const at = (text: string, x: number, y: number, size = 9): MadeRun => ({ text, x, y, size });
export const ending = (text: string, edge: number, y: number, size = 9): MadeRun => ({ text, x: tenth(edge - width(text, size)), y, size });

/** Where the card's table has its amounts end, and the summary its figures. */
export const AMOUNTS = 400.8;
export const FIGURES = 353.9;

export const CARD_SUMMARY: MadeRun[] = [
  at("ABC Sample Mastercard", 52.7, 34.1, 17),
  at("A SAMPLE", 376.5, 80.7),
  at("Summary of your account", 79.8, 86.2, 13),
  at("Card number", 376.5, 92.5),
  at("XXXX XXXX XXXX 4821", 505, 92.5),
  at("Previous total balance, Sep. 14, 2026", 79.8, 106.4),
  ending("$250.00", FIGURES, 106.4),
  at("Statement date", 376.5, 104.3),
  at("Oct. 14, 2026", 544, 104.3),
  at("Payments and credits", 79.8, 117.6),
  ending("250.00", FIGURES - 15, 117.6),
  at("Statement period", 376.5, 116.2),
  at("Sep. 15, 2026 - Oct. 14, 2026", 479.9, 116.2),
  at("Purchases and other charges", 79.8, 128.8),
  ending("+112.37", FIGURES - 15, 128.8),
  at("Cash advances", 79.8, 151.2),
  at("1", 142.8, 148.2, 5.2),
  ending("0.00", FIGURES - 15, 151.1),
  at("Total interest charges", 79.8, 162.3),
  ending("0.00", FIGURES - 15, 162.3),
  at("Fees", 79.8, 173.5),
  ending("0.00", FIGURES - 15, 173.5),
  at("Total balance", 79.8, 186.8),
  ending("$112.37", FIGURES - 15, 186.8),
  at("Minimum payment due", 79.8, 200.8),
  ending("$10.00", FIGURES - 15, 200.8),
  at("Payment due date: Nov. 9, 2026", 79.8, 234.4),
  at("Total installments not yet due", 79.8, 247.6),
  ending("0.00", FIGURES - 15, 247.6),
  at("Balance due", 79.8, 262.3),
  ending("$112.37", FIGURES - 15, 262.3),
  at("Your credit limit", 79.8, 291.5),
  ending("$2,000.00", FIGURES - 15, 291.5),
  // small print that names a balance and an amount, in sentences
  at("If your total balance is over your credit limit, you pay $29.00 more this month.", 79.8, 343.7, 8),
  at("Your new balance for purposes of interest is worked out daily. A fee of $5.00 applies.", 79.8, 351.7, 8),
  at("Page", 525.4, 534.4, 10),
  at("1", 551.6, 534.4, 10),
  at("of 2", 559.9, 534.4, 10),
  at("Balance due", 376.5, 585.9),
  ending("$112.37", 586.5, 585.9),
];

export const CARD_TABLE: MadeRun[] = [
  at("ABC Sample Mastercard", 52.7, 26.7, 14),
  at("Card number: XXXX XXXX XXXX 4821", 53.6, 52.7),
  at("Transactions since your last statement", 53.6, 100.7, 13),
  at("TRANS", 53.6, 112.6, 6),
  at("POSTING", 87.6, 112.6, 6),
  at("DATE", 53.6, 118.6, 6),
  at("DATE", 87.6, 118.6, 6),
  at("DESCRIPTION", 141.9, 118.3, 6),
  ending("AMOUNT ($)", AMOUNTS, 118.3, 6),
  at("Card number:", 53.6, 131, 7),
  at("XXXX XXXX XXXX 4821", 99.1, 131, 7),
  at("A SAMPLE", 184.3, 131, 7),
  at("Sep. 15 Sep. 16", 53.6, 146),
  at("CAFE MAPLE #12", 141.9, 146),
  at("VANCOUVER", 265.9, 146),
  at("BC", 324.4, 146),
  ending("4.50", AMOUNTS, 146),
  at("Sep. 20 Sep. 22", 53.6, 159.2),
  at("NORTH SHORE GROCER", 141.9, 159.2),
  at("BURNABY", 265.9, 159.2),
  at("BC", 314.4, 159.2),
  ending("82.17", AMOUNTS, 159.2),
  at("Sep. 28 Sep. 29", 53.6, 172.5),
  at("PAYMENT RECEIVED - THANK YOU", 141.9, 172.5),
  ending("250.00 CR", AMOUNTS + 16, 172.5),
  at("Sep. 30 Oct. 2", 53.6, 185.8),
  at("ACME WIDGETS OF NOVA SCOTIA", 141.9, 185.8),
  at("DARTMOUTH", 310, 185.8),
  ending("14.95", AMOUNTS, 185.8),
  at("NS", 141.9, 194.8),
  at("Oct. 3 Oct. 5", 53.6, 208.1),
  at("ONLINE STORE 4500 1234 5678 9012", 141.9, 208.1),
  ending("10.75", AMOUNTS, 208.1),
  at("Subtotal for A SAMPLE", 53.6, 223.4),
  ending("112.37", AMOUNTS, 223.4),
  at("Total for card number XXXX XXXX XXXX 4821", 53.6, 237.6),
  ending("$112.37", AMOUNTS, 237.6),
  at("Pre-authorized debit is in effect. The payment will be withdrawn from your bank account on Nov. 9, 2026", 53.6, 375.2, 8),
  at("Page", 525.5, 772.1, 10),
  at("2", 551.6, 772.1, 10),
  at("of 2", 559.9, 772.1, 10),
];

/**
 * A bank's statement of two accounts, a chequing and a savings one, laid out like the second real statement the PDF
 * reader met (20 December 2026, the first of a bank account): the summary of the accounts with each number on a line
 * under its name; the table's column names over two lines ("Amounts deducted" over "from your account ($)"); each
 * account under a heading with its number, its opening balance a line of the table, "(continued)" on the next page,
 * and closing totals under its lines. The bank's own words and where things stand are the layout's; every name,
 * number and line is made up here, so that the sums add up.
 */
export const BANK = { date: 48.8, description: 91.9, out: 379, in: 473.4, balance: 554.4 };
const bankHead = (y: number): MadeRun[] => [
  ending("Amounts deducted", BANK.out, y, 8),
  ending("Amounts added", BANK.in, y, 8),
  at("Date", BANK.date, y + 10, 8),
  at("Description", BANK.description, y + 10, 8),
  ending("from your account ($)", BANK.out, y + 10, 8),
  ending("to your account ($)", BANK.in, y + 10, 8),
  ending("Balance ($)", BANK.balance, y + 10, 8),
];
/** A line of the table: its day, its words, money out or in (one of them), and the balance after it. */
const bankLine = (y: number, day: string, words: string, out: string, into: string, balance: string): MadeRun[] => [
  at(day, BANK.date, y),
  at(words, BANK.description, y),
  ...(out ? [ending(out, BANK.out, y)] : []),
  ...(into ? [ending(into, BANK.in, y)] : []),
  ending(balance, BANK.balance, y),
];

export const BANK_PAGE_1: MadeRun[] = [
  at("MS A SAMPLE", 83, 115, 8),
  at("1 SAMPLE ST", 83, 126, 8),
  at("SAMPLETOWN BC  V0V 0V0", 83, 137, 8),
  at("Your Branch", 423, 94, 8),
  at("SAMPLE MAIN OFFICE", 423, 104, 8),
  at("Transit number: 0000", 423, 113, 8),
  at("Your Everyday Banking statement", 49, 175, 14),
  at("For the period ending November 14, 2026", 49, 190, 11),
  at("Summary of your accounts", 49, 215, 12),
  at("Total", 236, 224, 8),
  at("Total", 316, 224, 8),
  at("Closing", 384, 224, 8),
  at("Opening", 158, 234, 8),
  at("amounts", 228, 234, 8),
  at("amounts", 308, 234, 8),
  at("balance ($) on", 358, 234, 8),
  at("Account", 49, 244, 8),
  at("balance ($)", 148, 244, 8),
  at("deducted ($)", 216, 244, 8),
  at("added ($)", 303, 244, 8),
  at("Nov 14, 2026", 366, 244, 8),
  at("Everyday Chequing Account", 49, 258, 8),
  ending("25.00", 190, 258, 8),
  ending("1,575.44", 263, 258, 8),
  ending("1,870.00", 340, 258, 8),
  ending("319.56", 411, 258, 8),
  at("# 0000 1234-567", 49, 267, 8),
  at("Savings Booster Account", 49, 290, 8),
  ending("60.00", 190, 290, 8),
  ending("0.00", 263, 290, 8),
  ending("0.05", 340, 290, 8),
  ending("60.05", 411, 290, 8),
  at("# 0000 9876-543", 49, 299, 8),
  at("Here's what happened in your accounts", 49, 322, 12),
  ...bankHead(336),
  at("Everyday Chequing Account # 0000 1234-567", BANK.description, 375),
  at("Plan: Sample Plan", BANK.description, 386),
  at("Owner:", BANK.date, 397),
  at("MS A SAMPLE", BANK.date, 408),
  ...bankLine(427, "Oct 14", "Opening balance", "", "", "25.00"),
  ...bankLine(442, "Oct 16", "INTERAC e-Transfer Received", "", "500.00", "525.00"),
  ...bankLine(457, "Oct 16", "INTERAC e-Transfer Received", "", "120.00", "645.00"),
  ...bankLine(472, "Oct 17", "Online Transfer, TF 0001112223334445556", "45.44", "", "599.56"),
  ...bankLine(487, "Oct 19", "Direct Deposit, SAMPLE WORKS PAY/PAY", "", "1,250.00", "1,849.56"),
  ending("continued", BANK.balance, 735, 8),
  at("Page 1 of 3", 49, 745, 8),
];

export const BANK_PAGE_2: MadeRun[] = [
  at("Here's what happened in your accounts (continued)", 49, 60, 12),
  ...bankHead(76),
  at("Everyday Chequing Account # 0000 1234-567", BANK.description, 104),
  ending("(continued)", BANK.balance, 104),
  ...bankLine(123, "Oct 20", "Online Bill Payment, SAMPLE TELCO", "1,500.00", "", "349.56"),
  ...bankLine(138, "Oct 25", "Pre-Authorized Payment, SAMPLE INS/ASS", "30.00", "", "319.56"),
  at("Closing totals", BANK.description, 153),
  ending("1,575.44", BANK.out, 153),
  ending("1,870.00", BANK.in, 153),
  ending("319.56", BANK.balance, 153),
  at("Savings Booster Account # 0000 9876-543", BANK.description, 185),
  at("Owner:", BANK.date, 196),
  at("MS A SAMPLE", BANK.date, 207),
  ...bankLine(226, "Oct 14", "Opening balance", "", "", "60.00"),
  ...bankLine(241, "Oct 31", "Interest Paid", "", "0.05", "60.05"),
  at("Closing totals", BANK.description, 256),
  ending("0.00", BANK.out, 256),
  ending("0.05", BANK.in, 256),
  ending("60.05", BANK.balance, 256),
  at("Page 2 of 3", 49, 745, 8),
];

export const BANK_PAGE_3: MadeRun[] = [
  at("Please check this statement and tell us within 30 days of anything that is not right.", 49, 60, 8),
  at("Page 3 of 3", 49, 745, 8),
];
