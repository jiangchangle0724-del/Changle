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
 */
import { atBar, atSide, followGapAfter, FALL_DEG, FALL_MS, FALL_WARN_DEG, fallLine, FLAT_REACH, holdAfter, HYST_DEG, leanFrom, nearFall, pastAfter, STAND_FREE, STAND_MOST, standingOf, standingWatch } from "../src/party/limbo/measure";
import { eulerOf, leanOf, smoother, upOf } from "../src/party/sensors";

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

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
