// What a statement itself says a payment is for (src/core/aft.ts, and step 6 of src/core/classify.ts): the national codes
// of automatic payments, their descriptions, and pay, whoever pays it. Names and amounts are invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { DICTIONARY } from "../src/app/dictionary";
import { ZH_NAMES } from "../src/app/dictionary-zh";
import { lineMerchant, lineTitle } from "../src/app/overview";
import { codeOf, purposeOf } from "../src/core/aft";
import { CATEGORIES, classify, type Book } from "../src/core/classify";
import { said } from "../src/core/how";
import { fold } from "../src/core/text";

const book: Book = { categories: CATEGORIES, rules: [], aliases: [], dictionary: DICTIONARY };
const line = (description: string, amount: number, memo?: string) => ({ account: "a", amount, description, ...(memo ? { memo } : {}) });
const filed = (description: string, amount: number, memo?: string, from: Book = book) => classify(line(description, amount, memo), from);
const IN = 245000, OUT = -4210;

test("an automatic payment is filed by the code after its name, in English or in French first", () => {
  for (const [code, amount, category] of [
    ["PAY/PAY", IN, "pay"], ["INS/ASS", OUT, "insurance"], ["ASS/INS", OUT, "insurance"], ["AIP/RAA", OUT, "insurance"], ["MTG/HYP", OUT, "housing"], ["HYP/MTG", OUT, "housing"], ["TAX/TAX", OUT, "taxes"], ["TXD/DIM", OUT, "taxes"], ["IAP/PAI", OUT, "utilities"], ["DON/DON", OUT, "gifts"],
    ["INV/PLA", OUT, "investing"], ["MTF/FMU", OUT, "investing"], ["RSP/RER", OUT, "investing"], ["REP/REE", OUT, "investing"], ["HDC/SDR", IN, "health"], ["PEN/PEN", IN, "other-income"], ["RIT/RIF", IN, "other-income"], ["GST/TPS", IN, "benefits"], ["EI/AE", IN, "benefits"], ["AE/EI", IN, "benefits"], ["INT/INT", IN, "interest"],
  ] as const) {
    const txn = line(`PINEHOLLOW HARBOUR ${code}`, amount), got = classify(txn, book);
    assert.deepEqual([got.category, got.source, got.by], [category, "kind", code]);
    // the code is no part of the name, wherever the statement puts it
    assert.equal(lineMerchant(txn, got), "PINEHOLLOW HARBOUR", code);
    assert.equal(filed("Pre-Authorized Payment", amount, `PINEHOLLOW HARBOUR ${code}`).category, category);
    assert.equal(filed(`[DN]PINEHOLLOW HARBOUR ${code.toLowerCase()}  `, amount).category, category);
  }
  // money back from an insurer is less spent on it; but only money in is pay, or a benefit
  assert.equal(filed("PINEHOLLOW HARBOUR INS/ASS", 900).category, "insurance");
  for (const code of ["PAY/PAY", "FED/FED", "PEN/PEN"]) assert.equal(filed(`PINEHOLLOW HARBOUR ${code}`, OUT).category, null, code);
  // a code that leaves it open files nothing, and is still no name
  for (const code of ["MSP/DIV", "BPY/FAC", "RLS/LOY", "LNS/PRE", "FEE/FRA"]) {
    assert.deepEqual([filed(`PINEHOLLOW HARBOUR ${code}`, OUT).category, said(`PINEHOLLOW HARBOUR ${code}`).who], [null, "PINEHOLLOW HARBOUR"], code);
    assert.equal(codeOf(`PINEHOLLOW HARBOUR ${code}`), code);
  }
  // what only looks like one is a name
  for (const name of ["ORCHARD AM/PM", "HILL/DALE", "PINEHOLLOW AB/CD", "PAY/PAY STATION", "SURF N/A"]) assert.equal(codeOf(name), null, name);
  assert.equal(said("ORCHARD AM/PM").who, "ORCHARD AM/PM");
});

test("its description says the same, where the name stands under it", () => {
  for (const [description, amount, category] of [
    ["Insurance", OUT, "insurance"], ["Life insurance", OUT, "insurance"], ["Mortgage", OUT, "housing"], ["Mortgage payment - 4821", OUT, "housing"], ["Property taxes", OUT, "taxes"], ["Hydro Bill Pmt", OUT, "utilities"], ["Telephone Bill Payment", OUT, "utilities"], ["Internet access payment", OUT, "utilities"],
    ["Investment", OUT, "investing"], ["Mutual funds", OUT, "investing"], ["Donation", OUT, "gifts"], ["Payroll Deposit", IN, "pay"], ["Bonus Payroll", IN, "pay"], ["Pension", IN, "other-income"], ["Dividend", IN, "other-income"], ["Interest", IN, "interest"], ["Interest", OUT, "fees"], ["Prov/Local Gvt Payment", IN, "benefits"],
  ] as const) assert.equal(filed(description, amount, "PINEHOLLOW HARBOUR").category, category, description);
  // words that say no more than how, or one that is part of a name, do not
  for (const description of ["Misc Payment", "Bill payment", "Loan payment", "Pre-authorized debit", "Rent/Leases", "INVESTMENT BOOKS PINEHOLLOW", "MORTGAGE LIFTER TOMATOES"]) assert.equal(purposeOf(line(description, OUT), fold(description)), null, description);
});

test("pay is pay whoever pays it: a shop's own staff are not given their money back by the shop", () => {
  for (const [description, memo, name] of [
    ["Payroll Deposit", "STARBUCKS COFFEE CANADA", "Starbucks"], ["PAYROLL DEPOSIT REAL CANADIAN SUPERSTORE", undefined, "Real Canadian Superstore"], ["COSTCO WHOLESALE PAY/PAY", undefined, "Costco"], ["TIM HORTONS 1234 PAY", undefined, "Tim Hortons"], ["ELECTRONIC FUNDS TRANSFER PAY TIM HORTONS", undefined, "Tim Hortons"], ["PAY", "TIM HORTONS", "Tim Hortons"],
    ["CLOUDPEBBLE LTD PAY", undefined, "CLOUDPEBBLE LTD PAY"], ["Direct Deposit, CLOUDPEBBLE LTD PAY/PAY", undefined, "CLOUDPEBBLE LTD"],
  ] as const) {
    const txn = line(description, IN, memo), got = classify(txn, book);
    assert.deepEqual([got.category, got.source, lineMerchant(txn, got)], ["pay", "kind", name], description);
  }
  // money back from the shop, or paid back through a wallet of that name, or the same words on money out: not pay
  for (const [description, amount] of [["TIM HORTONS 1234", 450], ["TIM HORTONS APPLE PAY", 450], ["COSTCO WHOLESALE", 12999], ["TIM HORTONS 1234 PAY", -450]] as const) assert.equal(filed(description, amount).category, description.startsWith("COSTCO") ? "groceries" : "dining", description);
  for (const description of ["CLOUDPEBBLE GOOGLE PAY", "INTERNET BILL PAY 000000123457 CLOUDPEBBLE LTD", "PAYLESS CLOUDPEBBLE"]) assert.equal(filed(description, IN).category, null, description);
});

test("the governments' payments go by who sends them, in both languages", () => {
  for (const [description, memo, category, name] of [
    ["CANADA FED/FED", undefined, "benefits", "Government of Canada"], ["Federal Payment", "CANADA", "benefits", "Government of Canada"], ["CANADA PRO", undefined, "benefits", "Provincial Benefits"], ["CANADA PRO/PRO", undefined, "benefits", "Provincial Benefits"], ["CANADA FPT", undefined, "benefits", "Federal and Provincial Benefits"],
    ["CANADA GST/TPS", undefined, "benefits", "GST Credit"], ["GST CANADA", undefined, "benefits", "GST Credit"], ["CANADA RIT/RIF", undefined, "other-income", "Tax Refund"], ["CANADA CCB", undefined, "benefits", "Canada Child Benefit"], ["CANADA GROCERIES AND ESSENTIALS BENEFIT", undefined, "benefits", "Groceries and Essentials Benefit"],
  ] as const) {
    const got = filed(description, 34900, memo);
    assert.deepEqual([got.category, got.merchant], [category, name], description);
    assert.ok(ZH_NAMES[name], `${name} has a Chinese name`);
  }
});

test("what the person says comes before what the statement says, and that before the dictionary; a category they hid is not used", () => {
  const txn = line("SUN LIFE INS/ASS", OUT);
  assert.deepEqual(classify(txn, book), { category: "insurance", source: "kind", by: "INS/ASS", merchant: "Sun Life" });
  assert.equal(classify({ ...txn, category: "family" }, book).source, "user");
  assert.equal(classify(txn, { ...book, rules: [{ id: "r", text: "SUN LIFE", category: "health" }] }).source, "rule");
  assert.equal(classify(txn, { ...book, aliases: [{ id: "x", phrase: "SUN LIFE", name: "My plan", category: "health" }] }).source, "alias");
  // named, and not filed, by the person: its name, and the statement's word for what it is
  assert.deepEqual(classify(txn, { ...book, aliases: [{ id: "x", phrase: "SUN LIFE", name: "My plan" }] }), { category: "insurance", source: "kind", by: "INS/ASS", merchant: "My plan" });
  const without = { ...book, categories: CATEGORIES.filter((c) => c.id !== "pay") };
  assert.equal(filed("CLOUDPEBBLE LTD PAY/PAY", IN, undefined, without).category, null);
  assert.equal(lineTitle(line("CLOUDPEBBLE LTD PAY/PAY", IN)), "Cloudpebble Ltd");
});
