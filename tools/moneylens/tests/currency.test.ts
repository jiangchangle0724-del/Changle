/**
 * An account in US dollars: what its statement says of it, and whose it then is (src/core/currency.ts, src/app/whose.ts).
 * Everything here is invented, and no bank is named (SEC-12, IN-2).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { ready, saysUsDollars } from "../src/app/batch";
import { BOOK, storedTxns } from "../src/app/ledger";
import { readFile } from "../src/app/importing";
import { preview, save } from "../src/app/incoming";
import { whose } from "../src/app/whose";
import { currencyNamed, currencySaid } from "../src/core/currency";
import type { ParsedStatement } from "../src/core/model";
import { readPdfStatement } from "../src/core/pdfstatement";
import type { PdfRun } from "../src/core/pdftext";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { tenth, width } from "./pdfsamples";
import { idOf, testVault } from "./vaulthelp";

const lines = (...texts: (string | string[])[]) => [texts.map((cells) => ({ cells: [cells].flat().map((text) => ({ text })) }))];

test("a statement's currency is what its account is called, or what it says of all its amounts", () => {
  for (const [over, want] of [
    [["Sample Bank", "U.S. Dollar Chequing Account"], "USD"], [["Sample Bank", "Chequing account (USD)"], "USD"], [["Willow Savings", "US$ Savings"], "USD"], [["Sample Bank", "US DOLLAR VISA CARD"], "USD"], [["Sample Bank", "U.S. Daily Interest Chequing"], "USD"],
    [["Sample Bank", "Savings account", ["Currency", "USD"]], "USD"], [["Sample Bank", "Account currency: U.S. dollar"], "USD"], [["Sample Bank", "Account activity", "All amounts are in U.S. dollars"], "USD"], [["Sample Bank", "(in US dollars)"], "USD"],
    [["Sample Bank", "Chequing", ["Date", "Description", "Withdrawals (US$)", "Deposits (US$)", "Balance (US$)"]], "USD"], [["Banque inventée", "Montants en dollars américains"], "USD"], [["Sample Bank", "人民币储蓄账户"], "CNY"], [["Sample Bank", "Hong Kong Dollar Savings Account"], "HKD"],
    // and what is none of the account's: a bank's own name first, an offer, a rate, a purchase, another account beside
    [["Sample Bank", "Chequing account"], undefined], [["Sample Bank", "Chequing account", "Open a U.S. dollar account today"], undefined], [["Sample Bank", "Chequing account", "US Dollar exchange rate 1.3846"], undefined],
    [["Sample Bank", "Rewards card", "Purchases in U.S. dollars are converted to Canadian dollars"], undefined], [["Sample Bank", "Chequing account", ["US Dollar Savings 7730", "88.20"]], undefined], [["Sample Bank", "Chequing account", "Linked US Dollar account"], undefined],
    [["Sample Bank", "Contact us", "Your account"], undefined], [["Sample Bank", "Chequing", ["Date", "Description", "Amount (USD)", "Amount (CAD)"]], undefined],
  ] as const) { const { all, name } = currencySaid(lines(...(over as unknown as (string | string[])[]))); assert.equal(all ?? name, want, over.join(" | ")); }
  assert.deepEqual(["US$ Chequing 1234", "Transfer to US Dollar account", "MOONWARE 20.00 USD"].map(currencyNamed), ["USD", undefined, undefined]);
});

const run = (text: string, x: number, y: number): PdfRun => ({ text, x, y, w: tenth(width(text, 8)), h: 8 }), ending = (text: string, right: number, y: number): PdfRun => ({ ...run(text, 0, y), x: tenth(right - width(text, 8)) });
/** A month of an account as a PDF: what stands over its table, and its lines, money out unless it is pay. */
const pdf = (month: string, over: readonly string[], opening: number, amounts: readonly [number, string, number][]): ParsedStatement => {
  let left = opening;
  const cents = (n: number): string => (Math.abs(n) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ","), top = 60 + over.length * 13, named = ["Date", "Description", "Withdrawals", "Deposits", "Balance"] as const;
  const read = readPdfStatement([{ width: 612, height: 792, runs: [...over.map((text, i) => run(text, 40, 40 + i * 13)), run(named[0], 40, top), run(named[1], 100, top), ...[380, 470, 560].map((right, i) => ending(named[i + 2]!, right, top)),
    ...amounts.flatMap(([day, words, amount], i) => { left += amount; const y = top + 13 + i * 13; return [run(`${month} ${day}, 2026`, 40, y), run(words, 100, y), ending(cents(amount), amount < 0 ? 380 : 470, y), ending(cents(left), 560, y)]; })] }]);
  assert.ok(read.ok, JSON.stringify(read));
  return read.statements[0]!;
};

test("a US dollar account's month goes into it, also where a later file names no currency", async () => {
  const store = await Store.open(await testVault(), new MemoryCache()), suggest = (statement: ParsedStatement) => { const found = whose(store, statement); return found.to === "existing" ? { held: found.account, because: found.because } : { fresh: found.account, because: found.because }; };
  const again = async () => ({ is: "refused", why: "no-reader" }) as const;
  // the account it makes is in US dollars
  const first = pdf("Oct", ["Sample Bank", "U.S. Dollar Chequing Account", "Account number: 00123-1234567"], 100_000, [[2, "PEARBELL GROCER", -4_500], [15, "Payroll deposit", 90_000], [20, "DUSKFOG COFFEE", -575]]);
  assert.deepEqual([first.account.currency, whose(store, first).to], ["USD", "new"]);
  const made = await ready(store, { from: "pdf", statement: first }, suggest, again), kept = save(store, made.shown, { account: { name: "US dollars", kind: "chequing" } });
  assert.ok(kept.ok);
  // the next month says only its number: it is that account's all the same, and in its currency
  const next = pdf("Nov", ["Sample Bank", "Chequing Account", "Account number: 00123-1234567"], 184_925, [[2, "PEARBELL GROCER", -1_500], [9, "DUSKFOG COFFEE", -475]]);
  assert.equal(next.account.currency, "CAD", "as nearly all are, where nothing says");
  const found = whose(store, next);
  assert.deepEqual([found.to, found.to === "existing" && found.account.id, found.because], ["existing", kept.account, "number"]);
  const second = await ready(store, { from: "pdf", statement: next }, suggest, again), saved = save(store, second.shown, { account: kept.account });
  assert.deepEqual([saved.ok && saved.added, storedTxns(store, kept.account).length], [2, 5]);
  // an account in Canadian dollars with that number comes first
  assert.ok(store.add("account", BOOK, { id: idOf(7), kind: "chequing", currency: "CAD", name: "Canadian", last4: "4567" } as unknown as Value).ok);
  const both = whose(store, next);
  assert.equal(both.to === "existing" && both.account.id, idOf(7));
});

test("a CSV says nothing of its money, but its file's name can: then it is not put into an account laid out the same in Canadian dollars", async () => {
  assert.deepEqual(["USD Chequing_transactions.csv", "us-dollar savings.csv", "US$ card.csv", "美元账户.csv", "accountactivity (2).csv", "usdt.csv", "bonus dollars.csv"].map(saysUsDollars), [true, true, true, true, false, false, false]);
  const store = await Store.open(await testVault(), new MemoryCache()), csv = (month: string) => new TextEncoder().encode(`Date,Description,Amount\n2026-${month}-02,PEARBELL GROCER,-45.00\n2026-${month}-15,PAYROLL CLOUDPEBBLE,900.00\n2026-${month}-20,DUSKFOG COFFEE,-5.75\n`);
  const read = (month: string, currency: string) => { const reading = readFile(csv(month), { currency, today: "2026-12-31" }); assert.ok(reading.is === "read" && reading.layout); return { statement: reading.statements[0]!, layout: reading.layout }; };
  const first = read("10", "CAD"), kept = save(store, preview(store, first.statement, ""), { account: { name: "Canadian", kind: "chequing" }, layout: first.layout });
  assert.ok(kept.ok);
  assert.equal(whose(store, read("11", "CAD").statement, read("11", "CAD").layout).to, "existing", "the next month of it");
  const dollars = read("11", "USD"), found = whose(store, dollars.statement, dollars.layout);
  assert.deepEqual([found.to, found.to === "new" && found.account.currency], ["new", "USD"]);
});
