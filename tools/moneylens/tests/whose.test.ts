// Every account and file here is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { headerMark } from "../src/core/marks";
import type { Account, CsvLayout, ParsedStatement } from "../src/core/model";
import { readPdfStatement } from "../src/core/pdfstatement";
import { readFile, reread, type Reading } from "../src/app/importing";
import { accounts, BOOK, imports, txns } from "../src/app/ledger";
import { preview, save } from "../src/app/incoming";
import { removeImport } from "../src/app/transactions";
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

/** A statement of a month, with the balances it opens and closes on, in cents. */
const monthOf = (from: string, to: string, opening: number, closing: number, over: Partial<ParsedStatement> = {}): ParsedStatement => statement({ parser: "pdf", from, to, opening, closing,
  account: { currency: "CAD", kind: "chequing" }, lines: [{ posted: from, description: "MAPLE GROCER", amount: closing - opening }], ...over });
const OCTOBER = monthOf("2026-10-01", "2026-10-31", 320_456, 391_234);
/** A vault with one account, made from October's statement. */
const withOctober = async (file: ParsedStatement = OCTOBER) => {
  const store = await empty(), saved = save(store, preview(store, file, ""), { account: { name: "Everyday", kind: "chequing" } });
  assert.ok(saved.ok);
  return { store, id: saved.ok ? saved.account : "", importId: saved.ok ? saved.importId! : "" };
};
const byBalance = (store: Store, file: ParsedStatement, layoutOf?: CsvLayout) => { const found = whose(store, file, layoutOf); return found.to === "existing" ? [found.account.id, found.because] : found.because; };

test("a statement that names no number is the account's whose last one it carries on from, or leads up to, or is once more", async () => {
  const { store, id } = await withOctober();
  assert.equal(accounts(store)[0]!.last4, undefined);
  assert.deepEqual(byBalance(store, monthOf("2026-11-01", "2026-11-30", 391_234, 402_000)), [id, "balance"]);
  assert.deepEqual(byBalance(store, monthOf("2026-10-31", "2026-11-30", 391_234, 402_000)), [id, "balance"], "a period can begin on the day the last one ended");
  assert.deepEqual(byBalance(store, monthOf("2026-09-01", "2026-09-30", 300_000, 320_456)), [id, "balance"], "an older one brought in later");
  assert.deepEqual(byBalance(store, OCTOBER), [id, "balance"], "the same one again");
  // (what a file does not say of its kind is no hindrance)
  assert.deepEqual(byBalance(store, monthOf("2026-11-01", "2026-11-30", 391_234, 402_000, { account: { currency: "CAD" } })), [id, "balance"]);
  // one that names no period begins with its first line, which can come some days into the month
  assert.deepEqual(byBalance(store, { ...monthOf("2026-11-01", "2026-11-30", 391_234, 402_000), from: undefined, to: undefined, lines: [{ posted: "2026-11-12", description: "MAPLE GROCER", amount: 10_766 }] }), [id, "balance"]);
});

test("a balance tells nothing where it is off by a cent, nothing at all, too long after, of another kind or currency, or the same in two accounts", async () => {
  const { store } = await withOctober();
  const november = (opening: number, over: Partial<ParsedStatement> = {}) => monthOf("2026-11-01", "2026-11-30", opening, 402_000, over);
  assert.equal(byBalance(store, november(391_235)), "unsure");
  assert.equal(byBalance(store, monthOf("2026-12-01", "2026-12-31", 391_234, 402_000)), "unsure", "November is missing: it may be chance");
  assert.equal(byBalance(store, november(391_234, { account: { currency: "CAD", kind: "credit" } })), "file");
  assert.equal(byBalance(store, november(391_234, { account: { currency: "USD", kind: "chequing" } })), "file");
  const twin = save(store, preview(store, monthOf("2026-10-01", "2026-10-31", 100, 391_234), ""), { account: { name: "Another", kind: "chequing" } });
  assert.ok(twin.ok);
  assert.equal(byBalance(store, november(391_234)), "unsure");
  // (many an account closes on nothing, and two savings accounts can both hold 1,000.00)
  for (const round of [0, 100_000, 25_000]) {
    const { store: bare } = await withOctober(monthOf("2026-10-01", "2026-10-31", 5_000, round));
    assert.equal(byBalance(bare, monthOf("2026-11-01", "2026-11-30", round, 7_000)), "unsure", String(round));
    assert.equal(byBalance(bare, monthOf("2026-10-01", "2026-10-31", 5_000, round)), "unsure", `${round}, once more`);
  }
});

test("the same number and the other kind of bank account: made so on a guess, or a member's second account; its balance says which, or the person, once", async () => {
  const store = await empty(), account = add(store, 1, { kind: "chequing", last4: "4567", name: "Rainy day" });
  const savings = (from: string, to: string, opening: number, closing: number) => monthOf(from, to, opening, closing, { account: { currency: "CAD", kind: "savings", last4: "4567" } });
  const asked = whose(store, savings("2026-10-01", "2026-10-31", 11_111, 22_222));
  assert.deepEqual([asked.because, asked.to === "new" && asked.maybe?.map((one) => one.id), asked.to === "new" && asked.account.kind], ["unsure", [account.id], "savings"]);
  // (said to be the same: it is known from then on, a month left out too)
  const shown = preview(store, savings("2026-10-01", "2026-10-31", 11_111, 22_222), account.id), saved = save(store, shown, { account: account.id });
  assert.ok(saved.ok);
  assert.equal(imports(store)[0]!.number, "4567");
  assert.deepEqual(byBalance(store, savings("2026-12-01", "2026-12-31", 3, 4)), [account.id, "number"]);
  assert.ok(removeImport(store, saved.ok ? saved.importId! : "").ok);
  // an account of its own kind comes first, and a card with the same four digits is never it
  add(store, 2, { kind: "credit", last4: "4567" });
  const own = add(store, 3, { kind: "savings", last4: "4567" });
  assert.deepEqual(byBalance(store, savings("2026-12-01", "2026-12-31", 3, 4)), [own.id, "number"]);
  assert.deepEqual(byBalance(store, statement({ parser: "pdf", account: { currency: "CAD", kind: "chequing", last4: "4567" } })), [account.id, "number"]);
  // where it carries on from the account's last balance nothing is asked, with its number or with none
  const { store: other, id } = await withOctober({ ...OCTOBER, account: { ...OCTOBER.account, last4: "4567" } });
  assert.deepEqual(byBalance(other, savings("2026-11-01", "2026-11-30", 391_234, 402_000)), [id, "balance"]);
  assert.deepEqual(byBalance(other, monthOf("2026-11-01", "2026-11-30", 391_234, 402_000, { account: { currency: "CAD", kind: "savings" } })), [id, "balance"]);
});

test("a new number with the old balance is a card replaced: said, and from then on known, until its import is undone", async () => {
  const store = await empty();
  const card = (from: string, to: string, opening: number, closing: number, last4: string) => monthOf(from, to, opening, closing, { account: { currency: "CAD", kind: "credit", last4 } });
  const first = save(store, preview(store, card("2026-09-15", "2026-10-14", -20_000, -54_321, "1234"), ""), { account: { name: "Maple card", kind: "credit" } });
  assert.ok(first.ok);
  const november = card("2026-10-15", "2026-11-14", -54_321, -61_000, "9876"), december = card("2026-11-15", "2026-12-14", -7_000, -8_000, "9876");
  const asked = whose(store, november);
  assert.deepEqual([asked.because, asked.to === "new" && asked.maybe?.map((account) => account.id), asked.to === "new" && asked.account.last4], ["renewed", [first.ok && first.account], "9876"], "asked, and a card of its own unless they say so");
  assert.equal(byBalance(store, december), "file", "with neither its number nor its balance known it is a card of its own");
  const second = save(store, preview(store, november, first.ok ? first.account : ""), { account: first.ok ? first.account : "" });
  assert.ok(second.ok);
  assert.deepEqual(imports(store).map((one) => one.number), [undefined, "9876"], "kept with the import, and only where the account does not go by it");
  assert.equal(accounts(store)[0]!.last4, "1234");
  assert.deepEqual(byBalance(store, december), [first.ok && first.account, "number"]);
  assert.deepEqual(byBalance(store, card("2026-11-15", "2026-12-14", -7_000, -8_000, "1234")), [first.ok && first.account, "number"], "the old number too");
  // an account that has the number for its own comes before one a file with it was put into
  add(store, 7, { kind: "credit", last4: "9876" });
  assert.deepEqual(byBalance(store, december), [idOf(7), "number"]);
  store.change(idOf(7), { closed: true });
  assert.ok(removeImport(store, second.ok ? second.importId! : "").ok);
  assert.equal(byBalance(store, december), "file");
});

test("a bank account's number read for the first time: its balance finds the account kept without one; else it is asked, with that account at hand", async () => {
  const { store, id } = await withOctober();
  const numbered = { currency: "CAD", kind: "chequing", last4: "4567" } as const;
  assert.deepEqual(byBalance(store, monthOf("2026-11-01", "2026-11-30", 391_234, 402_000, { account: numbered })), [id, "balance"]);
  const later = monthOf("2026-12-01", "2026-12-31", 402_000, 410_000, { account: numbered }), found = whose(store, later);
  assert.ok(found.to === "new" && found.because === "unsure");
  assert.deepEqual(found.to === "new" && found.maybe?.map((account) => account.id), [id]);
  // (put into it by the person, it is known by its number from then on)
  assert.ok(save(store, preview(store, later, id), { account: id }).ok);
  assert.deepEqual(byBalance(store, monthOf("2027-02-01", "2027-02-28", 1, 2, { account: numbered })), [id, "number"]);
  // a second account of the bank's, with a number of its own, is a new one, and nothing is asked
  assert.equal(byBalance(store, monthOf("2027-02-01", "2027-02-28", 1, 2, { account: { ...numbered, last4: "8901" } })), "file");
  // a card's new number is a new card, whatever cards were kept without one
  add(store, 8, { kind: "credit" });
  assert.equal(byBalance(store, statement({ parser: "pdf", account: { currency: "CAD", kind: "credit", last4: "1111" } })), "file");
  assert.equal(byBalance(store, statement({ parser: "pdf", account: { currency: "CAD", kind: "credit" } })), "unsure", "and one that names none is asked");
});

test("two accounts whose files are laid out alike: the balance says which of them a file is of, and no other", async () => {
  const store = await empty();
  const csv = (from: string, to: string, opening: number, closing: number) => ({ ...monthOf(from, to, opening, closing, { account: { currency: "CAD" } }), parser: "csv" as const });
  const [first, second] = ["Everyday", "Rainy day"].map((name, n) => save(store, preview(store, csv("2026-10-01", "2026-10-31", 100, n ? 777_123 : 888_123), ""), { account: { name, kind: "chequing" }, layout }));
  assert.ok(first?.ok && second?.ok);
  add(store, 9, { name: "Elsewhere" });
  assert.deepEqual(byBalance(store, csv("2026-11-01", "2026-11-30", 777_123, 5), layout), [second?.ok && second.account, "balance"]);
  assert.deepEqual(byBalance(store, csv("2026-11-01", "2026-11-30", 888_123, 5), layout), [first?.ok && first.account, "balance"]);
  const neither = whose(store, csv("2026-11-01", "2026-11-30", 999_123, 5), layout);
  assert.equal(neither.because, "guess", "what kind a CSV's account is comes first of what there is to look at");
  assert.deepEqual(neither.to === "new" && neither.maybe?.map((account) => account.name).sort(), ["Everyday", "Rainy day"]);
});
