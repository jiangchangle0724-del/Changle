/*
 * 命运转盘 (src/shared/wheelSpin.ts, src/shared/engine/games/wheel.ts, src/games/wheel/presets.ts).
 * Run with `npx tsx tests/wheel.test.ts`
 *  1. The disc: where slices of any widths are, and which one is under the flapper.
 *  2. The physics: a fling always ends, on the slice it says; the same fling is the same landing; every
 *     slice comes up as often as it is wide; a good fling lasts a good while and no fling lasts for ever.
 *     The wheel's own clock: the hand, the eye, one landing a spin, turning over, reduced motion.
 *  3. The rooms server and the phones work out the same landing; a nudge is no spin; a phone on an
 *     older page still lands where it says; the turn moves on by itself; a second spin picks someone.
 *     Tonight's luck says so when somebody is on a streak, and nothing the rest of the time.
 *  4. A wheel sent as a link comes back as it was, and a link somebody made up can't do harm.
 */
import { DEFAULT_SLICES, NO_LUCK, widthOf, WIDTHS, withLuck, type Slice } from "../src/data/wheel";
import { NEAR_R, Wheel } from "../src/games/wheel/engine";
import { along, towardWords, wordsAt, type Spot } from "../src/games/wheel/face";
import { OWN_TOYS, toyOf } from "../src/games/wheel/looks";
import { isSame, LABEL_MAX, NAME_MAX, ownSlice, packWheel, presetOf, PRESETS, readWheel, refresh, SEASONS, seasonWheels, SLICES_MAX, wheelLink } from "../src/games/wheel/presets";
import { freshRoom, RoomEngine } from "../src/shared/engine/room";
import type { Action, GameView, RoomEvent } from "../src/shared/protocol";
import { MIN_TRAVEL, near, ringOf, SHOW, speedTo, turn, TURN_OVER, under } from "../src/shared/wheelSpin";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
let seed = 20261221;
const rand = () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};

/* ---------- 1. the disc ---------- */
for (const sizes of [[1, 1], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [1.7, 0.55, 1, 1], Array.from({ length: 12 }, (_, i) => [0.55, 1, 1.7][i % 3])]) {
  const ring = ringOf(sizes);
  ok(Math.abs(ring.wide.reduce((a, b) => a + b, 0) - 360) < 1e-9, `${sizes.length} slices fill the disc`);
  ok(ring.mid.every((m, i) => under(ring, -m) === i && under(ring, -m + 720) === i), `${sizes.length} slices: each one's middle at the top is that slice`);
  ok(ring.peg.every((p, i) => under(ring, -p + 0.01) === i && under(ring, -p - 0.01) === (i + 1) % sizes.length), `${sizes.length} slices: a peg stands between one and the next`);
}

/* ---------- 2. the physics ---------- */
{
  const ring = ringOf(DEFAULT_SLICES.map(() => 1));
  let bad = 0;
  let longest = 0;
  let shortest = 99;
  const hits = new Array<number>(10).fill(0);
  const N = 3000;
  for (let i = 0; i < N; i++) {
    const from = rand() * 360;
    const go = turn(ring, from, (rand() < 0.5 ? 1 : -1) * (900 + 700 * rand()));
    hits[go.index]++;
    longest = Math.max(longest, go.time);
    shortest = Math.min(shortest, go.time);
    const end = go.at(go.time);
    if (under(ring, go.to) !== go.index || Math.abs(end.turned - go.to) > 1e-6 || Math.abs(go.to - go.from) < MIN_TRAVEL) bad++;
  }
  ok(bad === 0, `every fling ends on the slice it says, and goes round far enough (${bad} of ${N} didn't)`);
  ok(shortest > 2.8 && longest < 6, `a spin from the button takes ${shortest.toFixed(1)} to ${longest.toFixed(1)} s`);
  // fair: chi-square with 9 degrees of freedom stays under 27.9 (p = 0.001)
  const chi = hits.reduce((a, h) => a + (h - N / 10) ** 2 / (N / 10), 0);
  ok(chi < 27.9, `each of ten slices comes up as often as the others (chi-square ${chi.toFixed(1)}: ${hits.join(" ")})`);

  const sizes = [1.7, 1, 1, 0.55, 1, 1, 0.55, 1];
  const wide = ringOf(sizes);
  const got = new Array<number>(sizes.length).fill(0);
  for (let i = 0; i < N; i++) got[turn(wide, rand() * 360, 900 + 900 * rand()).index]++;
  const off = got.map((h, i) => h / N - wide.wide[i] / 360);
  ok(
    off.every((x) => Math.abs(x) < 0.03),
    `a wide slice comes up more often, a narrow one less, as much as it is wide (${off.map((x) => (x * 100).toFixed(1)).join(" ")} points off)`,
  );

  const a = turn(ring, 123.4, 1234.5);
  const b = turn(ring, 123.4, 1234.5);
  ok(a.to === b.to && a.time === b.time && a.clicks.length === b.clicks.length, "the same fling is the same turn, to the last digit");
  ok(a.clicks.length > 15 && a.clicks.every((c, i) => !i || c.t >= a.clicks[i - 1].t) && a.clicks.every((c) => c.t <= a.time), `its clicks come in order, before it stands still (${a.clicks.length})`);
  let jumps = 0;
  for (let t = 1 / 60; t < a.time; t += 1 / 60) if (Math.abs(a.at(t).turned - a.at(t - 1 / 60).turned) > 1300 / 60) jumps++;
  ok(jumps === 0, "the picture moves without a jump from frame to frame");
  ok(Math.abs(turn(ring, 0, 60).to) < 40 && turn(ring, 0, 0).time < 1, "a nudge stays near where it was");
  ok(turn(ringOf([1]), 0, 900).index === 0 && turn(ring, 0, 1e5).time <= 12.01, "one slice, or a wild speed: it still ends");
  ok(DEFAULT_SLICES.every((_, i) => turn(ring, 0, speedTo(ring, 0, i, rand)).index === i), "speedTo finds a fling for every slice");
}

/* ---------- the landed slice's words are on the screen (src/games/wheel/face.ts) ---------- */
{
  let worst = 0;
  let still = 0;
  for (let n = 2; n <= 14; n++) {
    const ring = ringOf(Array(n).fill(1));
    // as wide as words get on a slice, and a phone's screen: 390 by 844
    const wide = 360 / n;
    const spot: Spot = { y: 0.5, d: 0.3, w: Math.min(0.24, 0.8 * Math.tan((Math.min(wide / along(wide).length, 90) / 2) * (Math.PI / 180)) - 0.03), off: along(wide) };
    const room = 195 / (844 * NEAR_R);
    for (let turned = 0; turned < 360; turned += 0.7) {
      const i = under(ring, turned);
      const go = towardWords(ring.mid[i], spot, turned, room);
      const a = (near(wordsAt(ring.mid[i], spot, turned) + turned) * Math.PI) / 180;
      worst = Math.max(worst, Math.abs(0.805 * Math.sin(a) - go) + spot.w * Math.cos(a) - room);
      if (n >= 9) still = Math.max(still, Math.abs(go));
    }
  }
  ok(worst < 0.03, `however few the slices and wherever it stops, the landed one's words are on a phone's screen (${worst.toFixed(3)})`);
  ok(still < 0.12, `and with nine or more the eye hardly moves (${still.toFixed(3)})`);
}

/* ---------- the wheel's own clock (src/games/wheel/engine.ts) ---------- */
{
  const ring = ringOf(DEFAULT_SLICES.map(() => 1));
  const make = (still = false) => {
    const w = new Wheel(ring);
    w.still = still;
    const log = { clicks: 0, hand: 0, land: [] as number[], spins: 0, own: 0, nudges: 0, flipped: 0 };
    w.cue = {
      click: (_i, _v, by) => (by === "hand" ? log.hand++ : log.clicks++),
      land: (i) => log.land.push(i),
      spin: (_t, own) => (log.spins++, own && log.own++),
      nudge: () => log.nudges++,
      flipped: () => log.flipped++,
    };
    return { w, log };
  };
  let now = 1000;
  const run = (w: Wheel, seconds: number, each?: () => void) => {
    for (let i = 0; i < seconds * 60; i++) {
      now += 1000 / 60;
      const look = w.frame(now);
      if (!Object.values(look).every((v) => typeof v !== "number" || Number.isFinite(v)) || !look.bulbs.every(Number.isFinite)) failed++;
      each?.();
    }
  };

  const a = make();
  const t = a.w.fling(1300, now);
  let far = 0;
  run(a.w, t.time + 0.5, () => (far = Math.max(far, a.w.frame(now).near)));
  ok(a.log.spins === 1 && a.log.own === 1 && a.log.land.join() === String(t.index) && a.log.clicks === t.clicks.length, `a spin: ${a.log.clicks} clicks, one landing, on the slice it says`);
  ok(far > 0.8 && a.w.slice === t.index && !a.w.spinning, "the eye went in close, and the wheel stands on that slice");
  a.w.light(t.index, now);
  run(a.w, 1);
  ok(a.w.landed === t.index && a.w.frame(now).pop > 0.9, "the slice is lit and its toy is out");
  a.w.unlight();
  a.w.away();
  run(a.w, 3);
  ok(a.w.landed === null && a.w.frame(now).near < 0.01 && !a.w.busy(now), "and when its turn is over it rests");

  const b = make();
  b.w.grab(now);
  for (let i = 0; i < 40; i++) {
    now += 16;
    b.w.drag(3, now);
    b.w.frame(now);
  }
  now += 200;
  b.w.release(now, 200);
  run(b.w, 3);
  ok(b.log.hand >= 3 && b.log.land.length === 0 && b.log.spins === 0 && Math.abs(b.w.turned - 120) < 25, `turned slowly by hand it clicks (${b.log.hand}) and decides nothing`);
  b.w.grab(now);
  for (let i = 0; i < 6; i++) {
    now += 16;
    b.w.drag(14, now);
  }
  b.w.release(now, 0);
  ok(b.w.spinning && !b.w.grab(now), "a flick spins it, and a finger can't take it back");
  run(b.w, 7);
  ok(b.log.land.length === 1, "it lands once");
  b.w.fling(150, now, true);
  ok(b.log.nudges === 0, "stirring by itself, it tells nobody to push harder");
  run(b.w, 3);
  b.w.fling(150, now);
  ok(b.log.nudges === 1, "a real nudge does");
  run(b.w, 3);

  // its own little turns (it comes over turning as the game opens) never play somebody's turn, however few pegs hold it
  let played = 0;
  for (const n of [2, 3, 10])
    for (const v of [150, 330, 900]) {
      const q = make();
      q.w.setRing(ringOf(Array(n).fill(1)), 0);
      q.w.fling(v, now, true);
      const spun = q.w.spinning;
      run(q.w, 9);
      if (spun || q.log.spins || q.log.land.length || q.log.nudges) played++;
    }
  ok(!played, "the wheel's own little turns decide nothing, on two slices as on ten");

  // another wheel goes on in the middle of a spin
  const e = make();
  let cut = 0;
  e.w.cue.cut = () => cut++;
  e.w.setRing(ringOf([1, 1, 1, 1]), 0);
  const calm = cut;
  e.w.fling(1300, now);
  run(e.w, 0.5);
  e.w.setRing(ringOf([1, 1, 1]), 0);
  run(e.w, 7);
  ok(calm === 0 && cut === 1 && e.log.land.length === 0, "a wheel changed mid-spin says so, once, and lands nowhere");

  // another phone's spin, from the table, half a second late: it lands where theirs does, at the same moment
  const c = make();
  c.w.rest(100);
  const theirs = turn(ring, 87, 1250);
  c.w.play(87, 1250, now, 0.3);
  const from = now - 300;
  let at = 0;
  run(c.w, 7, () => (at ||= c.log.land.length ? now : 0));
  ok(c.log.own === 0 && c.log.land[0] === theirs.index && Math.abs(c.w.turned - theirs.to) < 1e-9 && Math.abs(at - from - theirs.time * 1000) < 34, "a spin from the table lands where and when theirs does");

  // turning over, and reduced motion
  for (const still of [false, true]) {
    const d = make(still);
    let mid = 0;
    d.w.flip(() => (mid++, d.w.setRing(ringOf([1, 1, 1]), 0)), now);
    ok(mid === 0, "turning over never happens inside the call");
    run(d.w, 1);
    ok(mid === 1 && d.log.flipped === 1 && d.w.ring.wide.length === 3 && !d.w.flipping, `the disc turns over once${still ? " (reduced motion)" : ""}`);
    const go = d.w.fling(1200, now);
    run(d.w, still ? 0.7 : go.time + 0.3);
    ok(d.log.land.join() === String(go.index) && d.w.turned === go.to && (!still || d.w.frame(now).near === 0), `and lands${still ? " at once, with the eye staying where it is" : ""}`);
  }
}

/* ---------- 3. at an online table ---------- */
{
  type V = Extract<GameView, { id: "wheel" }>;
  let clock = 1_700_000_000_000;
  const table = (n: number) => {
    const eng = new RoomEngine(freshRoom("WHEE", clock), { now: () => clock, rand } as never);
    const events: RoomEvent[] = [];
    for (let i = 0; i < n; i++) eng.hello(`p${i}`, `P${i}`, i === 0);
    const act = (pid: string, a: Action) => {
      eng.act(pid, a);
      events.push(...eng.flush().events);
    };
    const wait = (ms: number) => {
      clock += ms;
      eng.due();
      events.push(...eng.flush().events);
    };
    const g = (pid: string, x: string, more: Record<string, unknown> = {}) => act(pid, { a: "g", g: { x, ...more } });
    act("p0", { a: "start", game: "wheel" });
    return { eng, act, g, wait, events, v: () => eng.view("p1" in eng ? "p1" : "p0").game as V, pens: () => events.filter((e) => e.k === "penalty") as Extract<RoomEvent, { k: "penalty" }>[] };
  };

  const t = table(4);
  const ring = ringOf(t.v().slices.map(widthOf));
  let agree = 0;
  for (let i = 0; i < 40; i++) {
    const who = t.v().turn;
    const from = rand() * 5000 - 2500;
    const speed = (rand() < 0.5 ? 1 : -1) * (900 + 700 * rand());
    t.g(who, "spin", { from, speed });
    const v = t.v();
    const mine = turn(ring, from, speed);
    const theirs = v.spin && turn(ring, v.spin.from, v.spin.speed);
    // (the server keeps the angle within one turn of the disc: the same place)
    if (v.phase === "spinning" && v.result === mine.index && theirs && theirs.index === mine.index && Math.abs(near(theirs.to - mine.to)) < 1e-6 && Math.abs(v.revealAt - clock - mine.time * 1000) < 1e-3) agree++;
    t.g("p0", "skip", { at: `spinning:${who}` });
    t.wait(mine.time * 1000 + SHOW + 5);
    const now = t.v();
    if (now.phase === "pick") t.g(who, "pick", { target: who === "p1" ? "p2" : "p1" });
    if (now.phase === "prompt") t.g(who, "done");
    if (t.v().phase === "result") t.g(who, "next");
  }
  ok(agree === 40, `the server and the phones work out the same landing (${agree} of 40)`);

  const who = t.v().turn;
  t.g(who, "spin", { from: 0, speed: 120 });
  ok(t.v().phase === "spin", "a nudge is not a spin");
  t.g(who === "p1" ? "p2" : "p1", "spin", { from: 0, speed: 1200 });
  ok(t.v().phase === "spin", "nor is someone else's");
  t.g(who, "spin", { from: 0, speed: "fast" });
  ok(t.v().phase === "spin" || t.v().phase === "spinning", "a speed that isn't one breaks nothing");

  // the turn moves on by itself once the penalty has been seen; a tap makes it sooner, and only once
  const s = table(3);
  const force = (x: ReturnType<typeof table>, id: string) => {
    const at = x.v().slices.findIndex((y) => y.id === id);
    x.act(x.v().turn, { a: "spin", scope: "wheel", index: at, delta: 900, duration: 2 });
    ok(x.v().result === at && !!x.v().spin, `an older page's spin lands where it says (${id})`);
    x.wait(x.v().revealAt - clock + SHOW + 5);
  };
  force(s, "sip");
  ok(s.v().phase === "result" && s.pens().length === 1, "a sip: the penalty is out");
  s.wait(4600);
  ok(s.v().phase === "spin" && s.v().turn === "p1", "and then it's the next one's turn, without a tap");
  force(s, "sip");
  s.g("p1", "next");
  ok(s.v().turn === "p2", "a tap makes it sooner");
  s.wait(4600);
  ok(s.v().turn === "p2" && s.v().phase === "spin", "and the timer left over doesn't skip anyone");
  force(s, "again");
  ok(s.v().phase === "spin" && s.v().turn === "p2" && s.v().again, "再转一次: the same one, once more");

  // 让命运来挑: the names, a second spin, and the one it stops on drinks
  force(s, "pick");
  ok(s.v().phase === "pick", "指定一人喝 asks who");
  s.g("p2", "fate");
  const f = s.v().fate;
  ok(s.v().phase === "fate" && !!f && f.list.join() === "p0,p1" && f.at === clock + TURN_OVER, "the disc turns over to the others' names");
  if (f) {
    const go = turn(ringOf([1, 1]), 0, f.speed);
    const before = s.pens().length;
    s.wait(TURN_OVER + go.time * 1000 + SHOW + 5);
    const p = s.pens().slice(-1)[0];
    ok(s.pens().length === before + 1 && p.who.join() === f.list[go.index] && s.v().phase === "result", `and the one it stops on drinks (${p?.who.join()})`);
  }
  s.wait(4600);

  // 谁来做 · 再转一次点名: the spinner spins what, a second spin picks who
  s.g("p1", "who", { who: "fate" });
  ok(s.v().who === "self", "only the host changes who does it");
  s.g("p0", "who", { who: "fate" });
  force(s, "dare");
  const d = s.v().fate;
  ok(s.v().phase === "fate" && d?.list.length === 3 && d.why === "doer", "a dare: everyone's names come up");
  if (d) {
    const go = turn(ringOf([1, 1, 1]), 0, d.speed);
    s.wait(TURN_OVER + go.time * 1000 + SHOW + 5);
    const doer = s.v().doer ?? s.v().turn;
    ok(s.v().phase === "prompt" && !!s.v().prompt && doer === d.list[go.index], `the card is for the one it stopped on (${doer})`);
    s.g(doer, "pass");
    ok(s.pens().slice(-1)[0].who.join() === doer && s.v().phase === "result", "who can pass it, and pays");
  }

  // someone leaves on their turn: the next one round, not the first seat
  const l = table(4);
  l.g("p0", "skip", { at: "spin:p0" });
  l.g("p0", "skip", { at: "spin:p1" });
  ok(l.v().turn === "p2", "p2 is up");
  l.act("p2", { a: "leave" } as Action);
  ok(l.v().turn === "p3", `p2 leaves: p3 is next (${l.v().turn})`);

  // widths go to the table, and nothing else does
  l.g("p0", "slices", { slices: [{ id: "sip", kind: "drink", label: { zh: "喝一口", en: "A sip" }, w: WIDTHS.big }, { id: "own-sing-1", kind: "custom", label: { zh: "唱", en: "Sing" }, w: 99 }] });
  ok(l.v().slices.length === 2 && l.v().slices[0].w === WIDTHS.big && l.v().slices[1].w === undefined, "a slice can be wide or narrow, not anything");
}

/* ---------- tonight's luck ---------- */
{
  const play = (list: string[], custom = false) => {
    let luck = NO_LUCK;
    const said: string[] = [];
    for (const id of list) {
      const r = withLuck(luck, "阿明", DEFAULT_SLICES.find((x) => x.id === id)!, custom);
      luck = r.luck;
      said.push(r.line ? `${r.line.zh}|${r.line.en}` : "");
    }
    return said;
  };
  ok(play(["safe", "sip", "safe", "safe", "safe"]).join() === ",,,今晚第 3 次免罪了|Safe number 3 tonight,今晚第 4 次免罪了|Safe number 4 tonight", "the third 免罪 of the night is worth a line");
  ok(play(["sip", "full", "pick", "two", "sip"])[3].startsWith("连着第 3 把喝") && play(["sip", "full", "pick", "two", "sip"])[4].startsWith("连着第 4 把喝"), "so is a third drink in a row; handing one out doesn't break it");
  ok(play(["sip", "sip", "again", "dare", "sip", "sip"]).every((x) => !x), "a dare does");
  ok(play(["all", "all"])[0].startsWith("今晚第一次全桌喝") && !play(["all", "all"])[1], "the first round for the whole table, and only the first");
  ok([...play(["sip", "sip", "sip", "all"], true)].every((x) => !/喝|drink|round/i.test(x)), "a table with its own penalty is never told it drinks");
}

/* ---------- 4. a wheel as a link ---------- */
{
  for (const p of [...PRESETS, ...SEASONS]) {
    const back = readWheel(packWheel(p.name.zh, p.slices));
    ok(
      back?.name === p.name.zh && back.slices.length === p.slices.length && back.slices.every((x, i) => x.kind === p.slices[i].kind && x.label.zh === p.slices[i].label.zh && x.label.en === p.slices[i].label.en && toyOf(x) === toyOf(p.slices[i])),
      `${p.id} goes through a link and back`,
    );
    ok(p.slices.length >= 8 && p.slices.length <= SLICES_MAX && p.slices.every((x) => Array.from(x.label.zh).length <= 7 && x.label.en.length <= 22), `${p.id}: the words fit their slices`);
    ok(p.slices.some((x) => x.kind === "safe") && presetOf(p.slices)?.id === p.id, `${p.id}: has its 免罪, and is itself`);
  }
  const out = (y: number, m: number, d: number) => seasonWheels(new Date(y, m - 1, d)).map((p) => p.id).join();
  ok(out(2026, 12, 14) === "" && out(2026, 12, 21) === "xmas,nye" && out(2026, 12, 26) === "xmas,nye" && out(2026, 12, 27) === "nye" && out(2027, 1, 1) === "nye" && out(2027, 1, 2) === "", "the Christmas and New Year's Eve wheels come and go on their days");
  ok(out(2027, 1, 20) === "cny" && out(2027, 2, 20) === "cny" && out(2027, 2, 21) === "", "so does 过年's");
  const own: Slice[] = [{ ...DEFAULT_SLICES[0], w: WIDTHS.small }, { ...DEFAULT_SLICES[1], label: { zh: "喝一杯啤酒", en: "喝一杯啤酒" } }, ownSlice("dance", { zh: "跳舞", en: "跳舞" }, WIDTHS.big)];
  const back = readWheel(packWheel("我们的", own))!;
  ok(back.slices[0].w === WIDTHS.small && back.slices[0].kind === "drink" && back.slices[0].label.en === DEFAULT_SLICES[0].label.en, "a built-in slice keeps its words, its effect and its width");
  ok(back.slices[1].id === "full" && back.slices[1].kind === "drink" && back.slices[1].label.zh === "喝一杯啤酒", "a reworded one its effect and its new words");
  ok(toyOf(back.slices[2]) === "dance" && back.slices[2].kind === "custom" && back.slices[2].w === WIDTHS.big, "one of the table's own its toy and its width");
  ok(!isSame(own, back.slices.slice(0, 2)) && isSame(own.slice(0, 2), back.slices.slice(0, 2)), "and two wheels are the same only when every slice is");

  const long = "一二三四五六七八九十一二三四五六七八";
  const full = Array.from({ length: 20 }, () => ownSlice("star", { zh: long, en: long + "x" }, WIDTHS.big));
  const url = new URL(wheelLink(long, full, "friend"));
  const c = url.searchParams.get("c")!;
  const big = readWheel(c)!;
  ok(/^[A-Za-z0-9_-]{1,1600}$/.test(c), `the longest wheel's link is one the page takes (${c.length})`);
  ok(big.slices.length === SLICES_MAX && Array.from(big.name).length === NAME_MAX && Array.from(big.slices[0].label.zh).length === LABEL_MAX, "too many slices and too long words are cut");

  const pack = (x: unknown) => Buffer.from(JSON.stringify(x)).toString("base64url");
  for (const [what, code] of [
    ["not base64", "%%%"],
    ["not a wheel", pack({ a: 1 })],
    ["another version", pack([2, "x", [["sip"], ["full"]]])],
    ["one slice", pack([1, "x", [["sip"]]])],
    ["no words", pack([1, "x", [["own-star", ""], ["own-star", "   "]]])],
    ["nonsense rows", pack([1, "x", [1, null, {}, "sip"]])],
  ] as const)
    ok(readWheel(code) === null, `a link that is ${what} is no wheel`);
  const odd = readWheel(pack([1, "a\u0000b\nc", [["safe", "<b>免罪</b>", "x", 40], ["truth"], ["__proto__", "hi"], ["own-bomb", "‮abc"]]]))!;
  ok(odd.name === "a b c" && odd.slices[0].w === undefined && odd.slices[0].kind === "safe" && odd.slices[2].kind === "custom" && odd.slices[2].id.startsWith("own-star") && odd.slices[3].label.zh === "abc", "odd words and widths come out plain");
  ok(OWN_TOYS.every((toy) => toyOf(ownSlice(toy, { zh: "x", en: "x" })) === toy && ownSlice(toy, { zh: "x", en: "x" }).id.length <= 16), "every toy a slice can have is in its id, and the id fits the table's 16");

  const old: Slice[] = [{ id: "task-impersonate", kind: "custom", label: { zh: "模仿一个人", en: "Impersonate" } }, { id: "task-sing", kind: "custom", label: { zh: "唱两句", en: "唱两句" } }];
  ok(refresh(old)[0].label.en === "Mimic someone" && refresh(old)[1].label.zh === "唱两句", "a wheel kept from before gets today's English, and keeps the table's own words");
}

console.log(failed ? `\n${failed} failed` : "\nall ok");
process.exit(failed ? 1 : 0);
