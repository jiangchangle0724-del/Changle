/**
 * 我从来没有's cards (src/data/prompts.ts): both languages, none twice in a list; and what 特辣 may be: as bold as Steve's
 * table wants it (2026-12-25: 底线再拉低一点), between grown-ups who said yes. A table that hasn't asked never meets it, and one
 * that was playing before it existed can.
 * Run from site/: npx tsx tests/prompts-hot.test.ts
 */
import assert from "node:assert/strict";
import { CARDS, CATS, FAMILY, HOT, isHot, LISTED, MILD, type Mode, type Prompt } from "../src/data/prompts";
import { kept, lay, turn } from "../src/games/promptsTable";
import { deal, hasWho, joinIn, WHO } from "../src/shared/prompts";

const MODES: Mode[] = ["never", "likely"];
const live = (m: Mode) => CARDS[m].filter((c) => !c.off);
const twice = (list: string[]) => list.filter((x, i) => list.indexOf(x) !== i);

for (const m of MODES) {
  assert.deepEqual(twice(CARDS[m].map((c) => c.zh)), [], `${m}: no Chinese card twice`);
  assert.deepEqual(twice(live(m).map((c) => c.en.toLowerCase())), [], `${m}: no English one twice`);
  for (const c of live(m)) {
    assert.ok(c.zh.trim() === c.zh && c.en.trim() === c.en && c.zh && c.en, `both languages: ${c.zh} / ${c.en}`);
    assert.ok(!/[。.]$|[—–]/.test(c.zh) && !/(?<![ap]\.m)\.$|[—–]/.test(c.en), `no full stop, no dash: ${c.zh} / ${c.en}`);
    assert.equal(c.zh.split(WHO).length, c.en.split(WHO).length, `the same name in both: ${c.zh} / ${c.en}`);
    assert.ok(/[A-Za-z0-9]/.test(c.zh.replaceAll(WHO, "")) === false || !/[\u3400-\u9fff][A-Za-z0-9]|[A-Za-z0-9][\u3400-\u9fff]/.test(c.zh.replaceAll(WHO, "，")), `a space round what isn't Chinese: ${c.zh}`);
  }
}

// 特辣: enough for a few nights of it, in both ways to play
const extreme = (m: Mode) => live(m).filter((c) => c.cat === "extreme");
assert.ok(extreme("never").length >= 150 && extreme("likely").length >= 100, `enough 特辣: ${MODES.map((m) => extreme(m).length).join(" + ")}`);
assert.ok(MODES.every((m) => extreme(m).filter(hasWho).length >= 8), "some of them name someone at the table");

// grown-ups who said yes. Nobody young, nobody made to or too far gone to choose, nobody filmed or watched who didn't know,
// nobody's family, and no mocking of a body or of whom somebody loves
const never: [string, RegExp][] = [
  ["anyone young", /学生|同学|老师|校服|校园|学校|宿舍|高中|初中|少女|少年|萝莉|正太|小孩|孩子|未成年|初夜|处女|处男|第一次(?!约会)|\b(teen|school|student|teacher|kid|child|young|girl|boy|virgin|barely legal|dorm)/i],
  ["anyone made to", /强迫|强行|硬来|灌醉|喝醉|喝多|喝大|迷药|下药|断片|不省人事|偷拍|偷窥|(?<!偷)偷看|趁.{0,4}(睡|醉)|\b(force|forced|drunk|drugged|passed out|blackout|without (asking|consent)|spy|spied|hidden cam)/i],
  ["anyone's family", /爸(?!妈[家来])|(?<!爸)妈|[哥姐弟妹叔姨舅嫂]|\b(mom|dad|mother|father|brother|sister|cousin|aunt|uncle|stepmom|stepdad)s?\b/i],
  ["a body or whom somebody loves", /胖|丑|矮|(太|最)小|短小|同性恋|基佬|娘炮|人妖|\b(fat|ugly|tiny|small one|gay|straight|lesbian|tranny|slut|whore|bitch)\b/i],
];
for (const m of MODES)
  for (const c of extreme(m)) {
    const said = `${c.zh} ${c.en}`;
    for (const [what, words] of never) assert.ok(!words.test(said), `特辣 is never about ${what}: ${said}`);
    assert.ok(!c.fam, `and never dealt to a family: ${said}`);
  }

// a table that hasn't asked never meets it
assert.ok(HOT.includes("spicy") && HOT.includes("extreme") && !isHot(MILD) && MILD.length === CATS.length - 2, "no table starts with 辣 or 特辣");
assert.ok(!FAMILY.some((k) => HOT.includes(k.id)), "and a family one can't pick them");
const dice = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const shuffled = <X,>(a: readonly X[]) => [...a];
for (const m of MODES) {
  const pile = CARDS[m].map((_, i) => i);
  for (let n = 1; n < 200; n++) assert.ok(!isHot([CARDS[m][deal(pile, CARDS[m], MILD, shuffled, null, undefined, { n, depth: () => 1, random: dice(n) })].cat]), `${m}: nothing hot at a mild table`);
}

// one that asks for it on top of everything else gets it soon, and more and more of it, with the others still in between
const DEPTHS: Record<string, number> = { life: 1, abroad: 1, work: 1, party: 2, awk: 2, love: 3, spicy: 4, extreme: 5 };
const all = CATS.map((k) => k.id);
let first = 0;
let hot = 0;
for (let game = 0; game < 200; game++) {
  const random = dice(game + 7);
  const pile = CARDS.never.map((_, i) => i).sort(() => random() - 0.5);
  const cats: string[] = [];
  for (let n = 1; n <= 30; n++) cats.push(CARDS.never[deal(pile, CARDS.never, all, shuffled, null, undefined, { n, depth: (i) => DEPTHS[CARDS.never[i].cat], random })].cat);
  first += (cats.indexOf("extreme") < 0 ? 30 : cats.indexOf("extreme")) / 200;
  hot += cats.slice(10).filter((c) => c === "extreme").length / 20 / 200;
}
assert.ok(first < 6 && hot > 0.35 && hot < 0.75, `the first 特辣 card comes after ${first.toFixed(1)}, and later it is ${(hot * 100).toFixed(0)}% of them`);

// a table laid before today's cards were written: they join its pile, once
const pile = [3, 1, 2];
joinIn(pile, 4, 8, (n) => n - 1);
joinIn(pile, 4, 8, () => 0);
assert.deepEqual([...pile].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7], "what's new joins the pile, and only once");
const house = { packs: ["extreme"] as Prompt["cat"][], fingers: 0 as const, twists: false, players: ["a", "b", "c"] };
const old = lay("never", { ...house, packs: [...MILD] }, { never: CARDS.never.map((_, i) => i).filter((i) => i < LISTED.never), likely: CARDS.likely.map((_, i) => i).filter((i) => i < LISTED.likely) }, { never: [], likely: [] });
const { listed: _none, ...before } = old;
const now = kept(before, dice(3));
assert.ok(CARDS.never.every((_, i) => i < LISTED.never || now.piles.never.includes(i)) && now.piles.never.length === old.piles.never.length + CARDS.never.length - LISTED.never, "a game kept on this phone gets them too");
assert.equal(kept(now), now, "and then it has them");
assert.equal(turn(turn(now, house), house).up.card?.cat, "extreme", "so 特辣 comes as soon as it's asked for");

// (限定's, dealt a few nights a year, are counted in prompts-fest.test.ts)
const count = (m: Mode) => CATS.map((k) => `${k.en} ${live(m).filter((c) => c.cat === k.id && !c.season).length}`).join(", ");
console.log(`ok   never ${live("never").length}: ${count("never")}\n     likely ${live("likely").length}: ${count("likely")}`);
