/* 憋住别笑: what counts as a laugh, who sits where, the prompts, and the table's round. Run with `npx tsx tests/crack.test.ts` */
import assert from "node:assert/strict";
import { DARES, dealer, JOKES } from "../src/data/crack";
import { calibration, laughJudge, seated, sitters, type Crack, type Face } from "../src/party/crack/judge";
import { CALM_MS, GRIN_MS, Sitting } from "../src/party/crack/sitting";
import { afterDuel, awards, AWAY_MS, callers, DECK, LEAD_MS, LINE_MS, LONGEST, seatTwo, STONE, VOTE_MS, type Chair } from "../src/shared/crack/rules";
import { freshRoom, RoomEngine } from "../src/shared/engine/room";
import type { Action, CrackView, PenaltyEvent, RoomEvent } from "../src/shared/protocol";

let passed = 0;
const test = (name: string, f: () => void) => {
  f();
  passed++;
  console.log("ok", name);
};
const dice = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

/* ---- a face as the model reads it, made up; the numbers are what it said of real pictures (docs/briefs/crack.md) ---- */
const SKIN = [0.7, 0.5, 0.4, 0.68, 0.49, 0.39, 0.72, 0.51, 0.42];
const face = (o: Partial<Face> = {}): Face => ({ smile: 0.02, jaw: 0.02, wide: 0.36, turned: 4, lips: 0.2, skin: SKIN, x: 0.5, y: 0.45, size: 0.4, ...o });
const LAUGHING = { smile: 0.95, wide: 0.45, jaw: 0.3 };
type Script = (t: number) => Face | null;
/** Three calm seconds, then `s` seconds of the script at 24 looks a second. What it said, and when (ms). */
function watch(play: Script, rest: Face = face(), s = 20): { c: Crack; at: number } | null {
  const calib = calibration();
  for (let i = 0; i < 60; i++) calib.feed(rest);
  const j = laughJudge(calib.base()!);
  for (let t = 1; t < s * 1000; t += 42) {
    const c = j.feed(play(t), t);
    if (c) return { c, at: t };
  }
  return null;
}
const wave = (t: number, hz: number) => (1 + Math.sin(t * hz * 0.00628)) / 2;

test("a straight face, talking, yawning and a cough are no laugh", () => {
  assert.equal(watch(() => face()), null);
  assert.equal(watch((t) => face({ jaw: 0.05 + 0.3 * wave(t, 4), smile: 0.25 * wave(t, 3), wide: 0.355 + 0.012 * wave(t, 5) })), null, "talking");
  assert.equal(watch((t) => face(t % 9000 < 4000 ? { jaw: 0.75, smile: 0.35, wide: 0.33 } : {})), null, "yawning");
  assert.equal(watch((t) => face(t % 3000 < 260 ? { jaw: 0.5, smile: 0.4, wide: 0.37 } : {})), null, "coughing");
});
test("someone whose mouth turns up by nature isn't laughing", () => {
  const rest = face({ smile: 0.5, wide: 0.38 });
  assert.equal(watch((t) => face({ smile: 0.46 + 0.1 * wave(t, 2), wide: 0.38 }), rest), null);
  assert.ok(watch((t) => face(t > 2000 ? { smile: 0.98, wide: 0.45, jaw: 0.2 } : { smile: 0.5, wide: 0.38 }), rest), "but a real laugh still counts");
});
test("a laugh counts after about 0.3 s, and is sure; a twitch of 0.15 s passes", () => {
  const got = watch((t) => face(t > 3000 ? LAUGHING : {}))!;
  assert.ok(got.c.why === "laugh" && got.c.sure);
  assert.ok(got.at > 3200 && got.at < 3650, String(got.at));
  assert.equal(watch((t) => face(t % 4000 < 150 ? LAUGHING : {})), null);
});
test("a smirk fills the meter slowly; a straight face lets it down", () => {
  const smirk = { smile: 0.42, wide: 0.37 };
  const got = watch((t) => face(t > 1000 ? smirk : {}));
  assert.ok(got && got.at > 3500, "seconds, not a moment");
  assert.ok(!got!.c.sure, "and the table is asked");
  assert.equal(watch((t) => face(t % 8000 < 1500 ? smirk : {}), face(), 60), null, "a small one now and then is fine");
});
test("out of the picture, turned away, a hand over the mouth: two seconds are free, then it fills", () => {
  for (const [name, hid] of [["gone", null], ["turned", face({ turned: 60 })], ["covered", face({ skin: SKIN.map((x) => x - 0.25), lips: 0.1 })]] as const) {
    assert.equal(watch((t) => (t % 6000 < 1800 ? hid : face())), null, name);
    const got = watch((t) => (t > 1000 ? hid : face()))!;
    assert.ok(got.c.why === "hide" && !got.c.sure && got.at > 3500 && got.at < 8000, `${name} ${got.at}`);
  }
});
test("who is who: everyone keeps their own face, and the audience behind doesn't count", () => {
  const a = face({ x: 0.3 }), b = face({ x: 0.7 }), behind = face({ x: 0.5, size: 0.12 });
  assert.deepEqual(sitters([b, behind, a], 2), [a, b]);
  assert.equal(sitters([a], 2), null);
  assert.deepEqual(seated([b], [{ x: 0.3, y: 0.45 }, { x: 0.7, y: 0.45 }]), [null, b]);
});
test("a whole sitting: the chairs, three seconds, then one laughs; not a laugh after all, and on it goes", () => {
  const s = new Sitting(2);
  let ready = 0;
  const said: number[] = [];
  s.onReady = () => (ready++, s.arm());
  s.onCrack = (i) => void said.push(i);
  let t = 0;
  const run = (ms: number, l: Partial<Face> | null, r: Partial<Face> | null) => {
    for (const end = t + ms; t < end; t += 42) s.feed([l && face({ x: 0.3, ...l }), r && face({ x: 0.7, ...r })].filter((f) => !!f), t);
  };
  run(500, {}, null);
  assert.equal(s.seen, false);
  run(500, {}, {});
  assert.equal(s.seen, true);
  s.learn();
  run(1500, {}, {});
  run(2000, {}, null);
  assert.equal(ready, 0, "only while both are in the picture");
  run(CALM_MS, {}, {});
  assert.equal(ready, 1);
  run(4000, {}, {});
  assert.deepEqual(said, []);
  run(1000, {}, LAUGHING);
  assert.deepEqual(said, [1]);
  s.resume(1);
  run(3000, {}, {});
  run(1000, LAUGHING, {});
  assert.deepEqual(said, [1, 0]);
});

test("a laugh isn't somebody's face at rest: the three seconds wait for it to pass; a slow phone needs no longer", () => {
  const s = new Sitting(1);
  const said: string[] = [];
  s.onReady = () => (said.push("ready"), s.arm());
  s.onCrack = (_, c) => void said.push(c.why);
  let t = 0;
  const run = (ms: number, f: Partial<Face> | null, step = 42) => {
    for (const end = t + ms; t < end; t += step) s.feed(f ? [face(f)] : [], t);
  };
  run(300, {});
  s.learn();
  run(CALM_MS + 2000, LAUGHING);
  assert.ok(s.laughing && !s.known && s.heads.current[0].hiding === "grin", "told to stop first");
  run(CALM_MS + 100, {});
  assert.deepEqual(said, ["ready"]);
  assert.equal(s.heads.current[0].hiding, null);
  run(1000, LAUGHING);
  assert.deepEqual(said, ["ready", "laugh"], "and caught the moment it comes back");
  // a mouth that turns up by nature is no laugh, and somebody who never stops is taken as they are
  s.learn();
  run(CALM_MS + 100, { smile: 0.6 });
  assert.equal(said.filter((x) => x === "ready").length, 2);
  s.learn();
  run(GRIN_MS + CALM_MS + 200, LAUGHING);
  assert.equal(said.filter((x) => x === "ready").length, 3);
  // two looks a second: eight of them
  s.learn();
  run(4400, {}, 500);
  assert.equal(said.filter((x) => x === "ready").length, 4);
});

test("the prompts: enough of them, no two alike, nobody's looks and no hands on anybody", () => {
  assert.ok(DARES.zh.length >= 120 && DARES.en.length >= 120);
  assert.ok(JOKES.zh.length === DECK && JOKES.en.length === DECK);
  for (const list of [DARES.zh, DARES.en, JOKES.zh, JOKES.en]) assert.equal(new Set(list).size, list.length);
  const never = /胖|瘦|丑|矮|秃|黑人|白人|口音|挠|掐|摸他|摸她|抱住他|\b(fat|ugly|bald|skinny|race|accent|tickle|poke|touch (him|her|them)|grab (him|her|them))\b/i;
  for (const x of [...DARES.zh, ...DARES.en, ...JOKES.zh, ...JOKES.en]) assert.ok(!never.test(x), x);
  const deal = dealer(120, dice(3));
  assert.equal(new Set(Array.from({ length: 120 }, deal)).size, 120, "the whole deck before any comes back");
});

test("守擂: the winner stays, the loser goes to the back, a draw keeps the holder, three in a row is stone", () => {
  let c: Chair = { queue: ["a", "b", "c", "d"], holder: null, streak: 0 };
  assert.deepEqual(seatTwo(c), ["a", "b"]);
  c = afterDuel(c, "b");
  assert.deepEqual([c.holder, c.streak, seatTwo(c)], ["b", 1, ["b", "c"]]);
  c = afterDuel(c, null);
  assert.deepEqual([c.holder, c.streak, seatTwo(c)], ["b", 1, ["b", "d"]]);
  c = afterDuel(afterDuel(c, "b"), "b");
  assert.equal(c.streak, STONE);
  c = afterDuel(c, "c");
  assert.deepEqual([c.holder, c.streak, c.queue.length], ["c", 1, 3]);
  let two: Chair = { queue: ["a", "b"], holder: null, streak: 0 };
  for (const w of ["a", "b", null, "a"]) {
    two = afterDuel(two, w);
    assert.deepEqual([...seatTwo(two)].sort(), ["a", "b"], "with two people it is always those two");
  }
  assert.deepEqual(callers(["a", "b", "c"], "b"), ["a", "c", "a", "c"]);
  assert.equal(callers(["a", "b", "c", "d", "e", "f", "g"], "a").length, 6);
});

/* ---------------------------------------------------------------- at a table */
const NAMES = ["Ana", "Bo", "Cy", "Dee"];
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
  const at = (ms: number) => {
    const to = clock + ms;
    while (clock < to) {
      clock = Math.min(to, clock + 50);
      eng.due();
    }
    keep();
  };
  const online = (pid: string, on: boolean) => {
    eng.setOnline(pid, on);
    keep();
  };
  const g = (pid: string, x: string, more: object = {}) => act(pid, { a: "g", g: { x, ...more } } as Action);
  act("ana", { a: "start", game: "crack" });
  const view = () => eng.view("ana").game as CrackView;
  const crack = (pid: string, sure = true) => g(pid, "crack", { round: view().round, sure });
  const go = (how: Record<string, "cam" | "eyes"> = {}) => {
    for (const p of ids) g(p, "ready", { how: how[p] ?? "cam" });
    g("ana", "go");
  };
  return { act, online, ids, g, at, view, crack, go, penalties: () => events.filter((e): e is PenaltyEvent => e.k === "penalty") };
}

test("a round: the last straight face wins, the first to laugh pays, nothing counts before it starts", () => {
  const t = table(3);
  t.g("ana", "ready", { how: "cam" });
  t.g("ana", "go");
  assert.equal(t.view().phase, "ready", "one alone is no round");
  t.go();
  t.crack("bo");
  assert.equal(t.view().fell.length, 0);
  t.at(LEAD_MS + LINE_MS + 1000);
  t.crack("bo");
  assert.deepEqual([t.view().fell[0].pid, t.view().fell[0].line], ["bo", 1]);
  t.at(2000);
  t.crack("cy");
  t.at(1000);
  const v = t.view();
  assert.equal(v.phase, "result");
  assert.deepEqual(v.log[0].winners, ["ana"]);
  assert.deepEqual([v.points.ana, v.points.cy, v.points.bo], [2, 1, 0]);
  t.at(4000);
  assert.deepEqual(t.penalties().map((p) => p.who), [["bo"]]);
  // the next round comes by itself, with lines nobody has seen
  t.at(14_000);
  assert.equal(t.view().round, 2);
  assert.ok(!t.view().lines.some((l) => v.lines.slice(0, 2).includes(l)));
});
test("the phone isn't sure: the clock stands still, the others vote, a tie is no laugh", () => {
  const t = table(3);
  t.go();
  t.at(LEAD_MS + 3000);
  t.crack("bo", false);
  assert.equal(t.view().review!.pid, "bo");
  t.g("bo", "vote", { yes: false });
  assert.deepEqual(t.view().review!.votes, {}, "not for yourself");
  t.at(4000);
  t.g("ana", "vote", { yes: true });
  t.g("cy", "vote", { yes: false });
  assert.ok(!t.view().review && !t.view().fell.length && t.view().phase === "play");
  t.crack("bo", false);
  t.g("ana", "vote", { yes: true });
  t.at(VOTE_MS + 50);
  assert.equal(t.view().fell[0].pid, "bo", "whoever says nothing doesn't count");
  assert.ok(t.view().fell[0].at < 3200, "and the time they took isn't in it");
});
test("no camera: somebody who saw it points, once, and the table agrees or not", () => {
  const t = table(3);
  t.go({ bo: "eyes" });
  t.at(LEAD_MS + 1000);
  t.g("ana", "point", { pid: "cy" });
  assert.equal(t.view().review, null, "cy's own phone is watching cy");
  t.g("ana", "point", { pid: "bo" });
  assert.deepEqual(t.view().review!.votes, { ana: true });
  t.g("cy", "vote", { yes: false });
  t.g("ana", "point", { pid: "bo" });
  assert.equal(t.view().review, null, "crying wolf: once a round");
  t.g("cy", "point", { pid: "bo" });
  t.g("ana", "vote", { yes: true });
  assert.equal(t.view().fell[0].pid, "bo");
});
test("away: five seconds to come back, then it counts as gone; leaving counts at once", () => {
  const t = table(3);
  t.go();
  t.at(LEAD_MS + 1000);
  t.online("bo", false);
  t.at(AWAY_MS - 500);
  t.online("bo", true);
  t.at(AWAY_MS);
  assert.equal(t.view().fell.length, 0);
  t.g("bo", "away", { on: true });
  t.at(AWAY_MS + 50);
  assert.deepEqual(t.view().fell.map((f) => f.pid), ["bo"]);
  t.act("cy", { a: "leave" });
  t.at(1000);
  assert.deepEqual(t.view().log[0].winners, ["ana"]);
});
test("nobody laughs at all: it ends, shared, nobody pays; and two rounds won end the game", () => {
  const t = table(2);
  t.go();
  t.at(LEAD_MS + LONGEST + 50);
  assert.deepEqual(t.view().log[0].winners, ["ana", "bo"]);
  t.at(15_000);
  t.at(LEAD_MS + 500);
  t.crack("bo");
  t.at(1000);
  const v = t.view();
  assert.equal(v.phase, "end");
  assert.deepEqual(v.champions, ["ana"]);
  t.at(4000);
  assert.equal(t.penalties().length, 1);
  const a = awards(v.log);
  assert.deepEqual([a.coolest!.pid, a.quickest!.pid], ["ana", "bo"]);
  t.g("ana", "again");
  assert.deepEqual([t.view().phase, t.view().log.length], ["ready", 0]);
});

console.log(`${passed} tests passed`);
