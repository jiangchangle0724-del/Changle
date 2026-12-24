/* 你画我猜's light board: a line's shape, the shapes a held line turns into, the tune a drawing plays, and what the lights do. Run with `npx tsx tests/drawboard.test.ts` */
import { INK_BEFORE, INK_COLORS, INK_ERASER } from "../src/shared/protocol";
import { BRUSHES, BRUSH_NAMES, INK_NAMES } from "../src/components/plateLabels";
import { trace, Tracer } from "../src/party/draw/neon/curve";
import { digit } from "../src/party/draw/neon/digits";
import { paceOf, screenTook } from "../src/party/draw/neon/pace";
import { FULL_MS, lightsOff, lightsOn, lit, mainColor, OFF_MS, ON_MS, RUN, written } from "../src/party/draw/neon/show";
import { snapShape } from "../src/party/draw/neon/snap";
import { STEPS, TOP, tuneOf } from "../src/party/draw/tune";
import { DRAW_WORDS } from "../src/data/drawGuess";
import { EYE_WORDS } from "../src/data/drawEye";
import { inLines, wide } from "../src/party/draw/Word";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
/** the same numbers every time */
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const wobble = (p: number[], by: number) => p.map((v) => v + (rnd() - 0.5) * by);
const through = (q: [number, number][], n = 14) => {
  const out: number[] = [];
  for (let i = 0; i < q.length - 1; i++) for (let k = 0; k < n; k++) out.push(q[i][0] + ((q[i + 1][0] - q[i][0]) * k) / n, q[i][1] + ((q[i + 1][1] - q[i][1]) * k) / n);
  return [...out, ...q[q.length - 1]];
};
const round = (rx: number, ry: number, sweep = Math.PI * 2, bump = 0.04, n = 50) => {
  const out: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = 1 + (sweep * i) / n;
    const w = 1 + bump * Math.sin(3 * a);
    out.push(0.5 + Math.cos(a) * rx * w, 0.5 + Math.sin(a) * ry * w);
  }
  return out;
};

// ---- inks ----
ok(INK_COLORS.length === INK_NAMES.length && BRUSHES.length === BRUSH_NAMES.length, "every ink and brush has a name to read out");
ok(new Set([...INK_COLORS, ...INK_BEFORE]).size === INK_COLORS.length + INK_BEFORE.length, "the inks are all different");
ok(INK_COLORS.every((c) => /^#[0-9a-f]{6}$/.test(c)), "an ink is a color the light board can read");

// ---- a line's corners ----
{
  const p = wobble(through([[0.1, 0.1], [0.9, 0.2], [0.4, 0.8]]), 0.004);
  const whole = trace(p);
  const t = new Tracer();
  for (let i = 0; i < p.length; i += 2) t.push(p[i], p[i + 1]);
  t.end();
  ok(JSON.stringify(t.v) === JSON.stringify(whole), "a line grown point by point is the line drawn at once");
  ok(whole[0] === p[0] && whole[1] === p[1] && Math.abs(whole[whole.length - 2] - p[p.length - 2]) < 1e-9 && Math.abs(whole[whole.length - 1] - p[p.length - 1]) < 1e-9, "it starts and ends where the finger did");
  let longest = 0;
  for (let i = 2; i < whole.length; i += 2) longest = Math.max(longest, Math.hypot(whole[i] - whole[i - 2], whole[i + 1] - whole[i - 1]));
  ok(longest <= 0.0121, "no piece is long enough for the eraser to miss");
  ok(trace([0.5, 0.5]).length === 2 && trace([]).length === 0, "a tap is a dot, and nothing is nothing");
}

// ---- held still: the shape it was meant to be ----
const kind = (p: number[]) => snapShape(p)?.kind ?? null;
ok(kind(wobble(through([[0.2, 0.5], [0.8, 0.53]]), 0.012)) === "line", "a wobbly line is a line");
{
  const s = snapShape(wobble(through([[0.2, 0.5], [0.8, 0.53]]), 0.01))!;
  ok(Math.abs(s.p[1] - s.p[3]) < 1e-9, "one that is nearly level becomes level");
  const d = snapShape(wobble(through([[0.2, 0.2], [0.5, 0.75]]), 0.008))!;
  ok(d.kind === "line" && Math.abs(d.p[2] - 0.5) < 0.03 && Math.abs(d.p[3] - 0.75) < 0.03, "one that isn't keeps its slope");
}
ok(kind(wobble(round(0.2, 0.21, 6.4), 0.01)) === "circle" && kind(wobble(round(0.2, 0.19, 5.9), 0.01)) === "circle", "a circle, overshot or not quite closed");
{
  const s = snapShape(wobble(round(0.2, 0.21, 6.4), 0.01))!;
  const r = Array.from({ length: s.p.length / 2 }, (_, i) => Math.hypot(s.p[2 * i] - s.p[0], s.p[2 * i + 1] - s.p[1]));
  ok(r[r.length - 1] < 1e-6, "and it closes");
}
ok(kind(wobble(round(0.32, 0.15, 6.4), 0.008)) === "ellipse", "an egg stays an egg");
ok(kind(wobble(through([[0.2, 0.2], [0.7, 0.22], [0.72, 0.6], [0.19, 0.62], [0.21, 0.23]]), 0.012)) === "box", "a box");
ok(kind(wobble(through([[0.45, 0.2], [0.7, 0.22], [0.72, 0.6], [0.19, 0.62], [0.2, 0.2], [0.43, 0.2]]), 0.012)) === "box", "a box started in the middle of a side");
ok(snapShape(wobble(through([[0.5, 0.2], [0.8, 0.7], [0.2, 0.72], [0.49, 0.22]]), 0.012))?.p.length === 12, "a triangle has three corners, each said twice");
{
  const star = Array.from({ length: 6 }, (_, i): [number, number] => [0.5 + Math.cos(-Math.PI / 2 + (i * Math.PI * 4) / 5) * 0.3, 0.5 + Math.sin(-Math.PI / 2 + (i * Math.PI * 4) / 5) * 0.3]);
  ok(snapShape(wobble(through(star), 0.01))?.kind === "shape", "a star drawn in one go");
}
ok(kind(wobble(round(0.1, 0.09, -2.7, 0.02, 30), 0.004)) === "arc", "a smile is a piece of a circle");
ok(kind(wobble(through([[0.2, 0.5], [0.5, 0.2], [0.8, 0.52]]), 0.012)) === "path", "a roof keeps its corner");
{
  const heart: number[] = [];
  for (let i = 0; i <= 60; i++) {
    const t = (i / 60) * Math.PI * 2;
    heart.push(0.5 + 0.256 * Math.sin(t) ** 3, 0.5 - 0.016 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)));
  }
  ok(kind(heart) === null, "a heart stays as it was drawn");
  const wave = Array.from({ length: 80 }, (_, i) => [0.1 + i * 0.01, 0.5 + 0.05 * Math.sin(i * 0.5)]).flat();
  ok(kind(wave) === null, "so does a wave");
  ok(kind(through([[0.3, 0.3], [0.7, 0.32], [0.3, 0.36], [0.7, 0.4], [0.3, 0.44], [0.7, 0.48], [0.3, 0.52], [0.7, 0.56], [0.3, 0.6], [0.7, 0.64], [0.3, 0.68]])) === null, "and a scribble that fills something in");
  ok(kind(through([[0.5, 0.5], [0.51, 0.51]])) === null, "and a speck");
}
{
  // whatever it becomes, it stays on the board it was drawn on (give or take a hair)
  let out = 0;
  for (let i = 0; i < 300; i++) {
    const n = 2 + Math.floor(rnd() * 6);
    const q = Array.from({ length: n }, (): [number, number] => [0.05 + rnd() * 0.9, 0.05 + rnd() * 0.9]);
    if (rnd() < 0.5) q.push(q[0]);
    const s = snapShape(wobble(through(q), 0.01));
    if (s && (s.p.length < 4 || s.p.length % 2 || s.p.some((v) => !Number.isFinite(v)))) out++;
  }
  ok(!out, "300 random lines: every shape is made of real points");
}

// ---- the tune ----
const cat = [
  { c: INK_COLORS[2], w: 0.024, p: round(0.27, 0.24) },
  { c: INK_COLORS[4], w: 0.042, p: [0.4, 0.5] },
  { c: INK_ERASER, w: 0.05, p: [0.1, 0.9, 0.9, 0.9] },
  { c: INK_COLORS[0], w: 0.012, p: through([[0.1, 0.9], [0.9, 0.1]]) },
];
{
  const t = tuneOf(cat);
  ok(t.length >= 8 && t.length <= STEPS, `a drawing plays ${t.length} notes`);
  ok(t.every((n, i) => n.step >= 0 && n.step < STEPS && n.deg >= 0 && n.deg <= TOP && Number.isInteger(n.deg) && n.loud > 0 && n.loud <= 1 && n.c !== INK_ERASER && (!i || n.step > t[i - 1].step)), "each in its place in the scale and the bar");
  ok(JSON.stringify(tuneOf(cat)) === JSON.stringify(t), "the same drawing plays the same tune");
  const up = tuneOf([{ c: INK_COLORS[0], w: 0.02, p: [0.1, 0.95, 0.9, 0.05] }]);
  ok(up[0].deg < up[up.length - 1].deg && up.every((n, i) => !i || n.deg >= up[i - 1].deg - 2), "a line going up is a tune going up");
  const level = tuneOf([{ c: INK_COLORS[0], w: 0.02, p: [0.1, 0.5, 0.9, 0.5] }]);
  ok(level.length >= 6 && new Set(level.map((n) => n.deg)).size > 1, "a level line isn't one note over and over");
  ok(tuneOf([]).length === 0 && tuneOf([{ c: INK_ERASER, w: 0.02, p: [0.1, 0.5] }]).length === 0, "nothing drawn, nothing played");
}
ok(mainColor(cat, "#000000") === INK_COLORS[2] || mainColor(cat, "#000000") === INK_COLORS[0], "the room takes the color most of it is in");
ok(mainColor([], "#123456") === "#123456", "or the game's own");

// ---- the lights ----
{
  const at = (ms: number) => lightsOn(ms, "#ff8c42").look;
  ok(at(300).lit === 0 && at(300).frame === 0, "the power goes first");
  ok(at(RUN[0] + 10).ahead === 0 && at(RUN[0] + 10).behind! > 0.5, "then light runs along it, dark ahead");
  ok(at(FULL_MS + 90).ahead === 1 && at(FULL_MS + 90).lit! > 1.5, "then all of it is on, brighter than it was drawn");
  ok(!lightsOn(ON_MS, "#ff8c42").going && lit("#ff8c42").lit! > 1.2, "and it stays on");
  // nobody is dazzled: big swings of light, on or off, stay under three pairs in any second
  const swings = (f: (ms: number) => number, end: number) => {
    const turns: number[] = [];
    let from = f(0);
    let way = 0;
    for (let ms = 0; ms <= end; ms += 5) {
      const v = f(ms);
      if (Math.abs(v - from) > 0.25) {
        const w = Math.sign(v - from);
        if (w !== way) turns.push(ms);
        way = w;
        from = v;
      } else if (way && (v - from) * way > 0) from = v;
    }
    let most = 0;
    for (const t of turns) most = Math.max(most, turns.filter((u) => u >= t && u < t + 1000).length);
    return most;
  };
  ok(swings((ms) => at(ms).lit!, ON_MS) <= 6, "the lights coming on don't flash");
  ok(swings((ms) => lightsOff(ms).look.lit!, OFF_MS) <= 6, "nor do they going out");
  ok(lightsOff(OFF_MS).look.lit === 0 && !lightsOff(OFF_MS).going && lightsOff(800).pop && !lightsOff(600).pop, "nobody got it: it shorts out and stays out");
  const all = [at, (ms: number) => lightsOff(ms).look, (ms: number) => written(ms, 680)];
  let bad = 0;
  for (const f of all) for (let ms = 0; ms <= ON_MS + 500; ms += 7) for (const v of Object.values(f(ms))) if (typeof v === "number" && !Number.isFinite(v)) bad++;
  ok(!bad, "every moment of every show is a real picture");
}
for (const n of [1, 2, 3] as const) ok(digit(n, "#ff5fa2").every((l) => l.p.length >= 4 && l.p.length % 2 === 0 && l.p.every((v) => v > 0.1 && v < 0.9)), `the countdown's ${n} is on the board`);

/* how a word is written where there isn't much room */
{
  const all = [...DRAW_WORDS, ...EYE_WORDS].flatMap((w) => [w.zh, w.en]);
  ok(Math.abs(wide("Remote control") - 9.5) < 0.3 && wide("灵魂出窍") === 4, "a word's width, in heights of its letters");
  const lines = all.flatMap((t) => [9, 11, 13].map((most) => ({ t, ...inLines(t, most) })));
  ok(lines.every((l) => l.lines.join("") === l.t && l.lines.length <= 2), "a word goes on one line or two, with nothing of it lost");
  ok(lines.every((l) => l.lines.length === 1 || l.w < wide(l.t) * 0.75), "on two only where that makes it a good deal bigger");
  ok(`${inLines("Long-distance relationship", 11).lines}|${inLines("Mid-Autumn Festival", 9).lines}` === "Long-distance ,relationship|Mid-Autumn ,Festival", "broken where both come out about as long");
  // (the board of an SE in Safari has 160 px for a word, the chip over it 100, the line of the answer 267)
  const least = (most: number, room: number) => Math.min(...all.map((t) => room / inLines(t, most).w));
  const px = [least(11, 160), least(9, 100 / 0.8), least(13, 267)];
  ok(px[0] > 13 && px[1] > 11 && px[2] > 18, `never too small to read on a small phone (${px.map((n) => n.toFixed(1)).join(", ")} px)`);
}

/* ---------- phones that can't keep up ---------- */
{
  /** so many seconds on a phone that needs `ms(quality)` for a picture: how sharp it ends up, how often that changed, how long it was slow (s) */
  let phones = 0;
  let began = 5000;
  const phone = (seconds: number, ms: (quality: number, i: number) => number, rests = 0, name = `phone ${phones++}`) => {
    const p = paceOf(name, 0.75);
    let now = began;
    let changes = 0;
    let gap = 0;
    let slow = 0;
    for (let i = 0; now < began + seconds * 1000; i++) {
      if (p.beat(now, 0.4)) changes++;
      gap = ms(p.quality, i);
      if (gap > 23) slow += gap / 1000;
      if (rests && i % rests === rests - 1) {
        p.rest(false);
        gap += 300;
      }
      now += gap;
    }
    began = now + 30000;
    return { q: p.quality, changes, gap, slow };
  };
  /** a screen shows a picture every 16.7 ms: one that takes longer waits for the next turn */
  const turns = (ms: number) => Math.ceil(ms / 16.7) * 16.7;
  const fast = phone(60, () => 16.7);
  ok(fast.q === 1 && !fast.changes, "a phone that keeps up always gets the whole picture");
  const old = phone(600, (q) => turns(42 * q * q + 2));
  ok(old.q < 0.8 && old.gap < 17 && old.slow < 12, `an old one gets a smaller picture, and is hardly ever slow again (${old.q.toFixed(2)}, ${old.slow.toFixed(1)} s of ten minutes)`);
  const loading = phone(20, (_, i) => (i < 80 ? 60 : 16.7));
  ok(loading.q === 1, "one that was only busy with the page at first gets the whole picture back");
  const lap = (n: string) => phone(20, (q) => turns(42 * q * q + 2), 0, n);
  const [one, two] = [lap("a street"), lap("a street")];
  ok(two.q === one.q && two.slow < one.slow * 0.7, `the next lap's street doesn't begin with all of it again (slow for ${one.slow.toFixed(1)} s, then ${two.slow.toFixed(1)})`);
  const moody = phone(300, (q, i) => turns((i % 600 > 480 ? 26 : 13) * q * q + 2));
  ok(moody.changes < 24, `one that is slow only now and then isn't changed all the time (${moody.changes} changes in five minutes)`);
  const slowest = phone(12, (q) => turns(400 * q * q + 20));
  ok(slowest.q < 0.45, `a very slow one too, within seconds (${slowest.q.toFixed(2)})`);
  const starting = phone(60, (q, i) => (i < 90 ? 90 : turns(42 * q * q + 2)));
  ok(starting.q < 0.8 && starting.gap < 17, "even when the phone had a lot to do at the start, and smaller didn't help then");
  const busy = phone(60, (_, i) => (i % 200 === 77 ? 700 : 16.7));
  ok(busy.q === 1 && !busy.changes, "one long wait now and then doesn't make it slow");
  const calm = phone(120, () => 16.7, 9);
  ok(calm.q === 1 && !calm.changes, "nor does a wall that stands still between two lines");
  // (30 pictures a second and no more, and nobody has asked the screen yet: tried now and then, never for long)
  const unasked = phone(300, () => 33.3);
  ok(unasked.q === 1 && unasked.changes <= 12, `a phone that saves its battery gets it back (${unasked.changes} changes in five minutes)`);
  screenTook([33.4, 33.2, 34, 33.3, 33.3, 50, 33.3, 33.4, 33.1, 33.3]);
  const saving = phone(300, () => 33.3);
  ok(saving.q === 1 && !saving.changes, "and once the screen has been asked, it keeps the sharp picture throughout");
  const both = phone(60, (q) => Math.max(33.3, turns(90 * q * q + 2)));
  ok(both.q < 0.8 && both.gap < 34, "an old one that saves its battery gets a smaller one all the same");
  screenTook([90, 40, 16.7, 33, 60, 16.7, 45, 33, 80, 33]);
  ok(phone(60, (q) => turns(42 * q * q + 2)).q < 0.8, "a phone that was only busy when it was asked isn't taken for one");
}

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
