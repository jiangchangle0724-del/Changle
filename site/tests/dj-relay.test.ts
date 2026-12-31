/* 打碟 · 禁词接歌 (src/shared/dj/relay.ts, Dec 24): its cards, and whole games at a table on the rooms server's own
   engine: who's told which word, turns and picks, the clock, the calls, drinks, who comes and goes, the music held.
   Run with `npx tsx tests/dj-relay.test.ts`. */
import { DJ_SONGS } from "../src/data/djSongs";
import { RELAY_CARDS } from "../src/data/djRelay";
import { RELAY_HINTS } from "../src/data/relayHints";
import { SONG_ROWS } from "../src/data/songs";
import { dealBans, dealCard, helpFrom, inDate, lineMs, nextFor, other, pickable, RELAY, type RelayView, type Side } from "../src/shared/dj/relay";
import { relayHints } from "../src/shared/dj/relayHints";
import { freshRoom, RoomEngine } from "../src/shared/engine/room";
import type { DjView, RoomEvent } from "../src/shared/protocol";

let failures = 0;
function ok(cond: unknown, msg: string) {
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

let seed = 11;
let clock = Date.UTC(2026, 11, 26, 3);
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const int = (n: number) => Math.floor(rand() * n);

/** A table in the booth with its TV on, `names` seated (the first hosts); `watch`: these only watch. */
function table(names: string[], opts: { live?: boolean; watch?: string[] } = {}) {
  const e = new RoomEngine(freshRoom("SING", clock), { now: () => clock, rand });
  const events: RoomEvent[] = [];
  const run = () => events.push(...e.flush().events);
  e.screenHello("tv-1", true, "dj");
  for (const n of names) e.hello(n, n.toUpperCase(), false);
  for (const n of opts.watch ?? []) e.act(names[0], { a: "watch", pid: n, on: true } as never);
  if (opts.live !== false) e.screenAct("tv-1", { x: "live", source: "fake" });
  run();
  const t = {
    e,
    events,
    dj: (pid: string) => e.view(pid).game as DjView,
    r: (pid = names[0]) => (e.view(pid).game as DjView).relay as RelayView,
    /** pressed; true when anything came of it */
    do: (pid: string, what: string, g: Record<string, unknown> = {}) => {
      e.act(pid, { a: "g", g: { x: "relay", do: what, ...g } });
      const out = e.flush();
      events.push(...out.events);
      return out.changed;
    },
    wait: (ms: number) => {
      const end = clock + ms;
      for (let at = e.nextAlarm(); at !== null && at <= end; at = e.nextAlarm()) {
        clock = Math.max(clock, at);
        e.due();
        run();
      }
      clock = end;
      e.due();
      run();
    },
    pens: () => events.filter((x) => x.k === "penalty") as Extract<RoomEvent, { k: "penalty" }>[],
  };
  return t;
}
const four = ["p1", "p2", "p3", "p4"];
const start = { a: ["p1", "p2"], b: ["p3", "p4"], win: 2, pace: "usual", deck: "zh" };

test("the cards: each its own word, five bans at least that aren't it, nothing longer than the sign, songs to help with", () => {
  for (const deck of ["zh", "en"] as const) {
    const ids = new Set<string>();
    for (const c of RELAY_CARDS[deck]) {
      ok(!ids.has(c.id), `${deck} ${c.id}: once`);
      ids.add(c.id);
      ok(c.say.trim() === c.say && Array.from(c.say).length <= (deck === "zh" ? 4 : 16), `${deck} ${c.id}: fits the sign`);
      ok(c.bans.length >= 4 && new Set(c.bans).size === c.bans.length, `${deck} ${c.id}: enough bans, each once (${c.bans.join(" ")})`);
      ok(c.bans.every((b) => b && b.toLowerCase() !== c.say.toLowerCase() && (c.about || deck === "en" || !c.say.includes(b))), `${deck} ${c.id}: a ban isn't (in) the word everyone has to sing`);
      ok(!c.about || (c.about.zh && c.about.en && c.like), `${deck} ${c.id}: a kind of thing says so in both languages, and how to find it`);
      if (c.like) new RegExp(c.like, "iu");
    }
    ok(RELAY_CARDS[deck].length >= (deck === "zh" ? 60 : 45), `${deck}: a night's worth (${RELAY_CARDS[deck].length})`);
  }
});

test("every card has songs to sing from: ours, each with a half minute to hear, enough of them whichever word a team mustn't sing", () => {
  const rows = new Map(SONG_ROWS.map((r) => [r[0], r]));
  for (const deck of ["zh", "en"] as const) {
    ok(Object.keys(RELAY_HINTS[deck]).every((id) => RELAY_CARDS[deck].some((c) => c.id === id)), `${deck}: none for a card that's gone`);
    for (const c of RELAY_CARDS[deck]) {
      const list = RELAY_HINTS[deck][c.id] ?? [];
      ok(new Set(list.map((x) => x[0])).size === list.length && list.every(([id, bad, at]) => !!rows.get(id)?.[6] && bad < 1 << c.bans.length && (at ?? 0) >= 0 && (at ?? 0) < 18.5), `${deck} ${c.id}: each of ours, once, with a clip that's long enough from there`);
      for (const [n, b] of c.bans.entries()) {
        const safe = relayHints(deck, c.id, c.say, b);
        ok(safe.length >= RELAY.hints && safe.length === list.filter((x) => !((x[1] >> n) & 1)).length && safe.every((x) => x.t && x.a && x.id && x.p && x.s), `${deck} ${c.id} without ${b}: ${safe.length}. A new card? scripts/dj_songs/relay_hints.py`);
      }
    }
  }
});

test("dealing: none twice in a night, a season's only in its season, two different bans", () => {
  const seen: string[] = [];
  const day = Date.UTC(2026, 6, 1, 20);
  const n = RELAY_CARDS.zh.filter((c) => inDate(c, day)).length;
  for (let i = 0; i < n; i++) {
    const c = dealCard("zh", seen, day, { int });
    ok(!seen.includes(`zh:${c.id}`), `${c.id} again, with ${n - i} left`);
    ok(!c.from, `${c.id} in July`);
    seen.push(`zh:${c.id}`);
  }
  ok(dealCard("zh", seen, day, { int }).id !== seen.at(-1)!.slice(3), "all seen: any but the last");
  const xmas = RELAY_CARDS.zh.find((c) => c.id === "xmas")!;
  ok(inDate(xmas, Date.UTC(2026, 11, 26, 3)) && inDate(xmas, Date.UTC(2027, 0, 1, 9)) && !inDate(xmas, Date.UTC(2027, 1, 1)), "Christmas from December 10 to January 3, over the new year");
  for (const deck of ["zh", "en"] as const) for (const c of RELAY_CARDS[deck]) for (let i = 0; i < 12; i++) {
    const [a, b] = dealBans(c, { int });
    ok(a !== b && c.bans.includes(a) && c.bans.includes(b), `${c.id}: ${a} and ${b}`);
  }
});

test("a line's time: less each time round both teams, never under the least", () => {
  ok(lineMs("usual", 0) === 30_000 && lineMs("usual", 1) === 30_000 && lineMs("usual", 2) === 27_000, "30 s, 30 s, then 27");
  ok(lineMs("quick", 40) === RELAY.leastS * 1000 && lineMs("slow", 0) === 45_000, "down to the least; slower for those who want it");
});

test("a game starts: two teams from who's at the table, the music held, everyone told the word", () => {
  const t = table(four);
  ok(!t.do("p2", "start", { ...start, b: ["nobody"] }) && !t.r(), "nobody in a team: no game");
  ok(!t.do("p2", "start", { ...start, a: ["p1"], b: ["p1"] }), "nobody in both");
  ok(t.do("p2", "start", start), "anyone at the table can start one");
  const r = t.r();
  ok(r.at === "ready" && r.round === 1 && r.score.a === 0 && r.score.b === 0 && r.say.length > 0, "the first round: its word is out");
  ok(r.teams[r.turn].includes(r.who) && r.till - clock === RELAY.firstMs, "someone of the team that goes first gets ready, a moment to read");
  ok(!!t.dj("p1").deck.paused, "the booth's music is held");
  ok(!t.do("p3", "start", start), "one game at a time");
  t.wait(RELAY.firstMs);
  ok(t.r().at === "sing" && t.r().till - clock === 30_000, "then the clock starts by itself");
  ok(t.do("p4", "stop") && t.dj("p1").relay === null && !t.dj("p1").deck.paused, "anyone can end it: the music carries on");
});

test("who's told what: a team never hears its own word while it can sing it, nor does the big screen; whoever watches knows both", () => {
  const t = table([...four, "p5"]);
  t.do("p1", "start", start);
  const both = t.r("p5").bans;
  ok(both.a && both.b && both.a !== both.b, "someone in neither team knows both words");
  const check = (when: string) => {
    for (const p of ["p1", "p2"]) ok(t.r(p).bans.a === undefined && t.r(p).bans.b === both.b, `${when}: red (${p}) knows blue's, not its own`);
    for (const p of ["p3", "p4"]) ok(t.r(p).bans.b === undefined && t.r(p).bans.a === both.a, `${when}: blue (${p}) knows red's, not its own`);
    ok(Object.keys(t.r("tv-1").bans).length === 0, `${when}: the big screen shows neither`);
    ok(Object.keys(t.r("tv-other").bans).length === 0 && Object.keys(t.r("stranger").bans).length === 0, `${when}: nor does anyone without a seat`);
    for (const p of ["p1", "p2"]) ok(!JSON.stringify(t.e.view(p)).includes(`"a":"${both.a}"`), `${when}: nowhere in what ${p}'s phone gets`);
  };
  check("reading");
  t.do("p1", "go");
  check("singing");
  const at = t.r();
  for (const p of [at.teams[other(at.turn)][0], "p5", "tv-1"]) ok(!!t.r(p).help && t.r(p).help!.songs === undefined, `${p} isn't told which songs the team has to sing from`);
  for (const p of at.teams[at.turn]) ok(t.r(p).help?.songs?.length === RELAY.hints, `${p}, whose turn it is, has three`);
  const said = JSON.stringify(t.r("tv-1"));
  ok(!said.includes('"seen"') && !said.includes('"held"'), "the table's own notes stay home");
});

test("turns: whoever sang picks who's next, or whoever has sung least is; nobody twice running", () => {
  // (the host may press for anyone: here they only watch)
  const t = table(["p0", ...four]);
  t.do("p1", "start", start);
  t.do("p3", "go");
  const first = t.r();
  const them = other(first.turn);
  const who = first.who;
  ok(!t.do(first.teams[them][0], "sung", { who }), "the other team can't say it for them");
  ok(!t.do(who, "sung", { who: "p9" }), "a press meant for another line does nothing");
  ok(t.do(who, "sung", { who, to: first.teams[them][1] }), "sung, and the next one picked");
  let r = t.r();
  ok(r.turn === them && r.who === first.teams[them][1] && r.chain === 1 && r.till - clock === 30_000, "that one, right away");
  const mate = first.teams[them][0];
  ok(t.do(mate, "sung", { who: r.who }), "a teammate can press it for whoever's holding the mic");
  r = t.r();
  ok(r.turn === first.turn && r.who !== who && r.chain === 2 && r.till - clock === 27_000, "back: the one who hasn't sung yet, three seconds less");
  ok(!pickable(r, r.turn === "a" ? "b" : "a").includes(first.teams[them][1]), "whoever just sang can't be picked again");
  t.do(r.who, "sung", { who: r.who, to: first.teams[them][1] });
  ok(t.r().who === mate, "picked anyway: the other one sings");
  ok(t.do("p0", "sung", { who: mate }) && t.r().turn === first.turn, "the host can press it for a phone that's died");
  ok(nextFor({ teams: { a: ["x", "y", "z"], b: [] }, sung: { x: 1, y: 1 }, last: { a: "y", b: "" } }, "a", { online: (p) => p !== "z" }) === "x", "a phone that's off is passed over, and so is the last one");
});

test("caught: the other team calls it, the word's shown, the round's theirs, the team drinks in a moment", () => {
  const t = table(["p0", ...four]);
  t.do("p1", "start", start);
  t.do("p1", "go");
  const r = t.r();
  const them = r.teams[other(r.turn)][0];
  ok(!t.do(r.teams[r.turn][1], "caught", { who: r.who }), "not their own team");
  ok(t.do(them, "nope", { who: r.who }) && t.r().nope?.by === them && t.r().at === "sing", "不算: said, the clock goes on");
  ok(!t.do(them, "nope"), "not over and over");
  const word = t.r(them).bans[r.turn];
  ok(t.do(them, "caught", { who: r.who }), "caught");
  const o = t.r(r.who);
  ok(o.at === "out" && o.out?.why === "ban" && o.out.side === r.turn && o.out.by === them && o.bans[r.turn] === word, "now everyone sees the word");
  ok(o.score[other(r.turn)] === 1 && o.score[r.turn] === 0, "a round to the other team");
  ok(t.pens().length === 0, "a moment to look first");
  t.wait(6000);
  const pen = t.pens().at(-1);
  ok(!!pen && pen.kind === "sip" && [...pen.who].sort().join() === [...r.teams[r.turn]].sort().join() && !!pen.note?.zh.includes(word!), "then the whole team drinks, and it says why");
  ok(t.r().at === "out", "the next round waits for someone to press");
  ok(t.do("p2", "next") && t.r().round === 2 && t.r().turn === r.turn && t.r().at === "ready" && t.r().till - clock === RELAY.readyMs, "and whoever lost goes first, with less to read");
  ok(t.r().say !== r.say, "with another word");
});

test("caught late: the turn passed on fast, the word can still be called for a moment, not after", () => {
  const t = table(four);
  t.do("p1", "start", start);
  t.do("p1", "go");
  const r = t.r();
  const them = r.teams[other(r.turn)][0];
  t.do(r.who, "sung", { who: r.who });
  clock += 4000;
  ok(t.do(them, "caught", { who: r.who }), "four seconds later");
  const o = t.r();
  ok(o.out?.side === r.turn && o.out.who === r.who && o.score[other(r.turn)] === 1 && o.chain === 0, "it's still theirs, and the line doesn't count");
  t.do("p1", "next");
  t.do("p1", "go");
  const q = t.r();
  t.do(q.who, "sung", { who: q.who });
  clock += RELAY.lateMs + 500;
  ok(!t.do(q.teams[other(q.turn)][0], "caught", { who: q.who }), "too late");
});

test("time runs out: the round's lost; taken back, it goes on and nobody drinks; the match ends and says who won", () => {
  const t = table(four);
  t.do("p1", "start", start);
  t.do("p1", "go");
  const r = t.r();
  t.wait(30_000);
  ok(t.r().at === "out" && t.r().out?.why === "time" && t.r().score[other(r.turn)] === 1, "nobody pressed in 30 seconds");
  ok(!t.do(r.teams[r.turn][1], "undo") || t.e.d.host === r.teams[r.turn][1], "the team that lost can't take it back themselves");
  ok(t.do(r.teams[other(r.turn)][0], "undo"), "they did sing: the other team says so");
  ok(t.r().at === "sing" && t.r().turn === other(r.turn) && t.r().chain === 1 && t.r().score[other(r.turn)] === 0, "it counts, the round goes on");
  t.wait(3000);
  t.wait(4000);
  ok(t.pens().length === 0, "nobody drinks for it");
  t.wait(40_000);
  const lost = t.r().out!.side;
  t.wait(6000);
  ok(t.pens().length === 1, "this time they do");
  t.do("p1", "next");
  t.do("p1", "go");
  ok(t.r().turn === lost, "they start");
  t.do(t.r().teams[other(lost)][0], "caught", { who: t.r().who });
  ok(t.r().at === "out" && t.r().score[other(lost)] === 2 && !t.do("p1", "next"), "two rounds: that's the match, no third");
  t.wait(RELAY.lookMs + 100);
  ok(t.r().at === "over", "looked at, then said");
  ok(!!t.dj("p1").deck.paused, "the music still held");
  ok(t.do("p2", "start", { ...start, a: t.r().teams.a, b: t.r().teams.b }) && t.r().round === 1 && t.r().score.a === 0, "again, the same teams");
  t.do("p2", "stop");
  ok(!t.dj("p1").deck.paused, "and in the end the music goes on");
});

test("the words changed: another card, three times a round; whoever watches sets their own, filtered", () => {
  const t = table([...four, "p5"]);
  t.do("p1", "start", start);
  const words = new Set([t.r().say]);
  for (let i = 0; i < 3; i++) {
    ok(t.do("p3", "swap"), `swap ${i + 1}`);
    words.add(t.r().say);
  }
  ok(words.size === 4 && !t.do("p3", "swap"), "three others, no fourth");
  ok(!t.do("p1", "set", { say: "雨", a: "伞", b: "下" }), "nobody who sings sets them");
  ok(t.do("p5", "set", { say: "  雨\n", a: "伞", b: "下" }), "whoever watches does");
  ok(t.r("p5").say === "雨" && t.r("p1").bans.b === "下" && t.r("p1").bans.a === undefined && t.r("p3").bans.a === "伞" && !t.r().about, "their words, told as any are");
  ok(!t.do("p5", "set", { say: "雨", a: "", b: "下" }), "all three, or none");
  t.do("p1", "go");
  ok(!t.do("p5", "set", { say: "风", a: "沙", b: "云" }) && !t.do("p5", "swap"), "not once someone sings");
  ok(t.do("p5", "caught", { who: t.r().who }), "whoever watches can call it");
});

test("three songs with every line: others each time, others again when asked, none in a line with the word the team mustn't sing", () => {
  const t = table(four);
  t.do("p1", "start", { ...start, win: 3, pace: "slow" });
  ok(t.r().help === null, "none while the words are read");
  const had = new Set<string>();
  const three = (when: string) => {
    const r = t.r();
    const songs = t.r(r.who).help?.songs ?? [];
    const c = RELAY_CARDS.zh.find((x) => x.id === r.card)!;
    const ban = c.bans.indexOf(t.r(r.teams[other(r.turn)][0]).bans[r.turn]!);
    ok(songs.length === RELAY.hints && new Set(songs.map((x) => x.id)).size === RELAY.hints, `${when}: three (${songs.map((x) => x.t).join("、")})`);
    ok(songs.every((x) => !((RELAY_HINTS.zh[r.card].find((h) => h[0] === x.id)![1] >> ban) & 1)), `${when}: none with ${c.bans[ban]} in that line`);
    ok(songs.every((x) => !had.has(`${x.id}`)), `${when}: none they had this round`);
    for (const x of songs) had.add(`${x.id}`);
    ok(JSON.stringify(t.r(r.who).help!.heard) === "[]" && t.r(r.who).help!.more === 0, `${when}: none heard yet`);
  };
  t.do("p1", "go");
  three("the first line");
  for (let i = 0; i < 2; i++) {
    t.do(t.r().who, "sung", { who: t.r().who });
    three(`line ${i + 2}`);
  }
  const r = t.r();
  const mate = r.teams[r.turn].find((p) => p !== r.who)!;
  const before = JSON.stringify(t.r(mate).help!.songs);
  ok(!t.do(r.teams[other(r.turn)][0], "help"), "not for the other team to ask");
  for (let i = 0; i < RELAY.others; i++) ok(t.do(mate, "help") && t.r(mate).help!.more === i + 1 && t.r(mate).help!.songs!.length === RELAY.hints, `their team asks for others, ${i + 1}`);
  ok(JSON.stringify(t.r(mate).help!.songs) !== before && t.r().till === r.till, "they are others, and the clock is the same");
  ok(!t.do(mate, "help"), "that's enough for one line");
  t.do(r.who, "sung", { who: r.who });
  ok(t.do(t.r().who, "help"), "the next line asks again");
  t.do(t.r().teams[other(t.r().turn)][0], "caught", { who: t.r().who });
  ok(t.r().help === null, "none once the round is over");
});

test("a song listened to: ten seconds more for the line, once a song", () => {
  const t = table([...four, "p5"]);
  t.do("p1", "start", start);
  t.do("p1", "go");
  const r = t.r();
  const mate = r.teams[r.turn].find((p) => p !== r.who)!;
  ok(!t.do(r.teams[other(r.turn)][0], "hear", { i: 0 }) && !t.do("p5", "hear", { i: 0 }), "only theirs to hear");
  ok(!t.do(r.who, "hear", { i: 3 }) && !t.do(r.who, "hear", { i: "0" }) && !t.do(r.who, "hear") && !t.do(r.who, "hear", { i: -1 }), "one of the three");
  ok(t.do(mate, "hear", { i: 1 }) && t.r().till === r.till + RELAY.hearMs, "ten seconds more");
  ok(JSON.stringify(t.r(r.who).help!.heard) === "[1]" && t.r("tv-1").help!.by === mate, "both their phones know which, the big screen whose phone");
  ok(!t.do(r.who, "hear", { i: 1 }) && t.r().till === r.till + RELAY.hearMs, "once a song");
  t.do(mate, "help");
  for (const i of [0, 1, 2]) t.do(mate, "hear", { i });
  ok(t.r().till === r.till + RELAY.hears * RELAY.hearMs && JSON.stringify(t.r(mate).help!.heard) === "[0,1,2]", "three songs' worth at most in a line, others asked for or not; the rest can still be heard");
  t.wait(r.till - clock + 500);
  ok(t.r().at === "sing", "the time it had is past, and they still sing");
  t.wait(RELAY.hears * RELAY.hearMs);
  ok(t.r().at === "out" && t.r().out!.why === "time", "then it's over");
});

test("words someone sets themselves: songs with the word in their name, never with the one the team mustn't sing", () => {
  const songs = DJ_SONGS.map(([, t, a]) => [t, a] as const);
  ok(helpFrom(songs, "花", undefined, "心").every((x) => x.t.includes("花") && !x.t.includes("心")), "花, without 心");
  ok(helpFrom(songs, "颜色", RELAY_CARDS.zh.find((c) => c.id === "color")!.like, "红").every((x) => !x.t.includes("红")), "a colour, not red");
  ok(helpFrom([["爱 (Live)", "A"], ["爱", "B"]], "爱", undefined, "").length === 1, "a song once");
  ok(helpFrom([["Counting Stars", "A"], ["Don't Start Now", "B"], ["Star Girl", "C"]], "star", undefined, "girl").map((x) => x.t).join() === "Counting Stars", "an English word by itself: stars, not start");
  ok(helpFrom([["Take Me Home", "A"], ["Homewrecker", "B"], ["Home", "C"]], "home", undefined, "me").map((x) => x.t).join() === "Home", "and so is the one they mustn't sing: home has me in it, and is fine");
  const t = table([...four, "p5"]);
  t.do("p1", "start", start);
  t.do("p5", "set", { say: "雨", a: "天", b: "心" });
  t.do("p1", "go");
  const r = t.r();
  const h = t.r(r.who).help!.songs!;
  ok(h.length === RELAY.hints && h.every((x) => x.t.includes("雨") && !x.t.includes(r.turn === "a" ? "天" : "心") && x.p), `three with 雨 in their name: ${h.map((x) => x.t).join("、")}`);
  t.do("p1", "stop");
  t.do("p1", "start", start);
  t.do("p5", "set", { say: "鑫龘", a: "天", b: "心" });
  t.do("p1", "go");
  ok(t.r(t.r().who).help!.songs!.length === 0 && !t.do(t.r().who, "hear", { i: 0 }), "a word no song has: none, and the game goes on");
});

test("people come and go: whoever leaves is out of their team, their line the next one's; a team with nobody ends it; whoever comes late sings from the next round", () => {
  const t = table([...four, "p5"]);
  t.do("p1", "start", start);
  t.do("p1", "go");
  const r = t.r();
  ok(t.do("p5", "join") && t.r().late.includes("p5") && !t.r().teams.a.concat(t.r().teams.b).includes("p5"), "p5 knows both words: in from the next round");
  t.e.act(r.who, { a: "leave" });
  t.e.flush();
  const q = t.r("p5");
  ok(!q.teams[r.turn].includes(r.who) && q.who === r.teams[r.turn].find((p) => p !== r.who) && q.at === "sing", "someone gone mid-line: a teammate sings");
  t.do("p5", "caught", { who: q.who });
  t.do("p5", "next");
  ok(t.r("p5").teams[r.turn].includes("p5"), "p5 sings with the smaller team now");
  for (const p of [...t.r("p5").teams[r.turn]].filter((x) => x !== "p5")) t.e.act(p, { a: "leave" });
  t.e.flush();
  ok(!!t.r("p5"), "one left in it is enough");
  t.e.act("p5", { a: "leave" });
  t.e.flush();
  const left = t.e.d.seats[0].id;
  ok(t.dj(left).relay === null && !t.dj(left).deck.paused, "nobody left in a team: it's over, the music goes on");
});

test("only watching: no part in a team, but a voice; the night ended takes the game with it; no TV on is fine too", () => {
  const t = table(["p1", "p2", "p3"], { watch: ["p3"] });
  ok(t.do("p1", "start", { a: ["p1"], b: ["p2", "p3"], win: 1, deck: "en" }) && !t.r().teams.b.includes("p3"), "someone just watching isn't put in a team");
  ok(!!t.r("p3").bans.a && !!t.r("p3").bans.b, "they know both words");
  ok(RELAY_CARDS.en.some((c) => c.say === t.r().say), "an English card");
  t.do("p1", "go");
  ok(t.r().who === "p1" || t.r().who === "p2", "one a side");
  t.do("p3", "caught", { who: t.r().who });
  ok(t.r().at === "out" && Math.max(t.r().score.a, t.r().score.b) === 1, "one round is a match here");
  t.e.act("p1", { a: "g", g: { x: "phase", phase: "end" } });
  t.e.flush();
  ok(t.dj("p1").phase === "end" && t.dj("p1").relay === null, "散场: no game left over it");
  t.wait(10_000);
  ok(t.pens().length === 0, "nor a drink");
  const off = table(["p1", "p2"], { live: false });
  ok(off.do("p1", "start", { a: ["p1"], b: ["p2"], win: 1 }) && off.dj("p1").phase === "wait", "before the TV starts");
  off.wait(RELAY.firstMs);
  ok(off.r().at === "sing", "the clock runs all the same");
});

test("a table saved in the middle of a game comes back to it, and one saved before there was one is fine", () => {
  const t = table(four);
  t.do("p1", "start", start);
  const saved = JSON.parse(JSON.stringify(t.e.d));
  const e = new RoomEngine(saved, { now: () => clock, rand });
  ok((e.view("p1").game as DjView).relay?.say === t.r().say, "the same round");
  clock += RELAY.firstMs;
  e.due();
  ok((e.view("p1").game as DjView).relay?.at === "sing", "and its clock");
  // (a game begun before Dec 25, when songs came only when asked for)
  const was = (saved.game.s as { relay: Record<string, unknown> }).relay;
  delete was.given;
  Object.assign(was, { help: null, helps: { a: 1, b: 1 } });
  const then = new RoomEngine(structuredClone(saved), { now: () => clock, rand });
  const sings = (then.view("p1").game as DjView).relay as RelayView;
  then.act(sings.who, { a: "g", g: { x: "relay", do: "hear", i: 0 } });
  ok(sings.at === "sing" && sings.help === null, "a line begun without songs goes on without");
  then.act(sings.who, { a: "g", g: { x: "relay", do: "sung", who: sings.who } });
  const next = ((then.view("p1").game as DjView).relay as RelayView).who;
  ok(((then.view(next).game as DjView).relay as RelayView).help?.songs?.length === RELAY.hints, "and the next has its three");
  delete (saved.game.s as Record<string, unknown>).relay;
  delete (saved.game.s as Record<string, unknown>).relayPast;
  const old = new RoomEngine(saved, { now: () => clock, rand });
  ok((old.view("p1").game as DjView).relay === null, "none");
});

test("a night of it, played by nobody in particular: every state holds together", () => {
  const names = ["p1", "p2", "p3", "p4", "p5", "p6", "p7"];
  const t = table(names);
  const moves = ["start", "stop", "swap", "set", "go", "sung", "caught", "nope", "help", "hear", "undo", "next", "join"];
  let games = 0;
  for (let i = 0; i < 4000; i++) {
    const pid = names[int(names.length)];
    const r = t.r(pid);
    let what = moves[int(moves.length)];
    if (what === "stop" && int(12)) what = "sung";
    if (what === "caught" && int(3)) what = "sung";
    if (t.do(pid, what, { ...start, a: names.slice(0, 1 + int(3)), b: names.slice(3, 4 + int(3)), who: r?.who, to: names[int(7)], i: int(4), say: "月", ...(what === "set" ? { a: "圆", b: "亮" } : {}) }) && what === "start") games++;
    if (!int(6)) t.wait(int(20_000));
    const n = t.r(pid);
    if (!n) continue;
    const all = [...n.teams.a, ...n.teams.b];
    ok(new Set(all).size === all.length && n.teams.a.length > 0 && n.teams.b.length > 0, `${i}: each in one team, nobody's empty`);
    ok(n.teams[n.turn].includes(n.who) || n.at === "out" || n.at === "over", `${i}: whoever sings is in the team whose turn it is`);
    ok(n.score.a >= 0 && n.score.b >= 0 && Math.max(n.score.a, n.score.b) <= n.win && n.chain >= 0, `${i}: the score adds up`);
    ok((n.at === "out") === !!n.out || n.at === "over", `${i}: why, only when it's lost`);
    const mine = (["a", "b"] as Side[]).find((x) => n.teams[x].includes(pid));
    if (mine && (n.at === "sing" || n.at === "ready")) ok(n.bans[mine] === undefined, `${i}: still a secret`);
    if (n.at === "sing") ok(mine === n.turn ? n.help?.songs?.length === RELAY.hints : !n.help?.songs, `${i}: three songs for whoever's turn it is, and nobody else`);
    if (failures > 5) return;
  }
  ok(games > 5, `${games} games`);
});

console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
