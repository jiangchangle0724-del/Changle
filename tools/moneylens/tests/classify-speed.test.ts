// Looking phrases up by their first word gives what trying every one of them gives. Invented wording only (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { DICTIONARY } from "../src/app/dictionary";
import { HINTS } from "../src/app/hints";
import { CATEGORIES, aliasFor, classify, entryFor, guessFor, type Alias, type Book, type Rule } from "../src/core/classify";
import { fold } from "../src/core/text";

/** The rule in its own words: the longest phrase found as whole words; of two as long, the earlier in the list. */
function plainly<T extends { phrase: string }>(entries: readonly T[], description: string, fits: (e: T) => boolean = () => true): T | undefined {
  const hay = ` ${fold(description)} `;
  let best: T | undefined, length = 0;
  for (const e of entries) {
    const phrase = fold(e.phrase);
    if (phrase.length > length && hay.includes(` ${phrase} `) && fits(e)) { best = e; length = phrase.length; }
  }
  return best;
}
/** A made-up number from 0 to n, the same on every run. */
function dice(seed: number): (n: number) => number {
  let x = seed;
  return (n) => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x % n; };
}

test("a line gets the same name and category whether phrases are looked up or all tried", () => {
  const roll = dice(7), noise = ["POS", "PURCHASE", "#1234", "VANCOUVER", "BC", "超市", "THE", "MARKET", "CAFÉ", "12-34", "A", "OF", "PAYMENT", "VISA", ""];
  for (let i = 0; i < 4000; i++) {
    // pieces of the dictionary's and the hints' own phrases, whole and broken off, among other words
    const pick = (): string => {
      const from = roll(3) ? DICTIONARY[roll(DICTIONARY.length)]!.phrase : HINTS[roll(HINTS.length)]!.phrase;
      const words = from.split(" ");
      return roll(4) ? from : words.slice(0, 1 + roll(words.length)).join(" ");
    };
    const description = Array.from({ length: 1 + roll(4) }, () => (roll(2) ? pick() : noise[roll(noise.length)]!)).join(roll(5) ? " " : "*");
    assert.equal(entryFor({ description }, DICTIONARY), plainly(DICTIONARY, description), description);
    const amount = roll(2) ? 500 : -500;
    const book: Book = { categories: CATEGORIES, rules: [], aliases: [], hints: HINTS };
    const hint = plainly(HINTS, description, (h) => (h.flow === undefined || (h.flow === "in") === amount > 0) && CATEGORIES.some((c) => c.id === h.category));
    assert.deepEqual(guessFor({ account: "a", amount, description }, book), hint ? { category: hint.category, by: hint.phrase } : null, description);
  }
});

test("of two phrases as long the earlier in the list wins, wherever each stands in the line", () => {
  const aliases: Alias[] = [{ id: "1", phrase: "blue heron", name: "First" }, { id: "2", phrase: "green tern", name: "Second" }, { id: "3", phrase: "Heron", name: "Third" }];
  assert.equal(aliasFor({ description: "GREEN TERN AND BLUE HERON" }, aliases)?.name, "First");
  assert.equal(aliasFor({ description: "BLUE HERONS, GREEN-TERN" }, aliases)?.name, "Second");
  assert.equal(aliasFor({ description: "a heron" }, aliases)?.name, "Third");
  assert.equal(aliasFor({ description: "herons" }, aliases), undefined);
  assert.equal(aliasFor({ description: "" }, aliases), undefined);
  assert.equal(aliasFor({ description: "BLUE HERON" }, [{ id: "0", phrase: " - ", name: "Nothing in it" }, ...aliases])?.name, "First");
});

test("nothing kept beside a line or a rule outlives a change to its words", () => {
  const line = { account: "a", amount: -500, description: "BLUE HERON" };
  const rule: Rule = { id: "r", category: "dining", text: "blue heron" };
  const book: Book = { categories: CATEGORIES, rules: [rule], aliases: [] };
  assert.equal(classify(line, book).category, "dining");
  line.description = "GREEN TERN";
  assert.equal(classify(line, book).category, null);
  rule.text = "green tern";
  assert.equal(classify(line, book).category, "dining");
});

test("plain ASCII folds as everything else does", () => {
  const slowly = (text: string): string => text.normalize("NFKC").toUpperCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const roll = dice(11);
  for (let i = 0; i < 3000; i++) {
    const text = String.fromCharCode(...Array.from({ length: roll(24) }, () => roll(128)));
    assert.equal(fold(text), slowly(text), JSON.stringify(text));
  }
  for (const text of ["Café 12", "ｆｕｌｌ　ｗｉｄｔｈ", "超市 A-1", "straße", "ŉ", "İstanbul", ""]) assert.equal(fold(text), slowly(text), text);
});
