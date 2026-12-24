/* 顶住了: when a glass runs, falls or is held on to, and the table's relay. Run with `npx tsx tests/topoff.test.ts` */
import assert from "node:assert/strict";
import { GRACE, glassJudge, handJudge, HOLD, settling, type Reading, type Up } from "../src/party/topoff/judge";
import { freshRoom, RoomEngine } from "../src/shared/engine/room";
import { AWAY_MS, awards, GLASSES, winner, type Glass, type Trip } from "../src/shared/topoff/rules";
import type { Action, PenaltyEvent, RoomEvent, TopoffView } from "../src/shared/protocol";

let passed = 0;
const test = (name: string, f: () => void) => {
  f();
  passed++;
  console.log("ok", name);
};
const dice = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const RAD = Math.PI / 180;
/** lying `deg` off flat, to one side */
const lying = (deg: number, way = 0): Up => [Math.sin(deg * RAD) * Math.cos(way), Math.sin(deg * RAD) * Math.sin(way), Math.cos(deg * RAD)];
const hum = (t: number, hz: number, a: number) => Math.abs(Math.sin(t * hz * Math.PI)) * a;

/* ---- a phone on a forehead, made up: 60 readings a second ---- */
type Head = (t: number, r: () => number) => { deg: number; way?: number; acc?: number; rot?: number; weight?: number | null };
const HEADS: Record<string, Head> = {
  still: (_t, r) => ({ deg: 6, acc: 0.05 + r() * 0.1, rot: 1 + r() * 2 }),
  // off the mat and up: the head comes back to 10 degrees off by way of 18
  rising: (t, r) => ({ deg: 6 + 12 * Math.sin(Math.min(1, t / 4) * Math.PI), acc: 0.5 + hum(t, 1.2, 1.4) + r() * 0.2, rot: 12 + hum(t, 1.2, 25) }),
  walking: (t, r) => ({ deg: 9 + hum(t, 2, 5), way: Math.sin(t * 6), acc: 0.6 + hum(t, 2, 2.2) + r() * 0.3, rot: 12 + hum(t, 2, 35), weight: 9.8 + Math.sin(t * 4 * Math.PI) * 3 + r() }),
};
function carry(head: Head, o: { glass?: Glass; seconds?: number; hz?: number; level?: Up } = {}) {
  const { glass = "large", seconds = 25, hz = 60, level = lying(6) } = o;
  const r = dice(7);
  const j = glassJudge(glass, level);
  const seen: number[] = [];
  for (let t = 0; t < seconds; t += 1 / hz) {
    const h = head(t, r);
    const reading: Reading = { t: 1000 + t * 1000, up: lying(h.deg, h.way ?? 0), acc: h.acc ?? 0.2, rot: h.rot ?? 3, weight: h.weight === undefined ? 9.8 : h.weight };
    const fate = j.feed(reading);
    seen.push(j.left);
    if (fate) return { fate, at: t, left: j.left, seen, home: j.home };
  }
  return { fate: null, at: seconds, left: j.left, seen, home: j.home };
}

test("it lies still, then it counts; a head that turns starts it over", () => {
  const s = settling();
  const feed = (from: number, to: number, deg: number, rot: number) => {
    let on = false;
    for (let t = from; t < to; t += 16) on = s.feed({ t, up: lying(deg), acc: 0.1, rot, weight: 9.8 });
    return on;
  };
  assert.equal(feed(0, 1000, 12, 3), false, "a second isn't enough");
  assert.equal(feed(1000, 2000, 12, 3), true);
  assert.ok(Math.abs(Math.acos(s.level()![2]) / RAD - 12) < 0.5, "level is how it lay");
  assert.equal(feed(2000, 2300, 12, 12), true, "breathing");
  assert.equal(feed(2300, 2700, 12, 220), false, "a turn of the head");
  assert.equal(feed(2700, 6000, 40, 2), false, "standing on its edge is not lying");
  assert.equal(s.level(), null, "a friend who says that it's steady: level is how it lies then, not flat");
});
test("held still, risen carefully and walked: most of the glass gets there", () => {
  for (const glass of ["small", "large"] as const) {
    assert.ok(carry(HEADS.still, { glass }).left > 0.99);
    assert.ok(carry(HEADS.rising, { glass, seconds: 6 }).left > 0.9, `rising, ${glass}`);
    const w = carry(HEADS.walking, { glass });
    assert.equal(w.fate, null, "walking is not falling");
    assert.ok(w.left > 0.6, `walking, ${glass}: ${w.left}`);
  }
});
test("leaning further all the time: it runs, faster and faster, to nothing", () => {
  const { seen, fate } = carry((t) => ({ deg: Math.min(75, 6 + t * 4) }), { seconds: 20 });
  assert.equal(fate, "dry");
  const lost = (a: number, b: number) => seen[a * 60] - seen[b * 60];
  assert.ok(lost(5, 6) > 0 && lost(6, 7) > lost(5, 6) && lost(7, 8) > lost(6, 7));
});
test("a fuller glass is harder", () => {
  const at = (glass: Glass) => carry(() => ({ deg: 24 }), { glass, seconds: 8 }).left;
  assert.ok(at("small") > at("large") && at("large") > at("brim"), [at("small"), at("large"), at("brim")].join());
});
test("footsteps don't splash, a real shake does", () => {
  assert.ok(carry((t, r) => ({ ...HEADS.walking(t, r), deg: 6 })).left > 0.99);
  const shaken = carry((t) => ({ deg: 6, acc: t > 3 && t < 3.2 ? 22 : 0.3, rot: t > 3 && t < 3.2 ? 300 : 3 }), { seconds: 6 });
  assert.ok(shaken.left < 0.95 && shaken.left > 0.6, String(shaken.left));
});
test("a fall is a fall: from standing, from the mat, onto its face, and on a phone that reads slowly", () => {
  const fall = (air: number, land: number): Head => (t) => (t < 5 ? { deg: 8 } : t < 5 + air ? { deg: 8 + (t - 5) * 60, weight: 0.8, acc: 9, rot: 120 } : t < 5 + air + 0.05 ? { deg: 20, weight: land, acc: land, rot: 80 } : { deg: 20 });
  for (const hz of [60, 30]) {
    const high = carry(fall(0.5, 60), { hz });
    assert.equal(high.fate, "drop");
    assert.ok(high.at < 5.3);
    assert.equal(carry(fall(0.13, 40), { hz }).fate, "drop", "off a head on the mat");
    assert.equal(carry(fall(0.45, 12), { hz }).fate, "drop", "onto a pillow");
  }
  assert.equal(carry((t) => ({ deg: t < 4 ? 6 : 6 + Math.min(170, (t - 4) * 700), rot: t < 4 ? 3 : 500 })).fate, "drop", "turned over");
  assert.equal(carry((t, r) => ({ ...HEADS.walking(t, r), weight: null })).fate, null, "a phone that can't weigh itself");
});
test("taking it down to press 到了 costs nothing: the last second and a half don't count", () => {
  const r = carry((t) => ({ deg: t < 10 ? 6 : 6 + (t - 10) * 50 }), { seconds: 11.2 });
  assert.ok(r.left < 0.95);
  assert.ok(r.home > 0.99, String(r.home));
  assert.ok(GRACE >= 1200);
});
test("fingers: the edge is skin, one tap is a warning, a second or a long one is holding on", () => {
  const h = handJudge();
  assert.equal(h.down(4, 300, 390, 844, 0), null, "a forehead's edge");
  assert.equal(h.held(5000), false);
  assert.equal(h.down(200, 300, 390, 844, 1000), "warn");
  assert.equal(h.held(1000 + HOLD - 50), false);
  h.up();
  assert.equal(h.held(9000), false);
  assert.equal(h.down(200, 300, 390, 844, 9500), "hand");
  const k = handJudge();
  k.down(200, 300, 390, 844, 0);
  assert.equal(k.held(HOLD), true);
});
test("the awards: most in one go, most lost, quickest home", () => {
  const trip = (ml: number, ms: number, end: Trip["end"] = "home"): Trip => ({ side: "pink", pid: `p${ml}`, ml, ms, end });
  const a = awards([trip(480, 30_000), trip(200, 12_000), trip(0, 5000, "drop")], 500);
  assert.equal(a.iron?.ml, 480);
  assert.equal(a.sprinkler?.lost, 500);
  assert.equal(a.quick?.ms, 12_000);
  assert.deepEqual(awards([], 500), { iron: null, sprinkler: null, quick: null });
  assert.equal(winner([trip(1, 1), { ...trip(1, 1), side: "mint" }]), null);
});

/* ---------------------------------------------------------------- at a table */
const NAMES = ["Ana", "Bo", "Cy", "Dee", "Eli"];
function table(n: number, set: object = {}) {
  let clock = 1_000_000;
  const eng = new RoomEngine(freshRoom("ABCD", clock), { now: () => clock, rand: dice(99) });
  const events: RoomEvent[] = [];
  const keep = () => void events.push(...eng.flush().events);
  const ids = NAMES.slice(0, n).map((x) => x.toLowerCase());
  ids.forEach((id, i) => assert.equal(eng.hello(id, NAMES[i], i === 0), null));
  const act = (pid: string, a: Action) => (eng.act(pid, a), keep());
  const at = (ms: number) => {
    const to = clock + ms;
    while (clock < to) {
      clock = Math.min(to, clock + 50);
      eng.due();
    }
    keep();
  };
  const g = (pid: string, x: string, more: object = {}) => act(pid, { a: "g", g: { x, ...more } } as Action);
  const view = () => eng.view("ana").game as TopoffView;
  act("ana", { a: "start", game: "topoff" });
  g("ana", "set", set);
  const up = () => view().up.map((r) => r.pid);
  const lieDown = () => {
    for (const p of up()) g(p, "settle", { on: true });
    at(4000);
  };
  const home = (pid: string, ml: number, ms = 9000) => g(pid, "end", { end: "home", ml, ms, heat: view().heat });
  const penalties = () => events.filter((e): e is PenaltyEvent => e.k === "penalty");
  return { act, ids, g, at, view, up, lieDown, home, penalties, online: (p: string, on: boolean) => (eng.setOnline(p, on), keep()) };
}

test("two teams, both at once: a runner each, the smaller team twice, the fuller tub wins", () => {
  const t = table(3);
  t.g("bo", "go");
  assert.equal(t.view().phase, "ready", "only the host starts");
  t.g("ana", "go");
  let v = t.view();
  assert.equal(v.phase, "place");
  assert.equal(v.heats, 2);
  const small = v.teams.pink.length === 1 ? "pink" : "mint";
  const big = small === "pink" ? "mint" : "pink";
  const [a, b] = t.up();
  t.g(a, "settle", { on: true });
  assert.equal(t.view().goAt, 0, "not before both lie still");
  t.g(b, "settle", { on: true });
  assert.ok(t.view().goAt > 0);
  t.g(a, "settle", { on: false });
  assert.equal(t.view().goAt, 0, "somebody moved: from the top");
  t.lieDown();
  assert.equal(t.view().phase, "run");
  t.home(a, 9999);
  assert.equal(t.view().log[0].ml, GLASSES.large.ml, "no more than went in");
  t.g(b, "end", { end: "drop", ml: 400, ms: 3000, heat: 0 });
  v = t.view();
  assert.equal(v.phase, "result");
  assert.equal(v.tubs[v.log[1].side], 0, "a dropped glass brings nothing");
  t.at(12_100);
  assert.equal(t.view().phase, "place", "the next pair, by itself");
  assert.equal(t.view().up.find((r) => r.side === small)!.pid, v.teams[small][0], "the short team's one goes again");
  t.lieDown();
  for (const r of t.view().up) t.home(r.pid, r.side === big ? 450 : 10);
  v = t.view();
  assert.equal(v.phase, "end");
  assert.equal(v.winner, v.tubs.pink > v.tubs.mint ? "pink" : "mint");
  t.at(5000);
  const loser = v.winner === "pink" ? "mint" : "pink";
  assert.deepEqual(t.penalties().map((p) => [...p.who].sort()), [[...v.teams[loser]].sort()]);
  t.g("ana", "again");
  assert.equal(t.view().phase, "ready");
});
test("one after the other, too slow, and 扶了", () => {
  const t = table(2, { both: false, limit: 30, glass: "small" });
  t.g("ana", "go");
  assert.equal(t.up().length, 1);
  assert.equal(t.view().heats, 2);
  t.lieDown();
  t.at(30_000 + 11_500);
  let v = t.view();
  assert.equal(v.log[0].end, "late");
  t.g("ana", "next");
  t.lieDown();
  const [who] = t.up();
  const them = who === "ana" ? "bo" : "ana";
  t.g(them, "foul", { side: t.view().up[0].side });
  v = t.view();
  assert.equal(v.log[1].end, "hand");
  assert.equal(v.phase, "end");
  assert.equal(v.winner, null, "nothing against nothing");
  t.at(5000);
  assert.equal(t.penalties().length, 0);
});
test("foul after they got there, a trip again, and nobody fouls their own", () => {
  const t = table(4);
  t.g("ana", "go");
  t.lieDown();
  const [a, b] = t.up();
  t.home(a, 300);
  t.home(b, 200);
  const side = t.view().log[0].side;
  const mate = t.view().teams[side].find((p) => p !== "ana")!;
  t.g(mate, "foul", { side });
  assert.equal(t.view().tubs[side], t.view().log.find((x) => x.side === side)!.ml);
  assert.ok(t.view().tubs[side] > 0, "not by their own");
  t.g(t.view().teams[side === "pink" ? "mint" : "pink"][0], "foul", { side });
  assert.equal(t.view().tubs[side], 0);
  t.g("ana", "redo");
  assert.equal(t.view().phase, "place");
  assert.equal(t.view().log.length, 0);
  assert.equal(t.view().heat, 0);
});
test("away: eight seconds, then nothing; back in time, it goes on; leaving hands over", () => {
  const t = table(4);
  t.g("ana", "go");
  t.lieDown();
  const [a, b] = t.up();
  t.online(a, false);
  t.at(AWAY_MS - 1000);
  t.online(a, true);
  t.at(3000);
  assert.equal(t.view().log.length, 0);
  t.g(b, "away", { on: true });
  t.at(AWAY_MS + 100);
  assert.deepEqual(t.view().log.map((x) => [x.pid, x.end]), [[b, "away"]]);
  t.home(a, 100);
  t.g("ana", "next");
  const other = t.up().find((p) => p !== "ana")!;
  t.act(other, { a: "leave" });
  assert.ok(!t.up().includes(other) && t.up().length === 2, "their mate lies down instead");
  t.g("ana", "skip");
  assert.equal(t.view().phase, "end");
});
test("made-up messages change nothing", () => {
  const t = table(2);
  t.g("bo", "set", { glass: "brim" });
  t.g("ana", "set", { glass: "ocean", limit: 5, pose: "fly" });
  assert.deepEqual([t.view().glass, t.view().limit, t.view().pose], ["large", 60, "lie"]);
  t.g("ana", "go");
  t.lieDown();
  const [a] = t.up();
  t.g(a, "end", { end: "flew", ml: 1, ms: 1, heat: 0 });
  t.g(a, "end", { end: "home", ml: 1, ms: 1, heat: 4 });
  t.g(a, "w", { left: "x" });
  t.g(a, "foul", { side: "blue" });
  assert.equal(t.view().log.length, 0);
});
console.log(passed, "passed");
