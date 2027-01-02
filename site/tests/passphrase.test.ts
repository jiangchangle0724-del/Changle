/* 接头暗号: the words, the rules, and what each phone is told. Run with `npx tsx tests/passphrase.test.ts` */
import assert from "node:assert/strict";
import { countWords, EXTRAS, PASS_WORDS, type Extra } from "../src/data/passphrase";
import { keyCode, keyLink, readKey } from "../src/party/passphrase/keycode";
import { isEve, lastDay, newYear } from "../src/party/passphrase/eve";
import { radioSays, slowSays, streakSays } from "../src/party/passphrase/say";
import { VOICE } from "../src/party/passphrase/voice";
import { agentOf, lineOf, LINES, neighbours, RADIO } from "../src/party/passphrase/who";
import { freshRoom, RoomEngine } from "../src/shared/engine/room";
import { FLIP_MS, SEEN_MS } from "../src/shared/engine/games/passphrase";
import { allow, ANY, bestCall, call, CALL_MS, cover, dealWords, extrasOf, flip, foul, GLASS_MS, isZh, medals, mixedIn, newTable, PICK_MS, stop, timeUp, tooClose, troubleWith, unheard, waiting, type Owner, type Table, type Turn } from "../src/shared/passphrase/rules";
import type { Action, PassphraseView, PenaltyEvent, RoomEvent } from "../src/shared/protocol";
import { publicView } from "../src/tv/views";

let passed = 0;
const test = (name: string, f: () => void) => {
  f();
  passed++;
  console.log("ok", name);
};
/** the same chance every time */
const dice = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

test("the words: enough of them, none twice, short enough for a card", () => {
  for (const [lang, packs] of Object.entries(PASS_WORDS))
    for (const [pack, list] of Object.entries(packs)) {
      assert.ok(list.length >= { all: 1000, night: 240 }[pack as string]! || (pack !== "all" && pack !== "night" && list.length >= 100), `${lang} ${pack}: ${list.length}`);
      assert.equal(new Set(list.map((w) => w.toLowerCase())).size, list.length, `${lang} ${pack} has one twice`);
      for (const w of list) assert.ok(lang === "zh" ? /^\p{Script=Han}{1,5}$/u.test(w) : w.split(" ").length <= 2 && w.split(" ").every((x) => /^[A-Za-z]{1,10}$/.test(x)), w);
      // (the code for the captains writes a place in a list with eleven bits)
      assert.ok(list.length < 2047, `${lang} ${pack}`);
    }
  for (const lang of ["zh", "en"] as const) {
    assert.ok(countWords(lang) >= 2000, `${lang}: ${countWords(lang)}`);
    const mild = (["all", ...EXTRAS] as const).flatMap((p) => PASS_WORDS[lang][p]).map((w) => w.toLowerCase());
    assert.equal(new Set(mild).size, mild.length, `${lang}: a word in two packs`);
  }
});

test("the grown-ups' words: nobody young is in them, and nothing rude is in the others", () => {
  const night = [...PASS_WORDS.zh.night, ...PASS_WORDS.en.night];
  const young = /校服|学生|小孩|儿童|宝宝|少女|少年|萝莉|正太|幼|童|teen|school|student|child|kid|baby|\bgirl|\bboy|young|lolita|babysitter/i;
  for (const w of night) assert.ok(!young.test(w), w);
  const rude = /情趣|避孕|裸|内裤|丁字裤|床戏|性感|一夜|condom|lingerie|stripper|vibrator|nude|thong|lube|hookup|threesome/i;
  for (const lang of ["zh", "en"] as const) for (const p of ["all", ...EXTRAS] as const) for (const w of PASS_WORDS[lang][p]) assert.ok(!rude.test(w), `${p}: ${w}`);
});

test("a table: 25 words, none like another, none from the last ones; nine, eight, seven and one", () => {
  for (const lang of ["zh", "en", "mix"] as const)
    for (const extras of [[], ["van"], ["food", "net", "tale"], [...EXTRAS]] as Extra[][]) {
      const van = extras.length > 0;
      let seen: string[] = [];
      for (let k = 1; k <= 60; k++) {
        const words = dealWords({ lang, extras, recent: seen, rand: dice(k) });
        assert.equal(new Set(words).size, 25, `${lang} ${van}`);
        if (!van) for (const w of words) assert.ok(!seen.includes(w), `${w} again`);
        for (let i = 0; i < 25; i++) for (let j = 0; j < i; j++) assert.ok(!tooClose(words[i], words[j]), `${words[i]} / ${words[j]}`);
        const n = (f: (w: string) => boolean) => words.filter(f).length;
        assert.ok(lang === "mix" ? [12, 13].includes(n(isZh)) : n(isZh) === (lang === "zh" ? 25 : 0));
        const from = (p: Extra) => n((w) => PASS_WORDS.zh[p].includes(w) || PASS_WORDS.en[p].includes(w));
        assert.equal(EXTRAS.reduce((sum, p) => sum + from(p), 0), mixedIn(extras.length), `${lang} ${extras}`);
        for (const p of EXTRAS) assert.ok(extras.includes(p) ? from(p) >= 1 : from(p) === 0, `${lang} ${extras}: ${p}`);
        assert.equal(n((w) => (PASS_WORDS.zh.night.includes(w) && !PASS_WORDS.zh.all.includes(w)) && !EXTRAS.some((p) => PASS_WORDS.zh[p].includes(w))), 0);
        seen = [...seen.filter((w) => !words.includes(w)), ...words].slice(-75);
        const t = newTable({ words, lang, coop: k % 2 === 0, rand: dice(k + 7) });
        const c = (o: Owner) => t.key.filter((x) => x === o).length;
        assert.deepEqual([c(t.first), c(t.first === "red" ? "blue" : "red"), c("civil"), c("killer")], [9, 8, 7, 1]);
      }
    }
});

test("午夜场: the grown-ups' words and nothing else; packs from a phone: only those there are", () => {
  for (const lang of ["zh", "en", "mix"] as const) {
    let seen: string[] = [];
    for (let k = 1; k <= 40; k++) {
      const words = dealWords({ lang, night: true, extras: ["work"], recent: seen, rand: dice(k) });
      assert.equal(words.length, 25);
      for (const w of words) assert.ok((PASS_WORDS.zh.night.includes(w) || PASS_WORDS.en.night.includes(w)) && !seen.includes(w), w);
      seen = [...seen, ...words].slice(-75);
    }
  }
  assert.deepEqual(extrasOf(["work", "van", "van", "night", "all", 3, null]), ["van", "work"]);
  assert.deepEqual(extrasOf("van"), []);
  assert.deepEqual([0, 1, 2, 3, 4, 7].map(mixedIn), [0, 8, 11, 14, 16, 16]);
});

test("the medals: the best clue's captain, the sharpest ears, the wrong doors, the assassin's", () => {
  const turns = [{ team: "red" as const, word: "x", n: 3, hits: [1, 2, 3] }, { team: "blue" as const, word: "y", n: 1, hits: [9] }];
  const callers = { red: "a", blue: "b" };
  assert.deepEqual(medals({ turns, callers, knocks: { c: { hit: 3, miss: 1 }, d: { hit: 1, miss: 2, killer: true } } }), [
    { what: "caller", who: ["a"], n: 3 },
    { what: "ears", who: ["c"], n: 3 },
    { what: "killer", who: ["d"], n: 1 },
    { what: "doors", who: ["d"], n: 2 },
  ]);
  assert.deepEqual(medals({ turns: [], callers, knocks: {} }), []);
  assert.deepEqual(medals({ turns, callers, knocks: { c: { hit: 2, miss: 0 }, d: { hit: 2, miss: 0 }, e: { hit: 2, miss: 0 } } }).map((m) => m.what), ["caller"], "three with the same are no medal");
});

const T = (words: string[], up: number[] = []) => ({ words, up: words.map((_, i) => up.includes(i)) });
test("clues in Chinese: by the character and the sound", () => {
  const zh = T(["海带", "火锅", "苹果"]);
  assert.equal(troubleWith("", zh)?.what, "empty");
  assert.equal(troubleWith("沙滩 海边", zh)?.what, "words");
  assert.equal(troubleWith("沙滩，海边", zh)?.what, "words");
  assert.equal(troubleWith("火锅", zh)?.what, "same");
  assert.deepEqual(troubleWith("海边", zh), { what: "letter", word: "海带", sure: true });
  assert.equal(troubleWith("沙滩", zh), null);
  assert.equal(troubleWith("海边", T(["海带", "火锅"], [0])), null, "a card that is open no longer counts");
  // 平国 reads like 苹果: the other captain decides
  assert.deepEqual(troubleWith("平国", zh), { what: "sound", word: "苹果", sure: false });
  assert.equal(troubleWith("画蛇添足", zh), null, "an idiom is one word");
  assert.deepEqual(troubleWith("坐在沙滩上", zh), { what: "long", sure: false });
  assert.equal(troubleWith("今天我们一起去沙滩", zh)?.what, "words");
});

test("clues in English: by the word and its forms", () => {
  const en = T(["Break", "Star", "Bubble tea", "Mouse", "Bar"]);
  for (const c of ["break", "BREAKS", "broken", "breaking", "breakfast", "bubble", "mice"]) assert.equal(troubleWith(c, en)?.sure, true, c);
  assert.equal(troubleWith("starfish", en)?.sure, true);
  assert.equal(troubleWith("two words", en)?.what, "words");
  // (three letters inside a longer word: the other captain says)
  assert.deepEqual(troubleWith("barley", en), { what: "inside", word: "Bar", sure: false });
  for (const c of ["kitchen", "stage", "cat"]) assert.equal(troubleWith(c, en), null, c);
});

test("both languages out: the clue's own language says which rule, and no translating", () => {
  const mix = T(["苹果", "Spring", "月球", "Bat"]);
  assert.deepEqual(troubleWith("apple", mix), { what: "talk", word: "苹果", sure: true });
  assert.deepEqual(troubleWith("春天", mix), { what: "talk", word: "Spring", sure: true });
  assert.deepEqual(troubleWith("弹簧", mix), { what: "talk", word: "Spring", sure: true });
  assert.equal(troubleWith("moon", mix)?.what, "talk");
  assert.equal(troubleWith("水果", mix)?.what, "letter");
  assert.equal(troubleWith("fruit", mix), null);
  assert.ok(tooClose("苹果", "Apple") && !tooClose("苹果", "Bat"));
});

/** a table where we know who is where: the first nine red, eight blue, seven civilians, the assassin last */
const laid = (coop = false): Table => ({ ...newTable({ words: Array.from({ length: 25 }, (_, i) => `w${i}`), lang: "en", coop, first: "red", rand: dice(3) }), key: Array.from({ length: 25 }, (_, i): Owner => (i < 9 ? "red" : i < 17 ? "blue" : i < 24 ? "civil" : "killer")) });

test("a turn: number plus one, at least one, and who ends it", () => {
  const t = laid();
  assert.ok(!flip(t, 0), "nothing before a clue");
  assert.ok(!call(t, "x", 10) && !call(t, "x", -2) && !call(t, "x", 1.5));
  assert.ok(call(t, "sea", 2));
  assert.ok(!stop(t), "at least one card");
  assert.equal(flip(t, 0), "red");
  assert.ok(!flip(t, 0), "not the same one twice");
  assert.equal(flip(t, 1), "red");
  assert.equal(t.left, 1);
  assert.equal(flip(t, 2), "red");
  assert.deepEqual([t.phase, t.team], ["call", "blue"], "three for a two, and over it goes");
  call(t, "land", 1);
  assert.equal(flip(t, 20), "civil");
  assert.equal(t.team, "red");
  call(t, "air", 3);
  flip(t, 3);
  assert.ok(stop(t));
  assert.equal(t.team, "blue");
  call(t, "fire", 1);
  assert.equal(flip(t, 4), "red", "one of theirs");
  assert.equal(waiting(t, "red"), 4);
  assert.equal(bestCall(t.turns)?.word, "sea");
});

test("zero and unlimited: as many as they like, but at least one", () => {
  for (const n of [0, ANY]) {
    const t = laid();
    assert.ok(call(t, "far", n));
    assert.ok(!stop(t));
    for (let i = 0; i < 6; i++) assert.equal(flip(t, i), "red");
    assert.equal(t.phase, "pick");
    assert.ok(stop(t));
    assert.equal(t.team, "blue");
  }
});

test("how it ends: all found, by the other side too; the assassin", () => {
  let t = laid();
  call(t, "all", ANY);
  for (let i = 0; i < 8; i++) flip(t, i);
  stop(t);
  call(t, "oops", 1);
  flip(t, 8);
  assert.deepEqual([t.phase, t.winner, t.why], ["end", "red", "found"], "they found our last one");
  t = laid();
  call(t, "hot", 1);
  flip(t, 24);
  assert.deepEqual([t.phase, t.winner, t.why], ["end", "blue", "killer"]);
});

test("a clue in doubt waits for the other captain; a foul lets them cover one of their own", () => {
  const t = laid();
  const doubt = { what: "long", sure: false } as const;
  call(t, "hm", 2, doubt);
  assert.equal(t.phase, "rule");
  assert.equal(flip(t, 0), null, "nobody guesses yet");
  assert.ok(allow(t));
  assert.deepEqual([t.phase, t.left], ["pick", 3]);
  flip(t, 0);
  assert.ok(foul(t), "called later on");
  assert.deepEqual([t.team, t.phase, t.gift], ["blue", "call", true]);
  assert.ok(!cover(t, 3) && !cover(t, 24), "only their own");
  assert.ok(cover(t, 9));
  assert.ok(!cover(t, 10), "one");
  assert.equal(waiting(t, "blue"), 7);
  assert.equal(t.turns[0].given, 9);
  assert.equal(bestCall(t.turns), null);
  // or they leave it and just call
  call(t, "ok", 1);
  foul(t);
  assert.ok(t.gift);
  call(t, "go", 1);
  assert.ok(!t.gift && !cover(t, 1));
  // with their last one it is over
  const u = laid();
  for (let i = 10; i < 17; i++) u.up[i] = true;
  call(u, "bad", 1);
  foul(u);
  cover(u, 9);
  assert.deepEqual([u.phase, u.winner, u.why], ["end", "blue", "found"]);
});

test("one team: after every turn the captain covers one of the enemy's, and eight is the end", () => {
  const t = laid(true);
  assert.ok(call(t, "a", 1, { what: "long", sure: false }));
  assert.equal(t.phase, "pick", "nobody across the table to ask");
  assert.ok(!foul(t));
  flip(t, 20);
  assert.deepEqual([t.phase, t.team], ["cover", "red"]);
  assert.ok(!cover(t, 0) && !call(t, "b", 1));
  assert.ok(cover(t, 9));
  assert.deepEqual([t.phase, t.team, t.turns[0].sham], ["call", "red", 9]);
  for (let k = 1; k < 8; k++) {
    timeUp(t, dice(k));
    assert.equal(t.phase, "cover");
    timeUp(t, dice(k));
  }
  assert.deepEqual([t.phase, t.winner, t.why], ["end", "blue", "found"]);
});

test("what the captain had in mind: their own cards that are still open, once each, and what of it nobody found", () => {
  const t = laid();
  t.up[2] = true;
  // (0 to 8 are red, 9 to 16 blue: laid)
  assert.ok(call(t, "a", 3, null, [0, 1, 1, 2, 9, 24, 99, -1, NaN]));
  assert.deepEqual(t.turns[0].aim, [0, 1]);
  flip(t, 1);
  flip(t, 5);
  assert.deepEqual(unheard(t.turns[0]), [0], "5 was found by luck, 0 never");
  const u = laid();
  call(u, "b", 1);
  assert.ok(!("aim" in u.turns[0]), "said out loud: nobody knows");
  assert.deepEqual(unheard(u.turns[0]), []);
});

test("the captains' code: the whole key, on any phone, and nothing wrong on one with other words", () => {
  for (let k = 0; k < 60; k++) {
    const lang = (["zh", "en", "mix"] as const)[k % 3];
    const night = k % 4 === 3;
    const words = dealWords({ lang, extras: k % 2 === 0 ? [...EXTRAS] : [], night, recent: [], rand: dice(k + 1) });
    const t = newTable({ words, lang, coop: k % 5 === 0, night, rand: dice(k + 9) });
    assert.deepEqual(readKey(keyCode(t)), { owners: t.key, words, first: t.first, coop: t.coop, night });
    const link = new URL(keyLink(t));
    assert.equal(link.origin + link.pathname, "https://changle.ca/g/passphrase/play");
    assert.equal(link.searchParams.get("c"), keyCode(t));
    // (the router lets this through: router.ts)
    assert.match(link.searchParams.get("c")!, /^[A-Za-z0-9_-]{1,2400}$/);
    // (a code of 45 squares holds 122 letters: one more, and its squares are smaller)
    assert.ok(link.href.length <= 122, "short enough to scan off a phone");
    // the other phone has another version of the lists: the colours, and no words rather than wrong ones
    const other = keyCode({ ...t, words: [...words.slice(1), words[0]] });
    const mixed = keyCode(t).slice(0, 2) + other.slice(2, 3) + keyCode(t).slice(3);
    if (mixed !== keyCode(t)) assert.deepEqual(readKey(mixed)?.words ?? null, null);
  }
  const code = keyCode(newTable({ words: dealWords({ lang: "zh", recent: [], rand: dice(3) }), lang: "zh", coop: false, rand: dice(4) }));
  for (const bad of ["", "A", code.slice(0, 40), `${code.slice(0, 20)}*${code.slice(21)}`, "Aa9".repeat(20), "A".repeat(61), "Q".repeat(74)]) assert.equal(readKey(bad), null, bad);
  // a code off a phone whose page has been open since before there were packs
  const was = readKey("IZfaaqCWWaqqFAAAABAEAJAQAZAkAxBABJBkBxCACJCQCZCkCxDADJDQDZDkDx");
  assert.ok(was === null || was.owners.length === 25);
});

/* ------------------------------------------------------------------ a table of phones */
function table(n: number) {
  let now = 1_000_000;
  const eng = new RoomEngine(freshRoom("ABCD", now), { now: () => now, rand: dice(n) });
  const events: RoomEvent[] = [];
  const keep = () => void events.push(...eng.flush().events);
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  ids.forEach((id, i) => assert.equal(eng.hello(id, `N${i}`, i === 0), null));
  const act = (pid: string, a: Action) => {
    eng.act(pid, a);
    keep();
  };
  const g = (pid: string, x: string, more: Record<string, unknown> = {}) => act(pid, { a: "g", g: { x, ...more } });
  const view = (pid: string) => eng.view(pid).game as PassphraseView;
  const wait = (ms: number) => {
    now += ms;
    eng.due();
    keep();
  };
  act("p0", { a: "start", game: "passphrase" });
  const pens = () => events.filter((e): e is PenaltyEvent => e.k === "penalty");
  /** the captain of the team that is up, and the people who guess */
  const cap = () => view("p0").callers[view("p0").team]!;
  const eat = () => ids.filter((p) => (view("p0").teams[p] === view("p0").team || p === view("p0").shared) && p !== cap());
  const all = (i: number) => {
    eat().forEach((p) => view(p).phase === "pick" && view(p).votes[p] !== i && g(p, "vote", { i }));
    wait(FLIP_MS + 5);
  };
  return { eng, ids, act, g, view, wait, pens, cap, eat, all };
}
/** a clue that nothing on any table objects to */
const CLUE = "ㄅㄆ";

test("teams: even, a captain each; two or three people play together", () => {
  for (let n = 2; n <= 12; n++) {
    const t = table(n);
    const v = t.view("p0");
    assert.equal(v.phase, "setup");
    assert.equal(v.coop, n < 4);
    const red = t.ids.filter((p) => v.teams[p] === "red").length;
    assert.ok(n < 4 ? red === n : Math.abs(red - (n - red)) <= 1, `${n}: ${red}`);
    for (const team of n < 4 ? (["red"] as const) : (["red", "blue"] as const)) assert.equal(v.teams[v.callers[team]!], team);
  }
  const t = table(4);
  t.g("p1", "deal");
  assert.equal(t.view("p0").phase, "setup", "only the host serves");
});

test("a table left in a game the site no longer has is back in its lobby", () => {
  const d = freshRoom("ABCD", 1);
  d.game = { id: "orderup", s: { teams: {} } } as never;
  const eng = new RoomEngine(d, { now: () => 1, rand: dice(1) });
  assert.equal(eng.hello("p0", "A", true), null);
  assert.equal(d.game, null);
});

test("the key leaves the server for the two captains alone", () => {
  const t = table(6);
  t.g("p0", "deal");
  // someone who only watches, and the big screen (an id without a seat)
  t.eng.hello("w", "Watcher", false);
  t.act("w", { a: "watch", on: true });
  const callers = Object.values(t.view("p0").callers);
  const check = () => {
    for (const id of [...t.ids, "w", "tv-1"]) {
      const v = t.view(id);
      if (callers.includes(id)) assert.equal(v.key?.length, 25, `${id} calls`);
      else {
        assert.equal(v.key, null, `${id} has no key`);
        v.shown.forEach((o, i) => assert.ok(v.up[i] ? o : o === null, "only what is turned"));
        // nor anywhere else in what is sent: the assassin is one card, named only when it is out
        assert.ok(!JSON.stringify(t.eng.view(id)).includes('"killer"'), `${id}: the assassin is not in the message`);
      }
      assert.equal((publicView(v) as PassphraseView).key, null, "the big screen's own guard");
    }
  };
  check();
  const key = t.view(callers[0]!).key!;
  const team = t.view("p0").team;
  t.g(t.cap(), "call", { word: CLUE, n: 2 });
  check();
  t.all(key.indexOf(team));
  assert.equal(t.view("p0").up.filter(Boolean).length, 1);
  check();
  // at the end everybody sees all of it
  t.all(key.indexOf("killer"));
  assert.equal(t.view("tv-1").phase, "end");
  assert.deepEqual(t.view("tv-1").shown, key);
});

test("the words: nobody has said which language until the host's phone does, and it isn't asked twice", () => {
  const t = table(4);
  assert.deepEqual([t.view("p0").fresh, t.view("p0").lang], [true, "zh"]);
  t.g("p1", "how", { lang: "en" });
  assert.equal(t.view("p0").fresh, true, "a guest doesn't say it for the table");
  t.g("p0", "how", { timer: true });
  assert.equal(t.view("p0").fresh, true, "something else was set");
  t.g("p0", "how", { lang: "en" });
  assert.deepEqual([t.view("p0").fresh, t.view("p0").lang], [undefined, "en"]);
  t.g("p0", "deal");
  assert.ok(t.view("p1").words.every((w) => !/\p{Script=Han}/u.test(w)));
  assert.equal(t.view("p0").fresh, undefined);
});

test("who may do what: the captain calls, more than half turns, the other side cries foul", () => {
  const t = table(8);
  // (English cards: a long Chinese clue is only ever too long)
  t.g("p0", "how", { lang: "en" });
  t.g("p0", "deal");
  const key = t.view(t.cap()).key!;
  const team = t.view("p0").team;
  const mine = key.flatMap((o, i) => (o === team ? [i] : []));
  const [a, b, c] = t.eat();
  t.g(a, "call", { word: CLUE, n: 2 });
  assert.equal(t.view("p0").phase, "call", "not the captain");
  t.g(t.cap(), "call", { word: t.view("p0").words[0], n: 2 });
  assert.equal(t.view("p0").phase, "call", "a word on the table is not a clue");
  t.g(t.cap(), "call", { word: CLUE, n: 2 });
  assert.deepEqual([t.view("p0").phase, t.view("p0").need, t.view("p0").left], ["pick", 2, 3]);
  t.g(t.cap(), "vote", { i: mine[0] });
  assert.deepEqual(t.view("p0").votes, {}, "the captain doesn't point");
  t.g(a, "vote", { i: -1 });
  assert.deepEqual(t.view("p0").votes, {}, "one card at least");
  t.g(a, "vote", { i: mine[0] });
  t.wait(SEEN_MS + 100);
  assert.ok(!t.view("p0").up[mine[0]], "one of three isn't enough");
  t.g(b, "vote", { i: mine[0] });
  assert.equal(t.view("p0").flipping?.i, mine[0]);
  t.g(b, "vote", { i: mine[1] });
  t.wait(FLIP_MS + 5);
  assert.ok(!t.view("p0").up[mine[0]], "a second thought in time");
  t.g(c, "vote", { i: mine[1] });
  t.wait(FLIP_MS + 5);
  assert.ok(t.view("p0").up[mine[1]]);
  assert.deepEqual(t.view("p0").votes, {});
  t.g(a, "foul");
  assert.equal(t.view("p0").team, team, "not on yourselves");
  const [them] = ["red", "blue"].filter((x) => x !== team) as ("red" | "blue")[];
  const judge = t.view("p0").callers[them]!;
  const rival = t.ids.find((p) => t.view("p0").teams[p] === them && p !== judge)!;
  t.g(rival, "foul");
  assert.equal(t.view("p0").team, team, "their captain's to call");
  t.g(judge, "foul");
  assert.deepEqual([t.view("p0").team, t.view("p0").gift, t.view("p0").turns[0].foul], [them, true, true]);
  const theirs = key.flatMap((o, i) => (o === them ? [i] : []));
  t.g(rival, "cover", { i: theirs[0] });
  t.g(judge, "cover", { i: mine[2] });
  assert.equal(t.view("p0").up.filter(Boolean).length, 1, "their captain, and one of their own");
  t.g(judge, "cover", { i: theirs[0] });
  assert.ok(t.view("p0").up[theirs[0]] && !t.view("p0").gift);
  // a clue the phones aren't sure about: this captain says it's fine, guessing starts
  t.g(judge, "call", { word: "坐在沙滩上吧", n: 1 });
  {
    assert.equal(t.view("p0").phase, "rule");
    t.g(t.eat()[0], "vote", { i: theirs[1] });
    assert.deepEqual(t.view("p0").votes, {});
    t.g(judge, "allow");
    assert.equal(t.view("p0").phase, "rule", "not one's own");
    t.g(t.view("p0").callers[team]!, "allow");
  }
  assert.equal(t.view("p0").phase, "pick");
});

test("three people: one team, or two captains and one who guesses for both", () => {
  const t = table(3);
  assert.equal(t.view("p0").coop, true);
  t.g("p0", "how", { three: "duel" });
  let v = t.view("p0");
  assert.ok(!v.coop && v.shared);
  assert.equal(new Set([v.callers.red, v.callers.blue, v.shared]).size, 3);
  // the one between them wants to be captain: they change places
  const was = v.shared!;
  t.g(was, "caller");
  v = t.view("p0");
  assert.ok(v.shared !== was && Object.values(v.callers).includes(was));
  assert.equal(new Set([v.callers.red, v.callers.blue, v.shared]).size, 3);
  for (let k = 0; k < 3; k++) {
    t.g("p0", k ? "again" : "deal");
    v = t.view("p0");
    assert.equal(new Set([v.callers.red, v.callers.blue, v.shared]).size, 3, `game ${k}`);
    assert.equal(t.view(v.shared!).key, null, "guesses for both, sees nothing");
    const key = t.view(v.callers.red!).key!;
    for (let turn = 0; turn < 2; turn++) {
      const team = t.view("p0").team;
      t.g(t.cap(), "call", { word: CLUE, n: 1 });
      const i = key.findIndex((o, x) => o === "civil" && !t.view("p0").up[x]);
      t.all(i);
      assert.notEqual(t.view("p0").team, team);
    }
    t.g(t.cap(), "call", { word: CLUE, n: 1 });
    const lost = t.cap();
    t.all(key.indexOf("killer"));
    t.wait(SEEN_MS + 100);
    assert.deepEqual(t.pens().at(-1)!.who, [lost], "only a captain pays");
  }
  // somebody comes and it is two teams again next time; a captain going ends this one
  t.g("p0", "again");
  t.act(t.view("p0").callers.blue === "p0" ? t.view("p0").callers.red! : t.view("p0").callers.blue!, { a: "leave" });
  assert.equal(t.view("p0").phase, "setup");
  assert.equal(t.view("p0").shared, null);
});

test("two people: after the turn the captain covers one of the enemy's", () => {
  const t = table(2);
  t.g("p0", "deal");
  const cap = t.cap();
  const key = t.view(cap).key!;
  t.g(cap, "call", { word: CLUE, n: 1 });
  t.all(key.indexOf("civil"));
  assert.deepEqual([t.view("p0").phase, t.cap()], ["cover", cap]);
  t.g(t.eat()[0], "cover", { i: key.indexOf("blue") });
  t.g(cap, "cover", { i: key.indexOf("red") });
  assert.equal(t.view("p0").phase, "cover");
  t.g(cap, "cover", { i: key.indexOf("blue") });
  assert.deepEqual([t.view("p0").phase, t.view("p0").waiting.blue], ["call", 7]);
});

test("what a captain has in mind stays on the server until the game is over", () => {
  const t = table(6);
  t.g("p0", "deal");
  const team = t.view("p0").team;
  const cap = t.cap();
  const key = t.view(cap).key!;
  const mine = key.flatMap((o, i) => (o === team ? [i] : []));
  t.g(cap, "call", { word: CLUE, n: 2, aim: [mine[0], mine[1], key.indexOf("killer"), "x", null] });
  const told = () => [...t.ids, "tv-1"].filter((id) => JSON.stringify(t.eng.view(id)).includes('"aim"'));
  assert.deepEqual(told(), [], "not even to the captains");
  t.all(mine[0]);
  assert.deepEqual(told(), []);
  t.all(key.indexOf("killer"));
  assert.deepEqual(told().length, t.ids.length + 1);
  assert.deepEqual(unheard(t.view("tv-1").turns[0]), [mine[1]]);
  // a page from before this one says nothing of it, and an odd one can't break the table
  t.g("p0", "again");
  t.g(t.cap(), "call", { word: CLUE, n: 1, aim: "0" });
  assert.equal(t.view("p0").phase, "pick");
});

test("the end: the losers pay, twice for the assassin; again has other captains", () => {
  const t = table(4);
  t.g("p0", "deal");
  const team = t.view("p0").team;
  const losers = t.ids.filter((p) => t.view("p0").teams[p] === team).sort();
  const key = t.view(t.cap()).key!;
  const were = { ...t.view("p0").callers };
  t.g(t.cap(), "call", { word: CLUE, n: 1 });
  t.all(key.indexOf("killer"));
  const v = t.view("p0");
  assert.deepEqual([v.phase, v.why, v.winner !== team], ["end", "killer", true]);
  t.wait(SEEN_MS + 100);
  assert.equal(t.pens().length, 1);
  assert.deepEqual([[...t.pens()[0].who].sort(), t.pens()[0].kind], [losers, "two"]);
  const words = v.words;
  t.g("p0", "again");
  const w = t.view("p0");
  assert.equal(w.phase, "call");
  assert.ok(w.words.every((x) => !words.includes(x)));
  assert.notEqual(w.callers.red, were.red);
  assert.notEqual(w.callers.blue, were.blue);
});

test("the sand-glass runs out on whoever is slow", () => {
  const t = table(4);
  t.g("p0", "how", { timer: true, lang: "en", van: true });
  assert.deepEqual([t.view("p1").packs, t.view("p1").van, t.view("p1").night], [["van"], true, false], "from a phone that knows no packs");
  t.g("p0", "how", { packs: ["tale", "food", "nonsense"] });
  assert.deepEqual([t.view("p1").packs, t.view("p1").van], [["food", "tale"], false]);
  t.g("p1", "how", { night: true });
  assert.equal(t.view("p1").night, false, "only the host");
  t.g("p0", "deal");
  const team = t.view("p0").team;
  assert.equal(t.view("p0").lang, "en");
  t.wait(CALL_MS + 100);
  assert.deepEqual([t.view("p0").phase, t.view("p0").team !== team], ["call", true]);
  t.g(t.cap(), "call", { word: "zzz", n: 1 });
  t.wait(PICK_MS + 100);
  assert.deepEqual([t.view("p0").phase, t.view("p0").team], ["call", team]);
});

test("no sand-glass on: whoever has to wait turns one over, and nobody has less time than with it", () => {
  const t = table(4);
  t.g("p0", "deal");
  const team = t.view("p0").team;
  const turn = (pid: string) => t.g(pid, "glass", { step: t.view(pid).step });
  const waits = () => t.ids.filter((p) => p !== t.cap() && !(t.view("p0").phase === "pick" && t.eat().includes(p)));
  const from = t.view("p0").glassAt!;
  assert.deepEqual([t.view("p0").endsAt, t.view("p0").turned], [0, undefined]);
  // too early; and never the captain themselves
  turn(t.eat()[0]);
  t.wait(CALL_MS - GLASS_MS - 1);
  turn(t.eat()[0]);
  assert.equal(t.view("p0").endsAt, 0, "too early");
  t.wait(1);
  turn(t.cap());
  assert.equal(t.view("p0").endsAt, 0, "not by whoever is thinking");
  t.g(waits()[0], "glass", { step: t.view("p0").step + 1 });
  assert.equal(t.view("p0").endsAt, 0, "not for another turn");
  const who = waits()[0];
  turn(who);
  const v = t.view("p0");
  assert.deepEqual([v.endsAt, v.turned, v.glassAt], [from + GLASS_MS, who, undefined], "everybody sees who it was, and it can't be turned twice");
  turn(waits()[1]);
  assert.deepEqual([t.view("p0").endsAt, t.view("p0").turned], [v.endsAt, who]);
  // it runs out like the other one: the turn goes over, and the next captain has all the time again
  t.wait(GLASS_MS - 1);
  assert.equal(t.view("p0").team, team);
  t.wait(2);
  const next = t.view("p0");
  assert.deepEqual([next.phase, next.team !== team, next.endsAt, next.turned], ["call", true, 0, undefined]);
  assert.ok(next.glassAt! > v.endsAt + CALL_MS - GLASS_MS - 5);
  // a team that talks and talks: the captain may, and the others; each window that opens begins it again
  const key = t.view(t.cap()).key!;
  const mine = key.flatMap((k, i) => (k === next.team ? [i] : []));
  t.g(t.cap(), "call", { word: CLUE, n: 3 });
  t.wait(PICK_MS - GLASS_MS - 10);
  t.all(mine[0]);
  t.wait(PICK_MS - GLASS_MS - 10);
  turn(t.cap());
  assert.equal(t.view("p0").endsAt, 0, "somebody has just come out");
  t.wait(20);
  turn(t.eat()[0]);
  assert.equal(t.view("p0").endsAt, 0, "not by whoever is guessing");
  turn(t.cap());
  const ends = t.view("p0").endsAt;
  assert.ok(ends > 0 && t.view("p0").turned === t.cap());
  // (it goes on running when they find another)
  t.all(mine[1]);
  assert.equal(t.view("p0").endsAt, ends);
  t.wait(GLASS_MS);
  assert.deepEqual([t.view("p0").phase, t.view("p0").team, t.view("p0").turned], ["call", team, undefined]);
});

test("the sand-glass anybody can turn: another captain in the middle of it begins afresh; with it on there is none", () => {
  const t = table(6);
  t.g("p0", "deal");
  const gone = t.cap();
  const stays = t.ids.find((p) => p !== gone && t.view(p).teams[p] !== t.view(p).team)!;
  t.wait(CALL_MS - GLASS_MS);
  t.g(stays, "glass", { step: t.view(stays).step });
  assert.equal(t.view(stays).turned, stays);
  t.wait(40_000);
  t.act(gone, { a: "leave" });
  const v = t.view(stays);
  assert.ok(v.callers[v.team] && v.callers[v.team] !== gone);
  assert.deepEqual([v.endsAt, v.turned], [0, undefined], "it was for the one who has gone");
  t.wait(GLASS_MS);
  assert.deepEqual([t.view(stays).phase, t.view(stays).team], ["call", v.team], "and nothing runs out any more");
  const u = table(4);
  u.g("p0", "how", { timer: true });
  u.g("p0", "deal");
  const ends = u.view("p0").endsAt;
  u.wait(CALL_MS - GLASS_MS + 1000);
  assert.equal(u.view("p0").glassAt, undefined);
  u.g(u.eat()[0], "glass", { step: u.view("p0").step });
  assert.deepEqual([u.view("p0").endsAt, u.view("p0").turned], [ends, undefined]);
});

test("the sand-glass anybody can turn, where a captain has to decide something", () => {
  // one team: after the turn the captain lets one of the enemy's go
  const t = table(2);
  t.g("p0", "deal");
  const cap = t.cap();
  const [eats] = t.eat();
  const key = t.view(cap).key!;
  t.g(cap, "call", { word: CLUE, n: 1 });
  t.all(key.indexOf("civil"));
  assert.equal(t.view(eats).phase, "cover");
  const step = t.view(eats).step;
  t.wait(PICK_MS - GLASS_MS);
  t.g(cap, "glass", { step });
  assert.equal(t.view(eats).endsAt, 0);
  t.g(eats, "glass", { step });
  assert.equal(t.view(eats).turned, eats);
  t.wait(GLASS_MS + 1);
  assert.deepEqual([t.view(eats).phase, t.view(eats).waiting.blue], ["call", 7], "chance lets one go");
  // a clue the phones aren't sure about: the other captain has to say, and doesn't
  const u = table(4);
  u.g("p0", "deal");
  const who = u.cap();
  u.g(who, "call", { word: "坐在沙滩上吧", n: 1 });
  const v = u.view("p0");
  assert.equal(v.phase, "rule");
  const judge = v.callers[v.team === "red" ? "blue" : "red"]!;
  u.wait(PICK_MS - GLASS_MS);
  u.g(judge, "glass", { step: v.step });
  assert.equal(u.view("p0").endsAt, 0);
  u.g(who, "glass", { step: v.step });
  assert.equal(u.view("p0").turned, who);
  u.wait(GLASS_MS + 1);
  assert.equal(u.view("p0").phase, "pick", "then it is allowed");
});

test("a phone goes dark, someone leaves, someone comes late", () => {
  const t = table(6);
  t.g("p0", "deal");
  const key = t.view(t.cap()).key!;
  const team = t.view("p0").team;
  t.g(t.cap(), "call", { word: CLUE, n: 3 });
  const [a, b] = t.eat();
  assert.equal(t.view("p0").need, 2);
  t.g(a, "vote", { i: key.indexOf(team) });
  t.eng.setOnline(b, false);
  t.eng.flush();
  t.wait(FLIP_MS + 5);
  assert.ok(t.view("p0").up[key.indexOf(team)], "the one who is here decides");
  t.eng.hello("late", "Late", false);
  t.eng.flush();
  assert.ok(t.view("late").teams.late, "a seat in the smaller team");
  assert.equal(t.view("late").key, null);
  // the captain leaves: somebody of the same team takes over
  const cap = t.cap();
  t.act(cap, { a: "leave" });
  const next = t.view("late").callers[team];
  assert.ok(next && next !== cap);
  // and with too few of them left it goes back to the teams, without breaking
  for (const p of [...t.ids]) if (p !== "p0") t.act(p, { a: "leave" });
  assert.ok(["setup", "call", "pick", "cover"].includes(t.view("late").phase));
});

test("午夜场 at a table: the host's switch, its own words, and everybody told; medals once it is over", () => {
  const t = table(6);
  t.g("p0", "how", { night: true });
  t.g("p0", "deal");
  const v = t.view("p3");
  assert.equal(v.night, true);
  assert.ok(v.words.every((w) => PASS_WORDS.zh.night.includes(w)));
  assert.equal(v.medals, undefined, "none before it is over");
  const team = v.team;
  const cap = t.cap();
  const key = t.view(cap).key!;
  t.g(cap, "call", { word: CLUE, n: 3 });
  const ours = key.flatMap((o, i) => (o === team ? [i] : []));
  const guess = t.eat();
  t.all(ours[0]);
  t.all(ours[1]);
  t.all(key.indexOf("killer"));
  const w = t.view("p3");
  assert.equal(w.phase, "end");
  assert.deepEqual(w.medals, [
    { what: "caller", who: [cap], n: 2 },
    { what: "ears", who: guess, n: 2 },
    { what: "killer", who: guess, n: guess.length },
  ]);
  // back to the teams: the switch stays as it was until the host turns it off
  t.g("p0", "teams");
  assert.equal(t.view("p0").night, true);
  t.g("p0", "how", { night: false });
  t.g("p0", "deal");
  assert.equal(t.view("p0").night, false);
});

test("a whole game by phones that lift at random, two to twelve", () => {
  for (let n = 2; n <= 12; n++) {
    const t = table(n);
    const r = dice(n * 31);
    t.g("p0", "deal");
    let steps = 0;
    while (t.view("p0").phase !== "end") {
      assert.ok(++steps < 200, `${n} people never finish`);
      if (t.view("p0").phase === "call") t.g(t.cap(), "call", { word: CLUE, n: 1 + Math.floor(r() * 3) });
      else if (t.view("p0").phase === "cover") t.g(t.cap(), "cover", { i: t.view(t.cap()).key!.findIndex((o, i) => o === "blue" && !t.view("p0").up[i]) });
      else {
        const v = t.view("p0");
        const open = v.up.flatMap((x, i) => (x ? [] : [i]));
        t.all(open[Math.floor(r() * open.length)]);
      }
    }
    const v = t.view("p0");
    assert.ok(v.why && v.winner);
  }
});

test("the same with people who can't wait: a glass is turned whenever it may be, and runs out or doesn't", () => {
  let turned = 0;
  for (let n = 2; n <= 12; n++) {
    const t = table(n);
    const r = dice(n * 17 + 5);
    if (n === 3) t.g("p0", "how", { three: "duel" });
    t.g("p0", "deal");
    let steps = 0;
    while (t.view("p0").phase !== "end") {
      assert.ok(++steps < 400, `${n} people never finish`);
      t.wait(Math.floor(r() * 75_000));
      const v = t.view("p0");
      if (v.phase === "end") break;
      // everybody presses at once: the first of those who wait has it, and the table says who
      if (!v.endsAt && r() < 0.7) {
        for (const p of t.ids) t.g(p, "glass", { step: v.step });
        const w = t.view("p0");
        assert.equal(!!w.endsAt, !!w.turned);
        assert.equal(w.glassAt === undefined, !!w.endsAt);
        if (w.turned) {
          turned++;
          assert.ok(v.phase === "pick" ? !t.eat().includes(w.turned) : w.turned !== t.cap(), "not by whoever is up");
        }
        if (r() < 0.4) {
          t.wait(GLASS_MS + 1);
          continue;
        }
      }
      if (v.phase === "call") t.g(t.cap(), "call", { word: CLUE, n: 1 + Math.floor(r() * 3) });
      else if (v.phase === "cover") t.g(t.cap(), "cover", { i: t.view(t.cap()).key!.findIndex((o, i) => o === "blue" && !v.up[i]) });
      else {
        const open = v.up.flatMap((x, i) => (x ? [] : [i]));
        t.all(open[Math.floor(r() * open.length)]);
      }
    }
    assert.deepEqual([t.view("p0").endsAt, t.view("p0").turned, t.view("p0").glassAt], [0, undefined, undefined], "nothing runs once it is over");
  }
  assert.ok(turned > 30, `only ${turned}`);
});

test("whoever opens has a line and a voice for it, and two in a row who look the same don't say the same", () => {
  for (const lang of ["zh", "en"] as const)
    for (const line of [...Object.keys(LINES), ...Object.keys(RADIO)] as (keyof typeof LINES | keyof typeof RADIO)[]) {
      const [from, long] = VOICE[lang].at[line];
      assert.ok(from >= 0 && long > 0.4 && long < 4.5, `${lang} ${line}: ${from} ${long}`);
    }
  const r = dice(5);
  for (let game = 0; game < 40; game++) {
    const words = dealWords({ lang: "zh", recent: [], rand: r });
    const night = game % 3 === 0;
    const key = newTable({ words, lang: "zh", coop: false, rand: r }).key;
    const shown = words.map((): Owner | null => null);
    const turns: Turn[] = [];
    const said = new Map<string, string>();
    const home = new Set<string>();
    const order = words.map((_, i) => i).sort(() => r() - 0.5);
    for (const i of order) {
      const team = r() < 0.5 ? "red" : "blue";
      shown[i] = key[i];
      turns.push({ team, word: "x", n: 1, hits: key[i] === team ? [i] : [], ...(key[i] !== team && { miss: i }) });
      const who = neighbours({ words, shown, turns, night }).get(i);
      const line = lineOf({ what: key[i], team, i, who, words, shown });
      assert.ok(line in LINES, line);
      const from = key[i] === "civil" ? who! : key[i] === "killer" ? "killer" : `${key[i] === team ? "agent" : "wrong"}${agentOf(i)}`;
      assert.ok(line.startsWith(from), `${line} isn't ${from}'s`);
      if (key[i] === "civil") assert.ok(!home.has(who!) && home.add(who!), `${who} lives there twice`);
      if (/agent/.test(line)) assert.notEqual(said.get(`${agentOf(i)}`), line);
      if (/agent|wrong/.test(line)) said.set(`${agentOf(i)}`, line);
    }
  }
});

test("the night the year turns is the 31st and the 1st in B.C., and somebody slow is told so before midnight", () => {
  const at = (utc: string) => Date.parse(utc);
  for (const [utc, eve, last] of [
    ["2026-12-31T06:59:00Z", false, false],
    ["2026-12-31T07:01:00Z", true, true],
    ["2027-01-01T06:59:00Z", true, true],
    ["2027-01-01T07:01:00Z", true, false],
    ["2027-01-02T07:01:00Z", false, false],
  ] as const) {
    assert.equal(isEve(at(utc)), eve, utc);
    assert.equal(lastDay(at(utc)), last, utc);
    assert.equal(newYear(at(utc)), 2027, utc);
  }
  assert.equal(slowSays("call", 19, false), null);
  assert.equal(slowSays("pick", 39, true), null);
  assert.match(radioSays(slowSays("call", 80, true)!, true), /^总部：.*明年了$/);
  assert.doesNotMatch(radioSays(slowSays("call", 80, false)!, true), /明年/);
  assert.equal(slowSays("call", 999, true), "slow-5");
  for (const n of [2, 3, 4, 5, 9]) for (const zh of [true, false]) assert.ok(streakSays(n, zh), `${n} in a row`);
});

console.log(`${passed} passed`);
