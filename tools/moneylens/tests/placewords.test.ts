// Words that leave no doubt what kind of place a line is (src/app/placewords.ts, `placeOf`): they file it by themselves,
// and where two of them say two things, or a person was paid, it is left to the person. Every merchant here is invented
// (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { DICTIONARY } from "../src/app/dictionary";
import { HINTS } from "../src/app/hints";
import { WORDS } from "../src/app/placewords";
import { CATEGORIES, classify, type Book, type Classifiable } from "../src/core/classify";
import { fold } from "../src/core/text";

const book: Book = { categories: CATEGORIES, rules: [], aliases: [], dictionary: DICTIONARY, words: WORDS, cards: new Set(["card"]) };
const line = (description: string, amount = -1234, more: Partial<Classifiable> = {}): Classifiable => ({ account: "card", amount, description, ...more });
const filed = (description: string, amount = -1234, more: Partial<Classifiable> = {}): string | null => classify(line(description, amount, more), book).category;

test("each is stored as it is compared, once, in a category that is spending", () => {
  const seen = new Set<string>();
  for (const { phrase, category } of WORDS) {
    assert.equal(phrase, fold(phrase));
    assert.ok(!seen.has(phrase), `twice: ${phrase}`);
    seen.add(phrase);
    assert.ok(category === "" || CATEGORIES.find((c) => c.id === category)?.kind === "expense", phrase);
    // (what a word leaves no doubt of is also the guess, where two of them say two things)
    if (category) assert.equal(HINTS.filter((h) => h.phrase === phrase).length, 1, phrase);
  }
  // words with a second meaning only offer a guess, or nothing
  for (const word of ["BAR", "MARKET", "KITCHEN", "INN", "BAKERY", "PUB", "GRILL", "SCHOOL", "COLLEGE", "CLINIC", "RESORT", "TRANSIT", "GAS", "TEA", "SPA", "SALON"]) assert.ok(!seen.has(word), word);
});

test("a line that names no merchant the app knows is filed by such a word, and says so", () => {
  assert.deepEqual(classify(line("SQ *NUTHATCH SUSHI #12 VANCOUVER BC"), book), { category: "dining", source: "kind", by: "SUSHI" });
  assert.deepEqual(classify(line("POS PURCHASE NUTHATCH PARKADE LOT 7"), book), { category: "transport", source: "kind", by: "PARKADE" });
  assert.equal(filed("Nuthatch Dental"), "health");
  assert.equal(filed("NUTHATCH RENT A CAR"), "travel");
  assert.equal(filed("NUTHATCH TOYOTA RICHMOND"), "transport");
  assert.equal(filed("NUTHATCH COURT RENT"), "housing");
  assert.equal(filed("STRATA PLAN BCS1234"), "housing");
  // whole words only
  assert.equal(filed("NUTHATCH SUSHIMAN TRADING"), null);
  assert.equal(filed("NUTHATCH TRADING"), null);
  // the merchant's own name stands
  assert.deepEqual(classify(line("SAMURAI SUSHI BURNABY"), book).merchant, "Samurai Sushi");
  // what the bank says it is comes first; so does a rule of the person's
  assert.equal(filed("NUTHATCH COFFEE", -1234, { trade: "Grocery Stores, Supermarkets" }), "groceries");
  assert.equal(classify(line("NUTHATCH COFFEE"), { ...book, rules: [{ id: "r", category: "gifts", text: "NUTHATCH" }] }).category, "gifts");
  // a category the person has put away is not brought back
  assert.equal(classify(line("NUTHATCH COFFEE"), { ...book, categories: CATEGORIES.filter((c) => c.id !== "dining") }).category, null);
});

test("two that say the same are sure; of two that say two things, the one that ends the name; otherwise neither", () => {
  assert.equal(filed("NUTHATCH SUSHI RESTAURANT"), "dining");
  assert.equal(filed("NUTHATCH MUSEUM CAFE"), "dining");
  assert.equal(filed("UNIVERSITY DENTAL CENTRE VANCOUVER BC"), "health");
  assert.equal(filed("UNIVERSITY VILLAGE PARKADE"), "transport");
  assert.equal(filed("HOTEL NUTHATCH PARKING #3"), "transport");
  assert.equal(filed("CAFE AT THE MUSEUM"), null);
  assert.equal(filed("PARKING HOTEL NUTHATCH"), null);
  // people file what they spend on their animals apart, and a kitchen's supplies are no meal
  for (const text of ["NUTHATCH ANIMAL HOSPITAL", "NUTHATCH VETERINARY HOSPITAL", "PET HOTEL NUTHATCH", "NUTHATCH DOG DAYCARE", "NUTHATCH RESTAURANT SUPPLY", "RENT A TOOL NUTHATCH"]) assert.equal(filed(text), null, text);
  assert.equal(filed("NUTHATCH HOT DOGS"), "dining");
});

test("money that comes in is a purchase given back on a card; on an account it could be pay, and is left to the person", () => {
  assert.equal(filed("NUTHATCH RESTAURANT", 1234), "dining");
  assert.equal(filed("NUTHATCH RESTAURANT", 250000, { account: "bank" }), null);
  assert.equal(filed("NUTHATCH RESTAURANT", -1234, { account: "bank" }), "dining");
});

test("a word that is a person's name too says nothing of money sent to someone", () => {
  for (const text of ["INTERAC E-TRANSFER TO HANS BURGER", "E-TRANSFER SENT YUKI HONDA", "E-TRANSFER TO MERCEDES GARCIA"]) assert.equal(filed(text, -5000, { account: "bank" }), null, text);
  assert.equal(filed("NUTHATCH BURGER"), "dining");
  assert.equal(filed("INTERAC E-TRANSFER TO NUTHATCH DAYCARE", -80000, { account: "bank" }), "family");
});
