/*
 * 许愿罐's jar (src/home/wish): the heap of stars comes to rest and stays in the glass whatever is done to
 * it, at any speed the phone draws, and is drawn as sharp as the phone can; a wish for something the site
 * has already is met with it (every game goes by its own names); the words on the paper get the size they
 * fit in; and a wish passed on arrives with its link.
 *   npx tsx tests/wish-jar.test.ts
 */
import assert from "node:assert/strict";
import { GAMES } from "../src/games/registry";
import { clauses } from "../src/home/wish/Clauses";
import { already, gameAt, TOOLS_HERE } from "../src/home/wish/have";
import { nextOut } from "../src/home/wish/jar/next";
import { FULL, LEAST, Pace } from "../src/home/wish/jar/pace";
import { PAPERS } from "../src/home/wish/jar/papers";
import { anyTurn, MOST, Pile, sizeFor } from "../src/home/wish/jar/pile";
import { FLOOR, MOUTH, offPicture, onPicture, widthAt } from "../src/home/wish/jar/shape";
import { STARTS, W } from "../src/home/wish/words";
import { passOn } from "../src/lib/passOn";
import { WISH_PAPERS, wishProblem } from "../src/shared/wish";
import { madeAt } from "../worker/wishes";

let n = 0;
const ok = (what: string) => console.log(`ok   ${++n}. ${what}`);
/** the same "random" numbers every run */
const seeded = (seed: number) => () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);

function jarful(count: number, seed: number) {
  const rnd = seeded(seed);
  const p = new Pile();
  const size = sizeFor(count);
  for (let k = 0; k < count; k++) p.add(k, size * (0.85 + rnd() * 0.3), Pile.above(k, size, rnd), anyTurn(rnd));
  return { p, rnd };
}
const outside = (p: Pile) => {
  let far = 0;
  for (let i = 0; i < p.n; i++) {
    const [x, y, z] = p.x.subarray(i * 3, i * 3 + 3);
    if (!(z >= FLOOR && z <= MOUTH.z && Math.hypot(x, y) <= widthAt(z))) far++;
  }
  return far;
};
/** how long until it sleeps, in seconds */
function rest(p: Pile, most: number, dt = 1 / 60) {
  let t = 0;
  while (!p.asleep && t < most) {
    p.step(dt);
    t += dt;
  }
  return t;
}

for (const count of [1, 2, 5, 12, 27, 48, MOST])
  for (let seed = 1; seed <= 4; seed++) {
    const { p, rnd } = jarful(count, seed * 97 + count);
    assert.ok(rest(p, 9) < 8, `${count} stars (seed ${seed}) come to rest`);
    assert.equal(outside(p), 0, `${count} stars (seed ${seed}) all lie in the jar`);
    // shaken as hard as a phone can be, a dozen times running
    for (let k = 0; k < 12; k++) {
      p.knock(5, k % 2 ? 1 : -1, rnd);
      for (let f = 0; f < 14; f++) p.step();
      assert.equal(outside(p), 0, `${count} stars (seed ${seed}): shaken, none gets out`);
    }
    assert.ok(rest(p, 9) < 8, `${count} stars (seed ${seed}) lie down again`);
  }
ok(`1 to ${MOST} stars come to rest in the jar, and no shaking gets one out`);

{
  const { p, rnd } = jarful(27, 5);
  p.settle(rnd);
  assert.ok(p.asleep && !outside(p));
  // a finger goes in and stirs, the phone is tilted, one is taken, one falls in
  Object.assign(p.finger, { x: 0.1, y: -0.3, z: 0.3, r: 0.17, on: true });
  p.wake();
  for (let f = 0; f < 40; f++) {
    p.stir(f % 20 < 10 ? 1.4 : -1.4);
    p.step();
  }
  p.finger.on = false;
  p.down[0] = 0.5;
  p.down[2] = -Math.sqrt(0.75);
  p.wake();
  for (let f = 0; f < 90; f++) p.step();
  assert.equal(outside(p), 0, "stirred and tilted, all are in it");
  p.down[0] = 0;
  p.down[2] = -1;
  const gone = p.who[3];
  p.remove(3);
  assert.equal(p.at(gone), -1);
  assert.equal(new Set(p.who.subarray(0, p.n)).size, 26, "one out: the others are who they were");
  p.add(gone, 0.2, [0.2, 0.1, 2.6], [0, 0, 0, 1], [0, 0, -2.4]);
  assert.ok(rest(p, 9) < 8);
  assert.equal(outside(p), 0, "and one more falls in");
  ok("stirred, tilted, one out, one in: the heap takes it");
}

{
  // whatever the screen does: no time gone (two frames in one), a hair, a long wait
  for (const dt of [0, 1e-7, 1 / 240, 1 / 90, 1 / 30, 3, Number.NaN]) {
    const { p, rnd } = jarful(27, 8);
    for (let f = 0; f < 200; f++) p.step(dt);
    p.knock(4, 1, rnd);
    for (let f = 0; f < 30; f++) p.step(f % 3 ? 1 / 60 : dt);
    assert.ok([...p.x.subarray(0, p.n * 3), ...p.q.subarray(0, p.n * 4)].every(Number.isFinite), `steps of ${dt}s`);
    assert.ok(rest(p, 12) < 11 && !outside(p), `after steps of ${dt}s they lie in the jar`);
  }
  const { p } = jarful(12, 3);
  rest(p, 9);
  p.x[7] = Number.NaN;
  p.q[21] = Number.POSITIVE_INFINITY;
  p.wake();
  assert.ok(rest(p, 9) < 8 && !outside(p), "a star that got lost comes in at the top again");
  ok("no step, however short or long, sends a star nowhere");
}

{
  for (const [x, y] of [[0, 0.27], [-0.4, 0.6], [0.5, 0.9]] as const) {
    const o = onPicture(...offPicture(x, y, 5.25));
    assert.ok(Math.abs(o.x - x) < 1e-6 && Math.abs(o.y - y) < 1e-6 && Math.abs(o.depth - 5.25) < 1e-6);
  }
  ok("where a finger is on the picture is where the star goes");
}

{
  /** ten seconds of drawing on a phone that takes this many milliseconds a frame: the dots it had, one after the other */
  const drawn = (takes: (dots: number, k: number) => number) => {
    const p = new Pace();
    const had = [p.dots];
    for (let t = 0, k = 0; t < 10_000; k++) {
      const ms = takes(p.dots, k);
      p.frame(ms / 1000);
      if (p.dots !== had.at(-1)) had.push(p.dots);
      t += ms;
    }
    return had;
  };
  for (const ms of [8.3, 11.1, 16.7]) assert.deepEqual(drawn(() => ms), [FULL], `a frame every ${ms} ms: all the dots`);
  assert.deepEqual(drawn((_, k) => (k % 40 < 5 ? 45 : 16.7)), [FULL], "a phone that is busy now and then keeps them all");
  // saving its battery, an iPhone draws thirty times a second whatever there is to draw: also when it is busy opening the page at first
  assert.equal(drawn(() => 33.3).at(-1), FULL);
  assert.equal(drawn((_, k) => (k < 15 && k % 3 === 0 ? 66.7 : 33.3)).at(-1), FULL);
  // slow at drawing: it gives up as many as it takes, and no more
  const some = drawn((dots) => Math.max(16.7, 10 * dots * dots));
  assert.ok(some.at(-1)! < 1.5 && some.at(-1)! > LEAST && some.length === 3, `${some}`);
  assert.equal(drawn((dots) => 30 * dots * dots).at(-1), LEAST);
  ok("a slow phone draws fewer dots; one that is only saving its battery keeps them all");
}

{
  assert.equal(PAPERS.length, WISH_PAPERS);
  const open = GAMES.filter((g) => g.ready && !g.hidden);
  for (const g of open)
    for (const name of [g.name.zh, g.name.en]) {
      const got = already(`想玩${name}`);
      assert.equal(got?.href, `/g/${g.slug}`, `"${name}" is a game we have (src/home/wish/have.ts lists the names each goes by)`);
      assert.equal(gameAt(`/g/${g.slug}`), g.id);
    }
  for (const s of ["狼人杀", "掼蛋", "adjust the volume", "a quiz about dogs", "桌上冰球", ""]) assert.equal(already(s), null, s);
  assert.equal(already("能不能加个分账的")?.href, "/split");
  for (const s of ["想要一个看八字的", "想知道我的正缘长什么样", "what does my soulmate look like", "能抽塔罗牌吗", "紫微斗数", "a tarot reading", "an MBTI test"]) assert.equal(already(s)?.name.en, "Worth the Climb", s);
  assert.ok(TOOLS_HERE.length > 5 && TOOLS_HERE.every((t) => madeAt(t.to) === t.to), "whatever the owner can say a wish became, the server takes");
  assert.equal(gameAt("/tools"), null);
  ok(`all ${open.length} games are known by both their names; what we don't have isn't claimed`);
}

{
  // 换一颗, again and again (what is out isn't in the jar meanwhile): everything once before anything twice, and
  // after that never one that was out a moment ago
  for (const count of [1, 2, 3, 8, 13, 60])
    for (let round = 0; round < 40; round++) {
      const luck = seeded(count * 100 + round);
      const seen: number[] = [];
      const ids = Array.from({ length: count }, (_, k) => k + 1);
      for (let k = 0; k < count * 4; k++) {
        const got = nextOut(ids.filter((id) => count === 1 || id !== seen.at(-1)), seen, luck);
        assert.ok(got !== null && ids.includes(got));
        if (k < count) assert.ok(!seen.includes(got), `${count} in the jar: number ${k + 1} had been out already`);
        else if (count > 3) assert.ok(!seen.slice(-Math.floor(count / 2) + 1).includes(got), `${count} in the jar: back too soon`);
        if (seen.includes(got)) seen.splice(seen.indexOf(got), 1);
        seen.push(got);
      }
    }
  assert.equal(nextOut([], [1, 2]), null);
  // (all but one's own are new: one's own comes last)
  for (let round = 0; round < 40; round++) assert.notEqual(nextOut([7, 8, 9], [8], seeded(round)), 8);
  ok("another star is one nobody has seen, until they have all been out; then one from a while ago");
}

{
  assert.deepEqual(clauses("海龟汤：一个离奇的故事，只能问「是」或「不是」，把真相问出来"), ["海龟汤：", "一个离奇的故事，", "只能问「是」或「不是」，", "把真相问出来"]);
  assert.deepEqual(clauses("他说「好！」，然后……没了"), ["他说「好！」，", "然后……", "没了"]);
  for (const words of ["掼蛋", "", "，，。", "Hot-potato words: run out of words and it goes off", "拼车：谁开车、谁顺路、谁坐哪一辆", "唱《后来》，谁先忘词"]) assert.equal(clauses(words).join(""), words, "nothing is lost");
  ok("a wish is cut into its clauses, each with the mark it ends on");
}

{
  for (const [k, t] of [...Object.entries(W), ...STARTS.map((s, i) => [`start ${i}`, s.say] as const)]) assert.ok(t.zh.trim() && t.en.trim() && t.zh !== t.en, `${k} is in both languages`);
  // (a start, sent as it is, is a wish)
  for (const { put } of STARTS) for (const t of [put.zh, put.en]) assert.equal(wishProblem(t), null, t);
  ok("every word on the page is in both languages, and every start makes a wish");
}

{
  const given: ShareData[] = [];
  let kept = "";
  const phone = (finger: boolean, ua: string, share?: (d: ShareData) => Promise<void>) => {
    given.length = 0;
    kept = "";
    Object.defineProperty(globalThis, "navigator", { configurable: true, value: { userAgent: ua, share, clipboard: { writeText: async (t: string) => void (kept = t) } } });
    Object.defineProperty(globalThis, "matchMedia", { configurable: true, value: () => ({ matches: finger }) });
  };
  const takes = async (d: ShareData) => void given.push(d);
  const [words, url] = ["「掼蛋」，你想要吗？", "https://changle.ca/wish/7?from=friend"];
  phone(true, "iPhone", takes);
  assert.equal(await passOn(words, url, true), "shared");
  assert.deepEqual(given, [{ title: words, url }], "an iPhone gets the link alone: Copy would take the words and leave it");
  phone(true, "Android", takes);
  assert.equal(await passOn(words, url, false), "shared");
  assert.deepEqual(given, [{ title: words, text: words, url }]);
  phone(true, "iPhone", async () => Promise.reject(Object.assign(new Error("closed"), { name: "AbortError" })));
  assert.equal(await passOn(words, url, true), "no", "closing the share sheet copies nothing");
  assert.equal(kept, "");
  for (const [finger, ua, share] of [[false, "Windows", takes], [true, "iPhone MicroMessenger/8", takes], [true, "an old phone", undefined]] as const) {
    phone(finger, ua, share);
    assert.equal(await passOn(words, url, false), "copied", ua);
    assert.equal(kept, `${words}\n${url}`);
    assert.equal(given.length, 0);
  }
  ok("a wish passed on: an iPhone's share sheet gets the link alone, a computer and WeChat have it copied");
}
console.log(`${n} passed`);
