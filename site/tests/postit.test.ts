/*
 * 额头便利贴, in the small (src/party/postit/). Run with `npx tsx tests/postit.test.ts`.
 *  1. The head (head.ts), from whole simulated turns of a phone, sixty readings a second: on the
 *     forehead once it is upright and still, not while it is read or carried up; one nod is one
 *     answer, however long it stays down; a laugh is none; the same held upright, on its side or
 *     by a head that rests leaning back; the paper leans with it before it counts.
 *  2. What comes up (words.ts): nothing twice until the deck has run out, then what was seen
 *     longest ago; family mode leaves out the grown-up decks and words; a holiday's deck comes
 *     first while it lasts.
 *  3. The marker pen (scripts/marker_font.py) has every character the decks, the question cards and the game's own
 *     screens write.
 *  4. A note drawn with a finger (scribble.ts) comes out the other end as it went in, near enough, in
 *     few enough characters.
 *  5. A turn's film (film.ts): its own time stops while the turn is paused, every word is on it from
 *     when it came up to when it went, and the picture is turned once, not twice. A phone that says it
 *     can record and gives nothing is found out before the turn. The microphone stays open while it
 *     films (lib/audio/core.ts).
 *  6. A pad people write themselves (own.ts): a pasted list comes apart, a deck comes out of its link as
 *     it went in and nothing else does, a friend's stays face down until it is read, and a long phrase
 *     breaks between its words (paper/pieces.ts).
 *  7. Sides (teams.ts): dealt round the table, still right when somebody comes or goes.
 *  8. Face to face (duel.ts): who looks, who asks, what they are told, who has won, and the way back
 *     from a tap beside it.
 *  9. A phone each (pair.ts): a pile in two halves, and the one half through a QR code and out again.
 * 10. A phone that stays on a forehead (worn.ts), turned about in space as a hand turns it: up only when
 *     it is up, covered before anybody can read it, back when it is back, and still through a nod, a
 *     laugh and a look aside.
 */
import { readdirSync, readFileSync } from "node:fs";
import { decksFor, HEADS_DECKS, inSeason, MARKED, NOTES, wordsOf } from "../src/data/postit";
import { QUESTIONS } from "../src/data/postitQuestions";
import { setRecording, unlockAudio } from "../src/lib/audio/core";
import { FilmClock, filmTypes, Script, turnOf, whatRecords } from "../src/party/postit/film";
import { Head, type Go } from "../src/party/postit/head";
import { padOf } from "../src/party/postit/art";
import { asDeck, blank, giftIn, hasIt, OWN, packDeck, read, unpackDeck, withWords, wordsIn, type OwnDeck } from "../src/party/postit/own";
import { pieces } from "../src/party/postit/paper/pieces";
import { freshIn, pileOf } from "../src/party/postit/words";
import { hasMark, pack, PACK_MAX, path, unpack, type Stroke } from "../src/party/postit/scribble";
import * as duel from "../src/party/postit/duel";
import { dealPair, halves, packPair, pairIn, unpackPair } from "../src/party/postit/pair";
import { facingOf, Worn } from "../src/party/postit/worn";
import { cross, dealOut, mostTeams, tidy, upFor } from "../src/party/postit/teams";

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
  ok(["12-27", "12-31", "01-01", "01-02"].every((d) => decksFor(false, d)[0].id === "nye") && decksFor(false, "12-26")[0].id === "xmas" && !inSeason(decksFor(false, "01-03")[0], "01-03"), "New Year's Eve takes over from Christmas and goes on past midnight");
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
  // what its own screens say in the same pen (是, 猜中了, 粉队): cut from the same files as the script reads
  const own = new URL("../src/party/postit/", import.meta.url);
  const said = readdirSync(own, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f)).map((f) => readFileSync(new URL(f.replaceAll("\\", "/"), own), "utf8")).join("");
  const gone = new Set([...said].filter((c) => /[\u4e00-\u9ffe]/.test(c) && !has.has(c.codePointAt(0)!)));
  ok(gone.size === 0, `and every character the game's own screens write (${[...gone].join("")})`);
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

  // a recorder that takes every kind of film, and has pictures only for the ones in `real`
  let real: string[] = [];
  const asked: string[] = [];
  class Recorder {
    static isTypeSupported = (t: string) => t.startsWith("video/mp4");
    state = "inactive";
    ondataavailable = (_: { data: { size: number } }) => {};
    onstop = () => {};
    constructor(_: unknown, private readonly o: { mimeType: string }) {
      asked.push(o.mimeType);
    }
    start() {
      this.state = "recording";
      this.ondataavailable({ data: { size: 1219 } });
      if (real.includes(this.o.mimeType)) setTimeout(() => this.ondataavailable({ data: { size: 60_000 } }), 5);
    }
    stop() {
      this.state = "inactive";
      this.ondataavailable({ data: { size: 0 } });
      this.onstop();
    }
  }
  Object.assign(globalThis, { MediaRecorder: Recorder });
  const [best, next] = filmTypes();
  ok(/avc1\.42E028/.test(best) && filmTypes().every((t) => !/42E01E/.test(t)), "720p is asked for in a level that holds it");
  real = [best, next];
  ok((await whatRecords({} as MediaStream, 60)) === best && asked.length === 1, "what works is kept, and nothing else is tried");
  real = [next];
  ok((await whatRecords({} as MediaStream, 60)) === next, "one that gives nothing but a header is passed over");
  real = [];
  ok((await whatRecords({} as MediaStream, 60)) === best, "and if none does, the best may yet");

  const audioSession = { type: "auto" };
  Object.defineProperty(navigator, "audioSession", { value: audioSession, configurable: true });
  setRecording(true);
  const open = audioSession.type;
  unlockAudio();
  ok(open === "play-and-record" && audioSession.type === open, "an iPhone lets the microphone open, and a tap for sound doesn't cut it off");
  setRecording(false);
  ok(audioSession.type === "playback", "and it plays past the silent switch again after");
}

{
  const list = wordsIn("1. 老王的假发\n2、楼下奶茶店\n- 阿May的狗\n3.14\n\n  New   York \t老王的假发, new york；KTV｜包厢");
  ok(list.join("|") === "老王的假发|楼下奶茶店|阿May的狗|3.14|New York|KTV|包厢", `a pasted list comes apart: no numbers, no dashes, nothing twice (${list.join("|")})`);
  ok(wordsIn("老王 小李 小张").length === 3 && wordsIn("New York City").length === 1 && wordsIn("周杰伦 演唱会").length === 1, "names in a row are a list, a phrase is not");
  ok(wordsIn("a\u202eb\u0007c\u200b") [0] === "a b c" && wordsIn("好".repeat(80))[0].length === OWN.chars, "nothing hidden in it, and none longer than a note takes");
  ok(wordsIn("Mia", ["mia"]).length === 0, "what is up already isn't put up again");

  const zh = { name: "我们公司", words: ["老王的假发", "去年圣诞节那次唱歌", "🎂 生日蛋糕", "iPhone 充电线", "Karaoke"] };
  const en = { name: "", words: ["Dave's wig", "That ski trip", "IKEA meatballs"] };
  const round = [zh, en].every((d) => JSON.stringify(unpackDeck(packDeck(d))) === JSON.stringify(d));
  ok(round && packDeck(zh)[0] === "w" && packDeck(en)[0] === "u" && /^[A-Za-z0-9_-]+$/.test(packDeck(zh)), "a deck comes out of its link as it went in, Chinese in two bytes each");
  const most = { name: "满", words: Array.from({ length: OWN.words }, (_, i) => `第${i}个很长很长的词`) };
  ok(packDeck(most).length < 4000 && unpackDeck(packDeck(most))?.words.length === OWN.words, `a full one still fits in a link (${packDeck(most).length} letters)`);
  // (cut in its very last word, every word is there and nobody could tell)
  const short = Array.from({ length: packDeck(zh).length - 1 }, (_, i) => packDeck(zh).slice(0, i));
  ok([...short, "u***", "q" + packDeck(en).slice(1)].every((c) => (unpackDeck(c)?.words.length ?? zh.words.length) === zh.words.length) && giftIn("#pad=wAAA") === "broken" && giftIn("#/g/postit") === null && giftIn("") === null, "a link cut short is said to be, and any other is none of ours");
  ok(unpackDeck(packDeck({ name: "x".repeat(90), words: Array.from({ length: 400 }, (_, i) => `w${i}`) }))?.words.length === OWN.words, "one somebody made by hand gets no more room than ours");

  const mine: OwnDeck[] = [];
  for (let i = 0; i < 8; i++) mine.push({ ...blank(mine), words: [`w${i}`] });
  ok(new Set(mine.slice(0, 6).map((d) => padOf(d.id))).size === 6 && new Set(mine.map((d) => d.id)).size === 8, "each new pad is another colour until they run out");
  ok(asDeck(mine[0]).group === "own" && wordsOf(asDeck({ ...mine[0], words: ["啤酒"] }), true).length === 1, "and family mode leaves what they wrote themselves alone");
  ok(hasIt(mine, { words: ["w3"] }) === mine[3] && !hasIt(mine, { words: ["w3", "w4"] }), "the same pad sent twice is known");

  const both = wordsIn("Bubble tea = 奶茶\n老王的假发＝Dave's wig\n奶茶\n1+1=2\nNew York=纽约=NYC");
  ok(both.join("|") === "奶茶=Bubble tea|老王的假发=Dave's wig|1+1=2|New York=纽约=NYC", `a word in both languages is one word (${both.join("|")})`);
  const two = asDeck({ ...mine[0], words: both }).words;
  ok(two[0].zh === "奶茶" && two[0].en === "Bubble tea" && two[2].zh === "1+1=2" && two[2].en === "1+1=2" && JSON.stringify(unpackDeck(packDeck({ name: "", words: both }))?.words) === JSON.stringify(both), "and says each in its own, through a link too");

  const gift: OwnDeck = { ...mine[0], words: both, shut: both };
  const once = read(gift, ["奶茶", "别的"]);
  ok(once.shut?.length === 3 && !once.shut.includes(both[0]) && once.words.length === 4 && withWords(once, both.slice(1)).shut?.length === 3 && withWords(once, [both[1]]).shut?.length === 1, "a friend's words lie face down until they are read");
  ok(!("shut" in read(gift, both)) && !("shut" in withWords(gift, ["新的"])), "and a pad with none left is like any other");

  const cut = (t: string) => pieces(t).map((p) => p.text).join("/");
  ok(cut("公司年会抽奖") === "公司年会/抽奖" && cut("永远修不好的打印机") === "永远修/不好的/打印机" && cut("《泰坦尼克号》的结尾") === "《泰坦尼克号》的/结尾", `a long one breaks between its words (${cut("公司年会抽奖")}, ${cut("永远修不好的打印机")}, ${cut("《泰坦尼克号》的结尾")})`);
  ok(cut("老王的假发") === "老王的假发" && cut("New York") === "New/York" && pieces("上次在温哥华岛露营的时候大家一起迷路的那个晚上").length <= 9, "a short one stays whole");
}

/* ---------- 7. sides */
{
  const ids = ["a", "b", "c", "d", "e"];
  const two = dealOut(ids, 2);
  ok(JSON.stringify(two) === '[["a","c","e"],["b","d"]]', "sides are dealt round the table: whoever sits next to you is against you");
  ok(JSON.stringify(cross(two, "c")) === '[["a","e"],["b","d","c"]]' && JSON.stringify(cross(cross(two, "c"), "c")) === '[["a","e","c"],["b","d"]]', "a tap takes somebody over to the next side, and back");
  ok(JSON.stringify(tidy(cross(two, "a"), ["a", "b", "c", "e", "f"], 2)) === '[["c","e","f"],["b","a"]]', "somebody left, somebody came: the rest stay on their side, and the smaller one gets the newcomer");
  ok(tidy(two, ids, 3).length === 3 && tidy(two, ids, 3).flat().length === 5, "another number of sides: dealt again, nobody left out");
  ok(mostTeams(4) === 2 && mostTeams(5) === 2 && mostTeams(6) === 3 && mostTeams(8) === 4 && mostTeams(15) === 4, "a side has two people at least, and there are four sides at most");
  ok([0, 1, 2, 3].map((r) => upFor(["b", "d"], r)).join("") === "bdbd" && upFor([], 1) === undefined, "everybody on a side goes up in turn");
}

/* ---------- 8. face to face */
{
  const words: [{ zh: string; en: string }, { zh: string; en: string }] = [{ zh: "长颈鹿", en: "Giraffe" }, { zh: "企鹅", en: "Penguin" }];
  let d = duel.facing(words);
  ok(d.step === "peek" && d.looks === 0 && d.asks === 0, "first one of them looks at the other's word");
  d = duel.looked(d);
  ok(d.step === "peek" && d.looks === 1, "then the other one");
  d = duel.looked(d);
  ok(d.step === "board" && d.asks === 0, "then they ask");
  const q = duel.offer(d, 0, "animals")!;
  ok(q.kind === "animal", `whoever can't think of a question is offered one about the deck they play, whose name they have been told (${q.t.zh})`);
  d = duel.setAside(d, q.id);
  const r = duel.offer(d, 0, "animals")!;
  ok(r.id !== q.id && r.kind === "animal" && JSON.stringify(duel.offer(d, 1, "animals")) === JSON.stringify(duel.offer(duel.facing(words), 1, "animals")), "not that one: another, and the other side's stays as it was");
  d = duel.push(d, r.id);
  ok(d.card === r.id && duel.push(d, "fly").card === r.id, "one card goes over at a time");
  d = duel.answered(d, true);
  ok(d.asks === 1 && d.card === null && JSON.stringify(d.said[0]) === JSON.stringify([{ yes: true, q: r.id }]), "the answer is theirs to keep, and the other one asks");
  ok(duel.offer(d, 0, "animals")!.id !== r.id, "what they know isn't offered again");
  d = duel.answered(d, false);
  ok(JSON.stringify(d.said[1]) === '[{"yes":false}]' && d.asks === 0, "a question said out loud only leaves a yes or a no");
  ok(duel.mended(d, 1).said[1][0].yes === true && duel.mended(d, 1).asks === 0, "a tap on the last answer turns it round, and nobody loses their turn");
  const p = duel.facing(words);
  const person = { ...p, step: "board" as const, said: [[{ yes: true, q: "person" }], []] as duel.Duel["said"] };
  ok(duel.offer(person, 0, "mix")!.kind === "person", "a person now: what is offered next is about people");
  const again = duel.lookAgain(d, 1);
  ok(again.step === "peek" && again.looks === 1 && duel.looked(again).step === "board" && duel.looked(again).asks === 0, "forgotten: one of them looks once more, and it goes on where it was");
  const won = duel.gotIt(d);
  ok(won.step === "won" && won.won === 0 && won.wins.join() === "1,0", "whoever asks has said their own word: a point for their side");
  ok(JSON.stringify(duel.notYet(won)) === JSON.stringify(d), "a tap beside it is taken back, point and all");
  ok(duel.turned(won).step === "over" && duel.answered(duel.turned(won), true).step === "over", "the note is off: over, and nothing more counts");
  const none = duel.giveUp(d);
  ok(none.step === "over" && none.won === null && none.wins.join() === "0,0", "neither gets it: no points");
  ok(duel.facing(words, 1, [1, 0]).asks === 1, "whoever started starts second the next time");
  ok(duel.rounds([["a"], ["b"]]) === 0 && duel.rounds([["a", "c", "e"], ["b", "d"]]) === 3, "one against one goes on as long as they like; sides until everybody has been up");
  ok(duel.last(duel.facing(words, 2), [["a", "c", "e"], ["b", "d"]]) && !duel.last(duel.facing(words, 9), [["a"], ["b"]]), "and it knows the last pair");
  const deck = words[0];
  ok(duel.covered(deck, true, 0) === "" && duel.covered(deck, true, 1) === "□□□" && duel.covered(deck, true, 2) === "长□□" && duel.covered({ zh: "x", en: "Harry Potter's hat" }, false, 2) === "H□□□□ □□□□□□'□ □□□", "a hint says how long the word is, the next one how it begins");
  const hints = duel.hinted(duel.hinted(duel.hinted(d)));
  ok(hints.hints === duel.HINTS, "and there are no more than that");
}

{
  for (const deck of HEADS_DECKS) {
    const [mine, theirs] = halves(pileOf(deck, false, {}));
    const back = unpackPair(packPair(deck, theirs));
    if (!back || back.deck !== deck.id || JSON.stringify(back.words) !== JSON.stringify(theirs)) ok(false, `${deck.id}: the other phone gets its half in the order it was dealt`);
    if (mine.length + theirs.length !== Math.min(128, deck.words.length) || mine.some((w) => theirs.includes(w)) || Math.abs(mine.length - theirs.length) > 1) ok(false, `${deck.id}: two halves, no word in both`);
  }
  const people = HEADS_DECKS.find((d) => d.id === "people")!;
  const pile = pileOf(people, false, {});
  const [mine, theirs] = halves(pile);
  ok(mine[0] === pile[pile.length - 1] && theirs[0] === pile[pile.length - 2], "a pile is dealt out by turns from its end: what hasn't been seen tonight comes first");
  const code = packPair(people, theirs);
  ok(code.length < 40 && !theirs.some((w) => code.includes(w.en) || code.includes(w.zh)), `the code is short, and gives nothing away (${code})`);
  ok(JSON.stringify((pairIn(`#vs=${code}`) as { words: unknown }).words) === JSON.stringify(theirs) && pairIn("#pad=u06abc") === null && pairIn("") === null, "it comes out of the link's end, and no other link is taken for one");
  ok(pairIn("#vs=people.") === "broken" && pairIn("#vs=nothing.0123") === "broken" && pairIn("#vs=own.u03zz") === "broken" && pairIn("#vs=") === "broken", "a link that lost something on its way says so");
  const own = asDeck({ id: "own-lime-abcd", name: "我们公司", words: ["老王的假发", "奶茶=Bubble tea", ...Array.from({ length: 60 }, (_, i) => `第${i}次团建`)] });
  const ownPile = pileOf(own, false, {});
  const dealt = dealPair(own, ownPile);
  const got = unpackPair(dealt.code);
  ok(dealt.words.length >= 6 && got?.words.length === dealt.words.length && !got.words.some((w) => dealt.words.some((x) => x.zh === w.zh)) && got.words[0].zh === ownPile[ownPile.length - 2].zh && got.name.zh === "我们公司", `words people wrote go along whole, as many as a code can take (${got?.words.length} each)`);
  const long = asDeck({ id: "own-lime-abcd", name: "很长很长的一本名字啊", words: Array.from({ length: 40 }, (_, i) => `${"长".repeat(20)}${i}=${"long ".repeat(6)}${i}`) });
  ok(dealt.code.length <= 260 && dealPair(long, pileOf(long, false, {})).code.length < 520, `and never so many that a camera can't read it (${dealt.code.length} letters, ${dealPair(long, pileOf(long, false, {})).code.length} with the longest there are)`);
  ok(dealPair(people, pile).words.length === 24, "a deck of ours goes as numbers: all of it");
}
{
  // a phone somewhere in space: which way its screen looks from above, how far up, and how it is held (0 upright, 90 on its side)
  type Pose = { yaw: number; up: number; roll?: number };
  const R = Math.PI / 180;
  /** what the phone says of it: alpha, beta and gamma, as the standard makes them of a rotation */
  const says = ({ yaw, up, roll = 0 }: Pose): [number, number, number] => {
    const [a, b, c] = [yaw * R, up * R, roll * R];
    const n = [Math.sin(a) * Math.cos(b), -Math.cos(a) * Math.cos(b), Math.sin(b)];
    const u = [-Math.sin(a) * Math.sin(b), Math.cos(a) * Math.sin(b), Math.cos(b)];
    const r = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]];
    const x = r.map((v, i) => v * Math.cos(c) - u[i] * Math.sin(c));
    const y = u.map((v, i) => v * Math.cos(c) + r[i] * Math.sin(c));
    const beta = Math.asin(Math.max(-1, Math.min(1, y[2])));
    // (dead straight, the first and the last of them turn it the same way: it is all put down to the first)
    if (Math.abs(y[2]) > 1 - 1e-12) return [Math.atan2(x[1], x[0]) / R, beta / R, 0];
    if (n[2] > 0) return [Math.atan2(-y[0], y[1]) / R, beta / R, Math.atan2(-x[2], n[2]) / R];
    return [Math.atan2(y[0], -y[1]) / R, (y[2] >= 0 ? Math.PI - beta : -Math.PI - beta) / R, Math.atan2(x[2], -n[2]) / R];
  };
  const near = (a: number, b: number) => Math.abs(((((a - b + 180) % 360) + 360) % 360) - 180) < 0.01;
  ok([0, 37, 90, 170, -120].every((yaw) => [-40, -5, 0, 5, 50].every((up) => [0, 30, 90, -90, 180].every((roll) => near(facingOf(...says({ yaw, up, roll }))!, yaw - 90)))), "which way the screen looks is told from the phone's three angles, however it is held and right through where they jump");
  ok(facingOf(...says({ yaw: 0, up: 85 })) === null && facingOf(null, 90, 0) === null, "but not when it looks at the ceiling, or can't tell");

  /** Poses one after the other: seconds to get there, seconds held. */
  const go = (w: Worn, steps: [Pose, number, number][], from: Pose, blind = false) => {
    const out: { what: "up" | "off"; at: number; pose: Pose }[] = [];
    let p = from;
    const one = (q: Pose) => {
      const k = 0.7 * Math.sin(t / 41);
      const [a, b, c] = says({ yaw: q.yaw + k, up: q.up + k * 0.8, roll: q.roll });
      const what = w.read(blind ? null : a, b, c, t);
      if (what) out.push({ what, at: t, pose: q });
      t += 1000 / 60;
    };
    for (const [to, move, hold] of steps) {
      const was = p;
      const n = Math.round(move * 60);
      for (let i = 1; i <= n; i++) {
        const e = (i / n) ** 2 * (3 - (2 * i) / n);
        one((p = { yaw: was.yaw + (to.yaw - was.yaw) * e, up: was.up + (to.up - was.up) * e, roll: to.roll }));
      }
      for (let i = 0; i < hold * 60; i++) one(to);
      p = to;
    }
    return { out, said: out.map((x) => x.what).join(" "), p };
  };
  for (const roll of [0, 90, -90]) {
    const how = roll ? `on its side (${roll})` : "upright";
    const reading: Pose = { yaw: 180, up: 45, roll };
    const worn: Pose = { yaw: 0, up: 2, roll };
    const fresh = () => {
      const w = new Worn();
      w.again();
      return w;
    };
    const up = (w: Worn) => go(w, [[worn, 0.7, 1.2]], reading);
    let w = fresh();
    ok(go(w, [[reading, 0, 1], [{ yaw: 178, up: 6, roll }, 0.4, 1.5]], reading).said === "" && go(w, [[worn, 0.8, 1]], { yaw: 178, up: 6, roll }).said === "up", `${how}: read held up straight, it waits; on the forehead, it goes up`);
    ok(go(w, [[{ yaw: 3, up: -26, roll }, 0.3, 0.1], [worn, 0.3, 0.4], [{ yaw: -4, up: 30, roll }, 0.35, 0.5], [worn, 0.4, 0.4], [{ yaw: 48, up: 4, roll }, 0.3, 0.6], [worn, 0.3, 0.3], [{ yaw: 75, up: 0, roll }, 14, 1]], worn).said === "", `${how}: a nod, a laugh, a look aside and a slow turn leave it up`);
    for (const [name, way] of [["swung round", [[{ yaw: 180, up: 48, roll }, 0.55, 1]]], ["tipped over first", [[{ yaw: 10, up: -80, roll }, 0.35, 0.05], [{ yaw: 180, up: 50, roll }, 0.4, 1]]], ["brought down slowly", [[{ yaw: 180, up: 40, roll }, 2.4, 1]]], ["swung round without tilting it", [[{ yaw: 185, up: 5, roll }, 0.5, 1]]]] as [string, [Pose, number, number][]][]) {
      w = fresh();
      up(w);
      const got = go(w, way, worn);
      ok(got.said === "off" && Math.cos(got.out[0].pose.yaw * R) * Math.cos(got.out[0].pose.up * R) > 0, `${how}: ${name}, it is covered before they can read it (at ${got.out[0] && Math.round(got.out[0].pose.yaw)}° round, ${got.out[0] && Math.round(got.out[0].pose.up)}° up)`);
    }
    w = fresh();
    up(w);
    const nod: [Pose, number, number][] = [[{ yaw: 0, up: -18, roll }, 0.16, 0], [{ yaw: 0, up: 14, roll }, 0.2, 0]];
    const no: [Pose, number, number][] = [[{ yaw: 28, up: 0, roll }, 0.2, 0], [{ yaw: -28, up: 0, roll }, 0.24, 0]];
    ok(go(w, [...nod, ...nod, ...nod, [worn, 0.2, 0.5], ...no, ...no, ...no, [worn, 0.2, 0.5]], worn).said === "", `${how}: nodding yes and shaking their head for no leave it up`);
    w = fresh();
    up(w);
    go(w, [[{ yaw: 180, up: 45, roll }, 0.6, 1]], worn);
    ok(go(w, [[{ yaw: 176, up: 4, roll }, 0.5, 4]], { yaw: 180, up: 45, roll }).said === "", `${how}: covered, it stays covered while they read what is on it, held up straight or not`);
    ok(go(w, [[{ yaw: 12, up: 3, roll }, 0.7, 1.2]], { yaw: 176, up: 4, roll }).said === "up", `${how}: back on the forehead, it goes on`);
    w = fresh();
    up(w);
    w.down();
    ok(go(w, [[worn, 0, 3]], worn).said === "" && go(w, [[reading, 0.6, 0.5], [worn, 0.7, 1.2]], worn).said === "up", `${how}: covered by a finger while it is up, it stays covered till it has been down`);
    w = fresh();
    ok(go(w, [[worn, 0.7, 1.2]], reading, true).said === "up" && go(w, [[reading, 0.6, 1], [{ yaw: 180, up: 3, roll }, 0.4, 3]], worn, true).said === "off" && !w.knows, `${how}: a phone that can't tell where it is turned goes up, is covered, and waits to be told`);
  }
  // hundreds of hands, no two alike: how near does the screen come to facing them (their eyes are above it) before it is covered?
  let dice = 11;
  const any = (a: number, b: number) => a + ((b - a) * (dice = (dice * 1103515245 + 12345) % 2147483648)) / 2147483648;
  const hands = (via: ((side: number) => Pose) | null, slow: [number, number]) => {
    const least: number[] = [];
    for (let i = 0; i < 250; i++) {
      const [w, side] = [new Worn(), any(0, 1) < 0.5 ? 1 : -1];
      w.again();
      const worn: Pose = { yaw: any(-8, 8), up: any(-8, 12) };
      go(w, [[worn, 0.6, 1.2]], { yaw: 180, up: 45 });
      const s = any(...slow);
      const read: Pose = { yaw: side * any(150, 200), up: any(15, 65) };
      const eyes = [any(155, 205), any(15, 50)];
      let near = 180;
      const from = t;
      const got = go(w, via ? [[via(side), s / 2, 0], [read, s / 2, 0.3]] : [[read, s, 0.3]], worn).out[0];
      // (it is gone two pictures later)
      for (const q of got ? path(via ? [worn, via(side), read] : [worn, read], s, (got.at - from) / 1000 + 0.033) : [read]) {
        const c = Math.sin(q.up * R) * Math.sin(eyes[1] * R) + Math.cos(q.up * R) * Math.cos(eyes[1] * R) * Math.cos((q.yaw - eyes[0]) * R);
        near = Math.min(near, Math.acos(Math.max(-1, Math.min(1, c))) / R);
      }
      least.push(near);
    }
    return least.sort((a, b) => a - b);
  };
  /** the way it has gone after so many seconds */
  const path = (poses: Pose[], s: number, until: number): Pose[] => {
    const legs = poses.length - 1;
    return Array.from({ length: 40 }, (_, i) => {
      const at = Math.min(legs - 1e-9, ((until * i) / 39 / s) * legs);
      const [k, e] = [Math.floor(at), (at % 1) ** 2 * (3 - 2 * (at % 1))];
      return { yaw: poses[k].yaw + (poses[k + 1].yaw - poses[k].yaw) * e, up: poses[k].up + (poses[k + 1].up - poses[k].up) * e };
    });
  };
  for (const [name, via, slow] of [["swung round", null, [0.3, 2.2]], ["very slowly", null, [2.5, 7]], ["over the top", (side: number) => ({ yaw: side * 25, up: 75 }), [0.4, 2]], ["tipped over", (side: number) => ({ yaw: side * 30, up: -70 }), [0.4, 2]]] as [string, ((side: number) => Pose) | null, [number, number]][]) {
    const least = hands(via, slow);
    ok(least[0] > 45 && least[Math.floor(least.length / 50)] > 60, `${least.length} hands take it down, ${name}: nobody has read it (at the worst ${Math.round(least[0])}° away from facing them, for most of them ${Math.round(least[least.length >> 1])}°)`);
  }
  // picked up from the table it lay on when they pressed the button, straight to the forehead
  const w = new Worn();
  w.again();
  ok(go(w, [[{ yaw: 0, up: 0 }, 0.8, 1]], { yaw: 40, up: 88 }).said === "up", "from the table straight up, too");
}

console.log(failed ? `${failed} failure(s)` : "all passed");
process.exit(failed ? 1 : 0);
