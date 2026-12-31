/* 传画 (你画我猜, everyone drawing at once): run with `npx tsx tests/drawpass.test.ts` */
import { DRAW_SCENES } from "../src/data/drawScenes";
import { DOODLES } from "../src/data/drawDoodles";
import { DRAW_WORDS } from "../src/data/drawGuess";
import { linesOf, packLines } from "../src/party/draw/lines";
import type { Ink } from "../src/party/draw/Replay";
import { AWAY_MS, DRAW_MS, GUESS_MS, HAND_MS, LATE_MS, LAUGH_MS, pageMs, SAID_MOST, saidIn, stepsFor, toldMs, WORD_MS, type PassView, type Said } from "../src/shared/drawPass";
import { agrees, known } from "../src/shared/engine/games/passWords";
import { freshRoom, RoomEngine, type Output } from "../src/shared/engine/room";
import { INK_MOST, isInk } from "../src/shared/inkCode";
import { INK_COLORS, INK_ERASER, type DrawView, type PenaltyEvent, type RoomEvent } from "../src/shared/protocol";
import { publicView } from "../src/tv/views";

let failures = 0;
let checks = 0;
function ok(cond: unknown, msg: string) {
  checks++;
  if (!cond) {
    failures++;
    console.log("  FAIL:", msg);
  }
}
function test(name: string, fn: () => void) {
  const before = failures;
  try {
    fn();
  } catch (e) {
    failures++;
    console.log("  THREW:", (e as Error).stack);
  }
  console.log(`${failures === before ? "ok  " : "FAIL"} ${name}`);
}

let clock = 5_000_000;
let seed = 11;
const host = { now: () => clock, rand: () => ((seed = (seed * 16807) % 2147483647) / 2147483647) };

/** A drawing nobody else makes: `n` tells them apart. */
const ink = (n: number) => packLines([{ c: INK_COLORS[n % 7], w: 0.024, p: [0.1, 0.1, 0.2 + (n % 50) / 100, 0.5, 0.8, 0.2 + (n % 30) / 100] }]);

function table(n: number) {
  const eng = new RoomEngine(freshRoom("ABCD", clock), host);
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  eng.hello(ids[0], "Host", true);
  for (const id of ids.slice(1)) eng.hello(id, id.toUpperCase(), false);
  eng.flush();
  const events: RoomEvent[] = [];
  const took = (o: Output) => {
    events.push(...o.events);
    return o;
  };
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    eng.act(pid, { a: "g", g: { x, ...rest } });
    return took(eng.flush());
  };
  const v = (pid: string): PassView => (eng.view(pid).game as DrawView).pass!;
  const wait = (ms: number) => {
    // (in small pieces, as the server's clock does it: one thing due after another)
    for (let left = ms; left > 0; left -= 250) {
      clock += Math.min(250, left);
      eng.due();
      took(eng.flush());
    }
  };
  eng.act("p0", { a: "start", game: "draw" });
  took(eng.flush());
  const pens = () => events.filter((e): e is PenaltyEvent => e.k === "penalty");
  return { eng, ids, g, v, wait, events, pens };
}
type Table = ReturnType<typeof table>;

/** Everyone does this step's page: `say` for what they take a drawing for. */
let drawings = 0;
function step(t: Table, say: (pid: string, book: Said) => string = () => "披萨", who = t.v("p0").order) {
  const { phase, step } = t.v(who[0]);
  for (const pid of who) {
    const task = t.v(pid).task!;
    if (phase === "word") t.g(pid, "word", { k: 0 });
    else if (phase === "draw") t.g(pid, "page", { n: step, ink: ink(drawings++), final: true });
    else t.g(pid, "page", { n: step, text: say(pid, task.ink ?? ""), final: true });
  }
}
/** The books are told, to the last page of the last of them. */
const tell = (t: Table) => {
  for (let i = 0; i < 4000 && t.v("p0").phase === "show"; i++) t.wait(250);
};

test("a word, a drawing, what it's taken for, a drawing of that…: everyone has one page at every step, and never their own of the step before", () => {
  for (const n of [3, 4, 5, 6, 7, 8, 11, 15]) {
    const t = table(n);
    t.g("p1", "way", { w: "pass" });
    ok(!(t.eng.view("p0").game as DrawView).pass, `${n}: only the host changes how it's played`);
    t.g("p0", "way", { w: "pass" });
    ok(t.v("p0").phase === "word" && t.v("p0").order.length === n && new Set(t.v("p0").order).size === n, `${n}: everyone is in it, once`);
    const words = new Map(t.ids.map((id) => [id, t.v(id).task!.choices!.map((c) => c.said.zh)]));
    ok(new Set([...words.values()].flat()).size === 3 * n, `${n}: nobody is offered a word somebody else is`);
    ok([...t.ids].every((id) => t.v(id).task!.choices!.map((c) => c.d).join() === "1,2,3"), `${n}: an easy one, a harder one, a silly one`);
    step(t);
    ok(t.v("p0").phase === "draw" && t.v("p0").steps === stepsFor(n), `${n}: all chosen, they draw at once (${t.v("p0").steps} steps)`);
    ok(t.v("p0").steps % 2 === 0, `${n}: a book ends with what somebody took it for`);
    for (const id of t.ids) ok(saidIn(t.v(id).task!.said!, true) === words.get(id)![0], `${n}: ${id} draws the word they chose`);
    const seen = new Map<string, string[]>();
    for (let k = 0; k < stepsFor(n); k++) {
      const { phase, order, endsAt } = t.v("p0");
      ok(phase === (k % 2 ? "guess" : "draw") && t.v("p0").step === k, `${n}: step ${k} is a ${k % 2 ? "guess" : "drawing"}`);
      ok(endsAt === clock + HAND_MS + (k % 2 ? GUESS_MS : DRAW_MS), `${n}: with its own time`);
      for (const id of order) {
        const task = t.v(id).task!;
        ok(!(k && task.from === id), `${n}: nobody goes on with their own page`);
        ok(task.to === order[(order.indexOf(id) + 1) % n], `${n}: it goes to the next one round the table`);
        ok(k % 2 ? isInk(task.ink) && task.said === undefined : task.said !== undefined && task.ink === undefined, `${n}: a page to do, and nothing that gives it away`);
      }
      const before = new Map(order.map((id) => [id, t.v(id).task!]));
      step(t, (id) => `猜${k}${id}`);
      // what each of them put on the page is what the next one gets
      if (k + 1 < stepsFor(n))
        for (const id of order) {
          const next = t.v(before.get(id)!.to).task!;
          ok(next.from === id && (k % 2 ? next.said === `猜${k}${id}` : isInk(next.ink)), `${n}: it's on the next one's phone`);
        }
      void seen;
    }
    ok(t.v("p0").phase === "show", `${n}: then the books are told`);
  }
});

test("nobody can see what isn't theirs: not on the line, not on the big screen, not by asking the server", () => {
  const t = table(4);
  t.g("p0", "way", { w: "pass" });
  const mine = t.v("p1").task!.choices!.map((c) => c.said.zh);
  for (const id of ["p0", "p2", "p3", "somebody"]) ok(!mine.some((w) => JSON.stringify(t.eng.view(id)).includes(`"${w}"`)), `${id} isn't sent p1's words`);
  ok(!t.v("p9").task, "a big screen has nothing to do");
  const shown = publicView(t.eng.view("p1").game!) as DrawView;
  ok(shown.pass && !shown.pass.task, "a phone that is the big screen doesn't show its own");
  t.g("p1", "word", { text: "秘密的词" });
  step(t, undefined, ["p0", "p2", "p3"]);
  for (const id of ["p0", "p2", "p3"]) ok(!JSON.stringify(t.eng.view(id)).includes("秘密"), "nor what p1 wrote");
  ok(saidIn(t.v("p1").task!.said!, true) === "秘密的词", "p1 draws it");
  ok(t.eng.gameData() === null, "the books can't be asked for while they are going round");
  for (let k = 0; k < 4; k++) step(t);
  ok(t.v("p0").phase === "show" && t.eng.gameData() === null, "nor while they are being told");
  // page by page
  let most = 0;
  for (let i = 0; i < 4000 && t.v("p0").phase === "show"; i++) {
    const s = t.v("p2").show!;
    most = Math.max(most, s.pages.length);
    ok(s.pages.length <= s.all && JSON.stringify(t.v("p2")).split('"ink"').length - 1 === s.pages.filter((p) => p.ink).length, "only the pages that are up are sent");
    t.wait(250);
  }
  ok(most === 5, "every page gets its turn");
  const books = t.eng.gameData() as { books: { pages: unknown[] }[] };
  ok(books.books.length === 4 && books.books.every((b) => b.pages.length === 5), "then all of them, for the pictures");
});

test("time's up: what is on the page is the page; with nothing on it, 团子 stands in", () => {
  const t = table(4);
  t.g("p0", "way", { w: "pass" });
  t.g("p0", "reroll");
  const other = t.v("p0").task!;
  ok(other.rerolled, "three others, once");
  t.g("p0", "reroll");
  ok(t.v("p0").task!.choices![0].said.zh === other.choices![0].said.zh, "and only once");
  t.wait(WORD_MS + LATE_MS + 300);
  ok(t.v("p0").phase === "draw", "whoever doesn't choose gets one of their three");
  ok(t.v("p0").task && other.choices!.some((c) => c.said.zh === saidIn(t.v("p0").task!.said!, true)), "of their own");
  const [a, b, c, d] = t.v("p0").order;
  const half = ink(901);
  const saved = t.g(a, "page", { n: 0, ink: half });
  ok(!saved.changed && saved.persist, "a drawing half done is kept, and nobody is told");
  ok(t.v(a).task!.mine === half && !t.v(a).done.length, "it isn't finished");
  t.g(b, "page", { n: 0, ink: ink(902), final: true });
  ok(t.v(c).done.join() === b, "everyone sees who has");
  t.g(b, "undo");
  ok(!t.v(c).done.length, "and who has taken it back");
  t.g(b, "page", { n: 0, ink: ink(903), final: true });
  t.g(c, "page", { n: 0, ink: "nonsense", final: true });
  t.g(c, "page", { n: 0, ink: packLines([{ c: INK_ERASER, w: 0.05, p: [0.1, 0.1, 0.5, 0.5] }]), final: true });
  ok(t.v(c).done.join() === b, "nonsense, or a board only rubbed clean, is no drawing");
  t.wait(HAND_MS + DRAW_MS - 500);
  ok(t.v(a).phase === "draw", "not a moment early");
  t.wait(LATE_MS + 800);
  ok(t.v(a).phase === "guess", "time's up");
  ok(t.v(b).task!.ink === half, "what was half done goes on as it is");
  ok(isInk(t.v(d).task!.ink) && DOODLES.some((x) => x.ink === t.v(d).task!.ink), "an empty board: 团子 has drawn something");
  // somebody's guess comes in after the pages have changed hands
  t.g(a, "page", { n: 0, ink: ink(904), final: true });
  ok(!t.v(a).done.length, "a page for an earlier step is nobody's");
  t.g(a, "page", { n: 1, text: "Pizza", final: true });
  t.g(b, "page", { n: 1, text: "  a   very   long guess that goes on and on ", final: true });
  t.g(c, "page", { n: 1, text: "披" });
  t.wait(HAND_MS + GUESS_MS + LATE_MS + 300);
  const next = (id: string) => t.v(t.v("p0").order[(t.v("p0").order.indexOf(id) + 1) % 4]).task!.said!;
  ok(typeof next(a) === "object" && saidIn(next(a), true) === "披萨", "a word of ours is read in either language, however it was typed");
  ok(next(b) === "a very long guess that goes on and on".slice(0, SAID_MOST), "somebody's own words stay theirs, cut where the box ends");
  ok(next(c) === "披", "what was half typed counts");
  ok(typeof next(d) === "object", "and whoever typed nothing has 团子's");
  // the host calls time
  ok(t.v(a).phase === "draw", "on to the third page");
  t.g(a === "p0" ? b : a, "skip");
  ok(t.v(a).endsAt > clock, "only the host");
  t.g("p0", "skip");
  ok(t.v(a).endsAt === clock, "the phones see that the time is up");
  t.g(a, "page", { n: 2, ink: ink(905), final: true });
  t.wait(LATE_MS + 300);
  ok(t.v(a).phase === "guess", "and it is");
  ok(t.v(b).task!.ink === ink(905), "with what came in just then");
});

test("somebody goes: nobody waits for an empty chair, and their book goes on", () => {
  const t = table(5);
  t.g("p0", "way", { w: "pass" });
  step(t);
  const order = t.v("p0").order;
  const gone = order[2] === "p0" ? order[3] : order[2];
  const rest = order.filter((id) => id !== gone);
  step(t, undefined, rest);
  ok(t.v("p0").phase === "draw", "one of them is still drawing");
  t.eng.act(gone, { a: "leave" });
  t.eng.flush();
  ok(t.v("p0").phase === "guess", "they leave: on with it");
  ok(t.v("p0").order.length === 5, "the way round stays as it was");
  step(t, undefined, rest);
  ok(t.v("p0").phase === "draw", "and the empty chair is never waited for again");
  // a phone that is only away
  const away = rest.find((id) => id !== "p0")!;
  t.eng.setOnline(away, false);
  t.eng.flush();
  step(t, undefined, rest.filter((id) => id !== away));
  ok(t.v("p0").phase === "draw", "a phone that's away may come back");
  t.wait(AWAY_MS - 500);
  ok(t.v("p0").phase === "draw", "for a few seconds");
  t.wait(900);
  ok(t.v("p0").phase === "guess", "not for long");
  t.eng.setOnline(away, true);
  t.eng.flush();
  ok(t.v(away).task?.ink, "back again: there is a page for them");
  step(t, undefined, rest);
  tell(t);
  const { books } = t.eng.gameData() as { books: { pages: { by: string; dango?: true; ink?: string }[] }[] };
  ok(books.every((b) => b.pages.length === 5), "no book has a page missing");
  ok(books.flatMap((b) => b.pages).filter((p) => p.by === gone && p.dango).length >= 3, "团子 did theirs");
  ok(t.pens().every((p) => !p.who.includes(gone)), "and nobody who has gone drinks");
  // somebody who sits down in the middle waits for the next round
  const u = table(4);
  u.g("p0", "way", { w: "pass" });
  step(u);
  u.eng.hello("late", "LATE", false);
  u.eng.flush();
  ok(!u.v("late").task && !u.v("p0").order.includes("late"), "somebody new looks on");
  for (let k = 0; k < 4; k++) step(u);
  tell(u);
  u.g("p0", "again");
  ok(u.v("late").task && u.v("p0").order.length === 5 && u.v("p0").round === 2, "until the next round");
});

test("told: a page at a time, by itself; the host turns them, and whoever's book it is; where it went wrong, two drink", () => {
  const t = table(4);
  t.g("p0", "way", { w: "pass" });
  // (the first book comes through all right, the others don't)
  const right = new Map<string, Said>();
  step(t);
  const order = t.v("p0").order;
  const bookAt = (id: string, k: number) => order[(order.indexOf(id) - k + 4) % 4];
  for (const id of order) right.set(id, t.v(id).task!.said!);
  for (let k = 0; k < 4; k++) step(t, (id) => (bookAt(id, k) === order[0] ? saidIn(right.get(order[0])!, k === 1) : "披萨"));
  const s = () => t.v("p1").show!;
  ok(s().book === 0 && s().of === 4 && s().owner === order[0] && !s().pages.length && !s().over, "its cover first");
  t.wait(pageMs(undefined) + 50);
  ok(s().pages.length === 1 && s().pages[0].said && !s().pages[0].ink, "the word");
  const by = order.find((id) => id !== "p0" && id !== order[0]) ?? order[1];
  t.g(by, "on");
  ok(s().pages.length === 1, "not everybody turns the pages");
  t.wait(600);
  t.g("p0", "on");
  ok(s().pages.length === 2 && isInk(s().pages[1].ink), "the host does");
  t.g("p0", "on");
  ok(s().pages.length === 2, "one tap is one page, however quick the finger");
  t.wait(pageMs(s().pages[1]) + 50);
  ok(s().pages.length === 3 && s().pages[2].ok === true, "said right, in the other language too");
  t.wait(pageMs(s().pages[2]) + 100);
  t.wait(pageMs(s().pages[3] ?? { by: "", ink: "" }) + 100);
  ok(s().pages.length === 5 && !s().over, "the last page");
  t.wait(pageMs(s().pages[4]) + 100);
  ok(s().over && !t.pens().length, "it came through: nobody drinks");
  t.g(order[0], "on");
  ok(s().book === 1, "its owner turns to the next");
  for (let i = 0; i < 200 && !s().over; i++) t.wait(250);
  t.wait(1500);
  ok(!t.pens().length, "first everyone sees how it went");
  t.wait(1100);
  const p = t.pens();
  ok(p.length === 1 && p[0].who.length === 2 && p[0].who.includes(order[1]) && p[0].who.includes(order[2]), `whoever drew it and whoever read it (${p[0]?.who})`);
  ok(p[0].quiet === true, "told by the show itself: no sheet over the next book");
  ok(p[0].note!.zh.includes("披萨") && p[0].note!.en.includes("Pizza"), "and it says what became of what");
  // laughter
  const at = s().next;
  ok(at === s().next && at - clock < toldMs(4), "it stays up a while");
  t.wait(toldMs(4) - 2600 - 900);
  const o = t.g("p2", "ha", { n: 5 });
  ok(!o.changed && !o.persist && o.events.some((e) => e.k === "fx" && e.fx === "ha" && e.data?.[0] === 5), "a laugh goes round without sending the table again");
  ok(s().next === clock + LAUGH_MS, "while people laugh it stays");
  for (let i = 0; i < 20; i++) t.g("p2", "ha", { n: 12 });
  ok(s().pages[4].ha === 40, "one phone gives a page so many and no more");
  const last = s().pages[4].by;
  t.g(last, "ha", { n: 3 });
  t.wait(LAUGH_MS + 300);
  ok(s().book === 2, "then the next book comes by itself");
  t.g("p1", "ha", { n: 3 });
  ok(!s().pages.length, "nothing to laugh at yet");
  t.g("p1", "finish");
  ok(t.v("p1").phase === "show", "not everybody ends it");
  t.g("p0", "finish");
  const end = t.v("p1").end!;
  ok(t.v("p1").phase === "end" && end.picks.length === 4 && end.books.length === 4, "the host may: a drawing from each book");
  ok(end.laughs[last] === (last === "p2" ? 0 : 40) || (last === "p2" && end.laughs[last] === undefined), "one's own laughs don't count");
  ok(end.books[0].ok && !end.books[1].ok, "which came through, and which didn't");
  ok(end.picks[1].page === 3 && end.picks[1].ha === 43, "the drawing that made them laugh");
  ok(end.picks[2].page === 1 && saidIn(end.picks[2].now!, true) === "披萨", "or the one that led it astray");
  ok(end.awards.some((a) => a.id === "true" && a.pid === order[0]) && end.awards.some((a) => a.id === "astray"), "and its awards");
  ok(end.awards.every((a) => order.includes(a.pid)), "to people who are here");
});

test("again, and back to one drawing for all; not with two; nothing is thrown away", () => {
  const two = table(2);
  two.g("p0", "way", { w: "pass" });
  ok(!(two.eng.view("p0").game as DrawView).pass, "two would only get their own back");
  const t = table(4);
  const was = t.eng.view("p0").game as DrawView;
  t.g("p0", "way", { w: "pass" });
  step(t, undefined, ["p0"]);
  t.g("p0", "way", { w: "guess" });
  const now = t.eng.view("p0").game as DrawView;
  ok(!now.pass && now.phase === "pick" && now.drawer === was.drawer && now.round === was.round, "before a word is chosen by all, the host goes back to where it was");
  t.wait(WORD_MS + LATE_MS + 500);
  ok((t.eng.view("p0").game as DrawView).phase === "pick", "and no clock of the other is left running");
  t.g("p0", "way", { w: "pass" });
  step(t);
  t.g("p0", "way", { w: "guess" });
  ok(t.v("p0").phase === "draw", "not in the middle of a drawing");
  for (let k = 0; k < 4; k++) step(t);
  tell(t);
  ok(t.v("p0").phase === "end", "to the end");
  const first = t.v("p0").order.join();
  let moved = false;
  for (let i = 0; i < 6 && !moved; i++) {
    t.g("p0", "again");
    moved = t.v("p0").order.join() !== first;
    for (let k = 0; k < 5; k++) step(t);
    t.g("p0", "finish");
  }
  ok(moved, "another round goes another way round the table");
  t.g("p0", "way", { w: "guess" });
  ok(!(t.eng.view("p0").game as DrawView).pass, "or back to the other game");
  // the drawer of the other game left meanwhile
  const u = table(4);
  u.g("p0", "way", { w: "pass" });
  const d = (u.eng.view("p1").game as DrawView).drawer;
  u.eng.act(d, { a: "leave" });
  u.eng.flush();
  const h = u.eng.d.host;
  u.g(h, "way", { w: "guess" });
  const w = u.eng.view(h).game as DrawView;
  ok(!w.pass && w.phase === "pick" && w.drawer !== d && u.eng.d.seats.some((s) => s.id === w.drawer), "whoever is here draws");
});

test("what somebody said, however they put it", () => {
  const yes: [Said, Said][] = [
    ["恐龙在打麻将", { zh: "恐龙打麻将", en: "A dinosaur playing mahjong" }],
    ["dinosaur plays mahjong", { zh: "恐龙打麻将", en: "A dinosaur playing mahjong" }],
    ["恐龍打麻將", { zh: "恐龙打麻将", en: "A dinosaur playing mahjong" }],
    ["一只猫", { zh: "猫", en: "Cat" }],
    ["The cats", { zh: "猫", en: "Cat" }],
    [{ zh: "披萨", en: "Pizza" }, "pizza!"],
    ["奶奶在骑摩托", { zh: "奶奶骑摩托车", en: "Grandma on a motorcycle" }],
    ["一只大猫", { zh: "猫", en: "Cat" }],
    ["小猫", { zh: "猫", en: "Cat" }],
    ["生气的猫", { zh: "猫", en: "Cat" }],
    ["猫", "两只小猫"],
    ["一头在跳舞的长颈鹿", { zh: "长颈鹿", en: "Giraffe" }],
    ["a big fat cat", { zh: "猫", en: "Cat" }],
  ];
  const no: [Said, Said][] = [
    ["果汁", { zh: "苹果", en: "Apple" }],
    ["狗", { zh: "猫", en: "Cat" }],
    ["恐龙", { zh: "恐龙打麻将", en: "A dinosaur playing mahjong" }],
    ["熊猫打麻将", { zh: "恐龙打麻将", en: "A dinosaur playing mahjong" }],
    ["a dog playing mahjong", { zh: "恐龙打麻将", en: "A dinosaur playing mahjong" }],
    ["我妈打麻将", "我爸打麻将"],
    ["火锅", { zh: "在火锅里游泳", en: "Swimming in a hot pot" }],
    ["刷牙", { zh: "鲨鱼刷牙", en: "A shark brushing its teeth" }],
    ["热狗", { zh: "狗", en: "Dog" }],
    ["hot dog", { zh: "狗", en: "Dog" }],
    ["海马", { zh: "马", en: "Horse" }],
    ["猫头鹰", { zh: "猫", en: "Cat" }],
    ["把手", { zh: "手", en: "Hand" }],
    ["妈妈的车", "爸爸的车"],
    ["", { zh: "猫", en: "Cat" }],
    ["！！", { zh: "猫", en: "Cat" }],
  ];
  for (const [a, b] of yes) ok(agrees(a, b), `${JSON.stringify(a)} is ${JSON.stringify(b)}`);
  for (const [a, b] of no) ok(!agrees(a, b), `${JSON.stringify(a)} isn't ${JSON.stringify(b)}`);
  ok(typeof known("gIraffe ") === "object" && saidIn(known("a giraffe"), true) === "长颈鹿" && known("老王的发型") === "老王的发型", "a word of ours is known in both languages");
  for (const w of DRAW_SCENES) ok(agrees(w.zh, w) && agrees(w.en, w), `${w.zh}: said in full, it's right`);
});

test("the silly ones: short enough for the card and the box, each only once", () => {
  ok(DRAW_SCENES.length >= 100, `${DRAW_SCENES.length} of them`);
  for (const { zh, en } of DRAW_SCENES) {
    ok(zh && en && [...zh].length <= 9 && en.length <= 36, `${zh} / ${en}`);
    ok(!/[，。！!]/.test(zh) && !/\.$/.test(en), `${zh}: no full stops on a card`);
  }
  ok(new Set(DRAW_SCENES.map((x) => x.zh)).size === DRAW_SCENES.length && new Set(DRAW_SCENES.map((x) => x.en)).size === DRAW_SCENES.length, "each once");
  ok(!DRAW_SCENES.some((x) => DRAW_WORDS.some((w) => w.zh === x.zh || w.en === x.en)), "and none that is a word already");
});

test("a drawing as letters: the same drawing back, however much there is of it, and never nonsense", () => {
  const wavy = (k: number): Ink => ({ c: INK_COLORS[k % 7], w: [0.012, 0.024, 0.042][k % 3], p: Array.from({ length: 160 }, (_, i) => (i % 2 ? 0.5 + 0.3 * Math.sin(i / 9 + k) : i / 180)) });
  const some = [wavy(0), wavy(4), { c: INK_ERASER, w: 0.048, p: [0.2, 0.2, 0.6, 0.6] }, { c: INK_COLORS[2], w: 0.024, p: [0.5, 0.5] }];
  const code = packLines(some);
  const back = linesOf(code);
  ok(isInk(code) && back.length === 4 && back.every((l, i) => l.c === some[i].c), `four lines in ${code.length} letters`);
  ok(Math.abs(back[0].p[0] - some[0].p[0]) < 0.004 && Math.abs(back[0].p[back[0].p.length - 1] - some[0].p[159]) < 0.004, "where they were");
  ok(linesOf(code) === back, "the same one each time it's asked for");
  const lots = packLines(Array.from({ length: 300 }, (_, k) => wavy(k)));
  ok(lots.length <= INK_MOST && isInk(lots), `three hundred lines still fit (${lots.length})`);
  ok(packLines([]) === "" && packLines([{ c: "#fff", w: 0.02, p: [] }]) === "" && !linesOf("").length && !linesOf("zz").length, "nothing is nothing");
  for (const bad of ["", "abc", code.slice(0, -1), `${code}A`, `${code.slice(0, 9)}Z${code.slice(10)}`, 7, null, { a: 1 }]) ok(!isInk(bad), `not a drawing: ${String(bad).slice(0, 20)}`);
  for (const d of DOODLES) ok(isInk(d.ink) && linesOf(d.ink).length > 0, `团子's ${d.zh}`);
});

console.log(failures ? `${failures} FAILED` : `all passed (${checks} checks)`);
if (failures) process.exit(1);
