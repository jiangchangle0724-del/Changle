/*
 * 打碟 · 教她踩拍子: where a song's beats fall, from taps along with it (src/shared/dj/step.ts). Run with `npx tsx tests/dj-step.test.ts`
 *  1. Taps with a hand's own unevenness, on the song's beats, on every other one, twice on each: the beat to a few hundredths of a second, its "one"
 *     where the first tap was; a tempo nobody knew, from sixteen of them.
 *  2. Too few, uneven, at another speed than the song's: said so, no step.
 *  3. What a phone may send: a tempo and a place that can be, or nothing.
 *  4. What several tables say of a song: nearer with each that agrees; one that doesn't can't undo what three agree on.
 *  5. Her clock (src/party/dj/tempo/follow.ts): onto the beat without a jump, however late it's known; with the song at once when the song itself jumps.
 */
import { Follow, type Now } from "../src/party/dj/tempo/follow";
import { agree, apart as apartOf, okStep, stepOf, TAPS, type Step } from "../src/shared/dj/step";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** a hand's: within thirty milliseconds or so of the beat */
const hand = () => (rnd() + rnd() + rnd() - 1.5) * 40;
const tapped = (bpm: number, first: number, from: number, n: number, per = 1) => Array.from({ length: n }, (_, i) => first + ((from + i * per) * 60_000) / bpm + hand());
/** how far apart two places in a bar of four are, ms */
const apart = (a: number, b: number, bpm: number) => {
  const bar = 240_000 / bpm;
  const d = Math.abs(a - b) % bar;
  return Math.min(d, bar - d);
};
const is = (s: ReturnType<typeof stepOf>): s is Step => typeof s === "object";

/* ---- 1 ---- */
let worst = 0;
let wrong = 0;
for (const bpm of [57, 68.6, 82, 93, 104, 120, 128, 149, 171])
  for (let k = 0; k < 40; k++) {
    const first = rnd() * (240_000 / bpm);
    // (forty beats in, on a "one")
    const s = stepOf(tapped(bpm, first, 40, TAPS.known), bpm);
    if (!is(s) || s.bpm !== bpm) wrong++;
    else worst = Math.max(worst, apart(s.first, first, bpm));
  }
ok(!wrong && worst < 25, `eight taps on the beat of a song whose tempo is known: always a step, at most ${worst.toFixed(0)} ms off (${wrong} without)`);
{
  const half = stepOf(tapped(128, 210, 40, 8, 2), 128);
  ok(is(half) && half.bpm === 128 && apart(half.first, 210, 128) < 25, `on every other beat: the same (${JSON.stringify(half)})`);
  const twice = stepOf(tapped(72, 300, 40, 16, 0.5), 72);
  ok(is(twice) && twice.bpm === 72 && apart(twice.first, 300, 72) < 25, `twice on each: the first of the two is the beat (${JSON.stringify(twice)})`);
  let right = 0;
  let far = 0;
  for (let k = 0; k < 60; k++) {
    const bpm = 60 + Math.floor(rnd() * 100);
    const first = rnd() * 800;
    const s = stepOf(tapped(bpm, first, 0, TAPS.unknown), null);
    if (is(s) && s.bpm === bpm) {
      right++;
      far = Math.max(far, apart(s.first, first, bpm));
    }
  }
  ok(right >= 50 && far < 60, `a tempo nobody knew, from sixteen: right ${right} times in 60, its beat at most ${far.toFixed(0)} ms off`);
  const fixes = stepOf(tapped(140, 100, 0, TAPS.unknown), 98);
  ok(is(fixes) && fixes.bpm === 140, `one that was known wrong: the taps' (${JSON.stringify(fixes)})`);
}

/* ---- 2 ---- */
{
  // (another version of a song of ours: its KTV version goes just as it does, a concert's a little faster)
  const same = stepOf(tapped(68.6, 420, 0, TAPS.known), 68.6, true);
  const live = tapped(71, 300, 0, TAPS.unknown);
  const said = stepOf(live, 68.6, true);
  ok(typeof same === "object" && same.bpm === 68.6, `its KTV version: eight taps, and our own tempo (${JSON.stringify(same)})`);
  ok(stepOf(live.slice(0, 8), 68.6, true) === "more" && typeof said === "object" && said.bpm === 71, `a concert's, a little faster: eight more, and its own (${JSON.stringify(said)})`);
  ok((stepOf(live.slice(0, 8), 68.6) as { bpm: number }).bpm === 68.6, "(our own video: taps that near are on ours)");
}
ok(stepOf(tapped(120, 0, 0, 7), 120) === "more", "seven taps are one too few");
ok(stepOf(tapped(120, 0, 0, 8), null) === "more" && stepOf(tapped(140, 0, 0, 8), 98) === "more", "eight are too few when the tempo has to come from them");
ok(stepOf([0, 500, 1300, 1500, 2400, 2500, 3300, 3400], 120) === "uneven", "all over the place: no step");
ok(stepOf([5, 5, 5, 5, 5, 5, 5, 5], 120) === "uneven", "all at once: none either");

/* ---- 3 ---- */
ok(JSON.stringify(okStep(120, 2100)) === '{"bpm":120,"first":100}' && JSON.stringify(okStep(120, -100)) === '{"bpm":120,"first":1900}', "a place past the bar, or before it, is one in it");
ok([okStep("120", 0), okStep(0, 0), okStep(900, 0), okStep(NaN, 0), okStep(120, Infinity), okStep(120, null)].every((x) => x === null), "what can't be a step isn't one");

/* ---- 4 ---- */
{
  let s: (Step & { n: number }) | null = null;
  // (each table's speakers and hands: up to eighty milliseconds either way)
  for (const off of [70, -40, 20, -60, 50]) s = agree(s, okStep(120, 300 + off)!);
  ok(s?.n === 5 && Math.abs(s.first - 300) < 30, `five tables, each a little off: their middle (${JSON.stringify(s)})`);
  const joker = agree(s, okStep(120, 550)!);
  ok(joker.first === s!.first && joker.n === 4, "one that taps between the beats: what they agree on stays");
  ok(agree(agree(null, okStep(120, 300)!), okStep(120, 550)!).first === 550, "only one before it: the last one counts");
  const bar = agree(okStep(120, 300) && { ...okStep(120, 300)!, n: 2 }, okStep(120, 810)!);
  ok(bar.n === 3 && apartOf(bar.first, 803, 120, 4) < 5, `the same beat, another "one": the last one's (${JSON.stringify(bar)})`);
  const edge = agree({ ...okStep(120, 1990)!, n: 1 }, okStep(120, 20)!);
  ok(edge.n === 2 && apartOf(edge.first, 5, 120, 4) < 3, `round the end of the bar (${JSON.stringify(edge)})`);
}

/* ---- 5 ---- */
{
  /** a song from `from` to `to` (ms, server time), thirty pictures a second; the biggest step in her beat between two pictures, against the song's own */
  const run = (f: Follow, from: number, to: number, s: (t: number) => Now) => {
    let last = NaN;
    let worst = 0;
    let b = 0;
    for (let t = from; t <= to; t += 33) {
      b = f.beat(t, s(t));
      if (Number.isFinite(last)) worst = Math.max(worst, Math.abs((b - last) / (33 / (60_000 / s(t).bpm)) - 1));
      last = b;
    }
    return { b, worst };
  };
  /** how far she is from the song's beat, ms */
  const off = (b: number, t: number, at: number, first: number, bpm: number) => {
    const d = (b - (t - at - first) / (60_000 / bpm)) * (60_000 / bpm);
    const bar = 240_000 / bpm;
    return Math.abs(((((d + bar / 2) % bar) + bar) % bar) - bar / 2);
  };
  const T = 1_000_000;
  const f = new Follow();
  // the room's start is 400 ms early; the player's own is known after two seconds; the step, from a phone, after thirty
  const s = (t: number): Now => ({ id: "a", at: t < T + 2000 ? T - 400 : T, bpm: 120, first: t < T + 30_000 ? null : 700 });
  const one = run(f, T, T + 45_000, s);
  const end = T + 33 * Math.floor(45_000 / 33);
  ok(one.worst <= 0.121, `never a jump, at most ${Math.round(one.worst * 100)}% faster or slower`);
  ok(off(one.b, end, T, 700, 120) < 2, `and on the song's own beat and "one" fifteen seconds after the taps (${off(one.b, end, T, 700, 120).toFixed(1)} ms off)`);
  // 快进 thirty seconds: at once
  const jumped = f.beat(end + 33, { ...s(end), at: T - 30_000 });
  ok(off(jumped, end + 33, T - 30_000, 700, 120) < 2 && jumped > one.b + 55, `the song jumped on: she's there at once (beat ${one.b.toFixed(1)} to ${jumped.toFixed(1)})`);
  // the tempo known late (120 till then), the beat with it
  const g = new Follow();
  const two = run(g, T, T + 20_000, (t) => ({ id: "b", at: T, bpm: t < T + 900 ? 120 : 149, first: t < T + 900 ? null : 1200 }));
  ok(two.worst < 0.35 && off(two.b, T + 33 * Math.floor(20_000 / 33), T, 1200, 149) < 2, "the tempo known a second in: from where she was, onto the beat");
  // known before it began: on it from the first picture, and dancing from the start
  const h = new Follow();
  const b0 = h.beat(T, { id: "c", at: T, bpm: 100, first: 1500 });
  ok(b0 >= 0 && b0 <= 4 && off(b0, T, T, 1500, 100) < 1, `known before it began: on it from the start (beat ${b0.toFixed(2)})`);
}

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
