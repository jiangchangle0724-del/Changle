/*
 * 林波舞's measuring, in the small (src/party/sensors.ts, src/party/limbo/measure.ts). Run with
 * `npx tsx tests/limbo-measure.test.ts`.
 *  1. eulerOf gives upOf back, beta's half and all: a phone tipped forward past upright stays over 90.
 *  2. The 1€ smoother: a reading held still comes through as it is; a shake rides on it an eighth as
 *     big; a lean of 30° is there within half a second; the smoothed phone leans forward too.
 *  3. At the bar with a little give: reached at the bar, kept to two degrees back up, lost under that;
 *     a tilt the same, either side. The bar at 90 (the phone flat, where the reading stops) is reached
 *     when the gauge shows 90.
 *  4. The hold fills in the hold's time, drains twice as fast rather than emptying, never past 0 or 1.
 *  5. Standing straight: what a count-in's readings say someone reads standing (a steady stretch,
 *     the lowest of them, never one too far back to be standing), and the lean measured from there:
 *     up to 10° of standing lean is left alone, more than that counts as 10°, flat is still flat.
 *  6. Too far: 20° past the bar is the fall line, 350 ms past it is a fall, a swing past and back
 *     isn't, the warning starts 14° past, and a bar within 20° of flat has no line.
 *  7. The phone going onto the chest (the game counts in by itself): read, turned round, upright and
 *     still, from whole simulated turns of a phone; and not when it's only read, shown or carried. And
 *     whichever way up it lands there (or a little askew), standing straight reads straight.
 *  8. A bar two notches higher, for whoever wants one: a lean even for somebody whose chest slopes, the
 *     same judge at that angle, and at a table a body that is at its own angle is drawn at the table's bar.
 *  9. Who is asked after a game whether they want one: whoever was out early and sat through the rest.
 * 10. What the coach and the announcer say: every recording the game would ask the site for is there.
 */
import { existsSync } from "node:fs";
import { onSharedBar } from "../src/party/limbo/ease";
import { HYPE_LINES, hypeUrl } from "../src/party/limbo/hype";
import { atBar, atSide, followGapAfter, FALL_DEG, FALL_MS, FALL_WARN_DEG, fallLine, FLAT_REACH, hitAfter, holdAfter, HYST_DEG, leanFrom, nearFall, nearHit, pastAfter, riseFor, STAND_FREE, STAND_MOST, standingOf, standingWatch, chestWatch, handover, heldAt, underBar, WALK_GIVE, WALK_HIT_MS, WALK_WARN } from "../src/party/limbo/measure";
import { outEarly } from "../src/party/limbo/tally";
import { LINES, lineUrl, RECORDED, type Line } from "../src/party/limbo/voice";
import { EASE_FIRST, easedAngle, limboAngle } from "../src/shared/engine/games/limbo";
import { eulerOf, leanAndSide, leanOf, smoother, upOf, wayUp } from "../src/party/sensors";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const close = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;

// Moving-bar gap: time weighting rather than an average of tick values.
{
  let gap = { sum: 0, ms: 0 };
  gap = followGapAfter(gap, undefined, 70, 500);
  ok(gap.ms === 0 && gap.sum === 0, "no readings: no gap, rather than a lean of zero");
  gap = followGapAfter(gap, 68, 70, 30);
  gap = followGapAfter(gap, undefined, 75, 100);
  gap = followGapAfter(gap, 80, 76, 90);
  ok(gap.ms === 120 && close(gap.sum / gap.ms, 3.5), "uneven ticks: 2 degrees for 30 ms and 4 for 90 ms average 3.5, no-reading time skipped");
  gap = followGapAfter(gap, 0, 90, 0);
  ok(gap.ms === 120 && gap.sum === 420, "zero elapsed time adds no gap");
}

// 1. eulerOf is upOf backwards
{
  let worst = 0;
  for (let beta = -175; beta <= 175; beta += 5) {
    for (let gamma = -85; gamma <= 85; gamma += 5) {
      const e = eulerOf(upOf(beta, gamma));
      worst = Math.max(worst, Math.abs(e.beta - beta), Math.abs(e.gamma - gamma));
    }
  }
  ok(worst < 1e-6, `eulerOf(upOf(beta, gamma)) is beta and gamma again, beta from -175 to 175, gamma within ±85 (worst off ${worst.toExponential(1)}°)`);
  const up = eulerOf(upOf(90, 0));
  ok(close(up.beta, 90) && close(up.gamma, 0), "straight up: beta 90, gamma 0");
  ok(close(eulerOf(upOf(100, 0)).beta, 100), "tipped forward past upright: beta stays 100, so the lean reads 0, not 10");
}

// 2. the smoother
{
  const sm = smoother();
  let out = { beta: 0, gamma: 0 };
  for (let i = 0; i < 60; i++) out = sm(50, 0, i / 60);
  ok(close(out.beta, 50, 1e-9) && close(out.gamma, 0, 1e-9), "held still at beta 50: it reads 50 exactly");

  // a shake of ±2° at 8 a second on top of 40°, at 60 readings a second: what comes through
  const shaky = smoother();
  let lo = 90;
  let hi = 0;
  for (let i = 0; i < 240; i++) {
    const t = i / 60;
    const b = 40 + 2 * Math.sin(2 * Math.PI * 8 * t);
    const r = shaky(b, 0, t);
    if (t > 1) {
      lo = Math.min(lo, r.beta);
      hi = Math.max(hi, r.beta);
    }
  }
  const ride = (hi - lo) / 4;
  ok(ride < 0.25, `a ±2° shake at 8 a second comes through ${(ride * 100).toFixed(0)}% as big (under 25%)`);

  // a lean from upright to 30° back, as a step: how long until it reads within 1°
  const step = smoother();
  let at = -1;
  for (let i = 0; i < 120; i++) {
    const t = i / 60;
    const r = step(t < 0.5 ? 90 : 60, 0, t);
    if (t >= 0.5 && at < 0 && leanOf(r.beta) >= 29) at = t - 0.5;
  }
  ok(at >= 0 && at <= 0.5, `a lean to 30° reads 29° or more ${at >= 0 ? (at * 1000).toFixed(0) + " ms" : "never"} after it happens (within half a second)`);

  // the same step at the stand-in sensor's 20 readings a second (scripts/party_test.py)
  const slow = smoother();
  let at20 = -1;
  for (let i = 0; i < 60; i++) {
    const t = i / 20;
    const r = slow(t < 0.5 ? 90 : 60, 0, t);
    if (t >= 0.5 && at20 < 0 && leanOf(r.beta) >= 29) at20 = t - 0.5;
  }
  ok(at20 >= 0 && at20 <= 0.6, `and at 20 a second, ${at20 >= 0 ? (at20 * 1000).toFixed(0) + " ms" : "never"} after (within 0.6 s)`);

  // leaning forward smoothed stays a forward lean
  const fwd = smoother();
  let f = { beta: 0, gamma: 0 };
  for (let i = 0; i < 60; i++) f = fwd(100, 0, i / 60);
  ok(close(f.beta, 100, 1e-6) && leanOf(f.beta) === 0, "a forward lean (beta 100) smoothed is still beta 100: a lean of 0");

  // a sideways tilt near upright, where gamma itself jumps about, comes through steady
  const tilt = smoother();
  let g = { beta: 0, gamma: 0 };
  for (let i = 0; i < 60; i++) g = tilt(70, 20, i / 60);
  ok(close(g.beta, 70, 1e-6) && close(g.gamma, 20, 1e-6), "a tilt held at beta 70, gamma 20 reads just that");
}

// 3. at the bar, with give
{
  ok(!atBar(false, 29.9, 30) && atBar(false, 30, 30), "not at a 30° bar at 29.9°, at it at 30°");
  ok(atBar(true, 30 - HYST_DEG, 30) && !atBar(true, 30 - HYST_DEG - 0.1, 30), `once there, still there ${HYST_DEG}° back up, gone under that`);
  // the floor: a flat phone reads 90 at most, so the bar there counts from what the gauge rounds to 90
  ok(FLAT_REACH === 89.5 && !atBar(false, 89.4, 90) && atBar(false, 89.5, 90) && atBar(false, 90, 90), "the bar at 90: not at it at 89.4°, at it from 89.5° (the gauge reads 90°)");
  ok(atBar(true, 88, 90) && !atBar(true, 87.9, 90), "and kept to 88° like any other");
  ok(!atBar(false, 87.9, 88) && atBar(false, 88, 88) && !atBar(false, 84.9, 85), "the bars above it are reached at their own angle, as ever");
  ok(atSide(false, 0, 0) && atSide(true, -40, 0), "a bar that asks for no tilt is always satisfied");
  ok(!atSide(false, 14.9, 15) && atSide(false, 15, 15) && atSide(true, 13, 15) && !atSide(true, 12.9, 15), "tilt right 15: reached at 15, kept to 13, lost under that");
  ok(!atSide(false, -14.9, -15) && atSide(false, -15, -15) && atSide(true, -13, -15) && !atSide(true, -12.9, -15), "tilt left 15: the same the other way");
}

// 4. the hold fills and drains
{
  let h = 0;
  for (let i = 0; i < 24; i++) h = holdAfter(h, true, 50, 1200);
  ok(close(h, 1), "at the bar for 1.2 s at 20 readings a second: the hold is full");
  h = holdAfter(h, true, 50, 1200);
  ok(h === 1, "and stays at 1");
  let d = 0.5;
  d = holdAfter(d, false, 100, 1200);
  ok(close(d, 0.5 - 200 / 1200), "off the bar for 100 ms: the hold drains 200 ms' worth, not to nothing");
  let e = 0.1;
  for (let i = 0; i < 10; i++) e = holdAfter(e, false, 50, 1200);
  ok(e === 0, "and never below 0");
  // a dip of 150 ms in a 1.2 s hold costs 300 ms, not the 1.2 s it used to
  let f = 0;
  let ms = 0;
  while (f < 1 - 1e-9 && ms < 5000) {
    const at = !(ms >= 600 && ms < 750);
    f = holdAfter(f, at, 50, 1200);
    ms += 50;
  }
  ok(ms === 1200 + 150 + 300, `a 150 ms dip in the middle of a hold: through at ${ms} ms (1650)`);
}

// 5. standing straight
{
  // a count-in at 20 readings a second: `lean(ms)` is what the phone reads
  const countIn = (lean: (ms: number) => number, ms = 2500, bowed: (ms: number) => boolean = () => false) => {
    const w = standingWatch();
    let known: number | undefined;
    for (let t = 0; t <= ms; t += 50) {
      const steady = w.add(lean(t), 10_000 + t, bowed(t));
      if (steady !== null) known = standingOf(known, steady);
    }
    return known;
  };
  const still = countIn(() => 16);
  ok(still !== undefined && close(still, 16), "standing still at 16° through the count-in: that is what they read standing");
  ok(countIn((t) => 14 + Math.sin(t / 40)) !== undefined && Math.abs(countIn((t) => 14 + Math.sin(t / 40))! - 14) < 1, "a body's sway of a degree either way is still standing");
  ok(countIn((t) => 5 + t / 25) === undefined, "leaning steadily further back all the while (40° a second): never standing, nothing taken");
  const hand = countIn((t) => (t < 1200 ? 45 : t < 1500 ? 45 - (t - 1200) / 10 : 15));
  ok(hand !== undefined && close(hand, 15), "the phone in a hand at 45°, then on the chest at 15°: 15 (a hand is too far back to be standing)");
  ok(countIn(() => 45) === undefined, "in the hand the whole time: nothing taken");
  const early = countIn((t) => (t < 1300 ? 12 : t < 1500 ? 12 + (t - 1300) / 20 : 22));
  ok(early !== undefined && close(early, 12), "standing at 12°, then leaning to 22° before the count is out: 12, the lowest");
  const upright = countIn((t) => (t < 1000 ? 14 : 0));
  ok(upright !== undefined && close(upright, 0), "standing at 14°, then the phone dead upright (0°) for a while: 0, and nothing taken off");
  const bow = countIn((t) => (t < 1000 ? 14 : 0), 2500, (t) => t >= 1000);
  ok(bow !== undefined && close(bow, 14), "standing at 14°, then a bow (it reads 0° too): still 14, a bow isn't standing straight");
  ok(countIn(() => 0, 2500, () => true) === undefined, "bowed the whole count-in: nothing known, nothing taken");
  const back = countIn((t) => (t < 1500 ? 0 : 16), 2500, (t) => t < 1500);
  ok(back !== undefined && close(back, 16), "a bow, then standing at 16°: 16, from a fresh steady stretch");
  ok(standingOf(undefined, 17) === 17 && standingOf(17, 12) === 12 && standingOf(12, 19) === 12, "over a game: the lowest steady reading of all the count-ins");
  // a stalled sensor: two readings half a second apart aren't a stretch
  const w = standingWatch();
  ok(w.add(15, 0) === null && w.add(15, 500) === null, "two readings half a second apart: not a steady stretch");

  ok(leanFrom(37, 0) === 37 && leanFrom(37, 8) === 37 && leanFrom(37, STAND_FREE) === 37, `not known, or up to ${STAND_FREE}° standing: the lean is the reading`);
  ok(close(leanFrom(16, 16), STAND_FREE) && close(leanFrom(90, 16), 90) && leanFrom(0, 16) === 0, `standing reads 16°: standing counts as ${STAND_FREE}°, flat is still 90°, upright is 0°`);
  let rising = true;
  let most = 0;
  for (const s of [11, 14, 17, 20]) {
    for (let r = 0; r < 90; r += 0.5) {
      if (leanFrom(r + 0.5, s) <= leanFrom(r, s)) rising = false;
      most = Math.max(most, r - leanFrom(r, s));
    }
  }
  ok(rising && most <= STAND_MOST - STAND_FREE + 1e-9, `the further back, the bigger the lean, all the way; and never more than ${STAND_MOST - STAND_FREE}° comes off (${most.toFixed(1)}° at most)`);
  ok(close(leanFrom(30, 24), leanFrom(30, STAND_MOST)), `a standing reading over ${STAND_MOST}° is taken as ${STAND_MOST}°`);
  // the first bar (20°): how far past standing each has to lean
  const need = (s: number) => {
    let r = s;
    while (leanFrom(r, s) < 20) r += 0.01;
    return r - s;
  };
  ok(Math.abs(need(18) - 10) < 2 && Math.abs(need(12) - 10) < 2, `to the first bar from standing: ${need(12).toFixed(1)}° more for someone who reads 12° standing, ${need(18).toFixed(1)}° for someone who reads 18° (it was 8° and 2°)`);
}

// 6. too far
{
  ok(fallLine(20) === 20 + FALL_DEG && fallLine(67) === 87 && fallLine(70) === null && fallLine(90) === null, `the fall line is ${FALL_DEG}° past the bar; a bar at 70° or lower has none (the reading stops at 90°)`);
  // at 20 readings a second, held past the line
  let ms = 0;
  let ticks = 0;
  while (ms < FALL_MS && ticks < 100) {
    ms = pastAfter(ms, 41, 20, 50);
    ticks++;
  }
  ok(ticks === Math.ceil(FALL_MS / 50), `past the 20° bar's line at 41°: a fall after ${ticks * 50} ms`);
  ok(pastAfter(0, 40, 20, 50) === 0, "on the line itself isn't past it");
  // a swing past the line for 200 ms, then back
  let swing = 0;
  for (let i = 0; i < 4; i++) swing = pastAfter(swing, 45, 20, 50);
  const peak = swing;
  for (let i = 0; i < 2; i++) swing = pastAfter(swing, 35, 20, 50);
  ok(peak === 200 && peak < FALL_MS && swing === 0, "a swing 200 ms past it and back: no fall, and the clock is back at nothing 100 ms later");
  ok(pastAfter(300, 89, 70, 50) === 0 && pastAfter(300, 90, 88, 50) === 0, "a bar with no line: nobody is ever past it");
  ok(FALL_WARN_DEG === 14 && nearFall(34, 20) === 0 && nearFall(32, 20) === 0 && close(nearFall(37, 20), 0.5) && nearFall(40, 20) === 1 && nearFall(60, 20) === 1, `the warning: none up to ${FALL_WARN_DEG}° past the bar (a lean a little past it is fine), half way at 17°, all the way at the line`);
  ok(nearFall(89, 75) === 0, "and none at a bar with no line");
}

// 7. the phone going onto the chest: whole turns of a phone in the room, read back as the three
// angles a browser gives (W3C: Z, then X, then Y), so near upright they jump about as they really do
{
  const RAD = Math.PI / 180;
  // (the same shake every run)
  let seed = 7;
  const noise = (deg: number) => (((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1) * deg;
  type M = number[][];
  const mul = (a: M, b: M): M => a.map((r) => [0, 1, 2].map((j) => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j]));
  /** the phone upright, its screen facing `yaw` (0 faces south, whoever stands there reads it), tipped up `tip`, and turned `roll` in its own plane */
  const phone = (yaw: number, tip: number, roll = 0): M => {
    const [y, t, r] = [yaw * RAD, tip * RAD, roll * RAD];
    const stand: M = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]; // flat on a table to standing up, its screen to the south
    const back: M = [[1, 0, 0], [0, Math.cos(-t), -Math.sin(-t)], [0, Math.sin(-t), Math.cos(-t)]];
    const turn: M = [[Math.cos(y), -Math.sin(y), 0], [Math.sin(y), Math.cos(y), 0], [0, 0, 1]];
    const spin: M = [[Math.cos(r), -Math.sin(r), 0], [Math.sin(r), Math.cos(r), 0], [0, 0, 1]];
    return mul(turn, mul(back, mul(stand, spin)));
  };
  const angles = (m: M) => {
    const [m12, m22, m31, m32, m33] = [m[0][1], m[1][1], m[2][0], m[2][1], m[2][2]];
    const b = Math.asin(Math.max(-1, Math.min(1, m32)));
    const front = m33 > 0;
    const alpha = front ? Math.atan2(-m12, m22) : Math.atan2(m12, -m22);
    return { alpha: ((alpha / RAD) % 360 + 360) % 360, beta: (front ? b : (b >= 0 ? Math.PI : -Math.PI) - b) / RAD, gamma: (front ? Math.atan2(-m31, m33) : Math.atan2(m31, -m33)) / RAD };
  };
  const held = (yaw: number, tip: number, roll = 0) => {
    const { alpha, beta, gamma } = angles(phone(yaw, tip, roll));
    return heldAt(alpha, beta, gamma);
  };
  const h = held(0, 40);
  ok(close(h.tip, 40, 1e-6) && close(h.heading!, -90, 1e-6) && held(90, 10).heading !== null && close(held(90, 10).heading!, 0, 1e-6), "how it's held, from the three angles: tipped up 40°, its screen to the south; turned a quarter, to the east");
  ok(held(20, 90).heading === null, "lying flat it faces nowhere along the ground");
  let steady = 0;
  for (let i = 0; i < 400; i++) {
    const a = held(180 + noise(1.2), noise(1.2), noise(1.2));
    steady = Math.max(steady, Math.abs((((a.heading! - 90) % 360) + 540) % 360 - 180));
  }
  ok(steady < 7, `standing dead upright and shaking a little, the heading holds (${steady.toFixed(1)}° at the most) where the angles themselves jump`);

  type Step = { ms: number; yaw: [number, number]; tip: [number, number] };
  /** goes through the steps at 60 readings a second, a hand's shake on top; when it says "on" (ms after the last step began) and whether it ever said "off" */
  const run = (steps: Step[], shake = 1.1) => {
    const w = chestWatch();
    let t = 0;
    let onAt = -1;
    let offAt = -1;
    const began: number[] = [];
    for (const s of steps) {
      began.push(t);
      for (let ms = 0; ms < s.ms; ms += 1000 / 60) {
        const u = ms / s.ms;
        const r = w.add(held(s.yaw[0] + (s.yaw[1] - s.yaw[0]) * u + noise(shake), s.tip[0] + (s.tip[1] - s.tip[0]) * u + noise(shake), noise(shake)), t);
        if (r.on >= 1 && onAt < 0) onAt = t;
        if (r.off && offAt < 0) offAt = t;
        t += 1000 / 60;
      }
    }
    return { on: onAt < 0 ? null : onAt - began[began.length - 1], onAt, offAt, began };
  };
  const reading: Step = { ms: 1500, yaw: [0, 4], tip: [42, 38] };
  const flip: Step = { ms: 550, yaw: [4, 182], tip: [38, 8] };
  const chest: Step = { ms: 1600, yaw: [182, 184], tip: [8, 10] };
  const plain = run([reading, flip, chest]);
  ok(plain.on !== null && plain.on > 500 && plain.on < 1000, `read, turned round onto the chest and held there: it says so ${plain.on?.toFixed(0)} ms after it gets there`);
  ok(run([reading, { ...flip, yaw: [4, -176] }, { ...chest, yaw: [-176, -174] }]).on !== null, "turned the other way round: the same");
  ok(run([reading, flip, { ...chest, tip: [22, 24] }]).on !== null, "on a chest that slopes 23°: the same");
  ok(run([{ ...reading, ms: 9000 }]).on === null, "just read, for nine seconds: nothing");
  ok(run([{ ...reading, ms: 700 }, { ms: 500, yaw: [0, 60], tip: [40, 5] }, { ms: 2500, yaw: [60, 62], tip: [5, 5] }]).on === null, "held upright and turned only 60°: nothing");
  ok(run([reading, { ms: 700, yaw: [0, 180], tip: [40, -40] }, { ms: 2500, yaw: [180, 180], tip: [-40, -38] }]).on === null, "turned round and carried face down at someone's side: nothing");
  // off one chest and into the next hands: chest, taken off and read, then on the next chest
  const off: Step = { ms: 1200, yaw: [184, 184], tip: [9, 9] };
  const taken = run([off, { ms: 450, yaw: [184, 10], tip: [9, 44] }, { ...reading, yaw: [10, 6] }]);
  ok(taken.on === null, "off someone's chest and read: nothing yet");
  ok(run([off, { ms: 450, yaw: [184, 10], tip: [9, 44] }, { ...reading, yaw: [10, 60] }, { ms: 600, yaw: [60, 238], tip: [40, 10] }, { ...chest, yaw: [238, 240] }]).on !== null, "and onto the next one's, who stands another way: on");
  // on, and then turned back to look: off
  const back = run([reading, flip, chest, { ms: 500, yaw: [184, 4], tip: [10, 45] }, { ms: 900, yaw: [4, 4], tip: [45, 45] }]);
  ok(back.onAt > 0 && back.offAt > back.began[3] && back.offAt < back.began[4] + 600, `turned back to look at it: off again ${(back.offAt - back.began[3]).toFixed(0)} ms after it starts to move`);
  const sway = run([reading, flip, chest, { ms: 3000, yaw: [184, 200], tip: [10, 30] }]);
  ok(sway.offAt < 0, "shifting about and leaning back 30° with it on: still on");

  // turned over its top end instead of round: it lands on the chest upside down
  {
    const w = chestWatch();
    let on = -1;
    for (let t = 0; t < 4000; t += 1000 / 60) {
      const h = t < 1500 ? held(noise(1), 40 + noise(1), noise(1)) : held(180 + noise(1), 8 + noise(1), 180 + noise(1));
      if (w.add(h, t).on >= 1 && on < 0) on = t - 1500;
    }
    ok(on > 500 && on < 1000, `turned over its top end, upside down on the chest: it says so as well, ${on.toFixed(0)} ms after`);
  }

  // which way up it is there (sensors.ts wayUp): somebody stands straight for a second with the phone turned `roll` in its
  // own plane, and leans back to `deep` in the next; the most the reading is off, and when the first one comes
  const upTo = (roll: number, deep: number, shake = 1.2) => {
    const as = wayUp();
    let first = -1;
    let off = 0;
    let flips = 0;
    for (let t = 0; t < 3000; t += 1000 / 60) {
      const lean = t < 1000 ? 0 : Math.min(deep, ((t - 1000) / 1000) * deep);
      const a = angles(phone(180 + noise(shake), lean + noise(shake), roll + noise(shake)));
      const r = as(a.beta, a.gamma, t);
      if (!r) {
        if (first >= 0) flips++;
        continue;
      }
      if (first < 0) first = t;
      off = Math.max(off, Math.abs(leanOf(r.beta, r.gamma) - lean));
    }
    return { first, off, flips };
  };
  for (const [what, roll] of [["its top up", 0], ["15° askew", 15], ["upside down", 180], ["upside down and askew", 168], ["on its left side", -90], ["on its right side, askew", 78]] as const) {
    const r = upTo(roll, 80);
    ok(r.off < 4 && r.flips === 0 && r.first < 320, `${what}: standing straight reads straight, 80° back reads 80° (never more than ${r.off.toFixed(1)}° off), from ${r.first.toFixed(0)} ms on`);
  }
  const flat = upTo(8, 90, 3);
  ok(flat.flips === 0 && flat.off < 7, `all the way back to flat with a bad shake: it goes on thinking of the same edge (${flat.off.toFixed(1)}° off at the most)`);
  // a tilt-through bar: 30° back and 45° to the side is a tilt, not a phone turned round
  const tilted = wayUp();
  let lost = 0;
  let side = 0;
  for (let t = 0; t < 2000; t += 1000 / 60) {
    const a = angles(phone(180, 30 + noise(1.2), 45 + noise(1.2)));
    const r = tilted(a.beta, a.gamma, t);
    if (r) side = leanAndSide(r.beta, r.gamma).side;
    else lost++;
  }
  ok(lost === 0 && close(Math.abs(side), 45, 3), `tilted 45° to the side as well: a tilt (${side.toFixed(0)}°)`);
  // the next one has it the other way up: nothing is read for a quarter of a second, and then it's right
  const both = wayUp();
  const seen: number[] = [];
  let gap = 0;
  for (let t = 0; t < 3000; t += 1000 / 60) {
    const a = angles(phone(180, 0, t < 1000 ? 0 : 180));
    const r = both(a.beta, a.gamma, t);
    if (r) seen.push(leanOf(r.beta, r.gamma));
    else gap += 1000 / 60;
  }
  ok(Math.max(...seen) < 1 && gap > 200 && gap < 300 && gap < FALL_MS, `handed to somebody who holds it upside down: ${gap.toFixed(0)} ms without a reading, shorter than a fall takes, and never a lean of 90°`);

  // from one player to the next: a lean, up again, and then somebody takes it off that chest
  const pass = (steps: Step[], same = false) => {
    const w = handover();
    let t = 0;
    let on = -1;
    let began = 0;
    const go = (s: Step, k: "add" | "none") => {
      began = t;
      for (let ms = 0; ms < s.ms; ms += 1000 / 60) {
        const u = ms / s.ms;
        const h = held(s.yaw[0] + (s.yaw[1] - s.yaw[0]) * u + noise(1.1), s.tip[0] + (s.tip[1] - s.tip[0]) * u + noise(1.1), noise(1.1));
        if (k === "add" && w.add(h, t, same).on >= 1 && on < 0) on = t;
        t += 1000 / 60;
      }
    };
    w.played(held(184, 9));
    go({ ms: 1800, yaw: [184, 184], tip: [9, 46] }, "none");
    w.over();
    for (const s of steps) go(s, "add");
    return on < 0 ? null : on - began;
  };
  const upAgain: Step = { ms: 900, yaw: [184, 184], tip: [46, 9] };
  ok(pass([upAgain, { ms: 500, yaw: [184, 184], tip: [9, 9] }, { ms: 450, yaw: [184, 2], tip: [9, 12] }, { ms: 3000, yaw: [2, 0], tip: [12, 10] }]) === null, "up from a lean, taken off and held up straight to read how it went: nothing starts");
  ok(pass([upAgain, { ms: 4000, yaw: [184, 186], tip: [9, 9] }]) === null, "or left on the same chest: nothing");
  const next = pass([upAgain, { ms: 450, yaw: [184, 2], tip: [9, 44] }, { ...reading, yaw: [2, 70] }, { ms: 600, yaw: [70, 250], tip: [40, 9] }, { ...chest, yaw: [250, 251] }]);
  ok(next !== null && next > 500 && next < 1000, `taken off, handed on, read, and onto the next chest: on, ${next?.toFixed(0)} ms after it gets there`);
  // it says so when somebody takes it off that chest, once; and that there is nothing to wait for when nobody knows how it faced there
  {
    const w = handover();
    ok(w.over() === false, "never told how it faced on that chest: no waiting for it to come off");
    w.played(held(184, 9));
    ok(w.over() === true, "told: it waits");
    let t = 0;
    let taken = 0;
    let when = 0;
    for (; t < 2000; t += 1000 / 60) if (w.add(held(184 + noise(1.1), 9 + noise(1.1), noise(1.1)), t).taken) taken++;
    ok(taken === 0, "on it still: not taken");
    const off = t;
    for (; t < 4000; t += 1000 / 60) if (w.add(held(4 + noise(1.1), 40 + noise(1.1), noise(1.1)), t).taken) (taken++, (when = t));
    ok(taken === 1 && when - off < 300, `taken off to look at it: said once, after ${(when - off).toFixed(0)} ms`);
  }
  // somebody playing alone keeps it on: standing straight and still again is enough
  const solo = pass([upAgain, { ms: 4000, yaw: [184, 186], tip: [9, 9] }], true);
  ok(solo !== null && solo > 1200 && solo < 2200, `the same player again, standing straight with it on: ready ${solo?.toFixed(0)} ms after they're up`);
  ok(pass([{ ms: 4000, yaw: [184, 186], tip: [46, 40] }], true) === null, "still leaning back: not yet");
  ok(pass([upAgain, { ms: 450, yaw: [184, 2], tip: [9, 44] }, { ms: 3000, yaw: [2, 6], tip: [44, 40] }], true) === null, "or taken off to read it: not yet");
}

// ---- 8. a bar two notches higher (ease.ts): the same judge, at that angle
{
  // nobody is under one standing still: the most that counts of standing straight is STAND_FREE, whatever the phone reads
  const first = EASE_FIRST[0];
  ok(EASE_FIRST.every((a) => a - STAND_FREE >= 4) && [6, 10, 14, 20, 30].every((reads) => !atBar(false, leanFrom(reads, reads), first) || reads > STAND_MOST), `the first of them, ${first}°, is a lean for everyone: standing straight counts as ${STAND_FREE}° at the most`);
  ok(atBar(false, 14.2, first) && atBar(true, 12.5, first) && !atBar(true, 11.5, first), "at it from 14 on, and still at it two degrees back up");
  ok(fallLine(first) === first + FALL_DEG && nearFall(first + FALL_WARN_DEG, first) === 0 && nearFall(first + FALL_DEG, first) === 1, `and over backwards ${FALL_DEG}° past it, as at any other bar`);
  // on a stage they share, somebody at their own angle is at the table's bar, and nobody leans past flat or the wrong way
  let worst = 0;
  for (const mode of ["classic", "moving", "party", "steady", "tilt"])
    for (let l = 0; l < 20; l++) {
      const [own, shared] = [easedAngle(l, mode), limboAngle(l, mode)];
      worst = Math.max(worst, Math.abs(onSharedBar(own, own, shared) - shared));
      for (let d = 0; d <= 90; d++) if (onSharedBar(d, own, shared) < d || onSharedBar(d, own, shared) > 90 || onSharedBar(d, shared, shared) !== d) ok(false, `${mode}, bar ${l + 1}: ${d}° is drawn at ${onSharedBar(d, own, shared)}°`);
    }
  ok(worst < 1e-9, "at the table's bar when they are at their own, everybody else exactly as they lean");
}
// ---- 9. who is asked, after a game, if they want one
{
  const out = (level: number, how: "miss" | "fall" = "miss") => ({ deg: 0, bars: level, lean: 0, out: { level, how } });
  const scores = { a: out(0), b: out(2, "fall"), c: out(3), d: { deg: 60, bars: 7, lean: 62 } };
  ok(outEarly(["a", "b", "c", "d"], scores, 6).join() === "a,b", "out at one of the first three bars, and the game went on: they are asked");
  ok(outEarly(["a", "b", "c", "d"], scores, 3).join() === "a", "not somebody who went out just before it ended");
  ok(outEarly(["d", "e"], scores, 9).length === 0, "nor the champion, nor anyone who wasn't in it");
}

// ---- 10. walking under it
{
  ok(!underBar(false, 29, 30) && underBar(false, 30, 30), "low enough to walk is the bar's own angle, as at any bar");
  ok(underBar(true, 30 - WALK_GIVE, 30) && !underBar(true, 29.9 - WALK_GIVE, 30), `and from there ${WALK_GIVE}° up still is: a body bobs as it walks`);
  // a body bobbing 5° either way round the bar, twice a second, never knocks it; standing up does, in time to feel it was that
  let up = 0;
  let most = 0;
  for (let t = 0; t < 8000; t += 50) most = Math.max(most, (up = hitAfter(up, 27 + 5 * Math.sin((t / 1000) * Math.PI * 4), 30, 50)));
  ok(most === 0, "bobbing as they walk is no hit");
  up = 0;
  let at = 0;
  for (let t = 0; t < 2000 && !at; t += 50) if ((up = hitAfter(up, 30 - t * 0.06, 30, 50)) >= WALK_HIT_MS) at = t;
  ok(at > 300 && at < 700, `standing up from under it is one, ${at} ms after they began to`);
  ok(nearHit(30, 30) === 0 && nearHit(30 - WALK_WARN, 30) === 0 && nearHit(30 - WALK_GIVE, 30) === 1 && nearHit(0, 30) === 1, "the coach calls them down before that, the nearer the harder");
  ok(riseFor(0.5, 0) === 0.5 && riseFor(0.5, 2400) === 0.5 && riseFor(0.5, 60_000) > 0.25 && riseFor(0.5, 60_000) < 0.3, "somebody who walks softly gets through as well: the longer nothing is felt, the less will do");
}

// ---- 11. the recordings
{
  const asked = [...RECORDED.flatMap((lang) => (Object.keys(LINES) as Line[]).map((line) => lineUrl(lang, line))), ...(["zh", "en"] as const).flatMap((lang) => HYPE_LINES.map((l) => hypeUrl(l.id, lang)))];
  const none = asked.filter((url) => !existsSync(new URL(`../public${url}`, import.meta.url)));
  ok(RECORDED.includes("en") && RECORDED.includes("zh") && new Set(asked).size === asked.length && !none.length, `all ${asked.length} recordings are there, in both languages${none.length ? `, but not ${none.join(", ")}` : ""}`);
}

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
