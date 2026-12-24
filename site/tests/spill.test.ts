/* 端稳了: when a bowl spills, the two gears, and the table's round. Run with `npx tsx tests/spill.test.ts` */
import assert from "node:assert/strict";
import { bowlJudge, barAt, calibration, joltOf, HOLD_MS } from "../src/party/spill/judge";
import { freshRoom, RoomEngine } from "../src/shared/engine/room";
import { AWAY_MS, awards, FILL_BY, fullness, gearAt, LEAD_MS, LONGEST, plan, type Gear } from "../src/shared/spill/rules";
import type { Action, PenaltyEvent, RoomEvent, SpillView } from "../src/shared/protocol";

let passed = 0;
const test = (name: string, f: () => void) => {
  f();
  passed++;
  console.log("ok", name);
};
const dice = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

/* ---- a phone in a hand, made up: 60 readings a second of push (m/s², gravity out) and twist (degrees a second) ---- */
type Hand = (t: number, r: () => number) => [push: number, twist: number, tilt?: number];
const hum = (t: number, hz: number, a: number) => Math.abs(Math.sin(t * hz * Math.PI)) * a;
const HANDS: Record<string, Hand> = {
  still: (_t, r) => [0.05 + r() * 0.15, 1 + r() * 3, 3],
  // a hand that isn't quite steady
  trembling: (t, r) => [0.25 + hum(t, 8, 0.35) + r() * 0.1, 6 + hum(t, 8, 12), 6],
  // two steps a second, the arm taking up most of it
  walking: (t, r) => [0.3 + hum(t, 2, 1.1) + r() * 0.15, 8 + hum(t, 2, 22), 8],
  brisk: (t, r) => [0.8 + hum(t, 2.6, 3.0) + r() * 0.4, 20 + hum(t, 2.6, 60), 12],
};
/** Someone's hand on your arm, for a sixth of a second. */
const bumped = (hand: Hand, at: number, push: number, twist: number): Hand => (t, r) => {
  const [p, w, tilt] = hand(t, r);
  const on = t >= at && t < at + 0.16 ? Math.sin(((t - at) / 0.16) * Math.PI) : 0;
  return [p + on * push, w + on * twist, tilt];
};
/** Calibrate for three seconds, then play `seconds` of one gear. When it spilled (s), or null. */
function hold(hand: Hand, gear: Gear, o: { seconds?: number; noise?: number; hz?: number; from?: number } = {}) {
  const { seconds = 20, noise = 0, hz = 60, from = 20_000 } = o;
  const r = dice(7);
  const read = (h: Hand, t: number) => {
    const [p, w, tilt = 0] = h(t, r);
    return { jolt: joltOf(p + noise * r(), w + noise * 12 * r()), tilt };
  };
  const c = calibration();
  for (let t = 0; t < 3; t += 1 / hz) c.feed(read(HANDS.still, t).jolt);
  const j = bowlJudge(c.noise());
  for (let t = 0; t < seconds; t += 1 / hz) {
    const { jolt, tilt } = read(hand, t);
    const ms = from + t * 1000;
    if (j.feed(jolt, tilt, ms, barAt(gear, 5000 + t * 1000, ms))) return t;
  }
  return null;
}

test("held still, trembling, or carried at a careful walk: it doesn't spill, in either gear", () => {
  for (const gear of ["slow", "fast"] as const) for (const h of ["still", "trembling", "walking"]) assert.equal(hold(HANDS[h], gear), null, `${h}, ${gear}`);
});
test("a bump spills it, at once, and a hard one in either gear", () => {
  const slow = hold(bumped(HANDS.still, 5, 8, 140), "slow");
  assert.ok(slow !== null && slow > 5 && slow < 5.3, `slow: ${slow}`);
  const fast = hold(bumped(HANDS.walking, 5, 16, 420), "fast");
  assert.ok(fast !== null && fast > 5 && fast < 5.3, `fast: ${fast}`);
});
test("two gears, two bars: what the quick music lets by, the slow doesn't", () => {
  assert.equal(hold(HANDS.brisk, "fast"), null, "a brisk walk on 大火");
  assert.ok(hold(HANDS.brisk, "slow") !== null, "a brisk walk on 小火");
  assert.equal(hold(bumped(HANDS.still, 5, 4, 60), "fast"), null, "a touch on 大火");
  assert.ok(hold(bumped(HANDS.still, 5, 5, 90), "slow") !== null, "a touch on 小火");
});
test("one wild reading is not a spill: it has to last", () => {
  const j = bowlJudge(0);
  let went = false;
  for (let i = 0; i < 120; i++) went ||= j.feed(i === 60 ? 6 : 0.05, 0, i * 16.7, barAt("slow", 9000, 20_000));
  assert.equal(went, false);
  assert.ok(HOLD_MS >= 60 && HOLD_MS <= 120);
});
test("a phone with a noisy sensor, and one that reads thirty times a second, are judged the same", () => {
  assert.equal(hold(HANDS.walking, "slow", { noise: 0.8 }), null, "noisy, walking");
  assert.ok(hold(bumped(HANDS.still, 5, 8, 140), "slow", { noise: 0.8 }) !== null, "noisy, bumped");
  assert.equal(hold(HANDS.walking, "slow", { hz: 30 }), null, "30 a second, walking");
  assert.ok(hold(bumped(HANDS.still, 5, 8, 140), "slow", { hz: 30 }) !== null, "30 a second, bumped");
});
test("jumping about during the three seconds doesn't make a phone deaf", () => {
  const c = calibration();
  for (let i = 0; i < 180; i++) c.feed(4);
  const j = bowlJudge(c.noise());
  let at = -1;
  for (let i = 0; i < 60 && at < 0; i++) if (j.feed(2.4, 0, i * 16.7, barAt("slow", 9000, 20_000))) at = i;
  assert.ok(at > 0);
});
test("stood on end or upside down it pours out, however gently", () => {
  assert.ok(hold((_t, r) => [0.1 * r(), 2, 80], "fast") !== null);
  assert.equal(hold((_t, r) => [0.1 * r(), 2, 40], "slow"), null);
});
test("slowing down: the bar comes down over most of a second, and a full bowl spills sooner", () => {
  assert.ok(barAt("slow", 50, 30_000) > 2.5 && barAt("slow", 900, 30_000) === 1);
  assert.equal(barAt("slow", 10, 10), 1, "the round begins slow");
  assert.ok(barAt("slow", 5000, FILL_BY) < 0.6 && fullness(0) === 0 && fullness(FILL_BY + 1) === 1);
});
test("the music: slow first, then by turns, no stretch too short to notice or too long to bear", () => {
  for (let k = 1; k < 200; k++) {
    const p = plan(dice(k * 977));
    assert.ok(p[0].at === 0 && p[0].gear === "slow");
    p.slice(1).forEach((s, i) => {
      assert.notEqual(s.gear, p[i].gear);
      const long = s.at - p[i].at;
      assert.ok(long >= 6900 && long <= 17_100, String(long));
    });
    assert.ok(gearAt(p, LONGEST).next > LONGEST || gearAt(p, LONGEST).next === Infinity);
    assert.equal(gearAt(p, p[1].at - 1).gear, "slow");
    assert.equal(gearAt(p, p[1].at).gear, "fast");
  }
});

/* ---------------------------------------------------------------- at a table */
const NAMES = ["Ana", "Bo", "Cy", "Dee", "Eli", "Fay", "Gus"];
function table(n: number) {
  let clock = 1_000_000;
  const eng = new RoomEngine(freshRoom("ABCD", clock), { now: () => clock, rand: dice(99) });
  const events: RoomEvent[] = [];
  const keep = () => void events.push(...eng.flush().events);
  const ids = NAMES.slice(0, n).map((x) => x.toLowerCase());
  ids.forEach((id, i) => assert.equal(eng.hello(id, NAMES[i], i === 0), null));
  const act = (pid: string, a: Action) => {
    eng.act(pid, a);
    keep();
  };
  // (every timer at its own moment)
  const at = (ms: number) => {
    const to = clock + ms;
    while (clock < to) {
      clock = Math.min(to, clock + 50);
      eng.due();
    }
    keep();
  };
  const away = (pid: string, on: boolean) => {
    eng.setOnline(pid, on);
    keep();
  };
  const g = (pid: string, x: string, more: object = {}) => act(pid, { a: "g", g: { x, ...more } } as Action);
  act("ana", { a: "start", game: "spill" });
  const view = () => eng.view("ana").game as SpillView;
  const spill = (pid: string, ago = 0) => g(pid, "spill", { at: clock - ago, round: view().round });
  const penalties = () => events.filter((e): e is PenaltyEvent => e.k === "penalty");
  return { act, away, ids, g, at, view, spill, penalties };
}

test("a round: only phones that can feel play, the last bowl wins, the first to spill pays", () => {
  const t = table(4);
  t.g("ana", "go");
  assert.equal(t.view().phase, "ready", "nobody has picked up yet");
  for (const p of ["ana", "bo", "cy"]) t.g(p, "sensor", { on: true });
  t.g("bo", "go");
  assert.equal(t.view().phase, "ready", "only the host starts");
  t.g("ana", "go");
  assert.deepEqual(t.view().in, ["ana", "bo", "cy"]);
  t.spill("bo");
  assert.equal(t.view().fell.length, 0, "not before the music");
  t.at(LEAD_MS + 5000);
  t.spill("bo");
  t.g("bo", "shake");
  t.g("bo", "shake");
  t.g("ana", "shake");
  t.g("dee", "shake");
  assert.deepEqual(t.view().shook, ["bo", "dee"], "上菜啦: once each, and not from someone still in it");
  t.at(3000);
  t.spill("cy");
  t.at(1000);
  const v = t.view();
  assert.equal(v.phase, "result");
  assert.deepEqual(v.log[0].winners, ["ana"]);
  assert.deepEqual([v.points.ana, v.points.cy, v.points.bo], [2, 1, 0]);
  t.at(3000);
  assert.deepEqual(t.penalties().map((p) => p.who), [["bo"]]);
});
test("two go over together: the later one wins, by the phones' own times", () => {
  const t = table(2);
  for (const p of t.ids) t.g(p, "sensor", { on: true });
  t.g("ana", "go");
  t.at(LEAD_MS + 8000);
  t.spill("ana", 0);
  t.at(100);
  t.spill("bo", 300);
  t.at(1000);
  assert.deepEqual(t.view().log[0].winners, ["ana"]);
});
test("best of three: two rounds win it; the rounds go on by themselves", () => {
  const t = table(3);
  for (const p of t.ids) t.g(p, "sensor", { on: true });
  t.g("ana", "go");
  for (let k = 0; k < 2; k++) {
    assert.equal(t.view().phase, "play");
    assert.equal(t.view().round, k + 1);
    t.at(LEAD_MS + 4000);
    t.spill("bo");
    t.at(2000);
    t.spill("cy");
    t.at(1000);
    if (!k) t.at(14_000);
  }
  const v = t.view();
  assert.equal(v.phase, "end");
  assert.deepEqual(v.champions, ["ana"]);
  t.g("ana", "again");
  assert.equal(t.view().phase, "ready");
  assert.deepEqual([t.view().log.length, t.view().champions.length], [0, 0]);
});
test("a phone that drops has five seconds: back in time it plays on, later it has spilled", () => {
  const t = table(3);
  for (const p of t.ids) t.g(p, "sensor", { on: true });
  t.g("ana", "go");
  t.at(LEAD_MS + 1000);
  t.away("bo", false);
  assert.ok(t.view().away.bo);
  t.at(AWAY_MS - 500);
  t.away("bo", true);
  t.at(AWAY_MS);
  assert.equal(t.view().fell.length, 0);
  t.g("bo", "away", { on: true });
  t.at(AWAY_MS + 10);
  assert.deepEqual(t.view().fell.map((f) => f.pid), ["bo"]);
  // and someone who leaves the table for good
  t.act("cy", { a: "leave" });
  t.at(1000);
  assert.deepEqual(t.view().log[0].winners, ["ana"]);
});
test("nobody spills: it ends anyway, shared, and nobody pays", () => {
  const t = table(2);
  for (const p of t.ids) t.g(p, "sensor", { on: true });
  t.g("ana", "go");
  t.at(LEAD_MS + LONGEST + 10);
  assert.equal(t.view().phase, "result");
  assert.deepEqual(t.view().log[0].winners, ["ana", "bo"]);
  assert.equal(t.penalties().length, 0);
});
test("two teams, from six people: a team with every bowl empty loses, all of it", () => {
  const few = table(4);
  few.g("ana", "teams", { on: true });
  assert.equal(few.view().teams, false);
  const t = table(6);
  for (const p of t.ids) t.g(p, "sensor", { on: true });
  t.g("ana", "teams", { on: true });
  const sides = t.view().sides;
  const red = t.ids.filter((p) => sides[p] === "red");
  assert.equal(red.length, 3);
  t.g("ana", "go");
  t.at(LEAD_MS + 2000);
  for (const p of red) {
    assert.equal(t.view().phase, "play");
    t.spill(p);
    t.at(600);
  }
  const v = t.view();
  assert.equal(v.phase, "result");
  assert.deepEqual([...v.log[0].winners].sort(), t.ids.filter((p) => sides[p] === "clear").sort());
  t.at(3000);
  assert.deepEqual([...t.penalties()[0].who].sort(), [...red].sort());
});
test("the three records of the night", () => {
  const a = awards([
    { in: ["a", "b", "c"], fell: [{ pid: "b", at: 4000 }, { pid: "c", at: 20_000 }], ms: 20_000, winners: ["a"] },
    { in: ["a", "b", "c"], fell: [{ pid: "a", at: 9000 }, { pid: "b", at: 10_000 }], ms: 10_000, winners: ["c"] },
  ]);
  assert.deepEqual(a.steadiest, { pid: "c", ms: 30_000 });
  assert.deepEqual(a.quickest, { pid: "b", ms: 4000 });
  assert.deepEqual(a.duel, { pids: ["a", "c"], ms: 16_000 });
});
console.log(`${passed} passed`);
