/*
 * 画给朋友猜 (你画我猜; party/draw/friend): a drawing goes into its link and comes out the same, a link that lost
 * a part says so, links people have already sent go on opening, and how a friend's guessing is counted.
 * The drawings are from the Quick, Draw! dataset by Google (CC BY 4.0; fixtures/draweye.json).
 * Run: npx tsx tests/drawfriend.test.ts
 */
import { readFileSync } from "node:fs";
import { BRUSHES } from "../src/components/plateLabels";
import { EYE_WORDS } from "../src/data/drawEye";
import { DRAW_WORDS } from "../src/data/drawGuess";
import { KIND_NAMES, KIND_WORDS } from "../src/data/drawKinds";
import { costOf, findWord, linkOf, MOST, nameOf, read, wordOf, write, type Answer } from "../src/party/draw/friend/link";
import { beatsOf, give, hintsFor, isEmpty, isFull, judge, linesIn, noTry, piecesOf, put, takeBack, threeWords, wentWords } from "../src/party/draw/friend/rules";
import { eraserWidth } from "../src/party/draw/ink";
import { away2, trace } from "../src/party/draw/neon/curve";
import type { Ink } from "../src/party/draw/Replay";
import { dice } from "../src/party/draw/soloRules";
import { parse, pathOf } from "../src/router";
import { INK_COLORS, INK_ERASER } from "../src/shared/protocol";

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

const roll = dice(5);
/** a line through these corners, a point every hundredth of the board and a hand that shakes a little */
const finger = (q: number[], shake = 0.0025) => {
  const o: number[] = [];
  for (let i = 0; i + 3 < q.length; i += 2) {
    const [ax, ay, bx, by] = q.slice(i, i + 4);
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.011));
    for (let k = 0; k < n; k++) o.push(ax + ((bx - ax) * k) / n + (roll() - 0.5) * shake, ay + ((by - ay) * k) / n + (roll() - 0.5) * shake);
  }
  return [...o, ...q.slice(-2)].map((v) => Math.max(0, Math.min(1, v)));
};
const round = (x: number, y: number, r: number, n = 40) => Array.from({ length: 2 * n + 2 }, (_, i) => (i % 2 ? y + Math.sin(((i >> 1) / n) * 2 * Math.PI) * r : x + Math.cos(((i >> 1) / n) * 2 * Math.PI) * r));
const seen = JSON.parse(readFileSync(new URL("./fixtures/draweye.json", import.meta.url), "utf8")) as { lines: number[][] }[];
const drawings = seen.map((s, k): Ink[] => s.lines.map((l, i) => ({ c: INK_COLORS[(k + (i >> 1)) % 7], w: BRUSHES[k % 3], p: finger(l.map((v) => 0.06 + (v / 255) * 0.88)) })));

/** how far one line strays from another */
const strays = (a: readonly number[], b: readonly number[]) => {
  let worst = 0;
  for (let i = 0; i < a.length; i += 2) {
    let best = b.length === 2 ? (a[i] - b[0]) ** 2 + (a[i + 1] - b[1]) ** 2 : Infinity;
    for (let j = 0; j + 3 < b.length; j += 2) best = Math.min(best, away2(a[i], a[i + 1], b[j], b[j + 1], b[j + 2], b[j + 3]));
    worst = Math.max(worst, best);
  }
  return Math.sqrt(worst);
};

test("a drawing comes out of its link as it went in", () => {
  const long: number[] = [];
  drawings.forEach((lines, k) => {
    const word = { list: (k % 2) as 0 | 1, i: k * 7 };
    const code = write({ word, lines });
    const back = read(code);
    if (!code || !back) return ok(false, `drawing ${k} doesn't come back`);
    long.push(code.length);
    ok(back.word.list === word.list && back.word.i === word.i && !back.answer, `its word (${k})`);
    ok(back.lines.length === lines.length && back.lines.every((l, i) => l.c === lines[i].c && l.w === lines[i].w), `its lines, their colors and widths (${k})`);
    const off = Math.max(...lines.map((l, i) => Math.max(strays(trace(l.p), trace(back.lines[i].p)), strays(trace(back.lines[i].p), trace(l.p)))));
    ok(off < 0.009, `the shape: ${off.toFixed(4)} of the board off (${k})`);
    let jump = 0;
    for (const l of back.lines) for (let i = 2; i < l.p.length; i += 2) jump = Math.max(jump, Math.hypot(l.p[i] - l.p[i - 2], l.p[i + 1] - l.p[i - 1]));
    ok(jump < 0.03, `points close enough together to be drawn one after another (${jump.toFixed(3)})`);
  });
  long.sort((a, b) => a - b);
  ok(long[long.length >> 1] < 190 && long[long.length - 1] < 480, `short enough for a chat: ${long[long.length >> 1]} letters, ${long[long.length - 1]} at the most`);
});

test("dots, corners, the eraser, circles over the edge, inks from before", () => {
  const lines: Ink[] = [
    { c: INK_COLORS[2], w: BRUSHES[2], p: [0.4, 0.4] },
    { c: INK_COLORS[2], w: BRUSHES[2], p: [0.4, 0.4, 0.4003, 0.4001] },
    { c: INK_COLORS[5], w: BRUSHES[0], p: finger([0.2, 0.8, 0.2, 0.3, 0.7, 0.3, 0.7, 0.8, 0.2, 0.8], 0) },
    { c: INK_ERASER, w: eraserWidth(BRUSHES[1]), p: finger([0.1, 0.5, 0.9, 0.55]) },
    { c: "#ff4d6d", w: 0.0241, p: round(0.9, 0.5, 0.3) },
  ];
  const back = read(write({ word: { list: 0, i: 0 }, lines }))!;
  ok(back?.lines.length === 5, "all of them");
  ok(back.lines[0].p.length === 2 && Math.hypot(back.lines[0].p[0] - 0.4, back.lines[0].p[1] - 0.4) < 0.002, "a dot is a dot");
  ok(strays([0.2, 0.3, 0.7, 0.3, 0.7, 0.8], back.lines[2].p) < 0.004, "a corner is still a corner");
  ok(back.lines[3].c === INK_ERASER && back.lines[3].w === eraserWidth(BRUSHES[1]), "the eraser takes as much off");
  ok(back.lines[4].c === INK_COLORS[1] && Math.max(...back.lines[4].p) > 1.19, "a color that is no more is the nearest there is; a true circle keeps its part over the edge");
  ok(linesIn(back.lines) === 4 && linesIn(back.lines, 3) === 3, "what the eraser does is no line");
  ok(read(write({ word: { list: 0, i: 0 }, lines: [] })) === null, "nothing drawn is nothing to guess");
});

test("an answer says which drawing it answers, and how that went", () => {
  const code = write({ word: { list: 0, i: 3 }, lines: drawings[0] })!;
  const answer: Answer = { to: nameOf(code), at: 4, late: false, tries: 2, turn: 2 };
  const back = read(write({ word: { list: 1, i: 9 }, lines: drawings[1], answer }))!;
  ok(JSON.stringify(back.answer) === JSON.stringify(answer), "all of it comes back");
  const big = read(write({ word: { list: 1, i: 9 }, lines: drawings[1], answer: { to: 2 ** 18 - 1, at: 400, late: true, tries: 90, turn: 1000 } }))!;
  ok(big.answer?.to === 2 ** 18 - 1 && big.answer.at === 63 && big.answer.tries === 7 && big.answer.turn === 63, "more than there is room for is the most there is");
  ok(new Set(drawings.map((l, i) => nameOf(write({ word: { list: 0, i }, lines: l })!))).size === drawings.length, "no two drawings here have the same name");
});

test("a link that lost a part of itself, or that nobody wrote, is no drawing", () => {
  const code = write({ word: { list: 0, i: 3 }, lines: drawings[2] })!;
  for (let n = 0; n < code.length; n++) if (read(code.slice(0, n))) ok(false, `cut to ${n} letters it is still taken for one`);
  let slipped = 0;
  for (let i = 0; i < code.length; i++) if (read(code.slice(0, i) + (code[i] === "A" ? "B" : "A") + code.slice(i + 1))) slipped++;
  ok(slipped <= 1, `one letter wrong is noticed (${slipped} of ${code.length} weren't)`);
  ok([undefined, null, 7, "", "solo", "AAAAAAAA", "<script>", `${code}。`, "a".repeat(5000)].every((x) => read(x) === null), "other things aren't one either");
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const t0 = Date.now();
  for (let k = 0; k < 3000; k++) {
    // (with the check it would need, so that what is behind it is looked at too)
    let s = "I";
    for (let n = 5 + Math.floor(roll() * 300); n; n--) s += letters[Math.floor(roll() * 64)];
    for (const end of ["AA", "zz"]) read(s + end);
  }
  ok(Date.now() - t0 < 6000, `whatever is in the address, the page doesn't stand still (${Date.now() - t0} ms for 6000)`);
});

test("links that have been sent go on opening", () => {
  // (never change these: they stand for the ones in people's chats. A list of words only grows at its end)
  const sent: [string, string, number, boolean][] = JSON.parse(readFileSync(new URL("./fixtures/drawfriend.json", import.meta.url), "utf8"));
  for (const [code, zh, lines, answers] of sent) {
    const back = read(code);
    ok(back && wordOf(back.word).zh === zh && back.lines.length === lines && !!back.answer === answers, `${zh}, ${lines} lines: ${back ? `${wordOf(back.word).zh}, ${back.lines.length}` : "no drawing"}`);
  }
  ok(sent.length >= 4, "some of each kind");
});

test("the tube of ink: a line costs about what it takes, and a scribble still fits", () => {
  for (const lines of drawings.slice(0, 12)) {
    const code = write({ word: { list: 0, i: 1 }, lines })!;
    const cost = lines.reduce((n, l) => n + costOf(l), 0);
    ok(cost > 0.8 * code.length - 12 && cost < 1.25 * code.length + 12, `${Math.round(cost)} for ${code.length} letters`);
  }
  // somebody blackens the whole board: told more roughly, and it goes
  const scribble: Ink[] = Array.from({ length: 26 }, (_, k) => ({ c: INK_COLORS[k % 7], w: BRUSHES[2], p: finger(Array.from({ length: 60 }, (_, i) => (i % 2 ? 0.05 + 0.9 * roll() : 0.05 + 0.9 * roll()))) }));
  const code = write({ word: { list: 0, i: 1 }, lines: scribble.slice(0, 12) });
  ok(!code || (code.length <= MOST && read(code)), "a lot of ink is a link that opens, or none");
  ok(write({ word: { list: 0, i: 1 }, lines: Array(20).fill(scribble).flat() }) === null, "far too much is no link");
});

test("the address keeps its drawing, and nothing else", () => {
  const code = write({ word: { list: 0, i: 3 }, lines: drawings[3] })!;
  const at = (url: string) => {
    const u = new URL(url);
    return parse(u.pathname, u.search);
  };
  const r = at(`${linkOf(code, "https://changle.ca")}&from=friend`);
  ok(r.kind === "game" && r.id === "draw" && r.guess && r.c === code, "the link opens it");
  ok(pathOf(r) === `/g/draw-and-guess/guess?c=${code}`, "and is written back without where it came from");
  const said = at(`${linkOf(code, "https://changle.ca")}。快来`);
  ok(said.kind === "game" && said.c === code, "a full stop a chat took for part of it comes off");
  const none = at("https://changle.ca/g/draw-and-guess/guess");
  ok(none.kind === "game" && none.guess && !none.c && pathOf(none) === "/g/draw-and-guess/guess", "without one it is where a drawing is made");
  ok(at("https://changle.ca/g/undercover/guess").kind === "home", "no other game has such a page");
  ok(!/[-_]$/.test(code), "it doesn't end in a sign that a chat leaves out");
});

test("every word there is can be sent, and has a kind to give as a hint", () => {
  const kinds = new Map<string, string[]>();
  for (const [kind, words] of Object.entries(KIND_WORDS)) for (const zh of words.split(" ")) kinds.set(zh, [...(kinds.get(zh) ?? []), kind]);
  for (const w of [...DRAW_WORDS, ...EYE_WORDS.filter((e) => e.level)]) {
    ok(kinds.get(w.zh)?.length === 1, `${w.zh}: ${kinds.get(w.zh)?.join(" and ") ?? "no kind"}`);
    const at = findWord(w);
    ok(at && wordOf(at).zh === w.zh && wordOf(at).en === w.en, `${w.zh} has its place`);
  }
  ok(DRAW_WORDS.length < 2048 && EYE_WORDS.length < 2048, "as many as the link has numbers for");
  ok(Object.keys(KIND_NAMES).every((k) => k in KIND_WORDS), "every kind has a name");
  ok(findWord({ zh: "没有这个词", en: "No such word" }) === null, "a word that isn't one of ours has none");
});

test("a drawing lights up at a hand's pace, whatever is on it", () => {
  for (const lines of [...drawings, [drawings[0][0]], Array(60).fill(drawings[4][0]) as Ink[]]) {
    const beats = beatsOf(lines);
    ok(beats.length === lines.length && beats.every((b, i) => b.to > b.from && (!i || b.from >= beats[i - 1].to)), "one line after another");
    const whole = beats[beats.length - 1].to;
    ok(whole > 700 && whole < 17_600, `${(whole / 1000).toFixed(1)} s for ${lines.length} lines`);
  }
});

test("guessing: what was right stays, a hint puts a letter in, and there is always a way to the word", () => {
  for (const zh of [true, false])
    for (const w of [DRAW_WORDS.find((x) => x.zh === "长颈鹿")!, DRAW_WORDS.find((x) => x.zh === "猫")!, DRAW_WORDS.find((x) => x.zh === "深夜emo")!, DRAW_WORDS.find((x) => x.en === "Living paycheck to paycheck")!, ...DRAW_WORDS.slice(0, 40)]) {
      const { all, right } = piecesOf(w, zh, 99);
      ok(JSON.stringify(piecesOf(w, zh, 99).all) === JSON.stringify(all), "the same link has the same letters");
      // the wrong way round first
      let t = noTry(right.length);
      const places = right.map((p, i) => all.findIndex((x, k) => x === p && right.slice(0, i).filter((y) => y === p).length === all.slice(0, k).filter((y) => y === p).length));
      ok(places.every((k) => k >= 0) && new Set(places).size === right.length, `${w.zh}: every piece is there (${all.join(" ")})`);
      for (const k of [...places].reverse()) t = put(t, k);
      ok(isFull(t), "each goes into the next empty place");
      const first = judge(t, all, right);
      ok(first.next.at.every((x, i) => (x === null) === !first.next.sure[i]), "the wrong ones come out, the right ones stay");
      t = first.next;
      if (!first.yes) {
        const before = t.sure.filter(Boolean).length;
        t = give(t, all, right);
        ok(t.sure.filter(Boolean).length === before + 1 && t.at.every((x, i) => !t.sure[i] || all[x!] === right[i]), `${w.zh}: a hint is one more letter in its place`);
      }
      ok(new Set(t.at.filter((x) => x !== null)).size === t.at.filter((x) => x !== null).length, "no piece is in two places");
      // and then the rest, from whatever is left
      for (let i = t.at.indexOf(null); i >= 0; i = t.at.indexOf(null)) t = put(t, all.findIndex((p, k) => p === right[i] && !t.at.includes(k)));
      ok(judge(t, all, right).yes, `${w.zh}: and it is right`);
    }
  let t = put(put(noTry(3), 4), 7);
  ok(put(t, 4) === t, "a piece that is in can't go in again");
  t = takeBack(t);
  ok(t.at.join() === "4,," && isEmpty(takeBack(t)) && takeBack(noTry(3)).at.every((x) => x === null), "taken back one at a time, the last first");
  const sure = { at: [4, null, null], sure: [true, false, false] };
  ok(isEmpty(sure) && takeBack(sure) === sure, "one that is right for sure stays in");
  ok(hintsFor(["猫"]) === 1 && hintsFor(["长", "颈", "鹿"]) === 2, "a word of one character has no letter to give away");
});

test("how it went, in both languages", () => {
  const says = (at: number, late = false) => [wentWords({ at, late, tries: 1 }, true), wentWords({ at, late, tries: 1 }, false)].join(" / ");
  ok(says(4) === "第 4 笔就猜中了 / got it on line 4", says(4));
  ok(says(1) === "第一笔就猜中了 / got it on the very first line", says(1));
  ok(says(9, true) === "看完才猜中 / got it at the end", says(9, true));
  ok(says(0, true) === "没猜出来 / couldn't tell", says(0, true));
  const three = threeWords(dice(3), [0, 1, 2]);
  ok(three.map((w) => DRAW_WORDS[w.i].d).join() === "1,2,3" && !three.some((w) => w.i < 3), "three words: an easy one, a middling one, a hard one, and none that was just there");
});

console.log(fails ? `\n${fails} failed` : "\nall ok");
process.exit(fails ? 1 : 0);
