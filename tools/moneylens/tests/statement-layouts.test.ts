// One invented month, written the ways bank and card exports are known to be laid out, read by the import with nothing
// told (no kind of account, no layout): it has to come back the same every time, money in as money in, a chequing
// account as one and a card as a card, and each shop under its own name. No bank is named (IN-2); every shop, person,
// number and amount is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "../src/app/importing";
import { guessMerchant, whoOf } from "../src/core/classify";
import { bytesOf } from "./samples";

const TODAY = "2026-12-28";
type Kind = "pay" | "shop" | "sent" | "bill" | "rent" | "cash" | "fee" | "thanks" | "refund";
type Entry = { day: string; kind: Kind; who: string; amount: number; after: number };
const month = (opening: number, entries: [day: number, kind: Kind, who: string, amount: number][]): Entry[] => {
  let after = opening;
  return entries.map(([day, kind, who, amount]) => ({ day: `2026-12-${String(day).padStart(2, "0")}`, kind, who, amount, after: (after += amount) }));
};
const BANK = month(100000, [
  [1, "pay", "CLOUDPEBBLE LTD", 245000], [3, "shop", "PEARBELL GROCER", -1234], [5, "sent", "MIRA", -5000], [11, "rent", "MOONBURROW HOMES", -175000], [14, "bill", "GLOWFERN ENERGY", -6400],
  [15, "pay", "CLOUDPEBBLE LTD", 245000], [18, "cash", "", -6000], [19, "shop", "DUSKFOG COFFEE", -625], [21, "fee", "", -1095], [22, "shop", "PEARBELL GROCER", -4510],
]);
/** What is owed, as a negative balance: ours, not the card's. */
const CARD = month(-35912, [
  [1, "shop", "BELLFERN MUSIC", -1199], [3, "shop", "DUSKFOG COFFEE", -625], [9, "thanks", "", 20000], [11, "shop", "MOSSPARCEL ONLINE", -8999], [14, "shop", "PEARBELL GROCER", -4510], [16, "refund", "MOSSPARCEL ONLINE", 8999], [19, "shop", "HOLLYHOCK ORCHARD", -2210], [22, "shop", "PEARBELL GROCER", -3115],
]);

const cents = (n: number): string => (Math.abs(n) / 100).toFixed(2);
const signed = (n: number): string => (n / 100).toFixed(2);
const out = (e: Entry): string => (e.amount < 0 ? cents(e.amount) : "");
const into = (e: Entry): string => (e.amount > 0 ? cents(e.amount) : "");
const [ymd, slash, mdy] = [(e: Entry): string => e.day, (e: Entry): string => e.day.replace(/-/g, "/"), (e: Entry): string => `${e.day.slice(5, 7)}/${e.day.slice(8)}/${e.day.slice(0, 4)}`];
const short = (e: Entry): string => `${Number(e.day.slice(5, 7))}/${Number(e.day.slice(8))}/${e.day.slice(0, 4)}`;
const word = (e: Entry): string => `${e.day.slice(8)} Dec 2026`;
const rows = (entries: readonly Entry[], row: (e: Entry, i: number) => string, newestFirst = false): string => {
  const lines = entries.map(row);
  return `${(newestFirst ? lines.reverse() : lines).join("\n")}\n`;
};
/** A chequing account's wordings, a set for each way banks have of putting them. */
const says = (words: Record<Exclude<Kind, "thanks" | "refund">, (who: string) => string>) => (e: Entry): string => words[e.kind as "pay"](e.who);
const coded = says({ pay: (w) => `${w} PAY`, shop: (w) => `${w} _F`, sent: () => "SEND E-TFR ***abc", rent: (w) => `${w} MSP`, bill: (w) => `${w} BPY`, cash: () => "ATM W/D 004821", fee: () => "MONTHLY ACCOUNT FEE" });
const long = says({
  pay: (w) => `ELECTRONIC FUNDS TRANSFER PAY ${w}`, shop: (w) => `POINT OF SALE - INTERAC RETAIL PURCHASE 000001234567 ${w}`, sent: (w) => `INTERNET BANKING E-TRANSFER 000000123456 ${w}`, rent: (w) => `ELECTRONIC FUNDS TRANSFER PREAUTHORIZED DEBIT ${w}`,
  bill: (w) => `INTERNET BANKING INTERNET BILL PAY 000000123457 ${w}`, cash: () => "AUTOMATED BANKING MACHINE ATM WITHDRAWAL MAIN ST 1A23", fee: () => "SERVICE CHARGE MONTHLY ACCOUNT FEE",
});
const bracketed = says({ pay: (w) => `[DN]${w} PAY/PAY`, shop: (w) => `[PR]${w}`, sent: (w) => `[CW] INTERAC ETRNSFR SENT ${w} 20263390123456`, rent: (w) => `[DN]${w} RLS/LOY`, bill: (w) => `[CW] BILL PAYMENT ${w}`, cash: () => "[IB]ATM WITHDRAWAL 4821", fee: () => "[SC]PLAN FEE" });
const plainly = says({ pay: (w) => `Direct deposit from ${w}`, shop: (w) => `Purchase: ${w}`, sent: (w) => `Interac e-Transfer to ${w}`, rent: (w) => `Pre-authorized debit to ${w}`, bill: (w) => `Bill payment to ${w}`, cash: () => "ATM withdrawal", fee: () => "Monthly fee" });
/** In two columns: the kind of line, and the name. */
const kindOfLine = says({ pay: () => "Payroll deposit", shop: () => "Point of sale purchase", sent: () => "Interac e-transfer", rent: () => "Pre-authorized debit", bill: () => "Bill payment", cash: () => "ABM withdrawal", fee: () => "Service charge" });
const CODES: Record<Kind, string> = { pay: "AFT_IN", shop: "SPEND", sent: "E_TRFOUT", rent: "AFT_OUT", bill: "OBP_OUT", cash: "ABM_OUT", fee: "FEE", thanks: "PAYMENT", refund: "REFUND" };

const ACCOUNTS: Record<string, string> = {
  "no names: the day, the wording, out, in, the balance": rows(BANK, (e) => `${mdy(e)},${coded(e)},${out(e)},${into(e)},${signed(e.after)}`),
  "the same, newest first": rows(BANK, (e) => `${mdy(e)},${coded(e)},${out(e)},${into(e)},${signed(e.after)}`, true),
  "no names, no balance: the day, the wording, out, in": rows(BANK, (e) => `${ymd(e)},"${long(e)}",${out(e)},${into(e)}`, true),
  "names with a space before them": `Date, Transaction Details, Funds Out, Funds In\n${rows(BANK, (e) => `${mdy(e)},${long(e)},${out(e)},${into(e)}`)}`,
  "a kind and a number for each account, two columns of wording, a column for each currency":
    `"Account Type","Account Number","Transaction Date","Cheque Number","Description 1","Description 2","CAD$","USD$"\n${rows(BANK, (e) => `Chequing,09999-7654321,${short(e)},,"${kindOfLine(e)} - 4821","${e.who}",${signed(e.amount)},,`)}`,
  "a note above, days without marks, codes in brackets, a quoted number":
    `Following data is valid as of 20261228091011 (Year/Month/Day/Hour/Minute/Second)\n\n\nFirst Card,Transaction Type,Date Posted, Transaction Amount,Description\n\n${rows(BANK, (e) => `'5007660000001234',${e.amount < 0 ? "DEBIT" : "CREDIT"},${e.day.replace(/-/g, "")},${signed(e.amount)},${bracketed(e)}   `)}`,
  "a column that says which way, and the balance": `Filter,Date,Description,Sub-description,Type of Transaction,Amount,Balance\n${rows(BANK, (e) => `"Last 30 days","${ymd(e)}","${kindOfLine(e)}","${e.who}","${e.amount < 0 ? "Debit" : "Credit"}","${signed(e.amount)}","${signed(e.after)}"`, true)}`,
  "no names: the day, the amount, a dash, two of wording": rows(BANK, (e) => `${short(e)},${signed(e.amount)},-,"${kindOfLine(e).toUpperCase()}","${e.who}"`),
  "the kind of line, a name and a memo": `Date,Transaction,Name,Memo,Amount\n${rows(BANK, (e) => `${short(e)},${e.kind === "pay" ? "CREDIT" : e.kind === "shop" ? "DEBIT" : "OTHER"},${plainly(e)},,${signed(e.amount)}`)}`,
  "codes for the kind of line, a currency": `"date","transaction","description","amount","balance","currency"\n${rows(BANK, (e) => `"${ymd(e)}","${CODES[e.kind]}","${plainly(e)}","${signed(e.amount)}","${signed(e.after)}","CAD"`)}`,
  "a dollar sign after the minus": `Transfer date,Description,Amount,Balance\n${rows(BANK, (e) => `${word(e).toUpperCase()},${plainly(e)},"${e.amount < 0 ? "-" : ""}$${cents(e.amount)}","$${signed(e.after)}"`, true)}`,
  "semicolons, names in French, a comma for the cents": `"Date";"Description";"Débit";"Crédit";"Solde"\n${rows(BANK, (e) => [ymd(e), plainly(e), out(e).replace(".", ","), into(e).replace(".", ","), signed(e.after).replace(".", ",")].map((c) => `"${c}"`).join(";"))}`,
  "no names, fourteen columns": rows(BANK, (e, i) => `"Caisse Invented","099999","EOP","${slash(e)}",${String(i + 1).padStart(5, "0")},"${plainly(e)}","",${out(e)},${into(e)},,,,,${signed(e.after)}`),
  "no names: the account, 01-Dec-2026, the wording, a cheque's number, out, in, the balance": rows(BANK, (e) => `000001234567-001,${word(e).replace(/ /g, "-")},"${plainly(e)}",,${out(e)},${into(e)},${signed(e.after)}`),
};

const cardSays = (e: Entry): string => (e.kind === "thanks" ? "PAYMENT - THANK YOU" : e.kind === "refund" ? `${e.who} TORONTO ON` : `${e.who} VANCOUVER BC`);
const owed = (e: Entry): string => signed(-e.after);
const CARDS: Record<string, string> = {
  "no names: the day, the wording, purchases, payments, what is owed": rows(CARD, (e) => `${mdy(e)},${cardSays(e)},${out(e)},${into(e)},${owed(e)}`, true),
  "no names, the card's number at the end": rows(CARD, (e) => `${ymd(e)},"${cardSays(e)}",${out(e)},${into(e)},4500********9876`, true),
  "a note above, numbered lines, purchases as plain numbers":
    `Following data is valid as of 20261228091011 (Year/Month/Day/Hour/Minute/Second)\n\n\nItem #,Card #,Transaction Date,Posting Date,Transaction Amount,Description\n${rows(CARD, (e, i) => `${i + 1},'5191230000001234',${e.day.replace(/-/g, "")},${e.day.replace(/-/g, "")},${signed(-e.amount)},${cardSays(e)}`)}`,
  "a column that says which way, amounts without a sign, one line pending":
    `Filter,Date,Description,Sub-description,Status,Type of Transaction,Amount\n"","2026-12-23","Haybale market","Vancouver bc","pending","Debit","20.00"\n${rows(CARD, (e) => `"","${ymd(e)}","${e.kind === "thanks" ? "Payment from - *****99*1234" : e.who}","${e.kind === "thanks" ? "" : "Vancouver bc"}","posted","${e.amount < 0 ? "Debit" : "Credit"}","${cents(e.amount)}"`, true)}`,
  "the kind of line, a name and a memo of rewards": `Transaction date,Transaction,Name,Memo,Amount\n${rows(CARD, (e) => `${short(e)},${e.amount < 0 ? "DEBIT" : "CREDIT"},${cardSays(e)},Rewards earned: 0.25 ~ Category: Other,${signed(e.amount)}`, true)}`,
  "the wording first, the holder's name, a time": `"Description","Type","Card Holder Name","Date","Time","Amount"\n${rows(CARD, (e) => `"${cardSays(e)}","${CODES[e.kind] === "SPEND" ? "PURCHASE" : CODES[e.kind]}","INVENTED PERSON","${mdy(e)}","04:31 PM","${signed(e.amount)}"`, true)}`,
  "each merchant's trade, dollar signs": `Date,Posted Date,Reference Number,Activity Type,Activity Status,Card Number,Merchant Category Description,Merchant Name,Merchant City,Amount,Rewards,Name on Card\n${rows(CARD, (e, i) => `${ymd(e)},${ymd(e)},"""5513442000000000000${i}""",TRANS,APPROVED,************1234,${e.kind === "thanks" ? "" : "Payment Service Providers"},${e.kind === "thanks" ? `"PAYMENT, THANK YOU"` : e.who},VANCOUVER,${e.amount > 0 ? "-" : ""}$${cents(e.amount)},,INVENTED PERSON`, true)}`,
  "the card's name above, a kind for each line": `Invented Rewards Card,************1234\nTransactions from,2026-11-24,to,2026-12-23\n\nREF,TRANSACTION DATE,POSTED DATE,TYPE,DESCRIPTION,Category,AMOUNT\n${rows(CARD, (e, i) => `${String(i + 1).padStart(3, "0")},${ymd(e)},${ymd(e)},${e.kind === "thanks" ? "PAYMENT" : "PURCHASE"},${cardSays(e)},Other,${signed(-e.amount)}`)}`,
  "a payee and an address": `Posted Date,Payee,Address,Amount\n${rows(CARD, (e) => `${mdy(e)},"${e.kind === "thanks" ? "PAYMENT" : e.who}","VANCOUVER ",${signed(e.amount)}`, true)}`,
  "a category, a debit and a credit": `Transaction Date,Posted Date,Card No.,Description,Category,Debit,Credit\n${rows(CARD, (e) => `${ymd(e)},${ymd(e)},1234,${e.kind === "thanks" ? "INVENTED ONLINE PYMT" : e.who},Other,${out(e)},${into(e)}`, true)}`,
  "days as 12 Dec 2026, purchases as plain numbers": `Date,Date Processed,Description,Amount\n${rows(CARD, (e) => `${word(e)},${word(e)},${e.kind === "thanks" ? "PAYMENT RECEIVED - THANK YOU" : `${e.who}         VANCOUVER`},${signed(-e.amount)}`, true)}`,
};

/** What a line is called: nobody's name for cash and a fee, and for money sent under a code. */
const names = (entries: readonly Entry[]): string[] => entries.filter((e) => e.kind === "shop" || e.kind === "bill" || e.kind === "rent" || e.kind === "refund").map((e) => e.who);
const oneAccount = (text: string | Uint8Array) => {
  const read = readFile(typeof text === "string" ? bytesOf(text) : text, { currency: "CAD", today: TODAY });
  assert.equal(read.is, "read", JSON.stringify(read).slice(0, 120));
  if (read.is !== "read") throw new Error("not read");
  assert.equal(read.statements.length, 1);
  return read.statements[0]!;
};

test("a chequing account, fourteen ways: money in is money in, and it is no card", () => {
  for (const [how, text] of Object.entries(ACCOUNTS)) {
    const s = oneAccount(text);
    assert.equal(s.account.kind, "chequing", how);
    assert.deepEqual(s.lines.map((l) => [l.posted, l.amount]), BANK.map((e) => [e.day, e.amount]), how);
    assert.ok(!s.warnings.includes("sign-guessed") && !s.warnings.includes("date-order-guessed"), `${how}: ${s.warnings.join(" ")}`);
    if (s.closing !== undefined) assert.deepEqual([s.opening, s.closing], [100000, BANK.at(-1)!.after], how);
    const called = s.lines.map((l) => guessMerchant(whoOf(l)));
    assert.deepEqual(called.filter((_, i) => ["shop", "bill", "rent"].includes(BANK[i]!.kind)), names(BANK), how);
    // nobody's pay, bill or groceries under the bank's own words
    assert.ok(!called.some((name) => /POINT OF SALE|FUNDS TRANSFER|PURCHASE|INTERNET BANKING|SPEND/.test(name)), `${how}: ${called.join(", ")}`);
  }
});

test("a card, eleven ways: a purchase is money out, a payment and a refund are not", () => {
  for (const [how, text] of Object.entries(CARDS)) {
    const s = oneAccount(text);
    assert.equal(s.account.kind, "credit", how);
    assert.deepEqual(s.lines.map((l) => [l.posted, l.amount]), CARD.map((e) => [e.day, e.amount]), how);
    if (s.closing !== undefined) assert.deepEqual([s.opening, s.closing], [-35912, CARD.at(-1)!.after], how);
    assert.deepEqual(s.lines.map((l) => guessMerchant(whoOf(l))).filter((_, i) => CARD[i]!.kind !== "thanks"), names(CARD), how);
  }
});

/** A file's rows as cells, and back again as another program writes them. */
const cellsOf = (text: string, sep: string): string[][] => text.replace(/\n$/, "").split("\n").map((line) => {
  const out: string[] = [];
  let [cell, quoted] = ["", false];
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"' && quoted && line[i + 1] === '"') { cell += '"'; i++; }
    else if (line[i] === '"') quoted = !quoted;
    else if (line[i] === sep && !quoted) { out.push(cell); cell = ""; }
    else cell += line[i];
  }
  return [...out, cell];
});
const write = (rows: readonly (readonly string[])[], sep: string, all = false): string =>
  `${rows.map((row) => (row.length === 1 && row[0] === "" ? "" : row.map((c) => (all || c.includes(sep) || c.includes('"') || /^\s|\s$/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(sep))).join("\n")}\n`;
const amounts = (rows: string[][], as: (amount: string) => string): string[][] => rows.map((row) => row.map((c) => (/^-?\$?-?\d+\.\d{2}$/.test(c) ? as(c) : c)));

test("the same file as another program would save it is the same statement", () => {
  const utf16 = (text: string): Uint8Array => Uint8Array.from([0xff, 0xfe, ...[...text].flatMap((c) => [c.charCodeAt(0) & 255, c.charCodeAt(0) >> 8])]);
  const saved: Record<string, (text: string, sep: string) => string | Uint8Array> = {
    "lines ended as on Windows": (t) => t.replace(/\n/g, "\r\n"), "lines ended as on an old Mac": (t) => t.replace(/\n/g, "\r"), "a mark of its letters first": (t) => new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode(t)]), "two bytes to a letter": utf16,
    "blank lines after": (t) => `${t}\n\n\n`, "no end to the last line": (t) => t.replace(/\n$/, ""), "a note after": (t) => `${t}\nThis file was made on 2026-12-28.\n`,
    "everything in quotes": (t, sep) => write(cellsOf(t, sep), sep, true), "tabs between": (t, sep) => write(cellsOf(t, sep), "\t"), "semicolons between": (t, sep) => write(cellsOf(t, sep), ";"), "one more comma to each line": (t, sep) => write(cellsOf(t, sep).map((r) => (r.length > 1 ? [...r, ""] : r)), sep),
    "commas in the thousands": (t, sep) => write(amounts(cellsOf(t, sep), (c) => c.replace(/\B(?=(\d{3})+(?!\d))/g, ",")), sep), "dollar signs": (t, sep) => write(amounts(cellsOf(t, sep), (c) => (c.includes("$") ? c : c.replace(/^(-?)/, "$1$"))), sep), "brackets for a minus": (t, sep) => write(amounts(cellsOf(t, sep), (c) => (c.startsWith("-") ? `(${c.slice(1)})` : c)), sep),
    "a time beside the day": (t, sep) => write(cellsOf(t, sep).map((r) => r.map((c) => (/^\d{4}-\d\d-\d\d$/.test(c) ? `${c} 00:00:00` : /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(c) ? `${c} 12:00:00 AM` : c))), sep),
    "a sum under the lines": (t, sep) => { const rows = cellsOf(t, sep), n = rows.at(-1)!.length; return write([...rows, ["Total", ...Array.from({ length: n - 1 }, (_, i) => (i === n - 2 ? "1234.56" : ""))]], sep); },
  };
  for (const [layout, text] of Object.entries({ ...ACCOUNTS, ...CARDS })) {
    const whole = oneAccount(text), sep = text.startsWith('"Date";') ? ";" : ",";
    for (const [how, as] of Object.entries(saved)) assert.deepEqual(oneAccount(as(text, sep)), whole, `${layout}, ${how}`);
  }
});

test("a chequing account with a payment to a card in it, and no balance or kind to go by, stays a chequing account", () => {
  const s = oneAccount("Date,Description,Amount\n2026-12-01,CLOUDPEBBLE PAY,2450.00\n2026-12-03,INTERAC PURCHASE - 4821 PEARBELL GROCER,-12.34\n2026-12-05,ONLINE BANKING PAYMENT - 4821 COASTBIRD VISA,-300.00\n2026-12-09,E-TRANSFER SENT MIRA,-50.00\n");
  assert.equal(s.account.kind, "chequing");
  assert.deepEqual(s.lines.map((l) => l.amount), [245000, -1234, -30000, -5000]);
});
