/**
 * 最佳称号: the titles this phone has met lately (src/party/superlatives/met.ts), and a deck that deals the others
 * first (`freshFirst`), so that a second game in one evening isn't the first one again.
 * Run from site/: npx tsx tests/superlatives-met.test.ts
 */
import assert from "node:assert/strict";

const kept = new Map<string, string>();
let full = false;
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (full) throw new Error("QuotaExceededError");
      kept.set(k, v);
    },
  },
});
const { TITLES, freshFirst } = await import("../src/data/superlatives");
const { meet, metLately } = await import("../src/party/superlatives/met");
const KEY = "changle.superlatives.met";

assert.deepEqual(metLately(), [], "a phone that has never played");
for (const i of [4, 2, 9, 2]) meet(TITLES[i]);
assert.deepEqual(metLately(), [4, 9, 2], "in the order they were met, one met again moves to the end");
meet({ zh: "今晚最会点歌", en: "今晚最会点歌" });
meet({ zh: "？？？", en: "???" });
assert.deepEqual(metLately(), [4, 9, 2], "a title of the table's own, or one nobody may read, isn't kept");
assert.ok(!kept.get(KEY)!.includes("点歌"), "what somebody wrote stays off the phone");

const deck = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const dealt = freshFirst(deck, metLately()).reverse();
assert.deepEqual(dealt.slice(-3), [4, 9, 2], "dealt from its end: those three last, the latest at the very end");
assert.deepEqual([...dealt.slice(0, 7)].sort(), [0, 1, 3, 5, 6, 7, 8], "after everything else");
assert.deepEqual(freshFirst(deck, []), deck, "and nothing moves for somebody new");
assert.deepEqual(deck, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], "(the deck it was given stays as it is)");

for (const t of TITLES) meet(t);
assert.equal(metLately().length, 180, "no more than the last 180");
assert.equal(metLately().at(-1), TITLES.length - 1);

kept.set(KEY, JSON.stringify(["a title since reworded", 7, TITLES[3].zh]));
assert.deepEqual(metLately(), [3], "what isn't a title any more is passed over");
kept.set(KEY, "{not a list");
assert.deepEqual(metLately(), [], "a list that can't be read is an empty one");
full = true;
meet(TITLES[1]);
assert.deepEqual(metLately(), [], "and a phone with no room for it plays on");
console.log("ok   met lately, dealt last");
