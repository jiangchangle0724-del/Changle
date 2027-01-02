/* 接头暗号 for one (今晚的案子): every case can be done and keeps the rules, and a night, a link and nights in a row count as they should. Run with `npx tsx tests/passphrase-solo.test.ts` */
import assert from "node:assert/strict";
import { CASES as EN } from "../src/party/passphrase/cases.en";
import { CASES as ZH } from "../src/party/passphrase/cases.zh";
import { wide } from "../src/party/passphrase/say";
import { addressOf, against, anotherOf, caseOf, codeOf, due, endOf, goOn, nextWire, nightOf, owed, readCases, readCode, rowsOf, runAfter, runDue, tableOf, type Case, type End } from "../src/party/passphrase/solo";
import { messageOf, rankOf, sumOf } from "../src/party/passphrase/soloSay";
import { dice } from "../src/party/passphrase/who";
import { flip, stop, tooClose, troubleWith, waiting, type Table } from "../src/shared/passphrase/rules";

let passed = 0;
const test = (name: string, f: () => void) => {
  f();
  passed++;
  console.log("ok", name);
};
const all = { zh: readCases(ZH, "zh"), en: readCases(EN, "en") };
const each = [...all.zh, ...all.en];
const name = (c: Case) => `${c.lang}${c.id + 1}`;

/** Headquarters and the blue team do what they do, until it is somebody's move or over. */
const wait = (t: Table, c: Case) => {
  for (let k = 0; due(t) && k < 9; k++) assert.ok(goOn(t, c), name(c));
  return t.phase;
};
/** As the page does it: a knock, and the telegram is over when everybody so far is out. */
const knock = (t: Table, c: Case, i: number) => {
  flip(t, i);
  const left = t.phase === "pick" ? owed(t, c) : null;
  if (left && !left.now && !left.before) stop(t);
};
const now = (t: Table) => t.turns[t.turns.length - 1];

test("there is a case for two months of nights in each language", () => {
  for (const l of [all.zh, all.en]) assert.ok(l.length >= 60);
});

test("behind twenty-five different words are nine, eight, seven and one", () => {
  for (const c of each) {
    const many = (o: string) => c.key.filter((k) => k === o).length;
    assert.deepEqual([new Set(c.words.map((w) => w.toLowerCase())).size, many("red"), many("blue"), many("civil"), many("killer")], [25, 9, 8, 7, 1], name(c));
    assert.deepEqual(c.wires.flatMap((w) => w.means).sort((a, b) => a - b), c.key.flatMap((k, i) => (k === "red" ? [i] : [])), name(c));
    assert.ok(c.leave.every((i) => c.key[i] === "blue") && new Set(c.leave).size === 8, name(c));
    for (const w of c.words) assert.ok(w && wide(w) <= 7, `${name(c)}: ${w} is too wide for a window`);
    // (whoever is there by chance is nothing like the ones that are meant)
    const red = c.key.flatMap((k, i) => (k === "red" ? [c.words[i]] : []));
    c.words.forEach((w, i) => c.key[i] === "red" || assert.ok(!red.some((r) => tooClose(r, w)), `${name(c)}: ${w}`));
  }
});

test("headquarters wires nothing a captain may not say, and nothing twice", () => {
  for (const c of each) for (const w of c.wires) assert.equal(troubleWith(w.word, { words: c.words, up: Array(25).fill(false) }), null, `${name(c)}: ${w.word}`);
  for (const l of [all.zh, all.en]) {
    const words = l.flatMap((c) => c.wires.map((w) => w.word));
    assert.deepEqual(words.filter((w, i) => words.indexOf(w) !== i), []);
  }
});

test("whoever gets all of them needs each telegram once", () => {
  for (const c of each) {
    const t = tableOf(c);
    while (wait(t, c) === "pick") {
      const w = c.wires[t.turns.length - 1];
      assert.deepEqual([now(t).word, now(t).n], [w.word, w.means.length]);
      for (const i of w.means) knock(t, c, i);
    }
    assert.deepEqual(endOf(t), { how: "home", misses: 0, rounds: c.wires.length });
    assert.deepEqual(rowsOf(t), c.wires.map((w) => w.means));
    // (one of theirs got away after each but the last)
    assert.equal(waiting(t, "blue"), 8 - (c.wires.length - 1));
  }
});

test("for whoever is still inside it is said again, and the number is how many are left", () => {
  const c = all.zh[0];
  const t = tableOf(c);
  for (const w of c.wires) {
    wait(t, c);
    knock(t, c, w.means[0]);
    if (t.phase === "pick") stop(t);
  }
  wait(t, c);
  const [first, ...rest] = c.wires;
  assert.deepEqual([now(t).word, now(t).n], [first.word, first.means.length - 1]);
  assert.deepEqual(owed(t, c), { now: first.means.length - 1, before: rest.reduce((s, w) => s + w.means.length - 1, 0) });
  assert.equal(nextWire(t, c)?.again, true);
  assert.equal(nextWire(tableOf(c), c)?.again, false);
});

test("it comes to an end whatever somebody knocks at, and nobody is counted twice", () => {
  const rand = dice(7);
  const ends = new Set<string>();
  for (let game = 0; game < 1200; game++) {
    const c = each[game % each.length];
    const t = tableOf(c);
    for (let k = 0; wait(t, c) === "pick"; k++) {
      assert.ok(k < 40);
      const shut = t.up.flatMap((u, i) => (u ? [] : [i]));
      // (some guess well, and some don't)
      const good = now(t).aim?.filter((i) => !t.up[i]) ?? [];
      const from = good.length && rand() < (game % 5) / 4 ? good : shut;
      knock(t, c, from[Math.floor(rand() * from.length)]);
      if (t.phase === "pick" && rand() < 0.15) stop(t);
    }
    const e = endOf(t);
    ends.add(e.how);
    const rows = rowsOf(t).flat();
    assert.equal(new Set(rows).size, rows.length);
    assert.equal(e.rounds, t.turns.length);
    assert.equal(rows.filter((i) => t.key[i] !== "red").length, e.misses + (e.how === "killer" ? 1 : 0));
    if (e.how === "home") assert.equal(rows.filter((i) => t.key[i] === "red").length, 9);
    if (e.how === "late") assert.equal(waiting(t, "blue"), 0);
    // (never more in a row than the picture has windows on a floor: soloPoster.ts)
    for (const r of rowsOf(t)) assert.ok(r.length >= 1 && r.length <= 5);
  }
  assert.deepEqual([...ends].sort(), ["home", "killer", "late"]);
});

test("everybody has the same one on one night, and a night lasts until four in the morning", () => {
  const at = (s: string) => nightOf(new Date(s));
  assert.equal(at("2027-01-01T19:30:00"), at("2027-01-02T03:59:00"));
  assert.equal(at("2027-01-02T04:00:00"), at("2027-01-01T19:30:00") + 1);
  assert.equal(caseOf(at("2027-01-01T22:00:00"), 70), 0);
  assert.equal(caseOf(at("2027-01-03T22:00:00"), 70), 2);
  assert.equal(caseOf(at("2027-01-01T22:00:00") + 70, 70), 0);
  assert.equal(caseOf(at("2026-12-31T22:00:00"), 70), 69);
});

test("whoever wants another one gets the night before's, and nothing they have had", () => {
  const night = nightOf(new Date("2027-01-05T22:00:00"));
  assert.equal(caseOf(night, 70), 4);
  assert.equal(anotherOf(night, 70, () => false), 3);
  assert.equal(anotherOf(night, 70, (id) => id === 3 || id === 2), 1);
  assert.equal(anotherOf(night, 70, (id) => id < 4), 69);
  assert.equal(anotherOf(night, 70, () => true), 5);
});

test("nights in a row", () => {
  assert.deepEqual(runAfter(null, 10), { day: 10, days: 1 });
  assert.deepEqual(runAfter({ day: 10, days: 1 }, 11), { day: 11, days: 2 });
  assert.deepEqual(runAfter({ day: 11, days: 2 }, 11), { day: 11, days: 2 });
  assert.deepEqual(runAfter({ day: 11, days: 2 }, 13), { day: 13, days: 1 });
  assert.deepEqual([runDue({ day: 11, days: 2 }, 12), runDue({ day: 11, days: 2 }, 11), runDue({ day: 11, days: 2 }, 13), runDue(null, 1)], [3, 0, 0, 0]);
});

test("how it went goes into a link and comes back out of it", () => {
  const ends: End[] = [{ how: "home", misses: 0, rounds: 4 }, { how: "killer", misses: 2, rounds: 3 }, { how: "late", misses: 5, rounds: 8 }];
  for (const end of ends)
    for (const lang of ["zh", "en"] as const) {
      const code = codeOf(lang, 11, end);
      assert.deepEqual(readCode(code), { lang, id: 11, end });
      // (router.ts lets these through)
      assert.match(`solo_${code}`, /^[A-Za-z0-9_-]{1,2400}$/);
    }
  assert.deepEqual(readCode("z12"), { lang: "zh", id: 11, end: null });
  for (const no of ["", "z0", "x3", "z12-9", "z12-1-5-", "tonight"]) assert.equal(readCode(no), null);
  assert.equal(addressOf("z12-1-5"), "https://changle.ca/case/z12-1-5");
  assert.equal(addressOf("z12-1-5", "picture"), "https://changle.ca/case/p/z12-1-5");
  assert.deepEqual([against(ends[0], ends[1]), against(ends[1], ends[0]), against(ends[2], ends[2]), against({ how: "home", misses: 0, rounds: 5 }, ends[0])], [1, -1, 0, -1]);
});

test("the message has a row for each telegram, and how it went", () => {
  const says = messageOf({ id: 11, end: { how: "home", misses: 1, rounds: 3 }, rows: [["red", "red", "red"], ["red", "civil"], ["red", "red", "red", "red"]], days: 3 }, true);
  assert.equal(says, "接头暗号 · 第 12 案 · 老手\n🟥🟥🟥\n🟥🟨\n🟥🟥🟥🟥\n3 封电报，敲错 1 扇 · 连着第 3 晚");
  const names = (zh: boolean) => [0, 1, 2, 3, 7].map((misses) => rankOf({ how: "home", misses, rounds: 5 }, zh)).concat(rankOf({ how: "killer", misses: 0, rounds: 1 }, zh), rankOf({ how: "late", misses: 3, rounds: 8 }, zh));
  for (const zh of [true, false]) assert.equal(new Set(names(zh)).size, 6);
  assert.equal(sumOf({ how: "home", misses: 1, rounds: 1 }, false), "1 telegram, 1 wrong door");
});

console.log(`${passed} passed`);
