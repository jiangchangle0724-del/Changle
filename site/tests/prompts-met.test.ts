/**
 * 我从来没有: another night starts with cards nobody at the table has met. A phone remembers them, in its own games and
 * at online tables (src/games/promptsRules.ts); at an online table everybody's phone says which, once a game, and the
 * deal goes to those the fewest people have met (src/shared/prompts.ts; a table of phones is in engine.test.ts).
 * Run from site/: npx tsx tests/prompts-met.test.ts
 */
import assert from "node:assert/strict";

const phone = { kept: new Map<string, string>(), full: false };
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (k: string) => phone.kept.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (phone.full) throw new Error("QuotaExceededError");
      phone.kept.set(k, v);
    },
  },
});
const { CARDS, MILD } = await import("../src/data/prompts");
const { freshFirst, markSeen, metPlaces } = await import("../src/games/promptsRules");
const { kept, lay, turn } = await import("../src/games/promptsTable");
const { deal, metBy, packPlaces, placesIn } = await import("../src/shared/prompts");

// what a phone remembers: in the order it met them, one met again moves to the end; the table's own cards aren't kept
assert.deepEqual(metPlaces("never"), [], "a phone that has never played");
for (const i of [4, 2, 9, 2]) markSeen("never", CARDS.never[i]);
assert.deepEqual(metPlaces("never"), [4, 9, 2]);
assert.deepEqual(metPlaces("likely"), [], "a list each");
const order = freshFirst("never", CARDS.never);
assert.deepEqual(order.slice(0, 3), [2, 9, 4], "dealt from the end: the one met last comes last");
phone.full = true;
markSeen("never", CARDS.never[50]);
phone.full = false;
assert.deepEqual(metPlaces("never"), [4, 9, 2], "a phone with no room left plays on");

// a phone that has met nearly all of them: the ones longest ago count as new again
const live = CARDS.likely.flatMap((c, i) => (c.off ? [] : [i]));
for (const i of live) markSeen("likely", CARDS.likely[i]);
const most = metPlaces("likely");
assert.ok(most.length < live.length * 0.76 && most.length > live.length * 0.7, `${most.length} of ${live.length}`);
assert.ok(most.includes(live.at(-1)!) && !most.includes(live[0]), "the latest are the ones it keeps");

// said to the table in a line, place by place; nonsense from a phone says nothing
const size = CARDS.never.length;
const some = [0, 7, 8, 63, size - 1];
assert.deepEqual(placesIn(packPlaces(some, size), size), some);
assert.ok(packPlaces(live, size).length < 200, "short");
assert.deepEqual(placesIn(packPlaces([3, 900], 1000), 20), [3], "a phone with a longer list than the room's");
for (const junk of [undefined, 7, "不是", "%%%", "A".repeat(5000), {}, null]) assert.deepEqual(placesIn(junk, size), []);
assert.equal(metBy(metBy(undefined, [0, 2], 4), [2], 5), "10200");
assert.equal(metBy("9", [0], 1), "9");

// the deal: never one that's been met while there's one that hasn't, whatever the depth
{
  const cards = CARDS.never;
  const met = new Set(cards.flatMap((c, i) => (c.cat === "life" && i % 3 ? [i] : [])));
  const pile = cards.map((_, i) => i).sort(() => Math.random() - 0.5);
  const fresh = cards.filter((c, i) => !c.off && c.cat === "life" && !met.has(i)).length;
  const pace = { n: 1, depth: () => 1, met: (i: number) => (met.has(i) ? 1 : 0) };
  const got = Array.from({ length: fresh + 5 }, () => deal(pile, cards, ["life"], (a) => [...a], null, () => true, pace));
  assert.ok(got.slice(0, fresh).every((i) => !met.has(i)) && got.slice(fresh).every((i) => met.has(i)), "the new ones, then the others");
}

// one phone, two nights: nothing comes twice
{
  phone.kept.clear();
  const house = { packs: MILD, fingers: 0 as const, twists: true, players: ["a", "b", "c", "d"] };
  const night = (cards: number) => {
    const piles = { never: freshFirst("never", CARDS.never), likely: freshFirst("likely", CARDS.likely) };
    let t = lay("never", house, piles, { never: [], likely: [] }, Math.random, { never: metPlaces("never"), likely: metPlaces("likely") });
    const got: number[] = [];
    while (got.length < cards) {
      t = turn(t, house);
      if (t.up.kind !== "card" || t.up.at === null) continue;
      got.push(t.up.at);
      markSeen("never", t.up.card!);
      // (a game put down and picked up again later goes on the same way)
      if (got.length === 20) t = kept(JSON.parse(JSON.stringify(t)));
    }
    return got;
  };
  const nights = [night(60), night(60), night(60), night(60)].flat();
  assert.equal(new Set(nights).size, nights.length, "four nights of sixty cards, none of them twice");
}

console.log("ok   another night, other cards");
