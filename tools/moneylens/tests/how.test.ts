// How a line's money moved, told apart from whom it went to (src/core/how.ts), and what goes by it: the merchant's
// name, a line's title, what is learned from a choice, copies and moves. The banks' stock phrases are the shapes
// statements are known to use; every shop, person, number and amount is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "../src/app/importing";
import { accounts, BOOK, bookOf, groupOf, txns } from "../src/app/ledger";
import { preview, save } from "../src/app/incoming";
import { lineMerchant, lineTitle, overviewOf } from "../src/app/overview";
import { queryLines } from "../src/app/query";
import { chooseAndLearn, learnable, listed, nearTwice, ruleWords } from "../src/app/transactions";
import { DICTIONARY } from "../src/app/dictionary";
import { CATEGORIES, classify, guessMerchant, whoOf, writtenMerchant } from "../src/core/classify";
import { howName, isMove, said } from "../src/core/how";
import type { Txn } from "../src/core/model";
import { fold } from "../src/core/text";
import { looksLikeMove } from "../src/core/transfers";
import type { Value } from "../src/vault/records";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { bytesOf } from "./samples";
import { idOf, testVault } from "./vaulthelp";

test("one shop is one shop, however its bank says it was paid", () => {
  for (const wording of [
    "PEARBELL GROCER", "PEARBELL GROCER #12", "PEARBELL GROCER VANCOUVER BC", "PEARBELL GROCER VANCOUVERBC", "PEARBELL GROCER NORTH VANCOUVERBC", "PEARBELL GROCER VANCOUVER BCCA", "PEARBELL GROCER   _F", "PEARBELL GROCER 42.08_V",
    "PEARBELL GROCER 20.00 USD @ 1.3846", "PEARBELL GROCER MSP", "Contactless Interac purchase - 4821 PEARBELL GROCER", "Interac purchase - 1190 PEARBELL GROCER", "Visa Debit purchase - 4821 PEARBELL GROCER", "INTERAC PURCHASE PEARBELL GROCER VANCOUVER BC",
    "C-IDP PURCHASE - 4821 PEARBELL GROCER", "POINT OF SALE PURCHASE PEARBELL GROCER VANCOUVER BCCA", "Point of sale purchase Apos Pearbell Grocer Vancouver Bcca", "Opos Pearbell Grocer Vancouver Bcca", "FPOS Pearbell Grocer #12", "APOS PEARBELL GROCER",
    "RETAIL PURCHASE 000001234567 PEARBELL GROCER", "RETAIL PURCHASE ****4567 PEARBELL GROCER", "RETAIL PURCHASE A54E5BCM0000 PEARBELL GROCER", "INTL VISA DEB RETAIL PURCHASE PEARBELL GROCER 100866520000", "POINT OF SALE - INTERAC RETAIL PURCHASE 000001234567 PEARBELL GROCER",
    "[DS]PEARBELL GROCER", "[PR] PEARBELL GROCER", "[DN]PEARBELL GROCER BPY/FAC", "POS PURCHASE SQ *PEARBELL GROCER", "POS MERCHANDISE PEARBELL GROCER", "Debit card purchase, PEARBELL GROCER", "TAP PURCHASE PEARBELL GROCER", "Purchase: Pearbell Grocer",
    "PREAUTHORIZED DEBIT PEARBELL GROCER", "ELECTRONIC FUNDS TRANSFER PREAUTHORIZED DEBIT PEARBELL GROCER", "INTERNET BANKING INTERNET BILL PAY 000000123456 PEARBELL GROCER", "Online Banking payment - 4821 PEARBELL GROCER", "Misc Payment PEARBELL GROCER", "Utility Bill Pmt PEARBELL GROCER",
    "PC BILL PAYMENT PEARBELL GROCER 123456", "MB-Bill payment - PEARBELL GROCER", "Bill payment to PEARBELL GROCER", "EFT Withdrawal to PEARBELL GROCER", "Direct deposit from PEARBELL GROCER", "Payroll Deposit PEARBELL GROCER",
    "Achat Interac - 4821 PEARBELL GROCER", "Achat /PEARBELL GROCER", "Paiement facture - AccesD Internet /PEARBELL GROCER", "Retrait préautorisé /PEARBELL GROCER", "Dépôt direct /PEARBELL GROCER",
  ]) {
    assert.equal(guessMerchant(wording), "PEARBELL GROCER", wording);
    assert.equal(fold(writtenMerchant(wording)), "PEARBELL GROCER", wording);
    assert.equal(lineTitle({ description: wording }), "Pearbell Grocer", wording);
  }
});

test("a name that only begins like one of the banks' words is a name", () => {
  for (const [wording, who] of [
    ["DIRECT ENERGY 0912", "DIRECT ENERGY"], ["MOBILE KLINIC", "MOBILE KLINIC"], ["PAY LESS SHOES", "PAY LESS SHOES"], ["TAP HOUSE 24", "TAP HOUSE 24"], ["POINT GREY PHARMACY", "POINT GREY PHARMACY"], ["ELECTRONIC ORCHARD", "ELECTRONIC ORCHARD"],
    ["INTERNET CAFE LUMEN", "INTERNET CAFE LUMEN"], ["E SPORTS BARN", "E SPORTS BARN"], ["C MARKET COFFEE", "C MARKET COFFEE"], ["BILL'S PIZZA", "BILL S PIZZA"], ["CASH CONVERTERS", "CASH CONVERTERS"], ["SEND FLOWERS NOW", "SEND FLOWERS NOW"],
    ["PC EXPRESS", "PC EXPRESS"], ["DEPOT DU MEUBLE", "DEPOT DU MEUBLE"], ["VISA DEBIT PURCHASE MOBILE KLINIC", "MOBILE KLINIC"], ["PREAUTHORIZED DEBIT DIRECT ENERGY", "DIRECT ENERGY"], ["INTERAC PURCHASE IN N OUT", "IN N OUT"], ["TRANSFER COFFEE BAR", "TRANSFER COFFEE BAR"],
  ] as const) assert.equal(guessMerchant(wording), who, wording);
  assert.equal(said("DIRECT ENERGY 0912").how, "");
});

test("a line that names nobody is called by how its money moved, without the bank's number", () => {
  for (const [wording, name] of [
    ["INTERAC PURCHASE - 4821", "INTERAC PURCHASE"], ["RETAIL PURCHASE 000001234567", "RETAIL PURCHASE"], ["Point of sale purchase", "Point of sale"], ["Pre-authorized debit", "Pre-authorized debit"], ["Online Banking transfer - 4821", "Online Banking transfer"],
    ["INTERNET BANKING E-TRANSFER 0123", "E-TRANSFER"], ["E-TRANSFER ***abc", "E-TRANSFER"], ["E-TRANSFER STOP 105582000000", "E-TRANSFER STOP"], ["CN123 TFR-TO C/C", "TFR-TO C/C"], ["ATM withdrawal - 4821", "ATM withdrawal"], ["ATM W/D 004821", "ATM W/D"], ["AUTOMATED BANKING MACHINE ATM WITHDRAWAL MAIN ST 1A23", "ATM WITHDRAWAL"],
    ["Retrait au guichet", "Retrait au guichet"], ["PRE-AUTH PAYMENT - THANK YOU", "PRE-AUTH PAYMENT"], ["[CK]NO.17", "Cheque 17"],
    // (a fee is a fee, whatever it was charged for)
    ["Interac e-Transfer fee", "Interac e-Transfer fee"], ["Monthly fee", "Monthly fee"], ["SERVICE CHARGE", "SERVICE CHARGE"],
  ] as const) {
    assert.equal(fold(writtenMerchant(wording)), fold(guessMerchant(wording)), wording);
    if (!/fee/i.test(wording)) assert.equal(writtenMerchant(wording), name, wording);
  }
  assert.equal(howName("INTERAC PURCHASE - 4821"), "INTERAC PURCHASE");
});

test("the name under the first line, or in the next column, is the line's; a place, or a word on a line that names itself, is not", () => {
  const cases: [description: string, memo: string | undefined, who: string, title: string][] = [
    ["Point of sale purchase", "Apos Pearbell Grocer Vancouver BCCA", "Pearbell Grocer Vancouver BCCA", "Pearbell Grocer"],
    ["RETAIL PURCHASE ****4567", "PEARBELL GROCER #12", "PEARBELL GROCER #12", "Pearbell Grocer"],
    ["VISA DEBIT RETAIL PURCHASE", "MOSSPARCEL 100866520000", "MOSSPARCEL 100866520000", "Mossparcel"],
    ["INTERNET BILL PAY ****6606", "GLOWFERN ENERGY", "GLOWFERN ENERGY", "Glowfern Energy"],
    ["PREAUTHORIZED DEBIT", "PYMT2468013 GLOWFERN ENERGY", "PYMT2468013 GLOWFERN ENERGY", "Glowfern Energy"],
    ["DEPOSIT", "CLOUDPEBBLE LTD", "CLOUDPEBBLE LTD", "Cloudpebble Ltd"],
    ["Insurance", "COASTBIRD AUTO", "COASTBIRD AUTO", "Coastbird Auto"],
    // somebody, and that it was sent to them
    ["E-TRANSFER ****6196", "Mira Invented", "Mira Invented", "E-Transfer Mira Invented"],
    ["Interac e-transfer", "MIRA", "MIRA", "e-transfer Mira"],
    // the shop's own name, with its town under it
    ["PEARBELL GROCER", "VANCOUVER BC", "PEARBELL GROCER", "Pearbell Grocer"],
    ["INTERAC PURCHASE - 4821", "NORTH VANCOUVER BC", "INTERAC PURCHASE - 4821", "Interac Purchase"],
    ["ATM WITHDRAWAL", "MAIN ST 1A23", "ATM WITHDRAWAL", "ATM Withdrawal"],
    ["Monthly fee", "CHEQUING PLAN", "Monthly fee", "Monthly fee"],
    ["AUTOMATED BANKING MACHINE ATM WITHDRAWAL MAIN ST 1A23", undefined, "AUTOMATED BANKING MACHINE ATM WITHDRAWAL MAIN ST 1A23", "ATM Withdrawal"],
    ["Online Banking transfer - 4821", undefined, "Online Banking transfer - 4821", "Online Banking transfer"],
    // ("to" says nothing with the number left out)
    ["TRANSFER TO ****4321", undefined, "TRANSFER TO ****4321", "Transfer"],
    ["E-TRANSFER SENT TO ***abc", undefined, "E-TRANSFER SENT TO ***abc", "E-Transfer Sent"],
    ["PC MOBILE", "TORONTO ON", "PC MOBILE", "PC Mobile"],
    ["RETAIL PURCHASE ****4567", undefined, "RETAIL PURCHASE ****4567", "Retail Purchase"],
    ["RETAIL PURCHASE ****4567", "****9012", "RETAIL PURCHASE ****4567", "Retail Purchase"],
  ];
  for (const [description, memo, who, title] of cases) {
    const line = memo === undefined ? { description } : { description, memo };
    assert.equal(whoOf(line), who, `${description} / ${memo}`);
    assert.equal(lineTitle(line), title, `${description} / ${memo}`);
    // (kept beside the line: asked again, the same; and again after its words change)
    assert.equal(whoOf(line), who);
  }
  const line: { description: string; memo?: string } = { description: "Point of sale purchase", memo: "PEARBELL GROCER" };
  assert.equal(whoOf(line), "PEARBELL GROCER");
  line.memo = "DUSKFOG COFFEE";
  assert.equal(whoOf(line), "DUSKFOG COFFEE");
});

test("pay is from whoever the wording names, and two employers are two; pay from nobody named is pay", () => {
  const book = { categories: CATEGORIES, rules: [], aliases: [], dictionary: DICTIONARY };
  const line = (description: string, memo?: string) => ({ account: "a", amount: 245000, description, ...(memo ? { memo } : {}) });
  for (const [txn, name, title] of [
    [line("PAYROLL DEPOSIT CLOUDPEBBLE LTD"), "CLOUDPEBBLE LTD", "Cloudpebble Ltd"], [line("Payroll Deposit", "MOONBURROW HOMES"), "MOONBURROW HOMES", "Moonburrow Homes"], [line("BRIGHT FOUNDRY PAYROLL"), "BRIGHT FOUNDRY PAYROLL", "Bright Foundry Payroll"],
    [line("SALARY CLOUDPEBBLE LTD"), "CLOUDPEBBLE LTD", "Cloudpebble Ltd"], [line("RENT PAYMENT MOONBURROW HOMES"), "MOONBURROW HOMES", "Moonburrow Homes"], [line("PAYROLL DEPOSIT 000123"), "Payroll", "Payroll Deposit"], [line("PAYROLL"), "Payroll", "Payroll"], [line("SALARY", "****4821"), "Salary", "Salary"],
  ] as const) {
    const classified = classify(txn, book);
    assert.equal(classified.source, "kind", txn.description);
    assert.equal(lineMerchant(txn, classified), name, txn.description);
    assert.equal(lineTitle(txn), title, txn.description);
  }
  // a name the person gave stands, whatever the words are
  const own = { ...book, aliases: [{ id: "x", phrase: "PAYROLL DEPOSIT", name: "My job" }] };
  assert.equal(lineMerchant(line("PAYROLL DEPOSIT CLOUDPEBBLE LTD"), classify(line("PAYROLL DEPOSIT CLOUDPEBBLE LTD"), own)), "My job");
});

test("whatever a line says, it is taken apart without failing, and what is left is in it", () => {
  const words = "INTERAC E TRANSFER TO FROM PURCHASE - 4821 ****4567 POINT OF SALE PAY PAYMENT CREDIT CARD DEBIT ATM WITHDRAWAL THANK YOU [DS] [CK]NO.17 PEARBELL ACHAT VIREMENT A DE FEE _V BPY/FAC 42.08_V 单车 * / .".split(" ");
  let n = 7;
  const next = (): number => (n = (n * 48271) % 2147483647);
  for (let i = 0; i < 4000; i++) {
    const wording = Array.from({ length: 1 + (next() % 7) }, () => words[next() % words.length]!).join(" ");
    const { how, who } = said(wording);
    assert.ok(how !== "" || who !== "", wording);
    if (!/CK/.test(wording)) assert.ok(wording.includes(how) && wording.includes(who), wording);
    assert.equal(fold(writtenMerchant(wording)), fold(guessMerchant(wording)), wording);
    assert.ok(lineTitle({ description: wording }) !== "", wording);
  }
  for (const nothing of ["", "   ", "***", "[DS]"]) assert.equal(said(nothing).how, "");
});

test("a bill paid, or pay, by electronic funds transfer is not a transfer of the person's own", () => {
  for (const description of ["ELECTRONIC FUNDS TRANSFER PREAUTHORIZED DEBIT GLOWFERN ENERGY", "ELECTRONIC FUNDS TRANSFER PAY CLOUDPEBBLE LTD", "ELECTRONIC FUNDS TRANSFER DEPOSIT CLOUDPEBBLE LTD"]) {
    assert.equal(looksLikeMove({ description }), false, description);
    assert.equal(isMove(said(description).how), false, description);
  }
  for (const description of ["INTERNET TRANSFER ****5783", "Online Banking transfer - 4821", "TRANSFER TO SAVINGS", "FUNDS TRANSFER TO SAVINGS"]) assert.equal(looksLikeMove({ description }), true, description);
  assert.ok(isMove(said("INTERAC e-Transfer to: Mira").how));
});

// ---------------------------------------------------------------------------------------------
// In the vault
// ---------------------------------------------------------------------------------------------

const TODAY = "2026-11-28";
/** An export of a chequing account that gives the kind of line in one column and the name in the next. */
const STATEMENT = [
  "Date,Description,Sub-description,Amount,Balance",
  "2026-10-01,Payroll deposit,Cloudpebble Ltd,2450.00,3450.00",
  "2026-10-02,Point of sale purchase,Apos Hollyhock Orchard Vancouver BCCA,-20.00,3430.00",
  "2026-10-02,Point of sale purchase,Opos Mossparcel Online Toronto ONCA,-31.00,3399.00",
  "2026-10-05,Pre-authorized debit,Glowfern Works,-64.00,3335.00",
  "2026-10-06,Interac e-transfer,Mira,-50.00,3285.00",
  "2026-10-09,Point of sale purchase,Fpos Hollyhock Orchard #12 Burnaby BCCA,-22.00,3263.00",
  "2026-10-12,Pre-authorized debit,Quillbright Club,-18.00,3245.00",
  "2026-10-13,Interac e-transfer,Mira,-40.00,3205.00",
  "2026-10-16,Payroll deposit,Cloudpebble Ltd,2450.00,5655.00",
].join("\n");

async function filled(): Promise<{ store: Store; account: string }> {
  const store = await Store.open(await testVault(), new MemoryCache());
  const read = readFile(bytesOf(STATEMENT), { currency: "CAD", today: TODAY });
  if (read.is !== "read") throw new Error("not read");
  assert.equal(read.statements[0]!.account.kind, "chequing");
  assert.ok(save(store, preview(store, read.statements[0]!, ""), { account: { name: "Invented chequing", kind: "chequing" } }).ok);
  return { store, account: accounts(store)[0]!.id };
}
const lineOn = (store: Store, posted: string, memo: string): Txn => {
  const line = txns(store).find((t) => t.posted === posted && t.memo?.includes(memo));
  assert.ok(line, `${posted} ${memo}`);
  return line;
};

test("a month at two shops is at two shops, not at one Point of Sale; and the shop can be looked for", async () => {
  const { store } = await filled();
  const view = overviewOf(store, { month: "2026-10", today: TODAY }).currencies[0]!;
  const names = view.merchants.map((m) => [fold(m.merchant), m.amount]);
  assert.deepEqual(names.slice(0, 2), [["MIRA", 9000], ["GLOWFERN WORKS", 6400]]);
  assert.ok(names.some(([name, amount]) => name === "HOLLYHOCK ORCHARD" && amount === 4200));
  assert.ok(!names.some(([name]) => /POINT|SALE|DEBIT/.test(String(name))));
  assert.equal(listed(store, { search: "hollyhock" }).total, 2);
  assert.deepEqual(queryLines(store, { search: "hollyhock", today: TODAY, copies: [], near: [] }).rows.map((r) => r.txn.posted), ["2026-10-09", "2026-10-02"]);
});

test("a category chosen for one shop is learned for that shop alone, never for all that was paid the same way", async () => {
  const { store } = await filled();
  const first = lineOn(store, "2026-10-02", "Hollyhock");
  assert.equal(ruleWords(first), "HOLLYHOCK ORCHARD");
  const shop = chooseAndLearn(store, first.id, "groceries");
  assert.ok(shop.ok && shop.learned);
  assert.equal(shop.learned.filed, 1);
  const at = (posted: string, memo: string): string | null => classify(lineOn(store, posted, memo), bookOf(store)).category;
  assert.equal(at("2026-10-09", "Hollyhock"), "groceries");
  assert.equal(at("2026-10-02", "Mossparcel"), null);
  // one bill, and not the other
  const bill = chooseAndLearn(store, lineOn(store, "2026-10-05", "Glowfern").id, "utilities");
  assert.ok(bill.ok && bill.learned);
  assert.equal(bill.learned.filed, 0);
  assert.equal(at("2026-10-12", "Quillbright"), null);
  // money sent to somebody: the rule has the word that says it was sent with the name
  const sent = lineOn(store, "2026-10-06", "Mira");
  assert.equal(ruleWords(sent), "E TRANSFER MIRA");
  const rent = chooseAndLearn(store, sent.id, "housing");
  assert.ok(rent.ok && rent.learned);
  assert.equal(rent.learned.filed, 1);
  assert.equal(at("2026-10-13", "Mira"), "housing");
});

test("the banks' own words are never learned from, and one word of a person's name only by asking", async () => {
  for (const words of ["POINT OF SALE", "RETAIL PURCHASE", "ELECTRONIC FUNDS TRANSFER", "PRE AUTHORIZED DEBIT", "CONTACTLESS INTERAC PURCHASE", "E TRANSFER STOP", "ATM WITHDRAWAL"]) assert.equal(learnable(words), words.includes("STOP"), words);
  const { store, account } = await filled();
  const add = (n: number, description: string, memo?: string): Txn => {
    const line = { id: idOf(n), account, posted: "2026-10-20", amount: -1000, description, ...(memo ? { memo } : {}) };
    assert.ok(store.add("txn", groupOf(account), line as unknown as Value).ok);
    return line;
  };
  // the bank's number stands between the word and the name: only the name is left to go by
  const line = add(901, "E-TRANSFER ****6196", "Sam");
  add(902, "SAM THE CAMERA SHOP");
  assert.equal(ruleWords(line), "SAM");
  const result = chooseAndLearn(store, line.id, "gifts");
  assert.ok(result.ok);
  assert.equal(result.learned, null);
  assert.equal(result.offer?.rule.text, "SAM");
  // a rule's words are always in the line they come from
  for (const [n, description, memo] of [[903, "AMZN MKTP CA*1A2B3C", undefined], [904, "HOLLYHOCK 1234567 ORCHARD ANNEX", undefined], [905, "Point of sale purchase", "Apos Hollyhock Orchard"]] as const) {
    const t = add(n, description, memo);
    assert.ok(` ${fold(`${t.description} ${t.memo ?? ""}`)} `.includes(` ${ruleWords(t)} `), `${description}: ${ruleWords(t)}`);
  }
});

test("two exports of one purchase, one with the name on the line and one with it underneath, are one purchase; two shops at one price are two", async () => {
  const { store, account } = await filled();
  for (const [n, at] of [[801, "2026-11-01T00:00:00Z"], [802, "2026-11-02T00:00:00Z"]] as const) {
    assert.ok(store.add("import", BOOK, { id: idOf(n), account, parser: "invented", at, lines: 2, duplicates: 0, reconciliation: "unchecked", from: "2026-10-01" }).ok);
  }
  const add = (n: number, importId: number, amount: number, description: string, memo?: string): void => {
    const line = { id: idOf(n), account, posted: "2026-10-21", amount, description, importId: idOf(importId), parser: "invented", ...(memo ? { memo } : {}) };
    assert.ok(store.add("txn", groupOf(account), line as unknown as Value).ok);
  };
  add(911, 801, -1500, "POINT OF SALE - INTERAC RETAIL PURCHASE ****4567 HOLLYHOCK ORCHARD");
  add(912, 802, -1500, "RETAIL PURCHASE ****4567", "HOLLYHOCK ORCHARD");
  add(913, 801, -700, "Point of sale purchase", "Apos Hollyhock Orchard");
  add(914, 802, -700, "Point of sale purchase", "Apos Mossparcel Online");
  assert.deepEqual(nearTwice(store).map((n) => [n.txn.id, n.keeps.id]), [[idOf(912), idOf(911)]]);
});
