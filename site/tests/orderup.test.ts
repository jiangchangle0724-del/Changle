/* 暗号上菜: the words, the rules, and what each phone is told. Run with `npx tsx tests/orderup.test.ts` */
import assert from "node:assert/strict";
import { ORDER_WORDS } from "../src/data/orderup";
import { freshRoom, RoomEngine } from "../src/shared/engine/room";
import { LIFT_MS } from "../src/shared/engine/games/orderup";
import { bestCall, call, COOP_ROUNDS, dealWords, foul, lift, newTable, roundsLeft, stop, timeUp, tooClose, troubleWith, waiting, type Owner, type Table } from "../src/shared/orderup/rules";
import type { Action, OrderUpView, PenaltyEvent, RoomEvent } from "../src/shared/protocol";
import { publicView } from "../src/tv/views";

let passed = 0;
const test = (name: string, f: () => void) => {
  f();
  passed++;
  console.log("ok", name);
};
/** the same chance every time */
const dice = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

test("the words: enough of them, none twice, short enough for a dish", () => {
  for (const [lang, packs] of Object.entries(ORDER_WORDS))
    for (const [pack, list] of Object.entries(packs)) {
      assert.ok(list.length >= (pack === "all" ? 400 : 60), `${lang} ${pack}: ${list.length}`);
      assert.equal(new Set(list.map((w) => w.toLowerCase())).size, list.length, `${lang} ${pack} has one twice`);
      for (const w of list) assert.ok(lang === "zh" ? /^\p{Script=Han}{1,4}$/u.test(w) : w.split(" ").every((x) => x.length <= 9), w);
    }
});

test("a table: 25 words, none like another, none from the last ones; nine, eight, seven and one", () => {
  for (const lang of ["zh", "en"] as const) {
    let seen: string[] = [];
    for (let k = 1; k <= 60; k++) {
      const words = dealWords(ORDER_WORDS[lang].all, seen, lang, dice(k));
      assert.equal(new Set(words).size, 25);
      for (const w of words) assert.ok(!seen.includes(w), `${w} again`);
      for (let i = 0; i < 25; i++) for (let j = 0; j < i; j++) assert.ok(!tooClose(words[i], words[j], lang), `${words[i]} / ${words[j]}`);
      seen = [...seen, ...words].slice(-100);
      const t = newTable({ words, lang, coop: false, rand: dice(k + 7) });
      const n = (o: Owner) => t.key.filter((x) => x === o).length;
      assert.deepEqual([n(t.first), n(t.first === "red" ? "clear" : "red"), n("plain"), n("chili")], [9, 8, 7, 1]);
    }
    // the little pack too, over and over
    seen = [];
    for (let k = 1; k <= 20; k++) {
      const words = dealWords(ORDER_WORDS[lang].van, seen, lang, dice(k));
      assert.equal(new Set(words).size, 25, `${lang} van`);
      seen = [...seen.filter((w) => !words.includes(w)), ...words].slice(-30);
    }
  }
});

const T = (words: string[], lang: "zh" | "en", up: number[] = []) => ({ words, lang, up: words.map((_, i) => up.includes(i)) });
test("clues: one word, not one on the table, nothing shared with one", () => {
  const zh = T(["海狸", "火锅", "月亮"], "zh");
  assert.equal(troubleWith("", zh)?.what, "empty");
  assert.equal(troubleWith("海边 沙滩", zh)?.what, "words");
  assert.equal(troubleWith("海边，沙滩", zh)?.what, "words");
  assert.equal(troubleWith("火锅", zh)?.what, "same");
  assert.deepEqual(troubleWith("海边", zh), { what: "letter", word: "海狸" });
  assert.equal(troubleWith("沙滩", zh), null);
  assert.equal(troubleWith("海边", T(["海狸", "火锅"], "zh", [0])), null, "a lid that is off no longer counts");
  const en = T(["Cook", "Star", "Bubble tea"], "en");
  assert.equal(troubleWith("cook", en)?.what, "same");
  assert.equal(troubleWith("cooking", en)?.what, "inside");
  assert.equal(troubleWith("starfish", en)?.what, "inside");
  assert.equal(troubleWith("two words", en)?.what, "words");
  assert.equal(troubleWith("kitchen", en), null);
});

/** a table whose dishes are where we want them: the first nine red, eight clear, seven nobody's, the last the devil */
const laid = (coop = false): Table => ({ ...newTable({ words: Array.from({ length: 25 }, (_, i) => `w${i}`), lang: "en", coop, first: "red", rand: dice(3) }), key: Array.from({ length: 25 }, (_, i): Owner => (i < 9 ? "red" : i < 17 ? (coop ? "plain" : "clear") : i < 24 ? "plain" : "chili")) });

test("a turn: number plus one, at least one, and whose dish ends it", () => {
  const t = laid();
  assert.ok(!lift(t, 0), "nothing before a clue");
  assert.ok(!call(t, "x", 0) && !call(t, "x", 10));
  assert.ok(call(t, "sea", 2));
  assert.ok(!stop(t), "at least one lid");
  assert.equal(lift(t, 0), "red");
  assert.ok(!lift(t, 0), "not the same one twice");
  assert.equal(lift(t, 1), "red");
  assert.equal(t.left, 1);
  assert.equal(lift(t, 2), "red");
  assert.deepEqual([t.phase, t.team], ["call", "clear"], "three for a two, and over it goes");
  call(t, "land", 1);
  assert.equal(lift(t, 20), "plain");
  assert.equal(t.team, "red");
  call(t, "air", 3);
  lift(t, 3);
  assert.ok(stop(t));
  assert.equal(t.team, "clear");
  call(t, "fire", 1);
  assert.equal(lift(t, 4), "red", "one of theirs");
  assert.equal(waiting(t, "red"), 4);
  assert.equal(bestCall(t.turns)?.word, "sea");
});

test("how it ends: served, by the other side too; the devil; a foul gives a dish away", () => {
  let t = laid();
  call(t, "all", 9);
  for (let i = 0; i < 8; i++) lift(t, i);
  stop(t);
  call(t, "oops", 1);
  lift(t, 8);
  assert.deepEqual([t.phase, t.winner, t.why], ["end", "red", "served"], "they lifted our last one");
  t = laid();
  call(t, "hot", 1);
  lift(t, 24);
  assert.deepEqual([t.phase, t.winner, t.why], ["end", "clear", "chili"]);
  t = laid();
  call(t, "w3 again", 2);
  const given = foul(t, dice(5))!;
  assert.equal(t.key[given], "clear");
  assert.deepEqual([t.team, t.phase, waiting(t, "clear")], ["clear", "call", 7]);
  assert.equal(bestCall(t.turns), null);
});

test("together: nine rounds, no foul, a silent caller uses one", () => {
  const t = laid(true);
  assert.equal(roundsLeft(t), COOP_ROUNDS);
  timeUp(t);
  assert.equal(roundsLeft(t), COOP_ROUNDS - 1);
  for (let k = 0; k < COOP_ROUNDS - 1; k++) {
    assert.ok(call(t, "a", 1));
    assert.equal(foul(t, dice(1)), null);
    lift(t, 9 + k);
  }
  assert.deepEqual([t.phase, t.winner, t.why], ["end", null, "rounds"]);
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
  const view = (pid: string) => eng.view(pid).game as OrderUpView;
  const wait = (ms: number) => {
    now += ms;
    eng.due();
    keep();
  };
  act("p0", { a: "start", game: "orderup" });
  const pens = () => events.filter((e): e is PenaltyEvent => e.k === "penalty");
  /** the caller of the team that is up, and the people who lift for it */
  const cap = () => view("p0").callers[view("p0").team]!;
  const eat = () => ids.filter((p) => view("p0").teams[p] === view("p0").team && p !== cap());
  const all = (i: number) => {
    eat().forEach((p) => view(p).phase === "pick" && view(p).votes[p] !== i && g(p, "vote", { i }));
    wait(LIFT_MS + 5);
  };
  return { eng, ids, act, g, view, wait, pens, cap, eat, all };
}
/** a clue that nothing on any table objects to */
const CLUE = "ㄅㄆ";

test("teams: even, a caller each; two or three people play together", () => {
  for (let n = 2; n <= 12; n++) {
    const t = table(n);
    const v = t.view("p0");
    assert.equal(v.phase, "setup");
    assert.equal(v.coop, n < 4);
    const red = t.ids.filter((p) => v.teams[p] === "red").length;
    assert.ok(n < 4 ? red === n : Math.abs(red - (n - red)) <= 1, `${n}: ${red}`);
    for (const team of n < 4 ? (["red"] as const) : (["red", "clear"] as const)) assert.equal(v.teams[v.callers[team]!], team);
  }
  const t = table(4);
  t.g("p1", "deal");
  assert.equal(t.view("p0").phase, "setup", "only the host serves");
});

test("the key leaves the server for the two callers alone", () => {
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
        v.shown.forEach((o, i) => assert.ok(v.up[i] ? o : o === null, "only what is lifted"));
        // nor anywhere else in what is sent: the devil is one dish, named only when it is out
        assert.ok(!JSON.stringify(t.eng.view(id)).includes('"chili"'), `${id}: the devil is not in the message`);
      }
      assert.equal((publicView(v) as OrderUpView).key, null, "the big screen's own guard");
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
  t.all(key.indexOf("chili"));
  assert.equal(t.view("tv-1").phase, "end");
  assert.deepEqual(t.view("tv-1").shown, key);
});

test("who may do what: the caller calls, more than half lifts, the other side cries foul", () => {
  const t = table(8);
  t.g("p0", "deal");
  const key = t.view(t.cap()).key!;
  const team = t.view("p0").team;
  const mine = key.flatMap((o, i) => (o === team ? [i] : []));
  const [a, b, c] = t.eat();
  t.g(a, "call", { word: CLUE, n: 2 });
  assert.equal(t.view("p0").phase, "call", "not the caller");
  t.g(t.cap(), "call", { word: t.view("p0").words[0], n: 2 });
  assert.equal(t.view("p0").phase, "call", "a word on the table is not a clue");
  t.g(t.cap(), "call", { word: CLUE, n: 2 });
  assert.deepEqual([t.view("p0").phase, t.view("p0").need, t.view("p0").left], ["pick", 2, 3]);
  t.g(t.cap(), "vote", { i: mine[0] });
  assert.deepEqual(t.view("p0").votes, {}, "the caller doesn't point");
  t.g(a, "vote", { i: -1 });
  assert.deepEqual(t.view("p0").votes, {}, "one lid at least");
  t.g(a, "vote", { i: mine[0] });
  t.wait(5000);
  assert.ok(!t.view("p0").up[mine[0]], "one of three isn't enough");
  t.g(b, "vote", { i: mine[0] });
  assert.equal(t.view("p0").lifting?.i, mine[0]);
  t.g(b, "vote", { i: mine[1] });
  t.wait(LIFT_MS + 5);
  assert.ok(!t.view("p0").up[mine[0]], "a second thought in time");
  t.g(c, "vote", { i: mine[1] });
  t.wait(LIFT_MS + 5);
  assert.ok(t.view("p0").up[mine[1]]);
  assert.deepEqual(t.view("p0").votes, {});
  t.g(a, "foul");
  assert.equal(t.view("p0").team, team, "not on yourselves");
  const rival = t.ids.find((p) => t.view("p0").teams[p] !== team)!;
  t.g(rival, "foul");
  assert.notEqual(t.view("p0").team, team);
  assert.equal(t.view("p0").turns[0].foul, t.view("p0").last?.i);
});

test("the end: the losers pay, twice for the devil; again has other callers", () => {
  const t = table(4);
  t.g("p0", "deal");
  const team = t.view("p0").team;
  const losers = t.ids.filter((p) => t.view("p0").teams[p] === team).sort();
  const key = t.view(t.cap()).key!;
  const were = { ...t.view("p0").callers };
  t.g(t.cap(), "call", { word: CLUE, n: 1 });
  t.all(key.indexOf("chili"));
  const v = t.view("p0");
  assert.deepEqual([v.phase, v.why, v.winner !== team], ["end", "chili", true]);
  t.wait(5000);
  assert.equal(t.pens().length, 1);
  assert.deepEqual([[...t.pens()[0].who].sort(), t.pens()[0].kind], [losers, "two"]);
  const words = v.words;
  t.g("p0", "again");
  const w = t.view("p0");
  assert.equal(w.phase, "call");
  assert.ok(w.words.every((x) => !words.includes(x)));
  assert.notEqual(w.callers.red, were.red);
  assert.notEqual(w.callers.clear, were.clear);
});

test("the sand-glass runs out on whoever is slow", () => {
  const t = table(4);
  t.g("p0", "how", { timer: true, lang: "en", pack: "van" });
  t.g("p0", "deal");
  const team = t.view("p0").team;
  assert.equal(t.view("p0").lang, "en");
  t.wait(90_100);
  assert.deepEqual([t.view("p0").phase, t.view("p0").team !== team], ["call", true]);
  t.g(t.cap(), "call", { word: "zzz", n: 1 });
  t.wait(60_100);
  assert.deepEqual([t.view("p0").phase, t.view("p0").team], ["call", team]);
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
  t.wait(LIFT_MS + 5);
  assert.ok(t.view("p0").up[key.indexOf(team)], "the one who is here decides");
  t.eng.hello("late", "Late", false);
  t.eng.flush();
  assert.ok(t.view("late").teams.late, "a seat in the smaller team");
  assert.equal(t.view("late").key, null);
  // the caller leaves: somebody of the same team takes over
  const cap = t.cap();
  t.act(cap, { a: "leave" });
  const next = t.view("late").callers[team];
  assert.ok(next && next !== cap);
  // and with too few of them left it goes back to the teams, without breaking
  for (const p of [...t.ids]) if (p !== "p0") t.act(p, { a: "leave" });
  assert.ok(["setup", "call", "pick"].includes(t.view("late").phase));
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
      else {
        const v = t.view("p0");
        const open = v.up.flatMap((x, i) => (x ? [] : [i]));
        t.all(open[Math.floor(r() * open.length)]);
      }
    }
    const v = t.view("p0");
    assert.ok(v.why && (v.winner || v.coop));
  }
});

console.log(`${passed} passed`);
