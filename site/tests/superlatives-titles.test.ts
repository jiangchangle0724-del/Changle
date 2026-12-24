/**
 * 最佳称号's titles (src/data/superlatives.ts): both languages, none twice, short enough for the sign; and what the
 * 18+ packs may be: as bold as Steve wants them (2026-12-24: 越刺激越好), between grown-ups who said yes.
 * Run from site/: npx tsx tests/superlatives-titles.test.ts
 */
import assert from "node:assert/strict";
import { deckFor, defaultPacks, HOT, inTurn, isHotTitle, leads, PACK_NAMES, PACKS, packsFor, proveOf, TITLE_PACK, TITLES, type Pack } from "../src/data/superlatives";

const of = (pack: Pack) => TITLES.filter((_, i) => TITLE_PACK[i] === pack);
const twice = (list: string[]) => list.filter((x, i) => list.indexOf(x) !== i);

assert.deepEqual(twice(TITLES.map((t) => t.zh)), [], "no Chinese title twice");
assert.deepEqual(twice(TITLES.map((t) => t.en.toLowerCase())), [], "no English one twice");
for (const t of TITLES) {
  assert.ok(t.zh.trim() === t.zh && t.en.trim() === t.en && t.zh && t.en, `both languages: ${t.zh} / ${t.en}`);
  assert.ok([...t.zh].length <= 20 && t.en.length <= 46, `short enough for the sign: ${t.zh} / ${t.en}`);
  assert.ok(!/[—–]/.test(t.zh + t.en), `no dashes: ${t.zh} / ${t.en}`);
}

// what each pack holds
assert.ok(PACKS.every((p) => PACK_NAMES[p] && of(p).length >= 12), PACKS.map((p) => `${p} ${of(p).length}`).join(", "));
assert.ok(of("spicy").length >= 45 && of("extreme").length >= 80, "enough of the hot ones for a few nights");

// 特辣: every title has something to do about it on the spot, in both languages, for the same time, and never a drink
// (a table can play for its own penalty)
const times = (s: string) => [...s.matchAll(/(\d+)(?=\s*秒|[- ]?seconds?)/g)].map((m) => m[1]).join();
for (const t of of("extreme")) {
  const p = proveOf(t);
  assert.ok(p?.zh && p.en, `${t.zh}: what to do about it`);
  assert.equal(times(p.zh), times(p.en), `${t.zh}: the same time in both: ${p.zh} / ${p.en}`);
  assert.ok(!/喝|酒|\b(drink|sip|shot)s?\b/i.test(p.zh + p.en), `${t.zh}: not a drink: ${p.zh}`);
  assert.ok([...p.zh].length <= 34 && p.en.length <= 112, `${t.zh}: a line or two: ${p.zh} / ${p.en}`);
}
assert.equal(proveOf(of("spicy")[0]), null, "辣 is only a title");

// the 18+ packs: grown-ups who said yes. Nobody young, nobody made to or too far gone to choose, nobody filmed
// without knowing, and no mocking of a body or of whom somebody loves
const never: [string, RegExp][] = [
  ["anyone young", /学生|同学|老师|校服|校园|高中|初中|少女|少年|萝莉|正太|小孩|孩子|未成年|初夜|处女|处男|第一次(?!约会)|\b(teen|school|student|teacher|kid|child|young|girl|boy|virgin|barely legal)/i],
  ["anyone made to", /强迫|强行|硬来|灌醉|迷药|下药|断片|不省人事|偷拍|偷窥|趁.{0,4}(睡|醉)|\b(force|forced|drugged|passed out|blackout|without (asking|consent)|spy|spied|hidden cam)/i],
  ["a body or whom somebody loves", /胖|丑|矮|(太|最)小|短小|同性恋|基佬|娘炮|人妖|\b(fat|ugly|tiny|small one|gay|straight|lesbian|tranny|slut|whore|bitch)\b/i],
];
for (const p of HOT)
  for (const t of of(p)) {
    const said = [t.zh, t.en, proveOf(t)?.zh, proveOf(t)?.en].join(" ");
    for (const [what, words] of never) assert.ok(!words.test(said), `${p} is never about ${what}: ${said}`);
  }

// a family table never meets them; nor does one that hasn't asked
assert.deepEqual(packsFor(true).filter((p) => ["love", "spicy", "extreme"].includes(p)), [], "not offered in family mode");
assert.ok(deckFor([...PACKS], true).every((i) => !["love", "spicy", "extreme"].includes(TITLE_PACK[i])), "and not dealt, whatever is asked for");
assert.ok(deckFor([]).every((i) => !isHotTitle(TITLES[i])), "with no pack named, everything but the 18+ ones");
for (const family of [false, true]) assert.ok(defaultPacks(family).every((p) => !(HOT as readonly string[]).includes(p)), "and no table starts with them");

// a table that picks them beside its usual packs gets them every other time, the first one too
assert.deepEqual(leads(["daily", "extreme", "year"]), ["extreme"]);
assert.deepEqual(leads(["daily", "table"]), ["year"]);
const deck = deckFor(["daily", "table", "extreme"]);
const met = inTurn(deck, (i) => leads(["daily", "table", "extreme"]).includes(TITLE_PACK[i])).slice(-6).reverse();
assert.deepEqual(met.map((i) => isHotTitle(TITLES[i])), [true, false, true, false, true, false]);

console.log(`ok   ${TITLES.length} titles: ${PACKS.map((p) => `${PACK_NAMES[p].en} ${of(p).length}`).join(", ")}`);
