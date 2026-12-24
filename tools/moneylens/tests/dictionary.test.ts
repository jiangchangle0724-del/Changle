// Synthetic statement wording only; the dictionary never needs a lookup or an AI suggestion.
import assert from "node:assert/strict";
import test from "node:test";
import { DICTIONARY } from "../src/app/dictionary";
import { BOOK, bookOf, preview, txns } from "../src/app/ledger";
import { CATEGORIES, classify, previewRule, type Book, type Classifiable } from "../src/core/classify";
import { fold } from "../src/core/text";
import { choose, makeRule, offerRule, shownOf, takeBack } from "../src/app/transactions";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const book: Book = { categories: CATEGORIES, rules: [], aliases: [], dictionary: DICTIONARY };
const txn = (description: string, more: Partial<Classifiable> = {}): Classifiable => ({ account: idOf(1), amount: -1234, description, ...more });

test("400–1100 distinct, sufficiently specific phrases in built-in expense or income categories", () => {
  assert.ok(DICTIONARY.length >= 400 && DICTIONARY.length <= 1100);
  const allowed = new Set([
    "housing", "utilities", "groceries", "dining", "transport", "shopping", "health", "entertainment",
    "subscriptions", "travel", "education", "family", "gifts", "insurance", "fees", "taxes", "other",
    "pay", "benefits", "interest", "other-income",
  ]);
  const phrases = new Set<string>();
  for (const entry of DICTIONARY) {
    assert.ok(allowed.has(entry.category), entry.phrase);
    assert.ok(CATEGORIES.some((c) => c.id === entry.category && c.kind !== "transfer"), entry.phrase);
    const phrase = fold(entry.phrase);
    assert.ok(phrase.replace(/ /g, "").length >= 4, entry.phrase);
    assert.ok(entry.name.trim(), entry.phrase);
    assert.ok(!phrases.has(phrase), `duplicate folded phrase: ${phrase}`);
    phrases.add(phrase);
  }
});

test("every entry files its own statement line and identifies the exact deciding phrase", () => {
  for (const entry of DICTIONARY) {
    const description = `POS PURCHASE ${entry.phrase.toLowerCase()} #987 VANCOUVER BC`;
    assert.deepEqual(classify(txn(description), book), {
      category: entry.category, source: "dictionary", by: fold(entry.phrase), merchant: entry.name,
    }, entry.phrase);
    // Removing this very entry must lose its provenance: each data rule has an effective test.
    const without = { ...book, dictionary: DICTIONARY.filter((other) => other !== entry) };
    assert.notEqual(classify(txn(description), without).by, fold(entry.phrase), entry.phrase);
  }
});

test("whole-word overlaps have a strictly longer winner, independent of dictionary order", () => {
  for (const shorter of DICTIONARY) for (const longer of DICTIONARY) {
    if (shorter === longer || !(` ${fold(longer.phrase)} `).includes(` ${fold(shorter.phrase)} `)) continue;
    assert.ok(fold(longer.phrase).length > fold(shorter.phrase).length, `${shorter.phrase} / ${longer.phrase}`);
    const expected = { category: longer.category, source: "dictionary", by: fold(longer.phrase), merchant: longer.name };
    assert.deepEqual(classify(txn(longer.phrase), { ...book, dictionary: [shorter, longer] }), expected);
    assert.deepEqual(classify(txn(longer.phrase), { ...book, dictionary: [longer, shorter] }), expected);
  }
});

const statements: readonly [string, string, string | undefined][] = [
  ["POS PURCHASE SAVE ON FOODS #987 VANCOUVER BC", "groceries", "Save-On-Foods"],
  ["VISA SAVE-ON-FOODS #411 BURNABY BC", "groceries", "Save-On-Foods"],
  ["IDP SAVEONFOODS 781 RICHMOND BC", "groceries", "Save-On-Foods"],
  ["POS REAL CANADIAN SUPERSTORE #456 VANCOUVER", "groceries", "Real Canadian Superstore"],
  ["NO FRILLS #811 COQUITLAM BC", "groceries", "No Frills"],
  ["T&T SUPERMARKET #125 RICHMOND BC", "groceries", "T&T Supermarket"],
  ["H MART 777 BURNABY BC", "groceries", "H Mart"],
  ["TIM HORTONS #1234 BURNABY", "dining", "Tim Hortons"],
  ["SQ *STARBUCKS 456 VANCOUVER BC", "dining", "Starbucks"],
  ["MCDONALD'S #4567 SURREY BC", "dining", "McDonald's"],
  ["UBER *EATS HELP.UBER.COM", "dining", "Uber Eats"],
  ["DD *DOORDASH COMETCAFE VANCOUVER", "dining", "DoorDash"],
  ["BCHYDRO PAP", "utilities", "BC Hydro"],
  ["PREAUTHORIZED FORTIS BC VANCOUVER", "utilities", "FortisBC"],
  ["ROGERS WIRELESS PAP TORONTO ON", "utilities", "Rogers"],
  ["SHAW CABLE PAD", "utilities", "Shaw"],
  ["JOEY RESTAURANTS BURRARD", "dining", "JOEY"],
  ["UBER *TRIP HELP.UBER.COM", "transport", "Uber"],
  ["COMPASS AUTOLOAD VANCOUVER BC", "transport", "Compass"],
  ["PETRO-CANADA #765 RICHMOND BC", "transport", "Petro-Canada"],
  ["SHELL #9876 VANCOUVER BC", "transport", "Shell"],
  ["COSTCO GAS #123 RICHMOND BC", "transport", "Costco Gas"],
  ["PAYBYPHONE PARKING VANCOUVER BC", "transport", "PayByPhone"],
  ["NETFLIX.COM 866-579-7172 CA", "subscriptions", "Netflix"],
  ["PAYPAL *SPOTIFY STOCKHOLM", "subscriptions", "Spotify"],
  ["APPLE.COM/BILL TORONTO ON", "subscriptions", "Apple Services"],
  ["AMAZON PRIME MEMBER CA", "subscriptions", "Amazon Prime"],
  ["OPENAI *CHATGPT SUBSCR SAN FRANCISCO", "subscriptions", "ChatGPT"],
  ["ANTHROPIC CLAUDE SUBSCRIPTION CA", "subscriptions", "Anthropic"],
  ["AMZN MKTP CA*X7Z9", "shopping", "Amazon"],
  ["LONDON DRUGS #456 VANCOUVER BC", "shopping", "London Drugs"],
  ["LONDON DRUGS PHARMACY #456 VANCOUVER BC", "health", "London Drugs Pharmacy"],
  ["SHOPPERS DRUG MART #987 BURNABY", "health", "Shoppers Drug Mart"],
  ["POS COMET DENTAL CLINIC VANCOUVER", "health", "Dental Clinic"],
  ["ICBC AUTOPLAN PAP", "insurance", "ICBC"],
  ["SUN LIFE PREMIUM PAP", "insurance", "Sun Life"],
  ["RECEIVER GENERAL TAX PAYMENT", "taxes", "Receiver General"],
  ["CRA PAYMENT ONLINE", "taxes", "Canada Revenue Agency"],
  ["AIR CANADA 014 INVENTED BOOKING", "travel", "Air Canada"],
  ["BOOKING.COM HOTEL VANCOUVER BC", "travel", "Booking.com"],
  ["INTEREST CHARGE", "fees", "Interest Charge"],
  ["MONTHLY FEE", "fees", "Monthly Fee"],
  ["SERVICE CHARGE", "fees", "Service Charge"],
  ["NSF FEE", "fees", "NSF Fee"],
  ["OVERDRAFT CHARGE", "fees", "Overdraft Fee"],
  ["OVERDRAFT", "fees", "Overdraft Fee"],
  ["ANNUAL FEE", "fees", "Annual Fee"],
  ["INTEREST PAID", "interest", "Interest Paid"],
  ["INTEREST EARNED", "interest", "Interest Earned"],
  ["PAYROLL DEP 98765", "pay", "Payroll"],
  ["DIRECT DEPOSIT PAY", "pay", "Direct Deposit Pay"],
  // (a kind of line, not a merchant: whoever it names is what it goes by)
  ["PAYROLL DEP ACME", "pay", undefined],
  ["DIRECT DEPOSIT PAY COMET CO", "pay", undefined],
  ["MORTGAGE PAYMENT COMET TRUST", "housing", undefined],
  ["CANADA CHILD BENEFIT EFT", "benefits", "Canada Child Benefit"],
  ["CANADA CCB DEP", "benefits", "Canada Child Benefit"],
  ["GST CREDIT CANADA", "benefits", "GST Credit"],
  ["CANADA EI EFT", "benefits", "Employment Insurance"],
  ["CANADA CPP EFT", "benefits", "Canada Pension Plan"],
  ["CANADA OAS EFT", "benefits", "Old Age Security"],
];
for (const [description, category, merchant] of statements) test(`statement: ${description}`, () => {
  const result = classify(txn(description, { amount: ["pay", "benefits", "interest"].includes(category) ? 1234 : -1234 }), book);
  assert.equal(result.category, category);
  assert.equal(result.source, category === "pay" || merchant === undefined ? "kind" : "dictionary"); // (what the line says it is for, not who it is)
  assert.equal(result.merchant, merchant);
});

test("memo, punctuation and width folding work; a merchant refund retains its category", () => {
  assert.deepEqual(classify(txn("POS PURCHASE", { memo: "ＳＡＶＥ－ＯＮ－ＦＯＯＤＳ #987" }), book), {
    category: "groceries", source: "dictionary", by: "SAVE ON FOODS", merchant: "Save-On-Foods",
  });
  assert.equal(classify(txn("COSTCO REFUND #987", { amount: 1234 }), book).category, "groceries");
});

test("ordinary wording, near matches, short ambiguous names and invented demo merchants stay unfiled", () => {
  const unknown = [
    "POS PURCHASE COMET CORNER #987 VANCOUVER BC", "INTERAC E-TRANSFER RECEIVED",
    "TRANSFER TO SAVINGS", "VISA PAYMENT THANK YOU", "CHEQUE #234",
    "SHELLY CRAFTS VANCOUVER", "UBERSON SUPPLIES", "TIM HORTONSVILLE MARKET",
    "PAYROLLING SOFTWARE", "NETFLIXISH VIDEO SHOP", "APPLE ORCHARD FRUIT STAND",
    "COMPASS ART STUDIO", "BELL PEPPER FARM", "PRIME HARDWARE", "CANADA POST",
    "EI CPP OAS CCB CRA IGA T&T A&W", "绒云 Rufflecloud", "芽灯 Sproutlamp",
    // people who share a brand's name (review): an e-Transfer is never filed as the brand
    "INTERAC E-TRANSFER FROM JOEY CHEN", "E-TRANSFER TO ZARA WONG", "EMT SENT DANIEL ROGERS", "E-TFR KIM SHAW",
    "E-TRANSFER TO PAT MICHAELS", "E-TRANSFER FROM THIERRY DUBOIS",
  ];
  assert.ok(unknown.length >= 10);
  for (const text of unknown) assert.deepEqual(classify(txn(text), book), { category: null, source: "none" }, text);
  // A phrase cannot match inside a larger word at either end.
  for (const entry of DICTIONARY) for (const text of [`X${fold(entry.phrase)}`, `${fold(entry.phrase)}X`]) {
    assert.equal(classify(txn(text), { ...book, dictionary: [entry] }).source, "none", text);
  }
});

test("personal choice, pairs, rules and aliases precede the shipped dictionary; AI is unnecessary", () => {
  const t = txn("POS SAVE ON FOODS #987", { suggested: { category: "family", confidence: 0.9 } });
  const personal: Book = {
    ...book, ai: true,
    rules: [{ id: "rule", text: "SAVE ON FOODS", category: "dining" }],
    aliases: [{ id: "alias", phrase: "SAVE ON FOODS", name: "My grocery shop", category: "shopping" }],
  };
  assert.equal(classify({ ...t, category: "gifts", pair: "paired" }, personal).source, "user");
  assert.equal(classify({ ...t, category: "gifts" }, personal).category, "gifts");
  assert.equal(classify({ ...t, pair: "paired" }, personal).source, "pair");
  assert.equal(classify(t, personal).source, "rule");
  assert.equal(classify(t, personal).category, "dining");
  assert.deepEqual(classify(t, { ...personal, rules: [] }), { category: "shopping", source: "alias", by: "alias", merchant: "My grocery shop" });
  assert.equal(classify(t, { ...book, ai: false }).source, "dictionary");
  assert.equal(classify(t, { ...book, ai: true }).source, "dictionary");
  const changes = previewRule({ id: "rule", text: "SAVE ON FOODS", category: "dining" }, [{ id: "txn", ...t }], book);
  assert.deepEqual(changes.map((c) => [c.from.source, c.from.category, c.to.source, c.to.category]), [["dictionary", "groceries", "rule", "dining"]]);
});

test("bookOf supplies the dictionary to import previews and corrections can be made, promoted and undone", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  assert.equal(bookOf(store).dictionary, DICTIONARY);
  const shown = preview(store, { parser: "invented", account: { currency: "CAD" }, unread: 0, warnings: [], lines: [{ posted: "2026-11-01", amount: -1234, description: "TIM HORTONS #1234" }] });
  assert.equal(shown.rows[0]!.classified.source, "dictionary");
  assert.equal(store.status().records, 0, "the dictionary and preview store nothing");
  assert.ok(store.add("account", BOOK, { id: idOf(1), name: "Invented", kind: "chequing", currency: "CAD" }).ok);
  for (const n of [2, 3]) assert.ok(store.add("txn", `t/${idOf(1)}`, { id: idOf(n), ...txn("TIM HORTONS #1234"), posted: "2026-11-01" }).ok);
  assert.ok(choose(store, idOf(2), "shopping").ok);
  assert.equal(shownOf(store, idOf(2))!.classified.source, "user");
  const offer = offerRule(store, "TIM HORTONS", "shopping")!;
  assert.deepEqual(offer.changes.map((c) => [c.txn.id, c.from.category, c.from.source]), [[idOf(3), "dining", "dictionary"]]);
  assert.ok(makeRule(store, offer.rule).ok);
  assert.equal(shownOf(store, idOf(3))!.classified.source, "rule");
  assert.ok(takeBack(store, offer.rule.id).ok);
  assert.equal(shownOf(store, idOf(3))!.classified.source, "dictionary");
  assert.ok(choose(store, idOf(2), null).ok);
  assert.equal(shownOf(store, idOf(2))!.classified.source, "dictionary");
  assert.ok(txns(store).every((t) => t.category === undefined), "automatic categories are never persisted");
});
