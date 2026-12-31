/** 接得上 · Say Next: the fuse, the objections, the cards (npx tsx tests/saynext.test.ts) */
import assert from "node:assert/strict";
import { CHAINS, LETTER_THINGS, SHAPES } from "../src/data/saynext/cards";
import { LETTERS_EN, LETTERS_ZH, STARTS } from "../src/data/saynext/letters";
import { chainFrom, follows, isIdiom } from "../src/party/saynext/idioms";
import { freshRoom, RoomEngine } from "../src/shared/engine/room";
import type { Action, PenaltyEvent, RoomEvent, SaynextView } from "../src/shared/protocol";
import { awards, burn, cardOf, deal, face, fuse, KINDS_OF, letterAt, light, newTable, next, object, pass, rule, winner, type Table } from "../src/shared/saynext/rules";

let ran = 0;
const test = (name: string, f: () => void) => {
  f();
  ran++;
  console.log("ok", name);
};
const int = (seed: number) => (n: number) => ((seed = (seed * 48271) % 2147483647), seed % n);
const table = (kind: Parameters<typeof deal>[1] = "idiom"): Table => newTable(deal("zh", kind, int(7)), "left", false);

test("the fuse is ten seconds, shorter every time, and never under four; a sentence gets longer", () => {
  assert.equal(fuse("idiom", 0), 10_000);
  assert.ok(fuse("idiom", 5) < fuse("idiom", 4));
  assert.equal(fuse("idiom", 99), 4000);
  assert.ok(fuse("letters", 0) > fuse("idiom", 0) && fuse("letters", 99) > 4000);
});
test("it goes back and forth, and only the ones who hold it can hand it over", () => {
  let t = light(table(), 0);
  assert.equal(pass(t, "right", 3000), t);
  assert.equal(pass(t, "left", 100), t, "a double tap is one");
  t = pass(t, "left", 3000, "mia");
  assert.deepEqual([t.turn, t.called, t.n, t.span], ["right", "mia", 1, 9500]);
  t = pass(t, "right", 5000);
  assert.equal(t.log[1].who, "mia", "whoever was named said it");
  assert.equal(t.called, null);
});
test("whoever holds it when it's out loses the round, starts the next, and two rounds are the game", () => {
  let t = light(table(), 0);
  assert.equal(burn(t, 9999), t);
  t = burn(t, 10_000);
  assert.deepEqual([t.phase, t.wins.right], ["boom", 1]);
  assert.equal(pass(t, "left", 10_001), t);
  t = next(t);
  assert.deepEqual([t.phase, t.round, t.turn], ["ready", 1, "left"]);
  t = burn(light(t, 20_000), 31_000);
  assert.deepEqual([t.phase, winner(t)], ["end", "right"]);
});
test("不算 stops the fuse; a yes goes on from there, a no hands it back with the time there was", () => {
  let t = pass(light(table(), 0), "left", 4000, "mia");
  assert.equal(object(t, "left", 5000), t, "not against yourself");
  const v = object(t, "right", 6000);
  assert.equal(v.phase, "vote");
  assert.equal(burn(v, 99_000), v, "nothing burns while they talk");
  const yes = rule(v, true, 50_000);
  assert.equal(yes.until, 50_000 + 7500);
  assert.equal(yes.no.right, 1);
  const no = rule(v, false, 50_000);
  assert.deepEqual([no.turn, no.n, no.until, no.log.length, no.no.right, no.calls.mia], ["left", 0, 56_000, 0, 0, 0]);
  t = rule(object(yes, "right", 51_000), true, 60_000);
  assert.equal(object(t, "right", 61_000), t, "two that were wrong are all a team has");
});
test("nobody objects before anything was said", () => {
  const t = light(table(), 0);
  assert.equal(object(t, "left", 1000), t);
});
test("a mixed game has one of each kind, and leaves out what the last games had", () => {
  for (const lang of ["zh", "en"] as const) assert.deepEqual([...deal(lang, "mix", int(3)).map((c) => c.kind)].sort(), [...KINDS_OF[lang]].sort());
  const seen = Array.from({ length: CHAINS.length - 3 }, (_, i) => `chain:${i}`);
  assert.ok(deal("en", "chain", int(5), seen).every((c) => c.i >= CHAINS.length - 3));
  assert.equal(new Set(deal("en", "chain", int(5)).map((c) => c.i)).size, 3);
});
test("a sentence has new letters after every pass, and the same ones when it comes back", () => {
  let t = light(newTable(deal("zh", "letters", int(9)), "left", false), 0);
  const a = letterAt(t);
  t = pass(t, "left", 5000);
  assert.notEqual(letterAt(t), a);
  assert.equal(letterAt(rule(object(t, "right", 6000), false, 9000)), a);
});
test("two hundred sets of letters in each language, each with a way out", () => {
  assert.ok(LETTERS_ZH.length >= 200 && LETTERS_EN.length >= 200);
  assert.ok(LETTERS_ZH.every((x) => /^\p{Script=Han}{5}[a-z]{5}$/u.test(x)));
  assert.equal(new Set(LETTERS_ZH.map((x) => x.slice(5))).size, LETTERS_ZH.length);
  assert.ok(LETTERS_EN.every((x) => x.split(" ").length >= 3 && x.split(" ").length <= 5));
  assert.ok(LETTERS_ZH.some((x) => x.endsWith("styds")));
  assert.equal(face({ kind: "initials", i: 0 }).big, "B M C B");
});
test("every chain is one, in both languages", () => {
  for (const s of LETTER_THINGS) {
    let at = s.first;
    for (const w of s.say.split(", ")) {
      assert.equal(w.toLowerCase()[0], at.toLowerCase().replace(/[^a-z]/g, "").at(-1), `${s.name}: ${at} → ${w}`);
      at = w;
    }
  }
  for (const c of CHAINS) {
    const w = c.toLowerCase().split(", ");
    for (let i = 1; i < w.length; i++) assert.ok(Array.from({ length: w[i - 1].length - 1 }, (_, k) => w[i - 1].slice(-k - 2)).some((x) => w[i].startsWith(x)), `${w[i - 1]} → ${w[i]}`);
  }
  assert.ok(SHAPES.every((s) => s.say.split(" ").length >= 8));
});
test("every idiom to start from is one, and has a way on for eight more", () => {
  for (const s of STARTS) {
    assert.ok(isIdiom(s), s);
    const c = chainFrom(s, true);
    assert.equal(c.length, 8, `${s}: ${c.join(" ")}`);
    assert.equal(new Set(c).size, 8);
    [s, ...c].reduce((a, b) => (assert.ok(follows(a, b, true), `${a} → ${b}`), b));
  }
  assert.ok(!isIdiom("四个汉字"));
  assert.ok(follows("一马当先", "先见之明", false) && !follows("一马当先", "鲜为人知", false) && follows("一马当先", "鲜为人知", true));
});
test("the awards", () => {
  let t = light(table(), 0);
  t = pass(t, "left", 4000, "mia");
  t = pass(t, "right", 5200, "ann");
  t = pass(t, "left", 9000, "mia");
  const a = awards(t);
  assert.deepEqual([a.said, a.longest, a.quick?.who, a.quick?.ms, a.called?.pid, a.called?.n], [3, 3, "mia", 1200, "mia", 2]);
  assert.equal(cardOf(t).kind, "idiom");
});

/* ---------------------------------------------------------------- at a table */
function room(n: number, set: object = {}) {
  let clock = 1_000_000;
  let seed = 99;
  const eng = new RoomEngine(freshRoom("ABCD", clock), { now: () => clock, rand: () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648 });
  const events: RoomEvent[] = [];
  const keep = () => void events.push(...eng.flush().events);
  const names = ["Ana", "Bo", "Cy", "Dee"].slice(0, n);
  names.forEach((x, i) => assert.equal(eng.hello(x.toLowerCase(), x, i === 0), null));
  const act = (pid: string, a: Action) => (eng.act(pid, a), keep());
  const wait = (ms: number) => {
    const to = clock + ms;
    while (clock < to) {
      clock = Math.min(to, clock + 50);
      eng.due();
    }
    keep();
  };
  const g = (pid: string, x: string, more: object = {}) => act(pid, { a: "g", g: { x, ...more } } as Action);
  const view = () => eng.view("ana").game as SaynextView;
  const tab = () => view().table!;
  act("ana", { a: "start", game: "saynext" });
  g("ana", "set", set);
  const say = (to: string | null = null, who = view().teams[tab().turn][0]) => g(who, "pass", { to, n: tab().n });
  return { g, wait, view, tab, say, act, clock: () => clock, online: (p: string, on: boolean) => (eng.setOnline(p, on), keep()), penalties: () => events.filter((e): e is PenaltyEvent => e.k === "penalty") };
}
test("a table: the language is asked of the host's phone once, and what they pick stays", () => {
  const t = room(4);
  assert.deepEqual([t.view().fresh, t.view().lang], [true, "zh"]);
  t.g("bo", "set", { lang: "en" });
  assert.equal(t.view().fresh, true, "a guest doesn't say it for the table");
  t.g("ana", "set", { lang: "zh" });
  assert.deepEqual([t.view().fresh, t.view().lang], [undefined, "zh"]);
  t.g("ana", "set", { lang: "en" });
  assert.deepEqual([t.view().fresh, t.view().lang], [undefined, "en"], "nobody puts it back");
});
test("a table: only whose turn it is may pass, once a turn, and only the one who was named", () => {
  const t = room(4, { kind: "idiom" });
  t.g("bo", "go");
  assert.equal(t.view().table, null, "only the host starts");
  t.g("ana", "go");
  const first = t.tab().turn;
  const [a, b] = [t.view().teams[first], t.view().teams[first === "left" ? "right" : "left"]];
  t.say();
  assert.equal(t.tab().n, 0, "not while it's being read");
  t.wait(5000);
  t.g(b[0], "pass", { to: null, n: 0 });
  assert.equal(t.tab().n, 0, "not the others");
  t.g(a[0], "pass", { to: b[1], n: 0 });
  assert.deepEqual([t.tab().n, t.tab().called], [1, b[1]]);
  t.wait(600);
  t.g(b[0], "pass", { to: null, n: 1 });
  t.g(b[1], "pass", { to: null, n: 0 });
  assert.equal(t.tab().n, 1, "not the one beside them, and not a late second slap");
  t.g(b[1], "pass", { to: "nobody", n: 1 });
  assert.deepEqual([t.tab().n, t.tab().called], [2, null]);
  t.wait(600);
  t.g(a[1], "pass", { to: b[0], n: 2 });
  t.online(b[0], false);
  assert.equal(t.tab().called, null, "named, and gone: anybody of theirs");
});
test("a table votes: a tie counts, more noes send it back, and nobody waits for ever", () => {
  const t = room(4, { kind: "shape" });
  t.g("ana", "go");
  t.wait(5000);
  const first = t.tab().turn;
  const [a, b] = [t.view().teams[first], t.view().teams[first === "left" ? "right" : "left"]];
  t.say();
  t.wait(2000);
  t.g(b[0], "no", { n: 1 });
  assert.equal(t.tab().phase, "vote");
  t.wait(3000);
  assert.equal(t.tab().phase, "vote", "the fuse waits");
  t.g(b[1], "vote", { counts: false });
  t.g(a[0], "vote", { counts: true });
  t.g(a[1], "vote", { counts: true });
  assert.deepEqual([t.tab().phase, t.tab().n], ["burn", 1]);
  t.wait(1000);
  t.g(b[0], "no", { n: 1 });
  t.wait(16_000);
  assert.deepEqual([t.tab().phase, t.tab().n, t.tab().turn, t.tab().called], ["burn", 0, first, a[0]], "one no and nobody else: back it goes");
});
test("two rounds lost: that whole team pays, once; again starts with them; nothing hangs when a team goes", () => {
  const t = room(3);
  t.g("ana", "go");
  t.wait(60_000);
  // nobody ever answers: whoever loses starts the next, so the same team loses twice
  assert.equal(t.tab().phase, "end");
  const w = t.view().winner!;
  const lost = t.view().teams[w === "left" ? "right" : "left"];
  t.wait(5000);
  assert.equal(t.penalties().length, 1);
  assert.deepEqual([...t.penalties()[0].who].sort(), [...lost].sort());
  t.g("ana", "again");
  assert.equal(t.tab().phase, "burn");
  assert.equal(t.tab().turn, w === "left" ? "right" : "left");
  for (const p of ["bo", "cy"]) t.act(p, { a: "leave" } as Action);
  t.wait(40_000);
  assert.ok(!t.view() || t.view().table === null);
});
console.log(`${ran} passed`);
