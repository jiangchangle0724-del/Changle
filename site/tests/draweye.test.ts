/*
 * 画给团子猜 (你画我猜 for one; party/draw): 团子's eye says on a phone what its net said where it was
 * trained, about drawings it had never seen (fixtures/draweye.json, from the Quick, Draw! dataset by
 * Google, CC BY 4.0); when it speaks and when it has it; and the six words of a day.
 * Run: npx tsx tests/draweye.test.ts
 */
import { readFileSync } from "node:fs";
import { EYE_WORDS } from "../src/data/drawEye";
import { INK_COLORS, INK_ERASER } from "../src/shared/protocol";
import { drawn, Eye, small } from "../src/party/draw/eye";
import type { Ink } from "../src/party/draw/Replay";
import { dayOf, Guesser, LOOK_MS, ROUNDS, SECONDS, sixWords, todays } from "../src/party/draw/soloRules";

let fails = 0;
let bad = 0;
const ok = (c: unknown, what: string) => {
  if (c) return;
  bad++;
  console.log(`  FAIL: ${what}`);
};
const test = (name: string, fn: () => void) => {
  bad = 0;
  fn();
  console.log(`${bad ? "FAIL" : "ok  "} ${name}`);
  if (bad) fails++;
};

const file = readFileSync(new URL("../src/party/draw/eye.bin", import.meta.url));
const eye = new Eye(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);

/** a line from corner to corner, with as many points as a finger leaves */
const dense = (q: number[]) => {
  const o = [q[0] / 255, q[1] / 255];
  for (let i = 2; i < q.length; i += 2) {
    const [ax, ay, bx, by] = [q[i - 2], q[i - 1], q[i], q[i + 1]].map((v) => v / 255);
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.012));
    for (let k = 1; k <= n; k++) o.push(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n);
  }
  return o;
};
type Seen = { of: number; says: number; sure: number; lines: number[][] };
const seen = JSON.parse(readFileSync(new URL("./fixtures/draweye.json", import.meta.url), "utf8")) as Seen[];
const inked = (s: Seen, k = 1, x = 0, y = 0, c = INK_COLORS[0]): Ink[] => s.lines.map((l) => ({ c, w: 0.024, p: dense(l).map((v, i) => v * k + (i % 2 ? y : x)) }));
const best = (p: Float32Array) => p.indexOf(Math.max(...p));

test("the eye knows as many things as there are words for", () => {
  ok(eye.knows === EYE_WORDS.length, `${eye.knows} things, ${EYE_WORDS.length} words`);
  ok(EYE_WORDS.every((w) => w.zh && w.en && [0, 1, 2, 3].includes(w.level)), "every word has both languages and a level");
  const asked = EYE_WORDS.filter((w) => w.level);
  ok(new Set(asked.map((w) => w.zh)).size === asked.length && new Set(asked.map((w) => w.en)).size === asked.length, "no word is asked for under two numbers");
  let threw = false;
  try {
    new Eye(new ArrayBuffer(1000));
  } catch {
    threw = true;
  }
  ok(threw, "a file that isn't an eye is refused");
});

test("it says here what it said where it was trained", () => {
  let same = 0;
  let right = 0;
  for (const s of seen) {
    const p = eye.look(inked(s));
    if (!p) return ok(false, "a drawing it doesn't see");
    ok(Math.abs(p.reduce((a, b) => a + b, 0) - 1) < 1e-3, "how sure it is adds up to 1");
    if (best(p) === s.says) {
      same++;
      ok(Math.abs(p[s.says] - s.sure) < 0.06, `${EYE_WORDS[s.says].en}: ${p[s.says].toFixed(3)} here, ${s.sure} there`);
    }
    if (best(p) === s.of) right++;
  }
  ok(same >= seen.length - 1, `the same answer for ${same} of ${seen.length}`);
  ok(right >= seen.length * 0.7, `right about ${right} of ${seen.length}`);
});

test("small or large, in a corner, in any color: the same drawing", () => {
  for (const s of seen.slice(0, 8)) {
    const a = eye.look(inked(s));
    const b = eye.look(inked(s, 0.45, 0.5, 0.1, INK_COLORS[3]));
    ok(a && b && best(a) === best(b), EYE_WORDS[s.of].en);
  }
});

test("an empty board, and one wiped clean", () => {
  ok(!drawn([]) && small([]) === null && eye.look([]) === null, "nothing drawn, nothing seen");
  const rub: Ink = { c: INK_ERASER, w: 0.3, p: [0, 0.5, 1, 0.5] };
  ok(!drawn([rub]), "the eraser alone draws nothing");
  ok(eye.look([{ c: INK_COLORS[1], w: 0.02, p: [0.3, 0.5, 0.7, 0.5] }, rub]) === null, "what was rubbed out isn't there");
  ok(eye.look([{ c: INK_COLORS[1], w: 0.02, p: [0.5, 0.5] }]) !== null, "a dot is something");
});

const unsure = (n = EYE_WORDS.length) => new Float32Array(n).fill(1 / n);
const sureOf = (at: number, much: number) => {
  const p = new Float32Array(EYE_WORDS.length).fill((1 - much) / (EYE_WORDS.length - 1));
  p[at] = much;
  return p;
};

test("when it speaks", () => {
  const g = new Guesser(5);
  ok(g.hear(sureOf(9, 0.6), 200) === null, "not the moment the first line is on");
  const a = g.hear(sureOf(9, 0.6), 1200);
  ok(a?.word === 9 && !a.right, "sure of a wrong one: it says so");
  ok(g.hear(sureOf(9, 0.6), 1600) === null, "it takes a breath");
  const b = g.hear(sureOf(9, 0.6), 4000);
  ok(b && b.word !== 9 && b.word !== 5 && !b.right, "and never says the same thing twice");
  const c = g.hear(sureOf(5, 0.5), 4400);
  ok(c?.word === 5 && c.right, "sure of the right one: out at once");
  const h = new Guesser(200);
  let said = 0;
  for (let t = 0; t < SECONDS * 1000; t += LOOK_MS) if (h.hear(unsure(), t)) said++;
  ok(said >= 5 && said <= 9, `at a loss it still says something now and then (${said} times)`);
  const names = new Set<number>();
  const k = new Guesser(5);
  for (let t = 0; t < 900_000; t += 2600) {
    const x = k.hear(unsure(), t);
    if (!x) continue;
    ok(!names.has(x.word), "twice the same");
    names.add(x.word);
    if (x.right) break;
  }
  ok(names.has(5), "given for ever, it gets there");
});

test("the six words", () => {
  const day = dayOf(new Date(2026, 11, 22));
  ok(day === 20261222, `the day is ${day}`);
  const six = todays(day);
  ok(six.length === ROUNDS && new Set(six).size === ROUNDS, "six, all different");
  ok(six.map((w) => EYE_WORDS[w].level).join() === "1,1,2,2,3,3", "from easy to hard");
  ok(todays(day).join() === six.join(), "the same all day, for everyone");
  const year = Array.from({ length: 365 }, (_, i) => todays(dayOf(new Date(2027, 0, 1 + i))));
  ok(year.every((w, i) => !i || w.join() !== year[i - 1].join()), "another six tomorrow");
  ok(new Set(year.flat()).size > 90, `a year of days uses ${new Set(year.flat()).size} words`);
  for (let i = 0; i < 200; i++) {
    const next = sixWords(Math.random, six);
    ok(next.every((w) => !six.includes(w)), "six more are six others");
  }
});

console.log(fails ? `\n${fails} failure(s)` : "\nall passed");
if (fails) process.exit(1);
