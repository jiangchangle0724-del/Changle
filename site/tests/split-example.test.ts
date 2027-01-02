/**
 * 示例账本 and 跟着手指学一遍 (Steve, 2027-01-02: 做出来三个示例账单供玩家编辑，并且也做一个手势引导教玩家怎么用). Run with
 * `npx tsx tests/split-example.test.ts`
 *  1. What the three are: whole ledgers in both languages, each with something to settle and something else to show.
 *  2. Kept on the phone apart from its ledgers, changed like any other, started over; and nothing of them asked of a server.
 *  3. The lesson: which step is next, from wherever things stand.
 */
import assert from "node:assert/strict";
import { balances, expensesOf, roundOf, settlement, spent, type Ledger } from "../src/split/core";
import { localDay } from "../src/split/format";
import { doneSince, READ, type Step, stepOf, STEPS, type Where } from "../src/split/lesson";
import { isSample, SAMPLE_ME, sampleLedger, SAMPLES } from "../src/split/sample";
import { asLedger } from "../src/split/shape";
import { monthlyDue } from "../src/split/smart";
import { worldOf } from "../src/split/worldname";

const ok = (m: string) => console.log("ok  ", m);

// ---------- a phone, made up: what it keeps, and that it asks nobody for anything ----------
const kept = new Map<string, string>();
const asked: string[] = [];
const nothing = () => undefined;
Object.assign(globalThis, {
  window: { addEventListener: nothing, removeEventListener: nothing, setTimeout: () => 0, clearTimeout: nothing, setInterval: () => 0, clearInterval: nothing },
  document: { visibilityState: "visible", addEventListener: nothing, removeEventListener: nothing },
  location: { protocol: "https:", host: "changle.test" },
  localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) },
  WebSocket: class {
    constructor(url: string) {
      asked.push(url);
    }
  },
  fetch: async (url: string) => {
    asked.push(url);
    throw new TypeError("Failed to fetch");
  },
});

// ---------- 1. the three ----------
{
  const noon = new Date(2027, 0, 2, 12, 0).getTime(), late = new Date(2027, 0, 2, 0, 0).getTime();
  for (const lang of ["zh", "en"] as const)
    for (const now of [noon, late]) {
      const all = SAMPLES.map((id) => sampleLedger(id, lang, now));
      assert.deepEqual(all.map((l) => worldOf(l)), ["snow", "dinner", "home"], "each in a little world of its own");
      for (const [i, l] of all.entries()) {
        assert.equal(l.id, SAMPLES[i]);
        assert.deepEqual(asLedger(JSON.parse(JSON.stringify(l))), l, "a ledger like any other, read back as it was written");
        assert.ok(l.members.some((m) => m.id === SAMPLE_ME) && balances(l)[SAMPLE_ME] !== 0, "you are in it, with something to pay or to get");
        assert.ok(settlement(l).steps.some((s) => !s.paid), "there is something left to settle");
        assert.ok(l.entries.every((e) => e.at <= now), "nothing in it lies in the future, a minute past midnight either");
        assert.ok(l.entries.every((e) => e.at < now || now === late), "and nothing was done just now: the lesson counts from there");
      }
      const [, dinner, home] = all;
      const [hotpot] = expensesOf(dinner).filter((e) => e.items);
      assert.equal(hotpot.items!.reduce((n, x) => n + x.amount, 0) + hotpot.tip! + hotpot.tax!, hotpot.amount, "the hotpot's lines, its tax and its tip are what was paid");
      assert.ok(roundOf(home).length === 2 && spent(home) > 300_000, "the flat has a month behind it, squared, and two bills since");
      assert.equal(monthlyDue(home, localDay(now)).length, 1, "and the rent is due again");
    }
  assert.ok(isSample("sample") && !isSample("sampleLedger") && !isSample("guide"));
  ok("three examples, in both languages, at noon and at midnight");
}

// ---------- 2. on the phone ----------
{
  const store = await import("../src/split/store");
  const { iAm, lockLedger, record, recordOf, sendPhoto, startSyncing, watch } = await import("../src/split/syncing");
  const stop = startSyncing();
  const KEY = "changle.split.samples.v1";
  const [id] = SAMPLES;
  assert.equal(store.heldOf(id), null, "not there until somebody opens one");
  const zh = store.readyExample(id, "zh");
  assert.equal(store.readyExample(id, "zh"), zh, "the same one, asked for again");
  const en = store.readyExample(id, "en");
  assert.ok(en.name !== zh.name && !kept.has(KEY) && !store.exampleTouched(id), "untouched, it is in the language on the screen, and isn't kept");
  const unwatch = watch(id);

  const tea = { kind: "expense" as const, id: "new-tea", at: 1_800_000_000_000, payer: SAMPLE_ME, amount: 2500, note: "tea", split: { how: "equal" as const, among: en.members.map((m) => m.id) }, rot: 0 };
  assert.ok(record(id, { do: "expense", expense: tea }), "an expense goes in");
  const now = () => store.look(store.heldOf(id)!);
  assert.ok(now().entries.some((e) => e.id === "new-tea") && spent(now()) === spent(en) + 2500 && store.exampleTouched(id), "and counts");
  assert.ok(!record(id, { do: "expense", expense: { ...tea, id: "bad", amount: -5 } }) && !now().entries.some((e) => e.id === "bad"), "one that can't be is refused, as in any ledger");
  const step = settlement(now()).steps.find((s) => !s.paid)!;
  assert.ok(record(id, { do: "transfer", transfer: { kind: "transfer", id: "paid", at: 1_800_000_000_001, from: step.from, to: step.to, amount: step.amount } }));
  assert.ok(record(id, { do: "out", entry: "new-tea", at: 1_800_000_000_002 }) && record(id, { do: "back", entry: "new-tea" }), "taken out, and back");
  iAm(id, "w");
  assert.equal(store.meOf(id), "w", "somebody else, if you like");
  const log = (await recordOf(id))!;
  assert.deepEqual([log.length, log.every((x, i) => x.seq === i + 1)], [4, true], "and its record has all that was done");
  assert.deepEqual([await lockLedger(id, true), (await sendPhoto(id, {} as File)).ok], [false, false], "what needs a server isn't to be had");

  // kept, and in nobody's list
  assert.ok(kept.has(KEY) && !kept.get("changle.split.v2")?.includes("new-tea"), "kept in a record of its own");
  assert.deepEqual([store.everyHeld(), store.parseSaved(kept.get("changle.split.v2") ?? null).held], [[], []], "and it is none of the phone's ledgers");
  const back = store.parseExamples(kept.get(KEY)!);
  assert.deepEqual([back.size, back.get(id)?.me, store.look(back.get(id)!.held).entries.length], [1, "w", now().entries.length], "read back as it was left");
  for (const bad of ["", "{", "[]", '{"sample":1}', '{"sample":{"held":{}}}', JSON.stringify({ sample: { held: { ...store.heldOf(id), made: true } } }), JSON.stringify({ "sample-flat": { held: store.heldOf(id) } })]) assert.equal(store.parseExamples(bad).size, 0, `damaged (${bad.slice(0, 20)}): made afresh`);

  // the other language: one somebody has changed stays as it is; the others follow
  assert.equal(store.readyExample(id, "zh").name, en.name);
  assert.ok(store.readyExample(SAMPLES[1], "zh").name !== store.readyExample(SAMPLES[1], "en").name);
  // 重新来过, and its 撤销
  const was = now();
  const undo = store.resetExample(id, "zh");
  assert.ok(now().name === zh.name && !store.exampleTouched(id) && !kept.has(KEY) && store.meOf(id) === SAMPLE_ME, "started over: as new, and nothing kept of it");
  undo();
  assert.ok(now().entries.length === was.entries.length && store.exampleTouched(id) && kept.has(KEY), "taken back: as it was left");
  // another day: an untouched one has that day's days
  const day = 86_400_000, t = Date.UTC(2027, 0, 2, 20);
  const first = store.readyExample(SAMPLES[2], "zh", t), next = store.readyExample(SAMPLES[2], "zh", t + day);
  assert.ok(next.entries.at(-1)!.at > first.entries.at(-1)!.at, "tomorrow its days are tomorrow's");
  unwatch();
  stop();
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(asked.filter((u) => u.includes("sample")), [], "nothing of an example was ever asked of a server");
  ok("kept apart, changed like any ledger, started over, and never sent");
}

// ---------- 3. the lesson ----------
{
  const at = (w: Partial<Where>, ...read: Step[]) => stepOf({ adding: false, typed: false, settling: false, recorded: false, ticked: false, left: true, ...w }, read);
  // straight through, each step leading to the next
  const way: [Partial<Where>, Step[]][] = [
    [{}, []],
    [{ adding: true }, []],
    [{ adding: true, typed: true }, []],
    [{ adding: true, typed: true }, ["who"]],
    [{ recorded: true }, ["who"]],
    [{ recorded: true }, ["who", "stands"]],
    [{ recorded: true }, ["who", "stands", "swipe"]],
    [{ recorded: true, settling: true }, ["who", "stands", "swipe"]],
    [{ recorded: true, settling: true }, ["who", "stands", "swipe", "plan"]],
    [{ recorded: true, settling: true, ticked: true }, ["who", "stands", "swipe", "plan"]],
  ];
  assert.deepEqual(way.map(([w, read]) => at(w, ...read)), [...STEPS], "from the first tap to the last");
  // somebody who wanders off is shown what comes next from there
  assert.equal(at({ settling: true }), "record", "结清 first, with nothing recorded: back to 记一笔");
  assert.equal(at({ adding: true, typed: false }, "who"), "amount", "the amount taken back: typed again");
  assert.equal(at({}, "who"), "record", "记一笔 closed unsaved: opened again");
  assert.equal(at({ recorded: true, settling: true }), "plan", "straight to 结清: on from there");
  assert.equal(at({ recorded: true, settling: true, left: false }), "done", "nothing left to tick: that is all");
  assert.equal(at({ recorded: true, ticked: true }), "done", "ticked, then back on 账目: done all the same");
  assert.equal(at({ adding: true, typed: true, recorded: true }, "who", "stands"), "save", "another one: as far as it goes");
  assert.deepEqual(READ.filter((s) => !STEPS.includes(s)), []);
  // what counts as done: since the lesson began, and still there
  const l = { entries: [{ kind: "expense", at: 5 }, { kind: "transfer", at: 20, gone: 30 }, { kind: "expense", at: 20, gone: 21 }] } as unknown as Ledger;
  assert.deepEqual([doneSince(l.entries, 10), doneSince(l.entries, 5)], [{ recorded: false, ticked: false }, { recorded: true, ticked: false }]);
  ok("the lesson: every step leads on, and wherever somebody goes there is a next one");
}
