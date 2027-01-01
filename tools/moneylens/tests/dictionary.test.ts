// Synthetic statement wording only; the dictionary never needs a lookup or an AI suggestion.
import assert from "node:assert/strict";
import test from "node:test";
import { DICTIONARY } from "../src/app/dictionary";
import { WORDS } from "../src/app/placewords";
import { BOOK, bookOf, txns } from "../src/app/ledger";
import { preview } from "../src/app/incoming";
import { CATEGORIES, classify, entryFor, type Book, type Classifiable } from "../src/core/classify";
import { previewRule } from "../src/core/previews";
import { fold } from "../src/core/text";
import { choose, makeRule, offerRule, shownOf, takeBack } from "../src/app/transactions";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const book: Book = { categories: CATEGORIES, rules: [], aliases: [], dictionary: DICTIONARY, words: WORDS };
const txn = (description: string, more: Partial<Classifiable> = {}): Classifiable => ({ account: idOf(1), amount: -1234, description, ...more });

test("1000–4000 distinct, sufficiently specific phrases in built-in expense or income categories", () => {
  assert.ok(DICTIONARY.length >= 1000 && DICTIONARY.length <= 4000);
  const allowed = new Set([
    "housing", "utilities", "groceries", "dining", "transport", "shopping", "health", "entertainment",
    "subscriptions", "travel", "education", "family", "gifts", "insurance", "fees", "taxes", "other",
    "pay", "benefits", "interest", "other-income", "-",
  ]);
  const phrases = new Set<string>();
  for (const entry of DICTIONARY) {
    assert.ok(allowed.has(entry.category), entry.phrase);
    // ("-": its name is known, and people file it each their own way)
    assert.ok(entry.category === "-" || CATEGORIES.some((c) => c.id === entry.category && c.kind !== "transfer"), entry.phrase);
    const phrase = fold(entry.phrase);
    assert.equal(phrase, entry.phrase, "kept as it is compared");
    // (a short name, or one that is a word or a person's too, is the merchant's only where the line names nothing else)
    assert.ok(phrase.replace(/ /g, "").length >= (entry.whole ? 2 : 4), entry.phrase);
    assert.ok(entry.name.trim(), entry.phrase);
    assert.ok(!phrases.has(phrase), `duplicate folded phrase: ${phrase}`);
    phrases.add(phrase);
  }
});

test("every entry files its own statement line and identifies the exact deciding phrase", () => {
  for (const entry of DICTIONARY) {
    // ("PURCHASE INTEREST" is one of them)
    const description = `${entry.phrase.startsWith("INTEREST") ? "VISA" : "POS PURCHASE"} ${entry.phrase.toLowerCase()} #987 VANCOUVER BC`;
    assert.deepEqual(classify(txn(description), book), entry.category === "-" ? { category: null, source: "none", merchant: entry.name } : {
      category: entry.category, source: "dictionary", by: fold(entry.phrase), merchant: entry.name,
    }, entry.phrase);
    // Removing this very entry must lose its provenance: each data rule has an effective test.
    assert.equal(entryFor({ description }, DICTIONARY), entry, entry.phrase);
    const without = DICTIONARY.filter((other) => other !== entry);
    assert.notEqual(entryFor({ description }, without)?.phrase, entry.phrase);
  }
});

test("whole-word overlaps have a strictly longer winner, independent of dictionary order", () => {
  // (the phrases are stored folded: the test above)
  for (const longer of DICTIONARY) for (const shorter of DICTIONARY) {
    if (shorter === longer || !longer.phrase.includes(shorter.phrase) || !` ${longer.phrase} `.includes(` ${shorter.phrase} `)) continue;
    assert.ok(longer.phrase.length > shorter.phrase.length, `${shorter.phrase} / ${longer.phrase}`);
    // (a name taken only where it is the whole is looked for after all the others)
    const expected = longer.whole && !shorter.whole ? shorter : longer;
    assert.equal(entryFor(txn(longer.phrase), [shorter, longer]), expected, `${shorter.phrase} / ${longer.phrase}`);
    assert.equal(entryFor(txn(longer.phrase), [longer, shorter]), expected, `${shorter.phrase} / ${longer.phrase}`);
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
  // (a kind of place, not a merchant: placewords.ts)
  ["POS COMET DENTAL CLINIC VANCOUVER", "health", undefined],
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
    "VISA PAYMENT THANK YOU", "CHEQUE #234",
    "SHELLY CRAFTS VANCOUVER", "UBERSON SUPPLIES", "TIM HORTONSVILLE MARKET",
    "PAYROLLING SOFTWARE", "NETFLIXISH VIDEO SHOP", "APPLE ORCHARD FRUIT STAND",
    "COMPASS ART STUDIO", "BELL PEPPER FARM", "PRIME LEVER",
    "EI CPP OAS CCB CRA IGA T&T A&W", "绒云 Rufflecloud", "TARGETED ADS", "METRO COMET ANTIQUES", "BELL TOWER GALLERY", "芽灯 Sproutlamp",
    // people who share a brand's name (review): an e-Transfer is never filed as the brand
    "INTERAC E-TRANSFER FROM JOEY CHEN", "E-TRANSFER TO ZARA WONG", "EMT SENT DANIEL ROGERS", "E-TFR KIM SHAW",
    "E-TRANSFER TO PAT MICHAELS", "E-TRANSFER FROM THIERRY DUBOIS",
    // nor is one to somebody whose name is all of a brand's
    "INTERAC E-TRANSFER TO JOEY", "E-TRANSFER SENT CORA", "E-TRANSFER FROM MARK S", "INTERNET TRANSFER TO BELL",
  ];
  assert.ok(unknown.length >= 10);
  for (const text of unknown) assert.deepEqual(classify(txn(text), book), { category: null, source: "none" }, text);
  // A phrase cannot match inside a larger word at either end.
  for (const entry of DICTIONARY) for (const text of [`X${fold(entry.phrase)}`, `${fold(entry.phrase)}X`]) {
    assert.equal(classify(txn(text), { ...book, dictionary: [entry], words: [] }).source, "none", text);
  }
});

test("a name that is a word or a person's too is the merchant's where the line names nothing else, wherever the shop stands", () => {
  const is = (description: string): [string | null, string | undefined] => { const { category, merchant } = classify(txn(description), book); return [category, merchant]; };
  for (const line of ["TARGET 00012345 BELLINGHAM", "TARGET T-1234 SPOKANE WA", "POS PURCHASE TARGET", "VISA DEBIT PURCHASE - 4821 TARGET"]) assert.deepEqual(is(line), ["shopping", "Target"], line);
  assert.deepEqual(is("A&W #0912 BURNABY BC"), ["dining", "A&W"]);
  assert.deepEqual(is("A & W STORE 4312 METROTOWN"), ["dining", "A&W"]);
  assert.deepEqual(is("H & M PACIFIC CENTRE VANCOUVER BC"), ["shopping", "H&M"]);
  assert.deepEqual(is("SQ *JOEY BURRARD"), ["dining", "JOEY"]);
  assert.deepEqual(is("ROGERS ******1234"), ["utilities", "Rogers"]);
  assert.deepEqual(is("BILL PAYMENT ROGERS"), ["utilities", "Rogers"]);
  assert.deepEqual(is("MEC NORTH VANCOUVER BC"), ["shopping", "MEC"]);
  for (const line of ["TARGET PRACTICE RANGE", "MEC WELDING LTD", "JOEY THE PLUMBER VANCOUVER", "SIMONS AND SONS"]) assert.equal(is(line)[1], undefined, line);
});

test("a number run into a name, a shop within a shop, and merchants known by name alone", () => {
  const is = (description: string, more: Partial<Classifiable> = {}) => classify(txn(description, more), book);
  assert.equal(is("IMPARK00012345U VANCOUVER BC").merchant, "Impark");
  assert.equal(is("SHOPPERSDRUGMART0212").merchant, "Shoppers Drug Mart");
  // the part of a merchant that another kind of place is, by the word that ends the name
  assert.deepEqual(is("COSTCO OPTICAL #54 BURNABY BC"), { category: "health", source: "kind", by: "OPTICAL", merchant: "Costco Optical" });
  assert.deepEqual(is("RICHMOND HOSPITAL PARKADE"), { category: "transport", source: "kind", by: "PARKADE", merchant: "Richmond Hospital Parkade" });
  assert.equal(is("LANGARA GOLF COURSE VANCOUVER").category, "entertainment");
  assert.equal(is("COSTCO WHOLESALE W548 BURNABY BC").merchant, "Costco");
  // (a gas station's shop is not told from its pumps)
  assert.deepEqual([is("SHELL CONVENIENCE STORE").category, is("SHELL CONVENIENCE STORE").merchant], ["transport", "Shell"]);
  // liquor and the post are filed by the person, by the merchant's own name
  for (const [line, merchant] of [["BC LIQUOR STORE #213 VANCOUVER BC", "BC Liquor Store"], ["LCBO/RAO #0195 TORONTO ON", "LCBO"], ["CANADA POST 123456", "Canada Post"]]) assert.deepEqual(is(line!), { category: null, source: "none", merchant }, line);
  // where the bank says what kind of merchant it is, that files them
  assert.equal(is("CANADA POST", { trade: "Stationery Stores" }).category, "shopping");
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
