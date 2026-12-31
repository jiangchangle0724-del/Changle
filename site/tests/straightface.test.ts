/* 一本正经 · In All Seriousness: the engine, the card bank and the two views. Run with `npx tsx tests/straightface.test.ts` */
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { CARDS, defaultPacks, PACK_AUDIENCE, PACKS } from "../src/data/straightface";
import { lintDeck, pickCard, validateCard, validateDeck } from "../src/shared/straightface/cards";
import { awards, cleanOwn, createGame, currentSpeaker, DEFAULT_OPTIONS, GameError, HONEST_CATCHUP_WEIGHT, isOwn, leaderboard, OWN_PREFIX, privateView, publicView, reduce, roleOf, type Deps } from "../src/shared/straightface/engine";
import { seasonOf } from "../src/shared/season";
import { mulberry32 } from "../src/shared/straightface/rng";
import type { Card, GameState, OwnCard, Player, RoundState, StraightFaceView } from "../src/shared/straightface/types";
import { roundLines } from "../src/shared/straightface/scoring";
import { ASKS, BLUFF_TIPS, HONEST_TIPS, oneOf } from "../src/data/straightfaceAsks";
import { SENSES } from "../src/data/straightfaceNight";
import { careers, traits } from "../src/shared/straightface/night";
import { GAVEL_MS, running, runningTime } from "../src/shared/straightface/show";
import { inTwo, textEms } from "../src/party/straightface/fit";
import { marks, NAMES as HELD, piecesOf } from "../src/party/straightface/cut";
import { wrap } from "../src/party/straightface/lines";
import { fiveMore, hearing, printOf, soloCards, todays } from "../src/party/straightface/soloDeal";
import { addressFor, askedFor, dayOf, runAfter, runDue, SELVES, WORDS as FIVE, type Run } from "../src/party/straightface/soloRules";
import { nightName } from "../src/party/straightface/tonight";
import { plain } from "../src/party/punchline/show/words";
import { parse } from "../src/router";
import { BRIEF_EN, BRIEF_ZH, NOT_HERE } from "../src/data/straightfaceBrief";
import { soloFile, soloPath } from "../scripts/serious_words";
import { S as WORDS } from "../src/party/straightface/text";
import { isOver } from "../src/online/table/menu";
import { freshRoom, RoomEngine } from "../src/shared/engine/room";
import { ONLINE_GAMES, ONLINE_MIN, type Action, type GameView, type PenaltyEvent, type RoomEvent } from "../src/shared/protocol";
import { sfAdmin, sfPublic, sfSchema } from "../worker/straightface";

let failures = 0;
function ok(cond: unknown, msg: string) {
  if (!cond) {
    failures++;
    console.log("  FAIL:", msg);
  }
}
function throws(fn: () => void, pattern: RegExp | string, msg: string) {
  try {
    fn();
    ok(false, `${msg} (nothing thrown)`);
  } catch (e) {
    const text = e instanceof Error ? e.message : String(e);
    ok(e instanceof GameError && (pattern instanceof RegExp ? pattern.test(text) : text.includes(pattern)), `${msg} (threw: ${text})`);
  }
}
async function test(name: string, fn: () => void | Promise<void>) {
  const before = failures;
  try {
    await fn();
  } catch (e) {
    failures++;
    console.log("  THREW:", e);
  }
  console.log(`${failures === before ? "ok  " : "FAIL"} ${name}`);
}

const cards = CARDS;
const DRINKS = (x: { zh: string; en: string } | undefined) => !!x && (/喝(?!醉)|酒|干杯/.test(x.zh) || /\b(drinks?|drank|drinking|sips?|glass|downs?)\b/i.test(x.en));
const here = fileURLToPath(new URL("..", import.meta.url));
const deps: Deps = { cards };
const mk = (n: number): Player[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, seat: i }));

function toExplain(state: GameState): GameState {
  let s = reduce(state, { type: "START_ROUND", level: 2 }, deps);
  while (s.phase === "peek") s = reduce(s, { type: "PEEKED", playerId: s.current!.peekQueue[0] }, deps);
  return s;
}
function speakAll(state: GameState): GameState {
  let s = state;
  while (s.phase === "explain") s = reduce(s, { type: "NEXT_SPEAKER" }, deps);
  return s;
}
/** Everyone bets in phone order; `target(id)` picks whom each bettor bets on. */
function betAll(state: GameState, target: (id: string) => string): GameState {
  let s = state;
  while (s.phase === "bets") {
    const id = s.current!.betQueue[0];
    s = reduce(s, { type: "BET", playerId: id, targetId: target(id) }, deps);
  }
  return s;
}
const fakeRound = (i: number, judgeId: string, honestId: string, accusedId: string | null): RoundState => ({
  index: i,
  judgeId,
  honestId,
  cardId: cards[i].id,
  level: 2,
  peekQueue: [],
  peeked: [],
  speakOrder: [],
  speakerIdx: 0,
  suspectId: null,
  betQueue: [],
  bets: {},
  accusedId,
  result: null,
});

/* ---------- the picture's lines ---------- */

await test("straightface: a line of the picture never starts with a comma, and never ends with an opening bracket", () => {
  const w = (s: string) => [...s].length;
  const cases: [string, number, string[]][] = [
    ["一二三，四五「六七」", 3, ["一二三，", "四五", "「六七」"]],
    ["字底的「鬲」是古代的锅，两边的", 11, ["字底的「鬲」是古代的锅，", "两边的"]],
    ["过年吃的生鱼沙拉", 7, ["过年吃的生鱼", "沙拉"]],
    ["A flat quick bread, baked", 12, ["A flat quick", "bread, baked"]],
    ["Pneumonoultramicroscopic", 10, ["Pneumonoul", "tramicrosc", "opic"]],
    ["", 5, []],
  ];
  for (const [text, max, want] of cases) ok(JSON.stringify(wrap(w, text, max)) === JSON.stringify(want), `${text} at ${max}: ${JSON.stringify(wrap(w, text, max))}`);
  for (const c of cards)
    for (const l of ["zh", "en"] as const)
      for (const max of [20, 29]) {
        const lines = wrap(w, c.definition[l], max);
        ok(!lines.some((x, i) => (i > 0 && /^[，。、；：！？）」』”’》〉…]/.test(x)) || /[（「『“‘《〈]$/.test(x)), `${c.id} (${l}, ${max}): ${lines.join(" / ")}`);
        ok(lines.join("").replace(/\s/g, "") === c.definition[l].replace(/\s/g, ""), `${c.id}: nothing lost`);
      }
});

await test("straightface: a line of Chinese may end after a word, never inside a name of the cards'", () => {
  const texts = cards.flatMap((c) => [c.definition.zh, c.funFact?.zh ?? "", ...c.bluffSeeds.zh]).filter(Boolean);
  const all = texts.join();
  ok(HELD.every((n, i) => all.includes(n) && HELD.indexOf(n) === i), `each name once, and on a card (${HELD.filter((n) => !all.includes(n)).join()})`);
  for (const text of texts) {
    ok(piecesOf(text).join("") === text && plain(marks(text)) === text, `nothing lost: ${text}`);
    ok(marks(text) === text || marks(text).split("\u200b").map(plain).join("|") === piecesOf(text).join("|"), `the same places on a page as in a picture: ${text}`);
  }
  ok(piecesOf("威尔士人过年")[0] === "威尔士人" && piecesOf("路易十四一边起床")[0].startsWith("路易十四"), piecesOf("威尔士人过年，路易十四一边起床").join("|"));
});

/* ---------- the type the dictionaries are printed in ---------- */

await test("straightface: every Chinese character of the cards' words is in the type's first file", () => {
  const type = join(here, "src/party/straightface/type");
  /** what each file of a stylesheet has */
  const faces = (css: string) =>
    [...readFileSync(join(type, css), "utf8").matchAll(/font-weight: (\d+);\s+src: url\("\.\/([^"]+)"\)[^}]*?unicode-range: ([^;]+);/g)].map(([, weight, file, range]) => ({
      weight,
      file,
      has: new Set(range.split(", ").flatMap((r) => { const [a, b] = r.slice(2).split("-").map((x) => parseInt(x, 16)); return Array.from({ length: (b ?? a) - a + 1 }, (_, i) => a + i); })),
    }));
  const first = faces("song.css").find((f) => f.weight === "900")!;
  const missing = new Set([...cards.map((c) => c.term.zh + c.term.en), WORDS.nightTitle.zh].join("").match(/\p{Script=Han}/gu)!.filter((c) => !first.has.has(c.codePointAt(0)!)));
  ok(missing.size === 0, `not in it (run scripts/serious_font.py again): ${[...missing].join("")}`);
  ok(statSync(join(type, first.file)).size < 140_000, "the first file stays a small one");
  // the names' files: all there, and no character in two of them (a phone would fetch both)
  const more = faces("song-more.css");
  const seen = new Set(first.has);
  ok(more.length > 20 && more.every((f) => existsSync(join(type, f.file)) && [...f.has].every((c) => !seen.has(c) && seen.add(c))), "each character is in one file");
  ok([..."陳家豪詠詩梓涵喆"].every((c) => seen.has(c.codePointAt(0)!)), "names from here and from Hong Kong");
});

/* ---------- the card bank ---------- */

await test("straightface: the card bank is valid, bilingual, sourced, has a fun fact everywhere and leaks nothing", () => {
  const errs = validateDeck(cards);
  ok(errs.length === 0, `validateDeck: ${errs.join("; ")}`);
  ok(cards.length >= 40, `${cards.length} cards`);
  const packs = new Set(cards.map((c) => c.pack));
  ok([...packs].sort().join() === [...PACKS].sort().join(), `packs: ${[...packs].join(",")}`);
  for (const c of cards) {
    ok(c.funFact.zh.length > 0 && c.funFact.en.length > 0, `${c.id} has a fun fact`);
    ok(c.source.length > 0, `${c.id} has a source`);
    for (const l of ["zh", "en"] as const) ok(c.bluffSeeds[l].length === 4 && new Set(c.bluffSeeds[l]).size === 4, `${c.id}: four ideas to bluff with (${l})`);
    // the term is shown to the whole table: no gloss in brackets
    ok(!/[（(]/.test(c.term.zh) && !/[（(]/.test(c.term.en), `${c.id}: no brackets in the term`);
  }
  ok(cards.filter((c) => c.adult).length === 0, "alcohol vocabulary is not adult content");
  const warns = lintDeck(cards);
  // every lint warning left is a name that repeats itself (蔡格尼克效应 / 蔡格尼克), not a gloss
  ok(warns.length <= 12, `lint warnings: ${warns.length}`);
});

await test("straightface: validateCard requires funFact and source, refuses a bracketed gloss and a duplicate term", () => {
  const base = cards[0];
  ok(validateCard({ ...base, funFact: { zh: "", en: "" } }).some((e) => e.includes("funFact")), "missing funFact");
  ok(validateCard({ ...base, source: "" }).some((e) => e.includes("source")), "missing source");
  ok(validateCard({ ...base, source: "wikipedia" }).some((e) => e.includes("URL")), "a source that is not a URL");
  ok(validateCard({ ...base, term: { zh: "Mickey（一瓶酒）", en: "Mickey" } }).some((e) => e.includes("gloss")), "a bracketed gloss");
  ok(validateDeck([base, { ...base, id: "copy-of-first" }]).some((e) => e.includes("duplicate term")), "a duplicate term");
  const glossed: Card = { ...base, id: "glossed", term: { zh: "雨后泥土味 Petrichor", en: "Petrichor" } };
  ok(lintDeck([glossed]).length > 0, "lint flags a Chinese gloss");
  ok(lintDeck([base]).length === 0, "lint passes the plain term");
});

await test("straightface: the bank holds 400 cards, the four newest packs 25 each", () => {
  ok(cards.length >= 400, `${cards.length} cards`);
  for (const p of ["yueyu", "hangdang", "animals", "oldjobs"]) {
    const deck = cards.filter((c) => c.pack === p);
    ok(deck.length >= 25, `${p}: ${deck.length} cards`);
    // every level has a few, so the judge's level choice means something in a one-pack game
    for (const lvl of [1, 2, 3]) ok(deck.filter((c) => c.level === lvl).length >= 4, `${p}: level ${lvl} has at least four`);
  }
});

await test("straightface: every pack has its table, its picture and enough cards; Chinese packs show the word with its reading, English packs the word itself", () => {
  for (const p of PACKS) {
    const deck = cards.filter((c) => c.pack === p);
    // fifteen: a game of nine from one pack never repeats a card, and every level has a few
    ok(deck.length >= 15, `${p}: ${deck.length} cards`);
    ok(["zh", "en", "both"].includes(PACK_AUDIENCE[p]), `${p} says which table it is for`);
    const art = join(here, "src/party/straightface/art/packs", `${p}.webp`);
    ok(existsSync(art) && statSync(art).size < 40_000, `${p} has a picture under 40 KB`);
    if (PACK_AUDIENCE[p] === "zh") {
      for (const c of deck) {
        ok(c.term.en.startsWith(c.term.zh) && c.term.en.length > c.term.zh.length, `${c.id}: the English side is the original characters plus a reading`);
        // every phone's font draws the basic CJK block; nothing rarer goes on the card
        ok([...c.term.zh].every((ch) => /[一-鿿A-Za-z0-9 ]/.test(ch)), `${c.id}: the card's characters are all in the basic CJK block`);
      }
    }
    if (PACK_AUDIENCE[p] === "en") for (const c of deck) ok(c.term.zh === c.term.en, `${c.id}: an English word is the same on both sides`);
  }
  for (const r of ["judge", "honest", "bluffer"]) ok(existsSync(join(here, "src/party/straightface/art/roles", `${r}.webp`)), `the ${r} is drawn`);
  ok(existsSync(join(here, "src/party/straightface/art/backdrop.webp")), "the room behind the game is drawn");
  for (const v of ["right", "fooled", "master"]) {
    const f = join(here, "src/party/straightface/art/verdict", `${v}.webp`);
    ok(existsSync(f) && statSync(f).size < 40_000, `the verdict picture ${v} is drawn, under 40 KB`);
  }
  const base = cards[0];
  const idiom: Card = { ...base, id: "idiom", term: { zh: "七月流火", en: "七月流火 qī yuè liú huǒ" }, definition: { zh: "七月流火说的是天要转凉。", en: "The heat is ending." } };
  ok(lintDeck([idiom]).length === 0, "a Chinese original may quote itself in its definition");
});

await test("straightface: a Chinese table starts with the Chinese packs, an English table with the English ones, both with the packs any table can play", () => {
  const zh = defaultPacks("zh");
  const en = defaultPacks("en");
  ok(zh.every((p) => PACK_AUDIENCE[p] !== "en") && zh.some((p) => PACK_AUDIENCE[p] === "zh"), `zh: ${zh.join(",")}`);
  ok(en.every((p) => PACK_AUDIENCE[p] !== "zh") && en.some((p) => PACK_AUDIENCE[p] === "en"), `en: ${en.join(",")}`);
  const any = PACKS.filter((p) => PACK_AUDIENCE[p] === "both");
  ok(any.every((p) => (zh.includes(p) && en.includes(p)) === (p !== "newyear")), "both tables get the packs for any table, the New Year's on its own nights");
  for (const season of ["nye", "cny"] as const) ok(any.every((p) => defaultPacks("zh", season).includes(p) && defaultPacks("en", season).includes(p)), `${season}: the New Year's among them`);
  ok(!defaultPacks("zh", "xmas").includes("newyear"), "not at Christmas yet");
  // the public view says which pack the word came from (the picture on the card), nothing more
  const g = reduce(createGame(mk(4), { ...DEFAULT_OPTIONS, packs: ["chengyu"] }, 7), { type: "START_ROUND" }, deps);
  const pub = publicView(g, deps);
  ok(pub.pack === "chengyu", `the public view carries the pack (${pub.pack})`);
});

await test("straightface: the picture kept of a New Year's night says which night it was", () => {
  const on = (y: number, m: number, d: number) => (["zh", "en"] as const).map((lang) => nightName(new Date(y, m - 1, d, 23, 40), lang) ?? "-").join(" / ");
  for (const [day, said] of [
    [[2026, 12, 30], "- / -"],
    [[2026, 12, 31], "2026年跨年夜 / New Year’s Eve 2026"],
    [[2027, 1, 1], "2027年元旦 / New Year’s Day 2027"],
    [[2027, 1, 2], "- / -"],
    [[2027, 2, 4], "- / -"],
    [[2027, 2, 5], "2027年除夕 / Lunar New Year’s Eve 2027"],
    [[2027, 2, 6], "2027年大年初一 / Lunar New Year’s Day 2027"],
    [[2027, 2, 7], "2027年正月初二 / Lunar New Year 2027, day 2"],
    [[2027, 2, 15], "2027年正月初十 / Lunar New Year 2027, day 10"],
    [[2027, 2, 16], "2027年正月十一 / Lunar New Year 2027, day 11"],
    [[2027, 2, 20], "2027年元宵节 / Lantern Festival 2027"],
    [[2027, 2, 21], "- / -"],
    [[2028, 1, 25], "2028年除夕 / Lunar New Year’s Eve 2028"],
  ] as const) ok(on(...(day as [number, number, number])) === said, `${day.join("-")}: ${on(...(day as [number, number, number]))}`);
  // (most of them end after midnight, and it is still the same night)
  ok(nightName(new Date(2027, 0, 1, 0, 40), "zh") === "2026年跨年夜" && nightName(new Date(2027, 0, 1, 11), "zh") === "2027年元旦", "twenty to one: still New Year's Eve");
  ok(nightName(new Date(2027, 1, 6, 2, 10), "en") === "Lunar New Year’s Eve 2027" && nightName(new Date(2027, 1, 21, 1), "zh") === "2027年元宵节", "and so for the Lunar New Year");
});

await test("straightface: whatever a player reads has a printer's quotes, never a typewriter's", () => {
  const said = (x: unknown): string[] => (typeof x === "string" ? [x] : Array.isArray(x) ? x.flatMap(said) : x && typeof x === "object" ? Object.values(x).flatMap(said) : []);
  for (const [name, all] of Object.entries({ text: WORDS, asks: ASKS, tips: [BLUFF_TIPS, HONEST_TIPS], night: SENSES, brief: [BRIEF_ZH, BRIEF_EN] })) {
    const typed = said(all).filter((s) => /['"]/.test(s));
    ok(!typed.length, `${name}: ${typed.length} with a straight quote ${typed.slice(0, 3).join(" | ")}`);
  }
});

await test("straightface: on New Year's nights its words come up first, and the other New Year's wait for theirs", () => {
  const nights = CARDS.filter((c) => c.when);
  ok(nights.length >= 15 && nights.every((c) => c.pack === "newyear") && CARDS.every((c) => c.pack !== "newyear" || c.when), `${nights.length} words that know which New Year is theirs`);
  for (const season of ["nye", "cny"] as const) {
    const own = nights.filter((c) => c.when === season);
    if (!own.length) continue;
    for (const lvl of [1, 2, 3]) ok(own.filter((c) => c.level === lvl).length >= 3, `${season}: level ${lvl} has a few`);
    for (let seed = 1; seed < 40; seed++) {
      const packs = defaultPacks("zh", season);
      let g = createGame(mk(4), { ...DEFAULT_OPTIONS, sideBets: false, maxRounds: 4, packs, season }, seed);
      const dealt: Card[] = [];
      for (let i = 0; i < 4; i++) {
        g = reduce(g, { type: "START_ROUND", level: 2 }, { cards: CARDS });
        dealt.push(CARDS.find((c) => c.id === g.current!.cardId)!);
        for (const id of [...g.current!.peekQueue]) g = reduce(g, { type: "PEEKED", playerId: id }, { cards: CARDS });
        while (g.phase === "explain") g = reduce(g, { type: "NEXT_SPEAKER" }, { cards: CARDS });
        g = reduce(g, { type: "ACCUSE", byPlayerId: g.current!.judgeId, targetId: g.current!.honestId }, { cards: CARDS });
        if (i < 3) g = reduce(g, { type: "NEXT_ROUND" }, { cards: CARDS });
      }
      ok(dealt[0].when === season && dealt[3].when === season && dealt.every((c) => !c.when || c.when === season), `${season}, game ${seed}: ${dealt.map((c) => c.when ?? "-").join(" ")}`);
    }
    // somebody who has had them all is dealt the others
    ok(!pickCard(CARDS, { level: 2, packs: [], used: own.map((c) => c.id), allowAdult: true, season, festive: true }, mulberry32(5))!.when, `${season}: once they have all been seen, any other word`);
  }
  // any other day it is a pack like the others, for a table that picks it: both New Years'
  const ids = new Set<string>();
  const rng = mulberry32(11);
  for (let i = 0; i < 400; i++) ids.add(pickCard(CARDS, { level: 2, packs: ["newyear"], used: [...ids], allowAdult: true }, rng)!.id);
  ok(ids.size === nights.length, `picked in July: all ${ids.size} of them`);
});

await test("straightface: pickCard prefers the asked level, avoids used cards, falls back sanely, keeps adult cards out", () => {
  const rng = mulberry32(7);
  const used: string[] = [];
  for (let i = 0; i < cards.length; i++) {
    const c = pickCard(cards, { level: 2, packs: [], used, allowAdult: true }, rng)!;
    ok(!used.includes(c.id), `fresh card ${c.id}`);
    used.push(c.id);
  }
  ok(pickCard(cards, { level: 2, packs: [], used, allowAdult: true }, rng) !== null, "a used-up deck still deals (reuse) instead of null");
  // every card seen before: tonight's never come back while another is left, at any level
  const trivia = cards.filter((c) => c.pack === "trivia").map((c) => c.id);
  const keep = trivia[trivia.length - 1];
  for (let i = 0; i < 30; i++) {
    const c = pickCard(cards, { level: 1, packs: ["trivia"], used: trivia, tonight: trivia.filter((id) => id !== keep), allowAdult: true }, rng)!;
    ok(c.id === keep, `seen before beats dealt tonight (${c.id})`);
  }
  ok(pickCard(cards, { level: 2, packs: ["trivia"], used: trivia, tonight: trivia, allowAdult: true }, rng) !== null, "fewer cards than rounds: tonight's come back rather than nothing");
  ok(pickCard(cards, { level: 2, packs: ["nope"], used: [], allowAdult: true }, rng) === null, "an empty pack deals nothing");
  const deck: Card[] = [
    { ...cards[1], id: "spicy", adult: true, level: 1 },
    { ...cards[1], id: "mild", level: 1, term: { zh: "Mild", en: "Mild" } },
  ];
  for (let i = 0; i < 50; i++) ok(pickCard(deck, { level: 1, packs: [], used: [], allowAdult: false }, rng)!.id === "mild", "adult stays out");
  const ids = new Set<string>();
  for (let i = 0; i < 50; i++) ids.add(pickCard(deck, { level: 1, packs: [], used: [], allowAdult: true }, rng)!.id);
  ok(ids.has("spicy"), "adult deals when allowed");
});

/* ---------- setup ---------- */

await test("straightface: 3 to 9 players, deterministic for a seed, every player judges once per roundsPerPlayer", () => {
  throws(() => createGame(mk(2)), "player", "2 players refused");
  throws(() => createGame(mk(10)), "player", "10 players refused");
  ok(createGame(mk(3)).roundsPlanned === 3, "3 players: 3 rounds");
  ok(createGame(mk(9), { roundsPerPlayer: 2 }).roundsPlanned === 18, "9 players twice: 18 rounds");
  const a = toExplain(createGame(mk(5), {}, 42));
  const b = toExplain(createGame(mk(5), {}, 42));
  ok(JSON.stringify(a.current) === JSON.stringify(b.current), "same seed, same round");
  ok(new Set(createGame(mk(6), {}, 3).judgeOrder).size === 6, "judge order covers everyone");
});

/* ---------- a round ---------- */

await test("straightface: one judge, one honest, the rest bluffers; honest is never the judge", () => {
  const s = reduce(createGame(mk(5), {}, 9), { type: "START_ROUND", level: 1 }, deps);
  const r = s.current!;
  ok(r.honestId !== r.judgeId, "honest is not the judge");
  const roles = mk(5).map((p) => roleOf(s, p.id));
  ok(roles.filter((x) => x === "judge").length === 1, "one judge");
  ok(roles.filter((x) => x === "honest").length === 1, "one honest");
  ok(roles.filter((x) => x === "bluffer").length === 3, "three bluffers");
});

await test("straightface: honest is dealt with a soft catch-up (the one who never was gets it about half the time)", () => {
  let hits = 0;
  const trials = 400;
  for (let seedN = 1; seedN <= trials; seedN++) {
    const g = createGame(mk(5), { roundsPerPlayer: 2 }, seedN);
    const judge = g.judgeOrder[3];
    const others = g.players.map((p) => p.id).filter((id) => id !== judge);
    const fresh = others[0];
    // three rounds judged in turn, so the fourth judge is judgeOrder[3]; the fresh one was never honest
    const s: GameState = { ...g, phase: "between", rounds: [fakeRound(0, g.judgeOrder[0], others[1], null), fakeRound(1, g.judgeOrder[1], others[2], null), fakeRound(2, g.judgeOrder[2], others[3], null)] };
    if (reduce(s, { type: "START_ROUND" }, deps).current!.honestId === fresh) hits++;
  }
  const expected = HONEST_CATCHUP_WEIGHT / (HONEST_CATCHUP_WEIGHT + 3);
  const rate = hits / trials;
  ok(rate > expected - 0.1 && rate < expected + 0.1, `fresh player dealt honest ${Math.round(rate * 100)}% (expected about ${Math.round(expected * 100)}%)`);
});

await test("straightface: pass mode goes round the table left of the judge; online peeks in any order", () => {
  const s = reduce(createGame(mk(5), {}, 9), { type: "START_ROUND" }, deps);
  const r = s.current!;
  const ids = s.players.map((p) => p.id);
  const j = ids.indexOf(r.judgeId);
  ok(r.peekQueue.join() === [...ids.slice(j + 1), ...ids.slice(0, j)].join(), "peek queue is seat order from the judge's left");
  ok(publicView(s, deps).phoneHolderId === r.peekQueue[0], "the TV knows who holds the phone");
  throws(() => reduce(s, { type: "PEEKED", playerId: r.peekQueue[1] }, deps), "phone should be with", "out-of-order peek refused");
  throws(() => reduce(s, { type: "PEEKED", playerId: r.judgeId }, deps), "judge", "the judge cannot peek");
  const o = reduce(createGame(mk(4), { mode: "online" }, 5), { type: "START_ROUND" }, deps);
  const q = o.current!.peekQueue;
  ok(publicView(o, deps).phoneHolderId === null, "online: no phone holder");
  let t = reduce(o, { type: "PEEKED", playerId: q[2] }, deps);
  t = reduce(t, { type: "PEEKED", playerId: q[0] }, deps);
  ok(t.phase === "peek", "online: still peeking after two");
  t = reduce(t, { type: "PEEKED", playerId: q[1] }, deps);
  ok(t.phase === "explain", "online: explain once all peeked");
});

await test("straightface: speaking order is random, not seat order", () => {
  let differs = 0;
  for (let seedN = 1; seedN <= 30; seedN++) {
    const s = reduce(createGame(mk(6), {}, seedN), { type: "START_ROUND" }, deps);
    if (s.current!.speakOrder.join() !== s.current!.peekQueue.join()) differs++;
  }
  ok(differs > 25, `${differs}/30 seeds speak in an order other than seat order`);
});

await test("straightface: explain → bets → accuse → reveal with scoring", () => {
  let s = toExplain(createGame(mk(5), {}, 11));
  ok(currentSpeaker(s) === null, "nobody speaks before the first NEXT_SPEAKER");
  ok(publicView(s, deps).phoneHolderId === s.current!.judgeId, "the judge holds the phone while people explain");
  s = reduce(s, { type: "NEXT_SPEAKER" }, deps);
  ok(currentSpeaker(s) === s.current!.speakOrder[0], "first speaker");
  const r = s.current!;
  const bluffer = r.speakOrder.find((id) => id !== r.honestId)!;
  s = reduce(s, { type: "TAG_SUSPECT", byPlayerId: r.judgeId, targetId: bluffer }, deps);
  throws(() => reduce(s, { type: "TAG_SUSPECT", byPlayerId: r.judgeId, targetId: r.honestId }, deps), "one tag", "one tag a round");
  ok(privateView(s, r.judgeId, deps).suspectId === bluffer, "the judge's view knows the tag");
  s = speakAll(s);
  ok(s.phase === "bets", "bets after the last speaker");
  s = betAll(s, (id) => r.speakOrder.find((x) => x !== id)!);
  ok(s.phase === "accuse", "accuse once everyone bet");
  s = reduce(s, { type: "ACCUSE", byPlayerId: r.judgeId, targetId: r.honestId }, deps);
  ok(s.phase === "reveal", "reveal after the accusation");
  const res = s.current!.result!;
  ok(res.outcome === "judge_right", "judge right");
  ok(res.deltas[r.judgeId] === r.level + 1, "judge: +L and +1 for the tag");
  ok(res.deltas[r.honestId] === r.level, "honest: +L");
  ok((res.deltas[bluffer] ?? 0) <= 0, "tagged bluffer: not above 0");
  ok(s.scores[r.judgeId] === r.level + 1, "scores carry the deltas");
});

await test("straightface: pass-mode bets go round the table and mayBetNow follows the phone; online bets in any order", () => {
  let s = speakAll(toExplain(createGame(mk(5), {}, 17)));
  const r = s.current!;
  const ids = s.players.map((p) => p.id);
  const j = ids.indexOf(r.judgeId);
  ok(r.betQueue.join() === [...ids.slice(j + 1), ...ids.slice(0, j)].join(), "bet queue is seat order from the judge's left");
  const [first, second] = r.betQueue;
  ok(privateView(s, first, deps).mayBetNow && !privateView(s, second, deps).mayBetNow, "only the phone holder may bet now");
  ok(publicView(s, deps).phoneHolderId === first, "the TV knows who holds the phone to bet");
  throws(() => reduce(s, { type: "BET", playerId: second, targetId: first }, deps), "phone should be with", "out-of-order bet refused");
  s = reduce(s, { type: "BET", playerId: first, targetId: second }, deps);
  throws(() => reduce(s, { type: "BET", playerId: first, targetId: second }, deps), /already/, "a second bet by the same player refused");
  ok(privateView(s, second, deps).mayBetNow && publicView(s, deps).phoneHolderId === second, "the phone moves on");
  let o = reduce(createGame(mk(4), { mode: "online" }, 18), { type: "START_ROUND" }, deps);
  while (o.phase === "peek") o = reduce(o, { type: "PEEKED", playerId: o.current!.peekQueue[0] }, deps);
  o = speakAll(o);
  const q = o.current!.betQueue;
  o = reduce(o, { type: "BET", playerId: q[2], targetId: q[0] }, deps);
  o = reduce(o, { type: "BET", playerId: q[0], targetId: q[1] }, deps);
  ok(o.phase === "bets", "online: still betting after two");
  o = reduce(o, { type: "BET", playerId: q[1], targetId: q[0] }, deps);
  ok(o.phase === "accuse", "online: accuse once all bet");
});

await test("straightface: a wrong accusation pays the bluffer, the judge nothing, and penalties go out", () => {
  let s = toExplain(createGame(mk(4), {}, 12));
  const r = s.current!;
  const bluffer = r.speakOrder.find((id) => id !== r.honestId)!;
  s = speakAll(s);
  s = reduce(s, { type: "CLOSE_BETS", byPlayerId: r.judgeId }, deps);
  s = reduce(s, { type: "ACCUSE", byPlayerId: r.judgeId, targetId: bluffer }, deps);
  const res = s.current!.result!;
  ok(res.outcome === "judge_wrong", "judge wrong");
  ok(res.deltas[bluffer] === r.level && res.deltas[r.judgeId] === 0 && res.deltas[r.honestId] === 0, "bluffer +L, judge 0, honest 0");
  ok(res.penalties.some((p) => p.playerId === r.judgeId && p.why === "fooled"), "the fooled judge drinks");
  ok(res.penalties.some((p) => p.playerId === bluffer && p.why === "master"), "the master bluffer hands out a drink");
});

await test("straightface: tagging the honest player costs the judge 2, and the tagged player cannot be accused", () => {
  let s = toExplain(createGame(mk(4), {}, 13));
  const r = s.current!;
  const bluffer = r.speakOrder.find((id) => id !== r.honestId)!;
  s = reduce(s, { type: "NEXT_SPEAKER" }, deps);
  s = reduce(s, { type: "TAG_SUSPECT", byPlayerId: r.judgeId, targetId: r.honestId }, deps);
  s = speakAll(s);
  s = reduce(s, { type: "CLOSE_BETS", byPlayerId: r.judgeId }, deps);
  throws(() => reduce(s, { type: "ACCUSE", byPlayerId: r.judgeId, targetId: r.honestId }, deps), "tagged", "no hedging: the tagged one cannot be accused");
  s = reduce(s, { type: "ACCUSE", byPlayerId: r.judgeId, targetId: bluffer }, deps);
  ok(s.current!.result!.deltas[r.judgeId] === -2, "judge −2");
  ok(s.current!.result!.deltas[bluffer] === r.level, "accused bluffer +L");
});

await test("straightface: side bets pay 1 to each correct bettor and ignore the honest player's own bet", () => {
  let s = toExplain(createGame(mk(5), {}, 14));
  const r = s.current!;
  s = speakAll(s);
  s = betAll(s, (id) => (id === r.honestId ? r.speakOrder.find((x) => x !== id)! : r.honestId));
  s = reduce(s, { type: "ACCUSE", byPlayerId: r.judgeId, targetId: r.honestId }, deps);
  const d = s.current!.result!.deltas;
  for (const id of r.speakOrder) if (id !== r.honestId) ok(d[id] === 1, `${id} +1 for the bet`);
  ok(d[r.honestId] === r.level, "the honest player's own bet earns nothing extra");
});

await test("straightface: the reveal's preLines never say who was honest; lines carry the points", () => {
  let s = toExplain(createGame(mk(5), {}, 24));
  const r = s.current!;
  const bluffer = r.speakOrder.find((id) => id !== r.honestId)!;
  s = reduce(s, { type: "NEXT_SPEAKER" }, deps);
  s = reduce(s, { type: "TAG_SUSPECT", byPlayerId: r.judgeId, targetId: bluffer }, deps);
  s = speakAll(s);
  s = betAll(s, (id) => r.speakOrder.find((x) => x !== id)!);
  s = reduce(s, { type: "ACCUSE", byPlayerId: r.judgeId, targetId: r.honestId }, deps);
  const res = s.current!.result!;
  ok(res.preLines.length === 3, "accused, tag, bets");
  for (const l of res.preLines) {
    ok(!l.zh.includes("老实人") && !l.zh.includes("看穿") && !l.zh.includes("骗过"), `zh preLine gives nothing away: ${l.zh}`);
    ok(!l.en.toLowerCase().includes("honest"), `en preLine gives nothing away: ${l.en}`);
  }
  ok(res.lines.length === 3, "verdict, tag result, bet result");
  ok(res.lines[0].zh.includes(`+${r.level}`), "the verdict line carries the points");
});

await test("straightface: each bluffer is shown the ideas in an order of their own, so two don't stand up with the same story", () => {
  for (let k = 1; k <= 8; k++) {
    const s = toExplain(createGame(mk(5), {}, 400 + k));
    const r = s.current!;
    const seeds = r.speakOrder.filter((id) => id !== r.honestId).map((id) => privateView(s, id, deps).bluffSeeds!);
    ok(seeds.length === 3 && seeds.every((x) => x.length === 2 && x[0].zh !== x[1].zh && !!x[0].en), "two ideas each, in both languages");
    ok(new Set([...seeds[0], ...seeds[1]].map((x) => x.zh)).size === 4, `the first two bluffers have none in common (${seeds.slice(0, 2).map((x) => x.map((y) => y.en).join(" + ")).join(" | ")})`);
  }
  // a full table: no two of the first six are handed the same pair, and the next round starts from another idea
  const full = toExplain(createGame(mk(9), { maxRounds: 0 }, 77));
  const pairs = (s: GameState) => s.current!.speakOrder.filter((id) => id !== s.current!.honestId).map((id) => privateView(s, id, deps).bluffSeeds!.map((x) => x.zh).sort().join());
  ok(pairs(full).length === 7 && new Set(pairs(full).slice(0, 6)).size === 6, "six bluffers, six pairs");
});

await test("straightface: one phone, everyone points at once: whoever was right taps their face, +1, and can take it back", () => {
  let s = toExplain(createGame(mk(5), { sideBets: false }, 77));
  const r = s.current!;
  const bluffers = r.speakOrder.filter((id) => id !== r.honestId);
  s = speakAll(s);
  ok(s.phase === "accuse", "no second trip round for the phone: straight to the judge");
  throws(() => reduce(s, { type: "POINTED", playerIds: [bluffers[0]] }, deps), "", "not before the books are open");
  s = reduce(s, { type: "ACCUSE", byPlayerId: r.judgeId, targetId: bluffers[0] }, deps);
  const before = { ...s.scores };
  const one = reduce(s, { type: "POINTED", playerIds: [bluffers[1], r.honestId, r.judgeId, "nobody"] }, deps);
  ok(one.scores[bluffers[1]] === before[bluffers[1]] + 1, "right: +1");
  ok(one.scores[r.honestId] === before[r.honestId] && one.scores[r.judgeId] === before[r.judgeId], "not the honest one's own finger, not the judge's");
  const two = reduce(one, { type: "POINTED", playerIds: [bluffers[0]] }, deps);
  ok(two.scores[bluffers[1]] === before[bluffers[1]] && two.scores[bluffers[0]] === before[bluffers[0]] + 1, "sent again, it replaces the last one");
  ok(JSON.stringify(reduce(two, { type: "POINTED", playerIds: [] }, deps).scores) === JSON.stringify(before), "and taken back, nothing is left of it");
  ok(two.current!.result!.deltas[bluffers[0]] === (s.current!.result!.deltas[bluffers[0]] ?? 0) + 1, "the round's own points say so too");
  let o = reduce(createGame(mk(3), { mode: "online" }, 5), { type: "START_ROUND" }, deps);
  while (o.phase === "peek") o = reduce(o, { type: "PEEKED", playerId: o.current!.peekQueue[0] }, deps);
  o = speakAll(o);
  o = reduce(o, { type: "ACCUSE", byPlayerId: o.current!.judgeId, targetId: o.current!.speakOrder[0] }, deps);
  throws(() => reduce(o, { type: "POINTED", playerIds: [o.current!.speakOrder[1]] }, deps), "", "online everyone bets on their own phone instead");
});

await test("straightface: a big table's game can be shorter, and any game can stop after the round on show", () => {
  ok(createGame(mk(9), { maxRounds: 5 }, 1).roundsPlanned === 5 && createGame(mk(4), { maxRounds: 5 }, 1).roundsPlanned === 4 && createGame(mk(9), {}, 1).roundsPlanned === 9, "no more rounds than asked for, never more than there are judges");
  let s = createGame(mk(8), { maxRounds: 3, sideBets: false }, 12);
  const judges = new Set<string>();
  for (let i = 0; i < 9 && s.phase !== "finished"; i++) {
    s = speakAll(toExplain(s));
    judges.add(s.current!.judgeId);
    s = reduce(s, { type: "ACCUSE", byPlayerId: s.current!.judgeId, targetId: s.current!.speakOrder[0] }, deps);
    s = reduce(s, { type: "NEXT_ROUND" }, deps);
  }
  ok(s.phase === "finished" && s.rounds.length === 3 && judges.size === 3, `three rounds, three judges (${s.rounds.length})`);
  let e = toExplain(createGame(mk(5), { sideBets: false }, 14));
  throws(() => reduce(e, { type: "FINISH" }, deps), "", "nobody stops a round halfway");
  e = speakAll(e);
  e = reduce(e, { type: "ACCUSE", byPlayerId: e.current!.judgeId, targetId: e.current!.speakOrder[0] }, deps);
  const end = reduce(e, { type: "FINISH" }, deps);
  ok(end.phase === "finished" && end.rounds.length === 1 && end.roundsPlanned === 1 && JSON.stringify(end.scores) === JSON.stringify(e.scores), "the round on show counts, and that was the game");
});

await test("straightface: the show: every blank book first, the judge's pick last, and if that is blank too, the honest one's", () => {
  const ids = ["a", "b", "c", "d", "e", "f", "g", "h"];
  for (let n = 2; n <= 8; n++) {
    const all = ids.slice(0, n);
    for (const [accused, honest] of [[all[0], all[n - 1]], [all[1], all[1]]]) {
      const beats = running(all, accused, honest);
      const opens = beats.flatMap((b) => (b.k === "open" ? [b] : []));
      ok(opens.length === n && new Set(opens.map((b) => b.id)).size === n, `${n} books, each opens once`);
      ok(opens.at(-1)!.id === honest && opens.filter((b) => b.true).length === 1 && opens.at(-1)!.true, "the one with the meaning is always the last to open");
      ok(accused === honest || opens.at(-2)!.id === accused, "just before it, the judge's wrong pick");
      ok(beats.every((b, i) => !i || b.at >= beats[i - 1].at) && beats.at(-1)!.k === "end", "in order, and it ends");
      ok(runningTime(all, accused, honest) >= 4500 && runningTime(all, accused, honest) <= 11500, `not a blink, not a wait (${n}: ${runningTime(all, accused, honest)} ms)`);
    }
  }
});

await test("straightface: tonight's dictionary: what everyone did is counted, and each gets a page of their own", () => {
  let s = createGame(mk(5), { sideBets: false }, 90);
  for (let i = 0; i < 5; i++) {
    s = toExplain(s);
    const r = s.current!;
    const bluffers = r.speakOrder.filter((id) => id !== r.honestId);
    s = reduce(s, { type: "NEXT_SPEAKER" }, deps);
    if (i === 0) s = reduce(s, { type: "TAG_SUSPECT", byPlayerId: r.judgeId, targetId: bluffers[1] }, deps);
    s = speakAll(s);
    s = reduce(s, { type: "ACCUSE", byPlayerId: r.judgeId, targetId: i % 2 ? r.honestId : bluffers[0] }, deps);
    if (i === 0) s = reduce(s, { type: "POINTED", playerIds: [bluffers[2]] }, deps);
    s = reduce(s, { type: "NEXT_ROUND" }, deps);
  }
  const c = careers(s);
  const sum = (k: keyof (typeof c)[string]) => Object.values(c).reduce((n, x) => n + x[k], 0);
  ok(sum("sawThrough") === 2 && sum("misled") === 3 && sum("fooled") === 3 && sum("believed") === 2 && sum("doubted") === 3, "each round's judge, honest one and winner are counted once");
  ok(sum("caught") === 1 && sum("spotted") === 1 && sum("unheard") === 5 * 3 - 3 - 1, `the tag, the finger and the unheard ones too (${sum("unheard")})`);
  const t = traits(c);
  ok(Object.keys(t).length === 5 && Object.entries(t).every(([id, k]) => k === "came" || c[id][k] > 0), `everyone has a page, for something they did (${Object.values(t).join()})`);
  ok(new Set(Object.values(t)).size >= 4, "and hardly two the same");
  ok(Object.values(traits(careers(createGame(mk(3), {}, 1)))).every((k) => k === "came"), "nobody played: they were at the table");
});

await test("straightface: the questions, the tips and tonight's pages: both languages, short enough for their place, nothing about drinking", () => {
  const wide = (x: string) => [...x].reduce((n, c) => n + (c > "⺀" ? 2 : 1), 0);
  const both = (what: string, list: { zh: string; en: string }[], max: number) => {
    ok(list.every((x) => !!x.zh.trim() && !!x.en.trim()), `${what}: in both languages`);
    ok(new Set(list.map((x) => x.zh)).size === list.length && new Set(list.map((x) => x.en)).size === list.length, `${what}: no two the same`);
    ok(list.every((x) => wide(x.zh) <= max && wide(x.en) <= max), `${what}: short enough (${list.filter((x) => wide(x.zh) > max || wide(x.en) > max).map((x) => x.en).join(" | ")})`);
    // ("slow down" and "write it down" are no drinks)
    ok(list.every((x) => !DRINKS({ zh: x.zh, en: x.en.replace(/(slow|write it|look) down/gi, "") })), `${what}: nothing about drinking (a family's table reads them too)`);
  };
  both("questions", ASKS, 56);
  both("bluffers' tips", BLUFF_TIPS, 70);
  both("the honest one's tips", HONEST_TIPS, 70);
  ok(ASKS.length >= 40, `enough questions for a night (${ASKS.length})`);
  const senses = Object.values(SENSES).flat();
  both("tonight's meanings", senses.map((x) => x.means), 70);
  both("how to use them", senses.map((x) => x.use), 80);
  ok(senses.every((x) => x.use.zh.includes("{name}") && x.use.en.includes("{name}")), "every example uses the name");
  // one table: nobody gets the tip their neighbour has
  for (let round = 0; round < 6; round++) {
    const got = Array.from({ length: 8 }, (_, seat) => oneOf(BLUFF_TIPS, round, seat).zh);
    ok(new Set(got).size === got.length, `round ${round + 1}: eight bluffers, eight tips`);
  }
});

await test("straightface: every word on the screens exists in Chinese and English, with the same blanks to fill", () => {
  for (const [key, x] of Object.entries(WORDS)) {
    ok(!!x.zh.trim() && !!x.en.trim(), `${key}: in both languages`);
    const blanks = (t: string) => [...new Set(t.match(/\{\w+\}/g) ?? [])].sort().join();
    ok(blanks(x.zh) === blanks(x.en), `${key}: the same blanks (${blanks(x.zh)} / ${blanks(x.en)})`);
  }
});

await test("straightface: 3 players skip the bets; guards hold", () => {
  let s = speakAll(toExplain(createGame(mk(3), {}, 15)));
  ok(s.phase === "accuse", "3 players: straight to accuse");
  s = toExplain(createGame(mk(5), {}, 16));
  const r = s.current!;
  const other = r.speakOrder[0];
  throws(() => reduce(s, { type: "TAG_SUSPECT", byPlayerId: other, targetId: r.speakOrder[1] }, deps), "only the judge", "a non-judge cannot tag");
  s = speakAll(s);
  throws(() => reduce(s, { type: "BET", playerId: r.judgeId, targetId: other }, deps), "judge", "the judge cannot bet");
  throws(() => reduce(s, { type: "BET", playerId: other, targetId: other }, deps), "another", "nobody bets on themselves");
  throws(() => reduce(s, { type: "ACCUSE", byPlayerId: other, targetId: r.honestId }, deps), "only the judge", "a non-judge cannot accuse");
  throws(() => reduce(s, { type: "ACCUSE", byPlayerId: r.judgeId, targetId: r.judgeId }, deps), "accuse a speaker", "the judge cannot accuse themselves");
});

await test("straightface: NEXT_ROUND twice is refused, START_ROUND from reveal is refused, between → the next round", () => {
  let s = speakAll(toExplain(createGame(mk(4), {}, 25)));
  const r = s.current!;
  s = reduce(s, { type: "CLOSE_BETS", byPlayerId: r.judgeId }, deps);
  s = reduce(s, { type: "ACCUSE", byPlayerId: r.judgeId, targetId: r.speakOrder[0] }, deps);
  throws(() => reduce(s, { type: "START_ROUND" }, deps), "not allowed in reveal", "no new round straight from the reveal");
  s = reduce(s, { type: "NEXT_ROUND" }, deps);
  ok(s.phase === "between" && s.rounds.length === 1, "the round is recorded once");
  ok(publicView(s, deps).reveal?.honestId === r.honestId, "the reveal stays on screen in between");
  throws(() => reduce(s, { type: "NEXT_ROUND" }, deps), "not allowed in between", "a double tap is refused");
  const t = reduce(s, { type: "START_ROUND" }, deps);
  ok(t.current!.index === 1 && t.current!.judgeId === t.judgeOrder[1] && t.current!.judgeId !== r.judgeId, "the next round has the next judge");
});

/* ---------- the views never leak ---------- */

await test("straightface: the public view has no roles, no definition, no honest id before the reveal", () => {
  let s = toExplain(createGame(mk(5), {}, 21));
  const json = JSON.stringify(publicView(s, deps));
  ok(!json.includes('"honestId"') && !json.includes('"suspectId"'), "no honest id, no tag in the public view");
  ok(!json.includes(cards.find((c) => c.id === s.current!.cardId)!.definition.zh), "no definition in the public view");
  ok(publicView(s, deps).term !== null, "the term is public");
  s = speakAll(s);
  const r = s.current!;
  s = reduce(s, { type: "CLOSE_BETS", byPlayerId: r.judgeId }, deps);
  s = reduce(s, { type: "ACCUSE", byPlayerId: r.judgeId, targetId: r.speakOrder[0] }, deps);
  const reveal = publicView(s, deps).reveal!;
  ok(reveal.honestId === r.honestId && reveal.funFact.zh.length > 0, "the reveal carries the honest player and the fun fact");
});

await test("straightface: a bluffer never sees the definition, the honest never sees seeds, nobody sees a part before their turn", () => {
  let s = reduce(createGame(mk(5), {}, 22), { type: "START_ROUND" }, deps);
  const r = s.current!;
  const first = r.peekQueue[0];
  const second = r.peekQueue[1];
  ok(privateView(s, first, deps).mayPeekNow && privateView(s, first, deps).role !== null, "the one holding the phone may peek and sees their part");
  ok(!privateView(s, second, deps).mayPeekNow && privateView(s, second, deps).role === null && privateView(s, second, deps).definition === null, "the next in line sees nothing yet");
  ok(privateView(s, first, deps).definition !== null === (first === r.honestId), "the definition shows to the holder only if honest");
  while (s.phase === "peek") s = reduce(s, { type: "PEEKED", playerId: s.current!.peekQueue[0] }, deps);
  for (const p of s.players) {
    const v = privateView(s, p.id, deps);
    ok(v.level === r.level, "every phone knows the level");
    if (p.id === r.honestId) ok(v.definition !== null && v.bluffSeeds === null, "honest: definition, no seeds");
    else if (p.id === r.judgeId) ok(v.role === "judge" && v.definition === null && v.canTag, "judge: no definition, may tag");
    else ok(v.role === "bluffer" && v.definition === null && v.bluffSeeds?.length === 2, "bluffer: two seeds, no definition");
    if (p.id !== r.judgeId) ok(v.suspectId === null, "only the judge sees the tag");
  }
  let e = reduce(createGame(mk(4), { bluffSeeds: false }, 23), { type: "START_ROUND" }, deps);
  while (e.phase === "peek") e = reduce(e, { type: "PEEKED", playerId: e.current!.peekQueue[0] }, deps);
  const bluffer = e.current!.speakOrder.find((id) => id !== e.current!.honestId)!;
  ok(privateView(e, bluffer, deps).bluffSeeds === null, "expert mode: no seeds");
});

await test("straightface: every phase × every role × both modes leaks nothing to the wrong phone", () => {
  for (const mode of ["pass", "online"] as const) {
    for (let seedN = 1; seedN <= 6; seedN++) {
      let s = reduce(createGame(mk(5), { mode }, 100 + seedN), { type: "START_ROUND", level: ((seedN % 3) + 1) as 1 | 2 | 3 }, deps);
      const r = s.current!;
      const card = cards.find((c) => c.id === r.cardId)!;
      const check = (label: string) => {
        for (const p of s.players) {
          const v = privateView(s, p.id, deps);
          const json = JSON.stringify(v);
          const revealed = ["reveal", "between", "finished"].includes(s.phase);
          if (p.id !== r.honestId && !revealed) ok(!json.includes(card.definition.zh) && !json.includes(card.definition.en), `${mode} ${label}: ${p.id} never sees the definition`);
          if (p.id !== r.judgeId) ok(v.suspectId === null, `${mode} ${label}: ${p.id} never sees the tag`);
          ok(!("honestId" in (v as unknown as Record<string, unknown>)), `${mode} ${label}: no honestId field on a phone`);
        }
        const pub = JSON.stringify(publicView(s, deps));
        if (!["reveal", "between", "finished"].includes(s.phase)) ok(!pub.includes('"honestId"') && !pub.includes(card.definition.zh), `${mode} ${label}: the TV is blind until the reveal`);
      };
      check("peek");
      while (s.phase === "peek") s = reduce(s, { type: "PEEKED", playerId: s.current!.peekQueue[0] }, deps);
      check("explain");
      s = reduce(s, { type: "NEXT_SPEAKER" }, deps);
      s = reduce(s, { type: "TAG_SUSPECT", byPlayerId: r.judgeId, targetId: r.speakOrder[1] }, deps);
      check("explain+tag");
      s = speakAll(s);
      check("bets");
      s = reduce(s, { type: "CLOSE_BETS", byPlayerId: r.judgeId }, deps);
      check("accuse");
      s = reduce(s, { type: "ACCUSE", byPlayerId: r.judgeId, targetId: r.speakOrder[0] }, deps);
      check("reveal");
    }
  }
});

/* ---------- a whole game ---------- */

await test("straightface: a whole game rotates the judge, never repeats a card, ends finished", () => {
  let s = createGame(mk(6), {}, 31);
  const judges: string[] = [];
  const used = new Set<string>();
  while (s.phase !== "finished") {
    s = reduce(s, { type: "START_ROUND", level: ((judges.length % 3) + 1) as 1 | 2 | 3 }, deps);
    const r = s.current!;
    judges.push(r.judgeId);
    ok(!used.has(r.cardId), `card ${r.cardId} not dealt twice`);
    used.add(r.cardId);
    while (s.phase === "peek") s = reduce(s, { type: "PEEKED", playerId: s.current!.peekQueue[0] }, deps);
    s = speakAll(s);
    if (s.phase === "bets") s = reduce(s, { type: "CLOSE_BETS", byPlayerId: r.judgeId }, deps);
    s = reduce(s, { type: "ACCUSE", byPlayerId: r.judgeId, targetId: r.speakOrder[0] }, deps);
    s = reduce(s, { type: "NEXT_ROUND" }, deps);
  }
  ok(judges.length === 6 && new Set(judges).size === 6, "every player judged once");
  ok(s.rounds.length === 6, "six rounds recorded");
  ok(Object.values(s.scores).reduce((a, b) => a + b, 0) > 0, "points were scored");
  const board = leaderboard(s);
  ok(board[0].score >= board[5].score && board[0].place === 1, "the leaderboard is sorted");
  throws(() => reduce(s, { type: "START_ROUND" }, deps), "", "no round after the last");
});

await test("straightface: the leaderboard breaks ties by who fooled the judge more, then shares the place", () => {
  const g = createGame(mk(4), {}, 32);
  const [a, b, c, d] = g.players.map((p) => p.id);
  // a and b both on 2 points; a fooled a judge once, b never did; c and d tied on 0 with nothing to split them
  const s: GameState = { ...g, phase: "finished", scores: { [a]: 2, [b]: 2, [c]: 0, [d]: 0 }, rounds: [fakeRound(0, c, d, a), fakeRound(1, d, b, b)] };
  const board = leaderboard(s);
  ok(board.map((x) => x.id).join() === [a, b, c, d].join(), `order: ${board.map((x) => x.id).join()}`);
  ok(board.map((x) => x.place).join() === "1,2,3,3", `places: ${board.map((x) => x.place).join()}`);
  ok(board[0].fooled === 1, "the tie-break counted");
});

/* ---------- 自己出题: the players' own words ---------- */

const ownOf = (ids: string[]): OwnCard[] => ids.map((id) => ({ id: OWN_PREFIX + id, authorId: id, term: `${id} word`, definition: `what ${id} means`, fact: id === "p0" ? "" : `a story from ${id}` }));

/** A whole pass-mode game played straight through; each round's state at its reveal. */
function playAll(state: GameState, accuse: (r: RoundState) => string): RoundState[] {
  let s = state;
  const seen: RoundState[] = [];
  while (s.phase !== "finished") {
    s = speakAll(toExplain(s));
    const r = s.current!;
    if (s.phase === "bets") s = betAll(s, (id) => r.speakOrder.find((x) => x !== id)!);
    s = reduce(s, { type: "ACCUSE", byPlayerId: r.judgeId, targetId: accuse(s.current!) }, deps);
    seen.push(s.current!);
    s = reduce(s, { type: "NEXT_ROUND" }, deps);
  }
  return seen;
}

await test("straightface: own words come first, never in the round their writer judges, and every one gets played", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const n = 3 + (seed % 7);
    const players = mk(n);
    const g: GameState = { ...createGame(players, { mode: "pass", sideBets: true }, seed), ownCards: ownOf(players.map((p) => p.id)) };
    const rounds = playAll(g, (r) => r.speakOrder.find((id) => id !== r.suspectId)!);
    const own = rounds.filter((r) => isOwn(r.cardId));
    ok(own.length === n, `seed ${seed}, ${n} players all wrote: all ${n} words played (${own.length})`);
    ok(rounds.every((r) => !r.authorId || (r.authorId !== r.judgeId && r.cardId === OWN_PREFIX + r.authorId)), `seed ${seed}: no judge ever had their own word`);
    ok(new Set(rounds.map((r) => r.cardId)).size === rounds.length, `seed ${seed}: no word twice`);
  }
  // two of five wrote: their words open the game, the bank fills the rest
  const g5: GameState = { ...createGame(mk(5), { mode: "pass", sideBets: true }, 9), ownCards: ownOf(["p1", "p3"]) };
  const r5 = playAll(g5, (r) => r.honestId);
  ok(r5.slice(0, 2).every((r) => isOwn(r.cardId)) && r5.slice(2).every((r) => !isOwn(r.cardId) && !r.authorId), `own words first, then the bank (${r5.map((r) => r.cardId).join()})`);
  // one word, written by the first judge: it waits for a round its writer doesn't judge
  const g3 = createGame(mk(3), { mode: "pass" }, 4);
  const first = g3.judgeOrder[0];
  const r3 = playAll({ ...g3, ownCards: ownOf([first]) }, (r) => r.honestId);
  ok(!isOwn(r3[0].cardId) && isOwn(r3[1].cardId) && r3[1].authorId === first, `the first judge's word comes in round 2 (${r3.map((r) => r.cardId).join()})`);
});

await test("straightface: an own word's writer knows it: sits out the bets; the honest one is still dealt at random", () => {
  let honestWrote = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const players = mk(5);
    let s: GameState = { ...createGame(players, { mode: "pass", sideBets: true, bluffSeeds: true }, seed), ownCards: ownOf(players.map((p) => p.id)) };
    s = toExplain(s);
    const r = s.current!;
    const author = r.authorId!;
    ok(!!author && author !== r.judgeId, `seed ${seed}: a writer, not the judge`);
    if (r.honestId === author) honestWrote += 1;
    const mine = privateView(s, author, deps);
    ok(mine.wrote && !privateView(s, r.judgeId, deps).wrote, `seed ${seed}: the writer's phone knows it's theirs, the judge's doesn't`);
    const bluffer = r.speakOrder.find((id) => id !== r.honestId)!;
    const bv = privateView(s, bluffer, deps);
    ok(!bv.definition && Array.isArray(bv.bluffSeeds) && bv.bluffSeeds.length === 0, `seed ${seed}: no seeds for a player's word`);
    const hv = privateView(s, r.honestId, deps);
    ok(hv.definition?.zh === `what ${author} means` && hv.definition?.en === hv.definition?.zh, `seed ${seed}: the honest one reads the writer's meaning, the same in both languages`);
    const pub = publicView(s, deps);
    ok(pub.own && pub.authorId === null && pub.pack === "own", `seed ${seed}: the table knows it's a player's word, not whose`);
    s = speakAll(s);
    ok(!s.current!.betQueue.includes(author) && publicView(s, deps).betsExpected === s.current!.speakOrder.length - 1, `seed ${seed}: the writer sits out the bets`);
    throws(() => reduce({ ...s, current: { ...s.current!, betQueue: [author, ...s.current!.betQueue] } }, { type: "BET", playerId: author, targetId: r.honestId === author ? bluffer : r.honestId }, deps), "knows it", `seed ${seed}: a writer's bet is refused`);
    s = betAll(s, (id) => s.current!.speakOrder.find((x) => x !== id)!);
    s = reduce(s, { type: "ACCUSE", byPlayerId: r.judgeId, targetId: r.honestId }, deps);
    ok(publicView(s, deps).authorId === author, `seed ${seed}: at the reveal, who wrote it`);
  }
  ok(honestWrote > 0 && honestWrote < 40, `the writer is the honest one only sometimes (${honestWrote} of 40)`);
  ok(cleanOwn("  a\u0000b \n c  ", 4) === "a b" && cleanOwn("一二三四五六", 3) === "一二三" && cleanOwn(null, 5) === "", `typed text is cleaned and cut by characters (${JSON.stringify(cleanOwn("  a\u0000b \n c  ", 4))})`);
});

await test("straightface: tonight's titles: top score, best bluffer, best bets; shared when tied, empty when unearned", () => {
  const g = createGame(mk(4), {}, 32);
  const [a, b, c, d] = g.players.map((p) => p.id);
  const bet = (r: RoundState, bets: Record<string, string>): RoundState => ({ ...r, bets });
  // judge, honest one, accused: a fooled two judges and b one; c bet on the honest one twice, a, b and d once each
  const rounds = [
    bet(fakeRound(0, c, d, a), { [b]: d, [a]: b }),
    bet(fakeRound(1, d, c, a), { [b]: a, [a]: c }),
    bet(fakeRound(2, a, d, b), { [c]: d, [d]: c }),
    bet(fakeRound(3, b, a, a), { [c]: a, [d]: a }),
  ];
  const s: GameState = { ...g, phase: "finished", scores: { [a]: 5, [b]: 5, [c]: 3, [d]: 1 }, rounds };
  const w = awards(s);
  ok(w.top.join() === a, `top: one on top after the tie-break (${w.top})`);
  ok(w.bluffer.join() === a && w.fooled[a] === 2 && w.fooled[b] === 1, `best bluffer: a, twice (${w.bluffer} ${JSON.stringify(w.fooled)})`);
  ok(w.bettor.join() === c && w.rightBets[c] === 2 && w.rightBets[a] === 1 && w.rightBets[b] === 1 && w.rightBets[d] === 1, `best bets: c, twice (${w.bettor} ${JSON.stringify(w.rightBets)})`);
  const tied = awards({ ...s, scores: { [a]: 4, [b]: 4, [c]: 0, [d]: 0 }, rounds: [fakeRound(0, c, d, a), fakeRound(1, d, c, b)] });
  ok(tied.top.join() === [a, b].join() && tied.bluffer.join() === [a, b].join(), `shared when tied (${tied.top} / ${tied.bluffer})`);
  ok(tied.bettor.length === 0, "no bets tonight: nobody gets the bets title");
  const none = awards({ ...s, scores: { [a]: 0, [b]: 0, [c]: 0, [d]: 0 }, rounds: [fakeRound(0, c, d, d)] });
  ok(none.top.length === 0 && none.bluffer.length === 0, "nobody scored, nobody fooled a judge: no titles");
  const gone = awards({ ...s, players: s.players.filter((p) => p.id !== a) });
  ok(!gone.top.includes(a) && !gone.bluffer.includes(a) && gone.bluffer.join() === b, `someone who left takes no title (${gone.bluffer})`);
});

/* ---------- online: the same engine behind the rooms server (src/shared/engine/games/straightface.ts) ---------- */

let clock = 1_000_000;
let roomSeed = 11;
const roomHost = { now: () => clock, rand: () => ((roomSeed = (roomSeed * 16807) % 2147483647) / 2147483647) };
const NAMES = ["Amy", "Ben", "Cat", "Dan", "Eve", "Fay", "Gus", "Hal", "Ivy", "Jo", "Kim"];

/** A table of n phones at one room, the first one hosting. */
function table(n: number) {
  const eng = new RoomEngine(freshRoom("SFON", clock), roomHost);
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  ok(eng.hello(ids[0], NAMES[0], true) === null, "the host opens the table");
  ids.slice(1).forEach((id, i) => ok(eng.hello(id, NAMES[i + 1], false) === null, `${id} sits down`));
  eng.flush();
  const events: RoomEvent[] = [];
  const act = (pid: string, a: Action) => {
    eng.act(pid, a);
    const o = eng.flush();
    events.push(...o.events);
    return o;
  };
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => act(pid, { a: "g", g: { x, ...rest } });
  const view = (pid: string) => eng.view(pid).game as StraightFaceView;
  const advance = (ms: number) => {
    clock += ms;
    eng.due();
    events.push(...eng.flush().events);
  };
  const pens = () => events.filter((e): e is PenaltyEvent => e.k === "penalty");
  /** who has which part this round, as their own phones say */
  const parts = () => {
    const v = view(ids[0]);
    const judge = v.table?.judgeId ?? "";
    const inGame = v.players;
    const honest = inGame.find((id) => view(id).me?.role === "honest") ?? "";
    return { judge, honest, bluffers: inGame.filter((id) => id !== judge && id !== honest) };
  };
  return { eng, ids, act, g, view, advance, events, pens, parts };
}
type Table = ReturnType<typeof table>;

function dealOnline(t: Table, packs = ["trivia", "food", "vancouver"]) {
  t.act(t.ids[0], { a: "start", game: "straightface" });
  t.g(t.ids[0], "config", { packs });
  t.g(t.ids[0], "deal");
}
function peekAll(t: Table) {
  for (const id of t.view(t.ids[0]).players) t.g(id, "peeked");
}
function speakOnline(t: Table) {
  const { judge } = t.parts();
  for (let i = 0; i < 12 && t.view(judge).phase === "explain"; i++) t.g(judge, "next", { at: t.eng.view(judge).game && (t.eng.d.game!.s as { g: GameState }).g.current!.speakerIdx });
}


await test("straightface online: on the board, the host deals, everyone reads their own part at once", () => {
  ok(ONLINE_GAMES.includes("straightface") && ONLINE_MIN.straightface === 3, "an online game for three or more");
  const t = table(5);
  dealOnline(t);
  const v = t.view("p1");
  ok(v.phase === "peek" && v.players.length === 5 && !!v.table?.term, `dealt: ${v.phase}`);
  const { judge, honest, bluffers } = t.parts();
  ok(!!judge && !!honest && bluffers.length === 3, "one judge, one honest, three bluffers");
  const card = CARDS.find((c) => c.term.zh === v.table!.term!.zh)!;
  ok(!!card && ["trivia", "food", "vancouver"].includes(card.pack), `dealt from the packs the host picked (${card?.pack})`);
  ok(t.view(honest).me?.definition?.en === card.definition.en, "the honest phone has the real meaning straight away (no queue online)");
  for (const id of [judge, ...bluffers]) ok(!JSON.stringify(t.view(id)).includes(card.definition.en), `${id}'s phone never carries the real meaning`);
  for (const id of bluffers) ok(t.view(id).me?.role === "bluffer" && (t.view(id).me?.bluffSeeds?.length ?? 0) === 2, `${id} bluffs, with two seeds`);
  ok(t.view(judge).me?.role === "judge" && t.view(judge).me?.definition === null, "the judge knows only the word");
  const tv = t.view("tv-somewhere");
  ok(tv.me === null && tv.table?.reveal === null && tv.facts === null && !JSON.stringify(tv).includes(card.definition.en), "a big screen: the word, nobody's part, nothing of who is honest");
  ok(!JSON.stringify(t.eng.view("p1")).includes(`"seed"`), "the deal's seed stays on the server");
  // got it: once all four have, the explanations start; a second tap is nothing
  const before = t.view(judge).stepAt;
  clock += 1000;
  t.g(bluffers[0], "peeked");
  ok(t.view(judge).table?.peekedCount === 1, "one ready");
  t.g(bluffers[0], "peeked");
  ok(t.view(judge).table?.peekedCount === 1, "a second tap counts once");
  t.g(judge, "peeked");
  ok(t.view(judge).table?.peekedCount === 1, "the judge has nothing to read");
  for (const id of [honest, ...bluffers.slice(1)]) t.g(id, "peeked");
  ok(t.view(judge).phase === "explain" && t.view(judge).stepAt > before, "everyone has read theirs: explaining, a new clock");
  ok(t.view(honest).me?.definition?.en === card.definition.en, "the honest one can still look at it while explaining");
});

await test("straightface online: the host can start without the slow ones; who may press what", () => {
  const t = table(4);
  dealOnline(t);
  const { judge, honest, bluffers } = t.parts();
  t.g([judge, honest, ...bluffers].find((id) => id !== "p0")!, "force");
  ok(t.view(judge).phase === "peek", "only the host forces the start");
  t.g("p0", "force");
  ok(t.view(judge).phase === "explain", "the host starts the explanations");
  ok(t.view(honest).me?.definition !== null, "whoever hadn't pressed got it still has their part");
  // before the first speaker, the judge (or the host) starts; a speaker can't
  const sp = () => (t.eng.d.game!.s as { g: GameState }).g.current!.speakerIdx;
  const order = t.view(judge).table!.speakOrder;
  const notHostOrJudge = order.find((id) => id !== "p0") ?? order[0];
  if (notHostOrJudge !== judge && notHostOrJudge !== "p0") {
    t.g(notHostOrJudge, "next", { at: -1 });
    ok(sp() === -1, "a speaker can't start the explanations");
  }
  t.g(judge, "next", { at: 7 });
  ok(sp() === -1, "a press for another speaker moves nothing");
  t.g(judge, "next", { at: -1 });
  ok(sp() === 0 && t.view(judge).table?.speakerId === order[0], "the judge starts: the first speaker is up");
  // the one speaking says done, the judge presses next at the same moment: one step
  t.g(order[0], "next", { at: 0 });
  t.g(judge, "next", { at: 0 });
  ok(sp() === 1, `two presses for the same speaker move on once (${sp()})`);
  // the tag: the judge's, once, on a speaker; nobody else sees it
  t.g(order[1], "tag", { target: order[0] });
  ok(t.view(judge).me?.suspectId === null, "only the judge tags");
  t.g(judge, "tag", { target: order[0] });
  ok(t.view(judge).me?.suspectId === order[0], "the judge tagged");
  ok(!JSON.stringify(t.view(order[1])).includes(`"suspectId":"${order[0]}"`) && t.view("tv").me === null, "the tag stays on the judge's phone");
  t.g(judge, "tag", { target: order[1] });
  ok(t.view(judge).me?.suspectId === order[0], "one tag a round");
  ok(bluffers.length === 2, "four players: two bluffers");
});

await test("straightface online: bets at once, the judge's verdict, penalties after the reveal, the master bluffer's pick", () => {
  const t = table(5);
  dealOnline(t);
  peekAll(t);
  const { judge, honest, bluffers } = t.parts();
  speakOnline(t);
  ok(t.view(judge).phase === "bets", `five players: side bets (${t.view(judge).phase})`);
  t.g(judge, "bet", { target: honest });
  ok(t.view(judge).table?.betsPlaced === 0, "the judge doesn't bet");
  t.g(bluffers[0], "bet", { target: bluffers[0] });
  ok(t.view(judge).table?.betsPlaced === 0, "nobody bets on themselves");
  t.g(bluffers[0], "bet", { target: honest });
  t.g(bluffers[0], "bet", { target: bluffers[1] });
  ok(t.view(judge).table?.betsPlaced === 1, "one bet each");
  ok(t.view(judge).facts === null && !JSON.stringify(t.view(judge)).includes(`"bets":{"${bluffers[0]}"`), "bets stay secret until the reveal");
  t.g(bluffers[1], "close");
  ok(t.view(judge).phase === "bets", "only the judge (or the host) stops the bets");
  // the judge names a bluffer: fooled
  t.g(bluffers[0], "accuse", { target: bluffers[1] });
  ok(t.view(judge).phase === "bets", "only the judge accuses");
  t.g(judge, "accuse", { target: bluffers[1] });
  const v = t.view(judge);
  ok(v.phase === "reveal" && v.facts?.accusedId === bluffers[1] && v.facts?.honestId === honest, "the reveal: who was named, who was honest");
  ok(v.table?.reveal?.result.lines.length === 0 && v.table?.reveal?.result.penalties.length === 0, "no server wording in the view (each phone words it with names)");
  const lines = roundLines(v.facts!, (id) => NAMES[Number(id.slice(1))]);
  ok(lines.preLines[0].en.includes(NAMES[Number(judge.slice(1))]) && lines.lines[0].en.includes("fooled"), `worded with the names: ${lines.lines[0].en}`);
  ok(v.table!.scores[bluffers[1]] === v.facts!.level, "the named bluffer scored");
  const showing = GAVEL_MS + runningTime(v.table!.speakOrder, bluffers[1], honest);
  ok(t.pens().length === 0, "no penalty before every phone has shown the honest one");
  t.advance(showing - 100);
  ok(t.pens().length === 0, `nor while the books are still opening (${showing} ms)`);
  t.advance(1000);
  const fooled = t.pens().find((p) => p.who.includes(judge));
  ok(!!fooled && !DRINKS(fooled.note) && fooled.kind === "sip", "then the fooled judge's penalty");
  ok(v.master === bluffers[1] && t.view(honest).master === bluffers[1], "the bluffer who fooled the judge picks someone");
  // the round can't move on under the pick, except by the host
  if (judge !== "p0") {
    t.g(judge, "round");
    ok(t.view(judge).phase === "reveal", "the judge waits for the pick");
  }
  t.g(bluffers[0], "pick", { target: honest });
  ok(t.view(judge).master === bluffers[1], "only the master bluffer picks");
  t.g(bluffers[1], "pick", { target: bluffers[1] });
  ok(t.view(judge).master === bluffers[1], "not themselves");
  const n = t.pens().length;
  t.g(bluffers[1], "pick", { target: honest });
  ok(t.pens().length === n + 1 && t.pens()[n].who.join() === honest && !DRINKS(t.pens()[n].note), "the pick lands on the one picked");
  ok(t.view(judge).master === null && t.view(judge).picked === honest, "picked, once");
  t.g(bluffers[1], "pick", { target: judge });
  ok(t.pens().length === n + 1, "a second pick is nothing");
  // the host makes the next words harder; the judge moves on, and the next round is dealt at once
  const b = t.view(judge);
  ok(!!b.nextJudge && b.nextJudge !== judge, `the button says who judges next: ${b.nextJudge}`);
  const someoneElse = t.ids.find((id) => id !== judge && id !== "p0")!;
  t.g(someoneElse, "config", { level: 1 });
  t.g("p0", "config", { level: 3 });
  t.g(someoneElse, "round");
  ok(t.view(judge).phase === "reveal" && t.view(judge).setup.level === 3, "only the judge or the host moves on, only the host sets the difficulty");
  t.g(judge, "round");
  const r2 = t.view(judge);
  ok(r2.phase === "peek" && r2.table?.judgeId === b.nextJudge && r2.table?.roundNumber === 2, "round two, its judge up, no stop in between");
  ok(r2.table?.level === 3 || CARDS.filter((c) => c.level === 3 && ["trivia", "food", "vancouver"].includes(c.pack)).length < 2, "dealt at the difficulty the host set");
});

await test("straightface online: with the table's own penalty, nothing says drink; a right judge, a tag on a bluffer", () => {
  const t = table(4);
  t.act("p0", { a: "penalty", text: "做十个深蹲" });
  dealOnline(t);
  peekAll(t);
  const { judge, honest, bluffers } = t.parts();
  const sp = () => (t.eng.d.game!.s as { g: GameState }).g.current!.speakerIdx;
  t.g(judge, "next", { at: -1 });
  t.g(judge, "tag", { target: bluffers[0] });
  while (t.view(judge).phase === "explain") t.g(judge, "next", { at: sp() });
  t.g(judge, "close");
  t.g(judge, "accuse", { target: bluffers[0] });
  ok(t.view(judge).phase !== "reveal", "the tagged one can't be named");
  t.g(judge, "accuse", { target: honest });
  ok(t.view(judge).phase === "reveal" && t.view(judge).master === null, "a right judge: nobody to pick");
  t.advance(12_000);
  const caught = t.pens().find((p) => p.who.includes(bluffers[0]));
  ok(!!caught && !DRINKS(caught.note), `the tagged bluffer's penalty, no drinking in it (${caught?.note?.en})`);
  ok(t.pens().every((p) => !DRINKS(p.note)), "no note says drink");
  ok(!JSON.stringify(t.view(judge)).match(/喝一口|Drink\./), "no drinking line anywhere in the view");
});

await test("straightface online: someone leaves: a bluffer drops out, a round that needs them is dealt again, too few ends it", () => {
  // a bluffer who is speaking leaves: the next one is up, and the bets don't wait for them
  let t = table(5);
  dealOnline(t);
  peekAll(t);
  let p = t.parts();
  const sp = () => (t.eng.d.game!.s as { g: GameState }).g.current!.speakerIdx;
  t.g(p.judge, "next", { at: -1 });
  const order = t.view(p.judge).table!.speakOrder;
  const leaver = order.find((id) => id !== "p0" && id !== p.honest)!;
  while (t.view(p.judge).table!.speakerId !== leaver) t.g(p.judge, "next", { at: sp() });
  const after = order[order.indexOf(leaver) + 1] ?? null;
  t.act(leaver, { a: "leave" });
  const v = t.view(p.judge);
  ok(!v.players.includes(leaver) && !v.table!.speakOrder.includes(leaver), "out of the game");
  ok(after ? v.table!.speakerId === after : v.phase !== "explain", "whoever was after them is up");
  ok(v.table!.roundsPlanned === 4, `four judges left: four rounds (${v.table!.roundsPlanned})`);
  // the judge leaves mid-round (the host can too: the table gets a new host): called off, dealt again
  t = table(5);
  dealOnline(t);
  p = t.parts();
  const firstCard = t.view("p1").table!.term!.zh;
  t.act(p.judge, { a: "leave" });
  const still = t.ids.find((id) => id !== p.judge)!;
  const w = t.view(still);
  ok(w.phase === "lobby" && w.nextJudge !== null && w.nextJudge !== p.judge && !w.players.includes(p.judge), `the judge left: the round is off, someone else judges next (${w.phase})`);
  t.g(t.eng.view(still).host, "start");
  ok(t.view(still).phase === "peek" && t.view(still).table!.term!.zh !== firstCard && t.view(still).table!.judgeId === w.nextJudge, "a new card, the next judge");
  // the honest one leaves: called off too, and the same judge deals again
  t = table(4);
  dealOnline(t);
  p = t.parts();
  t.act(p.honest, { a: "leave" });
  ok(t.view(p.judge).phase === "lobby", "the honest one left: the round is off");
  ok(t.view(p.judge).nextJudge === p.judge, "the same judge again");
  // down to two: the game is over
  t = table(3);
  dealOnline(t);
  const gone = t.ids.find((id) => id !== "p0")!;
  t.act(gone, { a: "leave" });
  ok(t.view("p0").phase === "finished", "two left: game over");
  t.g("p0", "again");
  ok(t.view("p0").phase === "setup", "the host goes again from the setup");
});

await test("straightface online: a seat that only watches is no part of it; a whole game, everyone judges once", () => {
  const t = table(5);
  t.act("p3", { a: "watch", on: true });
  dealOnline(t);
  const v = t.view("p3");
  ok(!v.players.includes("p3") && v.me === null && v.players.length === 4, "the watcher isn't dealt in");
  t.g("p3", "peeked");
  ok(t.view("p0").table!.peekedCount === 0, "and makes no moves");
  const judges: string[] = [];
  for (let round = 0; round < 6 && t.view("p0").phase !== "finished"; round++) {
    const p = t.parts();
    judges.push(p.judge);
    peekAll(t);
    speakOnline(t);
    if (t.view(p.judge).phase === "bets") for (const id of t.view(p.judge).table!.speakOrder) t.g(id, "bet", { target: p.honest === id ? p.bluffers[0] : p.honest });
    t.g(p.judge, "accuse", { target: p.bluffers[0] });
    if (t.view(p.judge).master) t.g("p0", "round");
    else t.g(p.judge, "round");
    if (t.view("p0").phase === "between") t.g("p0", "start");
  }
  const end = t.view("p0");
  ok(end.phase === "finished" && new Set(judges).size === 4 && judges.length === 4, `four rounds, four judges (${judges.join()})`);
  ok(end.learned?.length === 4 && end.learned.every((l) => !!l.term.zh && !!l.definition.en && !!l.pack && !!l.level), "the end: every word played, with its meaning, its pack and how hard it was");
  ok(Object.keys(end.night!.careers).length === 4 && JSON.stringify(t.view("tv").night) === JSON.stringify(end.night), "and what everyone did, the same on every screen");
  ok(Object.keys(end.table!.scores).length === 4, "a score for each of the four");
});

await test("straightface online: the host picks how long, and can stop after any round; a big table starts on five", () => {
  const t = table(4);
  t.act("p0", { a: "start", game: "straightface" });
  t.g("p1", "config", { rounds: 3 });
  ok(t.view("p0").setup.rounds === null, "only the host");
  t.g("p0", "config", { rounds: 4 });
  ok(t.view("p0").setup.rounds === null, "only the lengths there are");
  t.g("p0", "config", { rounds: 3, packs: ["trivia", "food"] });
  t.g("p0", "deal");
  ok(t.view("p1").table!.roundsPlanned === 3, "three rounds");
  t.g("p0", "finish");
  ok(t.view("p0").phase === "peek", "not halfway through a round");
  const p = playRound(t);
  t.g(p.judge === "p0" ? "p1" : p.judge, "finish");
  ok(t.view("p0").phase === "reveal", "stopping is the host's");
  t.g("p0", "finish");
  const end = t.view("p2");
  ok(end.phase === "finished" && end.learned?.length === 1 && end.table!.roundsPlanned === 1, "the round on show counts, and tonight's dictionary comes out");
  const big = table(8);
  dealOnline(big);
  ok(big.view("p0").table!.roundsPlanned === 5, `eight people, nobody chose: five rounds (${big.view("p0").table!.roundsPlanned})`);
});

/** One round to its end: everyone reads, the judge hears everyone out, bets go in, the judge names the honest one. */
function playRound(t: Table) {
  const p = t.parts();
  peekAll(t);
  speakOnline(t);
  if (t.view(p.judge).phase === "bets") for (const id of t.view(p.judge).table!.speakOrder) t.g(id, "bet", { target: p.honest === id ? p.bluffers[0] : p.honest });
  t.g(p.judge, "accuse", { target: p.honest });
  return p;
}

await test("straightface online: cards the table has played come last; which card it was shows from the verdict on", () => {
  const packs = ["trivia", "food", "vancouver"];
  const pool = CARDS.filter((c) => packs.includes(c.pack) && !c.adult);
  const fresh = pool[7];
  const others = pool.filter((c) => c.id !== fresh.id).map((c) => c.id);
  const t = table(4);
  const s = () => t.eng.d.game!.s as { seen: string[]; g: GameState | null };
  t.act("p0", { a: "start", game: "straightface" });
  t.g("p0", "config", { packs });
  // two phones hand in what they have played: together, every card in those packs but one (and some junk)
  t.g("p1", "seen", { ids: [...others.slice(0, 30), 42, "not-a-card", null] });
  t.g("p2", "seen", { ids: others.slice(20) });
  t.g("p3", "seen", { ids: "petrichor" });
  ok(s().seen.length === others.length && s().seen.every((id) => others.includes(id)), `the table's played cards, together, real ones only (${s().seen.length} of ${others.length})`);
  ok(!JSON.stringify(t.view("p3")).includes(others[0]), "nobody's phone hears what the others played");
  t.g("p0", "deal");
  ok(t.view("p1").table?.term?.zh === fresh.term.zh, `the one card nobody has played comes up (${t.view("p1").table?.term?.zh})`);
  ok(t.view("p1").cardId === null && t.view("tv").cardId === null, "which card it is stays off the screens until the verdict");
  t.g("p1", "seen", { ids: [fresh.id] });
  ok(!s().seen.includes(fresh.id), "nothing is handed in once the game is on");
  const p = playRound(t);
  ok(t.view("p1").cardId === fresh.id && t.view("tv").cardId === fresh.id && t.view(p.judge).cardId === fresh.id, "the verdict: every screen knows the card (for its numbers and the flag)");
  ok(t.view("p1").awards === null && !t.view("p1").night, "no titles and no pages before the end");
  t.g("p0", "round");
  ok(t.view("p1").phase === "peek" && !!t.view("p1").table?.term && t.view("p1").cardId === null, "every card played: the deal falls back on the played ones, and the new card is hidden again");
  for (let i = 0; i < 6 && t.view("p0").phase !== "finished"; i++) {
    if (t.view("p0").phase === "peek") playRound(t);
    t.g("p0", "round");
    if (t.view("p0").phase === "between") t.g("p0", "start");
  }
  ok(t.view("p0").phase === "finished", "four rounds, then the end");
  const w = t.view("p2").awards;
  ok(!!w && w.top.length > 0 && JSON.stringify(t.view("tv").awards) === JSON.stringify(w), `the end: tonight's titles, the same on every screen (${JSON.stringify(w?.top)})`);
  const played = s().g!.rounds.map((r) => r.cardId);
  ok(new Set(played).size === played.length, `every card was played before, yet none twice in one game (${played.join()})`);
  t.g("p0", "again");
  const tonight = new Set(played);
  ok(s().g === null && s().seen.slice(-tonight.size).every((id) => tonight.has(id)), "again: tonight's cards are remembered for the next game, newest last");
});

await test("straightface online: 自己出题: each phone writes its word before the deal, sees only its own; the deal plays them", () => {
  const t = table(5);
  const S = () => t.eng.d.game!.s as { own: Record<string, unknown>; g: GameState | null };
  t.act("p0", { a: "start", game: "straightface" });
  t.g("p1", "write", { term: "x", definition: "y" });
  ok(!S().own?.p1 && t.view("p1").writing === null, "off: nothing to write, nothing taken");
  t.g("p1", "config", { own: true });
  ok(t.view("p1").writing === null, "only the host turns it on");
  t.g("p0", "config", { own: true });
  ok(t.view("p1").writing?.written.length === 0 && t.view("tv").writing?.mine === null, "on: every phone gets a form; the TV just counts");
  t.g("p1", "write", { term: "  斯文 \n", definition: " 意思是 \u0000 有礼貌 ", fact: "" });
  t.g("p2", "write", { term: "Gobbledygook", definition: "x".repeat(500), fact: "f".repeat(500) });
  t.g("p3", "write", { term: "no meaning", definition: "   " });
  t.g("tv", "write", { term: "screen", definition: "a screen's word" });
  t.g("p4", "write", { term: "走了", definition: "这个人一会儿就走" });
  const mine = (id: string) => t.view(id).writing?.mine ?? null;
  ok(mine("p1")?.term === "斯文" && mine("p1")?.definition === "意思是 有礼貌", `typed text cleaned (${JSON.stringify(mine("p1"))})`);
  ok(mine("p2")?.definition.length === 120 && mine("p2")?.fact.length === 120, "and cut to its length");
  ok(mine("p3") === null && !t.view("tv").writing!.written.includes("tv"), "a word with no meaning, or from a screen, is not taken");
  ok(!JSON.stringify(t.view("p3")).includes("斯文") && !JSON.stringify(t.view("tv")).includes("Gobbledygook") && !JSON.stringify(t.view("p1")).includes("Gobbledygook"), "nobody sees anyone else's word, not even the TV");
  t.g("p2", "write", { term: "" });
  ok(t.view("p1").writing!.written.sort().join() === "p1,p4", "taking a word back");
  t.g("p2", "write", { term: "Gobbledygook", definition: "Pompous, unintelligible jargon." });
  t.act("p4", { a: "leave" });
  ok(t.view("p1").writing!.written.sort().join() === "p1,p2", "a word leaves with its writer");
  t.g("p0", "deal");
  const g = S().g!;
  ok(g.ownCards!.map((o) => o.authorId).sort().join() === "p1,p2", "the deal takes the words of the players at the table");
  ok(isOwn(g.current!.cardId) && !!g.current!.authorId && g.current!.authorId !== g.current!.judgeId, "round 1 plays one, never with its writer judging");
  ok(t.view("p1").writing === null, "no writing once the game is on");
  t.g("p3", "write", { term: "late", definition: "too late" });
  ok(!S().own.p3, "a word after the deal is not taken");
  const tv = t.view("tv").table!;
  ok(tv.own && tv.authorId === null && tv.pack === "own", "the TV knows it's a player's word, not whose");
  const author = g.current!.authorId!;
  playRound(t);
  ok(t.view("tv").table!.authorId === author && isOwn(t.view("p1").cardId), "the verdict: whose word it was; its id is no bank card's (no numbers, no flag)");
  for (let i = 0; i < 8 && t.view("p0").phase !== "finished"; i++) {
    t.g("p0", "round");
    if (t.view("p0").phase === "between") t.g("p0", "start");
    if (t.view("p0").phase === "peek") playRound(t);
  }
  const learned = (t.view("p1").learned ?? []).map((l) => l.term.zh);
  ok(learned.includes("斯文") && learned.includes("Gobbledygook"), `the end lists the players' words too (${learned.join()})`);
  t.g("p0", "again");
  ok(Object.keys(S().own).length === 0 && t.view("p1").writing!.written.length === 0, "again: a new game, new words");
  ok(!S().g && (t.eng.d.game!.s as { seen: string[] }).seen.every((id) => !isOwn(id)), "the players' words are not remembered as played cards");
});

await test("straightface online: the audience: the first nine play, the rest back someone from their phones; nobody sees whom until the verdict", () => {
  const t = table(11);
  const S = () => t.eng.d.game!.s as { g: GameState | null; crowd?: { right: Record<string, number> } };
  t.act("p0", { a: "start", game: "straightface" });
  t.g("p0", "deal");
  const players = t.view("p0").players;
  ok(players.length === 9 && !players.includes("p9") && !players.includes("p10"), `eleven at the table: the first nine play (${players.length})`);
  ok(t.view("p9").me === null && t.view("p9").crowd?.canBet === false, "the other two are the audience: no part, no bets yet while the parts are read");
  t.g("p9", "guess", { target: t.view("p0").table!.speakOrder[0] ?? "p1" });
  ok(t.view("p0").crowd?.count === 0, "no bets while the parts are read");
  peekAll(t);
  const r = S().g!.current!;
  const honest = r.honestId;
  const bluffer = r.speakOrder.find((id) => id !== honest)!;
  ok(t.view("p9").crowd?.canBet === true && t.view(r.judgeId).crowd?.canBet === false, "explaining: the audience may bet, the players may not");
  t.g("p9", "guess", { target: honest });
  t.g("p10", "guess", { target: bluffer });
  t.g("p10", "guess", { target: honest });
  t.g(r.judgeId, "guess", { target: honest });
  t.g("p9", "guess", { target: "nobody" });
  const v9 = t.view("p9").crowd!;
  ok(v9.mine === honest && !v9.canBet && v9.count === 2, `the audience's bets: one each, theirs only (${JSON.stringify(v9)})`);
  ok(t.view(r.judgeId).crowd!.bets === null && t.view("tv").crowd!.bets === null && t.view("p10").crowd!.mine === bluffer, "whom the audience backed stays hidden until the verdict (the judge, the TV)");
  ok(!JSON.stringify(t.view(r.judgeId).crowd).includes(honest) || honest === r.judgeId, "nothing in the judge's view points at the honest one");
  speakOnline(t);
  if (t.view(r.judgeId).phase === "bets") for (const id of t.view(r.judgeId).table!.speakOrder) t.g(id, "bet", { target: id === honest ? bluffer : honest });
  t.g(r.judgeId, "accuse", { target: honest });
  const tv = t.view("tv").crowd!;
  ok(tv.bets?.p9 === honest && tv.bets?.p10 === bluffer && tv.right.p9 === 1 && !tv.right.p10, `the verdict: whom each backed, and the right one counts (${JSON.stringify(tv)})`);
  t.g("p9", "guess", { target: honest });
  ok(t.view("tv").crowd!.bets?.p9 === honest && t.view("tv").crowd!.count === 2, "no bets after the verdict");
  t.g("p0", "round");
  t.g("p0", "start");
  peekAll(t);
  ok(t.view("p9").crowd!.count === 0 && t.view("p9").crowd!.canBet && t.view("p9").crowd!.right.p9 === 1, "the next round: new bets, the board stays");
  t.g("p0", "config", { bets: false });
  ok(t.view("p9").crowd !== null, "the host can't turn the bets off mid-game");
  for (let i = 0; i < 12 && t.view("p0").phase !== "finished"; i++) {
    if (t.view("p0").phase === "peek") peekAll(t);
    if (t.view("p0").phase === "explain") playRound(t);
    t.g("p0", "round");
    if (t.view("p0").phase === "between") t.g("p0", "start");
  }
  ok(t.view("p0").phase === "finished" && t.view("p9").crowd!.right.p9 >= 1, "the end: the audience's board is still there");
  t.g("p0", "again");
  ok(t.view("p9").crowd === null && !S().crowd, "again: a new audience");
  t.g("p0", "config", { bets: false });
  t.g("p0", "deal");
  peekAll(t);
  t.g("p9", "guess", { target: t.view("p0").table!.speakOrder[0] });
  ok(t.view("p9").crowd === null && !S().crowd, "bets off: no audience bets either");
});

/* ---------- the server's side (worker/straightface.ts) on a real SQLite ---------- */

type Sql = Parameters<typeof sfAdmin>[3];
/** The Durable Object's `ctx.storage.sql`, as much of it as the hub uses, over an in-memory SQLite. */
function memorySql(): Sql {
  const db = new DatabaseSync(":memory:");
  return {
    exec(query: string, ...params: (string | number | null)[]) {
      const st = db.prepare(query);
      const rows = /^\s*SELECT/i.test(query) || /RETURNING/i.test(query) ? (st.all(...params) as Record<string, unknown>[]) : (st.run(...params), []);
      return {
        toArray: () => rows,
        one: () => {
          if (rows.length !== 1) throw new Error(`expected one row, got ${rows.length}`);
          return rows[0];
        },
      };
    },
  } as unknown as Sql;
}

await test("straightface online: tonight's dictionary is the game's last screen, so the host has the way to the next game there", () => {
  ok(isOver({ id: "straightface", phase: "finished" } as GameView), "the end is known for one");
  ok(!isOver({ id: "straightface", phase: "reveal" } as GameView), "a round's result isn't");
});

await test("for one: what each word means, in no more words than the ideas made up about it", async () => {
  for (const lang of ["zh", "en"] as const) {
    const brief = lang === "zh" ? BRIEF_ZH : BRIEF_EN;
    const dealt = CARDS.filter((c) => defaultPacks(lang, "nye").includes(c.pack));
    const without = dealt.filter((c) => !brief[c.id]).map((c) => c.id);
    ok(!without.length, `${lang}: every word of this language's packs has one (not ${without.join(", ")})`);
    ok(Object.keys(brief).every((id) => dealt.some((c) => c.id === id)), `${lang}: and no others do`);
    const long = (x: string) => [...x].length;
    ok(readFileSync(soloPath(lang), "utf8") === soloFile(lang), `${lang}: the words for one are the cards' own (npx tsx scripts/serious_words.ts)`);
    const cards = await soloCards(lang);
    for (const c of cards) {
      const { lies } = c;
      ok(lies.length >= 2, `${c.id}: two to make it up (${lies.length})`);
      ok(!lies.includes(brief[c.id]) && !/[。.]$/.test(brief[c.id]), `${c.id}: said like the others: ${brief[c.id]}`);
      ok(long(brief[c.id]) <= Math.max(...lies.map(long)), `${c.id}: longer than every idea, that gives it away: ${brief[c.id]}`);
    }
    // over many deals the honest one's answer is the longest of the three about as often as the shortest
    const rng = mulberry32(7);
    const at = [0, 0, 0];
    for (let k = 0; k < 30; k++)
      for (const c of cards) {
        const h = hearing(c, rng);
        const mine = long(h.claims.find((x) => x.honest)!.says);
        at[h.claims.filter((x) => !x.honest && long(x.says) > mine).length]++;
      }
    const all = at[0] + at[1] + at[2];
    ok(at.every((x) => x / all > 0.17 && x / all < 0.47), `${lang}: how long an answer is says nothing (${at.map((x) => Math.round((100 * x) / all)).join(" / ")} %)`);
  }
  for (const [id, places] of Object.entries(NOT_HERE)) ok(places.every((i) => CARDS.find((c) => c.id === id)!.bluffSeeds.zh[i]), `${id}: an idea that is there to leave out`);
});

await test("for one: a day's five are the same for everyone, and the next day's are others", async () => {
  for (const lang of ["zh", "en"] as const) {
    const cards = await soloCards(lang);
    const day = dayOf(new Date(2026, 11, 24, 23, 59));
    ok(day + 1 === dayOf(new Date(2026, 11, 25, 0, 1)), "a new day at midnight");
    ok(JSON.stringify(todays(cards, lang, day)) === JSON.stringify(todays(cards, lang, day)), `${lang}: the same words, said by the same people`);
    const had = new Map<string, number>();
    const seat = [0, 0, 0];
    let soonest = Infinity;
    for (let d = day; d < day + 80; d++) {
      const five = todays(cards, lang, d);
      ok(five.length === FIVE && new Set(five.map((h) => h.card.id)).size === FIVE, `${lang} ${d}: five words`);
      const season = seasonOf(d * 864e5 + 19 * 36e5);
      const about = !!season && CARDS.some((c) => c.when === season);
      ok(five.map((h, i) => (about && !i ? h.card.when : h.card.level)).join() === (about ? `${season},2,1,2,3` : "1,2,1,2,3"), `${lang} ${d}: from half-known to unheard of, on New Year's days one about those first (${five.map((h) => h.card.id).join()})`);
      ok(five.slice(1).every((h) => !h.card.when), `${lang} ${d}: and no more than one`);
      for (const h of five) {
        ok(h.claims.length === 3 && h.claims.filter((c) => c.honest).length === 1 && new Set(h.claims.map((c) => c.says)).size === 3, `${lang} ${h.card.id}: three people, one of them honest`);
        seat[h.claims.findIndex((c) => c.honest)]++;
        if (had.has(h.card.id)) soonest = Math.min(soonest, d - had.get(h.card.id)!);
        had.set(h.card.id, d);
      }
    }
    ok(soonest >= 20, `${lang}: a word stays away for weeks (${soonest} days)`);
    ok(seat.every((n) => n > 95 && n < 175), `${lang}: any of the three may be the honest one (${seat.join(" / ")})`);
    // the day's five out of one pack, for a link that promises them
    for (let d = day; d < day + 40; d++) {
      const five = todays(cards, lang, d, "vancouver");
      ok(new Set(five.map((h) => h.card.id)).size === FIVE && five.every((h) => h.card.pack === "vancouver"), `${lang} ${d}: five words of Vancouver's`);
      ok(five.every((h, i) => !i || h.card.level >= five[i - 1].card.level), `${lang} ${d}: the easiest first`);
      ok(!five.some((h) => todays(cards, lang, d + 1, "vancouver").some((x) => x.card.id === h.card.id)), `${lang} ${d}: others the day after`);
    }
  }
});

await test("for one: five more are new ones; a link's word comes first", async () => {
  const rng = mulberry32(3);
  const cards = await soloCards("zh");
  const had = todays(cards, "zh", 20000).map((h) => h.card.id);
  for (let k = 0; k < 40; k++) {
    const five = fiveMore(cards, had, rng);
    ok(five.length === FIVE && five.every((h) => !had.includes(h.card.id)), "none this phone has had");
    ok(new Set(five.map((h) => h.card.pack)).size === FIVE, "from five packs");
  }
  ok(fiveMore(cards, CARDS.map((c) => c.id), rng).length === FIVE, "once they have all been had, some come again");
  const asked = fiveMore(cards, [], rng, ["pineapple-express", "no-such-word"]);
  ok(asked.length === FIVE && asked[0].card.id === "pineapple-express", "the word a link names is the first");
  ok(SELVES.length === FIVE + 1 && SELVES.every((x) => [x.kind, x.means, x.use].every((y) => y.zh && y.en)), "an entry for every score, none right to all five");
});

await test("for one: a link brings a friend's five, whenever it is opened", async () => {
  // (as Cloudflare does: the first line of _redirects that fits, :five put in where it goes)
  const lines = readFileSync(new URL("../public/_redirects", import.meta.url), "utf8").split("\n").map((l) => l.split(" ")).filter(([from]) => /^\/(cidian|guonian)/.test(from));
  const leads = (address: string) => {
    const path = new URL(address).pathname;
    for (const [from, to] of lines) {
      const m = new RegExp(`^${from.replace(":five", "([^/]+)")}$`).exec(path);
      if (m) return new URL(to.replace(":five", m[1] ?? ""), "https://changle.ca");
    }
    throw new Error(`${address} leads nowhere`);
  };
  for (const lang of ["zh", "en"] as const) {
    const cards = await soloCards(lang);
    const prints = new Set<string>();
    const sets = new Set<string>();
    for (const pack of [undefined, "vancouver", "newyear"] as const)
      for (let day = 20811; day < 20841; day++) {
        const five = todays(cards, lang, day, pack);
        const dare = { day, lang, right: day % 6, print: printOf(five) };
        for (const [where, from] of [["link", "friend"], ["picture", "poster"]] as const) {
          const address = addressFor(where, pack, dare);
          const to = leads(address);
          const route = parse(to.pathname, to.search);
          const c = route.kind === "game" && route.id === "straightface" ? (route.c ?? "") : "";
          ok(address.length <= 50 && to.searchParams.get("from") === from, `${address}: short, and counted as ${from}`);
          ok(c.startsWith("solo_") && JSON.stringify(askedFor(c.slice(5))) === JSON.stringify({ pack, ids: [], dare }), `${address}: read as it was written`);
        }
        prints.add(dare.print);
        sets.add(five.map((h) => h.card.id).join());
      }
    ok(sets.size > 40 && prints.size > sets.size - 2, `${lang}: other words, another print (${prints.size} for ${sets.size})`);
    ok(cards.every((c) => !askedFor(c.id).dare && askedFor(c.id).ids[0] === c.id), `${lang}: no card is taken for a friend's five`);
  }
  ok(leads("https://changle.ca/cidian").searchParams.get("c") === "solo_vancouver", "changle.ca/cidian: the day's own, of Vancouver's");
  for (const at of ["guonian", "guonian/"]) ok(leads(`https://changle.ca/${at}`).searchParams.get("c") === "solo_newyear", `changle.ca/${at}: the day's own, of the New Year's`);
  ok(JSON.stringify(askedFor("")) === JSON.stringify({ ids: [], dare: null }), "nothing asked: the day's own");
  ok(askedFor("vancouver").pack === "vancouver" && !askedFor("vancouver").ids.length, "Vancouver's");
  ok(askedFor("newyear").pack === "newyear" && !askedFor("newyear").ids.length, "the New Year's");
  ok(askedFor("pineapple-express_gong-show").ids.join() === "pineapple-express,gong-show", "words to begin with");
  for (const odd of ["d20811zh7abc", "d2081zh3abc", "d20811fr3abc", "d20811zh3ab"]) ok(!askedFor(odd).dare, `${odd}: nobody's five`);
});

await test("for one: days in a row, counted on the phone", () => {
  let run: Run | null = null;
  const seen: number[] = [];
  // Monday, Tuesday, Tuesday again, Wednesday, nothing on Thursday, Friday
  for (const day of [100, 101, 101, 102, 104]) seen.push((run = runAfter(run, day)).days);
  ok(seen.join() === "1,2,2,3,1", `one more each day, once a day, from the start after a day without (${seen})`);
  ok(runDue(null, 100) === 0 && runDue({ day: 99, days: 4 }, 100) === 5 && runDue({ day: 100, days: 5 }, 100) === 0 && runDue({ day: 97, days: 5 }, 100) === 0, "the first page counts today in only when yesterday was one");
  const flown = runAfter({ day: 100, days: 6 }, 99);
  ok(flown.days === 6 && flown.day === 100 && runAfter(flown, 101).days === 7, "from China to Vancouver it is yesterday again: nothing is lost");
  ok(runAfter({ day: 5000, days: 9 }, 100).days === 1, "a clock that was years ahead doesn't hold it up");
});

await test("for one: a line that doesn't fit goes in two where it breaks best", async () => {
  ok(inTwo("粤语的「没有」", 11).length === 1, "short: one line");
  ok(inTwo("下半句「住下不走了」，赖着不动", 11).join("|") === "下半句「住下不走了」，|赖着不动", "after the comma");
  ok(inTwo("one who washed wool in stale urine", 12).join("|") === "one who washed |wool in stale urine", "between words, near the middle");
  ok(inTwo("一个姓何的秃头和尚献的方子", 10).join("|") === "一个姓何的秃头|和尚献的方子", "a Chinese word stays whole");
  ok(inTwo("花最少的钱一天跑遍景点", 10).join("|") === "花最少的钱|一天跑遍景点", "and what belongs together, if it can");
  for (const lang of ["zh", "en"] as const)
    for (const c of await soloCards(lang))
      for (const says of [...c.lies, c.honest]) {
        // (a phone 320 wide has room for ten or so)
        const two = inTwo(says, 10);
        ok(two.join("") === says && two.every((l) => textEms(l.trim()) <= 13.1) && !/^[，。、；：？！」）,.;:?!)]/.test(two[1] ?? ""), `${c.id}: ${two.join(" | ")}`);
      }
});

await test("for one: the same show, sooner", () => {
  for (const accused of ["a", "b", "c"]) {
    const [slow, quick] = [running(["a", "b", "c"], accused, "b"), running(["a", "b", "c"], accused, "b", true)];
    const say = (l: typeof slow) => l.map((b) => `${b.k}${"id" in b ? b.id : ""}`).join();
    ok(say(slow) === say(quick), `the same books in the same order (${say(quick)})`);
    ok(quick.at(-1)!.at < slow.at(-1)!.at * 0.8 && quick.every((b, i) => !i || b.at - quick[i - 1].at >= 400), `in less time, never two at once (${quick.map((b) => b.at).join()})`);
  }
});

await test("straightface server: a round counts for its card and its table size; the numbers come back per card", () => {
  const sql = memorySql();
  sfSchema((q) => sql.exec(q));
  sfSchema((q) => sql.exec(q));
  const limited = new Set<string>();
  const ctx = (device: string, ip = "1.2.3.4") => ({ sql, allow: (k: string) => !limited.has(k.split(":")[0]), device, ip, uid: null });
  const [a, b] = [CARDS[0].id, CARDS[1].id];
  const round = (body: Record<string, unknown>, device = "d1") => sfPublic("/sf/round", "POST", body, ctx(device));
  ok(round({ card: a, fooled: true, players: 4 })?.status === 200, "a round played");
  round({ card: a, fooled: false, players: 4 });
  round({ card: a, fooled: false, players: 5 });
  round({ card: b, fooled: true, players: 3 }, "d2");
  for (const bad of [{ card: "not-a-card", fooled: true, players: 4 }, { card: a, fooled: "yes", players: 4 }, { card: a, fooled: true, players: 2 }, { card: a, fooled: true, players: 10 }, { card: a, players: 4 }])
    ok(round(bad)?.status === 400, `refused: ${JSON.stringify(bad)}`);
  const stats = sfPublic("/sf/stats", "GET", {}, ctx("d3"))?.json as { cards: Record<string, [number, number]> };
  ok(JSON.stringify(stats.cards[a]) === "[3,1]" && JSON.stringify(stats.cards[b]) === "[1,1]" && Object.keys(stats.cards).length === 2, `per card: rounds and judges fooled (${JSON.stringify(stats.cards)})`);
  const desk = sfAdmin("/admin/sf", "GET", {}, sql)?.json as { sizes: { players: number; rounds: number; fooled: number }[]; cards: { card: string; rounds: number }[] };
  ok(desk.sizes.map((x) => `${x.players}:${x.rounds}/${x.fooled}`).join() === "3:1/1,4:2/1,5:1/0", `per table size (${desk.sizes.map((x) => `${x.players}:${x.rounds}/${x.fooled}`).join()})`);
  ok(desk.cards[0].card === a && desk.cards[0].rounds === 3, "the desk's cards, most played first");
  limited.add("sfr");
  ok(round({ card: a, fooled: true, players: 4 })?.status === 429, "too many from one phone: slowed down");
  ok(sfPublic("/sf/elsewhere", "POST", {}, ctx("d1")) === null && sfAdmin("/admin/other", "GET", {}, sql) === null, "other paths aren't these");
});

await test("straightface server: a flagged card waits for the owner; one decision covers everyone who flagged it", () => {
  const sql = memorySql();
  sfSchema((q) => sql.exec(q));
  const ctx = (device: string) => ({ sql, allow: () => true, device, ip: "5.6.7.8", uid: null });
  const card = CARDS[2].id;
  const report = (body: Record<string, unknown>, device: string) => sfPublic("/sf/report", "POST", body, ctx(device));
  ok(report({ card, reason: "wrong", note: "  不对\u0000啊\n  真的 ", lang: "zh" }, "d1")?.status === 200, "flagged");
  ok(report({ card, reason: "easy", note: "", lang: "en" }, "d1")?.status === 200, "the same phone again: fine, but one report");
  ok(report({ card, reason: "easy", note: "x".repeat(500), lang: "fr" }, "d2")?.status === 200, "another phone");
  ok(report({ card, reason: "boring", lang: "zh" }, "d3")?.status === 400 && report({ card: "nope", reason: "wrong" }, "d3")?.status === 400, "a reason or a card that isn't one: refused");
  type R = { id: number; card: string; reason: string; note: string; lang: string; decidedAt: number | null };
  const desk = () => sfAdmin("/admin/sf", "GET", {}, sql)?.json as { waiting: R[]; fixing: R[]; decided: R[]; counts: { waiting: number; fixing: number } };
  let d = desk();
  ok(d.waiting.length === 2 && d.counts.waiting === 2 && d.fixing.length === 0, `two reports waiting (${d.waiting.length})`);
  ok(d.waiting[0].note === "不对 啊 真的" && d.waiting[1].note.length === 300 && d.waiting[1].lang === "zh", `notes cleaned and cut, the language one of ours (${JSON.stringify(d.waiting[0].note)})`);
  const ids = d.waiting.map((r) => r.id);
  ok(sfAdmin("/admin/sf/reports", "POST", { ids, status: "maybe" }, sql)?.status === 400 && sfAdmin("/admin/sf/reports", "POST", { ids: [], status: "fix" }, sql)?.status === 400, "a status or ids that aren't: refused");
  ok(sfAdmin("/admin/sf/reports", "POST", { ids, status: "fix" }, sql)?.status === 200, "to fix");
  d = desk();
  ok(d.waiting.length === 0 && d.fixing.length === 2 && d.counts.fixing === 2 && d.fixing.every((r) => r.decidedAt !== null), "both reports to fix, at once");
  ok(report({ card, reason: "wrong", lang: "zh" }, "d1")?.status === 200 && desk().waiting.length === 0, "the same phone flagging it while it waits for the fix: still one");
  sfAdmin("/admin/sf/reports", "POST", { ids, status: "done" }, sql);
  d = desk();
  ok(d.fixing.length === 0 && d.decided.length === 2, "fixed: decided");
  sfAdmin("/admin/sf/reports", "POST", { ids: [ids[0]], status: "new" }, sql);
  d = desk();
  ok(d.waiting.length === 1 && d.waiting[0].decidedAt === null && d.decided.length === 1, "put back: waiting again, undecided");
});

if (failures) {
  console.log(`\n${failures} failure(s)`);
  process.exit(1);
}
console.log("\nall good");
