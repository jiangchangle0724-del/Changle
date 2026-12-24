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
import { below, heldAs, holds, mouthAt, needs, onScreen, sipsLeft, spout, surface, tipOf, upAt } from "../src/games/dice/tip";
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

test("whoever drinks says how far they have got, and the table waits for them", () => {
  const t = table(3);
  t.roll(6, 3);
  t.wait(ROLL_MS + LOOK_MS + 5);
  const sip = (pid: string, k: number, tip = 0) => {
    t.eng.act(pid, { a: "g", g: { x: "sip", k, tip } });
    return t.eng.flush();
  };
  const first = sip("p0", 0);
  ok(!first.changed && !first.persist && first.events.length === 1, "one small message to every screen: nothing is sent again, nothing is stored");
  const e = first.events[0];
  ok(e.k === "fx" && e.fx === "sip" && e.pid === "p0" && e.data?.join() === "0,0", "who, how far, and how they hold it");
  ok(!sip("p1", 50).events.length && !sip("p0", Number.NaN).events.length, "only whoever drinks says so, and only in numbers");
  t.wait(15_000);
  ok(t.v().phase === "result", "they take their time over the first of it");
  const more = sip("p0", 40, 500);
  ok(more.events[0]?.k === "fx" && more.events[0].data?.join() === "40,180", "on it goes");
  t.wait(5500);
  ok(t.v().phase === "result", "and nobody hurries them");
  sip("p0", 100);
  t.wait(2500);
  ok(t.v().phase === "result", "empty: their phone may still be at their lips");
  t.wait(600);
  ok(t.v().phase === "roll" && t.v().turn === "p0", "then it is their throw, even if their phone says nothing more");
  ok(!sip("p0", 30).events.length, "nobody drinks between throws");
  t.roll(4, 5);
  t.wait(ROLL_MS + LOOK_MS + 5);
  sip("p0", 0);
  t.wait(21_000);
  ok(t.v().phase === "roll", "a phone that never drinks doesn't hold everyone up for good");
  const plain = table(3);
  plain.g("p0", "rules", { full: false });
  plain.roll(6, 3);
  plain.wait(ROLL_MS + LOOK_MS + 5);
  plain.g("p0", "sip", { k: 0, tip: 0 });
  plain.wait(5000);
  ok(plain.v().turn === "p1", "just 7, 8, 9: the next one doesn't wait for a glass nobody lifts");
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

/* ---------------- the phone is the glass ---------------- */

/** a phone rolled over by `roll` degrees to its right, its screen `face` degrees from lying on its back (90: upright, more: over towards the floor) */
const held = (roll: number, face = 75): [number, number, number] => {
  const r = (roll * Math.PI) / 180;
  const f = (face * Math.PI) / 180;
  return [-Math.sin(r) * Math.sin(f), Math.cos(r) * Math.sin(f), Math.cos(f)];
};

test("beer lies level in a tipped glass, and what it can't hold runs out", () => {
  for (const wide of [0.46, 0.7, 2.16])
    for (let a = -180; a <= 180; a += 7)
      for (let f = 0; f <= 1.0001; f += 0.05) {
        const up = upAt(a, { x: 0, y: 1 });
        ok(Math.abs(below(surface(f, up, wide), up, wide) - f) < 1e-6, `as much beer tipped as standing (${wide}, ${a}°, ${f.toFixed(2)})`);
      }
  // (measured another way: dots counted under the line)
  let under = 0;
  const up = upAt(63, { x: 0, y: 1 });
  const at = surface(0.4, up, 0.5);
  for (let i = 0; i < 200; i++) for (let j = 0; j < 200; j++) if ((-0.5 + (i + 0.5) / 200) * up.x + (-1 + (j + 0.5) / 100) * up.y < at) under++;
  ok(Math.abs(under / 40_000 - 0.4) < 0.01, `two fifths of the glass are under the line: ${under / 40_000}`);
  const top = { x: 0, y: 1 };
  let was = 2;
  for (let a = 0; a <= 180; a += 3) {
    const now = holds(upAt(a, top), top, 0.46);
    ok(now <= was + 1e-9 && Math.abs(now - holds(upAt(-a, top), top, 0.46)) < 1e-9, `the further it is tipped the less it holds, either way (${a}°)`);
    was = now;
  }
  ok(holds(top, top, 0.46) === 1 && holds(upAt(88, top), top, 0.46) === 0 && holds(upAt(120, top), top, 0.46) === 0, "standing it is full, on its side it is empty");
  ok(Math.abs(tipOf(upAt(37, top), top) - 37) < 1e-9 && Math.abs(tipOf(upAt(-140, top), top) + 140) < 1e-9, "how far it is tipped, and back");
  ok(spout(upAt(50, top), top, 0.46).x > 0.45 && spout(upAt(-50, top), top, 0.46).x < -0.45 && spout(top, top, 0.46).x === 0, "it runs out at the lower corner of its mouth");
  // however the phone shows its picture, it is the same glass
  for (const turn of [90, -90, 180, 270])
    for (const roll of [0, 20, 66, 100]) {
      const [x, y, z] = held(roll);
      const as = heldAs(x, y, z, top);
      const v = onScreen(x, y, turn);
      const mouth = mouthAt(turn);
      const now = heldAs(v.x, v.y, z, mouth);
      const side = Math.abs(turn) === 180 ? 0.46 : 1 / 0.46;
      ok(Math.abs(tipOf(now.up, mouth) - tipOf(as.up, top)) < 1e-6, `turned by ${turn}, it is tipped the same (${roll}°)`);
      ok(Math.abs(holds(now.up, mouth, side) - holds(as.up, top, 0.46)) < 1e-6, `and holds the same`);
    }
  ok(heldAs(0.02, -0.03, 1, top).up.y > 0.99, "lying on the table it stands");
  ok(sipsLeft(1, 1, 4) === 4 && sipsLeft(0.02, 1, 4) === 1 && sipsLeft(0, 1, 4) === 0 && sipsLeft(0.5, 1, 1) === 1, "how many sips are still to go");
});

test("tipped, the glass is drunk; standing, not a drop is lost", () => {
  /** a glass in this hand, with the phone held as `how` says; what came of it */
  const drink = (from: number, to: number, how: (ms: number) => [number, number, number], ms: number, more: (t: Table, now: number) => void = () => {}) => {
    const t = new Table();
    t.screen.wide = 0.56;
    let now = 1000;
    t.frame(now);
    t.go("drink");
    t.tells = true;
    t.sense(how(0));
    t.startSip(from, to, true, now);
    more(t, now);
    const news = t.happenings();
    let L = t.frame(now);
    let done = -1;
    for (let k = 16; k <= ms; k += 16) {
      now += 16;
      t.sense(how(k));
      L = t.frame(now);
      news.push(...t.happenings());
      if (done < 0 && news.some((n) => n.kind === "drunk")) done = k;
    }
    return { L, news, done, gulps: news.filter((n) => n.kind === "gulp").length };
  };
  const still = drink(1, 0, (k) => held(14 * Math.sin(k / 170), 40 + 20 * Math.sin(k / 400)), 6000);
  ok(still.L.level === 1 && still.L.drinking === "wait", `read in a shaky hand, it stays full (${still.L.level})`);
  const flat = drink(0.8, 0, () => [0.03, -0.02, 0.999], 6000);
  ok(flat.L.level > 0.799, "and on the table");
  const swig = drink(1, 0, (k) => held(Math.min(95, Math.max(0, k - 800) / 8)), 9000);
  ok(swig.done > 2500 && swig.done < 6500 && swig.L.level === 0 && swig.L.left === 0, `tipped right over, a full glass takes a few seconds (${swig.done} ms)`);
  ok(swig.gulps >= 4 && swig.news.filter((n) => n.kind === "drunk").length === 1, `in ${swig.gulps} gulps, and it is empty once`);
  const lips = drink(0.7, 0, (k) => held(0, 60 + Math.min(110, Math.max(0, k - 700) / 14)), 9000);
  ok(lips.done > 0, "or brought to the lips, the screen coming over");
  const half = drink(0.8, 0.4, (k) => held(k < 800 ? 0 : -100), 8000);
  ok(half.done > 0 && Math.abs(half.L.level - 0.4) < 1e-6, `half is half, however far it is tipped (${half.L.level})`);
  const part = drink(0.9, 0, (k) => held(k < 800 ? 0 : 60), 8000);
  ok(part.done < 0 && part.L.level > 0.4 && part.L.level < 0.75 && part.L.left > 1, `tipped a little, only what doesn't fit runs out (${part.L.level.toFixed(2)})`);
  const handed = drink(0.8, 0, () => held(80), 2500);
  ok(handed.L.level > 0.79, "handed over lying on its side, it waits to stand first");
  const thumb = drink(0.8, 0, () => held(0), 5000, (t) => t.gulp(true));
  ok(thumb.done > 1500 && thumb.done < 3000 && thumb.L.drinking === "done", `the button still does it (${thumb.done} ms)`);
  const told = swig.news.filter((n): n is Extract<typeof n, { kind: "sip" }> => n.kind === "sip");
  ok(told[0]?.k === 0 && told[told.length - 1]?.k === 100 && told.length < 45 && told.every((n, i) => !i || n.k >= told[i - 1].k), `the others hear of it from the first to the last, not too often (${told.length} times)`);
  ok(told.some((n) => n.tip > 60) && thumb.news.every((n) => n.kind !== "sip" || n.tip === 0), "and how it is held");

  /* and on their screens */
  const t = new Table();
  t.whole = true;
  let now = 1000;
  t.frame(now);
  t.go("drink");
  t.follow(0, 0, now);
  t.startSip(0.6, 0, false, now + 40);
  ok(t.followed, "their phone was quicker than the news of it");
  let L = t.frame(now);
  const run = (ms: number) => {
    for (const end = now + ms; now < end; ) L = t.frame((now += 16));
  };
  run(3000);
  ok(L.level === 0.6 && L.drinking === "wait", "nothing moves before they do");
  t.follow(50, 70, now);
  run(900);
  ok(Math.abs(L.level - 0.3) < 0.02 && L.turn * (180 / Math.PI) > 66 && L.turn * (180 / Math.PI) < 84 && L.drinking === "tip", `half way, and tipped as they tip it, or as far as it takes (${L.level.toFixed(2)}, ${(L.turn * (180 / Math.PI)).toFixed(0)}°)`);
  t.follow(100, 90, now);
  run(1500);
  ok(L.level === 0 && L.drinking === "done" && t.happenings().filter((n) => n.kind === "drunk").length === 1, "and done with them");
  t.endSip();
  t.startSip(0.6, 0, false, now);
  ok(!t.followed, "the next glass is a new one");
});

test("empty, the glass is put down the way a hand does it", () => {
  const roll = (L: ReturnType<Table["frame"]>) => Math.atan2(-L.up.x, L.up.y) * (180 / Math.PI);
  /* in this hand: the room in it stays level for as long as the phone is tipped, and comes back with it */
  const mine = new Table();
  let now = 1000;
  let L = mine.frame(now);
  mine.go("drink");
  mine.startSip(0.6, 0, true, now);
  const hold = (ms: number, how: (k: number) => number) => {
    for (let k = 16; k <= ms; k += 16) {
      mine.sense(held(how(k)));
      L = mine.frame((now += 16));
    }
  };
  hold(1200, (k) => Math.min(95, k / 8));
  hold(5000, () => 95);
  ok(L.drinking === "done" && Math.abs(Math.abs(roll(L)) - 95) < 3 && mine.tipped, `empty and still at their lips, up is still up (${roll(L).toFixed(0)}°)`);
  hold(700, (k) => Math.max(0, 95 - k / 5));
  ok(!mine.tipped, "the phone comes down, and the glass is down");
  hold(600, () => 0);
  ok(Math.abs(roll(L)) < 4, "and stands");
  hold(300, (k) => k / 4);
  hold(900, () => 75);
  mine.go("bowl");
  mine.endSip();
  let fastest = 0;
  // (as far as it shows: world.ts, `deep`)
  const shows = () => {
    const k = Math.max(0, Math.min(1, (L.dive - 0.45) / 0.5));
    return roll(L) * k * k * (3 - 2 * k);
  };
  for (let k = 0, was = shows(); k < 900; k += 16) {
    mine.sense(held(75));
    L = mine.frame((now += 16));
    fastest = Math.max(fastest, Math.abs(shows() - was));
    was = shows();
  }
  ok(roll(L) === 0 && !mine.tipped && fastest < 12, `let go of tipped, the picture is let down with the eye (${fastest.toFixed(1)}° in a frame at most)`);

  /* in somebody else's: down it goes, no faster than a hand would, and not past it */
  const theirs = new Table();
  theirs.whole = true;
  now = 1000;
  theirs.frame(now);
  theirs.go("drink");
  theirs.startSip(0.6, 0, false, now);
  for (let k = 0; k < 3000; k += 16) {
    if (k % 160 === 0) theirs.follow(Math.min(100, k / 24), Math.min(95, k / 6), now);
    L = theirs.frame((now += 16));
    if (L.drinking === "done") break;
  }
  const turn = (x: typeof L) => x.turn * (180 / Math.PI);
  const from = Math.abs(turn(L));
  const way: number[] = [];
  for (let k = 0; k < 1500; k += 16) way.push(turn((L = theirs.frame((now += 16)))));
  const steps = way.map((a, i) => Math.abs(a - (way[i - 1] ?? a)));
  const took = way.findIndex((a) => Math.abs(a) < from * 0.1) * 16;
  ok(L.drinking === "done" && from > 80 && took > 300 && took < 900, `from ${from.toFixed(0)}° it is down in ${took} ms`);
  ok(Math.max(...steps) < 8 && Math.max(...way.map((a) => -a * Math.sign(way[0]))) < 1.5, `without a jump or a swing back (${Math.max(...steps).toFixed(1)}° in a frame at most)`);
});

test("somebody else's glass is tipped in front of everyone, its beer level", () => {
  ok(needs(1, 0.5) < 1 && Math.abs(needs(0.5, 0.5) - 62) < 3 && needs(0, 0.5) > 80 && needs(0.3, 0.5) > needs(0.6, 0.5), "the less there is in it, the further it has to go over");
  const deg = (r: number) => (r * 180) / Math.PI;
  /** one drunk by somebody else, `k` hundredths gone and tipped by `tip` as time goes on; what every frame of it showed */
  const seen = (wide: number, from: number, to: number, k: (ms: number) => number, tip: (ms: number) => number, more: (t: Table) => void = () => {}) => {
    const t = new Table();
    t.screen.wide = wide;
    t.whole = true;
    more(t);
    let now = 1000;
    t.frame(now);
    t.go("drink");
    t.startSip(from, to, false, now);
    const all: { ms: number; seen: number; turn: number; off: number; level: number; out: number; runs: boolean; wide: number; drinking: string | null; roll: number; size: number; at: { x: number; y: number }; from: { x: number; y: number }; fell: number }[] = [];
    for (let ms = 0; ms < 7000; ms += 16) {
      if (ms % 176 === 0) t.follow(Math.round(k(ms)), Math.round(tip(ms)), now);
      const L = t.frame((now += 16));
      // how far the beer's surface is from level, as it is seen
      const off = deg(Math.atan2(-L.up.x, L.up.y) - L.turn);
      all.push({ ms, seen: L.seen, turn: deg(L.turn), off: Math.abs(((off + 540) % 360) - 180), level: L.level, out: L.out, runs: L.pours[1] === 0, wide: L.wide, drinking: L.drinking, roll: L.roll, size: L.size, at: { ...L.at }, from: { ...L.from }, fell: L.pours[0] });
    }
    return all;
  };
  const down = (ms: number) => Math.min(100, Math.max(0, (ms - 1500) / 24));
  for (const [name, wide] of [["the big screen", 16 / 9], ["a phone", 0.46]] as const) {
    const a = seen(wide, 0.76, 0, down, (ms) => (ms > 4600 ? 0 : Math.min(96, Math.max(0, ms - 900) / 8)));
    ok(a.filter((x) => x.ms < 900).every((x) => x.seen === 0 && x.size === 1), `${name}: until they lift it the screen is the glass`);
    const run = a.filter((x) => x.ms > 2200 && x.ms < 3600);
    ok(run.every((x) => x.seen > 0.98 && Math.abs(x.turn - 96) < 4 && x.runs), `${name}: then it is seen whole, tipped as they tip it (${run[0].turn.toFixed(0)}°)`);
    ok(a.every((x) => x.off < 11.5) && run.every((x) => x.off < 3), `${name}: and its beer lies level with the room (${Math.max(...run.map((x) => x.off)).toFixed(1)}° off at most)`);
    ok(a.every((x) => x.roll === 0), `${name}: the room itself doesn't turn`);
    ok(run.every((x) => Math.abs(x.at.x) + x.size < wide + 0.001 && Math.abs(x.from.x) < wide), `${name}: on its side it fits on the screen, and what falls from it does`);
    const last = a[a.length - 1];
    ok(last.level === 0 && last.drinking === "done" && Math.abs(last.turn) < 1 && !last.runs, `${name}: empty, it stands again`);
  }
  const held_ = seen(16 / 9, 0.76, 0, down, () => 0);
  const mid = held_.filter((x) => x.ms > 2450 && x.ms < 3800);
  ok(mid.every((x) => x.seen > 0.98 && x.runs && x.turn > needs(x.level, x.wide) + 1), "with the button held it goes over as far as it has to, and further as it empties");
  ok(held_.filter((x) => x.runs).every((x) => x.turn > needs(x.level, x.wide) - 10), "and nothing runs that isn't at its lip");
  const left = seen(0.46, 0.76, 0, down, (ms) => -Math.min(80, Math.max(0, ms - 900) / 8)).find((x) => x.ms > 2400)!;
  ok(left.turn < -70 && left.from.x < 0, "tipped to the left it runs out on the left");
  const half = seen(16 / 9, 0.8, 0.4, down, (ms) => (ms > 4600 ? 0 : Math.min(80, Math.max(0, ms - 900) / 8)));
  ok(Math.abs(half[half.length - 1].level - 0.4) < 1e-6 && Math.abs(half[half.length - 1].turn) < 1, "half of it, and it is set down with the rest");
  for (const [what, more] of [["with reduced motion", (t: Table) => (t.still = true)], ["as a photograph", (t: Table) => (t.whole = false)]] as const)
    {
      const a = seen(0.46, 0.76, 0, down, (ms) => Math.min(96, ms / 8), more);
      ok(a.every((x) => x.seen === 0 && x.size === 1 && x.off < 0.01 && x.roll === 0) && a[a.length - 1].level === 0, `${what} the screen stays the glass, and it goes down level`);
    }
});

test("held in a hand it draws no more than it has to, and wakes when it is picked up", () => {
  const t = new Table();
  let now = 1000;
  let L = t.frame(now);
  const run = (ms: number, how: (k: number) => [number, number, number]) => {
    let busy = 0;
    for (let k = 0; k < ms; k += 16) {
      t.sense(how(k));
      L = t.frame((now += 16));
      t.happenings();
      if (L.busy) busy++;
    }
    return busy;
  };
  run(2500, () => held(0, 50));
  ok(run(4000, (k) => held(4 * Math.sin(k / 300) + 1.5 * Math.sin(k / 70), 50 + 3 * Math.sin(k / 420))) === 0, "a hand that isn't quite still is not something happening");
  run(300, (k) => held(k / 12, 50));
  ok(L.sways && L.eye.round < -2, `turned, the eye goes round the table with it (${L.eye.round.toFixed(1)}°)`);
  run(12_000, () => held(25, 50));
  ok(Math.abs(L.eye.round) < 1, "and comes back once it is held like that");
  t.dozes = true;
  ok(run(3000, () => held(25, 50)) === 0 && !L.sways, "left alone, it rests");
  ok(run(400, (k) => held(25 - k / 10, 50)) > 0, "picked up, it is awake");
  t.dozes = false;
  t.sense(null);
  L = t.frame((now += 16));
  const calm = new Table();
  calm.still = true;
  calm.sense(held(0, 50));
  calm.frame(1000);
  calm.sense(held(40, 50));
  ok(calm.frame(1016).eye.round === 0, "with reduced motion the table stays put");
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
