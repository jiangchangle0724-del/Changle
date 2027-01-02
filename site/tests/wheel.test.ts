/*
 * 命运转盘 (src/shared/wheelSpin.ts, src/shared/engine/games/wheel.ts, src/games/wheel/presets.ts).
 * Run with `npx tsx tests/wheel.test.ts`
 *  1. The disc: where slices of any widths are, and which one is under the flapper.
 *  2. The physics: a fling always ends, on the slice it says; the same fling is the same landing; every
 *     slice comes up as often as it is wide; a good fling lasts a good while and no fling lasts for ever.
 *     The wheel's own clock: the hand, the eye, one landing a spin, turning over, reduced motion.
 *  3. The rooms server and the phones work out the same landing; a nudge is no spin; a phone on an
 *     older page still lands where it says; the turn moves on by itself; a second spin picks someone.
 *     大家来写: every phone puts its slices on, nobody hears whose is whose until one lands.
 *     Tonight's luck says so when somebody is on a streak, and nothing the rest of the time.
 *     被抽中几次: every landing counts for whom it came down on, and only for them; 结束 and the ways back.
 *     掉线: a phone that has dropped keeps its turn, the wheel turns for it, and it comes up twice as often.
 *  4. A wheel sent as a link or in a picture's code comes back as it was, the code has few enough dots to scan,
 *     the links people already have still open, and one somebody made up can't do harm.
 */
import jsQR from "jsqr";
import QRCode from "qrcode";
import { cameDown, fallsOn, hitsOf, landed, namesNext, wentRound, type Hads } from "../src/data/wheelNight";
import { existsSync } from "node:fs";
import { BUILT_IN, cutLabel, eachOf, IDEAS, LABEL_WIDE, NO_LUCK, ours, playSlice, sliceLabel, widthOf, WIDTHS, withLuck, wheelOf, WRITTEN, type Slice } from "../src/data/wheel";
import { FORFEITS, GROWN, howTo, payOn, playOf, PLAYS, RULES_MAX, type Pay } from "../src/data/wheelPlays";
import { deal, readyOf, refresh, swap, THINGS, wasReady } from "../src/data/wheelReady";
import { durationOf } from "../src/lib/duration";
import { NEAR_R, Wheel } from "../src/games/wheel/engine";
import { along, towardWords, wordsAt, type Spot } from "../src/games/wheel/face";
import { KNOWN, packWheel, PLAYED, readWheel, wheelLink } from "../src/games/wheel/code";
import { OWN_TOYS, toyFor, toyOf } from "../src/games/wheel/looks";
import { toyPic } from "../src/games/wheel/pictures";
import { isSame, NAME_MAX, ownSlice, presetOf, PRESETS, SEASONS, seasonWheels, SLICES_MAX } from "../src/games/wheel/presets";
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

/** A plain wheel of ten, always the same one (经典 as it was until 2027-01-01): what is tested below is where it stops and what that does. */
const TEN: Slice[] = ["sip", "full", "pick", "neighbors", "all", "safe", "truth", "dare", "two", "again"].map(ours);

/* ---------- 1. the disc ---------- */
for (const sizes of [[1, 1], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [1.7, 0.55, 1, 1], Array.from({ length: 12 }, (_, i) => [0.55, 1, 1.7][i % 3])]) {
  const ring = ringOf(sizes);
  ok(Math.abs(ring.wide.reduce((a, b) => a + b, 0) - 360) < 1e-9, `${sizes.length} slices fill the disc`);
  ok(ring.mid.every((m, i) => under(ring, -m) === i && under(ring, -m + 720) === i), `${sizes.length} slices: each one's middle at the top is that slice`);
  ok(ring.peg.every((p, i) => under(ring, -p + 0.01) === i && under(ring, -p - 0.01) === (i + 1) % sizes.length), `${sizes.length} slices: a peg stands between one and the next`);
}

/* ---------- 2. the physics ---------- */
{
  const ring = ringOf(TEN.map(() => 1));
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
  ok(TEN.every((_, i) => turn(ring, 0, speedTo(ring, 0, i, rand)).index === i), "speedTo finds a fling for every slice");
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
  const ring = ringOf(TEN.map(() => 1));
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
    g("p0", "slices", { slices: TEN });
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

/* ---------- 掉线: no way out ---------- */
{
  type V = Extract<GameView, { id: "wheel" }>;
  let clock = 1_800_000_000_000;
  const table = (n: number) => {
    const eng = new RoomEngine(freshRoom("DROP", clock), { now: () => clock, rand } as never);
    const events: RoomEvent[] = [];
    for (let i = 0; i < n; i++) eng.hello(`p${i}`, `P${i}`, i === 0);
    const keep = () => events.push(...eng.flush().events);
    const act = (pid: string, a: Action) => (eng.act(pid, a), keep());
    const g = (pid: string, x: string, more: Record<string, unknown> = {}) => act(pid, { a: "g", g: { x, ...more } });
    const on = (pid: string, here: boolean) => (eng.setOnline(pid, here), keep());
    const wait = (ms: number) => ((clock += ms), eng.due(), keep());
    act("p0", { a: "start", game: "wheel" });
    g("p0", "slices", { slices: TEN });
    const v = (pid = "p0") => eng.view(pid).game as V;
    /** one turn from its beginning to the next one's, whoever spins it; whose it was */
    const play = () => {
      const was = v();
      const here = () => eng.d.seats.find((s) => s.id === was.turn)!.on;
      const spin = () => here() && g(was.turn, "spin", { from: 0, speed: 900 + 700 * rand() });
      spin();
      for (let k = 0; k < 200 && v().turn === was.turn; k++) {
        if (v().again && v().phase === "spin") spin();
        else if (v().phase === "prompt") g("p0", "done");
        else if (v().phase === "pick" && here()) g(was.turn, "pick", { target: eng.d.seats.find((s) => s.id !== was.turn)!.id });
        wait(1000);
      }
      return { who: was.turn, extra: !!was.extra };
    };
    return { eng, act, g, on, wait, events, v, play, pens: () => events.filter((e) => e.k === "penalty") as Extract<RoomEvent, { k: "penalty" }>[] };
  };

  // their turn comes as anybody's does, and the wheel turns for them by itself
  const t = table(4);
  t.on("p1", false);
  t.g("p0", "skip", { at: "spin:p0" });
  ok(t.v().turn === "p1" && t.v().phase === "spin", "a phone has dropped: its turn comes all the same");
  t.wait(2000);
  ok(t.v().phase === "spin", "a moment for everyone to read whose it is");
  t.wait(700);
  ok(t.v().phase === "spinning" && !!t.v().spin && t.v().result === turn(ringOf(t.v().slices.map(widthOf)), t.v().spin!.from, t.v().spin!.speed).index, "and the wheel turns for them, to where every screen sees it stop");
  ok(!t.v().had?.p1?.far, "nobody's hand was on it: it's no best spin of theirs");
  t.wait(t.v().revealAt - clock + SHOW + 5);
  ok(t.v().phase !== "spinning" && t.v().turn === "p1", "what it says is theirs");

  // back before it turns: it's in their own hands again
  const b = table(4);
  b.on("p1", false);
  b.g("p0", "skip", { at: "spin:p0" });
  b.wait(1500);
  b.on("p1", true);
  b.wait(60_000);
  ok(b.v().turn === "p1" && b.v().phase === "spin", "their phone is back in time: the wheel waits for their own hand");
  b.on("p1", false);
  b.wait(5000);
  ok(b.v().phase === "spin", "dropped in the middle of their turn: a little longer, it may be back");
  b.on("p2", false);
  b.on("p2", true);
  b.wait(2500);
  ok(b.v().phase === "spinning", "and then the wheel turns; others coming and going change nothing about it");

  // nobody's phone is here: nothing goes on by itself, and nothing is lost
  const n = table(3);
  for (const p of ["p0", "p1", "p2"]) n.on(p, false);
  n.wait(600_000);
  ok(n.v().phase === "spin" && n.v().turn === "p0", "nobody here: the wheel stands still");
  n.on("p2", true);
  n.wait(2700);
  ok(n.v().phase === "spinning", "the first one back sees it turn for the one whose turn it is");

  // twice the turns of everybody else, in the long run, and never two in a row
  for (const [people, gone] of [[3, 1], [5, 1], [6, 2], [10, 3], [20, 5]] as const) {
    const x = table(people);
    for (let i = 1; i <= gone; i++) x.on(`p${i * 2}`, false);
    const away = new Set(Array.from({ length: gone }, (_, i) => `p${(i + 1) * 2}`));
    const had: Record<string, number> = {};
    let twice = 0;
    let extras = 0;
    let last = "";
    for (let i = 0; i < people * 60; i++) {
      const { who, extra } = x.play();
      had[who] = (had[who] ?? 0) + 1;
      if (who === last) twice++;
      if (extra && !away.has(who)) extras++;
      last = who;
    }
    const mean = (list: string[]) => list.reduce((a, id) => a + (had[id] ?? 0), 0) / list.length;
    const all = Array.from({ length: people }, (_, i) => `p${i}`);
    const ratio = mean(all.filter((id) => away.has(id))) / mean(all.filter((id) => !away.has(id)));
    ok(ratio > 1.75 && ratio < 2.25, `${people} at the table, ${gone} dropped: they get ${ratio.toFixed(2)} turns for everybody else's one`);
    ok(twice === 0 && extras === 0, `... never two in a row (${twice}), and nobody who is here gets an extra one (${extras})`);
    const here = all.filter((id) => !away.has(id)).map((id) => had[id] ?? 0);
    ok(Math.max(...here) - Math.min(...here) <= 1, `... and the others still take turns as they sit (${Math.min(...here)} to ${Math.max(...here)})`);
  }
  const two = table(2);
  two.on("p1", false);
  const seq = Array.from({ length: 8 }, () => two.play().who).join();
  ok(seq === "p0,p1,p0,p1,p0,p1,p0,p1", `two at the table: turn about, as ever (${seq})`);

  // the names' side: theirs is twice as wide, and comes up twice as often
  const f = table(4);
  f.g("p0", "who", { who: "fate" });
  f.on("p3", false);
  const named: Record<string, number> = {};
  for (let i = 0; i < 1500; i++) {
    const at = f.v().slices.findIndex((y) => y.id === "sip");
    const who = f.v().turn;
    if (who === "p3") {
      f.g("p0", "skip", { at: "spin:p3" });
      continue;
    }
    f.act(who, { a: "spin", scope: "wheel", index: at, delta: 900, duration: 2 });
    f.wait(f.v().revealAt - clock + SHOW + 5);
    const fate = f.v().fate!;
    if (i === 0) ok(fate.wide?.join() === "1,1,1,2", `the names: whoever has dropped has twice the room (${fate.wide?.join()})`);
    const go = turn(ringOf(fate.wide ?? fate.list.map(() => 1)), 0, fate.speed);
    f.wait(TURN_OVER + go.time * 1000 + SHOW + 5);
    const hit = f.pens().at(-1)!.who[0];
    if (hit !== fate.list[go.index]) ok(false, "every screen sees the same name come up");
    named[hit] = (named[hit] ?? 0) + 1;
    f.g("p0", "next");
  }
  const sum = Object.values(named).reduce((a, b2) => a + b2, 0);
  ok(Math.abs((named.p3 ?? 0) / sum - 0.4) < 0.05 && ["p0", "p1", "p2"].every((p) => Math.abs((named[p] ?? 0) / sum - 0.2) < 0.045), `a second spin picks them twice as often (${JSON.stringify(named)})`);
  f.on("p3", true);
  f.g("p0", "who", { who: "fate" });
  while (f.v().turn === "p3" || f.v().phase !== "spin") (f.g("p0", "skip", { at: `${f.v().phase}:${f.v().turn}` }), f.wait(10));
  f.act(f.v().turn, { a: "spin", scope: "wheel", index: f.v().slices.findIndex((y) => y.id === "sip"), delta: 900, duration: 2 });
  f.wait(f.v().revealAt - clock + SHOW + 5);
  ok(f.v().phase === "fate" && !f.v().fate!.wide, "back again: as much room as everybody else");

  // what needs a hand or a word: 指定一人喝 is fate's to pick, a card the host's to close
  const c = table(4);
  const stop = (x: ReturnType<typeof table>, id: string) => {
    x.act("p0", { a: "spin", scope: "wheel", index: x.v().slices.findIndex((y) => y.id === id), delta: 900, duration: 2 });
    x.wait(x.v().revealAt - clock + SHOW + 5);
  };
  c.on("p1", false);
  c.g("p0", "skip", { at: "spin:p0" });
  stop(c, "pick");
  ok(c.v().phase === "pick", "指定一人喝, and they aren't here to say who");
  c.wait(2700);
  ok(c.v().phase === "fate" && c.v().fate?.why === "pick" && c.v().fate?.list.join() === "p0,p2,p3", "fate picks for them");
  const d = table(3);
  d.on("p1", false);
  d.g("p0", "skip", { at: "spin:p0" });
  stop(d, "dare");
  d.wait(120_000);
  ok(d.v().phase === "prompt", "a dare waits for the people at the table");
  d.g("p2", "pass");
  ok(d.v().phase === "prompt", "not for just anybody's tap");
  d.g("p0", "pass");
  ok(d.v().phase === "result" && d.pens().at(-1)?.who.join() === "p1", "the host says they'd rather pay, and it's theirs");
  const e = table(3);
  e.g("p0", "skip", { at: "spin:p0" });
  stop(e, "dare");
  const before = e.pens().length;
  e.g("p0", "pass");
  ok(e.pens().length === before, "of somebody who is here only their own phone says that");

  // the one the round goes on after leaves during somebody's extra turn: it goes on after them
  const l = table(6);
  l.on("p4", false);
  const cutNow = () => (l.eng.d.game!.s as { cut?: string }).cut ?? "";
  for (let i = 0; i < 400 && !(l.v().extra && cutNow() !== "p0"); i++) l.play();
  const cut = cutNow();
  ok(l.v().turn === "p4" && !!cut, `an extra turn for p4, in the middle of the round (after ${cut})`);
  const order = l.eng.d.seats.map((s) => s.id);
  const then = order[(order.indexOf(cut) + 1) % order.length];
  l.act(cut, { a: "leave" } as Action);
  ok(l.v().turn === "p4", "somebody else leaves: p4's turn goes on");
  l.play();
  ok(l.v().turn === then && !l.v().extra, `${cut} leaves meanwhile: the round goes on with ${then} (${l.v().turn})`);
}

/* ---------- 大家来写: everyone puts a slice on the wheel from their own phone ---------- */
{
  type V = Extract<GameView, { id: "wheel" }>;
  let clock = 1_800_000_000_000;
  const table = (n: number) => {
    const eng = new RoomEngine(freshRoom("WRIT", clock), { now: () => clock, rand } as never);
    const events: RoomEvent[] = [];
    const flush = () => void events.push(...eng.flush().events);
    for (let i = 0; i < n; i++) eng.hello(`p${i}`, `P${i}`, i === 0);
    const act = (pid: string, a: Action) => (eng.act(pid, a), flush());
    const wait = (ms: number) => ((clock += ms), eng.due(), flush());
    const g = (pid: string, x: string, more: Record<string, unknown> = {}) => act(pid, { a: "g", g: { x, ...more } });
    act("p0", { a: "start", game: "wheel" });
    g("p0", "slices", { slices: TEN });
    const v = (pid = "p0") => eng.view(pid).game as V;
    /** it stops on slice `at`, and what that means begins */
    const force = (at: number) => {
      act(v().turn, { a: "spin", scope: "wheel", index: at, delta: 900, duration: 2 });
      wait(v().revealAt - clock + SHOW + 1005);
    };
    return { eng, act, g, wait, force, v, events, pens: () => events.filter((e) => e.k === "penalty") as Extract<RoomEvent, { k: "penalty" }>[] };
  };
  const say = (zh: string, toy = "star") => ({ id: `own-${toy}`, label: { zh, en: zh } });
  const names = (v: V) => v.slices.map((x) => x.label.zh);

  const many = [1, 2, 3, 4, 5, 6, 9, 15, 20];
  ok(many.map((n) => eachOf(n)).join() === "4,4,3,3,3,2,2,1,1" && many.slice(1).every((n) => n * eachOf(n) >= 8 && n * eachOf(n) < WRITTEN.most), "few people put in more each: eight slices or more either way, and room for the way out");
  ok(many.map((n) => eachOf(n, "one")).join() === "3,3,2,2,2,1,1,1,1", "fewer where one phone goes round and everybody waits");
  ok(cutLabel("一二三四五六七八九十一二三四五六七八") === "一二三四五六七八九十一二三四五六" && cutLabel("Bark at the person across from you all night") === "Bark at the person across from" && cutLabel("  ") === "", "a slice's words: 16 characters, or 30 letters");
  ok(IDEAS.every((x) => cutLabel(x.label.zh) === x.label.zh && cutLabel(x.label.en) === x.label.en && OWN_TOYS.includes(x.toy)) && new Set(IDEAS.map((x) => x.label.zh)).size === IDEAS.length, `every ready-made thing to do fits a slice, and none is there twice (${IDEAS.length})`);

  const t = table(4);
  t.g("p1", "write");
  ok(t.v().phase === "spin", "only the host asks everyone");
  t.g("p0", "write");
  ok(t.v().phase === "write" && t.v().write?.each === 3 && Object.values(t.v().write!.in).join() === "0,0,0,0", "the host does: four people, three each");
  t.g("p1", "put", { slices: [say("学猫叫", "animal"), { id: "all" }, { id: "g-seven", label: { zh: "数八" } }, say("多出来的")] });
  ok(t.v().write!.in.p1 === 3 && t.v().write!.mine.length === 0, "everyone sees how many are in, not what they say");
  ok(t.v().write!.taken.join() === "全桌喝,数七" && t.v("p1").write!.taken.length === 0, "a ready-made one that is in isn't offered to the others again; somebody's own words aren't told");
  ok(t.v("p1").write!.mine.map((x) => x.label.zh).join() === "学猫叫,全桌喝,数七" && t.v("p1").write!.mine.map((x) => x.kind).join() === "custom,drink,game", "a phone sees its own; one of the wheel's own slices, and a game, stay what they are");
  t.g("p1", "put", { slices: [say("学狗叫"), { id: "all" }, { id: "g-seven" }] });
  ok(t.v("p1").write!.mine[0].label.zh === "学狗叫", "and can change its mind");
  t.g("p2", "put", { slices: [{ id: "own-bomb", label: { zh: "  fuck\u200b 这个\n转盘  " } }, { label: 5 }, null] });
  ok(t.v("p2").write!.mine.length === 1 && t.v("p2").write!.mine[0].id === "own-star" && t.v("p2").write!.mine[0].label.zh === "**** 这个 转盘", `the worst words are starred out, on one line (${t.v("p2").write!.mine[0].label.zh})`);
  t.g("p0", "skip", { at: "write:p0" });
  t.act("p0", { a: "spin", scope: "wheel", index: 1, delta: 900, duration: 2 });
  ok(t.v().phase === "write", "nobody spins or is skipped meanwhile");
  t.g("p0", "put", { slices: [say("一"), say("二"), say("七")] });
  t.g("p3", "put", { slices: [say("三"), say("四"), say("八")] });
  t.wait(2000);
  ok(t.v().phase === "write", "p2 has put in one of three: the table waits");
  t.g("p2", "put", { slices: [say("五"), say("六"), say("九")] });
  t.wait(500);
  ok(t.v().phase === "write", "all in: a breath to see it");
  t.wait(1000);
  const v = t.v();
  ok(v.phase === "spin" && v.turn === "p0" && v.wrote === 1 && !v.write && names(v).slice().sort().join() === ["学狗叫", "全桌喝", "数七", "一", "二", "三", "四", "五", "六", "七", "八", "九", "免罪"].sort().join(), `then the disc turns over: theirs, and one way out (${names(v).join(" ")})`);
  ok(new Set(v.slices.filter((x) => x.kind === "custom").map((x) => x.id)).size === 10 && v.slices.every((x) => x.id.length <= 16) && !JSON.stringify(t.v("p2")).includes('"pid"') && v.by === null, "nothing says whose is whose");

  // somebody's own words land: whose they are, and that one may be changed
  const at = names(v).indexOf("三");
  t.force(at);
  ok(t.v().by === "p3" && t.pens().at(-1)!.say!.zh === "三" && t.pens().at(-1)!.note!.zh === "P3 塞的", `it lands: the stamp says whose it was (${t.pens().at(-1)!.note?.zh})`);
  ok(t.v("p3").due === "hit" && !t.v("p0").due && !t.v("p1").due, "and only they may put a new one in");
  t.g("p1", "put", { slices: [say("不该有")] });
  t.g("p3", "put", { slices: [say("新的", "sing")] });
  ok(names(t.v())[at] === "三" && !t.v("p3").due, "it waits for the turn to be over");
  t.wait(4600);
  ok(t.v().phase === "spin" && t.v().turn === "p1" && names(t.v())[at] === "新的" && t.v().slices[at].id.startsWith("own-sing") && t.v().slices.length === 13 && !names(t.v()).includes("不该有"), "then it's on the wheel, in the same place");
  t.force(names(t.v()).indexOf("学狗叫"));
  ok(t.pens().at(-1)!.who.join() === "p1" && t.pens().at(-1)!.note!.zh === "自己塞的，自己来", "their own words, on their own turn");
  t.wait(4600);

  // somebody sits down late, and adds theirs
  t.eng.hello("p9", "P9", false);
  ok(t.v("p9").due === "late", "a latecomer may add one");
  t.g("p9", "put", { slices: [{ id: "neighbors" }] });
  t.force(names(t.v()).indexOf("免罪"));
  ok(t.v().by === null, "the way out is nobody's");
  t.wait(4600);
  ok(t.v().slices.length === 14 && t.v().slices[13].id === "neighbors" && t.v("p9").due === null, "it's one more slice from the next turn on");
  t.g("p0", "slices", { slices: [{ id: "sip", kind: "drink", label: { zh: "喝一口", en: "A sip" } }, { id: "safe", kind: "safe", label: { zh: "免罪", en: "Safe" } }] });
  ok(t.v().wrote === 0 && !t.v("p1").due && !t.v("p9").due, "another wheel on: it isn't the table's any more");

  // tonight so far, for the picture: what came up most, and whose it was once it has come up on this wheel
  const n = table(3);
  ok(n.v().night!.spins === 0 && n.v().night!.top === null, "nothing has come up yet");
  n.force(0);
  n.wait(4600);
  n.force(1);
  n.wait(4600);
  ok(n.v().night!.spins === 2 && n.v().night!.top === null, "once each is no most");
  n.force(1);
  n.wait(4600);
  ok(n.v().night!.top?.i === 1 && n.v().night!.top.n === 2 && !("by" in n.v().night!.top!), "twice is, and one of ours is nobody's");
  n.force(9);
  ok(n.v().night!.spins === 3, "再转一次 is no spin of its own");
  n.force(5);
  n.wait(4600);
  n.g("p0", "write");
  for (const p of ["p0", "p1", "p2"]) n.g(p, "put", { slices: [say(`${p}的`), p === "p1" ? { id: "full" } : say(`${p}又`), say(`${p}再`)] });
  n.wait(1400);
  const full = names(n.v()).indexOf("喝一杯");
  ok(n.v().night!.top?.i === full && !("by" in n.v().night!.top!), "it came up on the wheel before this one: who put it on this one stays a secret");
  for (let k = 0; k < 2; k++) {
    n.force(names(n.v()).indexOf("p2的"));
    n.wait(4600);
  }
  ok(n.v().night!.top?.i === names(n.v()).indexOf("p2的") && n.v().night!.top!.n === 2 && n.v("p1").night!.top!.by === "p2", "as often as one of ours: the table's own words, and whose they are");
  n.g("p2", "put", { slices: [say("constructor")] });
  n.force(names(n.v()).indexOf("免罪"));
  n.wait(4600);
  n.force(names(n.v()).indexOf("constructor"));
  ok(n.v().night!.top!.n === 2 && !JSON.stringify(n.v().night).includes("function"), "whatever somebody writes counts as itself");
  n.g("p0", "slices", { slices: Array.from({ length: 25 }, (_, i) => ({ id: "own-star", kind: "custom", label: { zh: `第${i}`, en: `No. ${i}` } })) });
  ok(n.v().slices.length === 21, "a friend's wheel of twenty-one goes on whole");

  // the host doesn't wait; phones that went away aren't waited for; whoever's turn it was leaves
  const w = table(3);
  w.g("p0", "write");
  w.g("p0", "up");
  ok(w.v().phase === "write", "with nothing in there is nothing to turn over");
  w.g("p1", "put", { slices: [say("唱一句歌")] });
  w.g("p0", "up");
  ok(w.v().phase === "spin" && w.v().slices.length === WRITTEN.least && new Set(names(w.v())).size === WRITTEN.least && names(w.v()).includes("免罪") && ["game", "rule", "custom"].every((k) => w.v().slices.some((x) => x.kind === k)), `the host doesn't wait: what's in, the way out, and some of ours to play and to do (${names(w.v()).join(" ")})`);
  w.g("p0", "write");
  for (const p of ["p0", "p1"]) w.g(p, "put", { slices: [say(`${p}a`), say(`${p}b`), say(`${p}c`)] });
  w.wait(3000);
  ok(w.v().phase === "write", "p2 hasn't");
  w.eng.setOnline("p2", false);
  w.wait(1400);
  ok(w.v().phase === "spin" && w.v().wrote === 2, "p2's phone goes dark: the other two don't wait for it");
  w.g("p0", "write");
  w.g("p0", "write", { on: false });
  ok(w.v().phase === "spin" && w.v().wrote === 2 && names(w.v()).includes("p0a"), "called off: the wheel that was on stays");
  w.g("p0", "write");
  w.act("p0", { a: "leave" } as Action);
  ok(w.v("p1").phase === "write" && w.v("p1").turn === "p1", "the one whose turn it was leaves: the writing goes on");
  w.act("p2", { a: "leave" } as Action);
  ok(w.v("p1").phase === "spin", "one person left: nothing to write together");
  w.g("p1", "write");
  ok(w.v("p1").phase === "spin", "nor to begin");

  const big = table(20);
  big.g("p0", "write");
  for (let i = 0; i < 20; i++) big.g(`p${i}`, "put", { slices: [say(`第${i}个`)] });
  big.wait(1400);
  ok(big.v().slices.length === 21, "twenty people: twenty slices and the way out");

  // the table's own penalty: no slice tells anyone to drink
  const dry = table(2);
  dry.act("p0", { a: "penalty", text: "做五个深蹲" } as Action);
  dry.g("p0", "write");
  dry.g("p0", "put", { slices: [{ id: "sip" }, say("甲"), say("乙"), say("己")] });
  dry.g("p1", "put", { slices: [say("丙"), say("丁"), say("戊"), say("庚")] });
  dry.wait(1400);
  dry.force(dry.v().slices.findIndex((x) => x.id === "sip"));
  ok(!/喝/.test(JSON.stringify(dry.pens().at(-1)!.note)), "a table with a penalty of its own is told nothing about drinking");
}

/* ---------- tonight's luck ---------- */
{
  const play = (list: string[], custom = false) => {
    let luck = NO_LUCK;
    const said: string[] = [];
    for (const id of list) {
      const r = withLuck(luck, "阿明", ours(id), custom);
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

/* ---------- 小游戏, 立规矩 (src/data/wheelPlays.ts), and the wheels they are on (src/data/wheelReady.ts) ---------- */
{
  const wide = (text: string) => Array.from(text).length;
  const pays: Pay[] = ["sip", "penalty", ...FORFEITS.map((_, i) => i)];
  const said = PLAYS.flatMap((p) => pays.map((pay) => ({ p, pay, t: howTo(p, "Kevin", pay) })));
  ok(new Set(PLAYS.map((p) => p.id)).size === PLAYS.length && new Set(PLAYS.map((p) => p.label.zh)).size === PLAYS.length && PLAYS.every((p) => p.id.startsWith(p.kind === "game" ? "g-" : "r-") && p.id.length <= 16 && playOf(p.id) === p), `${PLAYS.length} games and rules, each one once`);
  ok(PLAYS.every((p) => wide(p.label.zh) <= 6 && p.label.en.length <= 20 && cutLabel(p.label.en) === p.label.en), "their names fit a slice");
  const open = said.filter(({ t }) => /[{}]|undefined|NaN/.test(t.zh + t.en));
  ok(!open.length, `no gap is left open in what they say ${open.slice(0, 2).map((x) => x.p.id)}`);
  ok(said.every(({ p, pay, t }) => /喝一口|受罚/.test(t.zh) === (typeof pay !== "number") && /takes? (a sip|the penalty)/.test(t.en) === (typeof pay !== "number") && (p.kind !== "rule" || (t.zh.endsWith("管到 Kevin 下次转。") && t.en.endsWith("It holds until Kevin spins again.")))), "both languages say what it costs, and a rule how long it holds");
  ok(said.filter((x) => x.pay === 0).every(({ t }) => !/喝|酒|drink|sip|beer|wine/i.test(t.zh + t.en)), "nothing else in them is about drinking");
  const late = said.filter((x) => x.pay === "sip" && (wide(x.t.zh) > 84 || x.t.en.length > 260));
  ok(!late.length, `short enough to read out ${late.map((x) => `${x.p.id} ${wide(x.t.zh)}/${x.t.en.length}`)}`);
  ok(said.every(({ p, t }) => durationOf(t) === ({ "g-three": 5, "g-mime": 30 }[p.id] ?? null)), "a countdown under the two that run against the clock, and under no other");
  ok(said.every(({ t }) => !/[“”’]|\.{4}|。。|\s{2}|[，。：；！？、「」] | [，。：；！？、「」]|[\u4e00-\u9fff]Kevin|Kevin[\u4e00-\u9fff]/.test(t.en + "|" + t.zh.replace(/……/g, ""))), "plain marks only, and a name in Latin letters stands off the Chinese round it");
  ok(howTo(playOf("g-squat")!, "小美", "sip").zh.startsWith("每人当一种菜。小美先蹲，"), "one in Chinese doesn't");
  const files = [...PLAYS.map((p) => toyPic(p.toy)), ...OWN_TOYS.map((x) => toyPic(x)), ...BUILT_IN.flatMap((x) => [toyPic(toyOf(x)), toyPic(toyOf(x, true))])].filter((f) => !existsSync(`public${f}`));
  ok(!files.length, `every slice has its picture ${files}`);
  ok(payOn(TEN, false, rand) === "sip" && payOn(TEN, true, rand) === "penalty" && typeof payOn([ours("truth"), playSlice(PLAYS[0])], false, rand) === "number", "it costs a sip, or the table's own penalty; with no drink on the wheel a little thing to do");

  // the ready-made wheels: sixteen up, and what waits behind them
  const keyOf = (x: Slice) => (x.kind === "custom" ? x.label.zh : x.id);
  for (const p of [...PRESETS, ...SEASONS]) {
    const words = p.slices.filter((x) => x.kind !== "drink" && x.kind !== "truth" && x.kind !== "dare").map(keyOf);
    ok(new Set(words).size === words.length && p.slices.filter((x) => x.id === "safe").length === 1 && p.slices.filter((x) => x.id === "again").length === 1 && p.slices.filter((x) => x.kind === "rule").length <= 2, `${p.id}: one 免罪, one 再转一次, nothing to play or to do twice`);
    ok(p.slices.every((x, i) => keyOf(x) !== keyOf(p.slices[(i + 1) % p.slices.length]) && !(x.kind === p.slices[(i + 1) % p.slices.length].kind && (x.kind === "truth" || x.kind === "dare"))), `${p.id}: no two alike side by side`);
    const behind = new Set(Object.values(p.more).flatMap((l) => l!.map(keyOf)));
    const fixed = p.slices.filter((x) => !p.more[x.kind]).map(keyOf);
    ok(behind.size + fixed.length >= (p.id === "show" ? 50 : 60), `${p.id}: ${behind.size + fixed.length} different things can come up on it`);
    ok(Object.entries(p.more).every(([kind, l]) => l!.every((x) => x.kind === kind)) && ["drink", "safe", "truth", "dare", "again"].every((k) => !(k in p.more)), `${p.id}: a game makes room for a game, and what does something by itself stays`);
    const night = deal(p.id, rand);
    ok(night.length === 16 && night.every((x, i) => x.kind === p.slices[i].kind && (!!p.more[x.kind] || keyOf(x) === keyOf(p.slices[i]))) && new Set(night.filter((x) => p.more[x.kind]).map(keyOf)).size === night.filter((x) => p.more[x.kind]).length, `${p.id}: another night, other games in the same places`);
  }
  ok(PRESETS.filter((p) => p.id !== "heavy").concat(SEASONS).every((p) => !p.slices.some((x) => x.id === "g-single") && !p.more.game!.some((x) => x.id === "g-single")), "单身的 is only on the wheel a family isn't shown");
  ok(!readyOf("sober")!.slices.some((x) => x.kind === "drink") && ["ice", "show"].every((id) => !readyOf(id)!.slices.some((x) => x.kind === "drink")), "no drink on the wheels that say so");
  {
    let on = deal("games", rand);
    let seen: string[] = [];
    const up = new Set(on.map(keyOf));
    let bad = 0;
    for (let k = 0; k < 400; k++) {
      const i = Math.floor(rand() * 16);
      const next = swap("games", on, i, seen, rand);
      if (on[i].kind !== "game" && on[i].kind !== "rule") {
        if (next) bad++;
        continue;
      }
      if (!next || next.slices[i].kind !== on[i].kind || keyOf(next.slices[i]) === keyOf(on[i]) || on.some((x) => keyOf(x) === keyOf(next.slices[i])) || next.slices.some((x, j) => j !== i && x !== on[j])) bad++;
      // (everything of its kind is up once before anything comes back)
      const kin = readyOf("games")!.more[on[i].kind]!;
      if (next && up.has(keyOf(next.slices[i])) && kin.some((x) => !up.has(keyOf(x)))) bad++;
      if (next) (on = next.slices), (seen = next.seen), up.add(keyOf(next.slices[i]));
    }
    ok(bad === 0 && up.size === PLAYS.length - 1 + 3, `four hundred spins on 小游戏: always something fresh in its place, all ${up.size - 3} of them before any comes back (${bad} went wrong)`);
  }
  ok(wasReady(TEN) === "classic" && wasReady([...TEN].reverse()) === null && wasReady(TEN.map((x, i) => (i ? x : { ...x, w: WIDTHS.big }))) === null && wasReady(PRESETS[0].slices) === null, "a phone that kept one of the old ready-made wheels gets today's; one that somebody has changed stays theirs");
  const mix = wheelOf([{ slice: ours("sip"), by: "a" }], (l) => l);
  ok(mix.slices.length === WRITTEN.least && mix.by.filter((x) => x === "a").length === 1 && mix.slices.filter((x) => x.kind === "rule").length <= 2 && mix.slices.filter((x) => x.kind === "game").length >= 4, "a thin wheel is filled up with things to play and to do");
  const thin = Array.from({ length: 300 }, () => wheelOf([{ slice: ours("sip"), by: "a" }], (l) => l.map((x) => ({ x, r: rand() })).sort((p, q) => p.r - q.r).map(({ x }) => x)));
  ok(new Set(thin.flatMap((w) => w.slices.map((x) => x.id))).size > 40 && thin.every((w) => w.slices.every((x) => !GROWN.includes(x.id))), "...with others every time, and never with the one for grown-ups");

  // the same at an online table
  type V = Extract<GameView, { id: "wheel" }>;
  let clock = 1_950_000_000_000;
  const table = (n: number, up: string[], more: Record<string, unknown> = {}, custom = "") => {
    const eng = new RoomEngine(freshRoom("PLAY", clock), { now: () => clock, rand } as never);
    const events: RoomEvent[] = [];
    const keep = () => void events.push(...eng.flush().events);
    for (let i = 0; i < n; i++) eng.hello(`p${i}`, `P${i}`, i === 0);
    const act = (pid: string, a: Action) => (eng.act(pid, a), keep());
    const g = (pid: string, x: string, o: Record<string, unknown> = {}) => act(pid, { a: "g", g: { x, ...o } });
    const wait = (ms: number) => ((clock += ms), eng.due(), keep());
    act("p0", { a: "start", game: "wheel" });
    if (custom) act("p0", { a: "penalty", text: custom } as Action);
    if (up.length) g("p0", "slices", { slices: up.map((id) => (playOf(id) ? { id, kind: "game", label: { zh: "别的字", en: "other" } } : ours(id))), ...more });
    const v = (pid = "p0") => eng.view(pid).game as V;
    const force = (id: string) => {
      act(v().turn, { a: "spin", scope: "wheel", index: v().slices.findIndex((x) => x.id === id), delta: 900, duration: 2 });
      wait(v().revealAt - clock + SHOW + 5);
    };
    return { eng, act, g, wait, force, v, pens: () => events.filter((e) => e.k === "penalty") as Extract<RoomEvent, { k: "penalty" }>[], hits: () => Array.from({ length: n }, (_, i) => hitsOf(v().had?.[`p${i}`])).join("") };
  };
  const a = table(4, []);
  ok(a.v().ready === "classic" && a.v().slices.length === 16 && a.v().slices.map((x) => x.kind).join() === PRESETS[0].slices.map((x) => x.kind).join(), "a table starts with 经典, sixteen slices on it");

  // a game that catches one: whoever it is says so, and that's the end of it
  const up = ["sip", "g-seven", "g-never", "r-me", "r-king", "r-no", "again", "safe"];
  const t = table(4, up, { ready: "classic" });
  ok(t.v().slices[1].label.zh === "数七" && t.v().slices[3].kind === "rule", "a game says what it is, whatever a phone calls it");
  t.force("g-seven");
  ok(t.v().phase === "prompt" && t.v().promptKind === "game" && t.v().prompt!.zh === howTo(playOf("g-seven")!, "P0", "sip").zh && t.v().play?.id === "g-seven" && t.hits() === "0000", "数七: how it goes is on every phone, and nobody has lost yet");
  t.wait(300_000);
  ok(t.v().phase === "prompt", "the table plays as long as it likes");
  t.g("p2", "in");
  ok(t.v().phase === "result" && t.pens().at(-1)!.who.join() === "p2" && t.pens().at(-1)!.kind === "sip" && t.pens().at(-1)!.note!.zh === "数七" && t.hits() === "0010", "it caught p2, who says so: a sip, and it counts");
  t.wait(4600);
  ok(t.v().phase === "spin" && t.v().turn === "p1" && t.v().news === 1 && t.v().slices[1].kind === "game" && t.v().slices[1].id !== "g-seven" && t.v().slices.every((x, i) => i === 1 || x.id === up[i]), `and a fresh one is in its place for the next turn (${t.v().slices[1].label.zh})`);
  // one that catches some: everybody for themselves, whoever spun ends it
  t.force("g-never");
  t.g("p3", "in");
  t.g("p0", "in");
  t.g("p0", "in", { on: false });
  t.g("p2", "in");
  ok(t.v().phase === "prompt" && t.v().play!.in.join() === "p3,p2", "我从来没有: one after another says so, and can take it back");
  t.g("p3", "lost", { who: ["p2"] });
  ok(t.v().phase === "prompt", "only whoever spun, or the host, says it's over");
  t.g("p1", "lost", { who: ["p2", "p3", "p3", "nobody"] });
  ok(t.v().phase === "result" && t.pens().at(-1)!.who.join() === "p2,p3" && t.hits() === "0021", "p1 does: those two");
  t.wait(4600);
  // a rule holds till its owner spins again
  const n = t.pens().length;
  t.force("r-me"); // p2's
  ok(t.v().phase === "prompt" && t.v().promptKind === "rule" && t.v().rules!.map((r) => `${r.id}:${r.who}`).join() === "r-me:p2" && t.pens().length === n, "不许说「我」: it holds from now on");
  t.wait(11_100);
  ok(t.v().phase === "spin" && t.v().turn === "p3" && t.v().rules!.length === 1, "the next turn comes by itself");
  t.g("p0", "broke", { rule: "r-me", who: "p1" });
  t.g("p2", "broke", { rule: "r-me", who: "p1" });
  ok(t.pens().length === n + 1 && t.pens().at(-1)!.who.join() === "p1" && t.pens().at(-1)!.note!.zh === "不许说「我」" && t.v().phase === "spin" && t.v().turn === "p3" && t.hits() === "0121", "p1 says 我: whoever hears it taps it, once for one slip, and the turn goes on");
  t.wait(3000);
  t.g("p0", "broke", { rule: "r-king", who: "p1" });
  ok(t.pens().length === n + 1, "a rule that doesn't hold can't be broken");
  const r = t.v().slices.findIndex((x) => x.id === "r-me");
  ok(r < 0, "a rule that has come up makes room for another one too");
  t.force("r-king"); // p3's
  t.g("p3", "done");
  t.wait(1000);
  t.force("r-no"); // p0's
  ok(t.v().rules!.length === RULES_MAX && t.v().rules!.map((x) => x.id).join() === "r-king,r-no", "a third rule: the oldest one goes");
  t.g("p0", "done");
  t.wait(1000);
  ok(t.v().turn === "p1", "p1 is up");
  for (const who of ["p1", "p2"]) (ok(t.v().turn === who && t.v().rules!.length === 2, `${who}: both hold`), t.force("sip"), t.wait(4600));
  ok(t.v().turn === "p3" && t.v().rules!.map((x) => x.id).join() === "r-no", "p3 spins again: theirs is over");
  t.act("p0", { a: "leave" } as Action);
  ok(t.v("p1").rules!.length === 0, "p0 leaves, and takes theirs along");

  // nobody lost; whoever spun has dropped; a wheel with no drink on it; a table with a penalty of its own
  const q = table(3, ["sip", "g-seven", "g-never", "safe"]);
  q.force("g-seven");
  q.g("p0", "lost", { who: [] });
  q.wait(1000);
  ok(q.pens().length === 0 && q.v().phase === "spin" && q.v().turn === "p1" && q.v().slices[1].id === "g-seven" && q.v().news === null, "nobody lost: on to the next; a wheel of somebody's own keeps what is on it");
  q.force("g-never");
  q.eng.setOnline("p1", false);
  q.g("p2", "lost", { who: ["p0"] });
  ok(q.v().phase === "result" && q.pens().at(-1)!.who.join() === "p0", "whoever spun has dropped: anybody can say how it ended");
  const s = table(3, ["truth", "g-seven", "g-never", "safe"]);
  s.force("g-seven");
  const pay = s.v().play!.pay;
  ok(typeof pay === "number" && !/喝|受罚/.test(s.v().prompt!.zh), `no drink on the wheel: ${s.v().prompt!.zh}`);
  s.g("p1", "in");
  ok(s.pens().at(-1)!.say!.zh === FORFEITS[pay as number].say.zh && s.v().had!.p1.did === 1, "the stamp says what to do, and it counts as something done");
  s.wait(4600);
  s.force("truth");
  s.g("p1", "pass");
  ok(s.v().phase === "result" && FORFEITS.some((x) => x.say.zh === s.pens().at(-1)!.say?.zh), "and passing a card there is no drink either");
  const c = table(3, ["sip", "g-never", "r-no", "safe"], {}, "做五个深蹲");
  c.force("g-never");
  ok(/受罚/.test(c.v().prompt!.zh) && !/喝/.test(c.v().prompt!.zh), "a table with a penalty of its own pays that");
  c.g("p0", "lost", { who: ["p0", "p1", "p2"] });
  ok(c.pens().at(-1)!.kind === "everyone" && c.hits() === "111", "all of them at once is the whole table");

  // 命运点名, 下家, 上家
  const f = table(4, ["fate", "next", "prev", "safe"]);
  f.force("next");
  ok(f.pens().at(-1)!.who.join() === "p1" && sliceLabel(ours("next"), true).zh === "下家罚", "下家喝: whoever spins next");
  f.wait(4600);
  f.force("prev");
  ok(f.v().turn === "p1" && f.pens().at(-1)!.who.join() === "p0", "上家喝: whoever spun before");
  f.wait(4600);
  f.eng.setOnline("p3", false);
  f.force("fate");
  const names = f.v().fate!;
  ok(f.v().phase === "fate" && names.why === "pick" && names.list.join() === "p0,p1,p2,p3" && names.wide?.join() === "1,1,1,2", "命运点名: everybody's name comes up, whoever spun too, and the one who has dropped twice as wide");
  f.wait(TURN_OVER + turn(ringOf(names.wide!), 0, names.speed).time * 1000 + SHOW + 5);
  ok(f.v().phase === "result" && f.pens().at(-1)!.who.join() === names.list[turn(ringOf(names.wide!), 0, names.speed).index], "and the one it stops on drinks");
}

/* ---------- 被抽中几次, and 结束 (src/data/wheelNight.ts) ---------- */
{
  const slice = ours;
  const own: Slice = { id: "own-sing-1", kind: "custom", label: { zh: "唱", en: "Sing" } };
  const four = ["a", "b", "c", "d"];
  const on = (id: string, doer = "a", ids = four) => fallsOn(slice(id), doer, ids)?.join("") ?? "?";
  ok([on("sip"), on("two"), on("full"), on("truth"), on("dare"), on("all"), on("neighbors"), on("neighbors", "c"), on("pick"), on("safe"), on("again")].join() === "a,a,a,a,a,abcd,db,bd,?,,", "whom each slice comes down on, at a table of four");
  ok(fallsOn(own, "b", four)?.join("") === "b" && on("neighbors", "a", ["a", "b"]) === "b" && on("pick", "a", ["a", "b"]) === "b" && on("neighbors", "a", ["a"]) === "a" && on("pick", "a", ["a"]) === "a" && on("all", "a", ["a"]) === "a", "with two it can only be the other one; alone it's theirs");
  ok([on("next"), on("prev"), on("next", "d"), on("prev", "b"), on("fate"), on("next", "a", ["a", "b"]), on("prev", "a", ["a", "b"]), on("next", "a", ["a"]), on("fate", "a", ["a"])].join() === "b,d,a,a,?,b,b,a,a", "下家, 上家: whoever spins next, and whoever spun before; 命运点名: the wheel has to say who");
  ok(["sip", "neighbors", "truth", "next", "prev"].every((id) => namesNext(slice(id), 3)) && !["safe", "again", "all", "pick", "fate"].some((id) => namesNext(slice(id), 3)) && !namesNext(slice("sip"), 1), "a second spin says who only where one person does it");
  ok(PLAYS.every((p) => fallsOn(p, "a", four)?.length === 0 && !namesNext(p, 3)), "a game is the whole table's: nobody has lost it yet");
  let had: Hads = {};
  had = landed(had, { slice: slice("neighbors"), doer: "a", who: ["d", "b"], author: "c" });
  had = landed(had, { slice: slice("safe"), doer: "b", who: [] });
  had = landed(had, { slice: own, doer: "c", who: ["c"], author: "c" });
  had = cameDown(landed(had, { slice: slice("pick"), doer: "a", who: [] }), ["b"], slice("pick"));
  had = wentRound(wentRound(had, "a", -1500), "a", 700);
  ok(JSON.stringify(had) === JSON.stringify({ d: { drink: 1 }, b: { drink: 2, safe: 1 }, c: { put: 1, did: 1 }, a: { far: 4.1 } }) && four.map((x) => hitsOf(had[x])).join() === "0,2,1,1", `it counts for them and nobody else, whose slice it was, and the best spin (${JSON.stringify(had)})`);

  // the same at an online table
  type V = Extract<GameView, { id: "wheel" }>;
  let clock = 1_900_000_000_000;
  const eng = new RoomEngine(freshRoom("ENDS", clock), { now: () => clock, rand } as never);
  for (let i = 0; i < 4; i++) eng.hello(`p${i}`, `P${i}`, i === 0);
  const act = (pid: string, x: string, more: Record<string, unknown> = {}) => (eng.act(pid, { a: "g", g: { x, ...more } }), void eng.flush());
  const wait = (ms: number) => ((clock += ms), eng.due(), void eng.flush());
  eng.act("p0", { a: "start", game: "wheel" });
  act("p0", "slices", { slices: TEN });
  const v = (pid = "p1") => eng.view(pid).game as V;
  const force = (id: string) => {
    eng.act(v().turn, { a: "spin", scope: "wheel", index: v().slices.findIndex((x) => x.id === id), delta: 900, duration: 2 });
    wait(v().revealAt - clock + SHOW + 20);
  };
  const hits = () => ["p0", "p1", "p2", "p3"].map((id) => hitsOf(v().had?.[id])).join("");
  act("p0", "finish");
  ok(v().phase === "spin", "nothing to sum up before the first spin");
  force("sip"); // p0's
  const h1 = hits();
  wait(4600);
  force("neighbors"); // p1's: p0 and p2
  const h2 = hits();
  wait(4600);
  force("pick"); // p2 points at p3
  const h3 = hits();
  act("p2", "pick", { target: "p3" });
  const h4 = hits();
  wait(4600);
  force("all"); // p3's
  ok([h1, h2, h3, h4, hits()].join() === "1000,2010,2010,2011,3122" && v().had!.p3.all === 1, `each number goes up as it comes down on them: ${[h1, h2, h3, h4, hits()].join(" ")}`);
  ok((v().had!.p0.far ?? 0) > 0 && v().night!.spins === 4, "and how far the best spins went");
  act("p1", "finish");
  ok(v().phase === "result", "only the host ends it");
  const at = clock;
  act("p0", "finish");
  ok(v().phase === "end" && v().over?.at === at && v().over!.ms > 15_000 && v().over!.ms < 40_000 && v().turn === "p0" && v().result === null && hits() === "3122", `结束: the summary, on every screen from the same moment (${v().over?.ms} ms of play)`);
  act("p0", "skip");
  act("p0", "reset");
  act("p0", "slices", { slices: TEN });
  eng.act("p0", { a: "spin", scope: "wheel", index: 1, delta: 900, duration: 2 });
  wait(9000);
  ok(v().phase === "end", "nothing else happens meanwhile");
  eng.act("p0", { a: "leave" } as Action);
  eng.flush();
  ok(v().phase === "end" && v().turn === "p1" && !v().had?.p0, "somebody leaves: the summary stays, without them");
  const host = eng.view("p1").host;
  act("p2", host === "p2" ? "nothing" : "back");
  ok(v().phase === "end", "only the host goes on");
  act(host, "back");
  ok(v().phase === "spin" && v().over === null && v().turn === "p1" && hitsOf(v().had?.p2) === 2, "接着转: the numbers are still there");
  force("sip");
  act(host, "finish");
  ok(v().over!.ms < 60_000, "the time it stood still doesn't count");
  act(host, "again");
  ok(v().phase === "spin" && v().night!.spins === 0 && Object.keys(v().had ?? {}).length === 0 && v().slices.length === TEN.length, "再来一局: the same wheel, everybody at none");
}

/* ---------- 4. a wheel as a link, and as a code to scan ---------- */
{
  /** how many dots across its code is */
  const dots = (link: string) => QRCode.create(link, { errorCorrectionLevel: "M" }).modules.size;
  for (const p of [...PRESETS, ...SEASONS]) {
    const later = swap(p.id, p.slices, p.slices.findIndex((x) => x.kind === "game"), [], rand)!.slices;
    for (const scan of [false, true]) {
      const back = readWheel(packWheel(p.name.zh, p.slices, "zh", scan))!;
      ok(isSame(back.slices, p.slices) && back.ready === p.id, `${p.id} goes through ${scan ? "a code" : "a link"} and is itself again`);
      ok(readWheel(packWheel(p.name.zh, later, "zh", scan, p.id))!.ready === p.id, "... also once something on it has been swapped");
      const own = readWheel(packWheel(p.name.zh, later, "zh", scan))!;
      ok(!own.ready && own.slices.every((x, i) => x.kind === later[i].kind && x.label.zh === later[i].label.zh && x.label.en === later[i].label.en && toyOf(x) === toyOf(later[i])), "... and as a wheel of somebody's own, slice by slice");
      if (scan) ok(dots(wheelLink(p.name.zh, later, "poster", "zh")) <= 49, `... which is a small code too (${dots(wheelLink(p.name.zh, later, "poster", "zh"))} across)`);
    }
    ok(p.slices.length === 16 && p.slices.length <= SLICES_MAX && p.slices.every((x) => Array.from(x.label.zh).length <= 7 && x.label.en.length <= 22), `${p.id}: the words fit their slices`);
    ok(p.slices.some((x) => x.kind === "safe") && presetOf(p.slices)?.id === p.id, `${p.id}: has its 免罪, and is itself`);
  }
  ok(dots(wheelLink("", PRESETS[0].slices, "qr", "zh")) <= 37, "a ready-made wheel is a small code");
  const out = (y: number, m: number, d: number) => seasonWheels(new Date(y, m - 1, d)).map((p) => p.id).join();
  ok(out(2026, 12, 14) === "" && out(2026, 12, 21) === "xmas,nye" && out(2026, 12, 26) === "xmas,nye" && out(2026, 12, 27) === "nye" && out(2027, 1, 1) === "nye" && out(2027, 1, 2) === "", "the Christmas and New Year's Eve wheels come and go on their days");
  ok(out(2027, 1, 20) === "cny" && out(2027, 2, 20) === "cny" && out(2027, 2, 21) === "", "so does 过年's");

  const own: Slice[] = [{ ...TEN[0], w: WIDTHS.small }, { ...TEN[1], label: { zh: "喝一杯啤酒", en: "喝一杯啤酒" } }, ownSlice("dance", { zh: "跳舞", en: "跳舞" }, WIDTHS.big)];
  for (const scan of [false, true]) {
    const back = readWheel(packWheel("我们的", own, "zh", scan))!;
    ok(back.name === "我们的" && back.slices[0].w === WIDTHS.small && back.slices[0].kind === "drink" && back.slices[0].label.en === TEN[0].label.en, "a built-in slice keeps its words, its effect and its width");
    ok(back.slices[1].id === "full" && back.slices[1].kind === "drink" && back.slices[1].label.zh === "喝一杯啤酒", "a reworded one its effect and its new words");
    ok(toyOf(back.slices[2]) === "dance" && back.slices[2].kind === "custom" && back.slices[2].w === WIDTHS.big, "one of the table's own its toy and its width");
    ok(!isSame(own, back.slices.slice(0, 2)) && isSame(own.slice(0, 2), back.slices.slice(0, 2)), "and two wheels are the same only when every slice is");
  }

  // a wheel eight people wrote: ours, ready-made ones and lines of their own, sixteen slices and all of them there
  const say = (zh: string, en = zh) => ownSlice(toyFor(zh), { zh, en });
  const typed = ["学老板开会", "给前任点赞", "说粤语点菜", "唱一句副歌", "夸左边三句", "拍丑照发群", "谁迟到谁喝", "交出遥控器"];
  const wrote = [...typed.map((x) => say(x)), ...IDEAS.slice(3, 9).map((x) => ownSlice(x.toy, x.label)), ours("safe"), ours("all")];
  const link = wheelLink("大家写的转盘", wrote, "poster", "zh");
  const got = readWheel(new URL(link).searchParams.get("c")!)!;
  ok(got.name === "大家写的转盘" && got.slices.length === 16 && got.slices.every((x, i) => x.kind === wrote[i].kind && x.label.zh === wrote[i].label.zh && x.label.en === wrote[i].label.en && toyOf(x) === toyOf(wrote[i])), "a wheel of sixteen, every slice in its own words and with its own toy");
  ok(/[?&]from=poster&c=\d+$/.test(link) && dots(link) <= 65, `its code has few enough dots to scan off a picture (${dots(link)} across)`);
  const scan = (text: string) => {
    const { size, data } = QRCode.create(text, { errorCorrectionLevel: "M" }).modules;
    const n = (size + 8) * 3;
    const px = new Uint8ClampedArray(n * n * 4).fill(255);
    for (let y = 0; y < size * 3; y++) for (let x = 0; x < size * 3; x++) if (data[Math.floor(y / 3) * size + Math.floor(x / 3)]) px.fill(0, ((y + 12) * n + x + 12) * 4, ((y + 12) * n + x + 12) * 4 + 3);
    return (jsQR as unknown as typeof import("jsqr").default)(px, n, n)?.data;
  };
  ok(scan(link) === link, "and a scanner reads the link back, figures and all");
  // an AI's, in two languages
  const made = ["寿星干一杯|Birthday star drinks", "唱句生日歌|Sing Happy Birthday", "说件寿星糗事|One funny star story", "夸寿星三句|Praise the star x3", "和寿星自拍|Selfie with the star", "带全场跳一段|Lead a group dance", "替寿星许愿|Make a wish for them", "给寿星捏肩|Rub the star's neck"].map((x) => say(...(x.split("|") as [string, string])));
  const two = readWheel(packWheel("寿星专场", made, "zh", true))!;
  ok(two.slices.every((x, i) => x.label.zh === made[i].label.zh && x.label.en === made[i].label.en), "one in two languages keeps both");
  ok(dots(wheelLink("寿星专场", made, "poster", "zh")) <= 77, `and still scans (${dots(wheelLink("寿星专场", made, "poster", "zh"))} across)`);

  const long = "一二三四五六七八九十一二三四五六七八";
  const full = Array.from({ length: 24 }, (_, i) => ownSlice("star", { zh: long, en: "A line as long as thirty letter" }, i % 2 ? WIDTHS.big : WIDTHS.small));
  for (const from of ["friend", "poster"] as const) {
    const c = new URL(wheelLink(long, full, from, "zh")).searchParams.get("c")!;
    const big = readWheel(c)!;
    ok(/^[A-Za-z0-9_-]{1,2400}$/.test(c), `the longest wheel's link is one the page takes (${from}, ${c.length})`);
    ok(big.slices.length === WRITTEN.most && Array.from(big.name).length === NAME_MAX && Array.from(big.slices[0].label.zh).length === LABEL_WIDE && big.slices[0].label.en === big.slices[0].label.zh, "too many slices and too long words are cut; too much for two languages, it speaks the phone's");
  }
  for (const n of [15, 16, 17, 21]) ok(readWheel(packWheel("", full.slice(0, n), "zh")!)?.slices.length === n, `${n} slices are ${n} slices again`);
  ok(readWheel(new URL(wheelLink("", full, "poster", "en")).searchParams.get("c")!)!.slices[0].label.zh.startsWith("A line as long"), "an English phone's in English");
  const odds = ["\u{1F600}笑", "a‮b", "Ça va?", "한국어 노래", "0123 + % \"", "「引号」（全角）"].map((x) => say(x));
  ok(readWheel(packWheel("\u{1F389}", odds, "zh", true))!.slices.map((x) => x.label.zh).join() === "\u{1F600}笑,a b,Ça va?,한국어 노래,0123 + % \",「引号」（全角）".replace("a b", readWheel(packWheel("", odds, "zh"))!.slices[1].label.zh), "any letters there are go through, and nothing invisible");

  // what the pictures out there were made with: these lists only grow at the end
  const FIRST =
    "唱一句歌|跳十秒舞|讲个冷笑话|模仿一个人|学动物叫|夸左边的人|和左边合影|深蹲十个|用方言说句话|讲件糗事|来段绕口令|走一圈猫步|全桌合唱|单脚站十秒|摆搞怪表情|学左边的人说话|学机器人走路|憋笑十秒|叫对面一声老板|一轮不许说「我」|学一个表情包|唱生日快乐歌|给大家倒一圈水|用屁股写名字|五个俯卧撑|大喊我最棒|假装接老板电话|学猫叫三声|说一个小秘密|和对面击掌|介绍右边的人|夸对面一句|说首本命歌|模仿在座一人|唱句圣诞歌|送左边一样东西|学圣诞老人笑|谢在座一个人|学麋鹿跑一圈|全桌合影|说出你的愿望|说句祝酒词|今年最糗的事|唱你的年度歌|明年想做的事|大喊十秒倒数|今年最后合影|说句吉祥话|发个小红包|学羊叫三声|学亲戚催婚|夸长辈一句|唱句过年的歌|拍张全家福|学春晚主持人";
  ok(KNOWN.join("|").startsWith(FIRST) && new Set(KNOWN).size === KNOWN.length && KNOWN.length <= 128, "the things to do in a code keep their numbers");
  ok(PLAYED.join(" ").startsWith("g-seven g-kinds g-frog g-chain g-melon g-back g-moves g-shop g-hotpot g-sing g-story g-whisper g-squat g-hands g-nose g-laugh g-freeze g-eyes g-palms g-opposite g-count g-catch g-fingers g-rps g-rpsall g-time g-likely g-have g-never g-lie g-bomb g-hide g-mime g-three g-battery g-screen g-unread g-steps g-match g-glasses g-black g-birthday g-late g-far g-single r-me r-no r-name r-tongue r-meow r-hush r-teeth r-left r-ask r-ghost r-king r-thumb r-own r-mate") && PLAYS.every((p) => PLAYED.includes(p.id)) && PLAYED.length <= 128, "so do the games and the rules: add new ones at the end of PLAYED in wheel/code.ts");
  const missing = [...THINGS.keys()].filter((x) => !KNOWN.includes(x));
  ok(!missing.length, `every thing to do of ours has a number: add new ones at the end of KNOWN in wheel/code.ts ${missing}`);

  // links from before 2026-12-23 are still in people's chats
  const pack = (x: unknown) => Buffer.from(JSON.stringify(x)).toString("base64url");
  const before = readWheel(pack([1, "老转盘", [["sip"], ["full", "喝一杯啤酒"], ["own-dance", "跳舞", "", 1.7], ["own-animal", "学猫叫三声", "Meow three times"]]]))!;
  ok(before.name === "老转盘" && before.slices.length === 4 && before.slices[1].kind === "drink" && before.slices[1].label.zh === "喝一杯啤酒" && before.slices[2].w === WIDTHS.big && toyOf(before.slices[3]) === "animal" && before.slices[3].label.en === "Meow three times", "a link the old way still opens");
  for (const [what, code] of [
    ["not base64", "%%%"],
    ["not a wheel", pack({ a: 1 })],
    ["another version", pack([2, "x", [["sip"], ["full"]]])],
    ["one slice", pack([1, "x", [["sip"]]])],
    ["no words", pack([1, "x", [["own-star", ""], ["own-star", "   "]]])],
    ["nonsense rows", pack([1, "x", [1, null, {}, "sip"]])],
    ["nothing", ""],
    ["a dash", "-"],
    ["a few figures", "1234567"],
    ["no code of ours", "-hello_world"],
    ["cut short", new URL(link).searchParams.get("c")!.slice(0, -7)],
    ["cut short, in letters", packWheel("大家写的转盘", wrote, "zh").slice(0, -4)],
  ] as const)
    ok(readWheel(code) === null, `a link that is ${what} is no wheel`);
  const odd = readWheel(pack([1, "a\u0000b\nc", [["safe", "<b>免罪</b>", "x", 40], ["truth"], ["__proto__", "hi"], ["own-bomb", "‮abc"]]]))!;
  ok(odd.name === "a b c" && odd.slices[0].w === undefined && odd.slices[0].kind === "safe" && odd.slices[2].kind === "custom" && odd.slices[2].id.startsWith("own-star") && odd.slices[3].label.zh === "abc", "odd words and widths come out plain");
  ok(OWN_TOYS.every((toy) => toyOf(ownSlice(toy, { zh: "x", en: "x" })) === toy && toyOf({ id: ownSlice(toy, { zh: "x", en: "x" }).id.slice(0, 16), kind: "custom" }) === toy), "every toy a slice can have is in its id, in the sixteen letters a table keeps of it");

  const old: Slice[] = [{ id: "task-impersonate", kind: "custom", label: { zh: "模仿一个人", en: "Impersonate" } }, { id: "task-sing", kind: "custom", label: { zh: "唱两句", en: "唱两句" } }];
  ok(refresh(old)[0].label.en === "Mimic someone" && refresh(old)[1].label.zh === "唱两句", "a wheel kept from before gets today's English, and keeps the table's own words");
}

console.log(failed ? `\n${failed} failed` : "\nall ok");
process.exit(failed ? 1 : 0);
