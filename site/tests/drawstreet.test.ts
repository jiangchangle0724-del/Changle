/*
 * 你画我猜's street (party/draw): where the houses and signs stand on every screen, a drawing packed to
 * keep and unpacked again, and how a drawing is fitted onto its sign. Run: npx tsx tests/drawstreet.test.ts
 */
import { INK_COLORS, INK_ERASER } from "../src/shared/protocol";
import { posterPlan, streetPlan } from "../src/party/draw/neon/plan";
import { SLOTS } from "../src/party/draw/neon/streetGlsl";
import { pack, unpack } from "../src/party/draw/pack";
import type { Ink } from "../src/party/draw/Replay";
import { fitted } from "../src/party/draw/signs";

let fails = 0;
let block = "";
let bad = 0;
const ok = (c: unknown, what: string) => {
  if (c) return;
  bad++;
  console.log(`  FAIL: ${what}`);
};
const test = (name: string, fn: () => void) => {
  block = name;
  bad = 0;
  fn();
  console.log(`${bad ? "FAIL" : "ok  "} ${block}`);
  if (bad) fails++;
};

test("the street, on every screen and for every number of drawings", () => {
  const screens = [
    { name: "phone", w: 390, h: 844, top: 62, foot: 686 },
    { name: "phone online", w: 390, h: 844, top: 62, foot: 620 },
    { name: "short phone", w: 375, h: 553, top: 60, foot: 395 },
    { name: "short phone online", w: 360, h: 640, top: 60, foot: 420 },
    { name: "narrow phone", w: 320, h: 568, top: 60, foot: 410 },
    { name: "phone sideways", w: 844, h: 390, top: 48, foot: 332 },
    { name: "tablet", w: 820, h: 1180, top: 74, foot: 1010 },
    { name: "computer", w: 1600, h: 900, top: 74, foot: 740 },
    { name: "big screen", w: 1600, h: 900, top: 104, foot: 874 },
  ];
  for (const v of screens)
    for (let n = 0; n <= 20; n++)
      for (const [rows, wordy] of [[0, false], [4, false], [5, false], [4, true]] as const) {
        const at = `${v.name}, ${n} drawings, ${rows} awards${wordy ? " in English" : ""}`;
        const p = streetPlan(n, { ...v, rows, wordy });
        ok(p.signs.length === n && p.stops.length === n + 1, `${at}: a sign and a place to stand for each`);
        ok(p.long >= v.w && p.stops.every((s) => s >= 0 && s <= p.long - v.w + 0.5), `${at}: every place to stand is on the street`);
        ok(p.stops.every((s, i) => !i || s >= p.stops[i - 1]), `${at}: in order`);
        ok(p.ground < v.foot && p.ground > v.top, `${at}: the road shows over the buttons`);
        for (const [i, s] of p.signs.entries()) {
          ok(s.size >= 90 && s.size <= v.w, `${at}: a sign is big enough to see and fits across (${s.size})`);
          ok(s.y > v.top * 0.5 && s.y + s.size < s.word.y - s.word.h * 0.4, `${at}: the word is under its sign`);
          const house = p.lots.find((l) => l.own === i && l.x <= s.x && l.x + l.w >= s.x + s.size);
          ok(house && house.top < s.y && s.word.y + s.word.h / 2 < p.ground - house.foot + 2, `${at}: each hangs on its own house, over the shop`);
          const next = p.signs[i + 1];
          ok(!next || next.x > s.x + s.size, `${at}: no two signs over each other`);
        }
        // (nothing but houses from one side of the screen to the other, wherever the view stands)
        const lots = [...p.lots].sort((a, b) => a.x - b.x);
        ok(lots[0].x <= 0 && lots.at(-1)!.x + lots.at(-1)!.w >= p.long - 1, `${at}: houses to both ends`);
        ok(lots.every((l, i) => !i || Math.abs(l.x - (lots[i - 1].x + lots[i - 1].w)) < 1), `${at}: no gap between houses`);
        const c = p.cinema;
        ok(c.w <= v.w && (!rows || (c.rows >= 1 && c.rows <= rows)), `${at}: the cinema fits, with at least a line on its panel`);
        ok(!rows || (c.panel.y - c.top > 100 && c.panel.y + c.panel.h <= c.bottom), `${at}: the winners have room over the panel (${Math.round(c.panel.y - c.top)})`);
      }
});

test("the poster: every drawing on it, none over another, clear of the title and the code", () => {
  for (let n = 1; n <= 20; n++) {
    const p = posterPlan(n, 1080, 1440);
    const q = p.signs.map((s) => ({ x: s.x * p.px, y: s.y * p.px, size: s.size * p.px }));
    ok(q.length === n && n < SLOTS, `${n}: all there`);
    ok(q.every((s) => s.size > (n > 15 ? 135 : 150)), `${n}: big enough (${Math.round(q[0].size)})`);
    ok(q.every((s) => s.x >= 0 && s.x + s.size <= 1080 && s.y >= 215 && s.y + s.size < 1440 - 270 - 60), `${n}: under the title, over the road (${Math.round(Math.min(...q.map((s) => s.y)))})`);
    for (let i = 0; i < n; i++) for (let k = 0; k < i; k++) ok(Math.abs(q[i].x - q[k].x) >= q[i].size - 1 || Math.abs(q[i].y - q[k].y) >= q[i].size * 1.2, `${n}: ${k} and ${i} apart`);
  }
  const one = posterPlan(1, 1080, 1350, 170, 190);
  ok(one.signs[0].size * one.px > 430, `a drawing by itself is big (${Math.round(one.signs[0].size * one.px)})`);
});

test("a drawing packed and unpacked is the same to a thousandth of the board, and small", () => {
  const curve = (n: number, k: number) => Array.from({ length: n }, (_, i) => [0.5 + 0.4 * Math.cos(i * k), 0.5 + 0.4 * Math.sin(i * k * 1.3)]).flat();
  const drawing: Ink[] = [
    ...INK_COLORS.map((c, i) => ({ c, w: [0.012, 0.024, 0.042][i % 3], p: curve(80, 0.05) })),
    { c: INK_ERASER, w: 0.048, p: curve(20, 0.3) },
    { c: "#ff4d6d", w: 0.024, p: [0, 0, 1, 1, 0, 1] },
    { c: INK_COLORS[0], w: 0.024, p: [0.5, 0.5] },
    { c: INK_COLORS[1], w: 0.024, p: [-0.1, 0.2, 1.1, 0.2] },
  ];
  const s = pack(drawing);
  const back = unpack(s);
  ok(back?.length === drawing.length, "as many lines");
  back?.forEach((l, i) => {
    const was = drawing[i];
    ok(l.c === was.c && Math.abs(l.w - was.w) < 0.0003 && l.p.length === was.p.length, `line ${i}: its color, its width, its points`);
    ok(l.p.every((v, k) => Math.abs(v - was.p[k]) < 0.0007), `line ${i}: where they were`);
  });
  const points = drawing.reduce((n, l) => n + l.p.length / 2, 0);
  ok(s.length < points * 3.2, `about two letters a point (${(s.length / points).toFixed(2)})`);
  ok(!/["\\]/.test(s), "nothing that has to be escaped in JSON");
  ok(unpack("")?.length === 0 && unpack(pack([]))?.length === 0, "an empty board");
  for (const junk of [undefined, null, 7, {}, "?", "0", "9abc", "0AA", s.slice(0, 41), "0AAAAAA*"]) {
    const r = unpack(junk);
    ok(r === null || Array.isArray(r), `junk doesn't throw (${String(junk).slice(0, 12)})`);
  }
  ok(unpack("9AAAAAA") === null && unpack("0AAAAAA*!") === null, "a string that isn't one is told apart");
});

test("a drawing on its sign: in the middle, a small one bigger, none cut off", () => {
  const small: Ink[] = [{ c: INK_COLORS[2], w: 0.024, p: [0.1, 0.1, 0.3, 0.1, 0.3, 0.3] }];
  const box = (lines: readonly Ink[]) => {
    const xs = lines.flatMap((l) => l.p.filter((_, i) => i % 2 === 0));
    const ys = lines.flatMap((l) => l.p.filter((_, i) => i % 2 === 1));
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };
  const [x0, y0, x1, y1] = box(fitted(small));
  ok(Math.abs(x0 + x1 - 1) < 1e-6 && Math.abs(y0 + y1 - 1) < 1e-6, "in the middle");
  ok(Math.abs(x1 - x0 - 0.3) < 1e-6, "one and a half times as big, no more");
  const wide: Ink[] = [{ c: INK_COLORS[2], w: 0.042, p: [0, 0.5, 1, 0.5] }];
  const [a, , b] = box(fitted(wide));
  ok(a > 0 && b < 1, "a wide one keeps inside");
  ok(fitted(small) === fitted(small), "the same one each time");
  const wiped: Ink[] = [{ c: INK_ERASER, w: 0.04, p: [0.2, 0.2, 0.4, 0.4] }];
  ok(fitted(wiped) === wiped && fitted([]).length === 0, "nothing drawn, nothing moved");
});

console.log(fails ? `\n${fails} failure(s)` : "\nall passed");
if (fails) process.exit(1);
