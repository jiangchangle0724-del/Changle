// What kind of merchant the bank itself says a line's is (src/core/trade.ts): read from the exports and statements that
// print it, filed by where it leaves no doubt, and filled in for lines saved before it was read. The trades are the card
// networks' and the banks' own words for them; every shop, number and amount is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { isPlain, nothingNew, ready, saveTogether, type FoundItem, type Target } from "../src/app/batch";
import { DICTIONARY } from "../src/app/dictionary";
import { readFile, type Reading } from "../src/app/importing";
import { accounts, bookOf, imports, preview, save, txns } from "../src/app/ledger";
import { choose } from "../src/app/transactions";
import { suggest } from "../src/app/suggest";
import { whose } from "../src/app/whose";
import { readCsvAs } from "../src/core/anycsv";
import { CATEGORIES, classify, type Book } from "../src/core/classify";
import type { CsvLayout, ParsedStatement } from "../src/core/model";
import { readPdfStatement } from "../src/core/pdfstatement";
import { maybeTrade, tradeOf } from "../src/core/trade";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { headed } from "./pdflayouts";
import { bytesOf } from "./samples";
import { testVault } from "./vaulthelp";

const today = "2026-12-28", book: Book = { categories: CATEGORIES, rules: [], aliases: [], dictionary: DICTIONARY };
const again = async (text: string, as: { kind: "chequing" | "savings" | "credit"; currency: string; layout?: CsvLayout }): Promise<Reading> => readFile(bytesOf(text), { ...as, today });
const whoseIs = (store: Store) => (statement: ParsedStatement, layout?: CsvLayout): Target => {
  const found = whose(store, statement, layout);
  return found.to === "existing" ? { held: found.account, because: found.because } : { fresh: found.account, because: found.because };
};
const reading = (text: string): Reading & { is: "read" } => {
  const read = readFile(bytesOf(text), { currency: "CAD", today });
  assert.equal(read.is, "read");
  return read as Reading & { is: "read" };
};

test("a trade is the category it plainly is; one that covers two is only a guess; one that says nothing, neither", () => {
  for (const [category, trades] of Object.entries({
    groceries: ["Grocery Stores, Supermarkets", "Bakeries", "Miscellaneous Food Stores - Convenience Stores and Specialty Markets", "Candy, Nut, and Confectionery Stores", "Freezer and Locker Meat Provisioners", "Wholesale Clubs", "Grocery", "Épiceries et supermarchés"],
    dining: ["Eating Places, Restaurants", "Fast Food Restaurants", "Drinking Places (Alcoholic Beverages), Bars, Taverns", "Restaurants", "Dining"],
    transport: ["Service Stations (with or without ancillary services)", "Automated Fuel Dispensers", "Taxicabs and Limousines", "Local/Suburban Commuter Passenger Transportation", "Automobile Parking Lots and Garages", "Toll and Bridge Fees", "Gas/Automotive", "Car Washes", "Public Transportation and Parking"],
    travel: ["Hotels, Motels, Resorts", "Airlines, Air Carriers", "Travel Agencies and Tour Operations", "Car Rental Agencies", "Hotel-Motel", "Airfare", "Lodging"],
    utilities: ["Utilities - Electric, Gas, Water and Sanitary", "Telecommunication Services", "Cable, Satellite and Other Pay Television and Radio Services", "Phone/Cable"],
    health: ["Drug Stores and Pharmacies", "Doctors and Physicians (not elsewhere classified)", "Dentists and Orthodontists", "Opticians, Optical Goods, and Eyeglasses", "Health Care"],
    shopping: ["Department Stores", "Family Clothing Stores", "Stationery Stores, Office and School Supply Stores", "Home Supply Warehouse Stores", "Sporting Goods Stores", "Furniture, Home Furnishings, and Equipment Stores", "Merchandise"],
    entertainment: ["Motion Picture Theaters", "Bowling Alleys", "Membership Clubs (Sports, Recreation, Athletic), Country Clubs, and Private Golf Courses", "Tourist Attractions and Exhibits", "Entertainment"],
    education: ["Elementary and Secondary Schools", "Colleges, Universities, Professional Schools, and Junior Colleges"], subscriptions: ["Digital Goods: Media, Books, Movies, Music", "Direct Marketing - Continuity/Subscription Merchants"],
    insurance: ["Insurance Sales, Underwriting, and Premiums"], gifts: ["Charitable and Social Service Organizations", "Florists"], family: ["Child Care Services"], taxes: ["Tax Payments"],
  })) for (const trade of trades) assert.deepEqual([tradeOf(trade), maybeTrade(trade)], [category, null], trade);
  for (const [trade, category] of [["Retail and Grocery", "groceries"], ["Hotel, Entertainment and Recreation", "entertainment"], ["Health & Fitness", "health"], ["Food & Dining", "dining"], ["Recurring Bill Payments", "subscriptions"]] as const) assert.deepEqual([tradeOf(trade), maybeTrade(trade)], [null, category], trade);
  for (const trade of ["Other", "Payment Service Provider", "Professional and Financial Services", "Business Services (not elsewhere classified)", "Miscellaneous and Specialty Retail Shops", "Foreign Currency Transactions", "Payment/Credit", "Veterinary Services", "", "constructor"]) assert.deepEqual([tradeOf(trade), maybeTrade(trade)], [null, null], trade);
  for (const category of new Set(["Restaurants", "Groceries", "Travel"].map(tradeOf))) assert.ok(CATEGORIES.some((c) => c.id === category));
});

const HEAD = "Date,Posted Date,Reference Number,Activity Type,Card Number,Merchant Category Description,Merchant Name,Merchant City,Amount";
const row = (day: string, n: number, trade: string, who: string, amount: string): string => `${day},${day},"""55134420000000000${n}""",TRANS,************1234,${trade},${who},VANCOUVER,${amount}`;
const TRADED = `${HEAD}\n${row("2026-12-01", 1, '"Grocery Stores, Supermarkets"', "PEARBELL CORNER", "$12.34")}\n${row("2026-12-03", 2, "Fast Food Restaurants", "DUSKFOG", "$6.25")}\n${row("2026-12-04", 3, "Payment Service Provider", "HOLLYHOCK", "$31.00")}\n${row("2026-12-05", 4, "Department Stores", "TIM HORTONS #12", "$4.50")}\n${row("2026-12-09", 5, "", '"PAYMENT, THANK YOU"', "-$200.00")}\n`;

test("it is read from the column that has it, whatever that is called, from a memo of rewards, and from a statement's own column", () => {
  assert.deepEqual(reading(TRADED).statements[0]!.lines.map((l) => [l.description, l.trade, l.memo]), [["PEARBELL CORNER", "Grocery Stores, Supermarkets", undefined], ["DUSKFOG", "Fast Food Restaurants", undefined], ["HOLLYHOCK", "Payment Service Provider", undefined], ["TIM HORTONS #12", "Department Stores", undefined], ["PAYMENT, THANK YOU", undefined, undefined]]);
  for (const name of ["Category", "Spend Category", "Merchant Category", "Transaction category", "Expense Category", "Catégorie"]) {
    const text = `Transaction Date,Posted Date,Description,${name},Debit,Credit\n2026-12-01,2026-12-02,PEARBELL CORNER,Groceries,12.34,\n2026-12-03,2026-12-04,DUSKFOG,Dining,6.25,\n2026-12-09,2026-12-10,PAYMENT - THANK YOU,Payment/Credit,,200.00\n`;
    assert.deepEqual(reading(text).statements[0]!.lines.map((l) => [l.description, l.trade, l.memo]), [["PEARBELL CORNER", "Groceries", undefined], ["DUSKFOG", "Dining", undefined], ["PAYMENT - THANK YOU", "Payment/Credit", undefined]], name);
  }
  const memo = "Transaction date,Transaction,Name,Memo,Amount\n12/1/2026,DEBIT,PEARBELL CORNER VANCOUVER BC,Rewards earned: 0.25 ~ Category: Grocery,-12.34\n12/3/2026,DEBIT,DUSKFOG VANCOUVER BC,Rewards earned: 0.06 ~ Category: Restaurant,-6.25\n12/9/2026,CREDIT,PAYMENT - THANK YOU,,200.00\n";
  assert.deepEqual(reading(memo).statements[0]!.lines.map((l) => l.trade), ["Grocery", "Restaurant", undefined]);
  const pdf = readPdfStatement(headed(), { currency: "CAD" });
  assert.ok(pdf.ok);
  assert.deepEqual(pdf.statements[0]!.lines.map((l) => l.trade), ["Retail and Grocery", "Retail and Grocery", undefined, "Retail and Grocery", "Retail and Grocery", "Retail and Grocery", "Retail and Grocery"]);
});

test("a layout kept before it was read still finds it by its name, and one a person made of other columns is left alone", () => {
  const { layout, text } = reading(TRADED);
  assert.equal(layout!.trade, 5);
  const { trade: _trade, ...before } = layout!;
  const read = readCsvAs(text!, before, { kind: "credit", currency: "CAD", today });
  assert.ok(read.ok);
  assert.deepEqual([read.layout.trade, read.statements[0]!.lines[1]!.trade], [5, "Fast Food Restaurants"]);
  const worded = readCsvAs(text!, { ...before, description: [6, 5] }, { kind: "credit", currency: "CAD", today });
  assert.ok(worded.ok);
  assert.deepEqual([worded.layout.trade, worded.statements[0]!.lines[1]!.memo, worded.statements[0]!.lines[1]!.trade], [undefined, "Fast Food Restaurants", undefined]);
});

test("it files a line the dictionary does not know, after everything the person said; where it covers two, it is offered", async () => {
  const line = (description: string, trade: string, more = {}) => ({ account: "a", amount: -1234, description, trade, ...more });
  assert.deepEqual(classify(line("PEARBELL CORNER", "Grocery Stores, Supermarkets"), book), { category: "groceries", source: "kind", by: "Grocery Stores, Supermarkets" });
  // (what a merchant is known for before what its terminal was set up as)
  assert.deepEqual([classify(line("TIM HORTONS #12", "Department Stores"), book)].map((c) => [c.category, c.source]), [["dining", "dictionary"]]);
  assert.equal(classify(line("PEARBELL CORNER", "Grocery Stores, Supermarkets"), { ...book, rules: [{ id: "r", text: "PEARBELL", category: "family" }] }).category, "family");
  assert.equal(classify(line("PEARBELL CORNER", "Grocery Stores, Supermarkets", { category: "gifts" }), book).category, "gifts");
  assert.equal(classify(line("PEARBELL CORNER", "Grocery Stores, Supermarkets"), { ...book, categories: CATEGORIES.filter((c) => c.id !== "groceries") }).category, null);
  assert.equal(classify(line("PEARBELL CORNER", "Retail and Grocery"), book).category, null);
  const store = await Store.open(await testVault(), new MemoryCache()), { statements, layout } = reading(TRADED);
  assert.ok(save(store, preview(store, statements[0]!, ""), { account: { name: "Card", kind: "credit" }, layout: layout! }).ok);
  const some = txns(store).find((t) => t.description === "HOLLYHOCK")!;
  assert.deepEqual(suggest({ ...some, trade: "Retail and Grocery" }, store).map((g) => [g.category, g.by, g.confidence]), [["groceries", "Retail and Grocery", "maybe"]]);
  assert.deepEqual(suggest(some, store), []);
});

/** The lines as they were saved before: the same file, read without it. */
async function savedBefore(): Promise<Store> {
  const store = await Store.open(await testVault(), new MemoryCache()), { statements, layout } = reading(TRADED), { trade: _trade, ...before } = layout!;
  const bare: ParsedStatement = { ...statements[0]!, lines: statements[0]!.lines.map(({ trade: _, ...line }) => line) };
  assert.ok(save(store, preview(store, bare, ""), { account: { name: "Card", kind: "credit" }, layout: before }).ok);
  return store;
}

test("brought in again, a file saved before fills in what was not read then, and files those lines; once", async () => {
  const store = await savedBefore(), card = accounts(store)[0]!.id, { statements } = reading(TRADED);
  const filed = (): (string | null)[] => ["PEARBELL CORNER", "DUSKFOG", "HOLLYHOCK", "TIM HORTONS #12"].map((who) => classify(txns(store).find((t) => t.description === who)!, bookOf(store)).category);
  assert.deepEqual(filed(), [null, null, null, "dining"]);
  // one the person has filed is theirs, and nothing is written on it
  assert.ok(choose(store, txns(store).find((t) => t.description === "DUSKFOG")!.id, "family").ok);
  const shown = preview(store, statements[0]!, card);
  assert.deepEqual([shown.counts, shown.fills.map((f) => f.trade)], [{ fresh: 0, exact: 5, likely: 0 }, ["Grocery Stores, Supermarkets"]]);
  const lines = txns(store).length, before = imports(store).length;
  assert.deepEqual(save(store, shown, { account: card }), { ok: true, account: card, added: 0, skipped: 5, filled: 1 });
  assert.deepEqual([filed(), txns(store).length, imports(store).length], [["groceries", "family", null, "dining"], lines, before], "no line and no import is added");
  const after = preview(store, statements[0]!, card);
  assert.deepEqual([after.fills, save(store, after, { account: card })], [[], { ok: false, why: "nothing-new" }]);
});

test("among several files it goes in with the rest at one press; new lines beside it are saved as ever", async () => {
  const store = await savedBefore(), january = TRADED.replaceAll("2026-12", "2026-11").replaceAll("5513442", "5513443");
  const items: FoundItem[] = [];
  for (const text of [TRADED, january, `${TRADED}${row("2026-12-10", 6, "Bakeries", "BELLFERN", "$8.00")}\n`]) {
    const read = reading(text);
    items.push({ key: items.length, at: "found", ...(await ready(store, { from: "csv", statement: read.statements[0]!, layout: read.layout!, text: read.text! }, whoseIs(store), again)) });
  }
  assert.deepEqual(items.map((item) => [isPlain(item), nothingNew(item), item.shown.counts.fresh, item.shown.fills.length]), [[true, false, 0, 2], [true, false, 5, 0], [true, false, 1, 2]]);
  const now = await saveTogether(store, items, whoseIs(store), again, () => true);
  assert.deepEqual(now.items.map((item) => (item.at === "saved" ? [item.added, item.filled] : item.at)).slice(0, 2), [[0, 2], [5, 0]]);
  assert.ok(txns(store).every((t) => t.description === "HOLLYHOCK" || t.description.startsWith("PAYMENT") || classify(t, bookOf(store)).category !== null));
});
