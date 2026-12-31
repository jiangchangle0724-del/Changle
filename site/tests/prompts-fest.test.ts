/**
 * 我从来没有's 限定 (src/data/prompts.ts, FESTS): New Year's and Lunar New Year have cards of their own, dealt on those nights
 * only, one in three, at any table that hasn't turned them off; never one a family shouldn't get, nor a 辣 one nobody asked
 * for. The rooms' own test of it is in engine.test.ts.
 * Run from site/: npx tsx tests/prompts-fest.test.ts
 */
import assert from "node:assert/strict";
import { CARDS, catAt, FAMILY_ALL, festAt, FESTS, HOT, isTonights, leadIn, LISTED, MILD, type Cat, type Fest, type Mode, type Prompt } from "../src/data/prompts";
import { fit, kept, lay, slip, swap, turn, type House, type Table } from "../src/games/promptsTable";
import { FEST_EVERY, suits, WHO } from "../src/shared/prompts";

const MODES: Mode[] = ["never", "likely"];
const NIGHTS = Object.keys(FESTS) as Fest[];
const of = (fest: Fest, m: Mode) => CARDS[m].filter((c) => c.season === fest);

// ---------- the nights: B.C.'s, and only these two have cards here ----------
const at = (day: string) => festAt(Date.parse(`${day}-07:00`));
for (const [day, fest] of [
  ["2026-12-24T20:00", null],
  ["2026-12-26T23:59", null],
  ["2026-12-27T00:00", "nye"],
  ["2027-01-03T23:59", "nye"],
  ["2027-01-04T00:00", null],
  ["2027-01-26T23:59", null],
  ["2027-01-27T00:00", "cny"],
  ["2027-02-20T23:59", "cny"],
  ["2027-02-21T00:00", null],
] as const)
  assert.equal(at(day), fest, day);

// ---------- the cards ----------
for (const fest of NIGHTS)
  for (const m of MODES) {
    const all = of(fest, m);
    const mild = all.filter((c) => !HOT.includes(c.cat));
    const family = all.filter((c) => c.fam);
    assert.ok(mild.length >= 20 && family.length >= 15, `${fest}, ${m}: enough for an evening at either kind of table (${mild.length}, ${family.length})`);
    assert.ok(all.some((c) => c.cat === "spicy") && all.some((c) => c.cat === "extreme"), `${fest}, ${m}: some for a table that asked for 辣 and 特辣`);
    assert.ok(all.some((c) => c.zh.includes(WHO)), `${fest}, ${m}: some about somebody here`);
    for (const c of all) {
      const said = `${c.zh} / ${c.en}`;
      assert.ok(!c.off && (!c.fam || c.fam === "feast"), said);
      assert.ok(!(c.fam && HOT.includes(c.cat)), `nothing hot is a family's: ${said}`);
      // (they read on from words of their own, which say it already)
      assert.ok(!/^(我|在座|过年|新的一年|过去)/.test(c.zh) && !/^[A-Z]/.test(c.en), `reads on from its lead: ${said}`);
    }
  }
// New Year's is played on both sides of midnight
for (const m of MODES)
  for (const c of of("nye", m)) {
    assert.ok(!/今年|明年|去年|前年|20\d\d|昨天|明天/.test(c.zh) && !/\b(20\d\d|last year|next year|yesterday|tomorrow)\b/i.test(c.en), `true before midnight and after: ${c.zh} / ${c.en}`);
    assert.ok(!/倒数|跨年夜/.test(c.zh) || /下次/.test(c.zh), `the countdown is the next one: ${c.zh}`);
  }
assert.equal(new Set([undefined, ...NIGHTS].flatMap((f) => MODES.map((m) => leadIn(m, f).zh))).size, 6, "a lead for each");
for (const m of MODES) assert.ok(CARDS[m].findIndex((c) => c.season) > LISTED[m], `${m}: at the end of the list, where new ones go`);

// ---------- which of them a table gets ----------
const card = (over: Partial<Prompt>): Prompt => ({ zh: "字", en: "word", cat: "party", season: "nye", ...over });
const friends: Cat[] = ["life"];
assert.ok(isTonights(card({}), friends, "nye") && isTonights(card({}), ["extreme", "life"], "nye"), "a mild one at any friends' table, 派对 on or not");
assert.ok(!isTonights(card({}), ["extreme"], "nye") && !isTonights(card({}), ["spicy", "extreme"], "nye"), "but not where everything mild has been turned off");
assert.ok(!isTonights(card({}), friends, "cny") && !isTonights(card({}), friends, null) && !isTonights(card({ season: undefined }), friends, "nye"), "on its own nights only, and only 限定's");
assert.ok(!isTonights(card({ cat: "spicy" }), friends, "nye") && isTonights(card({ cat: "spicy" }), ["spicy"], "nye") && !isTonights(card({ cat: "extreme" }), ["spicy"], "nye"), "辣 and 特辣 each with its own on");
assert.ok(!isTonights(card({}), FAMILY_ALL, "nye") && isTonights(card({ fam: "feast" }), ["home"], "nye"), "at a family table those for a family");
assert.ok(!suits(card({ fam: "feast" }), ["party"]) && !suits(card({ fam: "feast" }), FAMILY_ALL), "and nowhere by its 分类 (谁干的 looks for cards that way)");

// ---------- one phone ----------
const dice = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const house = (over: Partial<House> = {}): House => ({ packs: MILD, fest: "nye", fingers: 0, twists: false, players: ["a", "b", "c", "d"], ...over });
const piles = (random: () => number) => Object.fromEntries(MODES.map((m) => [m, CARDS[m].map((_, i) => ({ i, r: random() })).sort((x, y) => x.r - y.r).map((x) => x.i)])) as Record<Mode, number[]>;
const own = { never: [], likely: [] };
/** The next `n` cards of a table (what comes between them left out), and the table after them. */
function play(t: Table, h: House, n: number, random: () => number): { got: { at: number; card: Prompt }[]; t: Table } {
  const got: { at: number; card: Prompt }[] = [];
  while (got.length < n) {
    t = turn(t, h, random);
    if (t.up.kind === "card") got.push({ at: t.up.at!, card: t.up.card! });
  }
  return { got, t };
}
const row = (got: { card: Prompt }[]) => got.map((x) => (x.card.season ? "N" : ".")).join("");

for (const fest of NIGHTS)
  for (const m of MODES)
    for (const packs of [MILD, ["life"], [...MILD, "spicy"], ["life", "extreme"], FAMILY_ALL] as Cat[][]) {
      const random = dice(m.length * 31 + packs.length);
      const h = house({ fest, packs });
      const { got } = play(lay(m, h, piles(random), own, random), h, 30, random);
      const says = `${fest}, ${m}, ${packs.join()}`;
      assert.equal(row(got), "N..".repeat(10), `${says}: one card in ${FEST_EVERY}, the first of the game too`);
      assert.equal(new Set(got.map((x) => x.at)).size, 30, `${says}: none twice`);
      for (const { card: c, at } of got.filter((x) => x.card.season)) {
        assert.equal(c.season, fest, says);
        assert.ok(!HOT.includes(c.cat) || packs.includes(c.cat), `${says}: ${c.zh} wasn't asked for`);
        // (what it looks like: 过节's at a family table)
        if (packs === FAMILY_ALL) assert.ok(c.cat === "feast" && CARDS[m][at].fam, `${says}: ${c.zh} isn't for a family`);
        assert.equal(catAt(CARDS[m][at], packs), c.cat);
      }
    }

// only 特辣 on: every one of the feast's is 特辣 too, for as long as there are any
for (const fest of NIGHTS)
  for (const m of MODES) {
    const random = dice(m.length + fest.length);
    const h = house({ fest, packs: ["extreme"] });
    const { got } = play(lay(m, h, piles(random), own, random), h, 45, random);
    const theirs = got.filter((x) => x.card.season);
    const all = of(fest, m).filter((c) => c.cat === "extreme").length;
    assert.ok(got.every((x) => x.card.cat === "extreme") && theirs.length === Math.min(15, all) && got[0].card.season === fest, `${fest}, ${m}: ${theirs.length} of its ${all} at a table with only 特辣 on`);
  }

// any other night, or with them turned off: none, ever, even once every card has been round
for (const m of MODES) {
  const random = dice(5);
  const h = house({ fest: null, packs: ["life"] });
  const { got } = play(lay(m, h, piles(random), own, random), h, 260, random);
  assert.ok(new Set(got.map((x) => x.at)).size < 260 && got.every((x) => !x.card.season), `${m}: none on other nights`);
}

// the same people the next evening: the ones they haven't met, and when there are none left, everyday cards
{
  const random = dice(11);
  const theirs = CARDS.never.flatMap((c, i) => (c.season === "nye" && !HOT.includes(c.cat) ? [i] : []));
  const left = theirs.slice(0, 2);
  const h = house();
  const met = { never: theirs.slice(2), likely: [] };
  const { got } = play(lay("never", h, piles(random), own, random, met), h, 15, random);
  assert.equal(row(got), "N..N...........", "two of them left to meet, then none a second time");
  assert.deepEqual(got.filter((x) => x.card.season).map((x) => x.at).sort(), left.sort());
}

// the other way to play starts with one too, whenever the table goes over to it; and the table's own cards don't take their turn
{
  const random = dice(21);
  const h = house();
  const { t } = play(lay("never", h, piles(random), own, random), h, 8, random);
  assert.equal(row(play(swap(t, "likely", h, random), h, 7, random).got), "N..N..N", "on to 谁最有可能 after eight cards");
  const written = Array.from({ length: 6 }, (_, i): Prompt => ({ zh: `写${i}`, en: `写${i}`, cat: "life" }));
  const { got } = play(slip(lay("never", h, piles(random), own, random), "own", "never", written, h, random), h, 13, random);
  assert.equal(got.map((x) => (written.includes(x.card) ? "w" : x.card.season ? "N" : ".")).join("").replaceAll("w", ""), "N..N..N", "of the deck's own cards, one in three");
  assert.equal(got.filter((x) => written.includes(x.card)).length, 6);
}

// turned off with one of them waiting under the card that's up: another takes its place; a change of 分类 leaves it there
{
  const random = dice(3);
  const h = house({ packs: ["party", "life"] });
  const t = lay("never", h, piles(random), own, random);
  assert.equal(t.next.card?.season, "nye", "the first card lies under the cover already");
  const off = fit(t, { ...h, fest: null }, random);
  assert.ok(off.next.card && !off.next.card.season && off.piles.never.includes(t.next.at!), "off: an everyday one instead, and that one is back in the pile");
  assert.equal(fit(t, { ...h, packs: ["life"] }, random), t, "派对 off: it isn't one of 派对's");
  const back = fit(off, h, random);
  assert.equal(row(play(back, h, 7, random).got), "...N..N", "on again: from the next third card on");
}

// a table this phone kept from before there were any plays on with them, and keeps them
{
  const random = dice(9);
  const h = house();
  const first = Object.fromEntries(MODES.map((m) => [m, CARDS[m].findIndex((c) => c.season)])) as Record<Mode, number>;
  const t = lay("never", { ...h, fest: null }, piles(random), own, random);
  const old: Table = { ...t, listed: first, piles: { never: t.piles.never.filter((i) => i < first.never), likely: t.piles.likely.filter((i) => i < first.likely) } };
  const now = kept(JSON.parse(JSON.stringify(old)) as Table, random);
  assert.equal(now.piles.never.filter((i) => CARDS.never[i].season).length, CARDS.never.filter((c) => c.season).length);
  assert.equal(row(play(now, h, 9, random).got), "...N..N..".replace(/^\.\.\./, row([{ card: now.next.card! }]) + ".."), "they come from the next third card on");
}

console.log(`ok   限定: ${NIGHTS.map((f) => `${f} ${MODES.map((m) => `${m} ${of(f, m).length} (${of(f, m).filter((c) => c.fam).length} for a family too)`).join(", ")}`).join("; ")}`);
