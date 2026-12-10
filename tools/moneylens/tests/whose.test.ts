// Every account and file here is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { headerMark } from "../src/core/marks";
import type { Account, CsvLayout, ParsedStatement } from "../src/core/model";
import { readPdfStatement } from "../src/core/pdfstatement";
import { readFile, reread, type Reading } from "../src/app/importing";
import { accounts, BOOK, preview, save, txns } from "../src/app/ledger";
import { kindOfCsv, whose } from "../src/app/whose";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { bankV1, bytesOf, cardV2 } from "./samples";
import { CARD_SUMMARY, CARD_TABLE, width } from "./pdfsamples";
import { idOf, testVault } from "./vaulthelp";

const empty = async () => Store.open(await testVault(), new MemoryCache());
const statement = (over: Partial<ParsedStatement> = {}): ParsedStatement => ({ parser: "csv", account: { currency: "CAD" },
  lines: [{ posted: "2026-10-01", description: "MAPLE GROCER", amount: -500 }], unread: 0, warnings: [], ...over });
const layout: CsvLayout = { delimiter: ",", width: 3, header: true, names: ["Date", "Description", "Amount"].map(headerMark),
  date: 0, dateStyle: "YMD", description: [1], amount: { kind: "signed", columns: [{ column: 2 }], out: "minus" }, decimal: "." };
const add = (store: Store, n: number, over: Partial<Account> & { layout?: CsvLayout } = {}) => {
  const account = { id: idOf(n), kind: "chequing", currency: "CAD", name: `Maple ${n}`, ...over };
  assert.ok(store.add("account", BOOK, account).ok);
  return account;
};
const fresh = (store: Store, file: ParsedStatement) => {
  const found = whose(store, file);
  assert.equal(found.to, "new");
  if (found.to !== "new") throw new Error("expected a new account");
  return found.account;
};
const read = (result: Reading) => {
  assert.equal(result.is, "read");
  if (result.is !== "read") throw new Error("expected a reading");
  return result;
};
const hints = { currency: "CAD", today: "2026-11-28" };

test("institution and last four match exactly one open account; number wins over layout", async () => {
  const store = await empty();
  const account = add(store, 1, { institution: "Maple Bank", last4: "1234" });
  add(store, 2, { institution: "Other Bank", last4: "1234", layout });
  const file = statement({ institution: "MAPLE BANK", account: { currency: "CAD", last4: "1234" } });
  assert.deepEqual(whose(store, file, layout), { to: "existing", account, because: "number" });
  assert.equal(whose(store, { ...file, institution: "Unknown Bank" }, layout).to, "new");
  assert.equal(whose(store, { ...file, institution: undefined }, layout).to, "new");
  assert.equal(whose(store, { ...file, account: { currency: "CAD", last4: "9999" } }, layout).to, "new");
});

test("CSV without a number matches the same column names and delimiter, including old layouts", async () => {
  const store = await empty();
  const account = add(store, 1, { layout: { ...layout, names: ["Date", "Description", "Amount"] } });
  assert.deepEqual(whose(store, statement(), layout), { to: "existing", account, because: "layout" });
  for (const changed of [{ ...layout, delimiter: ";" as const }, { ...layout, names: ["Day", "Description", "Amount"].map(headerMark) },
    { ...layout, names: [...layout.names!].reverse() }, { ...layout, width: 4 }, { ...layout, names: undefined, header: false }]) {
    assert.equal(whose(store, statement(), changed).to, "new");
  }
  assert.equal(whose(store, statement({ parser: "ofx" }), layout).to, "new");
  assert.equal(whose(store, statement()).to, "new");
});

test("two matches are ambiguous, by number or by layout; closed accounts never match", async () => {
  for (const byNumber of [false, true]) {
    const store = await empty();
    const over = { institution: "Maple", last4: "1234", layout };
    add(store, 1, over);
    add(store, 2, over);
    const file = statement(byNumber ? { institution: "Maple", account: { currency: "CAD", last4: "1234" } } : {});
    assert.equal(whose(store, file, layout).to, "new");
    store.change(idOf(2), { closed: true });
    assert.equal(whose(store, file, layout).to, "existing");
    store.change(idOf(1), { closed: true });
    assert.equal(whose(store, file, layout).to, "new");
  }
});

test("new accounts get OFX kind and currency from the file, regardless of the default hints", async () => {
  const store = await empty();
  const checking = read(readFile(bytesOf(bankV1({ currency: "USD" })), hints)).statements[0]!;
  assert.deepEqual([fresh(store, checking).kind, fresh(store, checking).currency], ["chequing", "USD"]);
  const savings = read(readFile(bytesOf(bankV1().replace("<ACCTTYPE>CHECKING", "<ACCTTYPE>SAVINGS")), hints)).statements[0]!;
  assert.equal(fresh(store, savings).kind, "savings");
  const credit = read(readFile(bytesOf(cardV2()), hints)).statements[0]!;
  assert.equal(fresh(store, credit).kind, "credit");
});

test("card PDF kind is stated by the PDF itself", async () => {
  // Positioned text uses the same parser as PDF.js pages, with no kind hint supplied.
  const parsed = readPdfStatement([CARD_SUMMARY, CARD_TABLE].map((runs) => ({ width: 612, height: 792,
    runs: runs.map((run) => ({ ...run, w: width(run.text, run.size ?? 9), h: run.size ?? 9 })) })));
  assert.ok(parsed.ok);
  if (parsed.ok) assert.equal(fresh(await empty(), parsed.statements[0]!).kind, "credit");
});

test("CSV kinds: payments in either language, thanked payments, card-number column and dominant purchases", () => {
  for (const description of ["PAYMENT RECEIVED", "PAIEMENT REÇU", "THANK YOU", "MERCI", "还款"]) {
    assert.equal(kindOfCsv(statement({ lines: [{ posted: "2026-10-01", amount: 500, description }] })), "credit", description);
  }
  assert.equal(kindOfCsv(statement(), { delimiter: ",", width: 4, names: ["Date", "Description", "Amount", "Card Number"], rows: [] }), "credit");
  const lines = Array.from({ length: 8 }, () => ({ posted: "2026-10-01", description: "MAPLE SHOP", amount: -500 }));
  assert.equal(kindOfCsv(statement({ lines: [...lines, { posted: "2026-10-02", description: "REFUND", amount: 500 }] })), "credit");
  assert.equal(kindOfCsv(statement({ lines: [...lines.map((line) => ({ ...line, amount: 500 })), { posted: "2026-10-02", description: "REFUND", amount: -500 }] })), "credit");
  assert.equal(kindOfCsv(statement({ lines: [...lines, { posted: "2026-10-02", description: "PAYROLL", amount: 250000 }] })), "chequing");
  assert.equal(kindOfCsv(statement()), "chequing");
  assert.equal(kindOfCsv(statement({ account: { currency: "CAD", kind: "savings" } })), "savings");
});

test("file-first CSV inference re-reads signs and balances; uncertain signs still ask about data", async () => {
  const store = await empty();
  const card = read(readFile(bytesOf("Date,Description,Amount\n2026-10-01,MAPLE SHOP,5.00\n2026-10-02,PAYMENT THANK YOU,-5.00\n"), hints));
  assert.deepEqual(card.statements[0]!.lines.map((line) => line.amount), [-500, 500]);
  assert.equal(fresh(store, card.statements[0]!).kind, "credit");
  const column = read(readFile(bytesOf("Date,Description,Amount,Card Number\n2026-10-01,MAPLE SHOP,5.00,4500123456789012\n2026-10-02,MAPLE SHOP,6.00,4500123456789012\n"), hints));
  assert.equal(fresh(store, column.statements[0]!).kind, "credit");
  assert.ok(column.statements[0]!.warnings.includes("sign-guessed"));
  assert.ok(column.statements[0]!.lines.every((line) => line.amount < 0));
  const manuallyRead = read(reread(column.text!, { ...column.layout!, amount: { kind: "signed", columns: [{ column: 2 }], out: "minus" } }, hints));
  assert.equal(manuallyRead.statements[0]!.account.kind, "credit");
  assert.ok(manuallyRead.statements[0]!.lines.every((line) => line.amount > 0), "explicit signs survive kind inference");
  const bank = read(readFile(bytesOf("Date,Description,Amount\n2026-10-01,PAYROLL,2500.00\n2026-10-02,MAPLE SHOP,-5.00\n"), hints));
  assert.equal(fresh(store, bank.statements[0]!).kind, "chequing");
  assert.deepEqual(bank.statements[0]!.lines.map((line) => line.amount), [250000, -500]);
  const balances = read(readFile(bytesOf("Date,Description,Amount,Balance\n2026-10-01,MAPLE SHOP,5.00,105.00\n2026-10-02,PAYMENT THANK YOU,-5.00,100.00\n"), hints));
  assert.deepEqual([balances.statements[0]!.opening, balances.statements[0]!.closing], [-10000, -10000]);
  assert.deepEqual(balances.statements[0]!.lines.map((line) => line.amount), [-500, 500]);
});

test("names include institution and number when present; defaults and collisions get a unique number", async () => {
  const store = await empty();
  const file = statement({ institution: "RBC", account: { kind: "credit", currency: "USD", last4: "1234" } });
  assert.deepEqual(fresh(store, file), { name: "RBC credit card ·1234", kind: "credit", currency: "USD", institution: "RBC", last4: "1234" });
  add(store, 1, { name: "RBC credit card ·1234", closed: true });
  assert.equal(fresh(store, file).name, "RBC credit card ·1234 1");
  assert.equal(fresh(store, { ...file, institution: undefined }).name, "Credit card ·1234");
  assert.equal(fresh(store, { ...file, account: { currency: "CAD", kind: "credit" } }).name, "RBC credit card");
  const bare = statement({ account: { currency: "", kind: "credit" } });
  assert.deepEqual(fresh(store, bare), { name: "Credit card 1", kind: "credit", currency: "CAD" });
  add(store, 2, { name: "Credit card 1" });
  add(store, 3, { name: "Credit card 2" });
  assert.equal(fresh(store, bare).name, "Credit card 3");
});

test("a suggestion writes nothing; the existing save creates account and lines together and keeps its layout", async () => {
  const store = await empty();
  const file = statement({ institution: "Maple", account: { currency: "CAD", kind: "credit", last4: "1234" } });
  const account = fresh(store, file);
  assert.equal(accounts(store).length, 0);
  const shown = preview(store, file, "");
  const saved = save(store, shown, { account, layout });
  assert.ok(saved.ok);
  assert.equal(accounts(store).length, 1);
  assert.equal(txns(store).length, 1);
  assert.equal(whose(store, file).to, "existing");
  if (saved.ok) assert.deepEqual(store.get(saved.account)?.layout, layout);
});

test("a file that names a number and no bank goes to the account it made before: one card stays one card", async () => {
  // (the owner's vault, December 2026: each statement of one card had become a card of its own, "·7394", "·7394 1", …)
  const store = await empty();
  const file = (posted: string, over: Partial<ParsedStatement> = {}) => statement({ account: { currency: "CAD", kind: "credit", last4: "7394" },
    lines: [{ posted, description: "MAPLE GROCER", amount: -500 }], ...over });
  const made = fresh(store, file("2026-09-03"));
  assert.equal(made.name, "Credit card ·7394");
  const saved = save(store, preview(store, file("2026-09-03"), ""), { account: made });
  assert.ok(saved.ok);
  if (!saved.ok) return;
  for (const next of [file("2026-10-03"), file("2026-11-03", { parser: "pdf" }), file("2026-11-03", { account: { currency: "CAD", last4: "7394" } })]) {
    const found = whose(store, next, layout);
    assert.equal(found.to, "existing");
    if (found.to === "existing") assert.deepEqual([found.account.id, found.because], [saved.account, "number"]);
  }
  assert.equal(accounts(store).length, 1);
  // a file that names a bank, where the account names none: the number still finds it
  assert.equal(whose(store, file("2026-10-03", { institution: "Maple Bank" })).to, "existing");
  // another kind or another currency under the same four digits is another account
  assert.equal(whose(store, file("2026-10-03", { account: { currency: "CAD", kind: "chequing", last4: "7394" } })).to, "new");
  assert.equal(whose(store, file("2026-10-03", { account: { currency: "USD", kind: "credit", last4: "7394" } })).to, "new");
  // once the account names its bank, a file from another bank is not it; a file that names none still is
  assert.ok(store.change(saved.account, { institution: "Cedar Bank" }).ok);
  assert.equal(whose(store, file("2026-10-03", { institution: "Maple Bank" })).to, "new");
  assert.equal(whose(store, file("2026-10-03", { institution: "CEDAR BANK" })).to, "existing");
  assert.equal(whose(store, file("2026-10-03")).to, "existing");
});
