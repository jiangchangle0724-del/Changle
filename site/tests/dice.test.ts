/**
 * 七八九: the rules (shared/engine/games/dice.ts) as everyone's phones play them, and the throw itself
 * (games/dice/throw.ts): the two dice really do land on what was decided, in good time, on every phone
 * alike.
 *
 *   npx tsx tests/dice.test.ts
 */
import { after, BASE, dropped, LOOK_MS, much, outcomeOf, POT_MAX, POUR_MIN, POUR_RATE, poured, ROLL_MS, SIPS, sipsOf, SPILL_MS, spills, SWELL, topped } from "../src/shared/engine/games/dice";
import { freshRoom, RoomEngine } from "../src/shared/engine/room";
import type { Action, DiceView, PenaltyEvent, RoomEvent } from "../src/shared/protocol";
import { Table } from "../src/games/dice/table";
import { bowlAt, DEEP, FACE, OPENING, poseAt, RIM, shows, throwOf } from "../src/games/dice/throw";
import { LEGEND, rulesOf, saysOf } from "../src/games/dice/words";

let fails = 0;
const ok = (cond: unknown, msg: string) => {
  if (cond) return;
  fails++;
  console.log("  FAIL: " + msg);
};
const test = (name: string, fn: () => void) => {
  const before = fails;
  try {
    fn();
  } catch (e) {
    ok(false, `crashed: ${(e as Error).stack}`);
  }
  console.log(`${fails === before ? "ok  " : "FAIL"} ${name}`);
};

/* ---------------- a table whose dice fall as asked ---------------- */

function table(n: number, custom = "") {
  let clock = 1_000_000;
  const next: number[] = [];
  const host = { now: () => clock, rand: () => next.shift() ?? 0.5 };
  const eng = new RoomEngine(freshRoom("ABCD", clock), host);
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  ids.forEach((id, i) => ok(eng.hello(id, `P${i}`, i === 0) === null, `${id} sits down`));
  const events: RoomEvent[] = [];
  const act = (pid: string, a: Action) => {
    eng.act(pid, a);
    events.push(...eng.flush().events);
  };
  if (custom) act("p0", { a: "penalty", text: custom });
  act("p0", { a: "start", game: "dice" });
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => act(pid, { a: "g", g: { x, ...rest } });
  const v = (pid = "p0") => eng.view(pid).game as DiceView;
  const wait = (ms: number) => {
    clock += ms;
    eng.due();
    events.push(...eng.flush().events);
  };
  const pens = () => events.filter((e): e is PenaltyEvent => e.k === "penalty");
  /** whoever's turn it is throws exactly these two */
  const roll = (a: number, b: number) => {
    next.splice(0, next.length, (a - 1) / 6 + 0.01, (b - 1) / 6 + 0.01);
    g(v().turn, "roll", { x1: 10, z1: -70, seed: 5 });
  };
  /** the bottle runs for so long, and the phone says where it stopped */
  const pour = (ms: number) => {
    const who = v().turn;
    const from = v().level;
    g(who, "pour", { on: true });
    wait(ms);
    g(who, "pour", { on: false, level: poured(from, ms), add: dropped(ms) });
  };
  return { eng, ids, g, act, v, wait, pens, roll, pour };
}

/* ---------------- the rules ---------------- */

test("what each throw means", () => {
  const all: Record<string, number> = {};
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) all[outcomeOf(a, b)] = (all[outcomeOf(a, b)] ?? 0) + 1;
  ok(all.seven === 6 && all.eight === 5 && all.nine === 4 && all.ones === 1 && all.double === 4 && all.safe === 16, `36 throws: ${JSON.stringify(all)}`);
  ok(outcomeOf(4, 4) === "eight" && outcomeOf(1, 1) === "ones", "4+4 is an eight, 1+1 is snake eyes");
  ok(outcomeOf(3, 3, false) === "safe", "just 7, 8, 9: a pair is nothing");
});

test("safe: on to the next one, by itself", () => {
  const t = table(3);
  ok(t.v().phase === "roll" && t.v().turn === "p0" && t.v().next === "p1" && t.v().level === BASE, "p0 starts, p1 comes next");
  t.roll(1, 2);
  ok(t.v().outcome === "safe" && t.v().phase === "result", "1+2 is safe");
  t.g("p0", "next");
  ok(t.v().phase === "result", "nobody moves on over dice still in the air");
  t.wait(ROLL_MS + 10);
  t.g("p1", "next");
  ok(t.v().turn === "p0", "only whoever threw (or the host) can hurry it");
  t.wait(1400);
  ok(t.v().phase === "roll" && t.v().turn === "p1" && !t.pens().length, "p1's throw, and nobody drank");
  t.g("p2", "roll");
  ok(t.v().phase === "roll", "p2 can't throw for p1");
});

test("a pair: the turn goes the other way round", () => {
  const t = table(4);
  t.roll(2, 1);
  t.wait(4000);
  ok(t.v().turn === "p1", "p1's throw");
  t.roll(3, 3);
  ok(t.v().outcome === "double" && t.v().dir === -1 && t.v().next === "p0", "3+3: the other way, back to p0");
  t.wait(4000);
  ok(t.v().turn === "p0", "p0 again");
  t.roll(1, 3);
  t.wait(4000);
  ok(t.v().turn === "p3", "and on that way: p3");
  const two = table(2);
  two.roll(5, 5);
  two.wait(4000);
  ok(two.v().turn === "p0" && two.v().dir === 1, "two at the table: they throw again instead");
});

test("eight drinks half, nine all of it, and whoever drank throws again", () => {
  const t = table(3);
  t.roll(5, 3);
  ok(t.v().outcome === "eight" && !t.pens().length, "nobody is told before the dice have landed");
  t.wait(ROLL_MS + LOOK_MS + 5);
  const p = t.pens()[0];
  ok(p?.who.join() === "p0" && p.kind === "two" && p.glass?.[0] === BASE && p.glass[1] === BASE / 2 && /一半/.test(p.much!.zh) && p.times === undefined, "p0 drinks half of what was there");
  ok(t.v().level === BASE, "what's left is next to nothing: topped up");
  t.g("p0", "next");
  ok(t.v().phase === "roll" && t.v().turn === "p0" && t.v().again === 1, "done, and p0 throws again at once");
  t.roll(6, 3);
  t.wait(12_000);
  ok(t.pens()[1]?.kind === "full" && t.pens()[1].glass?.[1] === 0, "a nine: to the last drop");
  ok(t.v().turn === "p0" && t.v().again === 2, "and again, for the third time");
  t.roll(4, 2);
  t.wait(4000);
  ok(t.v().turn === "p1" && t.v().again === 0, "until a throw that doesn't drink");
});

test("double ones: somebody else drinks it all, and throws next", () => {
  const t = table(4);
  t.roll(1, 1);
  ok(t.v().phase === "assign", "p0 picks");
  t.g("p0", "assign", { target: "p0" });
  t.g("p0", "assign", { target: "nobody" });
  t.g("p2", "assign", { target: "p1" });
  ok(t.v().phase === "assign" && !t.pens().length, "not themselves, not nobody, and nobody else picks");
  t.wait(ROLL_MS);
  t.g("p0", "assign", { target: "p2" });
  ok(t.pens()[0]?.who.join() === "p2" && t.pens()[0].kind === "full", "p2 drinks it all");
  t.g("p2", "next");
  ok(t.v().turn === "p2" && t.v().phase === "roll" && t.v().next === "p3", "p2 throws, then on from there");
  const two = table(2);
  two.roll(1, 1);
  two.wait(ROLL_MS + LOOK_MS + 5);
  ok(two.pens()[0]?.who.join() === "p1" && two.v().turn === "p1", "two at the table: it can only be the other one");
});

test("seven pours as much as you dare", () => {
  const t = table(3);
  t.roll(3, 4);
  ok(t.v().phase === "pour" && t.v().level === BASE, "the bottle is out, the glass as it was");
  t.g("p1", "pour", { on: true });
  ok(!t.v().pour, "only whoever threw it holds the bottle");
  t.wait(ROLL_MS);
  t.g("p0", "pour", { on: true });
  ok(t.v("p2").pour?.from === BASE, "everyone sees it run");
  t.wait(1000);
  t.g("p0", "pour", { on: false, level: BASE + POUR_RATE });
  ok(Math.abs(t.v().level - BASE - POUR_RATE) < 0.001 && !t.v().over && t.v().phase === "result", `a second's worth (${t.v().level.toFixed(2)})`);
  t.wait(2000);
  ok(t.v().turn === "p1" && !t.pens().length, "it held: nobody drinks, p1's throw");
  t.roll(2, 5);
  t.wait(ROLL_MS);
  t.g("p1", "pour", { on: true });
  t.wait(200);
  t.g("p1", "pour", { on: false, level: 5 });
  ok(t.v().level < BASE + POUR_RATE + 0.22, `no more than the time it ran allows (${t.v().level.toFixed(2)})`);
  const least = table(2);
  least.roll(6, 1);
  least.wait(ROLL_MS);
  least.pour(10);
  ok(Math.abs(least.v().level - BASE - POUR_MIN) < 0.001, "a tap still pours something");
});

test("over the rim, and it's yours", () => {
  const t = table(3);
  ok(!spills(1 - SWELL - 0.001) && spills(1 - SWELL + 0.001), "the head goes on rising a little after the bottle is up");
  t.roll(3, 4);
  t.wait(ROLL_MS);
  t.pour(2450);
  ok(t.v().over && t.v().phase === "result", "too much");
  ok(!t.pens().length, "it runs down the glass first");
  t.wait(SPILL_MS + 10);
  ok(t.pens()[0]?.who.join() === "p0" && t.pens()[0].glass?.join() === "1,0", "p0 drinks a full glass");
  t.g("p0", "next");
  ok(t.v().turn === "p0" && t.v().level === BASE && !t.v().over, "and throws again, with a fresh one");
  // held for good: it stops by itself
  t.roll(4, 3);
  t.wait(ROLL_MS);
  t.g("p0", "pour", { on: true });
  t.wait(6000);
  ok(t.v().over === true && t.v().phase === "result", "a thumb that never lets go: over");
  // nobody pours at all
  const idle = table(2);
  idle.roll(3, 4);
  idle.wait(ROLL_MS + 21_000);
  ok(idle.v().phase === "result" && idle.v().level > BASE && !idle.v().over, "nobody touches the bottle: a little goes in, and on it goes");
  // a glass filled to the rim leaves the next seven no way out
  const full = table(2);
  full.roll(3, 4);
  full.wait(ROLL_MS);
  full.pour(((0.925 - BASE) / POUR_RATE) * 1000);
  ok(!full.v().over && full.v().level > 0.9, "filled to the rim, and it holds");
  full.wait(3000);
  full.roll(3, 4);
  full.wait(ROLL_MS);
  full.pour(10);
  ok(full.v().over, "the next seven is lost from the start");
});

test("with the table's own penalty the glass holds sweets, six at most", () => {
  const t = table(3, "做十个深蹲");
  t.roll(3, 4);
  t.wait(ROLL_MS);
  t.pour(1300);
  ok(t.v().pot === 4 && !t.pens().length, `held for 1.3 s: three more (${t.v().pot})`);
  t.wait(3000);
  t.roll(5, 3);
  t.wait(ROLL_MS + LOOK_MS + 5);
  ok(t.pens()[0]?.times === 2 && t.v().pot === 2 && !/喝|酒/.test(t.pens()[0].note!.zh), "eight: half of them");
  t.g("p1", "next");
  t.roll(6, 1);
  t.wait(ROLL_MS);
  t.pour(4000);
  ok(t.v().over, "a seventh doesn't fit");
  t.wait(SPILL_MS + 10);
  ok(t.pens()[1]?.times === POT_MAX && t.pens()[1].who.join() === "p1" && t.v().pot === 1, "all six are theirs, and one is left in");
});

test("just 7, 8, 9: the plain game", () => {
  const t = table(3);
  t.g("p1", "rules", { full: false });
  ok(t.v().full === true, "only the host says which");
  t.g("p0", "rules", { full: false });
  ok(t.v().full === false, "the host does");
  t.roll(3, 4);
  ok(t.v().phase === "result" && t.v().level > BASE, "a seven adds a little by itself");
  t.wait(4000);
  ok(t.v().turn === "p1", "on it goes");
  t.roll(5, 3);
  t.wait(ROLL_MS + LOOK_MS + 5);
  ok(t.pens().length === 1, "eight still drinks half");
  t.wait(5000);
  ok(t.v().turn === "p2", "and the dice always move on");
  t.roll(3, 3);
  t.wait(4000);
  ok(t.v().turn === "p0" && t.v().dir === 1, "a pair changes nothing");
});

test("somebody leaves: the dice go to whoever was next", () => {
  const t = table(4);
  t.roll(1, 2);
  t.wait(4000);
  t.roll(1, 2);
  t.wait(4000);
  ok(t.v().turn === "p2", "p2's throw");
  t.act("p2", { a: "leave" });
  ok(t.v().turn === "p3" && t.v().phase === "roll", "p2 leaves: p3, not back to the first seat");
  t.roll(2, 2);
  t.wait(4000);
  ok(t.v().turn === "p1" && t.v().dir === -1, "the other way round: p1");
  t.act("p1", { a: "leave" });
  ok(t.v().turn === "p0", "p1 leaves: p0, that way round");
  t.roll(3, 4);
  t.wait(ROLL_MS);
  t.g("p0", "pour", { on: true });
  ok(after(["a", "b", "c"], "a", -1) === "c" && after(["a", "b", "c"], "c", 1) === "a", "round the table both ways");
});

test("a timer left over from another turn does nothing", () => {
  const t = table(3);
  t.roll(1, 2);
  t.wait(ROLL_MS + 5);
  t.g("p0", "next");
  ok(t.v().turn === "p1", "hurried on to p1");
  t.wait(3000);
  ok(t.v().turn === "p1", "p0's own clock doesn't take p1's turn away");
});

test("the words", () => {
  ok(sipsOf(1) === SIPS && sipsOf(0.01) === 1 && topped(0.1) === BASE && topped(0.5) === 0.5, "a full glass is six sips, a drop is still one, next to nothing is topped up");
  ok(much("half", 0.45).zh === "喝一半，约 3 口" && much("all", 1).en === "All of it: about 6 sips", "said in sips");
  const drinks = /喝|酒|drink|glass of|sip/i;
  for (const l of LEGEND) ok(!drinks.test(l.own.zh + l.own.en), `the strip never says drink with a penalty of the table's own (${l.own.zh})`);
  for (const r of rulesOf(true)) ok(!drinks.test(r.zh + r.en), `nor do the rules (${r.zh})`);
  const v: DiceView = { id: "dice", turn: "a", level: 0.5, pot: 3, phase: "result", dice: [3, 4], roll: 1, rolledAt: 0, outcome: "seven", dir: 1, full: true, next: "b" };
  for (const [a, b] of [[3, 4], [4, 4], [4, 5], [1, 1], [2, 2], [1, 3]] as const)
    for (const phase of ["result", "pour"] as const)
      for (const over of [false, true])
        for (const theirs of [false, true]) {
          const now = { ...v, dice: [a, b] as [number, number], outcome: outcomeOf(a, b), phase, over };
          const said = (custom: boolean) => {
            const s = saysOf(now, { custom, name: (id) => id, two: false, theirs });
            return `${s.line.zh} ${s.line.en} ${s.sub?.zh ?? ""} ${s.sub?.en ?? ""}`;
          };
          ok(!drinks.test(said(true)), `${a}+${b}: ${said(true)}`);
          ok(!theirs || !/你|\byou/i.test(said(true) + said(false)), `on the others' screens nobody is taken for the one who threw: ${said(false)}`);
        }
});

/* ---------------- the throw ---------------- */

test("the bottle is out for every pour, and stays until its last drop has left it", () => {
  const t = new Table();
  let now = 1000;
  let L = t.frame(now);
  const run = (ms: number) => {
    for (const end = now + ms; now < end; ) L = t.frame((now += 16));
    return L;
  };
  for (const which of ["the first pour", "the second"]) {
    t.go("glass");
    ok(run(1500).bottle > 0.98 && L.fall[1] === 1, `${which}: it waits over the glass, and nothing runs`);
    t.startPour(0.3, now);
    ok(run(150).fall[0] > 0 && L.fall[0] < 1 && L.fall[1] === 0, `${which}: tipped, and the beer is on its way down`);
    ok(run(300).fall[0] === 1, `${which}: it runs`);
    t.endPour(0.5, false, now);
    ok(run(150).fall[1] > 0 && L.fall[1] < 1 && L.bottle > 0.9, `${which}: let go, the last of it still falls`);
    ok(run(900).fall[1] === 1 && L.bottle < 0.2, `${which}: and the bottle goes`);
    t.go("table");
    run(1500);
  }
});

test("sweets: dropped in one by one, taken from the top, and a fresh one after the last", () => {
  const t = new Table();
  let now = 1000;
  let L = t.frame(now);
  const heard: number[] = [];
  const run = (ms: number) => {
    for (const end = now + ms; now < end; ) {
      L = t.frame((now += 16));
      for (const h of t.happenings()) if (h.kind === "sweet") heard.push(h.n);
    }
    return L.sweets!;
  };
  t.sweets(1, now);
  t.sweets(5, now);
  ok(run(1200).join() === "1,1,1,1,1" && heard.join() === "2,3,4,5", `five lie in the glass (${L.sweets})`);
  heard.length = 0;
  t.take(3, now);
  ok(run(700).slice(0, 2).join() === "1,1" && L.sweets![4] > 1 && L.sweets![4] < 2, "an eight: the last in is the first on its way out");
  ok(run(1600).join() === "1,1,2,2,2" && heard.join() === "5,4,3", `three are gone, two stay (${L.sweets})`);
  t.sweets(2, now);
  ok(run(200).join() === "1,1", "and the two that stay don't stir");
  t.take(7, now);
  run(2000);
  t.sweets(1, now);
  ok(run(100).length === 1 && L.sweets![0] < 1, "all of them taken: a fresh one drops in");
});

test("the dice land on what was decided, flat, inside the bowl, in good time", () => {
  let s = 12345;
  const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
  let steep = 0;
  let near = 9;
  for (let i = 0; i < 400; i++) {
    const want: [number, number] = [1 + Math.floor(rnd() * 6), 1 + Math.floor(rnd() * 6)];
    const from: [number, number] | undefined = i % 2 ? [Math.round(rnd() * 200 - 100), Math.round(rnd() * 200 - 100)] : undefined;
    const t = throwOf(want, { x: Math.round(rnd() * 200 - 100), z: Math.round(rnd() * 200 - 100), seed: Math.floor(rnd() * 0xffffff), from });
    const got = [shows(t, 0), shows(t, 1)];
    ok(got[0].n === want[0] && got[1].n === want[1], `throw ${i}: ${want} asked for, ${got.map((g) => g.n)} on top`);
    if (Math.min(got[0].flat, got[1].flat) < 0.985) steep++;
    ok((t.count - 1) * t.each + 170 <= ROLL_MS, `throw ${i}: still by the time the number is up (${Math.round((t.count - 1) * t.each + 170)} ms)`);
    ok(t.hits.length > 3 && t.hits.every((h, k) => h.at >= 170 && h.at < ROLL_MS && h.hard > 0 && h.hard <= 1 && (!k || h.at >= t.hits[k - 1].at)), `throw ${i}: ${t.hits.length} knocks, in order`);
    const p = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
    const q = { x: 0, y: 0, z: 0, w: 1 };
    for (const ms of [0, 300, 500, 700, 900, 1100, 1300, 1500]) {
      for (const k of [0, 1] as const) {
        poseAt(t, k, ms, p[k], q);
        const r = Math.hypot(p[k].x, p[k].z);
        ok(r < RIM && p[k].y > bowlAt(r) + 0.3 && p[k].y < 6, `throw ${i} at ${ms}: die ${k} is in the bowl (${r.toFixed(2)}, ${p[k].y.toFixed(2)})`);
      }
      near = Math.min(near, Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y, p[0].z - p[1].z));
    }
  }
  ok(steep === 0, `${steep} throws ended with a die leaning`);
  ok(near > 0.86, `the two never sit inside each other (${near.toFixed(2)})`);
});

test("the same numbers are the same throw, on every phone", () => {
  // (kept: a change to the solver is a change to what two phones on two versions of the page see)
  const t = throwOf([6, 3], { x: 40, z: -80, seed: 4242 });
  const again = throwOf([6, 3], { x: 40, z: -80, seed: 4242 });
  ok(t === again, "worked out once");
  const other = throwOf([2, 5], { x: 40, z: -80, seed: 4242 });
  ok(other.count === t.count && other.frames[0] === t.frames[0] && other.frames[(t.count - 1) * 14] === t.frames[(t.count - 1) * 14], "what they show changes the pips, not how they fly");
  ok(FACE[1].every((x, i) => x === -FACE[6][i] || x + FACE[6][i] === 0) && FACE[3][1] + FACE[4][1] === 0 && FACE[2][2] + FACE[5][2] === 0, "opposite sides add up to seven");
  ok(bowlAt(0) === 0 && Math.abs(bowlAt(RIM) - DEEP) < 1e-9, "the bowl is flat in the middle and ends at the rim");
  const o = throwOf([5, 6], OPENING);
  ok(shows(o, 0).n === 5 && shows(o, 1).n === 6, "how they lie before anybody has thrown");
});

console.log(fails ? `\n${fails} failure(s)` : "\nall passed");
process.exit(fails ? 1 : 0);
