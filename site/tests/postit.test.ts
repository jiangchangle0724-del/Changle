/*
 * 额头便利贴, in the small (src/party/postit/). Run with `npx tsx tests/postit.test.ts`.
 *  1. The head (head.ts), from whole simulated turns of a phone, sixty readings a second: on the
 *     forehead once it is upright and still, not while it is read or carried up; one nod is one
 *     answer, however long it stays down; a laugh is none; the same held upright, on its side or
 *     by a head that rests leaning back; the paper leans with it before it counts.
 *  2. What comes up (words.ts): nothing twice until the deck has run out, then what was seen
 *     longest ago; family mode leaves out the grown-up decks and words; a holiday's deck comes
 *     first while it lasts.
 *  3. The marker pen (scripts/marker_font.py) has every character the decks and the question cards write.
 *  4. A note drawn with a finger (scribble.ts) comes out the other end as it went in, near enough, in
 *     few enough characters.
 *  5. A turn's film (film.ts): its own time stops while the turn is paused, every word is on it from
 *     when it came up to when it went, and the picture is turned once, not twice. The microphone
 *     stays open while it films (lib/audio/core.ts).
 */
import { readFileSync } from "node:fs";
import { decksFor, HEADS_DECKS, inSeason, MARKED, NOTES, wordsOf } from "../src/data/postit";
import { QUESTIONS } from "../src/data/postitQuestions";
import { setRecording, unlockAudio } from "../src/lib/audio/core";
import { FilmClock, Script, turnOf } from "../src/party/postit/film";
import { Head, type Go } from "../src/party/postit/head";
import { padOf } from "../src/party/postit/art";
import { freshIn, pileOf } from "../src/party/postit/words";
import { hasMark, pack, PACK_MAX, path, unpack, type Stroke } from "../src/party/postit/scribble";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

/** the clock, which never goes back */
let t = 1000;
/** A phone moved from pose to pose: [beta, gamma, seconds to get there, seconds held]. A hand shakes a little. */
function play(head: Head, poses: [number, number, number, number][], shake = 0.6) {
  const out: { at: number; go: Go }[] = [];
  const leans: number[] = [];
  let [b, g] = [poses[0][0], poses[0][1]];
  const read = (beta: number, gamma: number) => {
    const k = shake * Math.sin(t / 37);
    const go = head.read(beta + k, gamma + k * 0.5, t);
    if (go) out.push({ at: t, go });
    leans.push(head.lean);
    t += 1000 / 60;
  };
  for (const [tb, tg, move, hold] of poses) {
    const [b0, g0] = [b, g];
    const n = Math.round(move * 60);
    for (let i = 1; i <= n; i++) {
      const s = i / n;
      const e = s * s * (3 - 2 * s);
      read(b0 + (tb - b0) * e, g0 + (tg - g0) * e);
    }
    for (let i = 0; i < hold * 60; i++) read(tb, tg);
    [b, g] = [tb, tg];
  }
  return { got: out.map((x) => x.go).join(" "), at: out.map((x) => x.at), leans };
}

{
  const h = new Head();
  play(h, [[40, 0, 0, 1.5]]);
  ok(!h.raised, "read in the hand (tipped back 50°): not on a forehead");
  play(h, [[40, 0, 0, 0.2], [88, 0, 0.5, 0.3]]);
  ok(!h.raised, "just brought up: not yet");
  play(h, [[88, 0, 0, 0.9]]);
  ok(h.raised, "upright and still for a moment: it is on a forehead");
  const c = new Head();
  play(c, [[80, 0, 0, 0.1], [100, 0, 0.25, 0], [78, 0, 0.25, 0], [100, 0, 0.25, 0], [80, 0, 0.25, 0]]);
  ok(!c.raised, "upright but swinging about: not yet");
}
{
  const h = new Head();
  const r = play(h, [[90, 0, 0, 0.6], [135, 0, 0.25, 0.3], [90, 0, 0.3, 0.6]]);
  ok(r.got === "nod", `a nod is one nod (${r.got})`);
  ok(Math.min(...r.leans) === -1, "and the paper leans all the way with it");
  ok(play(new Head(), [[90, 0, 0, 0.6], [135, 0, 0.25, 3], [90, 0, 0.3, 0.6]]).got === "nod", "head down and kept there: still one");
  ok(play(new Head(), [[90, 0, 0, 0.6], [132, 0, 0.2, 0.05], [90, 0, 0.2, 0.15], [132, 0, 0.2, 0.05], [90, 0, 0.2, 0.3]]).got === "nod nod", "two quick nods are two");
  ok(play(new Head(), [[90, 0, 0, 0.6], [42, 0, 0.3, 0.2], [90, 0, 0.3, 0.5]]).got === "tip", "tipping back passes");
  ok(play(new Head(), [[90, 0, 0, 0.6], [108, 0, 0.15, 0], [74, 0, 0.2, 0], [107, 0, 0.2, 0], [76, 0, 0.2, 0], [90, 0, 0.2, 0.4]]).got === "", "a laugh (17° either way) is nothing");
  ok(play(new Head(), [[90, 0, 0, 0.6], [118, 0, 0.5, 0.5], [90, 0, 0.3, 0.4]]).got === "", "a head bent 28° to hear better is nothing");
  ok(play(new Head(), [[78, 0, 0, 3], [120, 0, 0.3, 0.2], [78, 0, 0.3, 0.5]]).got === "nod", "a head that rests leaning back 12° nods from there");
  ok(play(new Head(), [[78, 0, 0, 3], [58, 0, 0.3, 0.3], [78, 0, 0.3, 0.5]]).got === "", "and 20° further back is not yet a pass");
}
{
  // on its side, the left edge up: "up" points out of the phone's left edge (gamma 90 upright on that side)
  const side = (deg: number): [number, number] => [0, 90 - deg];
  const at = (deg: number, move: number, hold: number): [number, number, number, number] => [...side(deg), move, hold];
  const h = new Head();
  const back = play(h, [at(0, 0, 0.9), at(45, 0.3, 0.2), at(0, 0.3, 0.5)]);
  ok(back.got === "tip", `on its side, tipped back: a pass (${back.got})`);
  ok(h.turn === -90, `and the stage has turned with it (${h.turn})`);
  // (past flat the sensor flips: gamma keeps within 90 and beta comes round to 180)
  const nod = new Head();
  play(nod, [at(0, 0, 0.9)]);
  let got = "";
  for (let i = 1; i <= 20; i++) got += nod.read(180, 90 - (45 * i) / 20, (t += 16)) ?? "";
  ok(got === "nod", `on its side, nodded (${got})`);
}
{
  const h = new Head();
  play(h, [[90, 0, 0, 0.6], [130, 0, 0.3, 0.3]]);
  h.settle();
  ok(!h.ready, "told to settle, nothing counts");
  ok(play(h, [[130, 0, 0, 0.3], [145, 0, 0.2, 0.2]]).got === "", "not even a head already down going further");
  ok(play(h, [[130, 0, 0, 0.1], [90, 0, 0.3, 0.3], [130, 0, 0.3, 0.1]]).got === "nod", "until it has been level again");
}

{
  const deck = HEADS_DECKS[0];
  const all = pileOf(deck, false, {});
  ok(all.length === deck.words.length && new Set(all.map((w) => w.zh)).size === all.length, "a pile has every word of the deck once");
  const now = 1e12;
  const seen = Object.fromEntries(deck.words.slice(0, 5).map((w, i) => [w.zh, now - i * 60_000]));
  const pile = pileOf(deck, false, seen);
  const drawn = pile.slice().reverse();
  ok(drawn.slice(0, all.length - 5).every((w) => !(w.zh in seen)), "words seen tonight are at the bottom");
  ok(drawn.slice(-5).map((w) => w.zh).join() === deck.words.slice(0, 5).map((w) => w.zh).reverse().join(), "and come back longest ago first");
  ok(freshIn(deck, false, seen) === all.length - 5, "what is left to see is counted");
  ok(!!pile[0], "a deck never runs dry");
}
{
  const adults = HEADS_DECKS.filter((d) => d.adult);
  ok(adults.length > 0 && !decksFor(true, "06-15").some((d) => d.adult), "family mode leaves the grown-up decks out");
  ok(HEADS_DECKS.some((d) => wordsOf(d, true).length < d.words.length), "and the grown-up words in the others");
  ok(HEADS_DECKS.filter((d) => !d.adult).every((d) => wordsOf(d, true).length >= 25), "with enough left in every deck");
  ok(decksFor(false, "12-24")[0].id === "xmas" && decksFor(false, "02-05")[0].id === "cny" && !inSeason(decksFor(false, "06-15")[0], "06-15"), "a holiday's deck is first while it lasts");
  ok(decksFor(false, "12-24").length === HEADS_DECKS.length, "and no deck is lost or doubled");
  ok(HEADS_DECKS.every((d) => padOf(d.id)), "every deck has its paper");
  ok([...MARKED].every(([plain, marked]) => marked.replaceAll("｜", "") === plain), "a word's break marks are only marks");
}
{
  const css = readFileSync(new URL("../src/party/postit/paper/marker.css", import.meta.url), "utf8");
  const has = new Set<number>();
  for (const [, a, b] of css.matchAll(/U\+([0-9a-f]+)(?:-([0-9a-f]+))?/g)) for (let c = parseInt(a, 16); c <= parseInt(b ?? a, 16); c++) has.add(c);
  const missing = new Set<string>();
  const words = [...HEADS_DECKS.flatMap((d) => [d.name, ...d.words]), ...NOTES.map((n) => n.t), ...QUESTIONS.map((x) => x.t)];
  for (const w of words) for (const c of w.zh + w.en) if (!has.has(c.codePointAt(0)!)) missing.add(c);
  ok(missing.size === 0, `the marker pen has every character the decks and the question cards write (run scripts/marker_font.py: ${[...missing].join("")})`);
}

{
  // two loops and a dash, at a finger's pace
  const loop = (cx: number, cy: number, r: number, turns: number): Stroke => Array.from({ length: 90 }, (_, i) => [cx + r * Math.cos((i / 89) * turns * 2 * Math.PI) + i, cy + r * Math.sin((i / 89) * turns * 2 * Math.PI)]);
  const drawn: Stroke[] = [loop(300, 400, 180, 1), loop(650, 420, 120, 2), [[100, 800], [500, 803], [900, 800]], [[500, 100]]];
  const line = pack(drawn);
  const back = unpack(line);
  ok(/^[\w~.-]+$/.test(line) && line.length < 700, `plain characters, and few of them (${line.length})`);
  ok(back.length === 4 && back[3].length === 1, "every stroke, and a dot is a dot");
  // every point drawn is close to the line that came out
  const near = ([x, y]: [number, number], s: Stroke) => Math.min(...s.slice(1).map((b, i) => {
    const a = s[i];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
  }), s.length === 1 ? Math.hypot(x - s[0][0], y - s[0][1]) : Infinity);
  const worst = Math.max(...drawn.flatMap((s, i) => s.map((p) => near(p, back[i]))));
  ok(worst < 4, `nowhere more than a hair off (${worst.toFixed(1)} of 1000)`);
  const mess: Stroke[] = Array.from({ length: 60 }, (_, k) => Array.from({ length: 200 }, (_, i): [number, number] => [500 + 480 * Math.sin(i * 1.7 + k), 500 + 480 * Math.cos(i * 2.3 + k * 3)]));
  ok(pack(mess).length <= PACK_MAX && pack(mess).length > 0, "a scribbled-over note still fits");
  ok(unpack("").length === 0 && unpack("A.~~~.????").every((s) => s.every(([x, y]) => x >= 0 && x <= 1000 && y >= 0 && y <= 1000)), "nonsense is nothing, or stays on the note");
  ok(hasMark(drawn) && !hasMark([[[5, 5]]]) && !hasMark([]), "a stray touch is not a drawing");
  ok(path([[1, 1]]).startsWith("M1 1l") && !path(loop(5, 5, 3, 1)).includes("NaN"), "and it draws");
}

{
  const clock = new FilmClock();
  ok(clock.at(500) === 0, "nothing has been filmed before the camera runs");
  clock.start(1000);
  clock.start(1200);
  ok(clock.at(1500) === 500, "started once, however often it is said");
  clock.stop(2000);
  ok(clock.at(9000) === 1000, "a pause isn't in the film");
  clock.start(9000);
  clock.stop(9400);
  clock.stop(9900);
  ok(clock.at(20000) === 1400, "and what comes after it follows straight on");

  const w = HEADS_DECKS[0].words;
  const script = new Script();
  script.word(w[0], -30);
  script.answer(true, 2000);
  script.word(w[1], 2000);
  script.answer(false, 3500);
  script.word(w[2], 3500);
  script.end(null, 6000);
  script.answer(true, 6400);
  ok(script.shots.map((s) => `${s.from}-${s.to} ${s.ok}`).join() === "0-2000 true,2000-3500 false,3500-6000 null", "every word from when it came up to when it went, and the last one still up at the gong");
  const late = new Script();
  late.word(w[0], 0);
  late.word(w[1], 900);
  ok(late.shots[0].to === 900 && late.shots[0].ok === null, "a word nobody answered ends where the next begins");

  ok(turnOf(90, { w: 720, h: 1280 }) === 90 && turnOf(-90, { w: 720, h: 1280 }) === -90, "a phone on its side, its picture lying down: turned like the words");
  ok(turnOf(90, { w: 1280, h: 720 }) === 0, "stood up by the browser already: left alone");
  ok(turnOf(0, { w: 1280, h: 720 }) === 0 && turnOf(180, { w: 720, h: 1280 }) === 180, "a laptop's, and one held upside down");

  const audioSession = { type: "auto" };
  Object.defineProperty(navigator, "audioSession", { value: audioSession, configurable: true });
  setRecording(true);
  const open = audioSession.type;
  unlockAudio();
  ok(open === "play-and-record" && audioSession.type === open, "an iPhone lets the microphone open, and a tap for sound doesn't cut it off");
  setRecording(false);
  ok(audioSession.type === "playback", "and it plays past the silent switch again after");
}

console.log(failed ? `${failed} failure(s)` : "all passed");
process.exit(failed ? 1 : 0);
