/* Engine flow tests: run with `npx tsx tests/engine.test.ts` */
import { countdown, cued, loaded, pressBy, reqOrder } from "../src/shared/dj/deck";
import { ENERGY, FAKE_MIX, heatLean, LEAN, mixFor } from "../src/shared/dj/curve";
import { recapOf } from "../src/party/dj/recap";
import { coaching } from "../src/party/limbo/coach";
import { limboLift, limboStyle } from "../src/party/limbo/music";
import { GROOVES } from "../src/lib/music";
import { styleForRequest, trackFor } from "../src/shared/dj/requests";
import { CHEER, DECK, GIFT, MIX_FX, MIXER, SHARED_BY, SONG_SENT } from "../src/shared/dj/types";
import { BOIL, fillOf, meterAt, TOSS } from "../src/shared/dj/boil";
import { DANMU, DANMU_READY } from "../src/shared/dj/danmu";
import { SFX, SFX_CATS, SFX_TIMES } from "../src/shared/dj/sfx";
import { freshRoom, RoomEngine, type Output } from "../src/shared/engine/room";
import { applyMove as euApply, collectTrick as euCollect, fullDeck as euDeck, legalPlays as euLegal, newGame as euNew, nextHand as euNext, pauseFor as euPause, sortHand, SUITS as EU_SUITS, team as euTeam, trickWinner as euWinner, viewOf as euView, type EState } from "../src/shared/euchre";
import { adviseBid as euAdvise, bitsFor as euBits, botMove as euBot, mindOf as euMind, mindOfView as euMindOfView, Solver as EuSolver, Weigher as EuWeigher, whyCard as euWhy } from "../src/shared/euchreBrain";
import { headToHeadPoints, nextWriters, presentMs } from "../src/shared/punchline";
import { PUNCH_FINAL, PUNCH_PROMPTS, seasonPack } from "../src/data/punchline";
import { ceremonyAt, ceremonySteps, nightAwards, partIn, ranking, tonightsParts } from "../src/party/drama/awards";
import { frontPage, storyOf, storyOfAct } from "../src/party/drama/frontPage";
import { GALA_AFTER_PAY, GALA_NOW, STAMP_AFTER } from "../src/shared/dramaTimes";
import { costumeOf } from "../src/party/drama/puppetArt";
import { ONLINE_GAMES, timesOf, type Action, type GameView, type PenaltyEvent, type RoomEvent } from "../src/shared/protocol";
import { POT_MAX, potStep } from "../src/shared/engine/games/dice";
import { LIMBO_MODES, PARTY_KINDS, POSE_DEEPEST, TILT_SIDES, WALK_STEPS, angleFor, atFloor, barAngleAt, barFor, barTo, barWindowMs, easedAngle, kindFor, limboAngle, shortOf, steadyMs } from "../src/shared/engine/games/limbo";
import { BETWEEN_MS, CHECK_MS, CROWN_MS, SLOW_GRACE_MS } from "../src/shared/engine/games/freeze";
import { drawSong, FREEZE_SONGS, inSeason, musicOk, olden, planRound, POSE_COUNT, sectionOf, songAfter, songBpm, SONG_KINDS, tricksOn } from "../src/shared/engine/games/freezeRound";
import { POSES } from "../src/party/freeze/poses";
import { freezeJudge, slowJudge } from "../src/party/freeze/motion";
import { slowGrid, slowSteps, styleOf } from "../src/party/freeze/groove";
import { SONG_FILES } from "../src/party/freeze/songFiles";
import { MUSIC_KINDS, musicSays, songName, songsOf } from "../src/party/freeze/songs";
import { clickIn, heardBy } from "../src/party/freeze/tape";
import { beatsIn, clipsToKeep, clipTime, filmScript, partAt as filmPart, takesFor, type Take } from "../src/party/freeze/film/script";
import { beatAt, partAt } from "../src/party/freeze/club/time";
import { floorOf, floorsFor, rowsOf } from "../src/party/freeze/club/layout";
import { bonesOf, crownRig, LEG, rigOf, seedOf, type Limb } from "../src/party/freeze/club/statue";
import { bestShots, holdAwards } from "../src/party/freeze/shots";
import { bodiesOf, outlineJudge, torsoIn, type Look } from "../src/party/freeze/camjudge";
import { makeSteady } from "../src/party/freeze/steady";
import { GROUPS as DRAMA_GROUPS, PK_LINES as DRAMA_PK_LINES, PK_STYLES as DRAMA_STYLES, SCENES as DRAMA_SCENES, pkSeeUrl, pkStyle } from "../src/data/drama";
import { HOT_SCENES as DRAMA_HOT } from "../src/data/dramaHot";
import { castSize as dramaCastSize, MAX_CAST as DRAMA_MAX_CAST, sceneSizes as dramaSizes } from "../src/shared/engine/games/drama";
import { cueAt as dramaCueAt, cuePlan as dramaCuePlan, FREE_MS as DRAMA_FREE_MS, STEPS as DRAMA_STEPS, TURN_MS as DRAMA_TURN_MS } from "../src/shared/dramaCue";
import { openBook as openDramaBook } from "../src/party/drama/book";
import { askedOf as dramaAskedOf, bitsMs as dramaBitsMs, bitsOf as dramaBitsOf, cueOf as dramaCueOf, liveCue as dramaLiveCue, nextTurn as dramaNextTurn } from "../src/party/drama/cues";
import { FIRST_TIME_TIPS as DRAMA_TIPS, GENERIC_BEATS as DRAMA_GENERIC_BEATS, GUIDES as DRAMA_GUIDES, roleGuide as dramaRoleGuide } from "../src/data/dramaGuide";
import { CLIPS as DRAMA_CLIPS, clipFrom, clipRuns, clipsBriefly } from "../src/data/dramaClips";
import { CLASSICS as DRAMA_CLASSICS, CLASSIC_TIPS as DRAMA_CLASSIC_TIPS, CSET_NAME as DRAMA_CSET_NAME } from "../src/data/dramaClassics";
import { DRAWN_ART as DRAMA_DRAWN_ART } from "../src/data/dramaArt";
import { INNOCENT as DRAMA_INNOCENT, SCRIPTS as DRAMA_SCRIPTS } from "../src/data/dramaScripts";
import { MORE_SCRIPTS as DRAMA_MORE_SCRIPTS } from "../src/data/dramaScripts2";
import { SPICY_SCRIPTS as DRAMA_SPICY_SCRIPTS } from "../src/data/dramaScripts3";
import { SCRIPTED as DRAMA_SCRIPTED } from "../src/data/dramaScriptIds";
import { READ_DRESS as DRAMA_READ_DRESS, READ_KINDS as DRAMA_READ_KINDS, READ_PASS as DRAMA_READ_PASS, READ_TIPS as DRAMA_READ_TIPS, READINGS as DRAMA_READINGS, RSET_NAME as DRAMA_RSET_NAME } from "../src/data/dramaReadings";
import { readSets as dramaReadSets } from "../src/data/dramaReadSets";
import { CLASSIC_MOOD as DRAMA_CLASSIC_MOOD, MOODS as DRAMA_MOODS, READ_MOOD as DRAMA_READ_MOOD, SCENE_MOOD as DRAMA_SCENE_MOOD } from "../src/data/dramaMusic";
import { actPiece as dramaActPiece, compose as dramaCompose, seedOf as dramaSeedOf, THEME as DRAMA_THEME } from "../src/party/drama/compose";
import type { DramaReadKind, DramaReadSet } from "../src/shared/protocol";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { COMMANDS as KING_COMMANDS, commandText } from "../src/data/king";
import { CARDS as PROMPT_CARDS, catAt as promptCatAt, CATS as PROMPT_CATS, FAMILY as PROMPT_FAMILY, FAMILY_ALL as PROMPT_FAMILY_ALL, isFamily as promptIsFamily, LISTED as PROMPT_LISTED, MILD as PROMPT_MILD, SHOWS as PROMPT_SHOWS, SPICY_FROM as PROMPT_SPICY_FROM } from "../src/data/prompts";
import { awardsOf, deal, depthAt, fillWho, fold, hasWho, leftIn, lotRun, packPlaces, pickWho, PROMPTS_LOT, twistFor, TWISTS, type Twist, type TwistAt } from "../src/shared/prompts";
import * as promptsTable from "../src/games/promptsTable";
import { speedOf } from "../src/lib/trail";
import { guessMatches, wordsOf } from "../src/data/postit";
import { KINDS, QUESTIONS, suggest } from "../src/data/postitQuestions";
import { deckFor, TITLE_PACK as SUPER_PACK, TITLES as SUPER_TITLES, yearTurns } from "../src/data/superlatives";
import { lastTitles } from "../src/party/superlatives/last";
import { cupNow, MANY, PACE, RANKS as ROGUE_RANKS, REST_MS, ROGUE_MS, RULES as ROGUE_RULES, ruleWords, SNATCH_MS, VARIANTS as ROGUE_VARIANTS, type Rank } from "../src/data/rogue13";
import { DARES, limitsOf, promptText, saysNo, SECRETS, TRUTHS } from "../src/data/truthDare";
import { cardAt, FESTIVE, placesOf as truthPlaces, WORLD } from "../src/data/truthFestive";
import { GUEST_DARES, type Guest } from "../src/data/truthGuests";
import { packMet } from "../src/shared/truthMet";
import { FLIP_MS, SLIP_MAX } from "../src/shared/engine/games/truth";
import { fairSeats } from "../src/shared/truthFair";
import { KING_TOSS_MS } from "../src/shared/engine/games/king";
import { DECK_GROUPS as HEADS_DECK_GROUPS, HEADS_DECKS, NOTES } from "../src/data/postit";
import { BUILT_IN, sliceLabel } from "../src/data/wheel";
import { SHOW as WHEEL_SHOW } from "../src/shared/wheelSpin";
import { SONG_ROWS } from "../src/data/songs";
import { CAT_BIT, decoysFor, fourTitles, fromRow, inPool, moodOf, pickSong, poolSize, samePool, singersOf } from "../src/shared/songs";
import { SPECIALS } from "../src/data/songPools";
import { challengeCode, challengeScore, challengeUrl, readChallenge, seeded } from "../src/party/tune/challenge";
import { canPlay, DECK_SIZE, FACES, faceOf, type LcColor, type LcKind } from "../src/shared/lastcard/cards";
import { LC_AWAY_MS } from "../src/shared/engine/games/lastcard";
import { DRAW_WORDS } from "../src/data/drawGuess";
import { INK_NAMES } from "../src/components/plateLabels";
import { ADULT_PAIRS, VAN_PAIRS, WORD_PAIRS } from "../src/data/undercover";
import { TIPS, TIPS_EACH, tipsFor } from "../src/data/ucTips";
import { isPair, PAY_MS, READ_MS, sameWord, saysWord, toCatch, WRITE_MS } from "../src/shared/engine/games/undercover";
import { drawMatches, drawNear } from "../src/shared/engine/games/draw";
import { bankOf, enPieces } from "../src/shared/engine/games/drawBank";
import { DRAW_GUESS_MAX, DRAW_ROUND_MS, FIRE_AGAIN_MS, FIRE_IN_MS, INK_BEFORE, INK_COLORS, INK_ERASER, TRUTH_DRAW_COUNT_MS } from "../src/shared/protocol";
import { hintBlanks, hintSay, hintZh, hintZhSay, hintZhShown } from "../src/online/games/drawHint";

let clock = 1_000_000;
let seed = 7;
const host = { now: () => clock, rand: () => ((seed = (seed * 16807) % 2147483647) / 2147483647) };
let failures = 0;
function ok(cond: unknown, msg: string) {
  if (!cond) {
    failures++;
    console.log("  FAIL:", msg);
  }
}

function setup(n: number) {
  const eng = new RoomEngine(freshRoom("ABCD", clock), host);
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  ok(eng.hello(ids[0], "Host", true) === null, "host creates");
  for (const id of ids.slice(1)) ok(eng.hello(id, id.toUpperCase(), false) === null, `${id} joins`);
  eng.flush();
  const events: RoomEvent[] = [];
  const act = (pid: string, a: Action) => {
    const dice = seed;
    eng.act(pid, a);
    // (命运转盘 deals other games onto its wheel every night: the tests after one that opens it mustn't feel that)
    if (a.a === "start" && a.game === "wheel") seed = dice;
    const o = eng.flush();
    events.push(...o.events);
    return o;
  };
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => act(pid, { a: "g", g: { x, ...rest } });
  const view = <V extends GameView>(pid: string) => eng.view(pid).game as V;
  const advance = (ms: number) => {
    clock += ms;
    eng.due();
    const o: Output = eng.flush();
    events.push(...o.events);
  };
  const pens = () => events.filter((e): e is PenaltyEvent => e.k === "penalty");
  return { eng, ids, act, g, view, advance, events, pens };
}

/** 命运转盘: where the slice with this id is on the wheel. */
const sliceAt = (t: ReturnType<typeof setup>, id: string) => t.view<Extract<GameView, { id: "wheel" }>>("p0").slices.findIndex((x) => x.id === id);

/** 命运转盘: the wheel stops, shows what it stopped on, and what that means begins. */
function wheelLands(t: ReturnType<typeof setup>) {
  t.advance(t.view<Extract<GameView, { id: "wheel" }>>("p0").revealAt - clock + WHEEL_SHOW + 20);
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

// (a phone opens 戏精大赏's book once it's in: here it's open from the start)
await openDramaBook();

test("room basics: join, errors, host transfer, kick", () => {
  const t = setup(3);
  ok(t.eng.hello("x", "late", true) === "exists", "create on busy code refused");
  const e2 = new RoomEngine(freshRoom("ZZZZ", clock), host);
  ok(e2.hello("q", "Q", false) === "no-room", "join missing room refused");
  t.eng.setOnline("p0", false);
  t.eng.flush();
  t.advance(26_000);
  ok(t.eng.d.host === "p1", "host moves to next online player after grace");
  t.act("p1", { a: "kick", pid: "p2" });
  ok(!t.eng.d.seats.some((s) => s.id === "p2"), "kicked removed");
  // (Steve 2026-11-23: the host's kick isn't a ban; the code lets them back in)
  ok(t.eng.hello("p2", "back", false) === null && t.eng.d.seats.some((s) => s.id === "p2" && s.name === "back"), "kicked can sit down again with the code");
  t.eng.adminKick("p2", true);
  ok(t.eng.hello("p2", "back", false) === "kicked", "the site owner's ban keeps them out");
});

test("投票请离桌: more than half of everybody else, and the seat goes", () => {
  const t = setup(6);
  const room = (pid = "p0") => t.eng.view(pid);
  const vote = () => room().vote;
  const said = (k: "vote" | "stays" | "left") => t.events.filter((e) => e.k === k);
  const say = (pid: string, yes: boolean, n = vote()?.n ?? 0) => t.act(pid, { a: "ballot", n, yes });
  ok(t.act("p1", { a: "vote", pid: "p1" }).events.length === 0 && !vote(), "nobody asks about themselves");
  ok(t.act("p1", { a: "vote", pid: "nobody" }).events.length === 0 && !vote(), "nor about somebody who isn't at the table");

  // p1 (not the host) asks about p5: five others, three of them have to agree, p1 is the first
  t.act("p1", { a: "vote", pid: "p5" });
  ok(vote()?.who === "p5" && vote()?.by === "p1" && vote()?.yes === 1 && vote()?.need === 3 && vote()?.can.join() === "p0,p1,p2,p3,p4" && said("vote").length === 1, `a vote is on: 1 of 3 (${JSON.stringify(vote())})`);
  ok(room("p1").ballot === true && room("p2").ballot === undefined && room("p5").ballot === undefined, "a phone is told its own answer");
  t.act("p2", { a: "vote", pid: "p3" });
  ok(vote()?.who === "p5", "one vote at a time");
  say("p5", false);
  ok(vote()?.voted.join() === "p1", "whoever it is about has no say in it");
  say("p2", true, 999);
  ok(vote()?.yes === 1, "an answer to another vote counts for nothing");
  say("p2", true);
  say("p2", true);
  ok(vote()?.yes === 2 && vote()?.voted.join() === "p1,p2" && !JSON.stringify(room("p3").vote).includes("no"), "nobody answers twice, and nobody is told who said what");
  say("p2", false);
  ok(vote()?.yes === 1 && room("p2").ballot === false, "but they can change their mind");
  say("p2", true);
  const o = say("p0", true);
  ok(!vote() && !t.eng.d.seats.some((s) => s.id === "p5") && o.kicked.join() === "p5" && o.voted === "p5", "the third yes: the seat goes, and their phone hears it was the table");
  ok((said("left").at(-1) as { voted?: true }).voted === true && !t.eng.d.timers.some((x) => x.key === "vote"), "everybody hears why");
  ok(t.eng.hello("p5", "P5", false) === null, "the code lets them back in, as after the host's kick");

  // enough people say no: it is over at once, and nobody can ask about them again for a while
  clock += 60_000;
  t.act("p1", { a: "vote", pid: "p2" });
  const n = vote()!.n;
  for (const p of ["p3", "p4"]) say(p, false);
  ok(!!vote(), "two of five say no: three could still say yes");
  say("p5", false);
  ok(!vote() && t.eng.d.seats.some((s) => s.id === "p2") && said("stays").length === 1 && (room().spared?.p2 ?? 0) > clock, "the third no: they stay");
  say("p0", true, n);
  clock += 60_000;
  t.act("p3", { a: "vote", pid: "p2" });
  ok(!vote(), "somebody the table has let stay isn't asked about again right away, whoever asks");
  t.act("p3", { a: "vote", pid: "p4" });
  ok(vote()?.who === "p4", "somebody else can be");
  // time runs out with too few answers
  say("p0", true);
  t.advance(46_000);
  ok(!vote() && t.eng.d.seats.some((s) => s.id === "p4") && said("stays").length === 2, "nobody else says anything: of somebody who is here it takes more than half");
  t.act("p3", { a: "vote", pid: "p1" });
  ok(vote()?.who === "p1", "the same person asks again, a while later");
  t.act("p1", { a: "leave" });
  ok(!vote() && said("stays").length === 2, "they leave by themselves: nothing left to vote on");
  t.advance(200_000);
  ok(!room().spared, "and in the end everything is as it was");
});

test("投票请离桌: a phone that has dropped, the host, a big screen, few people", () => {
  const room = (t: ReturnType<typeof setup>) => t.eng.view("p0");
  const off = (t: ReturnType<typeof setup>, pid: string, on = false) => {
    t.eng.setOnline(pid, on);
    const o = t.eng.flush();
    t.events.push(...o.events);
  };
  // dropped: back before it is settled, there is nothing left to vote on
  const t = setup(5);
  off(t, "p4");
  t.act("p1", { a: "vote", pid: "p4" });
  ok(room(t).vote?.need === 3 && room(t).vote?.can.join() === "p0,p1,p2,p3", "four here: three have to agree");
  off(t, "p4", true);
  ok(!room(t).vote && (t.events.at(-1) as { k: string; back?: true }).k === "stays" && (t.events.at(-1) as { back?: true }).back === true && !room(t).spared, "their phone is back: no vote any more");
  // ... and when the time is up, whatever most of those who answered said
  off(t, "p4");
  t.advance(30_000);
  t.act("p1", { a: "vote", pid: "p4" });
  t.advance(46_000);
  ok(!t.eng.d.seats.some((s) => s.id === "p4"), "of somebody who isn't here, a yes and no no is enough once the time is up");

  // a phone that was asleep when it began wakes up and answers; one that came later doesn't
  const u = setup(6);
  for (const p of ["p3", "p4"]) off(u, p);
  u.act("p1", { a: "vote", pid: "p5" });
  ok(room(u).vote?.need === 2 && room(u).vote?.can.join() === "p0,p1,p2", "three here to answer");
  u.eng.hello("p9", "P9", false);
  u.act("p9", { a: "ballot", n: room(u).vote!.n, yes: true });
  ok(room(u).vote?.yes === 1, "somebody who has only just sat down has no say in it");
  off(u, "p3", true);
  ok(room(u).vote?.need === 3, "one more is here: one more to ask");
  u.act("p3", { a: "ballot", n: room(u).vote!.n, yes: true });
  ok(room(u).vote?.yes === 2, "and their answer counts");
  u.act("p2", { a: "ballot", n: room(u).vote!.n, yes: true });
  ok(!u.eng.d.seats.some((s) => s.id === "p5"), "three of four");

  // the host can be voted off like anybody: the table passes on, and a game goes on without them
  const h = setup(4);
  h.act("p0", { a: "start", game: "wheel" });
  h.act("p2", { a: "vote", pid: "p0" });
  h.act("p1", { a: "ballot", n: h.eng.d.vote!.n, yes: true });
  ok(h.eng.d.host === "p1" && !h.eng.d.seats.some((s) => s.id === "p0") && h.eng.view("p1").game?.id === "wheel", "the host is voted off: the next one has the table, and the wheel is still on");

  // one other person is not a table
  const two = setup(2);
  two.act("p1", { a: "vote", pid: "p0" });
  ok(!two.eng.d.vote && two.eng.d.seats.length === 2, "two people: one can't send the other off");
  off(two, "p0");
  two.act("p1", { a: "vote", pid: "p0" });
  ok(two.eng.d.seats.length === 1 && two.eng.d.host === "p1", "unless the other's phone is gone: then there is nobody else to ask");

  // a seat that only watches (a phone that is the TV) has no say; it can be asked about
  const w = setup(4);
  w.act("p0", { a: "watch", pid: "p3", on: true });
  w.act("p3", { a: "vote", pid: "p1" });
  ok(!w.eng.d.vote, "a big screen doesn't ask");
  w.act("p1", { a: "vote", pid: "p3" });
  ok(room(w).vote?.can.join() === "p0,p1,p2", "nor answers");
  w.act("p0", { a: "kick", pid: "p3" });
  ok(!w.eng.d.vote && !w.eng.d.seats.some((s) => s.id === "p3"), "the host's own word settles it");
  // the same code for another party
  w.act("p1", { a: "vote", pid: "p2" });
  for (const p of ["p0", "p1", "p2"]) off(w, p);
  w.advance(40_000);
  clock += 700_000;
  ok(w.eng.hello("z0", "Z", true) === null && !w.eng.view("z0").vote && !w.eng.view("z0").spared, "a code that is used again begins with no vote on");
});

test("over: five hours after the last play, with nobody there", () => {
  const H = 3_600_000;
  const t = setup(2);
  const off = () => {
    for (const p of ["p0", "p1"]) t.eng.setOnline(p, false);
    t.eng.flush();
  };
  t.act("p0", { a: "react", r: "cheers" });
  off();
  t.advance(4.9 * H);
  ok(t.eng.exists && t.eng.info().exists, "still theirs just before");
  // the phone on the table's page wakes up and goes back to sleep, now and then: that isn't playing
  for (let i = 0; i < 3; i++) {
    ok(t.eng.hello("p0", "A", false) === null, "back in its seat");
    t.act("p0", { a: "call", on: true });
    t.eng.setOnline("p0", false);
    t.eng.flush();
    t.advance(0.02 * H);
  }
  t.advance(0.1 * H);
  ok(!t.eng.exists && !t.eng.info().exists, "five hours: over, however often a phone looked in");
  ok(t.eng.hello("p0", "A", false) === "no-room" && t.eng.hello("x", "X", false) === "no-room", "nobody sits down at it any more");
  ok(t.eng.claim("y", "A", false) === null, "nor takes a seat there back");
  ok(t.eng.hello("p0", "A", true) === null && t.eng.d.seats.length === 1 && t.eng.exists, "its code opens a new table");
  t.eng.setOnline("p0", false);
  t.eng.flush();
  t.advance(1 * H);
  ok(t.eng.exists, "and that one has its own five hours");
});

test("over: not while somebody plays, or a phone or a big screen is there", () => {
  const H = 3_600_000;
  const t = setup(3);
  // a long evening: something is done every couple of hours
  for (let i = 0; i < 4; i++) {
    t.advance(2 * H);
    t.act("p1", { a: "react", r: "cheers" });
  }
  for (const p of t.ids) t.eng.setOnline(p, false);
  t.eng.flush();
  t.advance(4.5 * H);
  ok(t.eng.exists, "eight hours in and four and a half after the last cheer");
  ok(t.eng.hello("p2", "C", false) === null, "one is back");
  t.eng.flush();
  t.advance(3 * H);
  ok(t.eng.exists && !t.eng.over, "somebody is there: not over, played or not");
  t.eng.setOnline("p2", false);
  t.eng.setScreens(1);
  t.eng.flush();
  ok(t.eng.exists && t.eng.hello("p1", "B", false) === null, "a big screen shows it: whoever scans it sits down");
  t.eng.setOnline("p1", false);
  t.eng.setScreens(0);
  t.eng.flush();
  ok(!t.eng.exists, "the screen off and nobody there: over at once");
  // a game goes on by itself with its players there (nobody has to touch a phone)
  const g = setup(4);
  g.act("p0", { a: "start", game: "undercover" });
  const from = g.eng.d.played!;
  g.advance(20 * 60_000);
  for (let i = 0; i < 12; i++) g.advance(30 * 60_000);
  ok(g.eng.d.played! >= from, "the clock of play never runs backwards");
  // stored before this was kept: when anything last changed
  const old = setup(2);
  for (const p of ["p0", "p1"]) old.eng.setOnline(p, false);
  old.eng.flush();
  old.advance(60_000);
  delete old.eng.d.played;
  old.advance(4 * H);
  ok(old.eng.exists, "an older table has its five hours too");
  old.advance(1.1 * H);
  ok(!old.eng.exists, "and no more");
});

test("over: a game whose rounds go on by themselves, and everybody has left: ten minutes more at most, and over like any other", () => {
  // (the clock and the dice put back after: tests further down count on where they were)
  const [was, dice] = [clock, seed];
  const H = 3_600_000;
  const games = {
    limbo: (t: ReturnType<typeof setup>) => {
      for (const p of t.ids) t.g(p, "sensor", { on: true });
      t.g("p0", "go");
    },
    superlatives: (t: ReturnType<typeof setup>) => {
      t.g("p0", "config", { mode: "whisper" });
      t.g("p0", "start");
    },
  };
  /** As the rooms server does (worker/index.ts, alarm and arm): on to its next alarm, until there's none before `until`. How often it woke. */
  const alone = (eng: RoomEngine, until: number) => {
    for (let woke = 0; ; woke++) {
      const at = Math.min(eng.nextAlarm() ?? eng.overAt, eng.overAt);
      if (eng.over || at > until || woke > 5000) return woke;
      clock = Math.max(clock + 50, at);
      if (eng.over) continue;
      eng.due();
      eng.flush();
    }
  };
  for (const [game, go] of Object.entries(games) as [keyof typeof games, (t: ReturnType<typeof setup>) => void][]) {
    const left = () => {
      const t = setup(4);
      t.act("p0", { a: "start", game });
      go(t);
      for (const p of t.ids) t.eng.setOnline(p, false);
      t.eng.flush();
      return { ...t, at: clock };
    };
    for (const older of [false, true]) {
      const t = left();
      // (stored before 2026-12-25: it only knows when anything last changed)
      if (older) delete t.eng.d.played;
      const woke = alone(t.eng, t.at + 24 * H);
      ok(woke > 3 && woke < 150, `${game}: its clock ran on for a while, and stopped (${woke} times)`);
      ok(t.eng.over && clock - t.at > 4.9 * H && clock - t.at <= 5 * H + 1000, `${game}${older ? ", an older table" : ""}: over after five hours (${((clock - t.at) / H).toFixed(2)})`);
    }
    // somebody is back after an hour: it goes on from where it stood
    const t = left();
    alone(t.eng, t.at + H);
    clock = t.at + H;
    const v = t.eng.d.v;
    ok(t.eng.nextAlarm() === null && t.eng.exists, `${game}: nothing to wake up for, and still theirs`);
    ok(t.eng.hello("p1", "B", false) === null, "back in its seat");
    t.eng.flush();
    ok((t.eng.nextAlarm() ?? Infinity) <= clock, `${game}: its clock goes on at once`);
    alone(t.eng, clock + 60_000);
    ok(t.eng.d.v > v + 2, `${game}: and the rounds with it`);
  }
  [clock, seed] = [was, dice];
});

test("looks: a colour nobody else at the table has, a hat from the list", () => {
  const eng = new RoomEngine(freshRoom("ABCD", clock), host);
  const seat = (id: string) => eng.view(id).seats.find((s) => s.id === id)!;
  ok(eng.hello("a", "A", true, null, { c: 4, h: "egg" }) === null && seat("a").c === 4 && seat("a").h === "egg", "the first gets what it asked for");
  eng.hello("b", "B", false, null, { c: 4, h: "nonsense" });
  ok(seat("b").c !== 4 && seat("b").h === undefined, "pink is taken; a hat that isn't one is none");
  // the next colour looks nothing like the first (pink's neighbours are rose, orchid and coral)
  ok(![14, 10, 6].includes(seat("b").c!), "and the colour given instead looks nothing like it");
  for (let i = 0; i < 18; i++) ok(eng.hello(`n${i}`, `N${i}`, false) === null, `n${i} sits`);
  const all = eng.view("a").seats.map((s) => s.c);
  ok(all.length === 20 && new Set(all).size === 20, "twenty people, twenty colours");
  ok(all.slice(0, 15).every((c) => c! < 15), "and the first fifteen have the ones furthest apart");
  ok(eng.hello("late", "Late", false) !== null && eng.view("a").seats.length === 20, "the twenty-first finds the table full");
  eng.act("b", { a: "look", c: 4 });
  ok(seat("b").c !== 4, "nobody takes a colour someone has");
  eng.act("n0", { a: "leave" });
  const free = [...Array(20).keys()].find((c) => !eng.view("a").seats.some((s) => s.c === c))!;
  eng.act("b", { a: "look", c: free, h: "cat" });
  ok(seat("b").c === free && seat("b").h === "cat", "a free one, and a hat");
  eng.act("b", { a: "look", h: null });
  ok(seat("b").h === undefined && seat("b").c === free, "hat off, the colour stays");
  eng.hello("b", "B", false, null, { c: 4, h: "ram" });
  ok(seat("b").c === free && seat("b").h === undefined, "back after a drop: the seat keeps its looks");
  const { table } = eng.info();
  ok(table.length === 19 && table.filter((x) => x.host).length === 1 && !JSON.stringify(table).includes("name"), "the place card sees who is there, without names");
  // a table stored before seats had colours
  const old = freshRoom("OLDE", clock);
  old.host = "x";
  old.seats = [{ id: "x", name: "X", on: true, at: 0 }, { id: "y", name: "Y", on: true, at: 0, uid: "u", ac: 3 }, { id: "z", name: "Z", on: false, at: 0, uid: "v", ac: 3 }];
  const e2 = new RoomEngine(old, host);
  const cs = e2.view("x").seats.map((s) => s.c);
  ok(cs.every((c) => typeof c === "number") && new Set(cs).size === 3, "an old table's seats get theirs");
});

test("lobby: wishes, pokes, the host's hand on the table", () => {
  const t = setup(3);
  const want = (id: string) => t.eng.view("p0").seats.find((s) => s.id === id)!.want;
  t.act("p1", { a: "want", game: "wheel" });
  t.act("p2", { a: "want", game: "king" });
  ok(want("p1") === "wheel" && want("p2") === "king", "each has a wish");
  ok(!t.act("p1", { a: "want", game: "wheel" }).changed, "the same again changes nothing");
  t.act("p1", { a: "want", game: "nope" as never });
  ok(want("p1") === undefined, "a game that isn't one is no wish");
  t.act("p1", { a: "want", game: "wheel" });
  t.act("p0", { a: "start", game: "wheel" });
  ok(want("p1") === undefined && want("p2") === "king", "the game starts: that wish came true, the other waits");
  t.act("p0", { a: "end" });

  clock += 1000;
  let o = t.act("p1", { a: "poke", pid: "p2" });
  ok(o.events.some((e) => e.k === "poke" && e.by === "p1" && e.pid === "p2") && !o.changed && !o.persist && o.soon, "a poke goes round and isn't worth a save of its own");
  ok(!t.act("p1", { a: "poke", pid: "p2" }).events.length, "not ten a second");
  clock += 1000;
  ok(!t.act("p1", { a: "poke", pid: "p1" }).events.length && !t.act("p1", { a: "poke", pid: "gone" }).events.length, "not yourself, not nobody");

  o = t.act("p0", { a: "turn", g: "king", f: 0.25, v: -3 });
  ok(o.events[0]?.k === "turn" && !o.changed && !o.persist && !o.light && !o.soon, "the table turning is passed on and nothing is stored");
  ok(!t.act("p0", { a: "turn", g: "king", f: 0.3, v: -3 }).events.length, "at most 25 a second");
  clock += 1000;
  ok(!t.act("p1", { a: "turn", g: "king", f: 0, v: 0 }).events.length, "only the host's hand");
  ok(!t.act("p0", { a: "turn", g: "king", f: NaN, v: 0 }).events.length, "only numbers");
});

test("lobby: somebody's 想玩 turns the table by itself, but not out of the host's hand", () => {
  const t = setup(4);
  const front = () => ONLINE_GAMES[t.eng.view("p0").front];
  const turned = (o: { events: RoomEvent[] }) => o.events.flatMap((e) => (e.k === "spin" ? [[e.by, ONLINE_GAMES[e.index], e.scope]] : []));
  /** so much later: what happened by itself */
  const later = (ms: number) => {
    const from = t.events.length;
    t.advance(ms);
    return { events: t.events.slice(from) };
  };
  clock += 60_000;
  let o = t.act("p1", { a: "want", game: "undercover" });
  ok(front() === "undercover" && JSON.stringify(turned(o)) === '[["p1","undercover","lobby"]]' && o.changed, "said, and it is at the front for everybody, with whose wish it is");
  ok(t.eng.view("p0").seats[1].want === "undercover", "still over their head");
  clock += 5000;
  o = t.act("p2", { a: "want", game: "wheel" });
  ok(front() === "wheel" && turned(o).length === 1, "the next one's turns it again");
  ok(!turned(t.act("p2", { a: "want", game: null })).length && front() === "wheel", "taken back, it stays where it is");

  // the host has only just picked something: a moment to start it
  clock += 5000;
  t.act("p0", { a: "spin", scope: "lobby", index: ONLINE_GAMES.indexOf("king"), delta: 0, duration: 0.2 });
  clock += 1000;
  ok(!turned(t.act("p2", { a: "want", game: "wheel" })).length && front() === "king", "not off what the host has only just picked");
  t.act("p3", { a: "want", game: "dice" });
  later(2900);
  ok(front() === "king", "a few seconds of it");
  o = later(700);
  ok(front() === "dice" && JSON.stringify(turned(o)) === '[["p3","dice","lobby"]]', "then it turns, to the last one said meanwhile");

  // nor from under their hand, however long that is on it
  clock += 5000;
  for (let i = 0; i < 4; i++) {
    t.act("p0", { a: "turn", g: "king", f: 0.1, v: 1 });
    if (!i) t.act("p1", { a: "want", game: "truth" });
    later(2000);
  }
  ok(front() === "dice", "a hand on the table keeps it");
  later(4100);
  ok(front() === "truth", "let go, and it turns");

  // a wish that waits is gone with whoever takes it back, leaves, or once a game is on
  clock += 5000;
  t.act("p0", { a: "spin", scope: "lobby", index: ONLINE_GAMES.indexOf("king"), delta: 0, duration: 0.2 });
  t.act("p1", { a: "want", game: "wheel" });
  t.act("p1", { a: "want", game: null });
  later(6000);
  ok(front() === "king", "taken back before its turn came: nothing turns");
  t.act("p0", { a: "spin", scope: "lobby", index: ONLINE_GAMES.indexOf("king"), delta: 0, duration: 0.2 });
  t.act("p1", { a: "want", game: "wheel" });
  t.act("p0", { a: "start", game: "king" });
  ok(!turned(later(6000)).length && front() === "king" && t.eng.view("p0").playing === "king", "a game has begun: it plays");
  t.act("p2", { a: "want", game: "dice" });
  ok(front() === "king", "and nothing said during it turns anything");
  t.act("p0", { a: "end" });
  later(6000);

  // on and off, on and off: the table isn't a toy
  let spins = 0;
  for (let i = 0; i < 20; i++) {
    spins += turned(t.act("p3", { a: "want", game: i % 2 ? "truth" : "wheel" })).length;
    spins += turned(later(150)).length;
  }
  ok(spins > 0 && spins <= 3, `twenty in three seconds turn it ${spins} times`);
  ok(!turned(t.act("p0", { a: "want", game: "dice" })).length, "the host has a hand for that");
});

test("fireworks: anyone, for anyone, between games; everyone's finger goes round", () => {
  const t = setup(3);
  const fires = (o: Output) => o.events.filter((e) => e.k === "fire");
  let o = t.act("p1", { a: "fire", say: "birthday", pid: "p2" });
  const first = fires(o)[0];
  ok(first?.k === "fire" && first.by === "p1" && first.pid === "p2" && first.say === "birthday" && first.at === clock + FIRE_IN_MS, "a guest sets them off for somebody: everyone hears of it with the same moment to count down to");
  ok(o.soon && !o.changed && !o.persist, "at once, and nothing about it is kept");
  ok(!fires(t.act("p0", { a: "fire", say: "toast" })).length, "one show at a time");
  clock += FIRE_IN_MS + FIRE_AGAIN_MS;
  o = t.act("p0", { a: "fire", say: "toast" });
  ok(fires(o).length === 1 && !("pid" in fires(o)[0]), "a breath later the next one, for the whole table");
  clock += FIRE_IN_MS + FIRE_AGAIN_MS;
  ok(!fires(t.act("p0", { a: "fire", say: "toast", pid: "gone" })).length && !fires(t.act("p0", { a: "fire", say: "party" as never })).length, "not for nobody, and only words from the list");

  o = t.act("p2", { a: "spark", x: 0.25019, y: 0.4 });
  ok(o.events[0]?.k === "spark" && o.events[0].pid === "p2" && o.events[0].x === 0.25 && !o.changed && !o.persist && !o.light, "a finger on the sky is passed on and nothing is stored");
  ok(!t.act("p2", { a: "spark", x: 0.3, y: 0.4 }).events.length, "at most nine a second from one phone");
  ok(t.act("p1", { a: "spark", x: 1, y: 0 }).events.length === 1, "the next phone's own count");
  clock += 1000;
  ok(!t.act("p2", { a: "spark", x: NaN, y: 0.4 }).events.length && !t.act("p2", { a: "spark", x: 0.2, y: "high" as never }).events.length, "only numbers");
  const thrown = (w: unknown) => {
    clock += 200;
    return t.act("p2", { a: "spark", x: 0.2, y: 0.3, w: w as never }).events[0] as { w?: string };
  };
  ok(thrown("beer").w === "beer" && thrown("cake").w === "cake" && !("w" in thrown("rocket")) && !("w" in thrown("piano")), "what is thrown goes with it: only things there are, and a rocket goes without a word (older phones send nothing else)");

  t.act("p0", { a: "start", game: "wheel" });
  ok(!fires(t.act("p1", { a: "fire", say: "congrats", pid: "p2" })).length, "not over a game");
  t.act("p0", { a: "end" });
  ok(fires(t.act("p1", { a: "fire", say: "congrats", pid: "p2" })).length === 1, "back at the table: yes");
});

test("midnight: the host's phone says when, everyone counts, over a game too", () => {
  const real = clock;
  clock = Date.UTC(2027, 0, 1, 7) - 11_000; // eleven seconds to go in Vancouver
  const at = clock + 11_000;
  const t = setup(3);
  const fires = (o: Output) => o.events.filter((e) => e.k === "fire");
  ok(!fires(t.act("p1", { a: "eve", key: "nye2027", at })).length, "a guest's phone may be on another country's time: the host's says");
  ok(!fires(t.act("p0", { a: "eve", key: "nye2027", at: clock + 80_000 })).length && !fires(t.act("p0", { a: "eve", key: "nye2027", at: clock - 1 })).length && !fires(t.act("p0", { a: "eve", key: "nye2027", at: "soon" as never })).length, "only in the last minute before it");
  ok(!fires(t.act("p0", { a: "eve", key: "nye2028", at })).length && !fires(t.act("p0", { a: "eve", key: "xmas", at })).length, "only a midnight there is");
  t.act("p0", { a: "start", game: "wheel" });
  const o = t.act("p0", { a: "eve", key: "nye2027", at });
  const e = fires(o)[0];
  ok(e?.k === "fire" && e.eve === "nye2027" && e.at === at && !("pid" in e) && t.eng.d.eve?.show?.at === at, "in the middle of a game: every screen hears of the same moment, and the table keeps what comes after it (eve.test.ts)");
  ok(!fires(t.act("p0", { a: "eve", key: "nye2027", at })).length, "once");
  t.act("p0", { a: "end" });
  ok(!fires(t.act("p1", { a: "fire", say: "toast" })).length, "nobody sets off others over it");
  clock = at + FIRE_AGAIN_MS;
  ok(!fires(t.act("p1", { a: "fire", say: "toast" })).length, "nor over what comes after it");
  t.act("p0", { a: "show", go: "stop" });
  ok(fires(t.act("p1", { a: "fire", say: "toast" })).length === 1, "and a while later they can");
  clock = real;
});

test("tonight's record: games, penalties, wins, whoever left since", () => {
  const t = setup(3);
  const night = () => t.eng.view("p0").night;
  ok(!night(), "nothing yet");
  t.act("p0", { a: "start", game: "king" });
  clock += 5_000;
  t.act("p0", { a: "end" });
  ok(!night(), "opened by mistake: not a game");
  t.act("p0", { a: "start", game: "dice" });
  const d = t.eng.d;
  d.play!.tally = { p1: 3, p2: 1 };
  d.play!.won = { p0: 1 };
  clock += 90_000;
  ok(t.eng.view("p0").night === undefined, "not sent while a game is on");
  t.act("p0", { a: "end" });
  let n = night()!;
  ok(n.games.length === 1 && n.games[0].g === "dice" && n.games[0].ms === 90_000, "one game, a minute and a half");
  ok(n.last?.g === "dice" && n.last.pens.p1 === 3 && n.last.won.join() === "p0", "the last one, its penalties and its winner");
  clock += 1000;
  t.act("p2", { a: "react", r: "cheers" });
  t.act("p2", { a: "poke", pid: "p1" });
  t.act("p1", { a: "rename", name: "Bao" });
  t.act("p2", { a: "leave" });
  n = night()!;
  const of = (id: string) => n.people.find((p) => p.id === id)!;
  ok(of("p1").pens === 3 && of("p1").name === "Bao" && of("p0").won === 1, "each person's evening, by the name they have now");
  ok(of("p2").reacts === 1 && of("p2").pokes === 1 && of("p2").games === 1, "someone who left is still in it");
  t.act("p0", { a: "start", game: "wheel" });
  clock += 30_000;
  t.act("p0", { a: "start", game: "rogue" });
  clock += 30_000;
  t.act("p0", { a: "end" });
  n = night()!;
  ok(n.games.map((g) => g.g).join() === "dice,wheel,rogue" && of("p0").games === 3, "one game straight into the next counts too");
});

test("叫人 opened on a phone is passed on for the big screens, and closed again; nothing is kept", () => {
  const t = setup(3);
  const said = () => t.events.flatMap((e) => (e.k === "call" ? [`${e.pid}${e.on ? "+" : "-"}`] : [])).join(" ");
  t.act("p1", { a: "call", on: false });
  ok(said() === "", "closed without having been opened: nothing to say");
  t.act("p1", { a: "call", on: true });
  t.act("p1", { a: "call", on: true });
  ok(said() === "p1+", "opened: said once, however often the phone says it");
  t.act("p2", { a: "call", on: true });
  t.act("p1", { a: "call", on: false });
  t.act("p1", { a: "call", on: false });
  ok(said() === "p1+ p2+ p1-", "each phone for itself, and closed once");
  clock += 5_000;
  t.act("p2", { a: "call", on: true });
  ok(said() === "p1+ p2+ p1- p2+", "a phone back from a dropped line says so again");
  t.act("p1", { a: "call", on: "yes" as unknown as boolean });
  t.act("somebody", { a: "call", on: true });
  ok(said() === "p1+ p2+ p1- p2+", "nonsense, and people who aren't at the table: nothing");
  ok(!JSON.stringify(t.eng.d).includes("call"), "nothing of it stays with the table");
});

test("a player back on a phone the table doesn't know gets their own seat, not a second one", () => {
  const t = setup(3);
  t.eng.hello("ash", "Ashley", false);
  t.eng.flush();
  const away = () => t.eng.setOnline("ash", false);
  ok(t.eng.claim("new1", "Ashley", false) === null, "Ashley is here: another Ashley is a new person");
  ok(t.eng.hello("new1", "Ashley", false) === null && t.eng.d.seats.find((s) => s.id === "new1")?.name === "Ashley 2", "and sits down as Ashley 2");
  t.act("new1", { a: "leave" });
  away();
  t.eng.flush();
  ok(t.eng.claim("new2", "ashley", false) === "ash", "Ashley's phone dropped: the same name (any case) gets her seat");
  ok(t.eng.claim("new2", "Ａｓｈｌｅｙ", false) === "ash", "full-width letters too");
  ok(t.eng.claim("new2", "Ash", false) === null, "another name: a new seat");
  ok(t.eng.claim("new2", "Ashley", true) === null, "opening a table isn't coming back to one");
  ok(t.eng.claim("p1", "Ashley", false) === null, "a phone with a seat here keeps its own");
  ok(t.eng.hello("ash", "Ashley", false) === null && t.eng.d.seats.find((s) => s.id === "ash")?.on === true, "saying hello as that seat: back, name and all");
  ok(t.eng.d.seats.filter((s) => s.name.startsWith("Ashley")).length === 1, "and no second Ashley");
});

test("a seat with an account goes back only to that account", () => {
  const t = setup(2);
  const me = { uid: "u-ash", name: "Ashley", av: 1, ac: 2 };
  t.eng.hello("ash", "Ashley", false, me);
  t.eng.setOnline("ash", false);
  t.eng.flush();
  ok(t.eng.claim("n1", "Ashley", false) === null, "the same name without the account: not hers to take");
  ok(t.eng.claim("n1", "Ashley", false, { uid: "u-other", name: "Ashley", av: 0, ac: 0 }) === null, "nor with another account");
  ok(t.eng.claim("n1", "Ash on WeChat", false, me) === "ash", "her account, whatever name she types: her seat");
});

test("in a game, the seat that comes back is still in it", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "truth" });
  t.eng.setOnline("p2", false);
  t.eng.flush();
  const pid = t.eng.claim("fresh-phone", "P2", false);
  ok(pid === "p2", "P2's seat is claimed by name");
  ok(t.eng.hello(pid!, "P2", false) === null && t.eng.d.game?.id === "truth", "back at the table, the game goes on");
  ok(t.eng.d.seats.length === 3, "three seats, as before");
});

test("names: two people at one table never share a name", () => {
  const eng = new RoomEngine(freshRoom("NAME", clock), host);
  const name = (pid: string) => eng.d.seats.find((s) => s.id === pid)?.name;
  eng.hello("a", "Steve", true);
  eng.hello("b", "Steve", false);
  eng.hello("c", " steve ", false);
  eng.hello("d", "Ｓｔｅｖｅ", false);
  ok(name("a") === "Steve" && name("b") === "Steve 2" && name("c") === "steve 3" && name("d") === "Ｓｔｅｖｅ 4", `the same name gets a number (${eng.d.seats.map((s) => s.name).join(", ")})`);
  eng.setOnline("b", false);
  eng.hello("b", "Steve", false);
  eng.hello("a", "Steve", false);
  ok(name("a") === "Steve" && name("b") === "Steve 2", "coming back keeps each one's name");
  eng.act("c", { a: "rename", name: "Steve 2" });
  ok(name("c") === "Steve 2 2", `renaming to a name in use doesn't take it (${name("c")})`);
  eng.act("c", { a: "rename", name: "Cat" });
  eng.act("c", { a: "rename", name: "Cat" });
  ok(name("c") === "Cat", "renaming to your own name keeps it");
  eng.hello("e", "Christopherson", false);
  eng.hello("f", "Christopherson", false);
  ok(name("f") === "Christophers 2" && Array.from(name("f") ?? "").length <= 14, `a long name still fits 14 (${name("f")})`);
  eng.hello("g", "小明", false);
  eng.hello("h", "小明", false);
  ok(name("h") === "小明 2", `Chinese names too (${name("h")})`);
  eng.act("a", { a: "leave" });
  eng.hello("b", "Steve", false);
  ok(name("b") === "Steve", "once the first Steve has gone, the second one is just Steve");
});

test("start: a second tap on Start doesn't deal the game again", () => {
  const t = setup(4);
  const first = t.act("p0", { a: "start", game: "king" });
  ok(first.events.some((e) => e.k === "fx" && e.fx === "start"), "the game starts");
  const dealt = JSON.stringify(t.eng.d.game?.s);
  const again = t.act("p0", { a: "start", game: "king" });
  ok(!again.events.length && JSON.stringify(t.eng.d.game?.s) === dealt, "the same game again: nothing happens");
  t.act("p0", { a: "start", game: "dice" });
  ok(t.eng.d.game?.id === "dice", "another game still takes over");
});

test("skip: the host's second tap on Skip doesn't skip the next player too", () => {
  const t = setup(4);
  t.act("p0", { a: "start", game: "dice" });
  t.g("p0", "skip", { at: "roll:p0" });
  ok(t.view<V<"dice">>("p0").turn === "p1", "dice: skip moves the turn on");
  t.g("p0", "skip", { at: "roll:p0" });
  ok(t.view<V<"dice">>("p0").turn === "p1", "dice: the same skip again does nothing");
  t.g("p0", "skip");
  ok(t.view<V<"dice">>("p0").turn === "p2", "dice: a skip that names no turn still works");
  t.act("p0", { a: "start", game: "truth" });
  const tv = t.view<V<"truth">>("p0");
  t.g("p0", "skip", { at: `spin:${tv.spinner}` });
  const next = t.view<V<"truth">>("p0").spinner;
  t.g("p0", "skip", { at: `spin:${tv.spinner}` });
  ok(next !== tv.spinner && t.view<V<"truth">>("p0").spinner === next, "truth: one skip, not two");
  t.act("p0", { a: "start", game: "wheel" });
  const wv = t.view<V<"wheel">>("p0");
  t.g("p0", "skip", { at: `${wv.phase}:${wv.turn}` });
  const wt = t.view<V<"wheel">>("p0").turn;
  t.g("p0", "skip", { at: `${wv.phase}:${wv.turn}` });
  ok(wt !== wv.turn && t.view<V<"wheel">>("p0").turn === wt, "wheel: one skip, not two");
  t.act("p0", { a: "start", game: "rogue" });
  const rv = t.view<V<"rogue">>("p0");
  t.g("p0", "skip", { at: `${rv.phase}:${rv.turn}` });
  const rt = t.view<V<"rogue">>("p0").turn;
  t.g("p0", "skip", { at: `${rv.phase}:${rv.turn}` });
  ok(rt !== rv.turn && t.view<V<"rogue">>("p0").turn === rt, "rogue: one skip, not two");
});

test("leave: seat freed, host handed on, game told", () => {
  const t = setup(4);
  t.act("p0", { a: "start", game: "dice" });
  t.act("p0", { a: "leave" });
  ok(!t.eng.d.seats.some((s) => s.id === "p0"), "seat removed");
  ok(t.eng.d.host === "p1", "host handed to the next seat");
  ok(t.events.some((e) => e.k === "host" && e.pid === "p1"), "host event");
  ok(t.eng.view("p1").game?.id === "dice", "game carries on");
  ok(t.eng.hello("p0", "Back", false) === null, "a player who left may sit again");
  ok(t.eng.d.host === "p1", "returning player is not host again");
});

test("回大厅 by a slip: the seat, the part in the game and the table itself are kept for half a minute", () => {
  const out = (t: ReturnType<typeof setup>, pid: string) => {
    t.act(pid, { a: "leave", hold: true });
    t.eng.setOnline(pid, false);
    t.eng.flush();
  };
  const t = setup(4);
  t.act("p0", { a: "start", game: "undercover" });
  out(t, "p0");
  ok(t.eng.d.seats.length === 4 && t.eng.d.seats.find((s) => s.id === "p0")?.on === false, "away, not gone");
  t.advance(20_000);
  t.eng.flush();
  ok(t.eng.hello("p0", "Steve", false) === null && t.eng.d.host === "p0", "back in time: the same seat, and still the host");
  t.eng.flush();
  t.advance(60_000);
  t.eng.flush();
  ok(t.eng.d.seats.length === 4 && t.eng.d.host === "p0" && !!t.eng.d.game, "and nothing comes of it later");
  // somebody who meant it
  out(t, "p1");
  t.advance(31_000);
  ok(!t.eng.d.seats.some((s) => s.id === "p1") && t.events.some((e) => e.k === "left" && e.pid === "p1"), "not back in half a minute: the seat goes, and the table hears it");
  // the host who meant it: the table is somebody else's by then
  out(t, "p0");
  t.advance(31_000);
  t.eng.flush();
  ok(t.eng.d.seats.length === 2 && t.eng.d.host === "p2", "the table passes on");
  // everybody goes home
  for (const p of ["p2", "p3"]) out(t, p);
  t.advance(31_000);
  t.eng.flush();
  ok(!t.eng.exists && !t.eng.d.game, "the last one out ends the game");
});

test("host away: the table passes to a player who is here, never to a watcher, and waits for someone to come back", () => {
  // p0 hosts, p1 only watches (the phone on the TV, say), p2 plays
  const t = setup(3);
  t.act("p1", { a: "watch", on: true });
  // the host and the player go off (to another game's page): the grace runs out with no player here
  t.eng.setOnline("p0", false);
  t.eng.setOnline("p2", false);
  t.eng.flush();
  t.advance(26_000);
  ok(t.eng.d.host === "p0", "no player here: the watcher doesn't take the table, the host keeps it");
  // the player comes back: the clock starts again, and runs out with the host still away
  t.eng.setOnline("p2", true);
  t.eng.flush();
  t.advance(10_000);
  ok(t.eng.d.host === "p0", "right after someone comes back the host still has the grace period");
  t.advance(16_000);
  ok(t.eng.d.host === "p2", "then the player who came back hosts");
  ok(t.events.some((e) => e.k === "host" && e.pid === "p2"), "host event");
  // the old host comes back: a player now
  ok(t.eng.hello("p0", "Host", false) === null, "the old host sits back down");
  t.eng.flush();
  ok(t.eng.d.host === "p2", "and isn't host again");
});

test("host away: back in time keeps the table; a late arrival while the host is away starts the clock", () => {
  const t = setup(2);
  t.eng.setOnline("p0", false);
  t.eng.setOnline("p1", false);
  t.eng.flush();
  t.advance(26_000);
  ok(t.eng.d.host === "p0", "nobody here: the host keeps the table");
  ok(t.eng.hello("p9", "New", false) === null, "a new player sits down while the host is away");
  t.eng.flush();
  ok(t.eng.d.timers.some((x) => x.key === "host-away"), "the clock starts again");
  t.advance(20_000);
  t.eng.setOnline("p0", true);
  t.eng.flush();
  t.advance(10_000);
  ok(t.eng.d.host === "p0", "back in time: still the host");
  ok(!t.eng.d.timers.some((x) => x.key === "host-away"), "and the clock is off");
});

test("host off playing at the game's own page: somebody here has the table meanwhile, and it's theirs again once they're back", () => {
  const t = setup(3);
  const crown = () => t.eng.d.host;
  t.act("p0", { a: "start", game: "hangon" });
  t.act("p0", { a: "g", g: { x: "open", code: "ABCD" } });
  // six fit and there are more: p2 stays at the table while the host and p1 climb
  t.eng.setOnline("p0", false);
  t.eng.setOnline("p1", false);
  t.eng.flush();
  t.advance(26_000);
  ok(crown() === "p2", "whoever is here has the table");
  // p2 looks in too, p1 is back first: it passes on, and it still isn't p2's to get back
  t.eng.setOnline("p2", false);
  ok(t.eng.hello("p1", "One", false) === null, "p1 is back");
  t.eng.flush();
  t.advance(26_000);
  ok(crown() === "p1", "it passes on");
  ok(t.eng.hello("p2", "Two", false) === null && crown() === "p1", "p2 only kept it");
  t.events.length = 0;
  ok(t.eng.hello("p0", "Host", false) === null, "the host is back from the game");
  t.eng.flush();
  ok(crown() === "p0" && !t.eng.d.lent, "the table is theirs again");
  t.advance(30_000);
  ok(crown() === "p0", "and stays theirs");
  t.act("p1", { a: "end" });
  ok(!!t.eng.d.game, "the one who kept it can't end it any more");
  t.act("p0", { a: "end" });
  ok(!t.eng.d.game, "the host can");
  // given away on purpose while they were off: still theirs once back; given away by themselves: not
  t.act("p0", { a: "makeHost", pid: "p1" });
  t.eng.setOnline("p0", false);
  t.eng.setOnline("p0", true);
  t.eng.flush();
  ok(crown() === "p1", "what the host gives away stays given");
});

test("host leaves: the table passes to a player, to a watcher only when there is no player left", () => {
  const t = setup(3);
  t.act("p1", { a: "watch", on: true });
  t.eng.setOnline("p2", false);
  t.eng.flush();
  t.act("p0", { a: "leave" });
  ok(t.eng.d.host === "p2", "the player who is away hosts, not the watcher who is here");
  t.act("p2", { a: "leave" });
  ok(t.eng.d.host === "p1", "nobody else: the watcher hosts");
});

test("just watching: at the table, out of the game, no turns, no penalties", () => {
  // (the dice use the shared random sequence: put it back afterwards so later tests see the same)
  const s0 = seed;
  const t = setup(3);
  t.act("p2", { a: "watch", on: true });
  ok(t.eng.d.seats.find((x) => x.id === "p2")?.watch === true, "p2 watches");
  ok(t.eng.view("p0").seats.find((x) => x.id === "p2")?.watch === true, "everyone sees p2 is watching");
  t.act("p1", { a: "watch", pid: "p0", on: true });
  ok(!t.eng.d.seats.find((x) => x.id === "p0")?.watch, "only the host can set someone else to watch");
  t.act("p0", { a: "start", game: "dice" });
  // dice: the turn goes round the players only
  for (let i = 0; i < 4; i++) {
    const turn = t.view<{ id: "dice"; turn: string }>("p0").turn;
    ok(turn !== "p2", `the watcher never gets a turn (${turn})`);
    t.g(turn, "roll");
    t.g(turn, "assign", { target: turn === "p0" ? "p1" : "p0" });
    t.g(turn, "next");
  }
  ok(!t.pens().some((e) => e.who.includes("p2")), "and never a penalty");
  t.act("p2", { a: "watch", on: false });
  ok(!t.eng.d.seats.find((x) => x.id === "p2")?.watch, "back to playing");
  const solo = setup(2);
  solo.act("p1", { a: "watch", on: true });
  solo.act("p0", { a: "start", game: "dice" });
  ok(!solo.eng.view("p0").game, "a game that needs two players doesn't start with one player and one watcher");
  seed = s0;
});

test("turns pass over phones that are away", () => {
  const t = setup(4);
  t.act("p0", { a: "start", game: "dice" });
  t.eng.setOnline("p1", false);
  t.eng.flush();
  // (the dice are thrown for whoever's turn it is by the host's skip here: what they show doesn't matter.
  // The tests after this one count on four numbers drawn from the shared random sequence)
  for (let i = 0; i < 4; i++) host.rand();
  t.g("p0", "skip", { at: "roll:p0" });
  ok(t.view<{ id: "dice"; turn: string }>("p0").turn === "p2", "p1 is away, so p2 rolls next");
  for (const id of ["p0", "p2", "p3"]) t.eng.setOnline(id, false);
  t.eng.flush();
  t.g(t.eng.d.host, "skip", { at: "roll:p2" });
  ok(t.view<{ id: "dice"; turn: string }>("p0").turn === "p3", "with everyone away, order is plain seat order");
});

test("profiles on seats and game records", () => {
  const eng = new RoomEngine(freshRoom("PROF", clock), host);
  ok(eng.hello("p0", "Steve", true, { uid: "uabc123456789", name: "Steve", av: 2, ac: 3 }) === null, "signed-in host sits");
  ok(eng.hello("p1", "Ann", false) === null, "guest sits");
  eng.flush();
  const v = eng.view("p1");
  ok(v.seats[0].uid === "uabc123456789" && v.seats[0].av === 2 && v.seats[0].ac === 3, "profile shows on the seat");
  ok(v.seats[1].uid === undefined, "a guest seat has no profile");
  eng.act("p0", { a: "start", game: "dice" });
  eng.flush();
  // three rolls by the host; count penalties as they land
  for (let i = 0; i < 6; i++) {
    eng.act("p0", { a: "g", g: { x: "roll" } });
    clock += 2000;
    eng.due();
    eng.act("p0", { a: "g", g: { x: "next" } });
    eng.flush();
  }
  clock += 61_000;
  eng.act("p0", { a: "end" });
  const o = eng.flush();
  ok(o.records.length === 1, "ending a game of a minute or more makes one record");
  const rec = o.records[0];
  ok(rec && rec.game === "dice" && rec.players.length === 2, "the record names the game and both seats");
  ok(rec && rec.players[0].uid === "uabc123456789", "the signed-in seat carries its uid");
  const short = new RoomEngine(freshRoom("SHRT", clock), host);
  short.hello("p0", "S", true, { uid: "uabc123456789", name: "S", av: 0, ac: 0 });
  short.flush();
  short.act("p0", { a: "start", game: "dice" });
  short.flush();
  clock += 5000;
  short.act("p0", { a: "end" });
  ok(short.flush().records.length === 0, "a game under a minute is not recorded");
});

test("lobby spin + start/end", () => {
  const t = setup(4);
  t.act("p1", { a: "spin", scope: "lobby", index: 3, delta: 400, duration: 2 });
  ok(t.eng.d.front === 0, "non-host cannot spin lobby");
  t.act("p0", { a: "spin", scope: "lobby", index: 3, delta: 400, duration: 2 });
  ok(t.eng.d.front === 3, "host spin sets front");
  ok(t.events.some((e) => e.k === "spin"), "spin event emitted");
  t.act("p0", { a: "start", game: "dice" });
  ok(t.eng.view("p1").game?.id === "dice", "dice started");
  t.act("p0", { a: "end" });
  ok(t.eng.view("p1").game === null, "ended");
});

test("rogue: draw cycle, grab collision, nose, sevens", () => {
  const t = setup(4);
  t.act("p0", { a: "start", game: "rogue" });
  let draws = 0;
  for (let i = 0; i < 60; i++) {
    const v = t.view<Extract<GameView, { id: "rogue" }>>("p0");
    const turn = v.turn;
    if (v.phase === "draw") {
      t.g(turn, "draw");
      draws++;
      continue;
    }
    switch (v.phase) {
      case "pick":
        t.g(v.drawer!, "pick", { target: t.ids.find((x) => x !== v.drawer) });
        break;
      case "garden-pick":
        t.g(v.drawer!, "garden", { kind: 1 });
        t.g(v.garden?.speaker ?? t.view<Extract<GameView, { id: "rogue" }>>("p0").garden!.speaker, "said");
        t.advance(8000);
        break;
      case "grab": {
        const next = v.grab!.next;
        t.g(t.ids.find((id) => v.grab!.claimed[id] === undefined)!, "grab", { n: next });
        ok(t.view<Extract<GameView, { id: "rogue" }>>("p0").grab!.next === next, "the number isn't open yet: the table is still reading the card");
        t.advance(PACE.quick.ready);
        const free = t.ids.filter((id) => v.grab!.claimed[id] === undefined);
        t.g(free[0], "grab", { n: next });
        clock += 100;
        t.g(free[1], "grab", { n: next });
        ok(t.events.some((e) => e.k === "fx" && e.fx === "collide"), "collision detected");
        break;
      }
      case "sevens-start":
        t.g(v.drawer!, "sevens", { start: 5 });
        {
          const s1 = t.view<Extract<GameView, { id: "rogue" }>>("p0").sevens!;
          ok(s1.n === 6, "sevens starts after the chosen number");
          t.g(s1.speaker, "say", { pass: false }); // 6 → say the number: right
          const s2 = t.view<Extract<GameView, { id: "rogue" }>>("p0").sevens!;
          ok(s2.n === 7, "sevens advanced");
          t.g(s2.speaker, "say", { pass: false }); // 7 → must pass: wrong
          ok(t.view<Extract<GameView, { id: "rogue" }>>("p0").phase === "done", "wrong sevens call ends round");
        }
        break;
      case "done":
        t.g(v.drawer ?? turn, "next");
        break;
    }
    t.advance(1500);
  }
  ok(draws > 10, `drew cards (${draws})`);
  ok(t.pens().length > 3, "penalties happened");
  // force a nose holder
  const s = t.eng.d.game!.s as { holders: Record<string, string>; interrupt: unknown };
  s.holders.nose = "p2";
  t.g("p2", "nose");
  ok((t.view<Extract<GameView, { id: "rogue" }>>("p0").interrupt as { kind: string } | null)?.kind === "nose", "nose interrupt");
  const before = t.pens().length;
  t.g("p0", "tap");
  clock += 50;
  t.g("p1", "tap");
  clock += 50;
  t.g("p3", "tap");
  const last = t.pens().slice(before)[0];
  ok(last && last.who[0] === "p3", "slowest nose toucher drinks");
});

test("truth: spin, choose, pass", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "truth" });
  t.act("p0", { a: "spin", scope: "truth", index: 2, delta: 720, duration: 1 });
  let v = t.view<Extract<GameView, { id: "truth" }>>("p1");
  ok(v.chosen === "p2" && v.phase === "choose", "bottle chose p2");
  t.g("p2", "pick", { kind: "dare" });
  ok(t.view<Extract<GameView, { id: "truth" }>>("p1").phase === "choose", "cannot pick before reveal");
  clock += 1200;
  t.g("p2", "pick", { kind: "dare" });
  v = t.view<Extract<GameView, { id: "truth" }>>("p1");
  ok(v.phase === "card" && v.prompt && v.kind === "dare", "dare shown");
  t.g("p2", "pass");
  ok(t.pens().some((p) => p.who.includes("p2")), "pass drinks");
  ok(t.view<Extract<GameView, { id: "truth" }>>("p1").spinner === "p2", "chosen spins next");
});

test("real seats: the host puts everyone where they sit, and every game after goes by it", () => {
  const t = setup(4);
  const order = () => t.eng.d.seats.map((s) => s.id).join();
  const placed = () => t.eng.view("p1").placed === true;
  const sit = (by: string, list: unknown) => t.act(by, { a: "sit", order: list as string[] });
  ok(!placed(), "nobody has said how they sit");
  sit("p1", ["p1", "p0", "p2", "p3"]);
  for (const list of [["p0", "p1", "p2"], ["p0", "p1", "p2", "p2"], ["p0", "p1", "p2", "p3", "p3"], ["p0", "p1", "p2", "zz"], "p0,p1,p2,p3", null]) sit("p0", list);
  ok(order() === "p0,p1,p2,p3" && !placed(), "only the host may, and only with everyone in it, once");
  sit("p0", ["p0", "p3", "p1", "p2"]);
  ok(order() === "p0,p3,p1,p2" && placed(), "the table sits in that order, and says so");

  // a game starts in it: turns go round the real table
  t.act("p0", { a: "start", game: "truth" });
  t.g("p0", "skip", { at: "spin:p0" });
  ok(t.view<V<"truth">>("p0").spinner === "p3", "the next turn is the next chair");
  sit("p0", ["p0", "p1", "p2", "p3"]);
  ok(order() === "p0,p1,p2,p3", "真心话大冒险 lets them change between spins");
  t.act("p3", { a: "spin", scope: "truth", index: 1, delta: 720, duration: 1 });
  ok(t.view<V<"truth">>("p0").chosen === "p1", "the bottle's places are theirs");
  sit("p0", ["p0", "p2", "p1", "p3"]);
  ok(order() === "p0,p1,p2,p3", "not while somebody is up");
  t.act("p0", { a: "end" });
  t.act("p0", { a: "start", game: "dice" });
  sit("p0", ["p0", "p2", "p1", "p3"]);
  ok(order() === "p0,p1,p2,p3", "nor under a game that hasn't said it can");
  t.act("p0", { a: "end" });

  // people come and go
  t.act("p2", { a: "leave" });
  ok(placed(), "someone leaves: the others still sit where they sit");
  t.eng.hello("p9", "New", false);
  ok(!placed(), "someone new: nobody knows where they sit");
  sit("p0", ["p0", "p9", "p1", "p3"]);
  ok(placed() && order() === "p0,p9,p1,p3", "until they're put there too");
  t.act("p1", { a: "watch", on: true });
  ok(placed(), "someone only watching isn't in the ring");
  t.act("p1", { a: "watch", on: false });
  ok(placed() && order() === "p0,p9,p1,p3", "back in the game, in the chair they never left");
  t.act("p1", { a: "watch", on: true });
  sit("p0", ["p9", "p0", "p3"]);
  t.act("p1", { a: "watch", on: false });
  ok(!placed() && order() === "p9,p0,p3,p1", "unless the others have been moved since");
  sit("p0", ["p9", "p0", "p3", "p1"]);
  t.act("p3", { a: "leave" });
  t.eng.hello("p3", "P3", false);
  ok(!placed(), "someone who left and sits down again may have another chair");
});

test("truth: each heat deals only its own cards", () => {
  // the later tests were written against the dice as they fell before the extreme decks: put them back after
  const was = { seed, clock };
  const t = setup(3);
  t.act("p0", { a: "start", game: "truth" });
  const decks = () => (t.eng.d.game!.s as { decks: Record<string, number[]> }).decks;
  const heats = (heat: number) => [...new Set((["truth", "dare"] as const).flatMap((k) => decks()[`${k}${heat}`].map((i) => cardAt(k, i)!.heat)))].join();
  const count = (list: readonly { heat: number }[], heat: number) => list.filter((p) => p.heat === heat).length;
  /** all there are of a heat: the deck's own, those from around the world and those played with a piece of another game */
  const every = (heat: number) => decks()[`truth${heat}`].length === count(TRUTHS, heat) + count(WORLD.truth, heat) && decks()[`dare${heat}`].length === count(DARES, heat) + count(WORLD.dare, heat) + count(GUEST_DARES.filter((c) => !c.season), heat);
  ok(heats(1) === "1", "mild: only mild cards");
  ok(every(1), "mild: every mild card");
  t.g("p0", "heat", { heat: 2 });
  ok(heats(2) === "2", "spicy: only spicy cards");
  ok(every(2), "spicy: every spicy card");
  t.g("p0", "heat", { heat: 3 });
  ok(heats(3) === "3", "特辣: only extreme cards");
  ok(every(3), "特辣: every extreme card");
  const pile = decks().truth3;
  t.g("p0", "heat", { heat: 2 });
  t.g("p0", "heat", { heat: 3 });
  ok(decks().truth3 === pile, "back to a level: its pile goes on where it was");
  t.g("p0", "heat", { heat: 7 });
  ok((t.eng.d.game!.s as { heat: number }).heat === 1, "a heat that isn't one is mild");
  for (const [name, list, least, hottest] of [["truths", TRUTHS, 45, 30], ["dares", DARES, 45, 30], ["whispers", SECRETS, 30, 15]] as const) {
    ok(new Set(list.map((p) => p.zh)).size === list.length && new Set(list.map((p) => p.en)).size === list.length, `no two ${name} alike`);
    ok(count(list, 1) >= least && count(list, 2) >= least && count(list, 3) >= hottest, `${name}: ${count(list, 1)} mild, ${count(list, 2)} spicy, ${count(list, 3)} extreme`);
  }
  // 特辣: whoever gets touched is named (by seat, or the table picks), can say no, and nobody outside the table is pulled in
  for (const p of [...DARES, ...FESTIVE.dare, ...WORLD.dare, ...GUEST_DARES].filter((d) => d.heat === 3)) {
    if (/亲|抱|摸|喂|吻|膝盖|脖子|耳朵|心口|背起|签/.test(p.zh.replace(/亲爱的|亲热|飞吻|吻戏|想亲 TA|最想亲的人/g, ""))) {
      ok(limitsOf(p.zh, "dare").includes("touch"), `an extreme dare that touches is kept from a no-touching player (${p.zh})`);
      ok(/左边|右边|左右|对面|旁边|在座|大家(?:悄悄|投票|.*说的人)|愿意被亲|鞋的主人|碰到谁|最上面的两颗扣子/.test(p.zh), `an extreme dare that touches says who (${p.zh})`);
      ok(saysNo(p.zh) || /不愿意|摇头|不想就|TA 不要|大家悄悄|愿意被亲/.test(p.zh), `and what happens if they'd rather not (${p.zh})`);
    }
    ok(!/前任|通讯录|朋友圈|发给|打电话|视频/.test(p.zh), `no extreme dare reaches anyone outside the table (${p.zh})`);
  }
  ok(![...TRUTHS, ...DARES, ...SECRETS, ...Object.values(FESTIVE).flat(), ...Object.values(WORLD).flat(), ...GUEST_DARES].some((p) => /几岁|多大|how old/i.test(p.zh + p.en)), "no card asks anyone's age");
  // a willing partner can always back out without paying for it: only the one who drew the card is penalized
  ok(![...DARES, ...FESTIVE.dare, ...WORLD.dare, ...GUEST_DARES].some((p) => p.heat === 3 && /谁先.{0,6}谁认罚|输的人认罚|TA 认罚|都认罚/.test(p.zh)), "no extreme dare penalizes the partner");
  // a whisper is answered with someone at the table, and no truth asks the same thing
  const whispers = [...SECRETS, ...FESTIVE.secret, ...WORLD.secret];
  ok(whispers.every((p) => /谁/.test(p.zh) && /\b(who|whose)\b/i.test(p.en)), `every whisper asks who (${whispers.filter((p) => !/谁/.test(p.zh) || !/\b(who|whose)\b/i.test(p.en)).map((p) => p.en)})`);
  ok(!whispers.some((p) => /喝|酒|干杯/.test(p.zh)), "no whisper mentions drinking");
  ok(!whispers.some((p) => [...TRUTHS, ...FESTIVE.truth, ...WORLD.truth].some((q) => q.zh === p.zh)), "no whisper is also a truth");
  ({ seed, clock } = was);
});

test("truth: the host ends it, everyone sees how it went, and it goes on or starts over", () => {
  type TV = Extract<GameView, { id: "truth" }>;
  const was = { seed, clock };
  const t = setup(3);
  t.act("p0", { a: "start", game: "truth" });
  const round = (by: number, to: number) => {
    t.act(`p${by}`, { a: "spin", scope: "truth", index: to, delta: 720, duration: 1 });
    clock += 1200;
    t.g(`p${to}`, "pick", { kind: "truth" });
    t.g(`p${to}`, "done");
  };
  round(0, 1);
  round(1, 2);
  round(2, 1);
  t.g("p1", "end");
  ok(t.view<TV>("p1").phase === "spin", "only the host can end it");
  t.g("p0", "end");
  const at = clock;
  let v = t.view<TV>("p2");
  ok(v.phase === "end" && v.endAt === at && v.picked?.p1 === 2 && v.tally?.p2?.t === 1, "every phone hears when, and has the count");
  clock += 5000;
  t.g("p0", "end");
  ok(t.view<TV>("p2").endAt === at, "a second tap doesn't start it over");
  t.act("p1", { a: "spin", scope: "truth", index: 2, delta: 720, duration: 1 });
  t.g("p0", "skip");
  ok(t.view<TV>("p1").phase === "end" && t.view<TV>("p1").picked?.p2 === 1, "nobody spins meanwhile, and there's nothing to skip");
  t.g("p1", "back");
  ok(t.view<TV>("p1").phase === "end", "nor goes back to it but the host");
  t.g("p0", "back");
  v = t.view<TV>("p1");
  ok(v.phase === "spin" && v.spinner === "p1" && v.picked?.p1 === 2 && v.endAt === undefined, "接着玩: the same game, whoever was up spins");
  // in the middle of a card (somebody's phone is dead): it ends all the same, and nobody pays for it
  t.act("p1", { a: "spin", scope: "truth", index: 2, delta: 720, duration: 1 });
  clock += 1200;
  t.g("p2", "pick", { kind: "dare" });
  const left = () => (t.eng.d.game!.s as { decks: Record<string, number[]> }).decks.truth1.length;
  const had = left();
  t.g("p0", "end");
  v = t.view<TV>("p2");
  ok(v.phase === "end" && v.prompt === null && v.chosen === null && !v.tally?.p2?.p, "with a card on the table too");
  t.act("p1", { a: "leave" });
  t.g("p0", "again");
  v = t.view<TV>("p2");
  ok(v.phase === "spin" && Object.keys(v.picked ?? {}).length === 0 && Object.keys(v.tally ?? {}).length === 0 && v.swapLeft === true && t.eng.d.seats.some((s) => s.id === v.spinner), "再来一局: the count starts over, with whoever is still here");
  ok(left() === had, "and the pile goes on: nobody gets a card they've had tonight");
  ({ seed, clock } = was);
});

test("truth: 串场, a dare played with a piece of another game: on the TV or a phone, stopped, over, and the bottle goes on", () => {
  type TV = Extract<GameView, { id: "truth" }>;
  const was = { seed, clock };
  const t = setup(3);
  t.act("p0", { a: "start", game: "truth" });
  type S = { decks: Record<string, number[]>; show: unknown };
  const s = () => t.eng.d.game!.s as S;
  const v = (pid: string) => t.view<TV>(pid);
  /** p{by} spins, it picks p{to}, and the dare they turn over is played with `guest` */
  const dare = (by: number, to: number, guest: Guest) => {
    const at = 3000 + GUEST_DARES.findIndex((c) => c.heat === 1 && !c.season && JSON.stringify(c.guest) === JSON.stringify(guest));
    s().decks.dare1 = [...s().decks.dare1.filter((i) => i !== at), at];
    t.act(`p${by}`, { a: "spin", scope: "truth", index: to, delta: 720, duration: 1 });
    clock += 1200;
    t.g(`p${to}`, "pick", { kind: "dare" });
  };
  const psy: Guest = { game: "dance", song: "song-gangnam-style" };
  dare(0, 1, psy);
  ok(v("p2").guest?.game === "dance" && JSON.stringify(v("p1").guest) === JSON.stringify(psy) && !v("p2").show && !v("p2").shown && /江南/.test(v("p2").prompt?.zh ?? ""), "the card brings Gangnam Style, on every phone");
  t.g("p2", "show", { on: "tv" });
  ok(!v("p1").show, "somebody else can't start it");
  t.g("p1", "show", { on: "tv" });
  const at = v("p2").show!.at;
  ok(v("p2").show?.on === "tv" && v("p2").show?.by === "p1" && at === clock && !v("p2").show?.go, "the one picked starts it on the big screen, for everybody");
  clock += 1000;
  t.g("p1", "show", { on: "tv" });
  ok(v("p2").show?.on === "tv" && v("p2").show?.at === at, "a second tap starts nothing over");
  t.g("p2", "showGo");
  ok(!v("p2").show?.go, "only the one picked, or the host, may skip the lesson");
  t.g("p0", "showGo");
  ok(v("p2").show?.go === true, "the host does");
  ok(!t.eng.screenAct("tv-one", { x: "showOver", at: at - 1 }) && !!v("p2").show, "a word about an earlier one ends nothing");
  ok(!t.eng.screenAct("tv-one", { x: "done" }) && v("p2").phase === "card", "a screen says nothing else to this game");
  ok(t.eng.screenAct("tv-one", { x: "showOver", at }) && !v("p2").show && v("p2").shown === "done" && v("p2").phase === "card", "the screen says it's over: the card is there again, and says so");
  // once more, on their own phone this time, and stopped halfway: it still has been danced
  t.g("p1", "show", { on: "phone" });
  ok(v("p2").show?.on === "phone" && v("p2").shown === "done", "again, on their own phone");
  ok(!t.eng.screenAct("tv-one", { x: "showOver", at: clock }) && !!v("p2").show, "which a screen can't end");
  t.g("p1", "showOver", { at: clock });
  ok(!v("p2").show && v("p2").shown === "done", "stopped halfway: the card says it has been played, and they say whether that was it");
  // on the big screen, and then not: nobody could see it there
  t.g("p1", "show", { on: "tv" });
  clock += 500;
  t.g("p1", "show", { on: "phone" });
  ok(v("p2").show?.on === "phone" && v("p2").show?.at === clock && v("p2").show?.by === "p1", "off the big screen, onto their own phone");
  ok(!t.eng.screenAct("tv-one", { x: "showGo" }) && !v("p2").show?.go, "which the big screen has no say in any more");
  t.g("p1", "show", { on: "tv" });
  ok(v("p2").show?.on === "phone", "and not back again in the middle of it");
  t.g("p1", "done");
  ok(v("p2").phase === "spin" && v("p2").spinner === "p1" && v("p2").tally?.p1?.d === 1 && !v("p2").guest && !v("p2").shown, "and the bottle goes on, with the dare counted");

  // what is for one phone is on the phone of whoever was picked, whatever they ask for
  dare(1, 2, { game: "crack" });
  t.g("p0", "show", { on: "phone" });
  ok(!v("p1").show, "憋住别笑 is started by the one it watches, not by the host");
  t.g("p2", "show", { on: "tv" });
  ok(v("p1").show?.on === "phone" && v("p1").show?.by === "p2", "and is on their phone, TV or not");
  t.g("p1", "showOver", { how: "won" });
  ok(!!v("p1").show, "nobody else says how it went");
  t.g("p2", "showOver", { at: clock, how: "lost" });
  ok(v("p1").shown === "lost" && v("p1").phase === "card", "they laughed: every phone says so");
  t.g("p2", "swap");
  ok(!v("p1").shown && v("p1").phase === "card", "another card: nothing of the last one is left");
  t.g("p2", "pass");

  // between two spins the host may ask for one, and the bottle waits
  t.g("p1", "show", { on: "tv", guest: psy });
  ok(!v("p1").show, "between spins only the host asks for one");
  t.g("p0", "show", { on: "tv", guest: { game: "dance", song: "song-nope" } });
  t.g("p0", "show", { on: "tv", guest: { game: "topoff" } });
  t.g("p0", "show", { on: "tv", guest: "song-gangnam-style" });
  ok(!v("p1").show, "a song that isn't there, a game for one, nonsense: nothing");
  t.g("p0", "show", { on: "tv", guest: psy });
  ok(v("p1").show?.on === "tv" && v("p1").phase === "spin", "来一段: it's on, with the bottle lying there");
  t.act("p2", { a: "spin", scope: "truth", index: 0, delta: 720, duration: 1 });
  ok(v("p1").phase === "spin" && v("p1").chosen === null, "nobody spins meanwhile");
  clock += 6 * 60_000;
  ok(!v("p1").show, "a screen that was shut in the middle of it holds nobody up for good");
  // the phone it's on leaves, the host skips the card: over as well
  dare(2, 1, { game: "freeze" });
  t.g("p1", "show", { on: "phone" });
  ok(v("p2").show?.guest.game === "freeze", "木头人蹦迪 on a phone");
  t.g("p0", "skip", { at: "card:p1" });
  ok(!v("p2").show && v("p2").phase === "spin", "the host skips it");
  dare(1, 2, { game: "freeze" });
  t.g("p2", "show", { on: "phone" });
  t.act("p2", { a: "leave" });
  ok(!v("p1").show && v("p1").phase === "spin", "whoever was playing it leaves the table");
  // a phone that is the big screen says when it's over; one that just watches says nothing of a phone's
  t.eng.hello("tv", "TV", false);
  t.act("tv", { a: "watch", on: true });
  dare(v("p1").spinner === "p1" ? 1 : 0, v("p1").spinner === "p1" ? 0 : 1, psy);
  const up = v("p0").chosen!;
  t.g(up, "show", { on: "phone" });
  t.g("tv", "showOver");
  ok(!!v("p0").show, "a watching phone doesn't end what another phone plays");
  t.g(up, "showOver");
  t.g(up, "show", { on: "tv" });
  t.g("tv", "showGo", { at: v("p0").show!.at });
  ok(v("p0").show?.go === true, "it says when its lesson is over, so no phone offers to skip it any more");
  t.g("tv", "showOver", { at: v("p0").show!.at });
  ok(!v("p0").show && v("p0").shown === "done", "it ends what it showed itself");
  ({ seed, clock } = was);
});

test("truth: 串场, a drawing: on the phone of whoever was picked, and every other screen follows, all but the word", () => {
  type TV = Extract<GameView, { id: "truth" }>;
  const was = { seed, clock };
  const t = setup(3);
  t.act("p0", { a: "start", game: "truth" });
  const s = () => t.eng.d.game!.s as { decks: Record<string, number[]> };
  const v = (pid: string) => t.view<TV>(pid);
  const dare = (by: number, to: number, guest: Guest) => {
    const at = 3000 + GUEST_DARES.findIndex((c) => c.heat === 1 && !c.season && JSON.stringify(c.guest) === JSON.stringify(guest));
    s().decks.dare1 = [...s().decks.dare1.filter((i) => i !== at), at];
    t.act(`p${by}`, { a: "spin", scope: "truth", index: to, delta: 720, duration: 1 });
    clock += 1200;
    t.g(`p${to}`, "pick", { kind: "dare" });
  };
  const ink = (pid: string) => {
    t.eng.stroke(pid, { o: "b", id: `${pid}${clock}`, c: INK_COLORS[0], w: 0.012, p: [0.2, 0.3] });
    t.eng.flush();
    return t.eng.d.strokes.length;
  };
  dare(0, 1, { game: "draw", what: "word" });
  t.g("p1", "show", { on: "tv" });
  const at = v("p2").show!.at;
  ok(v("p2").show?.on === "phone" && v("p2").show?.by === "p1" && !v("p2").show?.live, "it's on their own phone, TV or not, and they are choosing a word");
  ok(ink("p1") === 0, "nobody draws before it starts");
  const word = DRAW_WORDS.findIndex((w) => /^[a-z]+ [a-z]+$/i.test(w.en) && /^[\u4e00-\u9fff]{3}$/.test(w.zh));
  const { zh, en } = DRAW_WORDS[word];
  t.g("p2", "showAt", { at, step: "draw", word });
  t.g("p1", "showAt", { at: at - 1, step: "draw", word });
  ok(!v("p2").show?.live, "nobody else starts the clock, and no word about an earlier one does");
  clock += 5000;
  t.g("p1", "showAt", { at, step: "draw", word });
  const live = v("p2").show!.live!;
  ok(live.step === "draw" && live.ends === clock + TRUTH_DRAW_COUNT_MS + DRAW_ROUND_MS, "3, 2, 1 and a minute, by the table's clock");
  ok(live.hint?.zh === 3 && live.hint.latin === 0 && live.hint.en === en.replace(/[a-z]/gi, "_") && !live.word, "how long the word is, in both languages");
  ok(["p0", "p2", "tv-one"].every((id) => !JSON.stringify(t.eng.view(id) ?? null).includes(zh)), "and the word itself is on nobody else's phone");
  ok(ink("p2") === 0 && ink("p1") === 1 && t.eng.d.strokes[0].id.startsWith("p1"), "they draw, and nobody else");
  t.g("p2", "showAt", { at, step: "won" });
  ok(v("p2").show?.live?.step === "draw", "nobody else says it was guessed");
  t.g("p1", "showAt", { at, step: "won" });
  ok(v("p2").show?.live?.step === "won" && v("p2").show?.live?.word?.zh === zh && v("p2").show?.live?.word?.en === en, "guessed: the word goes up on every screen");
  ok(ink("p1") === 1, "and the drawing is finished");
  t.g("p1", "showAt", { at, step: "lost" });
  ok(v("p2").show?.live?.step === "won", "once is enough");
  t.g("p1", "showOver", { at, how: "won" });
  ok(!v("p2").show && v("p2").shown === "won" && t.eng.d.strokes.length === 0, "back to the card, which says so, with a clean board");
  // again: another word, and the host stops it
  t.g("p1", "show", { on: "phone" });
  clock += 1000;
  t.g("p1", "showAt", { step: "draw", word: 0 });
  t.g("p0", "showAt", { step: "lost" });
  ok(v("p2").show?.live?.step === "lost" && v("p2").show?.live?.word?.zh === DRAW_WORDS[0].zh, "the host may call it, when nobody gets there");
  t.g("p0", "showOver");
  ok(!v("p2").show && v("p2").shown === "done", "and stop it");
  t.g("p1", "done");

  // somebody here: told by their place at the table, never as words of the phone's own
  dare(1, 2, { game: "draw", what: "who" });
  t.g("p2", "show", { on: "phone" });
  t.g("p2", "showAt", { step: "draw", word: "<b>nobody</b>" });
  t.g("p2", "showAt", { step: "lost" });
  ok(v("p0").show?.live?.step === "lost" && !v("p0").show?.live?.word, "a name that isn't at the table is no answer");
  t.g("p2", "showAt", { step: "draw", word: "p0" });
  ok(v("p1").show?.live?.step === "draw" && !v("p1").show?.live?.hint, "a person: no blanks to give them away");
  t.g("p2", "showAt", { step: "won" });
  ok(v("p1").show?.live?.word?.zh === t.eng.d.seats.find((x) => x.id === "p0")!.name, "and then who it was");
  t.act("p2", { a: "leave" });
  ok(!v("p1").show && v("p1").phase === "spin", "whoever was drawing leaves: the bottle goes on");
  ({ seed, clock } = was);
});

test("truth: 串场, a scene: line by line on both players' phones and the TV", () => {
  type TV = Extract<GameView, { id: "truth" }>;
  const was = { seed, clock };
  const t = setup(4);
  t.act("p0", { a: "start", game: "truth" });
  const s = () => t.eng.d.game!.s as { decks: Record<string, number[]> };
  const v = (pid: string) => t.view<TV>(pid);
  const at = 3000 + GUEST_DARES.findIndex((c) => c.guest.game === "act" && c.guest.play === "dumpling");
  s().decks.dare1 = [...s().decks.dare1.filter((i) => i !== at), at];
  t.act("p0", { a: "spin", scope: "truth", index: 1, delta: 720, duration: 1 });
  clock += 1200;
  t.g("p1", "pick", { kind: "dare" });
  t.g("p1", "show", { on: "phone", seed: 1798733830100 });
  const live = () => v("p3").show?.live;
  ok(v("p3").show?.guest.game === "act" && v("p3").show?.seed === 1798733830100 && !live(), "the curtain is down on every screen, and they all deal the same script");
  t.g("p2", "showAt", { step: "play", line: 0 });
  t.g("p1", "showAt", { step: "bow" });
  ok(!live(), "only whoever was picked raises it");
  clock += 3000;
  t.g("p1", "showAt", { step: "play", line: 0, with: "p2" });
  ok(live()?.step === "play" && live()?.line === 0 && live()?.with === "p2" && live()?.at === clock, "up it goes, and p2 has the other part");
  clock += 4000;
  t.g("p3", "showAt", { step: "play", line: 1 });
  ok(live()?.line === 0, "nobody in the audience moves it on");
  t.g("p2", "showAt", { step: "play", line: 1, with: "p3" });
  ok(live()?.line === 1 && live()?.at === clock && live()?.with === "p2", "either of the two does, and the parts stay as they are");
  for (const line of ["x", {}, NaN, undefined]) t.g("p1", "showAt", { step: "play", line });
  ok(live()?.line === 1, "a line that isn't one is nothing");
  t.g("p1", "showAt", { step: "play", line: 0 });
  ok(live()?.line === 0, "back a line, to say it again");
  ok(t.eng.d.strokes.length === 0 && (t.eng.stroke("p1", { o: "b", id: "x", c: INK_COLORS[0], w: 0.012, p: [0.2, 0.3] }), t.eng.d.strokes.length === 0), "nobody draws on it");
  t.g("p2", "showAt", { step: "bow" });
  ok(live()?.step === "bow", "they bow");
  t.g("p1", "showAt", { step: "play", line: 3 });
  ok(live()?.step === "bow", "and that was that");
  t.g("p3", "showOver");
  ok(!!v("p3").show, "the audience doesn't end it");
  t.g("p2", "showOver", { at: v("p3").show!.at });
  ok(!v("p3").show && v("p3").shown === "done" && v("p3").phase === "card", "either of the two does: the card is back");
  // the other one leaves halfway: whoever is left has both parts' words
  t.g("p1", "show", { on: "phone" });
  t.g("p1", "showAt", { step: "play", line: 0, with: "p2" });
  t.act("p2", { a: "leave" });
  ok(live()?.step === "play" && live()?.with === undefined, "the other part's phone is gone, and the scene goes on");
  t.g("p1", "showOver");
  t.g("p1", "done");
  ok(v("p3").phase === "spin" && v("p3").tally?.p1?.d === 1, "and the bottle goes on");
  ({ seed, clock } = was);
});

test("truth: 串场, three songs of 猜歌名: two race, one alone, or everybody; a wrong title costs nothing, and the card says who lost", () => {
  type TV = Extract<GameView, { id: "truth" }>;
  type N = Extract<GameView, { id: "tune" }>;
  const was = { seed, clock };
  const t = setup(4);
  t.act("p0", { a: "start", game: "truth" });
  const s = () => t.eng.d.game!.s as { decks: Record<string, number[]>; race?: { s: { song: { id: number } } } | null };
  const v = (pid = "p3") => t.view<TV>(pid);
  const n = (pid = "p3") => v(pid).play!.v as N;
  const clocks = () => t.eng.d.timers.filter((x) => x.key.startsWith("g:p:")).length;
  const song = () => s().race!.s.song.id;
  const wrong = (pid: string) => n(pid).choices!.find((x) => x.id !== song())!.id;
  const into = (pid: string, x: string, rest: Record<string, unknown> = {}) => t.g(pid, "in", { g: { x, ...rest } });
  /** the next card is that one, and it's `to`'s */
  const card = (how: string, to: string) => {
    const at = 3000 + GUEST_DARES.findIndex((c) => c.guest.game === "tune" && c.guest.how === how);
    s().decks.dare1 = [...s().decks.dare1.filter((i) => i !== at), at];
    t.act(v().spinner, { a: "spin", scope: "truth", index: t.ids.indexOf(to), delta: 720, duration: 1 });
    clock += 1200;
    t.g(to, "pick", { kind: "dare" });
    ok(v().guest?.game === "tune" && v().chosen === to && !v().play, `a card for ${to}: ${how}`);
  };

  /* ———— the two of them ———— */
  card("duel", "p1");
  for (const bad of [{}, { with: "p1" }, { with: "nobody" }, { with: 3 }]) t.g("p1", "show", { on: "phone", ...bad });
  ok(!v().play && !v().show, "a race wants somebody to race");
  t.g("p2", "show", { on: "phone", with: "p3" });
  ok(!v().play, "and it's for whoever was picked to start");
  t.g("p1", "show", { on: "tv", with: "p3", rec: "ktv", guest: { game: "crack" } });
  ok(v().play?.game === "tune" && v().play!.who.join() === "p1,p3" && n().phase === "listen" && n().total === 3 && !n().quiz && n().pool === "#ktv" && !!n().audio, "three songs on every screen, off the record the phone asked for");
  ok(n().once === true && n().free === true && v().show?.guest.game === "tune" && v().show?.on === "phone", "and then back to the card; a wrong title is free");
  ok((t.eng.view("tvscreen01").game as TV).play?.v?.id === "tune", "on the TV too");
  const paid = t.pens().length;
  t.advance(4000);
  into("p2", "buzz");
  into("p0", "buzz");
  ok(n().phase === "listen", "the others only listen");
  into("p1", "buzz");
  ok(n().phase === "answer" && n("p1").choices?.length === 4, "p1 hits it, and has four titles");
  into("p1", "answer", { choice: wrong("p1") });
  ok(n().phase === "listen" && n().locked.join() === "p1" && t.pens().length === paid, "wrong: out of this song, and nobody drinks");
  into("p3", "buzz");
  into("p3", "answer", { choice: song() });
  ok(n().phase === "reveal" && n().correct === "p3" && n().scores.p3 > 0, "right: a point");
  for (const x of ["play", "showOver", "showGo"]) t.g("p2", x, { off: true });
  ok(!!v().play?.v, "somebody who only listens doesn't stop it");
  t.advance(7100);
  ok(n().round === 2 && n().phase === "listen", "the next one comes by itself");
  t.advance(33_000);
  ok(n().phase === "reveal" && n().correct === null, "nobody knew that one");
  into("p1", "go");
  ok(n().round === 3, "whoever was picked moves it on");
  t.advance(33_000);
  t.advance(7100);
  ok(!v().play && !v().show && v().phase === "card" && v().shown === "lost" && v().raced?.win.join() === "p3" && v().raced?.lose.join() === "p1" && !clocks() && t.pens().length === paid, "three songs: the card again, which says who won and who lost");

  /* ———— stopped, or somebody gone ———— */
  t.g("p1", "show", { on: "phone", with: "p2", rec: "no such record" });
  ok(v().play?.who.join() === "p1,p2" && n().pool === "#hits" && !v().raced, "once more, against somebody else, off the hits when there's no such record");
  t.g("p0", "play", { off: true });
  ok(!v().play && !v().show && v().shown === "done" && !v().raced && !clocks(), "the host stops it: it doesn't count");
  t.g("p1", "show", { on: "phone", with: "p2" });
  t.g("p1", "showOver");
  ok(!v().play && v().shown === "done", "or whoever was picked does, from an older page too");
  t.g("p1", "show", { on: "phone", with: "p2" });
  t.act("p2", { a: "leave" });
  t.ids.splice(t.ids.indexOf("p2"), 1);
  ok(!v().play && v().phase === "card" && v().shown === "done" && !clocks(), "one of the two has left the table: nobody's race");
  t.g("p1", "show", { on: "phone", with: "p3" });
  t.g("p0", "skip", { at: "card:p1" });
  ok(v().phase === "spin" && !v().play && !v().show && !v().raced && !clocks(), "the host skips the card in the middle of it: nothing of it is left");

  /* ———— one alone ———— */
  const alone = "p3";
  card("solo", alone);
  t.g(alone, "show", { on: "phone", with: "p0" });
  ok(v().play?.who.join() === alone && n().quiz && n(alone).choices?.length === 4, "one alone has the four titles from the start");
  const heard: number[] = [];
  for (let k = 0; k < 3; k++) {
    ok(!heard.includes(song()), "another song every time");
    heard.push(song());
    t.advance(3000);
    into(alone, "answer", { choice: k === 1 ? wrong(alone) : song() });
    into(alone, "go");
  }
  ok(!v().play && v().shown === "won" && v().raced?.win.join() === alone && !v().raced?.lose.length, "two of three: through");
  t.g(alone, "done");

  /* ———— everybody ———— */
  card("all", "p1");
  t.g("p1", "show", { on: "phone" });
  ok(v().play?.who.join() === t.ids.join() && !n().quiz, "everybody at the table is in it");
  for (let k = 0; k < 3; k++) {
    ok(!heard.includes(song()), "no song twice in an evening");
    t.advance(3000);
    into("p0", "buzz");
    into("p0", "answer", { choice: song() });
    into("p1", "go");
  }
  ok(v().shown === "lost" && v().raced?.win.join() === "p0" && v().raced?.lose.join() === "p1,p3" && t.pens().length === paid, "whoever got none is named on the card");
  // the end of the evening, in the middle of one
  t.g("p1", "show", { on: "phone" });
  t.g("p0", "end");
  ok(v().phase === "end" && !v().play && !v().show && !clocks(), "结算 in the middle of the songs: they stop");
  t.g("p0", "back");
  // whoever was picked leaves in the middle of one
  card("all", "p1");
  t.g("p1", "show", { on: "phone" });
  t.act("p1", { a: "leave" });
  ok(v().phase === "spin" && !v().play && !v().show && !clocks(), "whoever was picked is gone, and so are the songs");
  ({ seed, clock } = was);
});

test("truth: a table that was going when cards went up gets them too", () => {
  const was = { seed, clock };
  const t = setup(3);
  t.act("p0", { a: "start", game: "truth" });
  t.g("p0", "heat", { heat: 3 });
  type S = { decks: Record<string, number[]>; sizes?: Record<string, unknown> };
  const s = () => t.eng.d.game!.s as S;
  const all = s().decks.dare3;
  const world = { truth: WORLD.truth.length, dare: WORLD.dare.length, secret: WORLD.secret.length };
  // as it was before the last hundred: half of the old ones dealt already
  const old = all.filter((i) => i < DARES.length - 100);
  const left = old.slice(0, old.length >> 1);
  const put = (sizes: S["sizes"]) => {
    s().decks = { ...s().decks, dare3: [...left] };
    s().sizes = sizes;
    t.view("p1");
  };
  // (those from around the world were there already, and have all been dealt)
  put({ truth: TRUTHS.length, dare: DARES.length - 100, secret: SECRETS.length, world, guest: GUEST_DARES.length });
  const more = s().decks.dare3;
  const fresh = all.filter((i) => i >= DARES.length - 100 && i < 2000).length;
  ok(more.length === left.length + fresh && new Set(more).size === more.length && left.every((i) => more.includes(i)), `what was left of the pile and the ${fresh} new ones (${more.length})`);
  ok(more.every((i) => left.includes(i) || i >= DARES.length - 100), "and nothing that has been dealt already");
  t.view("p2");
  ok(s().decks.dare3 === more, "once");
  // before 2026-12-26 there were none from around the world: they are new too
  put({ truth: TRUTHS.length, dare: DARES.length, secret: SECRETS.length });
  ok(s().decks.dare3.length === left.length + all.filter((i) => i >= 2000).length && s().decks.dare3.some((i) => i >= 2000), "a table from before there were cards from around the world gets those");
  // ...and before the 31st none played with a piece of another game
  put({ truth: TRUTHS.length, dare: DARES.length, secret: SECRETS.length, world });
  ok(s().decks.dare3.length === left.length + all.filter((i) => i >= 3000).length && s().decks.dare3.some((i) => i >= 3000), "a table from before there were cards from other games gets those");
  put(undefined);
  ok(s().decks.dare3.length > more.length && s().decks.dare3.some((i) => i >= DARES.length - 100 && i < 1000), "a table from before they were counted too");
  ({ seed, clock } = was);
});

test("truth: on Christmas its own cards are dealt too, and not a day longer", () => {
  type TV = Extract<GameView, { id: "truth" }>;
  const was = { seed, clock };
  clock = Date.parse("2026-12-24T20:00:00-07:00");
  const t = setup(3);
  t.act("p0", { a: "start", game: "truth" });
  t.g("p0", "seats", { order: ["p0", "p1", "p2"] });
  let up = 0;
  /** the next round's card, on the phone of whoever it's for (and what the others' phones know of it) */
  const round = (kind: "truth" | "dare" | "secret") => {
    const to = (up + 1) % 3;
    t.act(`p${up}`, { a: "spin", scope: "truth", index: to, delta: 720 + ((to - up + 3) % 3) * 120, duration: 1 });
    clock += 1200;
    t.g(`p${to}`, "pick", { kind });
    const seen = t.view<TV>(`p${to}`);
    const others = t.view<TV>(`p${(to + 1) % 3}`);
    if (kind === "secret") {
      t.g(`p${to}`, "name", { who: `p${(to + 1) % 3}` });
      clock += FLIP_MS + 50;
      t.eng.tick?.();
    }
    t.g(`p${to}`, "done");
    up = to;
    return { seen, others };
  };
  const got = Array.from({ length: 9 }, () => round("truth").seen);
  ok(got.map((v) => (v.season === "xmas" ? "x" : v.season ? "?" : ".")).join("") === "x..x..x..", `one truth in three is a Christmas one (${got.map((v) => v.season ?? "-").join()})`);
  ok(got.every((v) => !!v.prompt && FESTIVE.truth.some((c) => c.zh === v.prompt!.zh) === (v.season === "xmas")), "and says so exactly when it is");
  ok(round("dare").seen.season === "xmas", "the first dare too");
  const { seen, others } = round("secret");
  ok(seen.season === "xmas" && !!seen.prompt && others.season === undefined && others.prompt === null, "a whisper of tonight's is nobody else's business");
  // the night goes on past the feast with the decks it has
  clock = Date.parse("2026-12-27T00:30:00-07:00");
  const left = (t.eng.d.game!.s as { decks: Record<string, number[]> }).decks.truth1.filter((i) => cardAt("truth", i)!.season).length;
  const after = Array.from({ length: 6 }, () => round("truth").seen);
  ok(left > 0 && after.every((v) => v.season === undefined && !!v.prompt), `${left} Christmas cards still in the deck, none of them dealt on the 27th`);
  // ...and whatever is shuffled now is the new night's
  t.g("p0", "heat", { heat: 2 });
  ok(round("truth").seen.season === "nye", "a deck shuffled now has New Year's in it");
  clock = Date.parse("2026-11-15T20:00:00-07:00");
  t.g("p0", "heat", { heat: 3 });
  ok(Array.from({ length: 4 }, () => round("truth").seen).every((v) => v.season === undefined), "an ordinary night has none");
  ({ seed, clock } = was);
});

test("truth: cards from around the world say where from, and the table hears at the end where it has been", () => {
  type TV = Extract<GameView, { id: "truth" }>;
  const was = { seed, clock };
  clock = Date.parse("2026-11-20T20:00:00-07:00");
  const t = setup(3);
  t.act("p0", { a: "start", game: "truth" });
  t.g("p0", "seats", { order: ["p0", "p1", "p2"] });
  let up = 0;
  const flags = new Set<string>();
  const turn = (kind: "truth" | "dare" | "secret") => {
    const to = (up + 1) % 3;
    t.act(`p${up}`, { a: "spin", scope: "truth", index: to, delta: 720 + ((to - up + 3) % 3) * 120, duration: 1 });
    clock += 1200;
    t.g(`p${to}`, "pick", { kind });
    up = to;
    return { mine: t.view<TV>(`p${to}`), theirs: t.view<TV>(`p${(to + 1) % 3}`) };
  };
  const got = Array.from({ length: 9 }, (_, i) => {
    const { mine, theirs } = turn(i % 2 ? "dare" : "truth");
    ok(!!mine.from === WORLD[mine.kind!].some((c) => c.zh === mine.prompt!.zh) && JSON.stringify(theirs.from) === JSON.stringify(mine.from), "everyone sees where a card comes from, when it does");
    if (mine.from) flags.add(mine.from.flag);
    // (whoever takes the penalty has been there too)
    t.g(`p${up}`, i === 1 ? "pass" : "done");
    return mine.from ? "w" : mine.guest ? "g" : ".";
  });
  ok(got.filter((_, i) => i % 2 === 0).join("") === "w..w." && got.filter((_, i) => i % 2).join("") === "w.g.", `one in three, truths and dares each, and the third dare a piece of another game (${got.join("")})`);
  // a whisper: where it's from would give it away
  let open = false;
  for (let i = 0; i < 40 && !open; i++) {
    const { mine, theirs } = turn("secret");
    ok(!theirs.from && !theirs.prompt, "a whisper's country is nobody else's business");
    if (mine.from) {
      t.g(`p${up}`, "name", { who: `p${(up + 1) % 3}` });
      open = t.view<TV>(`p${up}`).coin === "open";
      const other = t.view<TV>(`p${(up + 1) % 3}`);
      ok(open ? other.from?.flag === mine.from.flag : !other.from, open ? "until the coin opens it to everyone" : "nor when the coin keeps it");
      if (open) flags.add(mine.from.flag);
    } else t.g(`p${up}`, "name", { who: `p${(up + 1) % 3}` });
    clock += FLIP_MS + 50;
    ok(t.view<TV>("p0").been === undefined, "where they've been is for the end");
    t.g(`p${up}`, "done");
  }
  ok(open, "(one came up, and opened)");
  t.g("p0", "end");
  const v = t.view<TV>("p2");
  ok(v.been!.length === flags.size && v.been!.every((f) => flags.has(f)), `结算: ${flags.size} countries, each once, a whisper's only if everybody heard it (${v.been!.join()})`);
  t.g("p0", "again");
  t.g("p0", "end");
  ok(t.view<TV>("p2").been!.length === 0, "再来一局 starts at home again");
  ({ seed, clock } = was);
});

test("truth: cards nobody at the table has met, on any evening, are dealt first", () => {
  type TV = Extract<GameView, { id: "truth" }>;
  const was = { seed, clock };
  clock = Date.parse("2026-11-20T20:00:00-07:00");
  const t = setup(3);
  t.act("p0", { a: "start", game: "truth" });
  t.g("p0", "seats", { order: ["p0", "p1", "p2"] });
  const every = truthPlaces("truth", 1, undefined);
  // the first phone knows all but six, the second three of those too: three are new to everybody
  const [fresh, half] = [every.slice(10, 13), every.slice(20, 23)];
  const known = every.filter((i) => !fresh.includes(i) && !half.includes(i));
  const told = t.g("p0", "met", { list: { truth: packMet(known), dare: "", secret: "" } });
  ok(told.persist && !told.changed && !told.light, "kept through the room's sleep, and nobody else's phone hears of it");
  t.g("p1", "met", { list: { truth: packMet([...known, ...half]) } });
  for (const list of [null, "x", { truth: "!!" }, { truth: 5 }, { truth: "A".repeat(4000) }]) t.g("p2", "met", { list });
  let up = 0;
  const next = () => {
    const to = (up + 1) % 3;
    t.act(`p${up}`, { a: "spin", scope: "truth", index: to, delta: 720 + ((to - up + 3) % 3) * 120, duration: 1 });
    clock += 1200;
    t.g(`p${to}`, "pick", { kind: "truth" });
    const v = t.view<TV>(`p${to}`);
    ok(v.card !== undefined && cardAt("truth", v.card)!.zh === v.prompt!.zh && t.view<TV>(`p${(to + 1) % 3}`).card === v.card, "every phone hears which card it is, to remember it");
    t.g(`p${to}`, "done");
    up = to;
    return v.card!;
  };
  const got = Array.from({ length: 7 }, next);
  ok(got.slice(0, 3).every((i) => fresh.includes(i)) && got.slice(3, 6).every((i) => half.includes(i)) && known.includes(got[6]), `new to all, then to most, then the rest (${got.join()})`);
  // whoever goes home takes what they knew along
  const deck = () => (t.eng.d.game!.s as { decks: Record<string, number[]>; met: Record<string, unknown> });
  t.act("p1", { a: "leave" });
  ok(Object.keys(deck().met).sort().join() === "p0,p2" && new Set(deck().decks.truth1).size === every.length - 7, "and nothing of the pile is lost on the way");
  // another heat is shuffled with it in mind too
  const hot = truthPlaces("dare", 3, undefined);
  t.g("p0", "met", { list: { dare: packMet(hot.slice(5)) } });
  t.g("p0", "heat", { heat: 3 });
  ok(deck().decks.dare3.slice(-5).every((i) => hot.slice(0, 5).includes(i)), "a pile made later as well");
  // a whisper's card is only for whoever may read it
  const by = t.view<TV>("p0").spinner;
  const to = by === "p0" ? "p2" : "p0";
  t.act(by, { a: "spin", scope: "truth", index: t.eng.d.seats.findIndex((s) => s.id === to), delta: 720, duration: 1 });
  clock += 1200;
  t.g(to, "pick", { kind: "secret" });
  ok(t.view<TV>(to).card !== undefined && t.view<TV>(by).card === undefined, "which whisper it is, only the one who reads it hears");
  ({ seed, clock } = was);
});

test("truth: the bottle keeps count, chance picks, one swap a game", () => {
  type TV = Extract<GameView, { id: "truth" }>;
  // the later tests were written against the dice as they fell before these two: put them back after
  const was = { seed, clock };
  const t = setup(4);
  t.act("p0", { a: "start", game: "truth" });
  t.act("p0", { a: "spin", scope: "truth", index: 1, delta: 720, duration: 1 });
  ok(t.view<TV>("p2").picked?.p1 === 1, "the bottle counts who it picks, for the spinning phone to even out");
  clock += 1200;
  t.g("p1", "pick", { kind: "random" });
  let v = t.view<TV>("p1");
  ok(v.phase === "card" && v.rand === true && (v.kind === "truth" || v.kind === "dare") && !!v.prompt, "听天由命: a card of either kind, marked as chance");
  const first = v.prompt!.zh;
  const kind = v.kind;
  ok(v.swapLeft === true, "everyone starts with a swap");
  t.g("p2", "swap");
  ok(t.view<TV>("p1").prompt!.zh === first, "only the one picked can swap their card");
  t.g("p1", "swap");
  v = t.view<TV>("p1");
  ok(v.prompt!.zh !== first && v.kind === kind && v.rand === true && v.swapLeft === false, "a swap deals another card of the same kind, once");
  t.g("p1", "swap");
  ok(t.view<TV>("p1").prompt!.zh === v.prompt!.zh, "no second swap in a game");
  ok(t.view<TV>("p2").swapLeft === true, "the others still have theirs");
  t.g("p1", "done");
  v = t.view<TV>("p1");
  ok(v.phase === "spin" && v.spinner === "p1" && v.rand === false && v.own === false, "back to the bottle, the one picked spins");
  // a room that started before the game kept these still plays
  const st = t.eng.d.game!.s as Record<string, unknown>;
  delete st.picked;
  delete st.swapped;
  delete st.slips;
  delete st.slipN;
  t.act("p1", { a: "spin", scope: "truth", index: 2, delta: 720, duration: 1 });
  ok(t.view<TV>("p0").picked?.p2 === 1 && t.view<TV>("p0").slips?.truth === 0, "a game under way when this shipped carries on");
  ({ seed, clock } = was);
});

test("truth: whoever sits down late, drops off or leaves", () => {
  type TV = Extract<GameView, { id: "truth" }>;
  const was = { seed, clock };
  const t = setup(3);
  t.act("p0", { a: "start", game: "truth" });
  const round = (by: string, index: number) => {
    t.act(by, { a: "spin", scope: "truth", index, delta: 720, duration: 1 });
    clock += 1200;
    t.g(`p${index}`, "pick", { kind: "truth" });
    t.g(`p${index}`, "done");
  };
  round("p0", 1);
  round("p1", 2);
  round("p2", 0);
  round("p0", 1);
  round("p1", 2);
  round("p2", 0);
  ok(JSON.stringify(t.view<TV>("p0").head) === '{"p0":0,"p1":0,"p2":0}', "everyone there from the start is counted as they are");
  t.eng.hello("p3", "P3", false);
  let v = t.view<TV>("p0");
  ok(v.head?.p3 === 2 && !v.picked?.p3, `who sits down after two turns each starts level with them (${JSON.stringify(v.head)})`);
  ok(fairSeats(["p0", "p1", "p2", "p3"], { spinner: v.spinner, picked: v.picked, head: v.head }).length === 3, "so the bottle may still land on anyone but the one spinning");
  // p1's phone sleeps through four rounds, then comes back
  t.eng.setOnline("p1", false);
  round("p0", 2);
  round("p2", 3);
  round("p3", 0);
  round("p0", 2);
  round("p2", 3);
  round("p3", 0);
  t.eng.setOnline("p1", true);
  v = t.view<TV>("p0");
  ok((v.picked?.p1 ?? 0) + (v.head?.p1 ?? 0) === 4, `back after a while: level again (${JSON.stringify([v.picked, v.head])})`);
  // a whisper names p1, and p1 leaves
  t.act("p0", { a: "spin", scope: "truth", index: 2, delta: 720, duration: 1 });
  clock += 1200;
  t.g("p2", "pick", { kind: "secret" });
  t.g("p2", "name", { who: "p1" });
  clock += FLIP_MS + 100;
  t.act("p1", { a: "leave" });
  v = t.view<TV>("p0");
  ok(v.phase === "spin" && v.spinner === "p2" && !v.named, `the one named has left: on to the next spin (${v.phase} ${v.spinner})`);
  ok(v.head?.p1 === undefined, "and they start level again if they ever come back");
  ({ seed, clock } = was);
});

test("truth: the table's own cards", () => {
  type TV = Extract<GameView, { id: "truth" }>;
  const was = { seed, clock };
  const t = setup(4);
  t.act("p0", { a: "start", game: "truth" });
  t.g("p2", "add", { kind: "dare", text: "  学  p0 说话的样子  " });
  t.g("p2", "add", { kind: "dare", text: "学 p0 说话的样子" });
  t.g("p3", "add", { kind: "truth", text: "问".repeat(200) });
  t.g("p3", "add", { kind: "truth", text: "   " });
  const pile = t.view<TV>("p0").slips!;
  ok(pile.dare === 1 && pile.truth === 1 && pile.mine === 0, `the pile shows counts, the same card once, nothing empty (${JSON.stringify(pile)})`);
  ok(t.view<TV>("p2").slips!.mine === 1 && t.view<TV>("p3").slips!.mine === 1, "each phone sees how many it wrote");
  ok(!JSON.stringify(t.view<TV>("p0")).includes("说话的样子"), "nobody sees the words before they come up");
  // never dealt to the one who wrote it
  t.act("p0", { a: "spin", scope: "truth", index: 2, delta: 720, duration: 1 });
  clock += 1200;
  t.g("p2", "pick", { kind: "dare" });
  let v = t.view<TV>("p2");
  ok(v.own === false && t.view<TV>("p0").slips!.dare === 1, "the writer gets a built-in card; theirs stays in the pile");
  t.g("p2", "done");
  t.act("p2", { a: "spin", scope: "truth", index: 3, delta: 720, duration: 1 });
  clock += 1200;
  t.g("p3", "pick", { kind: "dare" });
  v = t.view<TV>("p3");
  ok(v.own === true && v.prompt?.zh === "学 p0 说话的样子" && v.prompt.en === v.prompt.zh, `someone else gets it first, as written (${v.prompt?.zh})`);
  ok(t.view<TV>("p0").slips!.dare === 0, "and it leaves the pile");
  // a pile has a limit, and the host can empty it
  for (let i = 0; i < 50; i++) t.g("p1", "add", { kind: i % 2 ? "truth" : "dare", text: `第 ${i} 题` });
  const full = t.view<TV>("p0").slips!;
  ok(full.truth + full.dare === SLIP_MAX, `at most ${SLIP_MAX} waiting (${full.truth + full.dare})`);
  t.g("p3", "clearOwn");
  ok(t.view<TV>("p0").slips!.truth > 0, "only the host can empty the pile");
  t.g("p0", "clearOwn");
  ok(t.view<TV>("p0").slips!.truth === 0 && t.view<TV>("p0").slips!.dare === 0, "the host empties it");
  const words = (t.eng.d.game!.s as { slips: { text: string }[] }).slips;
  ok(words.length === 0, "nothing left behind");
  ({ seed, clock } = was);
});

test("truth: a card the table wrote, in both languages", () => {
  type TV = Extract<GameView, { id: "truth" }>;
  const was = { seed, clock };
  const t = setup(4);
  t.act("p0", { a: "start", game: "truth" });
  const turn = (index: number, kind: string) => {
    const pid = `p${index}`;
    if (t.view<TV>("p0").phase === "card") t.g(t.view<TV>("p0").chosen!, "done");
    t.act(t.view<TV>("p0").spinner, { a: "spin", scope: "truth", index, delta: 720, duration: 1 });
    clock += 1200;
    t.g(pid, "pick", { kind });
    return t.view<TV>(pid);
  };
  // the phone it was written on sends its other half as soon as it has it, and nobody hears of it
  const zh = "给左边的人唱一句生日歌", en = "Sing a line of the birthday song to the person on your left.";
  t.g("p2", "add", { kind: "dare", text: zh });
  const before = JSON.stringify(t.view<TV>("p0"));
  t.g("p1", "too", { kind: "dare", text: zh, too: "Something else" });
  t.g("p2", "too", { kind: "truth", text: zh, too: "Something else" });
  t.g("p2", "too", { kind: "dare", text: zh, too: "给左边的人唱歌" });
  t.g("p2", "too", { kind: "dare", text: zh, too: "" });
  t.g("p2", "too", { kind: "dare", text: zh, too: en });
  t.g("p2", "too", { kind: "dare", text: zh, too: "And now another" });
  ok(JSON.stringify(t.view<TV>("p0")) === before, "what it says stays in the pile, whatever language it is in");
  let v = turn(1, "dare");
  ok(v.own === true && v.prompt?.zh === zh && v.prompt.en === en && v.wrote === "zh" && !v.bare, `everybody reads it in their own (${JSON.stringify(v.prompt)})`);
  ok(JSON.stringify(t.view<TV>("p3").prompt) === JSON.stringify(v.prompt) && !JSON.stringify(v).includes('"by"'), "on every phone alike, and nobody is told who wrote it");
  // written in English, and its phone couldn't: whoever was picked asks for it once the card is up
  const text = "Who here would you call at 3 a.m. if you needed help moving a couch, and who would never pick up the phone?";
  t.g("p3", "add", { kind: "truth", text });
  v = turn(0, "truth");
  ok(text.length > 100 && v.prompt?.en === text && v.prompt.zh === text && v.wrote === "en" && v.bare === true, `no other half yet: as it was typed, all of it (${v.prompt?.en.length} letters)`);
  t.g("p1", "too", { kind: "truth", text, too: "凌晨三点要搬沙发，在座你会打给谁？" });
  ok(t.view<TV>("p1").bare === true, "not from just anybody");
  t.g("p0", "too", { kind: "truth", text, too: "凌晨三点要搬沙发，在座你会打给谁？谁绝对不接电话？" });
  v = t.view<TV>("p2");
  ok(v.prompt?.zh.startsWith("凌晨三点") && v.prompt.en === text && !v.bare, `and there it is, for everybody (${v.prompt?.zh})`);
  // the phone it was written on may still be the one that brings it, and a name in it keeps its own letters
  t.g("p1", "add", { kind: "dare", text: "学 小雨 走路" });
  t.g("p0", "done");
  v = turn(2, "dare");
  ok(v.own === true && v.bare === true, "dealt before it has come");
  t.g("p1", "too", { kind: "dare", text: "学 小雨 走路", too: "Walk like 小雨." });
  ok(t.view<TV>("p2").prompt?.en === "Walk like 小雨.", "it comes a moment later");
  // (in English, about somebody with a Chinese name)
  t.eng.act("p3", { a: "rename", name: "小雨" });
  t.g("p3", "add", { kind: "dare", text: "Kiss 小雨" });
  t.g("p3", "too", { kind: "dare", text: "Kiss 小雨", too: "亲一下小雨。" });
  v = turn(0, "dare");
  ok(v.wrote === "en" && v.prompt?.en === "Kiss 小雨" && v.prompt.zh === "亲一下小雨。", `a Chinese name in it doesn't make it Chinese (${JSON.stringify(v.prompt)})`);
  // nothing to put into words is never asked for
  t.g("p1", "add", { kind: "truth", text: "??? 666 🔥" });
  v = turn(3, "truth");
  ok(v.own === true && !v.bare && v.prompt?.zh === v.prompt?.en, `no words, no other half (${v.prompt?.zh})`);
  // a limit is read in both: it says a kiss in English, and its other half says so too
  t.g("p0", "clearOwn");
  t.g("p0", "add", { kind: "dare", text: "让右边的人在你额头上盖个章" });
  t.g("p0", "too", { kind: "dare", text: "让右边的人在你额头上盖个章", too: "Let the person on your right kiss your forehead." });
  t.g("p1", "limits", { list: ["touch"] });
  v = turn(1, "dare");
  ok(v.own === false, "whoever would rather not be kissed isn't dealt it");
  // a room from before kept the card's words alone
  const st = t.eng.d.game!.s as { own: unknown; prompt: unknown };
  st.own = "学猫叫";
  st.prompt = null;
  v = t.view<TV>("p1");
  ok(v.own === true && v.prompt?.zh === "学猫叫" && v.prompt.en === "学猫叫", "a game under way when this shipped carries on");
  ({ seed, clock } = was);
});

test("a table's penalty, in the other language too", () => {
  const t = setup(3);
  const sent = () => t.eng.view("p1");
  const both = { zh: "洗碗", en: "Do the dishes" };
  t.act("p0", { a: "penalty", text: "洗碗" });
  ok(sent().penalty === "洗碗" && sent().penaltyBoth === undefined, "as the host typed it");
  t.act("p1", { a: "penalty", text: "洗碗", both });
  ok(sent().penaltyBoth === undefined, "the host's alone");
  t.act("p0", { a: "penalty", text: "洗碗", both: { zh: "扫地", en: "Sweep the floor" } });
  ok(sent().penalty === "洗碗" && sent().penaltyBoth === undefined, "not another one's");
  t.act("p0", { a: "penalty", text: "洗碗", both });
  ok(sent().penalty === "洗碗" && sent().penaltyBoth?.en === "Do the dishes", "both languages, once the host's phone has them");
  t.act("p0", { a: "penalty", text: "十个深蹲", both: 5 as never });
  ok(sent().penalty === "十个深蹲" && sent().penaltyBoth === undefined, "another one starts without");
});

test("truth: 悄悄话, a whisper answered with a name and a coin", () => {
  type TV = Extract<GameView, { id: "truth" }>;
  const was = { seed, clock };
  const t = setup(4);
  t.act("p0", { a: "start", game: "truth" });
  t.act("p0", { a: "spin", scope: "truth", index: 1, delta: 720, duration: 1 });
  clock += 1200;
  t.g("p1", "pick", { kind: "secret" });
  let v = t.view<TV>("p1");
  ok(v.phase === "card" && v.kind === "secret" && !!v.prompt && /谁/.test(v.prompt.zh), `the one picked reads a whisper (${v.prompt?.zh})`);
  const question = v.prompt!.zh;
  ok(t.view<TV>("p2").prompt === null && !JSON.stringify(t.view<TV>("p2")).includes(question), "nobody else gets its words");
  t.g("p1", "done");
  ok(t.view<TV>("p1").phase === "card", "not done before naming anyone");
  t.g("p2", "name", { who: "p3" });
  ok(t.view<TV>("p1").named === null, "only the one picked names someone");
  t.g("p1", "name", { who: "nobody" });
  ok(t.view<TV>("p1").named === null, "a name has to be someone at the table");
  t.g("p1", "name", { who: "p3" });
  v = t.view<TV>("p2");
  ok(v.named === "p3" && (v.coin === "open" || v.coin === "hidden") && v.flipAt === clock + FLIP_MS, `p3 named, the coin tossed (${v.coin})`);
  t.g("p1", "pass");
  ok(t.view<TV>("p1").phase === "card", "no passing once the name is out");
  const coin = v.coin;
  if (coin === "open") ok(t.view<TV>("p2").prompt?.zh === question, "heads: everyone gets the question");
  else {
    ok(t.view<TV>("p2").prompt === null, "tails: it stays with the one who read it");
    t.g("p2", "peek");
    ok(t.view<TV>("p2").coin === "hidden", "only the one named can pay to hear it");
    t.g("p3", "peek");
    ok(t.view<TV>("p3").coin === "hidden", "not before the coin has landed");
    clock += FLIP_MS;
    t.g("p3", "peek");
    ok(t.view<TV>("p2").coin === "open" && t.view<TV>("p2").prompt?.zh === question && t.pens().some((p) => p.who.includes("p3")), "the one named pays, and everyone hears it");
  }
  t.g("p1", "done");
  v = t.view<TV>("p0");
  ok(v.phase === "spin" && v.spinner === "p1" && v.named === null && v.coin === null, "back to the bottle, the one picked spins");
  ok(v.tally?.p1?.s === 1 && v.tally?.p3?.n === 1, `the tally keeps who answered a whisper and who was named (${JSON.stringify(v.tally)})`);
  // the coin falls both ways over a night
  const faces = new Set<string>();
  for (let i = 0; i < 12; i++) {
    t.act("p1", { a: "spin", scope: "truth", index: 2, delta: 720, duration: 1 });
    clock += 1200;
    t.g("p2", "pick", { kind: "secret" });
    t.g("p2", "name", { who: "p0" });
    faces.add(String(t.view<TV>("p0").coin));
    t.g("p2", "done");
    t.act("p2", { a: "spin", scope: "truth", index: 1, delta: 720, duration: 1 });
    clock += 1200;
    t.g("p1", "pick", { kind: "truth" });
    t.g("p1", "done");
  }
  ok(faces.has("open") && faces.has("hidden"), `the coin lands both ways (${[...faces]})`);
  ({ seed, clock } = was);
});

test("truth: each player's own limits, and the tally", () => {
  type TV = Extract<GameView, { id: "truth" }>;
  const was = { seed, clock };
  const t = setup(3);
  t.act("p0", { a: "start", game: "truth" });
  t.g("p0", "heat", { heat: 2 });
  t.g("p1", "limits", { list: ["touch", "phone", "love", "nonsense"] });
  ok(JSON.stringify(t.view<TV>("p1").limits) === JSON.stringify(["touch", "phone", "love"]), "a player sets their own limits");
  ok(JSON.stringify(t.view<TV>("p2").limits) === "[]", "and nobody else sees them");
  // p1 never gets a dare that touches, uses the phone or asks about their love life
  let spinner = "p0";
  for (let i = 0; i < 30; i++) {
    t.act(spinner, { a: "spin", scope: "truth", index: 1, delta: 720, duration: 1 });
    clock += 1200;
    t.g("p1", "pick", { kind: i % 3 === 2 ? "secret" : i % 2 ? "truth" : "dare" });
    const v = t.view<TV>("p1");
    const hit = limitsOf(v.prompt!.zh, v.kind!).filter((l) => l !== "mild");
    ok(hit.length === 0, `p1's ${v.kind} keeps to their limits: ${v.prompt!.zh} ${hit}`);
    if (v.kind === "secret") t.g("p1", "name", { who: "p2" });
    t.g("p1", "done");
    spinner = "p1";
    t.act("p1", { a: "spin", scope: "truth", index: 0, delta: 720, duration: 1 });
    clock += 1200;
    t.g("p0", "pick", { kind: "dare" });
    t.g("p0", i % 5 ? "done" : "pass");
    spinner = "p0";
  }
  // mild only: mild cards at a spicy table
  t.g("p1", "limits", { list: ["mild"] });
  for (let i = 0; i < 12; i++) {
    t.act("p0", { a: "spin", scope: "truth", index: 1, delta: 720, duration: 1 });
    clock += 1200;
    t.g("p1", "pick", { kind: i % 2 ? "truth" : "dare" });
    const v = t.view<TV>("p1");
    const list = v.kind === "truth" ? [...TRUTHS, ...WORLD.truth] : [...DARES, ...WORLD.dare, ...GUEST_DARES];
    ok(list.find((p) => promptText(p, false).zh === v.prompt!.zh)?.heat === 1, `mild only: ${v.prompt!.zh}`);
    t.g("p1", "done");
    t.act("p1", { a: "spin", scope: "truth", index: 0, delta: 720, duration: 1 });
    clock += 1200;
    t.g("p0", "pick", { kind: "truth" });
    t.g("p0", "done");
  }
  ok(t.view<TV>("p2").heat === 2, "the table is still spicy");
  const tally = t.view<TV>("p2").tally!;
  ok((tally.p1.t ?? 0) + (tally.p1.d ?? 0) + (tally.p1.s ?? 0) === 42 && (tally.p0.p ?? 0) === 6, `the tally counts every card and pass (${JSON.stringify(tally)})`);
  // 不要特辣: spicy cards at an extreme table, while everyone else gets extreme ones
  t.g("p0", "heat", { heat: 3 });
  t.g("p1", "limits", { list: ["hot"] });
  const heatOf = (zh: string) => [...TRUTHS, ...DARES, ...WORLD.truth, ...WORLD.dare, ...GUEST_DARES].find((p) => promptText(p, false).zh === zh)?.heat;
  for (let i = 0; i < 8; i++) {
    t.act("p0", { a: "spin", scope: "truth", index: 1, delta: 720, duration: 1 });
    clock += 1200;
    t.g("p1", "pick", { kind: i % 2 ? "truth" : "dare" });
    ok(heatOf(t.view<TV>("p1").prompt!.zh) === 2, `not extreme: ${t.view<TV>("p1").prompt!.zh}`);
    t.g("p1", "done");
    t.act("p1", { a: "spin", scope: "truth", index: 0, delta: 720, duration: 1 });
    clock += 1200;
    t.g("p0", "pick", { kind: i % 2 ? "truth" : "dare" });
    ok(heatOf(t.view<TV>("p0").prompt!.zh) === 3, `everyone else at 特辣: ${t.view<TV>("p0").prompt!.zh}`);
    t.g("p0", "done");
  }
  ({ seed, clock } = was);
});

test("truth: 只玩走心, only the cards that bring them closer, out of the same piles", () => {
  type TV = Extract<GameView, { id: "truth" }>;
  type K = "truth" | "dare" | "secret";
  const was = { seed, clock };
  /** a table, and a way to have somebody dealt a card: what it was, and where it lies in its list */
  const seated = () => {
    const t = setup(3);
    t.act("p0", { a: "start", game: "truth" });
    let spinner = "p0";
    const turn = (to: number, kind: K) => {
      const id = `p${to}`;
      t.act(spinner, { a: "spin", scope: "truth", index: to, delta: 720, duration: 1 });
      clock += 1200;
      t.g(id, "pick", { kind });
      const v = t.view<TV>(id);
      if (kind === "secret") t.g(id, "name", { who: "p0" });
      t.g(id, "done");
      spinner = id;
      return { v, at: v.card, card: v.card === undefined ? undefined : cardAt(kind, v.card) };
    };
    return { t, turn, decks: () => (t.eng.d.game!.s as { decks: Record<string, number[]> }).decks };
  };
  const heartOf = (k: K, h: 1 | 2 | 3) => truthPlaces(k, h, undefined).filter((i) => cardAt(k, i)!.warm);

  // the host has it, and every phone knows
  {
    const { t, turn, decks } = seated();
    t.g("p1", "heart", { on: true });
    ok(t.view<TV>("p1").heart === undefined, "only the host turns it on");
    t.g("p2", "add", { kind: "truth", text: "开着之前写的" });
    t.g("p0", "heart", { on: true });
    ok(t.view<TV>("p1").heart === true && t.view<TV>("p2").heart === true, "on: every phone knows");
    t.g("p2", "add", { kind: "truth", text: "开着之后写的" });
    ok(turn(1, "truth").v.prompt?.zh === "开着之后写的", "what the table writes while it's on comes first");
    const dealt = Array.from({ length: 9 }, () => turn(1, "truth"));
    ok(dealt.every((x) => x.card?.warm && x.v.warm), "then only warm ones");
    ok(t.view<TV>("p0").slips!.truth === 1, "...and what they wrote before waits");
    ok(dealt.every((x) => !decks().truth1.includes(x.at!)), "each comes out of the pile everybody plays with");
    const left = decks().truth1.length;
    t.g("p0", "heart", { on: false });
    ok(t.view<TV>("p1").heart === undefined, "off again");
    ok(turn(1, "truth").v.prompt?.zh === "开着之前写的", "and there is the one from before");
    const after = Array.from({ length: 12 }, () => turn(1, "truth"));
    ok(after.some((x) => !x.card?.warm) && !after.some((x) => dealt.some((d) => d.at === x.at)), "all kinds of cards again, and none of them twice");
    ok(decks().truth1.length === left - 12, "the pile goes on where it was");
  }
  // at each level its own, then the milder ones, and only when all of them have been out does any come up again
  for (const heat of [3, 2, 1] as const)
    for (const kind of ["truth", "dare", "secret"] as const) {
      const { t, turn } = seated();
      t.g("p0", "heat", { heat });
      t.g("p0", "heart", { on: true });
      const lots = [3, 2, 1].filter((h) => h <= heat).map((h) => heartOf(kind, h as 1));
      const all = lots.flat().length;
      const dealt = Array.from({ length: all + 6 }, () => turn(1, kind));
      ok(dealt.every((x) => x.card?.warm), `heat ${heat}, ${kind}: nothing but warm ones`);
      ok(new Set(dealt.slice(0, all).map((x) => x.at)).size === all, `heat ${heat}, ${kind}: all ${all} of them before any comes up again`);
      ok(lots.every((lot, i) => dealt.slice(lots.slice(0, i).flat().length, lots.slice(0, i + 1).flat().length).every((x) => lot.includes(x.at!))), `heat ${heat}, ${kind}: its own first, then the milder ones (${lots.map((l) => l.length)})`);
      ok(dealt.slice(all).every((x) => x.card?.heat === heat), `heat ${heat}, ${kind}: then its own once more`);
    }
  // whoever doesn't want to be touched isn't, and whoever wants mild ones gets those
  {
    const { t, turn } = seated();
    t.g("p0", "heat", { heat: 3 });
    t.g("p0", "heart", { on: true });
    t.g("p1", "limits", { list: ["touch", "love", "phone"] });
    t.g("p2", "limits", { list: ["mild"] });
    for (let i = 0; i < 40; i++) {
      const mine = turn(1, i % 2 ? "truth" : "dare");
      const hit = limitsOf(mine.card!.zh, i % 2 ? "truth" : "dare", mine.card!.love).filter((l) => l !== "mild" && l !== "hot");
      ok(!!mine.card?.warm && hit.length === 0, `warm, and within their limits: ${mine.card?.zh} ${hit}`);
      const theirs = turn(2, i % 2 ? "dare" : "secret");
      ok(!!theirs.card?.warm && theirs.card.heat === 1, `warm and mild: ${theirs.card?.zh}`);
    }
  }
  // 再来一局 keeps it; the next game starts with all of them
  {
    const { t, turn } = seated();
    t.g("p0", "heart", { on: true });
    turn(1, "dare");
    t.g("p0", "end");
    t.g("p0", "again");
    ok(t.view<TV>("p1").heart === true, "once more with the same people: still on");
    ok(seated().t.view<TV>("p1").heart === undefined, "a new game: off");
  }
  ({ seed, clock } = was);
});

test("truth: a room from before whispers and limits plays on", () => {
  type TV = Extract<GameView, { id: "truth" }>;
  const was = { seed, clock };
  const t = setup(3);
  t.act("p0", { a: "start", game: "truth" });
  const st = t.eng.d.game!.s as Record<string, unknown>;
  const old = (st.decks as Record<string, number[]>).truth1;
  st.tDeck = old;
  st.dDeck = (st.decks as Record<string, number[]>).dare1;
  for (const k of ["decks", "named", "coin", "flipAt", "limits", "tally"]) delete st[k];
  const next = cardAt("truth", old[old.length - 1])!.zh;
  t.act("p0", { a: "spin", scope: "truth", index: 1, delta: 720, duration: 1 });
  clock += 1200;
  t.g("p1", "pick", { kind: "truth" });
  const v = t.view<TV>("p1");
  ok(v.phase === "card" && v.prompt?.zh === next, `its decks carry on where they were (${v.prompt?.zh})`);
  ok(!("tDeck" in st) && !!(st.decks as Record<string, number[]>).truth1, "and move to the new place");
  ({ seed, clock } = was);
});

test("undercover: words private, vote, win", () => {
  const t = setup(6);
  t.act("p0", { a: "start", game: "undercover" });
  t.g("p0", "deal");
  const roles = (t.eng.d.game!.s as { roles: Record<string, string> }).roles;
  const ucId = Object.keys(roles).find((id) => roles[id] === "uc")!;
  const civId = Object.keys(roles).find((id) => roles[id] === "civ")!;
  const vu = t.view<Extract<GameView, { id: "undercover" }>>(ucId);
  const vc = t.view<Extract<GameView, { id: "undercover" }>>(civId);
  ok(vu.myWord && vc.myWord && vu.myWord.zh !== vc.myWord.zh, "undercover gets a different word");
  ok(vc.roles === null && vc.pair === null, "roles hidden mid-game");
  const json = JSON.stringify(t.eng.view(civId));
  ok(!json.includes(`"${vu.myWord!.zh}"`), "civilian payload never contains the undercover word");
  for (const id of t.ids) t.g(id, "ready");
  ok(t.view<Extract<GameView, { id: "undercover" }>>("p0").phase === "talk", "talk starts when all ready");
  t.g("p0", "force");
  ok(t.view<Extract<GameView, { id: "undercover" }>>("p0").phase === "vote", "host forces vote");
  for (const id of t.ids) t.g(id, "vote", { target: id === ucId ? civId : ucId });
  const r = t.view<Extract<GameView, { id: "undercover" }>>("p0");
  ok(r.phase === "reveal" && r.out?.pid === ucId && r.out.role === "uc", "undercover voted out");
  ok(r.winner === "civ", "civilians win");
  t.g("p0", "next");
  ok(!t.pens().length, "the end screen first");
  t.advance(PAY_MS);
  ok(t.pens().some((p) => p.who.includes(ucId)), "loser drinks");
  ok(t.view<Extract<GameView, { id: "undercover" }>>(civId).roles !== null, "roles revealed at end");
});

/**
 * The undercover tests added from 11-20 on, and all of 我从来没有's, hand the shared dice (seed) back as
 * they found them, so the tests further down (戏精大赏's casting) deal what they always dealt, however
 * many pairs the word banks, or cards the decks, grow to.
 */
function ucTest(name: string, fn: () => void) {
  test(name, () => {
    const keep = seed;
    try {
      fn();
    } finally {
      seed = keep;
    }
  });
}

ucTest("undercover: a tap that arrives twice moves the table on once (the host's double tap, or taps queued while the line was down)", () => {
  type V = Extract<GameView, { id: "undercover" }>;
  const t = setup(5);
  t.act("p0", { a: "start", game: "undercover" });
  t.g("p0", "deal");
  // 不等了，直接开 tapped three times on the word screen, sent together when the host's line came back
  t.g("p0", "force", { phase: "word" });
  t.g("p0", "force", { phase: "word" });
  t.g("p0", "force", { phase: "word" });
  ok(t.view<V>("p0").phase === "talk", `three queued 'go now' taps from the word screen reach the talk, not the count (${t.view<V>("p0").phase})`);
  // a tap from the screen the table is on still works
  t.g("p0", "force", { phase: "talk" });
  ok(t.view<V>("p0").phase === "vote", "'go to the vote' from the talk screen moves on");
  t.g("p0", "force", { phase: "talk" });
  ok(t.view<V>("p0").phase === "vote", "the same tap again changes nothing");
  // an old phone's tap without a screen name still works
  t.g("p0", "force");
  ok(t.view<V>("p0").phase === "reveal" && t.view<V>("p0").tie, "a tap with no screen name counts as before");

  // the host is the speaker: 说完了 twice (a double tap) moves on by one seat, not two
  const t2 = setup(5);
  t2.act("p0", { a: "start", game: "undercover" });
  t2.g("p0", "deal");
  for (const id of t2.ids) t2.g(id, "ready");
  let v = t2.view<V>("p0");
  while (v.order[v.speaker] !== "p0") {
    t2.g(v.order[v.speaker], "done", { speaker: v.speaker, round: v.round });
    v = t2.view<V>("p0");
  }
  const before = v.speaker;
  t2.g("p0", "done", { speaker: before, round: 1 });
  t2.g("p0", "done", { speaker: before, round: 1 });
  v = t2.view<V>("p0");
  const moved = v.phase === "talk" ? v.speaker - before : v.order.length - before;
  ok(moved === 1, `the host's double tap on 说完了 moves on one seat (${moved})`);
  // 下一个说 for a speaker who has already finished skips nobody
  if (v.phase === "talk") {
    const now = v.speaker;
    t2.g("p0", "done", { speaker: now - 1, round: 1 });
    ok(t2.view<V>("p0").speaker === now, "a stale 'next speaker' tap changes nothing");
  }
});

ucTest("undercover: the word bank, and a table that deals every pair once before any comes round again", () => {
  type V = Extract<GameView, { id: "undercover" }>;
  ok(WORD_PAIRS.length >= 480, `at least 480 everyday pairs (${WORD_PAIRS.length})`);
  ok(ADULT_PAIRS.length >= 140, `at least 140 adults-only pairs (${ADULT_PAIRS.length})`);
  ok(VAN_PAIRS.length >= 150, `at least 150 Vancouver pairs (${VAN_PAIRS.length})`);
  // all the banks together: a word in one is never also in another
  const seenZh = new Map<string, number>();
  const seenEn = new Map<string, number>();
  const bad: string[] = [];
  for (const { a, b } of [...WORD_PAIRS, ...VAN_PAIRS, ...ADULT_PAIRS]) {
    for (const w of [a, b]) {
      if (!w.zh.trim() || !w.en.trim()) bad.push(`empty: ${w.zh}/${w.en}`);
      if (w.en.length > 20) bad.push(`too long for the card: ${w.en}`);
      seenZh.set(w.zh, (seenZh.get(w.zh) ?? 0) + 1);
      seenEn.set(w.en.toLowerCase(), (seenEn.get(w.en.toLowerCase()) ?? 0) + 1);
    }
    if (a.zh === b.zh || a.en.toLowerCase() === b.en.toLowerCase()) bad.push(`the same word twice: ${a.zh}/${b.zh}`);
  }
  const twice = [...seenZh].filter(([, n]) => n > 1).map(([w]) => w).concat([...seenEn].filter(([, n]) => n > 1).map(([w]) => w));
  ok(!bad.length, `every pair is two different, short words (${bad.slice(0, 5).join("; ") || "all are"})`);
  ok(!twice.length, `no word sits in two pairs (${twice.slice(0, 8).join(", ") || "none does"})`);

  // one table, 再开一局 after 再开一局: no pair twice until the whole bank has been dealt
  const t = setup(4);
  t.act("p0", { a: "start", game: "undercover" });
  const dealt: number[] = [];
  const game = () => {
    t.g("p0", "deal");
    const s = t.eng.d.game!.s as { pair: number; roles: Record<string, string> };
    dealt.push(s.pair);
    const uc = Object.keys(s.roles).find((id) => s.roles[id] === "uc")!;
    t.g("p0", "force", { phase: "word" });
    t.g("p0", "force", { phase: "talk" });
    for (const id of t.ids) if (id !== uc) t.g(id, "vote", { target: uc });
    t.g(uc, "vote", { target: t.ids.find((id) => id !== uc)! });
    ok(t.view<V>("p0").winner === "civ", "the undercover is voted out");
    t.g("p0", "next");
    t.g("p0", "again");
  };
  for (let i = 0; i < WORD_PAIRS.length; i++) game();
  ok(new Set(dealt).size === WORD_PAIRS.length, `${WORD_PAIRS.length} games, ${new Set(dealt).size} different pairs`);
  game();
  game();
  ok(dealt.length === WORD_PAIRS.length + 2 && dealt.slice(-2).every((i) => i >= 0 && i < WORD_PAIRS.length) && dealt.at(-1) !== dealt.at(-2), "after the whole bank, the deals go on from a fresh bank");
});

ucTest("undercover: 成人档 deals from the adults-only bank, only when the host turns it on before the deal", () => {
  type V = Extract<GameView, { id: "undercover" }>;
  const zhOf = (bank: { a: { zh: string }; b: { zh: string } }[]) => new Set(bank.flatMap((p) => [p.a.zh, p.b.zh]));
  const adultZh = zhOf(ADULT_PAIRS);
  const dayZh = zhOf(WORD_PAIRS);
  type Table = ReturnType<typeof setup>;
  // play a game through (the civilians catch the undercover) and read the words off the end screen
  const playOut = (t: Table) => {
    t.g("p0", "deal");
    const s = t.eng.d.game!.s as { roles: Record<string, string> };
    const uc = Object.keys(s.roles).find((id) => s.roles[id] === "uc")!;
    const mine = t.view<V>(uc).myWord!;
    t.g("p0", "force", { phase: "word" });
    t.g("p0", "force", { phase: "talk" });
    for (const id of t.ids) t.g(id, "vote", { target: id === uc ? t.ids.find((x) => x !== uc)! : uc });
    t.g("p0", "next");
    const end = t.view<V>("p0");
    ok(end.phase === "end" && !!end.pair, "the game ends with the words shown");
    ok(mine.zh === end.pair!.uc.zh, "the undercover's word is the one shown at the end");
    return end.pair!;
  };

  const t = setup(5);
  t.act("p0", { a: "start", game: "undercover" });
  ok(t.view<V>("p0").adult === false, "off when the game opens");
  t.g("p1", "config", { adult: true });
  ok(t.view<V>("p0").adult === false, "only the host can turn it on");
  t.g("p0", "config", { adult: true });
  ok(t.view<V>("p1").adult === true, "the host turns it on, and every phone sees it");
  for (let i = 0; i < 6; i++) {
    const pair = playOut(t);
    ok(adultZh.has(pair.civ.zh) && adultZh.has(pair.uc.zh), `adults-only words dealt (${pair.civ.zh}/${pair.uc.zh})`);
    t.g("p0", "again");
  }
  t.g("p0", "deal");
  t.g("p0", "config", { adult: false });
  ok(t.view<V>("p0").adult === true, "it can't be switched once the words are out");
  const st = t.eng.d.game!.s as { usedAdult?: number[]; used?: number[] };
  ok(new Set(st.usedAdult ?? []).size === 7 && (st.used ?? []).length === 0, `seven different adult pairs remembered, no everyday ones (${st.usedAdult?.length}, ${st.used?.length ?? 0})`);

  // the next game back to everyday: everyday words, and each bank remembers its own pairs
  const t2 = setup(4);
  t2.act("p0", { a: "start", game: "undercover" });
  t2.g("p0", "config", { adult: true });
  const first = playOut(t2);
  ok(adultZh.has(first.civ.zh), `an adults-only game first (${first.civ.zh})`);
  t2.g("p0", "again");
  t2.g("p0", "config", { adult: false });
  ok(t2.view<V>("p1").adult === false, "turned off for the next game");
  const second = playOut(t2);
  ok(dayZh.has(second.civ.zh) && dayZh.has(second.uc.zh), `then everyday words (${second.civ.zh}/${second.uc.zh})`);
  const s2 = t2.eng.d.game!.s as { used?: number[]; usedAdult?: number[]; bank?: string };
  ok(s2.bank === undefined && (s2.used ?? []).length === 1 && (s2.usedAdult ?? []).length === 1, "each bank remembers its own");
});

ucTest("undercover: 温哥华 is a bank of its own; an older phone still knows only 成人档", () => {
  type V = Extract<GameView, { id: "undercover" }>;
  const van = new Set(VAN_PAIRS.flatMap((p) => [p.a.zh, p.b.zh]));
  const t = setup(5);
  t.act("p0", { a: "start", game: "undercover" });
  ok(t.view<V>("p0").words === "daily", "everyday words when the game opens");
  t.g("p1", "config", { words: "van" });
  ok(t.view<V>("p1").words === "daily", "only the host picks the words");
  t.g("p0", "config", { words: "nonsense" });
  ok(t.view<V>("p0").words === "daily", "and only from what there is");
  t.g("p0", "config", { words: "van" });
  ok(t.view<V>("p1").words === "van" && !t.view<V>("p1").adult, "every phone sees which");
  const dealt = new Set<string>();
  for (let i = 0; i < 12; i++) {
    t.g("p0", "deal");
    const word = t.ids.map((id) => t.view<V>(id).myWord!.zh);
    ok(word.every((w) => van.has(w)), `Vancouver words dealt (${[...new Set(word)].join("/")})`);
    const st = t.eng.d.game!.s as { phase: string; pair: number };
    dealt.add(String(st.pair));
    st.phase = "end";
    t.g("p0", "again");
  }
  ok(dealt.size === 12, `twelve games, twelve different pairs (${dealt.size})`);
  const st = t.eng.d.game!.s as { usedVan?: number[]; used?: number[] };
  ok(st.usedVan?.length === 12 && !(st.used ?? []).length, "remembered apart from the everyday ones");
  // the page from before 2026-12-22, still open on the host's phone
  t.g("p0", "config", { adult: true });
  ok(t.view<V>("p0").words === "adult" && t.view<V>("p0").adult, "its 成人档 on is the adults-only words");
  t.g("p0", "config", { adult: false });
  ok(t.view<V>("p0").words === "daily", "and off is the everyday ones");
  t.g("p0", "config", { words: "van" });
  t.g("p0", "config", { adult: false });
  ok(t.view<V>("p0").words === "van", "off when it wasn't on changes nothing");
  // a table that was being played when the rooms server was updated
  const old = t.eng.d.game!.s as { words?: string; adult?: boolean };
  delete old.words;
  old.adult = true;
  ok(t.view<V>("p0").words === "adult", "a table from before keeps its choice");
});

ucTest("undercover: 自己出题: everyone writes a pair, one is drawn, and whoever wrote it judges", () => {
  type V = Extract<GameView, { id: "undercover" }>;
  type St = { roles: Record<string, string>; own?: Record<string, { civ: string; uc: string }>; judged?: string[]; phase: string };
  const t = setup(6);
  const st = () => t.eng.d.game!.s as St;
  const end = () => {
    st().phase = "end";
    t.g("p0", "again");
  };
  t.act("p0", { a: "start", game: "undercover" });
  t.g("p1", "own", { civ: "相机", uc: "手机壳" });
  ok(!st().own, "nobody writes while the words come from a bank");
  t.g("p0", "config", { words: "own" });
  ok(t.view<V>("p0").maxSide === 1 && t.view<V>("p0").uc === 1, "one of the six will judge: the numbers are for five");
  t.g("p0", "deal");
  ok(t.view<V>("p0").phase === "setup", "no pair yet, no game");

  t.g("p1", "own", { civ: "  老板  ", uc: "班主任" });
  t.g("p2", "own", { civ: "Tim's", uc: "Tim's " });
  t.g("p3", "own", { civ: "我妈", uc: "" });
  let v = t.view<V>("p1");
  ok(v.own!.wrote.join() === "p1" && v.own!.mine?.civ === "老板" && v.own!.mine.uc === "班主任", "a pair handed in, tidied up; the same word twice, or only one, isn't a pair");
  ok(t.view<V>("p2").own!.mine === null && !JSON.stringify(t.eng.view("p2")).includes("老板"), "nobody else's phone is sent it");
  t.g("p2", "own", { civ: "火锅底料".repeat(9), uc: "麻辣烫" });
  ok(t.view<V>("p2").own!.mine!.civ === "火锅底料火锅底料火锅", "a long one is cut to what fits on a card");
  t.g("p2", "own", { civ: "", uc: "" });
  ok(t.view<V>("p0").own!.wrote.join() === "p1", "and taken back");
  t.g("p2", "own", { civ: "UBC", uc: "SFU" });

  // the first game: one of the two is drawn, judges, and isn't in it
  t.g("p0", "deal");
  v = t.view<V>("p0");
  const judge = v.judge!;
  ok(v.phase === "word" && (judge === "p1" || judge === "p2") && !v.inGame.includes(judge) && v.inGame.length === 5, `the writer judges and the other five play (${judge})`);
  const pair = judge === "p1" ? { civ: "老板", uc: "班主任" } : { civ: "UBC", uc: "SFU" };
  const uc = Object.keys(st().roles).find((id) => st().roles[id] === "uc")!;
  ok(t.view<V>(uc).myWord?.zh === pair.uc && t.ids.filter((id) => id !== judge && id !== uc).every((id) => t.view<V>(id).myWord?.zh === pair.civ && t.view<V>(id).myWord?.en === pair.civ), "the words go where the writer said, the same in both languages");
  const jv = t.view<V>(judge);
  ok(jv.secret?.roles[uc] === "uc" && jv.secret.civ.zh === pair.civ && jv.secret.uc.zh === pair.uc && jv.myWord === null, "the judge's phone knows it all");
  ok(t.ids.filter((id) => id !== judge).every((id) => t.view<V>(id).secret === null && t.view<V>(id).roles === null), "and nobody else's does");
  ok(!JSON.stringify(t.eng.view("someone-watching")).includes(pair.uc), "nor a screen that only watches");
  // the judge has no say in it
  t.g(judge, "ready");
  for (const id of t.ids) t.g(id, "ready");
  v = t.view<V>("p0");
  ok(v.phase === "talk" && !v.order.includes(judge) && v.ready.length === 5, "the judge isn't waited for and doesn't describe");
  t.g("p0", "force", { phase: "talk" });
  t.g(judge, "vote", { target: uc });
  ok(!t.view<V>("p0").voters.includes(judge) && !t.view<V>("p0").voted.length, "nor votes");

  // the pair is used up; the next game is the other writer's, and then there is nothing left to deal
  end();
  v = t.view<V>("p0");
  ok(v.judge === null && v.own!.wrote.length === 1 && v.own!.wrote[0] !== judge, "a pair is played once");
  t.g(judge, "own", { civ: "前任", uc: "现任" });
  t.g("p0", "deal");
  const second = t.view<V>("p0").judge!;
  ok(second !== judge, `whoever hasn't judged yet comes first (${second})`);
  // 换一组词: only while somebody else's pair is waiting
  t.g("p0", "redeal", { n: 0 });
  v = t.view<V>("p0");
  ok(v.judge === judge && v.redeals === 1 && v.inGame.includes(second), "a fresh pair is the next writer's, and the last judge is in");
  t.g("p0", "redeal", { n: 1 });
  ok(t.view<V>("p0").redeals === 1, "with nothing more written there is nothing to change it for");
  // the judge walks off: the words are out, and the game goes on
  t.g("p0", "force", { phase: "word" });
  if (judge !== "p0") t.act("p0", { a: "kick", pid: judge });
  ok(t.view<V>("p0").phase === "talk" && t.view<V>("p0").alive.length === 5, "the judge leaving changes nothing");
  end();
  t.g("p0", "deal");
  ok(t.view<V>("p0").phase === "setup", "nothing written, nothing to deal");
  t.g("p0", "config", { words: "van" });
  t.g("p0", "deal");
  ok(t.view<V>("p0").phase === "word" && t.view<V>("p0").judge === null && t.view<V>("p0").inGame.length === 5, "back to a bank: everyone is in it");

  // five is the fewest: one writes, four play
  const t4 = setup(4);
  t4.act("p0", { a: "start", game: "undercover" });
  t4.g("p0", "config", { words: "own" });
  t4.g("p1", "own", { civ: "狗粮", uc: "猫粮" });
  t4.g("p0", "deal");
  ok(t4.view<V>("p0").phase === "setup", "four at the table can't: three would be left to play");

  // the writer may be the one to say 意思对上了
  const t7 = setup(8);
  t7.act("p0", { a: "start", game: "undercover" });
  t7.g("p0", "config", { words: "own", uc: 1, blank: true });
  t7.g("p3", "own", { civ: "土豆", uc: "地瓜" });
  t7.g("p0", "deal");
  const s7 = t7.eng.d.game!.s as St;
  const blank = Object.keys(s7.roles).find((id) => s7.roles[id] === "blank")!;
  ok(!!blank && t7.view<V>("p3").judge === "p3", "seven playing: a blank fits");
  t7.g("p0", "force", { phase: "word" });
  t7.g("p0", "force", { phase: "talk" });
  for (const id of t7.ids) t7.g(id, "vote", { target: id === blank ? t7.ids.find((x) => x !== blank && x !== "p3")! : blank });
  t7.g(blank, "guess", { text: "马铃薯" });
  ok(t7.view<V>("p0").guess?.right === false, "not the exact word");
  t7.g(blank === "p1" ? "p2" : "p1", "guessOk");
  ok(t7.view<V>("p0").guess?.right === false, "a player can't wave it through");
  t7.g("p3", "guessOk");
  ok(t7.view<V>("p0").guess?.right === true && t7.view<V>("p0").winner === "blank", "whoever wrote it can");
});

ucTest("undercover: 忌爆字 for words in letters: a whole word gives it away, a few letters inside another don't", () => {
  const td = { zh: "TD", en: "TD" };
  ok(!saysWord("something outdoors", td) && saysWord("很像 td 的那个", td) && saysWord("我说TD吧", td), "TD");
  ok(saysWord("grouse grind 那条路", { zh: "Grouse Grind 步道", en: "Grouse Grind" }), "either name will do");
  ok(saysWord("就是大统华", { zh: "大统华", en: "T&T" }) && saysWord("like T&T", { zh: "大统华", en: "T&T" }), "大统华 and T&T");
  ok(!saysWord("I felt rogersome", { zh: "Rogers", en: "Rogers" }), "Rogers isn't in rogersome");
});

ucTest("undercover: 自己出题: an emoji is a word too", () => {
  const peach = { zh: "🍑", en: "🍑" };
  ok(isPair({ civ: "🍑", uc: "🍆" }) && isPair({ civ: "🍑", uc: "桃子" }) && !isPair({ civ: "🍑", uc: "🍑 " }) && !isPair({ civ: "🍑", uc: " " }), "two different ones make a pair");
  ok(saysWord("看着像🍑", peach) && !saysWord("看着像桃子", peach) && !saysWord("🍆", peach), "typing it gives it away");
  ok(sameWord(" 🍑", peach) && !sameWord("🍆", peach) && !sameWord("", peach), "the blank has to guess that one, and running out of time isn't a guess");
});

ucTest("undercover: the number of undercovers follows the table until the host sets it; a leave that decides the game ends it", () => {
  type V = Extract<GameView, { id: "undercover" }>;
  const def = (n: number, pace = "full") => {
    const t = setup(n);
    t.act("p0", { a: "start", game: "undercover" });
    t.g("p0", "config", { pace });
    return t.view<V>("p0").uc;
  };
  ok(def(4) === 1 && def(6) === 1 && def(7) === 2 && def(9) === 2 && def(10) === 3 && def(15) === 3, `a full game: one undercover up to six, two up to nine, three from ten (${[4, 6, 7, 9, 10, 15].map((n) => def(n)).join(",")})`);
  ok(def(4, "quick") === 1 && def(7, "quick") === 1 && def(8, "quick") === 2 && def(15, "quick") === 2, "a quick one: one up to seven, two from eight");

  // seven at the table, one leaves: the screen says one undercover now, and one is dealt
  const t = setup(7);
  t.act("p0", { a: "start", game: "undercover" });
  ok(t.view<V>("p0").uc === 2, "seven at the table: two undercovers");
  t.act("p6", { a: "leave" });
  ok(t.view<V>("p0").uc === 1 && t.view<V>("p0").maxSide === 1, `six left: the screen says one (${t.view<V>("p0").uc})`);
  ok(t.eng.hello("p7", "P7", false) === null, "another sits down");
  t.eng.flush();
  ok(t.view<V>("p0").uc === 2, `seven again: back to two (${t.view<V>("p0").uc})`);
  // the host sets it by hand: it stays
  t.g("p0", "config", { uc: 1 });
  ok(t.eng.hello("p8", "P8", false) === null && t.eng.hello("p9", "P9", false) === null && t.eng.hello("p10", "P10", false) === null, "three more sit down");
  t.eng.flush();
  ok(t.view<V>("p0").uc === 1, `ten at the table but the host chose one: still one (${t.view<V>("p0").uc})`);
  t.g("p0", "deal");
  const roles = (t.eng.d.game!.s as { roles: Record<string, string> }).roles;
  ok(Object.values(roles).filter((r) => r === "uc").length === 1, "one undercover dealt, as set");

  // the only undercover walks off mid-talk: the game is over, nobody voted out, the end screen now
  const t2 = setup(5);
  t2.act("p0", { a: "start", game: "undercover" });
  t2.g("p0", "deal");
  for (const id of t2.ids) t2.g(id, "ready");
  const r2 = (t2.eng.d.game!.s as { roles: Record<string, string> }).roles;
  const uc = Object.keys(r2).find((id) => r2[id] === "uc")!;
  const pensBefore = t2.pens().length;
  t2.act(uc, { a: "leave" });
  const hostNow = t2.eng.d.host;
  const end = t2.view<V>(hostNow);
  ok(end.phase === "end" && end.winner === "civ" && end.out === null && end.roles !== null && end.pair !== null, `the undercover left: civilians win on the spot (${end.phase}, ${end.winner}, out ${JSON.stringify(end.out)})`);
  t2.advance(PAY_MS);
  ok(t2.pens().length === pensBefore, "nobody left at the table loses, so no penalty");
  ok(t2.eng.d.timers.every((x) => x.key !== "g:talk" && x.key !== "g:vote"), `the talk timer is gone (${t2.eng.d.timers.map((x) => x.key).join(",") || "none"})`);
  t2.g(hostNow, "again");
  ok(t2.view<V>(hostNow).phase === "setup", "and the table can go again");

  // civilians leave until the sides are even: the undercover side wins, and the civilians still there drink
  const t3 = setup(4);
  t3.act("p0", { a: "start", game: "undercover" });
  t3.g("p0", "deal");
  for (const id of t3.ids) t3.g(id, "ready");
  const r3 = (t3.eng.d.game!.s as { roles: Record<string, string> }).roles;
  const civs = Object.keys(r3).filter((id) => r3[id] === "civ");
  t3.act(civs[0], { a: "leave" });
  ok(t3.view<V>(t3.eng.d.host).phase === "talk", "one civilian gone: the game goes on");
  t3.act(civs[1], { a: "leave" });
  const v3 = t3.view<V>(t3.eng.d.host);
  ok(v3.phase === "end" && v3.winner === "uc" && v3.out === null, `two gone, one each side: the undercover wins now (${v3.phase}, ${v3.winner})`);
  t3.advance(PAY_MS);
  const pen = t3.pens().at(-1);
  ok(!!pen && pen.who.length === 1 && pen.who[0] === civs[2], `the civilian still at the table drinks (${JSON.stringify(pen?.who)})`);

  // a leave during a reveal waits for the host's tap, as before
  const t4 = setup(5);
  t4.act("p0", { a: "start", game: "undercover" });
  t4.g("p0", "deal");
  for (const id of t4.ids) t4.g(id, "ready");
  t4.g("p0", "force", { phase: "talk" });
  t4.g("p0", "force", { phase: "vote" });
  ok(t4.view<V>("p0").phase === "reveal" && t4.view<V>("p0").tie, "a tie");
  const r4 = (t4.eng.d.game!.s as { roles: Record<string, string> }).roles;
  const uc4 = Object.keys(r4).find((id) => r4[id] === "uc")!;
  t4.act(uc4, { a: "leave" });
  const h4 = t4.eng.d.host;
  ok(t4.view<V>(h4).phase === "reveal" && t4.view<V>(h4).winner === "civ", "the reveal stays, now with the result");
  t4.g(h4, "next");
  ok(t4.view<V>(h4).phase === "end" && t4.view<V>(h4).out === null, "the host's tap shows the end");
});

ucTest("undercover: 快局 from eight at the table: everyone writes at once, one vote, as many arrested as there are undercovers", () => {
  type V = Extract<GameView, { id: "undercover" }>;
  type St = { roles: Record<string, string>; alive: string[]; held: string[] };
  const st = (t: ReturnType<typeof setup>) => t.eng.d.game!.s as St;
  const of = (t: ReturnType<typeof setup>, r: string) => t.ids.filter((id) => st(t).roles[id] === r);
  const begin = (n: number, config: Record<string, unknown> = {}) => {
    const t = setup(n);
    t.act("p0", { a: "start", game: "undercover" });
    t.g("p0", "config", config);
    t.g("p0", "deal");
    for (const id of t.ids) t.g(id, "ready");
    return t;
  };
  const write = (t: ReturnType<typeof setup>) => t.ids.forEach((id, i) => t.g(id, "desc", { text: `zq ${i}` }));
  /** the first `a` get most of the votes, the next `b` the rest */
  const vote = (t: ReturnType<typeof setup>, a: string, b: string) => t.ids.forEach((id, i) => t.g(id, "vote", { target: id === a ? b : id === b ? a : i % 3 ? a : b }));

  const s0 = setup(12);
  s0.act("p0", { a: "start", game: "undercover" });
  let v = s0.view<V>("p0");
  ok(v.pace === "quick" && v.quick && v.uc === 2, `twelve at the table: a quick game with two undercovers (${v.pace}, ${v.uc})`);
  s0.g("p0", "config", { uc: 1 });
  s0.g("p0", "config", { pace: "full" });
  v = s0.view<V>("p0");
  ok(v.pace === "full" && !v.quick && v.uc === 3, `the host makes it a full one: three, whatever was set for the other (${v.uc})`);
  s0.g("p0", "config", { pace: "nonsense" });
  ok(s0.view<V>("p0").pace === "full", "nothing else changes it");
  const small = setup(7);
  small.act("p0", { a: "start", game: "undercover" });
  ok(small.view<V>("p0").pace === "full", "seven play a full game unless they say otherwise");
  const big = setup(20);
  big.act("p0", { a: "start", game: "undercover" });
  ok(big.view<V>("p0").uc === 3 && big.view<V>("p0").quick, "twenty at the table: a quick game with three");
  big.g("p0", "config", { pace: "full" });
  ok(big.view<V>("p0").uc === 4, "and four in a full one");
  big.g("p0", "config", { uc: 9 });
  ok(big.view<V>("p0").uc === 4, "no more than that");
  const fifteen = setup(15);
  fifteen.act("p0", { a: "start", game: "undercover" });
  fifteen.g("p0", "config", { pace: "full", uc: 4 });
  ok(fifteen.view<V>("p0").uc === 3, "fifteen have three at most, as before");

  // everyone at once, and nobody sees a line before they're all in
  const t = begin(12);
  v = t.view<V>("p0");
  ok(v.phase === "talk" && v.quick && v.side === 2 && v.wrote!.length === 0, "everyone writes at once");
  t.g("p3", "desc", { text: st(t).roles.p3 === "blank" ? "x" : t.view<V>("p3").myWord!.zh });
  ok(!t.view<V>("p0").wrote!.includes("p3"), "not with their own word in it");
  for (const id of t.ids.slice(0, 11)) t.g(id, "desc", { text: `zq ${id}` });
  t.g("p1", "desc", { text: "zq again" });
  ok(t.view<V>("p0").wrote!.length === 11 && t.view<V>("p0").phase === "talk", `eleven are in (${t.view<V>("p0").wrote}, ${t.view<V>("p0").phase})`);
  ok(t.view<V>("p1").desc.p1 === "zq p1", "a line handed in stays as it was");
  ok(t.ids.every((id) => t.ids.every((x) => x === id || !JSON.stringify(t.eng.view(id)).includes(`zq ${x}"`))), "and no phone has been told anybody else's");
  t.g("p11", "desc", { text: "zq p11" });
  v = t.view<V>("p0");
  ok(v.phase === "vote" && Object.keys(v.said.at(-1)!.desc).length === 12, "the last one opens the vote, with all twelve lines");

  // the two with the most votes go together; whoever had nothing to do with it is told first
  const uc = of(t, "uc");
  const civ = of(t, "civ");
  vote(t, uc[0], civ[0]);
  v = t.view<V>("p5");
  ok(v.phase === "reveal" && v.out?.pid === civ[0] && v.held === 1 && v.nth === 1 && v.winner === null, `a civilian first, one more to come, nothing decided (${v.out?.role}, ${v.held})`);
  ok(JSON.stringify(v.said.at(-1)!.outs) === JSON.stringify([uc[0], civ[0]]), "everybody knows who was arrested, the most votes first");
  ok(!JSON.stringify(t.eng.view("p5")).includes(':"uc"'), "and not yet what the other one was");
  t.g("p0", "next", { nth: 1 });
  t.g("p0", "next", { nth: 1 });
  v = t.view<V>("p5");
  ok(v.phase === "reveal" && v.out?.pid === uc[0] && v.held === 0 && v.winner === "civ" && v.caught === 1, `then the undercover: one of the two is enough, and a double tap skips nobody (${v.winner})`);
  t.g("p0", "next", { nth: 2 });
  ok(t.view<V>("p0").phase === "end", "the end");
  const before = t.pens().length;
  t.advance(PAY_MS);
  ok(t.pens().length === before + 1 && t.pens().at(-1)!.who.slice().sort().join() === uc.slice().sort().join(), "both undercovers drink, the one who got away too");
  t.g("p0", "again");
  t.g("p0", "deal");
  ok(t.view<V>("p0").phase === "word" && t.view<V>("p0").held === 0 && t.view<V>("p0").wrote!.length === 0, "and the next one starts clean");

  // nobody caught; nobody voting; the clocks
  const t2 = begin(8);
  write(t2);
  const c2 = of(t2, "civ");
  vote(t2, c2[0], c2[1]);
  t2.g("p0", "next", { nth: 1 });
  ok(t2.view<V>("p0").winner === "uc" && t2.view<V>("p0").caught === 0, "two civilians arrested: the undercovers win");
  const t3 = begin(8);
  t3.g("p2", "desc", { text: "zq" });
  t3.advance(WRITE_MS + 50);
  ok(t3.view<V>("p0").phase === "vote" && Object.keys(t3.view<V>("p0").said[0].desc).length === 1, "a minute later the vote opens, with whatever there is");
  t3.advance(READ_MS + 50);
  v = t3.view<V>("p0");
  ok(v.phase === "reveal" && v.out === null && v.winner === "uc", "nobody voted: they got away");
  t3.g("p0", "next", { nth: 0 });
  ok(t3.view<V>("p0").phase === "end", "and that's the end");

  // people leave: the one everybody waits for, and one of the arrested before their turn
  const t4 = begin(9);
  for (const id of t4.ids.slice(0, 8)) t4.g(id, "desc", { text: `zq ${id}` });
  t4.act("p8", { a: "leave" });
  ok(t4.view<V>("p0").phase === "vote" || t4.view<V>("p0").phase === "end", "whoever everyone was waiting for leaves: the vote opens");
  const t5 = begin(10);
  write(t5);
  const u5 = of(t5, "uc").find((id) => id !== "p0")!;
  const c5 = of(t5, "civ").find((id) => id !== "p0")!;
  vote(t5, u5, c5);
  ok(st(t5).held.join() === u5, "the undercover waits for the lamp");
  t5.act(u5, { a: "leave" });
  v = t5.view<V>("p0");
  ok(v.phase === "reveal" && v.held === 0 && v.winner === "civ", `and walks off: they were caught all the same (${v.winner})`);

  // a blank goes last, and still has a guess
  const t6 = begin(8, { blank: true });
  ok(of(t6, "uc").length === 1 && of(t6, "blank").length === 1, "with a blank: one undercover");
  write(t6);
  const [b6] = of(t6, "blank");
  vote(t6, b6, of(t6, "uc")[0]);
  ok(t6.view<V>("p0").out?.role === "uc" && t6.view<V>("p0").phase === "reveal" && t6.view<V>("p0").winner === null, "the undercover first");
  t6.g("p0", "next", { nth: 1 });
  ok(t6.view<V>("p0").phase === "guess" && t6.view<V>("p0").out?.pid === b6, "then the blank, who guesses");
  t6.g(b6, "guess", { text: t6.view<V>(of(t6, "civ")[0]).myWord!.zh });
  ok(t6.view<V>("p0").winner === "blank", "right: the blank wins alone");

  // a small table's quick game: one to catch
  const t7 = begin(5, { pace: "quick" });
  write(t7);
  const [u7] = of(t7, "uc");
  for (const id of t7.ids) t7.g(id, "vote", { target: id === u7 ? of(t7, "civ")[0] : u7 });
  ok(t7.view<V>("p0").winner === "civ" && t7.view<V>("p0").held === 0, "five at the table can have one too: one arrest, and it's over");
  ok([1, 2, 3, 4].map(toCatch).join() === "1,1,2,2", "half of them is enough");
});

ucTest("undercover: the hints on the cards say nothing about whose side anybody is on", () => {
  type V = Extract<GameView, { id: "undercover" }>;
  const all = [...WORD_PAIRS, ...VAN_PAIRS, ...ADULT_PAIRS];
  ok(all.every((p) => p.k && p.k in TIPS), "every pair says what kind of thing it is");
  for (const [kind, tips] of Object.entries(TIPS)) {
    ok(tips.length >= 12 && new Set(tips.map((x) => x.zh)).size === tips.length && new Set(tips.map((x) => x.en)).size === tips.length, `${kind}: twelve different questions`);
    ok(tips.every((x) => x.zh.length <= 12 && x.en.length <= 32 && /？$/.test(x.zh) && /\?$/.test(x.en)), `${kind}: each a short question, in both languages`);
  }
  const four = [0, 1, 2, 3].flatMap((at) => tipsFor("food", "a|b", at));
  ok(four.length === 4 * TIPS_EACH && new Set(four.map((x) => x.zh)).size === four.length, "neighbours have different ones");

  const t = setup(9);
  t.act("p0", { a: "start", game: "undercover" });
  t.g("p0", "deal");
  const s = t.eng.d.game!.s as { roles: Record<string, string>; pair: number };
  const kind = WORD_PAIRS[s.pair].k!;
  const from = (k: keyof typeof TIPS) => new Set(TIPS[k].map((x) => x.zh));
  ok(t.ids.every((id) => t.view<V>(id).tips!.length === TIPS_EACH && t.view<V>(id).tips!.every((x) => from(kind).has(x.zh))), `both sides' cards ask the same kind of thing (${kind})`);
  t.g("p0", "force", { phase: "word" });
  ok(t.ids.every((id) => t.view<V>(id).tips!.length === TIPS_EACH), "and they stay on the card");
  const b = setup(9);
  b.act("p0", { a: "start", game: "undercover" });
  b.g("p0", "config", { blank: true });
  b.g("p0", "deal");
  ok(b.ids.every((id) => b.view<V>(id).tips!.every((x) => from("any").has(x.zh))), "with a blank at the table nobody's say what kind of thing the word is: the blank would know it too");
});

ucTest("undercover: what other tables taught us (the blank never opens, ties go to a run-off, the blank's last guess, 换一组词, 忌爆字)", () => {
  type V = Extract<GameView, { id: "undercover" }>;
  type St = { roles: Record<string, string>; alive: string[] };
  const st = (t: ReturnType<typeof setup>) => t.eng.d.game!.s as St;
  const civWord = (t: ReturnType<typeof setup>) => {
    const id = Object.keys(st(t).roles).find((x) => st(t).roles[x] === "civ")!;
    return t.view<V>(id).myWord!;
  };

  // the blank never speaks first, round after round and game after game (one after another: in a quick game everyone writes at once)
  let firsts = 0;
  for (let game = 0; game < 12; game++) {
    const t = setup(8);
    t.act("p0", { a: "start", game: "undercover" });
    t.g("p0", "config", { uc: 1, blank: true, pace: "full" });
    t.g("p0", "deal");
    for (const id of t.ids) t.g(id, "ready");
    const v = t.view<V>("p0");
    ok(st(t).roles[v.order[0]] !== "blank", `game ${game}: the blank does not open the round (${v.order[0]})`);
    firsts += 1;
  }
  ok(firsts === 12, "twelve deals checked");

  // a tie at the top: the two describe again, the rest vote between them
  const t = setup(6);
  t.act("p0", { a: "start", game: "undercover" });
  t.g("p0", "deal");
  for (const id of t.ids) t.g(id, "ready");
  t.g("p0", "force", { phase: "talk" });
  const civs = t.ids.filter((id) => st(t).roles[id] === "civ");
  const uc = t.ids.find((id) => st(t).roles[id] === "uc")!;
  const [a, b] = [uc, civs[0]];
  // three for each: everyone else splits, a and b vote for each other
  const others = t.ids.filter((id) => id !== a && id !== b);
  others.forEach((id, i) => t.g(id, "vote", { target: i % 2 ? a : b }));
  t.g(a, "vote", { target: b });
  t.g(b, "vote", { target: a });
  let v = t.view<V>("p0");
  ok(v.phase === "reveal" && v.tie && v.out === null, `three and three: a tie (${v.phase}, ${JSON.stringify(v.votes)})`);
  ok(v.pk.length === 2 && v.pk.includes(a) && v.pk.includes(b), `the tied two go to a run-off (${v.pk})`);
  t.g("p0", "next");
  v = t.view<V>("p0");
  ok(v.phase === "talk" && v.round === 1 && v.order.length === 2 && v.order.every((id) => id === a || id === b), `only the tied two describe, same round (${v.order}, round ${v.round})`);
  t.g(v.order[0], "desc", { text: "跑加赛" });
  t.g(v.order[0], "done", { speaker: 0, round: 1 });
  t.g(v.order[1], "done", { speaker: 1, round: 1 });
  v = t.view<V>("p0");
  ok(v.phase === "vote" && v.voters.length === 4 && !v.voters.includes(a) && !v.voters.includes(b), `the other four vote (${v.voters})`);
  ok(v.said.some((x) => x.round === 1 && x.pk), "the run-off's lines are kept, marked as a run-off");
  t.g(a, "vote", { target: b });
  ok(!t.view<V>("p0").voted.includes(a), "a player in the run-off doesn't vote");
  t.g(others[0], "vote", { target: others[1] });
  ok(!t.view<V>("p0").voted.includes(others[0]), "nobody outside the run-off can be voted for");
  for (const id of others) t.g(id, "vote", { target: a });
  v = t.view<V>("p0");
  ok(v.phase === "reveal" && v.out?.pid === a && v.pk.length === 0, `the run-off decides it (${v.out?.pid})`);

  // a run-off that ties again: nobody goes, and the next round is everyone's
  const t2 = setup(6);
  t2.act("p0", { a: "start", game: "undercover" });
  t2.g("p0", "deal");
  for (const id of t2.ids) t2.g(id, "ready");
  t2.g("p0", "force", { phase: "talk" });
  const [c, d] = t2.ids.filter((id) => st(t2).roles[id] === "civ");
  const rest2 = t2.ids.filter((id) => id !== c && id !== d);
  rest2.forEach((id, i) => t2.g(id, "vote", { target: i % 2 ? c : d }));
  t2.g(c, "vote", { target: d });
  t2.g(d, "vote", { target: c });
  t2.g("p0", "next");
  t2.g("p0", "force", { phase: "talk" });
  rest2.forEach((id, i) => t2.g(id, "vote", { target: i % 2 ? c : d }));
  let v2 = t2.view<V>("p0");
  ok(v2.phase === "reveal" && v2.tie && v2.out === null && v2.pk.length === 0, `two and two again: nobody out, no second run-off (${v2.phase}, ${v2.pk})`);
  t2.g("p0", "next");
  v2 = t2.view<V>("p0");
  ok(v2.phase === "talk" && v2.round === 2 && v2.order.length === 6, `round 2, everyone describes (${v2.round}, ${v2.order.length})`);

  // the blank voted out guesses the civilians' word: a miss, then the host counts a near miss
  const t3 = setup(7);
  t3.act("p0", { a: "start", game: "undercover" });
  t3.g("p0", "config", { uc: 1, blank: true });
  t3.g("p0", "deal");
  for (const id of t3.ids) t3.g(id, "ready");
  t3.g("p0", "force", { phase: "talk" });
  const blank = t3.ids.find((id) => st(t3).roles[id] === "blank")!;
  const word = civWord(t3);
  for (const id of t3.ids) t3.g(id, "vote", { target: id === blank ? t3.ids.find((x) => x !== blank)! : blank });
  let v3 = t3.view<V>("p0");
  ok(v3.phase === "guess" && v3.out?.pid === blank && v3.out.role === "blank", `the blank is out and gets a guess (${v3.phase})`);
  ok(t3.eng.d.timers.some((x) => x.key === "g:guess"), "the guess has a clock");
  t3.g(t3.ids.find((id) => id !== blank)!, "guess", { text: word.zh });
  ok(t3.view<V>("p0").phase === "guess", "only the blank can guess");
  t3.g(blank, "guess", { text: "完全不对的词" });
  v3 = t3.view<V>("p0");
  ok(v3.phase === "reveal" && v3.guess?.right === false && v3.winner === null, `a wrong guess: the game goes on (${v3.winner})`);
  t3.g("p0", "guessOk");
  v3 = t3.view<V>("p0");
  ok(v3.guess?.right === true && v3.winner === "blank", "the host counts it: the blank wins");
  const pensBefore = t3.pens().length;
  t3.g("p0", "next");
  t3.advance(PAY_MS);
  const pen = t3.pens().at(-1)!;
  ok(t3.pens().length === pensBefore + 1 && pen.who.length === 6 && !pen.who.includes(blank), `everyone but the blank drinks (${pen.who})`);

  // the exact word, in English, wins outright; the clock running out is a miss
  const t4 = setup(7);
  t4.act("p0", { a: "start", game: "undercover" });
  t4.g("p0", "config", { uc: 1, blank: true });
  t4.g("p0", "deal");
  for (const id of t4.ids) t4.g(id, "ready");
  t4.g("p0", "force", { phase: "talk" });
  const blank4 = t4.ids.find((id) => st(t4).roles[id] === "blank")!;
  const w4 = civWord(t4);
  for (const id of t4.ids) t4.g(id, "vote", { target: id === blank4 ? t4.ids.find((x) => x !== blank4)! : blank4 });
  t4.g(blank4, "guess", { text: ` ${w4.en.toUpperCase()}! ` });
  ok(t4.view<V>("p0").winner === "blank", `"${w4.en}" in capitals, with a mark: right`);
  const t5 = setup(7);
  t5.act("p0", { a: "start", game: "undercover" });
  t5.g("p0", "config", { uc: 1, blank: true });
  t5.g("p0", "deal");
  for (const id of t5.ids) t5.g(id, "ready");
  t5.g("p0", "force", { phase: "talk" });
  const blank5 = t5.ids.find((id) => st(t5).roles[id] === "blank")!;
  for (const id of t5.ids) t5.g(id, "vote", { target: id === blank5 ? t5.ids.find((x) => x !== blank5)! : blank5 });
  t5.advance(51_000);
  const v5 = t5.view<V>("p0");
  ok(v5.phase === "reveal" && v5.guess?.right === false && v5.guess.text === "", `no guess in time: a miss (${v5.phase})`);

  // 换一组词: before anyone speaks, up to three times; a tap arriving twice deals once
  const t6 = setup(5);
  t6.act("p0", { a: "start", game: "undercover" });
  t6.g("p0", "deal");
  const pairs = [JSON.stringify(civWord(t6))];
  t6.g("p1", "ready");
  t6.g("p2", "redeal", { n: 0 });
  ok(t6.view<V>("p0").redeals === 0, "only the host deals again");
  t6.g("p0", "redeal", { n: 0 });
  t6.g("p0", "redeal", { n: 0 });
  let v6 = t6.view<V>("p0");
  ok(v6.redeals === 1 && v6.ready.length === 0 && v6.phase === "word", `one fresh deal from a double tap, everyone looks again (${v6.redeals})`);
  pairs.push(JSON.stringify(civWord(t6)));
  t6.g("p0", "redeal", { n: 1 });
  pairs.push(JSON.stringify(civWord(t6)));
  t6.g("p0", "redeal", { n: 2 });
  pairs.push(JSON.stringify(civWord(t6)));
  t6.g("p0", "redeal", { n: 3 });
  v6 = t6.view<V>("p0");
  ok(v6.redeals === 3, `three at most (${v6.redeals})`);
  ok(new Set(pairs).size === 4, "each deal is a different pair");
  for (const id of t6.ids) t6.g(id, "ready");
  t6.g("p0", "redeal", { n: 3 });
  ok(t6.view<V>("p0").phase === "talk", "once the talk starts, no more fresh deals");

  // 忌爆字: a line with your own word in it isn't taken
  ok(saysWord("就是火锅啊", { zh: "火锅", en: "Hot pot" }) && saysWord("I love hot-pot", { zh: "火锅", en: "Hot pot" }) && saysWord("cats!", { zh: "猫", en: "Cat" }), "the word itself, in either language, gives it away");
  ok(!saysWord("scatter the seeds", { zh: "猫", en: "Cat" }) && !saysWord("红色的锅", { zh: "火锅", en: "Hot pot" }), "a word inside a longer one, or half the word, doesn't");
  ok(sameWord("hot pot", { zh: "火锅", en: "Hot pot" }) && sameWord("火锅。", { zh: "火锅", en: "Hot pot" }) && sameWord("Dumpling", { zh: "饺子", en: "Dumplings" }) && !sameWord("锅", { zh: "火锅", en: "Hot pot" }), "the blank's guess: spaces, marks and a plural don't matter, half the word does");
  const t7 = setup(5);
  t7.act("p0", { a: "start", game: "undercover" });
  t7.g("p0", "deal");
  for (const id of t7.ids) t7.g(id, "ready");
  let v7 = t7.view<V>("p0");
  const sp = v7.order[0];
  const mine = t7.view<V>(sp).myWord;
  t7.g(sp, "desc", { text: mine ? `我的是${mine.zh}` : "白板" });
  v7 = t7.view<V>("p0");
  ok(mine ? v7.desc[sp] === undefined : true, "a line with the speaker's own word isn't kept");
  t7.g(sp, "desc", { text: "很常见" });
  ok(t7.view<V>("p0").desc[sp] === "很常见", "a fair line is");

  // 忌跟描: a line someone already typed this game isn't taken either; the record keeps each round's votes
  const t8 = setup(5);
  t8.act("p0", { a: "start", game: "undercover" });
  t8.g("p0", "deal");
  for (const id of t8.ids) t8.g(id, "ready");
  let v8 = t8.view<V>("p0");
  t8.g(v8.order[0], "desc", { text: "嗯嗯啊啊" });
  t8.g(v8.order[0], "done", { speaker: 0, round: 1 });
  t8.g(v8.order[1], "desc", { text: "嗯嗯 啊啊！" });
  v8 = t8.view<V>("p0");
  ok(v8.desc[v8.order[1]] === undefined, "the same line again, give or take spaces and marks, isn't kept");
  t8.g(v8.order[1], "desc", { text: "啊啊嗯嗯" });
  ok(t8.view<V>("p0").desc[v8.order[1]] === "啊啊嗯嗯", "a new line is");
  t8.g("p0", "force", { phase: "talk" });
  for (const id of t8.ids) t8.g(id, "vote", { target: id === "p1" ? "p2" : "p1" });
  v8 = t8.view<V>("p0");
  const rec = v8.said.at(-1)!;
  ok(rec.round === 1 && rec.out === "p1" && Object.keys(rec.votes ?? {}).length === 5 && rec.desc[v8.order[0]] === "嗯嗯啊啊", `round 1 in the record: lines, five votes, p1 out (${JSON.stringify(rec)})`);
  if (!v8.winner) {
    t8.g("p0", "next");
    v8 = t8.view<V>("p0");
    const sp8 = v8.order[0];
    t8.g(sp8, "desc", { text: "嗯嗯啊啊" });
    ok(t8.view<V>("p0").desc[sp8] === undefined, "a line from an earlier round isn't taken again");
  }
});

/**
 * Runs a draw test and then hands back the random numbers it used: the tests after it draw the same
 * ones whatever the draw rules do (a bigger word list shuffles longer decks).
 */
function keepSeed(fn: () => void) {
  const keep = seed;
  try {
    fn();
  } finally {
    seed = keep;
  }
}

test("draw: word only for drawer, guess scoring, timeout penalty", () =>
  keepSeed(() => {
    const t = setup(3);
    t.act("p0", { a: "start", game: "draw" });
    t.g("p0", "pick", { d: 1 });
    const dv = t.view<Extract<GameView, { id: "draw" }>>("p0");
    const gv = t.view<Extract<GameView, { id: "draw" }>>("p1");
    ok(dv.word && !gv.word, "word only visible to drawer");
    ok(!JSON.stringify(t.eng.view("p1")).includes(dv.word!.zh), "guesser payload has no word");
    t.eng.stroke("p1", { o: "b", id: "s1", c: "#1f3f8e", w: 0.01, p: [0.1, 0.1] });
    ok(t.eng.flush().relay.length === 0, "only the drawer may draw");
    t.eng.stroke("p0", { o: "b", id: "s1", c: "#1f3f8e", w: 0.01, p: [0.1, 0.1] });
    let relay = t.eng.flush().relay;
    ok(relay.length === 1 && (relay[0].op as { c: string }).c === INK_COLORS[0], "drawer stroke relayed (an ink that isn't one of the plate's is white)");
    // the eraser: a stroke that takes ink off, as wide as the board allows
    t.eng.stroke("p0", { o: "b", id: "s2", c: INK_ERASER, w: 0.5, p: [0.2, 0.2, 0.3, 0.3] });
    relay = t.eng.flush().relay;
    const rub = relay[0]?.op as { c: string; w: number } | undefined;
    ok(rub?.c === INK_ERASER && rub.w === 0.06, `the eraser's stroke goes through, no wider than the widest brush (${JSON.stringify(rub)})`);
    ok(INK_COLORS.length === 7 && INK_NAMES.length === INK_COLORS.length, "every ink has a name for a screen reader");
    // a page opened before the inks changed still draws in its own red and pink
    for (const c of INK_BEFORE) {
      t.eng.stroke("p0", { o: "b", id: `old${c}`, c, w: 0.02, p: [0.4, 0.4] });
      ok((t.eng.flush().relay[0]?.op as { c: string } | undefined)?.c === c, `the old ${c} is still ink`);
    }
    t.g("p1", "guess", { text: "not it" });
    t.g("p1", "guess", { text: dv.word!.en.toUpperCase() });
    const after = t.view<Extract<GameView, { id: "draw" }>>("p2");
    ok(after.solved.includes("p1") && after.scores.p1 > 0 && after.scores.p0 > 0, "correct guess scores both");
    ok(after.guesses.some((x) => x.ok && x.text === ""), "correct guess text hidden");
    t.g("p0", "next");
    ok(t.view<Extract<GameView, { id: "draw" }>>("p0").phase === "draw", "cannot skip mid-round");
    t.advance(81_000);
    ok(t.view<Extract<GameView, { id: "draw" }>>("p0").phase === "result", "round times out");
    t.g("p0", "next");
    ok(t.view<Extract<GameView, { id: "draw" }>>("p0").drawer === "p1", "next drawer");
    t.g("p1", "pick", { d: 2 });
    t.advance(81_000);
    t.advance(2000);
    ok(t.pens().some((p) => p.who.includes("p1")), "nobody guessed: drawer drinks");
  }),
);

test("draw: guesses as people type them: Traditional characters, a or the, a plural; every answer fits the box", () =>
  keepSeed(() => {
    const word = (zh: string) => DRAW_WORDS.find((w) => w.zh === zh)!;
    const right: [string, string][] = [
      ["汽车", "汽车"],
      ["汽车", "汽車"],
      ["雨伞", "雨傘"],
      ["暧昧", "曖昧"],
      ["钟表", "Clock!"],
      ["钟表", "a clock"],
      ["钟表", "the clocks"],
      ["汽车", "cars"],
      ["筷子", "chopstick"],
      ["眼镜", "glass"],
      ["蝴蝶", "butterflies"],
      ["钥匙", "keys"],
      ["感冒", "A cold"],
      ["感冒", "the cold"],
      ["感冒", "cold"],
      ["深夜emo", "深夜 EMO"],
      ["深夜emo", "late night blues"],
      ["熬夜", "all nighter"],
      ["月光族", "Living paycheck to paycheck"],
      ["猫", "ＣＡＴ"],
    ];
    for (const [zh, guess] of right) ok(drawMatches(guess, word(zh)), `${zh} / ${word(zh).en}: "${guess}" is right`);
    const wrong: [string, string][] = [
      ["汽车", "车"],
      ["钟表", "clo"],
      ["钟表", "the"],
      ["汽车", "a"],
      ["猫", "cats and dogs"],
      ["帽子", "hates"],
      ["电视", "tvs"],
      ["感冒", "a"],
      ["汽车", ""],
    ];
    for (const [zh, guess] of wrong) ok(!drawMatches(guess, word(zh)), `${zh} / ${word(zh).en}: "${guess}" is not`);
    const long = DRAW_WORDS.filter((w) => w.en.length > DRAW_GUESS_MAX || [...w.zh].length > DRAW_GUESS_MAX);
    ok(!long.length, `every answer fits in a guess (${long.map((w) => w.en).join(", ") || "all do"})`);

    // the longest answer, typed in full, through the room
    const t = setup(3);
    t.act("p0", { a: "start", game: "draw" });
    t.g("p0", "pick", { d: 3 });
    (t.eng.d.game!.s as { word: number }).word = DRAW_WORDS.findIndex((w) => w.zh === "月光族");
    t.g("p1", "guess", { text: "Living paycheck to paycheck" });
    t.g("p2", "guess", { text: "月光族" });
    const v = t.view<Extract<GameView, { id: "draw" }>>("p0");
    ok(v.solved.join() === "p1,p2" && v.phase === "result", "the longest English answer counts in full, and the round is over");
  }),
);

test("draw: the hint: in English each word's blanks, and hyphens; in Chinese the characters, and any letters", () =>
  keepSeed(() => {
    const t = setup(3);
    t.act("p0", { a: "start", game: "draw" });
    t.g("p0", "pick", { d: 3 });
    const s = t.eng.d.game!.s as { word: number };
    const hintOf = (zh: string) => {
      s.word = DRAW_WORDS.findIndex((w) => w.zh === zh);
      return t.view<Extract<GameView, { id: "draw" }>>("p1").hint!;
    };
    const pay = hintOf("月光族");
    ok(pay.en === "______ ________ __ ________" && pay.zh === 3, `four words of blanks (${pay.en})`);
    ok(hintOf("熬夜").en === "___-_______", "a hyphen shows as it is");
    // on the phone: a wide break between words, never one inside a word
    const shown = hintBlanks(pay.en);
    ok(shown.split(" ").length === 4 && !/ /.test(shown), `the phone's hint keeps the four words apart (${JSON.stringify(shown)})`);
    ok(shown.split(" ").every((w) => /^_(?: _)*$/.test(w)), "and each word's blanks together");
    ok(hintSay(pay.en) === "4 words: 6, 8, 2 and 8 letters" && hintSay("___") === "3 letters", `what a screen reader says (${hintSay(pay.en)})`);
    ok(hintSay(hintOf("熬夜").en) === "10 letters", "a hyphenated word is one word");
    // in Chinese: how many characters, and the letters as letters (深夜emo is not five characters)
    ok(pay.latin === 0 && hintZh(pay) === "3 个字", `月光族: three characters (${hintZh(pay)})`);
    const emo = hintOf("深夜emo");
    ok(emo.zh === 2 && emo.latin === 3 && hintZh(emo) === "2 个字加 3 个字母", `深夜emo: two characters and three letters (${hintZh(emo)})`);
    ok(hintZh({ zh: 5 }) === "5 个字", "from a rooms server that doesn't count the letters yet: characters only");
  }),
);

test("draw: more of the hint goes up as the round runs down: the kind halfway, a character and letters near the end", () =>
  keepSeed(() => {
    type V = Extract<GameView, { id: "draw" }>;
    const t = setup(3);
    t.act("p0", { a: "start", game: "draw" });
    const s = t.eng.d.game!.s as { word: number; choices: number[]; reveal: { zh: number | null; en: number[] } };
    const at = (zh: string) => DRAW_WORDS.findIndex((w) => w.zh === zh);
    // what's chosen to show, when the word is picked: one character of two, no character of one;
    // two letters of a long English word, one of a short one, none of two
    s.choices = [at("雨伞"), at("猫"), at("电视")];
    t.g("p0", "pick", { k: 0 });
    ok(s.reveal.zh !== null && s.reveal.en.length === 2, `雨伞 / Umbrella: a character and two letters (${JSON.stringify(s.reveal)})`);
    s.reveal = { zh: 1, en: [0, 4] };
    let h = t.view<V>("p1").hint!;
    ok(h.step === 0 && !h.kind && !h.zhShown && h.en === "________", `at first only how long it is (${JSON.stringify(h)})`);
    t.advance(DRAW_ROUND_MS / 2 + 50);
    h = t.view<V>("p1").hint!;
    ok(h.step === 1 && h.kind?.zh === "东西" && h.kind.en === "A thing" && h.en === "U_______" && !h.zhShown, `halfway: the kind and a letter (${JSON.stringify(h)})`);
    t.advance(DRAW_ROUND_MS / 4);
    h = t.view<V>("p1").hint!;
    ok(h.step === 2 && h.zhShown === "_伞" && h.en === "U___e___", `a quarter to go: a character and another letter (${JSON.stringify(h)})`);
    ok(hintSay(h.en) === "8 letters; letter 1 is U, letter 5 is e" && hintZhShown(h.zhShown!) === "_ 伞" && hintZhSay(h.zhShown!) === "2 个字，第 2 个是伞", "on the phones, and to a screen reader");
    ok(t.view<V>("p1").word === null, "the word itself stays hidden");
    t.advance(DRAW_ROUND_MS / 4);
    const end = t.view<V>("p1");
    ok(end.phase === "result" && end.word?.zh === "雨伞" && end.hint?.step === 0, "time's up: the word goes up");
    // a word of one character, with three letters: no character, one letter, and only for the last quarter
    t.g("p0", "next");
    t.g("p1", "pick", { k: 0 });
    s.word = at("猫");
    s.reveal = { zh: null, en: [1] };
    t.advance(DRAW_ROUND_MS / 2 + 50);
    h = t.view<V>("p2").hint!;
    ok(h.kind?.zh === "动物" && h.en === "___", `猫 halfway: the kind, no letter yet (${JSON.stringify(h)})`);
    t.advance(DRAW_ROUND_MS / 4);
    h = t.view<V>("p2").hint!;
    ok(h.en === "_a_" && h.zhShown === null, `猫 at the end: a letter, and no character (${JSON.stringify(h)})`);
    // the drawer gives up before halfway: no hint goes up after the round
    t.g("p1", "giveup");
    t.g("p1", "next");
    t.g("p2", "pick", { k: 0 });
    t.g("p2", "giveup");
    t.advance(DRAW_ROUND_MS);
    ok(t.view<V>("p0").hint?.step === 0, "a round over early shows no more of the hint");
  }),
);

test("draw: from halfway, pieces to tap: they make the answer, and only the ones still guessing get them", () =>
  keepSeed(() => {
    type V = Extract<GameView, { id: "draw" }>;
    // every word there is: the pieces hold the answer, however often a character comes in it, among others
    const dice = { int: (n: number) => Math.floor(host.rand() * n), shuffle: <T>(a: T[]) => a.map((x) => ({ x, k: host.rand() })).sort((p, q) => p.k - q.k).map((p) => p.x) };
    const bad: string[] = [];
    for (const w of DRAW_WORDS) {
      const b = bankOf(w, dice);
      for (const [pieces, n, answer] of [
        [b.zh, b.zhN, w.zh],
        [b.en, b.enN, w.en],
      ] as const) {
        const mine = pieces === b.zh ? [...answer].filter((c) => /[\p{L}\p{N}]/u.test(c)) : enPieces(answer);
        const left = [...pieces];
        const has = mine.every((p) => left.includes(p) && left.splice(left.indexOf(p), 1));
        if (!has || mine.length !== n || pieces.length < n + 4 || pieces.length > 16 || !drawMatches(mine.join(""), w)) bad.push(`${answer} ${pieces.join("|")}`);
      }
    }
    ok(!bad.length, `the pieces of all ${DRAW_WORDS.length} words make the word, and tapped in order they're a right guess (${bad.slice(0, 3).join("; ")})`);
    const t = setup(4);
    t.act("p0", { a: "start", game: "draw" });
    t.g("p0", "pick", { k: 1 });
    ok(!t.view<V>("p1").bank, "none at first");
    t.g("p2", "guess", { text: t.view<V>("p0").word!.zh });
    t.advance(DRAW_ROUND_MS / 2 + 5);
    const [d, g, done] = ["p0", "p1", "p2"].map((id) => t.view<V>(id));
    ok(!!g.bank && !d.bank && !done.bank, "from halfway the ones still guessing have them; the drawer and whoever got it don't");
    ok(done.word?.zh === d.word!.zh && !g.word, "whoever got it sees the word; the others don't");
    t.act("p3", { a: "watch", on: true });
    ok(!t.view<V>("p3").bank, "nor does a seat that only watches");
  }));

test("draw: a guess that's nearly right says so, to the one who typed it and to the drawer only", () =>
  keepSeed(() => {
    type V = Extract<GameView, { id: "draw" }>;
    const w = (zh: string) => DRAW_WORDS.find((x) => x.zh === zh)!;
    const near: [string, string][] = [
      ["鲸鱼", "鲨鱼"],
      ["熊猫", "猫"],
      ["飞机", "plane"],
      ["遛狗", "dog"],
      ["大象", "elefant"],
      ["月光族", "paychecks"],
      ["熬夜", "allnighters"],
    ];
    for (const [zh, guess] of near) ok(drawNear(guess, w(zh)), `${zh} / ${w(zh).en}: "${guess}" is nearly right`);
    const far: [string, string][] = [
      ["杯子", "帽子"],
      ["汽车", "cat"],
      ["遛狗", "the"],
      ["鲸鱼", "狗"],
      ["太阳", "moon"],
    ];
    for (const [zh, guess] of far) ok(!drawNear(guess, w(zh)), `${zh} / ${w(zh).en}: "${guess}" is not`);
    const t = setup(3);
    t.act("p0", { a: "start", game: "draw" });
    t.g("p0", "pick", { k: 0 });
    const s = t.eng.d.game!.s as { word: number };
    s.word = DRAW_WORDS.indexOf(w("鲸鱼"));
    t.g("p1", "guess", { text: "鲨鱼" });
    t.g("p2", "guess", { text: "狗" });
    const mine = t.view<V>("p1").guesses;
    const theirs = t.view<V>("p2").guesses;
    const drawers = t.view<V>("p0").guesses;
    ok(mine[0].near === true && drawers[0].near === true && theirs[0].near === undefined, "鲨鱼: p1 and the drawer see it's close, p2 doesn't");
    ok(!mine[1].near && !drawers[1].near && !theirs[1].near, "狗: not close");
    // counted as right by the drawer, it's right (and no longer only close)
    t.g("p0", "accept", { text: "鲨鱼" });
    ok(t.view<V>("p1").solved.includes("p1") && t.view<V>("p1").guesses.every((x) => !x.near || x.pid !== "p1"), "the drawer counts it: p1 got it");
  }),
);

test("draw: a lap: everyone draws once, then the podium, the awards and the lap's rounds; then another lap", () =>
  keepSeed(() => {
    type V = Extract<GameView, { id: "draw" }>;
    const t = setup(3);
    t.act("p0", { a: "start", game: "draw" });
    const s = t.eng.d.game!.s as { word: number };
    const word = () => DRAW_WORDS[s.word];
    // p0 draws 鲸鱼: p1 gets it first, after 5 seconds; p2 is close twice, then gets it
    t.g("p0", "pick", { k: 0 });
    s.word = DRAW_WORDS.findIndex((w) => w.zh === "鲸鱼");
    t.advance(5000);
    t.g("p2", "guess", { text: "鲨鱼" });
    t.g("p2", "guess", { text: "鱼" });
    t.g("p1", "guess", { text: "鲸鱼" });
    t.g("p2", "guess", { text: "whale" });
    let v = t.view<V>("p0");
    ok(v.phase === "result" && v.upnext === "p1" && v.drew?.join() === "p0" && v.lap === 1, `after p0's round, p1 is up next (${v.upnext})`);
    t.g("p0", "next");
    // p1 draws: nobody gets it
    t.g("p1", "pick", { k: 0 });
    t.g("p1", "giveup");
    t.advance(2000);
    ok(t.view<V>("p1").upnext === "p2", "then p2");
    t.g("p1", "next");
    // p2 draws: p1 gets it first after 2 seconds, then p0
    t.g("p2", "pick", { k: 0 });
    t.advance(2000);
    t.g("p1", "guess", { text: word().zh });
    t.g("p0", "guess", { text: word().en });
    v = t.view<V>("p2");
    ok(v.phase === "result" && v.upnext === null, "the lap's last round: nobody up next");
    t.g("p2", "next");
    v = t.view<V>("p1");
    ok(v.phase === "final" && v.rounds?.map((r) => r.drawer).join() === "p0,p1,p2" && v.rounds[0].word.zh === "鲸鱼" && v.rounds[0].solved.join() === "p1,p2", "the lap's end, with its three rounds");
    const award = (id: string) => v.awards?.find((a) => a.id === id);
    ok(award("artist")?.pid === "p0" && award("artist")?.n === 2, `神笔马良: p0 (two got theirs, as many as p2's, and p0 sits first) ${JSON.stringify(award("artist"))}`);
    ok(award("eye")?.pid === "p1" && award("eye")?.n === 2, "火眼金睛: p1, first twice");
    ok(award("fast")?.pid === "p1" && award("fast")?.n === 2, `闪电手: p1, in 2 seconds (${JSON.stringify(award("fast"))})`);
    ok(award("close")?.pid === "p2" && award("close")?.n === 2, "差一点先生: p2, close twice");
    ok(award("abstract")?.pid === "p1" && !!award("abstract")?.word, "抽象派大师: p1, whose drawing nobody got");
    ok(t.view<V>("p0").awards?.length === 5 && t.view<V>("p2").rounds?.length === 3, "every phone sees them");
    // only the host starts another lap, from the one after whoever drew last; the scores carry on
    const scores = JSON.stringify(v.scores);
    t.g("p1", "again");
    ok(t.view<V>("p1").phase === "final", "only the host starts another lap");
    t.g("p0", "again");
    v = t.view<V>("p1");
    ok(v.phase === "pick" && v.drawer === "p0" && v.lap === 2 && !v.drew?.length && JSON.stringify(v.scores) === scores && v.rounds === null && v.awards === null, "another lap, from p0, the scores carried on");
  }),
);

test("draw: a drawer who leaves: no penalty for anyone else, the word goes up, the turn goes on round the table", () =>
  keepSeed(() => {
    type V = Extract<GameView, { id: "draw" }>;
    const t = setup(4);
    t.act("p0", { a: "start", game: "draw" });
    // p0 and p1 draw a round each (nobody gets it), so p2 is drawing when they leave
    for (const d of ["p0", "p1"]) {
      t.g(d, "pick", { d: 1 });
      t.g(d, "giveup");
      t.advance(2000);
      t.g(d, "next");
    }
    ok(t.view<V>("p0").drawer === "p2", "p2 draws the third round");
    t.g("p2", "pick", { d: 1 });
    t.eng.stroke("p2", { o: "b", id: "s1", c: "#1f3f8e", w: 0.01, p: [0.1, 0.1] });
    t.eng.flush();
    const pens = t.pens().length;
    t.act("p2", { a: "leave" });
    let v = t.view<V>("p1");
    ok(v.phase === "result" && v.left === "p2" && !!v.word && !v.solved.length, "the round is over: the word goes up and says who left");
    ok(v.drawer === "p3", `the next one round the table is up (${v.drawer})`);
    t.advance(82_000);
    ok(t.pens().length === pens, "nobody drinks for it, and the round's clock is gone");
    ok(t.eng.d.strokes.length === 1, "the drawing stays up with the word");
    t.g("p1", "next");
    ok(t.view<V>("p1").phase === "result", "only p3 or the host moves on");
    t.g("p3", "next");
    v = t.view<V>("p1");
    ok(v.phase === "pick" && v.drawer === "p3" && v.left === null && v.round === 4, "p3 picks next, not p0 again");
    ok(t.eng.d.strokes.length === 0, "a clean board");

    // the drawer leaves while choosing a word: the turn would pass on round the table, but everyone
    // else has drawn this lap, so it's the lap's end; then another lap, from p0
    t.act("p3", { a: "leave" });
    v = t.view<V>("p0");
    ok(v.phase === "final", `everyone still here has drawn: the lap's end (${v.phase}, ${v.drawer})`);
    t.g("p0", "again");
    v = t.view<V>("p0");
    ok(v.phase === "pick" && v.drawer === "p0" && v.round === 5 && v.lap === 2, `another lap, from p0 (${v.drawer}, round ${v.round})`);

    // a round ends as usual, then its drawer leaves before moving on: straight to the next one's pick
    t.g("p0", "pick", { d: 1 });
    t.g("p1", "guess", { text: DRAW_WORDS[(t.eng.d.game!.s as { word: number }).word].zh });
    v = t.view<V>("p1");
    ok(v.phase === "result" && v.solved.join() === "p1", "p1 got it: the round is over");
    t.act("p0", { a: "leave" });
    v = t.view<V>("p1");
    ok(v.phase === "pick" && v.drawer === "p1" && v.round === 6 && v.left === null, `on to the next drawer's pick (${v.phase}, ${v.drawer})`);
    ok(t.pens().length === pens, "still nobody drinks for anyone who left");

    // a guesser leaves and everyone still guessing has it: the round is done
    const u = setup(4);
    u.act("p0", { a: "start", game: "draw" });
    u.g("p0", "pick", { d: 1 });
    const zh = DRAW_WORDS[(u.eng.d.game!.s as { word: number }).word].zh;
    u.g("p1", "guess", { text: zh });
    u.g("p2", "guess", { text: zh });
    ok(u.view<V>("p0").phase === "draw", "p3 is still guessing");
    u.act("p3", { a: "leave" });
    ok(u.view<V>("p0").phase === "result", "p3 left: the two still here both got it, the round is over");
    ok(!u.pens().length, "no penalty: they got it");

    // the drawer sits out to watch mid-round: the same as leaving
    const w = setup(3);
    w.act("p0", { a: "start", game: "draw" });
    w.g("p0", "pick", { d: 1 });
    w.act("p0", { a: "watch", on: true });
    const wv = w.view<V>("p1");
    ok(wv.phase === "result" && wv.left === "p0" && wv.drawer === "p1", "the drawer who sits out to watch ends the round, and p1 is next");

    // a table saved before this change (no seat order kept) still moves on
    const o = setup(3);
    o.act("p0", { a: "start", game: "draw" });
    const os = o.eng.d.game!.s as { order?: string[]; left?: string | null };
    delete os.order;
    delete os.left;
    o.g("p0", "pick", { d: 1 });
    o.act("p0", { a: "leave" });
    const ov = o.view<V>("p1");
    ok(ov.phase === "result" && ov.left === "p0" && o.eng.d.game !== null && ["p1", "p2"].includes(ov.drawer), "an older saved table: no crash, someone still here is next");
  }),
);

test("draw: the drawer taps a guess that's close enough, and it counts; a round is a minute", () => {
  // (the random numbers this test uses are handed back afterwards: the games tested after it, drama's
  // casting for one, deal exactly what they dealt before it was added)
  const keep = seed;
  try {
    closeEnough();
  } finally {
    seed = keep;
  }
});

function closeEnough() {
  type V = Extract<GameView, { id: "draw" }>;
  const t = setup(4);
  t.act("p0", { a: "start", game: "draw" });
  t.g("p0", "pick", { d: 2 });
  const s = t.eng.d.game!.s as { word: number };
  s.word = DRAW_WORDS.findIndex((w) => w.zh === "钟表");
  ok(Math.round((t.view<V>("p0").endsAt - clock) / 1000) === 60, `a round is a minute (${Math.round((t.view<V>("p0").endsAt - clock) / 1000)} s)`);
  t.g("p1", "guess", { text: "时钟" });
  t.g("p2", "guess", { text: "闹钟" });
  t.g("p3", "guess", { text: "时钟！" });
  t.g("p2", "guess", { text: "时钟" });
  let v = t.view<V>("p1");
  ok(!v.solved.length && v.guesses.filter((x) => x.text.startsWith("时钟")).length === 3, "时钟 is not 钟表 by itself");
  ok(v.guesses.map((x) => x.n).join() === "1,2,3,4", `each guess has its own number, for the screens to tell them apart (${v.guesses.map((x) => x.n).join()})`);
  // nobody but the drawer can count a guess: not a guesser, not the host who isn't drawing
  t.g("p1", "accept", { text: "时钟" });
  ok(!t.view<V>("p1").solved.length, "a guesser can't count their own guess");
  t.g("p0", "accept", { text: "猫" });
  ok(!t.view<V>("p1").solved.length, "only a guess someone typed can be counted");
  const before = t.events.filter((e) => e.k === "fx" && e.fx === "correct").length;
  t.g("p0", "accept", { text: "时钟" });
  v = t.view<V>("p1");
  ok(v.solved.join() === "p1,p3,p2", `everyone who typed it got it, in the order they typed it (${v.solved.join()})`);
  ok(v.scores.p1 === 4 && v.scores.p3 === 2 && v.scores.p2 === 2 && v.scores.p0 === 4, `scored as right guesses (${JSON.stringify(v.scores)})`);
  ok(!v.guesses.some((x) => x.text.includes("时钟")), "the counted guess no longer shows to anyone");
  ok(v.guesses.filter((x) => x.ok).length === 3 && v.guesses.some((x) => x.pid === "p2" && x.text === "闹钟"), `one 'got it' each, and the other guesses stay (${JSON.stringify(v.guesses)})`);
  ok(v.guesses.map((x) => `${x.n}${x.ok ? "ok" : ""}`).join() === "1ok,2,3ok,4ok", `a guess counted as right keeps its number (${v.guesses.map((x) => `${x.n}${x.ok ? "ok" : ""}`).join()})`);
  ok(t.events.filter((e) => e.k === "fx" && e.fx === "correct").length - before === 3, "the room hears each one");
  ok(v.phase === "result" && !t.pens().length, "all three have it: the round is over, nobody drinks");

  // counted once, typed again by someone else: right straight away
  const u = setup(3);
  u.act("p0", { a: "start", game: "draw" });
  u.g("p0", "pick", { d: 1 });
  (u.eng.d.game!.s as { word: number }).word = DRAW_WORDS.findIndex((w) => w.zh === "飞机");
  u.g("p1", "guess", { text: "plane" });
  u.g("p0", "accept", { text: "plane" });
  ok(u.view<V>("p0").solved.join() === "p1" && u.view<V>("p0").phase === "draw", "plane counts for 飞机 / Airplane");
  u.g("p2", "guess", { text: "Planes" });
  ok(u.view<V>("p0").solved.join() === "p1,p2" && u.view<V>("p0").phase === "result", "and Planes, typed after, is right without a tap");
  u.g("p0", "accept", { text: "plane" });
  ok(u.view<V>("p0").solved.length === 2, "nothing to count once the round is over");
  u.g("p0", "next");
  u.g("p1", "pick", { d: 1 });
  (u.eng.d.game!.s as { word: number }).word = DRAW_WORDS.findIndex((w) => w.zh === "飞机");
  u.g("p2", "guess", { text: "plane" });
  ok(!u.view<V>("p0").solved.length, "a new round starts with nothing counted");
  // the numbers go on from round to round, and past 40 guesses the list keeps the last 40, numbered
  ok(u.view<V>("p0").guesses[0].n === 3, `the new round's first guess is the game's third (${u.view<V>("p0").guesses[0].n})`);
  for (let i = 0; i < 45; i++) u.g("p2", "guess", { text: `猜${i}` });
  const ns = u.view<V>("p0").guesses.map((x) => x.n ?? 0);
  ok(ns.length === 40 && ns[0] === 9 && ns[39] === 48 && ns.every((n, i) => !i || n === ns[i - 1] + 1), `the last 40, each with its number (${ns[0]}..${ns[39]}, ${ns.length})`);
}

test("draw: the drawer picks one of three words, one of each difficulty, and can ask for three others once", () => {
  // (hands back the random numbers it uses, as the tests around it do)
  const keep = seed;
  try {
    threeWords();
  } finally {
    seed = keep;
  }
});

function threeWords() {
  type V = Extract<GameView, { id: "draw" }>;
  const t = setup(3);
  t.act("p0", { a: "start", game: "draw" });
  let v = t.view<V>("p0");
  ok(v.phase === "pick" && v.choices?.map((c) => c.d).join() === "1,2,3", `the drawer sees three words, easy, medium and hard (${JSON.stringify(v.choices)})`);
  ok(t.view<V>("p1").choices === null && t.view<V>("p2").choices === null, "nobody else sees them");
  const first = v.choices!.map((c) => c.zh);
  // someone else can't choose; a choice out of range is nothing
  t.g("p1", "pick", { k: 0 });
  t.g("p0", "pick", { k: 7 });
  ok(t.view<V>("p0").phase === "pick", "only the drawer chooses, and only one of the three");
  // three others, once
  t.g("p0", "reroll");
  v = t.view<V>("p0");
  const second = v.choices!.map((c) => c.zh);
  ok(v.rerolled && second.every((w) => !first.includes(w)) && v.choices!.map((c) => c.d).join() === "1,2,3", `three other words, one of each difficulty (${first} -> ${second})`);
  t.g("p0", "reroll");
  ok(t.view<V>("p0").choices!.map((c) => c.zh).join() === second.join(), "and only once a turn");
  t.g("p0", "pick", { k: 2 });
  v = t.view<V>("p0");
  ok(v.phase === "draw" && v.d === 3 && v.word?.zh === second[2] && v.choices === null, `the hard one it is (${v.word?.zh}), worth 3`);
  ok(t.view<V>("p1").word === null && t.view<V>("p1").hint !== null, "the others get the hint, not the word");
  // the words not chosen go back under their decks: they come round again, much later
  const st = t.eng.d.game!.s as { decks: Record<number, number[]> };
  ok([1, 2, 3].every((d) => DRAW_WORDS[st.decks[d][0]]?.d === d) && DRAW_WORDS[st.decks[1][0]].zh === second[0] && DRAW_WORDS[st.decks[2][0]].zh === second[1], "the two not chosen went back to the bottom of their decks");
  // next round: the next drawer, three new words, and a new chance for three others
  t.g("p0", "giveup");
  t.advance(2000);
  t.g("p0", "next");
  v = t.view<V>("p1");
  ok(v.phase === "pick" && v.drawer === "p1" && v.choices?.length === 3 && !v.rerolled && t.view<V>("p0").choices === null, "the next drawer gets three words of their own");
  // the host, for a drawer who's away, takes any of the three, unseen
  t.g("p0", "pick", { any: true });
  v = t.view<V>("p1");
  ok(v.phase === "draw" && v.drawer === "p1" && v.word !== null, `the host picked one for p1 (${v.word?.zh})`);
  // a phone from before the three words picks a difficulty: it gets that one of the three
  t.g("p1", "giveup");
  t.advance(2000);
  t.g("p1", "next");
  const dealt = t.view<V>("p2").choices!;
  t.g("p2", "pick", { d: 2 });
  ok(t.view<V>("p2").word?.zh === dealt[1].zh, "picking a difficulty takes the word of that difficulty");
  // the drawer leaves while choosing: the next one gets three fresh words
  t.g("p2", "giveup");
  t.advance(2000);
  t.g("p2", "next");
  ok(t.view<V>("p0").phase === "final", "all three have drawn: the lap's end");
  t.g("p0", "again");
  const was = t.view<V>("p0").choices!.map((c) => c.zh);
  t.act("p0", { a: "leave" });
  v = t.view<V>("p1");
  ok(v.phase === "pick" && v.drawer === "p1" && v.choices?.length === 3 && v.choices.every((c) => !was.includes(c.zh)), "a drawer who leaves while choosing: the next one gets three words of their own");
}

test("draw: nobody left to guess: the round ends, and the drawer doesn't drink for it", () => {
  // (hands back the random numbers it uses, as the test above does)
  const keep = seed;
  try {
    nobodyLeft();
  } finally {
    seed = keep;
  }
});

function nobodyLeft() {
  type V = Extract<GameView, { id: "draw" }>;
  // two at the table, and the one guessing leaves mid-round
  const t = setup(2);
  t.act("p0", { a: "start", game: "draw" });
  t.g("p0", "pick", { d: 2 });
  t.act("p1", { a: "leave" });
  let v = t.view<V>("p0");
  ok(v.phase === "result" && v.alone && !!v.word && !v.solved.length && v.left === null, "the round is over at once: the word goes up, and it says nobody was left to guess");
  t.advance(DRAW_ROUND_MS + 1000);
  t.advance(2000);
  ok(!t.pens().length, "nobody drinks for it, then or when the minute would have run out");
  t.g("p0", "next");
  ok(t.view<V>("p0").phase === "final", "p0 has drawn and nobody else is here: the lap's end");
  t.g("p0", "again");
  v = t.view<V>("p0");
  ok(v.phase === "pick" && v.drawer === "p0" && !v.alone, "a new round, without the last one's 'nobody left'");
  // drawing with nobody to guess: the minute runs out, or the drawer ends it, and nobody drinks
  t.g("p0", "pick", { d: 1 });
  t.advance(DRAW_ROUND_MS + 1000);
  t.advance(2000);
  v = t.view<V>("p0");
  ok(v.phase === "result" && v.alone && !t.pens().length, "the minute runs out: no penalty");
  t.g("p0", "next");
  t.g("p0", "again");
  t.g("p0", "pick", { d: 1 });
  t.g("p0", "giveup");
  t.advance(2000);
  ok(t.view<V>("p0").alone && !t.pens().length, "the drawer ends it: no penalty");

  // three at the table: one guesser leaves, one is still guessing, so the round goes on; nobody
  // gets it in the minute, and the drawer drinks as ever
  const u = setup(3);
  u.act("p0", { a: "start", game: "draw" });
  u.g("p0", "pick", { d: 1 });
  u.act("p2", { a: "leave" });
  ok(u.view<V>("p0").phase === "draw", "p1 is still guessing");
  u.advance(DRAW_ROUND_MS + 1000);
  u.advance(2000);
  const uv = u.view<V>("p0");
  ok(uv.phase === "result" && !uv.alone && u.pens().some((p) => p.who.includes("p0")), "nobody got it: the drawer drinks");

  // the one guessing sits out to watch: the same as leaving
  const w = setup(2);
  w.act("p0", { a: "start", game: "draw" });
  w.g("p0", "pick", { d: 1 });
  w.act("p1", { a: "watch", on: true });
  w.advance(DRAW_ROUND_MS + 2000);
  ok(w.view<V>("p0").alone && !w.pens().length, "a guesser who sits out to watch leaves nobody to guess: no penalty");
}

test("king: private tokens, crown, called numbers", () => {
  type V = Extract<GameView, { id: "king" }>;
  const t = setup(5);
  t.act("p0", { a: "start", game: "king" });
  const v = (id = "p0") => t.view<V>(id);
  ok(v("p1").myToken === null, "token hidden before pulling");
  ok(v().slips === 6, "one slip more than there are players");
  for (const id of t.ids) {
    t.g(id, "pull", { slot: 3 });
    ok(v(id).myToken !== null, `${id} sees own token`);
  }
  const slots = Object.values(v().slots!);
  ok(new Set(slots).size === 5 && slots.every((s) => s >= 0 && s < 6), `everyone wanted slip 3: each got one of their own (${slots.join()})`);
  ok(!JSON.stringify(t.eng.view("p1")).includes('"tokens"') && !JSON.stringify(t.eng.view("p1")).includes('"spare"'), "neither the tokens nor the slip nobody took goes out");
  const mine = t.ids.map((id) => v(id).myToken);
  const left = [1, 2, 3, 4, 5].filter((n) => !mine.includes(n));
  ok(mine.filter((x) => x === "K").length === 1 && left.length === 1, "one king, four numbers, one number left in the cup");
  ok(v().king === null, "nobody's king until everyone has looked");
  for (const id of t.ids) t.g(id, "ready");
  const king = v().king!;
  ok(v().phase === "crown" && !!king && v(king).myToken === "K", "king revealed");
  ok(v().at === clock, "every screen has the time to play the crowning from");

  // the three orders: the king's (and the host's, should the king wander off), nobody else's
  const other = t.ids.find((id) => id !== king && id !== "p0")!;
  ok(v(king).offer?.length === 3 && v("p0").offer?.length === 3 && v(other).offer === null, "three orders, on the king's phone");
  ok(new Set(v(king).offer!.map((o) => o.id)).size === 3 && v(king).offer!.some((o) => o.people === 1) && v(king).offer!.some((o) => o.people > 1), "no two alike, one for a single number, one for more");
  const first = v(king).offer!.map((o) => o.id).join();
  t.g(king, "reroll");
  ok(v(king).offer!.length === 3 && v(king).offer!.map((o) => o.id).join() !== first, "three more when none will do");
  t.g(other, "reroll");
  t.g(other, "issue", { id: v(king).offer![0].id, nums: [1] });
  ok(v().phase === "crown", "nobody but the king (or the host) gives an order");

  const pick = v(king).offer!.find((o) => o.people === 2) ?? v(king).offer!.find((o) => o.people === 1)!;
  const want = [left[0], mine.find((x) => typeof x === "number") as number].slice(0, pick.people);
  t.g(king, "issue", { id: pick.id, nums: want.map(() => want[0]) });
  if (pick.people > 1) ok(v().phase === "crown", "the same number twice is no order");
  t.g(king, "issue", { id: pick.id, nums: [...want, 5].slice(0, pick.people + 1) });
  t.g(king, "issue", { id: pick.id, nums: want.map(() => 9) });
  t.g(king, "issue", { id: "nope", nums: want });
  ok(v().phase === "crown", "too many numbers, one that isn't there, or an order that wasn't offered: nothing");
  t.g(king, "issue", { id: pick.id, nums: want });
  const c = v().cmd!;
  ok(v().phase === "command" && c.nums.join() === want.join() && !c.text.zh.includes("{") && c.raw!.zh.includes("{a}"), `the order goes out with its numbers (${c.text.zh})`);
  ok(v().called!.length === want.length && v().called![0].id === king && v().called![0].n === left[0], "the slip nobody took is the king's own number: called by himself");
  ok(v().offer === null, "nothing more to choose");
  t.g(king, "refuse", { target: other === v().called![1]?.id ? t.ids.find((id) => id !== king && id !== other)! : other });
  ok(!t.pens().length, "whoever wasn't called can't refuse");
  t.g(king, "refuse");
  ok(t.pens().slice(-1)[0]?.who.includes(king), "a king who called himself and won't: he drinks");
  t.g(king, "next");
  ok(v().phase === "deal" && v().round === 2 && v().last === king && v().myToken === null, "new round dealt");
});

test("king: what the phones here have heard on other nights comes last", () => {
  type V = Extract<GameView, { id: "king" }>;
  const t = setup(6);
  t.act("p0", { a: "start", game: "king" });
  const v = (id = "p0") => t.view<V>(id);
  // (no night of its own in July)
  clock = Date.parse("2027-07-01T20:00:00-07:00");
  const orders = KING_COMMANDS.filter((c) => !c.season && c.heat <= 2);
  const pool = orders.map((c) => c.id);
  // (one in five is new to them; another game's turns are only a few at one heat: one in two of those)
  const fresh = new Set(orders.filter((c, i) => i % (c.play ? 2 : 5) === 0).map((c) => c.id));
  const half = pool.filter((id) => !fresh.has(id));
  t.g("p2", "met", { ids: [...half.slice(0, half.length / 2), "no-such-order", 7, null] });
  t.g("p3", "met", { ids: half.slice(half.length / 2 - 3) });
  t.g("p4", "met", { ids: "ki-lips" });
  for (const id of t.ids) t.g(id, "pull");
  for (const id of t.ids) t.g(id, "ready");
  const king = v().king!;
  const seen: string[] = [];
  for (let k = 0; k < 8; k++) {
    seen.push(...v(king).offer!.map((o) => o.id));
    t.g(king, "reroll");
  }
  // (one left to the reels is another one every time: nobody has heard it)
  const told = seen.filter((id) => !KING_COMMANDS.find((c) => c.id === id)!.fate);
  ok(seen.length === 24 && new Set(told).size === told.length && told.every((id) => fresh.has(id)), `eight times three, all of them new to everybody here (${told.filter((id) => !fresh.has(id)).join()})`);
  ok(!JSON.stringify(t.eng.view("p1")).includes('"met"'), "and nobody's told what the others have heard");
  t.g(king, "issue", { id: v(king).offer![0].id, nums: [1, 2, 3].slice(0, v(king).offer![0].people) });
  ok(!!v("p1").cmd?.id && pool.includes(v("p1").cmd!.id!), "the order says which one it is, so every phone can remember it");
});

test("king: a dance for an order, on the big screen or on the king's phone", () => {
  type V = Extract<GameView, { id: "king" }>;
  const t = setup(8);
  t.act("p0", { a: "start", game: "king" });
  const v = (id = "p0") => t.view<V>(id);
  const round = () => {
    for (const id of t.ids) t.g(id, "pull");
    for (const id of t.ids) t.g(id, "ready");
    return v().king!;
  };
  let king = round();
  const [other, third] = t.ids.filter((id) => id !== king && id !== "p0");
  for (const bad of [{ dance: "song-nobody-knows", nums: [2] }, { dance: "song-gee", nums: [] }, { dance: "song-gee", nums: [2, 2] }, { dance: "song-gee", nums: [2, 99] }, { dance: 7, nums: [2] }]) t.g(king, "issue", bad);
  t.g(other, "issue", { dance: "song-gee", nums: [2] });
  ok(v().phase === "crown", "a dance there isn't, nobody called, a number twice or one that isn't there, or not the king: no order");
  t.g(king, "issue", { dance: "song-gangnam-style", nums: [2, 3, 4, 5, 6, 7, 8] });
  const c = v().cmd!;
  ok(v().phase === "command" && c.dance === "song-gangnam-style" && c.nums.join() === "2,3,4,5,6,7" && c.id === "dn-song-gangnam-style" && c.text.zh === "2、3、4、5、6、7号一起跳《江南Style》。", `one to six may be called to a dance (${c.text.zh})`);
  ok(v().called!.length === 6 && v().dance === null, "all six found, and nobody dances till the king says so");
  t.g(other, "dance", { go: true });
  ok(v().dance === null, "not for anyone else to start");
  clock += 9000;
  t.g(king, "dance", { go: true, tv: true });
  const on = v(other).dance!;
  ok(on.at === clock && on.by === king && on.tv === true && !on.quick && on.say === undefined, "开跳: every screen hears it's on, and where");
  // the big screen says how it goes: about this dance, forward only
  const tells = (say: unknown, at = on.at, x = "dance") => t.eng.screenAct("tvscreen01", { x, at, say });
  ok(tells("learn") && !tells("learn") && !tells("dance", on.at - 1) && !tells("party") && !tells("dance", on.at, "next") && v().dance!.say === "learn", "the TV says they're learning, once");
  t.g(third, "dance", { off: true });
  t.g(third, "dance", { skip: true });
  ok(!v().dance!.off && !v().dance!.skip, "nobody but the king (or the host) stops it or hurries it");
  t.g(king, "dance", { skip: true });
  ok(v().dance!.skip === true && tells("dance") && v().dance!.say === "dance", "on with the music");
  t.g(king, "dance", { go: true });
  ok(v().dance!.at === on.at, "it's on already: no second one over it");
  ok(tells("over") && !tells("learn") && v().dance!.say === "over", "danced, and that's that");
  clock += 5000;
  t.g(king, "dance", { go: true, tv: true, quick: true });
  ok(v().dance!.at === clock && v().dance!.quick === true && v().dance!.say === undefined, "once more, straight to the music");
  t.g(king, "dance", { off: true });
  ok(v().dance!.off === true && !tells("dance", clock), "enough: it's off");
  t.g(king, "next");
  ok(v().phase === "deal" && v().dance === null && v().cmd === null, "the next round has none of it");

  // no big screen: the king's phone is the stage, and everyone's called
  king = round();
  t.g(king, "issue", { dance: "song-hai-cao-wu", all: true });
  ok(v().cmd!.all === true && v().cmd!.nums.length === 8 && v().called!.length === 8 && v().called!.some((x) => x.id === king) && !/[0-9{]/.test(v().cmd!.text.zh), `everyone, the king too (${v().cmd!.text.zh})`);
  t.g(king, "dance", { go: true });
  const at = v().dance!.at;
  const sub = t.ids.find((id) => id !== king && id !== "p0")!;
  t.g(sub, "dance", { at, say: "over" });
  ok(v().dance!.say === undefined, "only the phone it's on says how it goes");
  t.g(king, "dance", { at, say: "learn" });
  ok(v().dance!.say === "learn", "and it does");
  t.g(sub, "refuse");
  ok(v().refused.join() === sub && t.pens().slice(-1)[0]?.who.includes(sub), "anyone may sit it out, at the usual price");
  // the ones it was picked from: an offered dance is an order like any other
  let got = false;
  for (let k = 0; k < 60 && !got; k++) {
    t.g("p0", "redeal");
    const boss = round();
    const o = v(boss).offer!.find((x) => x.dance);
    if (!o) continue;
    got = true;
    ok(o.id === `dn-${o.dance}` && o.toy === "dance", `offered among the three: ${o.text.zh}`);
    t.g(boss, "issue", { id: o.id, nums: [1, 2, 3].slice(0, o.people) });
    ok(v().cmd!.dance === o.dance && v().cmd!.nums.length === (o.all ? 8 : o.people), "and given as it stands, it's danced too");
  }
  ok(got, "a dance turns up among the three soon enough");
});

test("king: a turn of 你画我猜 or 猜歌名 inside the king's round, and what losing it costs", () => {
  type V = Extract<GameView, { id: "king" }>;
  type D = Extract<GameView, { id: "draw" }>;
  type N = Extract<GameView, { id: "tune" }>;
  const t = setup(6);
  t.act("p0", { a: "start", game: "king" });
  const v = (id = "p0") => t.view<V>(id);
  const d = (id = "p0") => v(id).play!.v as D;
  const n = (id = "p0") => v(id).play!.v as N;
  const inside = <X>() => (t.eng.d.game!.s as { play: { s: X } }).play.s;
  const clocks = () => t.eng.d.timers.filter((x) => x.key.startsWith("g:p:")).map((x) => x.key);
  const pays = () => t.pens().filter((p) => !p.quiet).length;
  const round = () => {
    if (v().phase !== "deal") t.g("p0", "next");
    for (const id of t.ids) if (v().inRound.includes(id)) t.g(id, "pull");
    for (const id of t.ids) if (v().inRound.includes(id)) t.g(id, "ready");
    return v().king!;
  };
  const holds = (id: string) => v(id).myToken as number;
  const into = (id: string, x: string, rest: Record<string, unknown> = {}) => t.g(id, "in", { g: { x, ...rest } });

  /* ———— a drawing ———— */
  let king = round();
  let [a, b, c] = t.ids.filter((id) => id !== king && id !== "p0");
  for (const bad of [{ show: { game: "draw", way: "feet" }, nums: [1] }, { show: { game: "poker" }, nums: [1] }, { show: { game: "tune", rec: "nobody" }, nums: [1] }, { show: { game: "draw", way: "plain" }, nums: [] }, { show: { game: "draw", way: "plain" }, all: true }]) t.g(king, "issue", bad);
  t.g(a, "issue", { show: { game: "draw", way: "plain" }, nums: [1] });
  ok(v().phase === "crown", "a show there isn't, nobody called, or not the king: no order");
  t.g(king, "issue", { show: { game: "draw", way: "eyes" }, nums: [holds(a)] });
  ok(v().cmd!.play?.game === "draw" && v().cmd!.play?.pay === 1 && v().cmd!.id === "pd-own-eyes" && v().cmd!.toy === "draw" && v().cmd!.text.zh === `${holds(a)}号闭着眼睛画一幅，全桌来猜。没人猜中，${holds(a)}号喝一口。`, `the king's own order (${v().cmd!.text.zh})`);
  t.g(a, "play", { go: true });
  ok(!v().play, "not for the one who draws to start");
  t.g(king, "play", { go: true });
  ok(v().play?.game === "draw" && v().play!.who.length === 6 && d().once === true && d().phase === "pick" && d().drawer === a, "开画: 你画我猜 is on every screen, whoever was called draws");
  ok(d(a).choices?.length === 3 && !d(king).choices && !(t.eng.view("tvscreen01").game as V).play!.v!.hasOwnProperty("bank") && !((t.eng.view("tvscreen01").game as V).play!.v as D).choices, "three words, on the drawer's own phone and no other screen");
  t.eng.stroke(a, { o: "b", id: "s0", c: "#1f3f8e", w: 0.01, p: [0.1, 0.1] });
  ok(!t.eng.d.strokes.length, "no ink before a word");
  const word = d(a).choices![1];
  into(b, "pick", { k: 1 });
  ok(d().phase === "pick", "nobody else picks it");
  into(a, "pick", { k: 1 });
  t.eng.stroke(b, { o: "b", id: "s1", c: "#1f3f8e", w: 0.01, p: [0.1, 0.1] });
  t.eng.stroke(a, { o: "b", id: "s2", c: "#1f3f8e", w: 0.01, p: [0.1, 0.1] });
  ok(d().phase === "draw" && d(a).word?.zh === word.zh && !d(b).word && !d(king).word && t.eng.d.strokes.length === 1, "only the drawer sees it, and only the drawer draws");
  t.g(a, "guess", { text: word.zh });
  ok(!d().solved.length, "the king's own game has no guesses: a move goes into the other one, or nowhere");
  into(b, "guess", { text: word.zh });
  ok(d().solved.join() === b && d(b).word?.zh === word.zh && !d(c).word, "a right guess is right there too");
  t.advance(31_000);
  ok(d().hint!.step >= 1 && clocks().includes("g:p:draw"), "its hints come, by its own clock");
  for (const id of t.ids) if (id !== a && id !== b) into(id, "guess", { text: word.en });
  ok(d().phase === "result" && !v().play!.over, "everybody has it: the word's out");
  into(c, "next");
  ok(!v().play!.over, "someone who only guessed doesn't end the look at it");
  into(a, "next");
  ok(v().play!.v === null && v().play!.over!.win[0] === b && v().play!.over!.win.length === 5 && !v().play!.over!.lose.length && v().play!.over!.word!.zh === word.zh, "and back to the court: who got it, the first one first, and what it was");
  ok(!clocks().length && t.eng.d.strokes.length === 1, "its clocks are off; the drawing stays, for the court to look at");
  const before = pays();
  t.advance(8000);
  ok(pays() === before, "somebody got it: nobody pays");
  // once more, and nobody gets it
  t.g(king, "play", { go: true });
  ok(!v().play!.over && d().phase === "pick" && !t.eng.d.strokes.length && !d(a).choices!.some((x) => x.zh === word.zh), "once more, on a clean board, with other words");
  into(king, "pick", { any: true });
  ok(d().phase === "draw", "the king picks for one who's looking elsewhere");
  t.advance(61_000);
  ok(d().phase === "result" && pays() === before && clocks().join() === "g:p:back", "time's up; what it costs is for the court to say");
  t.advance(12_000);
  ok(v().play!.v === null && v().play!.over!.lose.join() === a && !v().play!.over!.win.length, "back by itself: that's on the one who drew it");
  t.advance(3000);
  ok(pays() === before + 1 && t.pens().slice(-1)[0].who.join() === a && t.pens().slice(-1)[0].kind === "sip", "and it costs a sip");
  t.g(king, "next");
  ok(v().phase === "deal" && !v().play && !t.eng.d.strokes.length, "the next round has none of it");

  // two called: only the second may guess
  king = round();
  [a, b, c] = t.ids.filter((id) => id !== king && id !== "p0");
  t.g(king, "issue", { show: { game: "draw", way: "plain" }, nums: [holds(b), holds(a)] });
  ok(v().cmd!.play?.only === true && new RegExp(`^${holds(b)}号画，只许${holds(a)}号猜`).test(v().cmd!.text.zh), `two called (${v().cmd!.text.zh})`);
  t.g(king, "play", { go: true });
  ok(v().play!.who.join() === [b, a].join() && d().drawer === b, "the first one draws, only the second is in it");
  into(b, "pick", { k: 0 });
  const secret = d(b).word!;
  into(c, "guess", { text: secret.zh });
  ok(!d().solved.length && !d(c).word, "the others look on");
  into(b, "giveup");
  into(king, "next");
  ok(v().play!.over!.lose.join() === [b, a].join(), "missed: it's on them both");
  t.advance(3000);
  ok(t.pens().slice(-1)[0].who.length === 2, "and they both pay");
  // stopped, and one who leaves
  t.g(king, "play", { go: true });
  t.g(a, "play", { off: true });
  ok(!v().play!.over, "not for just anyone to stop");
  t.g(king, "play", { off: true });
  let count = pays();
  ok(v().play!.over!.off === true && !clocks().length, "called off");
  t.advance(5000);
  ok(pays() === count, "and it doesn't count");
  t.g(king, "play", { go: true });
  into(b, "pick", { k: 0 });
  t.act(b, { a: "leave" });
  ok(v().play!.over!.off === true && !clocks().length && v().phase === "command", "the drawer goes home: over, and it doesn't count");
  t.ids.splice(t.ids.indexOf(b), 1);

  /* ———— a race for songs ———— */
  king = round();
  [a, b, c] = t.ids.filter((id) => id !== king && id !== "p0");
  if (!c) c = "p0";
  t.g(king, "issue", { show: { game: "tune", rec: "ktv" }, nums: [holds(a), holds(b)] });
  ok(v().cmd!.play?.pay === 2 && v().cmd!.id === "pt-own-ktv" && /抢歌名，三首定胜负，输的喝两口。$/.test(v().cmd!.text.zh), `a race (${v().cmd!.text.zh})`);
  t.g(king, "play", { go: true });
  ok(v().play?.game === "tune" && n().phase === "listen" && n().total === 3 && !n().quiz && n().pool === "#ktv" && !!n().audio && n().once === true, "开抢: three songs off the record he picked, and buzzers");
  const song = () => inside<{ song: { id: number } }>().song.id;
  const heard = [song()];
  t.advance(4000);
  into(c, "buzz");
  ok(n().phase === "listen", "the others only listen");
  into(a, "buzz");
  ok(n().phase === "answer" && n().buzzer === a && n(a).choices?.length === 4, "a racer hits it, and has four titles");
  into(a, "answer", { choice: n(a).choices!.find((x) => x.id !== song())!.id });
  ok(n().phase === "listen" && n().locked.join() === a && t.pens().slice(-1)[0].who.join() === a && t.pens().slice(-1)[0].quiet === true, "wrong: out of this song, and a quiet sip, as in its own game");
  into(b, "buzz");
  into(b, "answer", { choice: song() });
  ok(n().phase === "reveal" && n().correct === b && n().scores[b] > 0, "right: a point");
  t.advance(7100);
  ok(n().phase === "listen" && n().round === 2, "the next one comes by itself, a little sooner than there");
  heard.push(song());
  t.advance(33_000);
  ok(n().phase === "reveal" && n().correct === null, "nobody knew the second");
  into(king, "go");
  heard.push(song());
  ok(n().round === 3, "the king moves it on");
  t.advance(3000);
  into(b, "buzz");
  into(b, "answer", { choice: song() });
  count = pays();
  t.advance(7100);
  ok(v().play!.v === null && v().play!.over!.win.join() === b && v().play!.over!.lose.join() === a && !clocks().length, "three songs: back to the court, with who won and who lost");
  ok(pays() === count, "no podium's stamp from there");
  t.advance(3000);
  ok(pays() === count + 1 && t.pens().slice(-1)[0].who.join() === a && t.pens().slice(-1)[0].kind === "two", "what it costs is the order's: two");
  ok(!Object.keys(t.eng.d.play?.won ?? {}).length, "and it's nobody's win for tonight's record");
  // one of the two won't: there's no race
  t.g(a, "refuse");
  t.g(king, "play", { go: true });
  ok(!!v().play!.over, "one of two won't: nothing to race");

  // alone: two of three
  king = round();
  [a, b] = t.ids.filter((id) => id !== king && id !== "p0");
  t.g(king, "issue", { show: { game: "tune", rec: "hits" }, nums: [holds(a)] });
  t.g(king, "play", { go: true });
  ok(n().quiz && n(a).choices?.length === 4 && v().play!.who.join() === a, "one alone has the four titles from the start");
  for (let k = 0; k < 3; k++) {
    ok(!heard.includes(song()), "a song nobody has had tonight");
    heard.push(song());
    t.advance(3000);
    into(a, "answer", { choice: k === 1 ? n(a).choices!.find((x) => x.id !== song())!.id : song() });
    into(king, "go");
  }
  ok(v().play!.over!.win.join() === a && !v().play!.over!.lose.length, "two of three: through");

  // everyone: whoever got none pays
  king = round();
  t.g(king, "issue", { show: { game: "tune", rec: "hits" }, all: true });
  ok(v().cmd!.all === true && v().cmd!.play?.pay === 1 && !/[0-9{]/.test(v().cmd!.text.zh), `everyone (${v().cmd!.text.zh})`);
  t.g(king, "play", { go: true });
  ok(v().play!.who.length === t.ids.length, "the king too");
  for (let k = 0; k < 3; k++) {
    t.advance(3000);
    into(t.ids[k % 2], "buzz");
    into(t.ids[k % 2], "answer", { choice: song() });
    into(king, "go");
  }
  ok(v().play!.over!.win.join() === t.ids.slice(0, 2).join() && v().play!.over!.lose.join() === t.ids.slice(2).join(), "two of them got some, the rest none");
  // the king goes home in the middle of one: a new deal, and nothing of it left
  t.g(king, "play", { go: true });
  if (king !== "p0") {
    t.act(king, { a: "leave" });
    t.ids.splice(t.ids.indexOf(king), 1);
    ok(v().phase === "deal" && !v().play && !clocks().length, "the king goes home: dealt again, its clocks off");
  }

  // a table that reads English races to songs it knows
  for (const id of t.ids) t.g(id, "met", { ids: [], zh: false });
  let raced = false;
  let drew = false;
  for (let k = 0; k < 200 && !(raced && drew); k++) {
    king = round();
    const o = v(king).offer!.find((x) => x.play && (x.play.game === "draw" ? !drew : !raced));
    if (!o) continue;
    ok(o.toy === o.play!.game && o.id.startsWith(o.play!.game === "draw" ? "pd-" : "pt-"), `offered among the three: ${o.text.zh}`);
    t.g(king, "issue", { id: o.id, nums: [1, 2, 3].slice(0, o.people) });
    ok(v().cmd!.play?.game === o.play!.game && v().cmd!.nums.length === (o.all ? v().count : o.people), "given as it stands");
    t.g(king, "play", { go: true });
    if (!v().play) continue; // (two numbers, one of them the slip nobody took and one whose holder has left: both the king's)
    if (o.play!.game === "draw") drew = true;
    else {
      raced = true;
      ok(/(-en|^#(en|throwback|xmas-en|nye-en))/.test(n().pool), `a record they know: ${n().pool}`);
    }
  }
  ok(raced && drew, "both turn up among the three soon enough");
});

test("king: whoever's called may refuse, or toss the crown for it", () => {
  type V = Extract<GameView, { id: "king" }>;
  let won = 0;
  let lost = 0;
  for (let k = 0; k < 24; k++) {
    const t = setup(4);
    t.act("p0", { a: "start", game: "king" });
    const v = (id = "p0") => t.view<V>(id);
    for (const id of t.ids) t.g(id, "pull");
    for (const id of t.ids) t.g(id, "ready");
    const king = v().king!;
    const nums = t.ids.map((id) => v(id).myToken).filter((x): x is number => typeof x === "number");
    t.g(king, "issue", { own: "  站起来 转一圈  ", nums: nums.slice(0, 2) });
    ok(v().cmd?.own === true && v().cmd!.text.zh === `${nums[0]}号、${nums[1]}号：站起来 转一圈`, `the king's own words (${v().cmd?.text.zh})`);
    const [a, b] = v().called!.map((c) => c.id);
    ok(a !== king && b !== king, "both called are subjects");
    if (k === 0) {
      const mute = setup(3);
      mute.act("p0", { a: "start", game: "king" });
      mute.g("p0", "force");
      const m = () => mute.view<V>("p0");
      mute.g(m().king!, "issue", { own: "", nums: [2] });
      ok(m().phase === "command" && m().cmd!.text.zh === "2号，听国王的。" && m().cmd!.text.en === "No. 2, do as the king says.", "nothing typed: he says it out loud");
    }
    t.g(b, "refuse");
    ok(t.pens().length === 1 && t.pens()[0].who.join() === b && t.pens()[0].kind === "sip", "one takes the penalty herself");
    t.g(b, "revolt");
    ok(v().revolt === null, "and can't revolt on top of it");
    t.g(a, "revolt");
    const r = v().revolt!;
    ok(r.who === a && t.pens().length === 1, "the other revolts: the crown is in the air, no stamp yet");
    t.g(a, "revolt");
    t.advance(KING_TOSS_MS + 50);
    ok(t.pens().length === 2 && t.pens()[1].who.join() === (r.wins ? king : a) && t.pens()[1].kind === "two", `down it comes: ${r.wins ? "the king" : "the rebel"} drinks two`);
    if (r.wins) won++;
    else lost++;
  }
  ok(won >= 4 && lost >= 4, `a fair toss (${won} won, ${lost} lost)`);
});

test("king: dealt again, started without someone, and the crown goes round", () => {
  type V = Extract<GameView, { id: "king" }>;
  const t = setup(5);
  t.act("p0", { a: "start", game: "king" });
  const v = (id = "p0") => t.view<V>(id);
  t.g("p1", "pull", { slot: 2 });
  const hand = v().deal;
  t.g("p0", "redeal");
  ok(v().round === 1 && v().deal === hand! + 1 && !v("p1").pulled && !Object.keys(v().slots!).length, "dealt again: the same round, a new hand, everyone pulls again");
  // two are slow: the host starts, and they still learn their numbers
  for (const id of ["p0", "p1", "p2"]) {
    t.g(id, "pull");
    t.g(id, "ready");
  }
  t.g("p1", "force");
  ok(v().phase === "deal", "only the host starts without someone");
  t.g("p0", "force");
  ok(v().phase === "crown" && ["p3", "p4"].every((id) => v(id).pulled && v(id).myToken !== null), "started: whoever hadn't pulled was handed one and can look at it");
  ok(new Set(Object.values(v().slots!)).size === 5, "one slip each");

  // the heat: a mild table gets mild orders only; the king sets it once crowned
  const king = v().king!;
  t.g(king, "heat", { n: 1 });
  ok(v().heat === 1 && v(king).offer!.every((o) => o.heat === 1), "mild: three mild orders at once");
  t.g(king, "heat", { n: 3 });
  // (a dance and a piece of another game are for any table, so they say they're mild)
  ok(v().heat === 3 && v(king).offer!.every((o) => o.heat >= 2 || o.dance || o.play), "extra hot: nothing mild");
  t.g(t.ids.find((id) => id !== king && id !== "p0")!, "heat", { n: 1 });
  t.g(king, "heat", { n: 7 });
  ok(v().heat === 3, "not for anyone else to change, and only three heats");

  // over an evening everyone wears it, and nobody all the time
  const crowns: Record<string, number> = {};
  const seen = new Set<string>();
  let repeats = 0;
  for (let k = 0; k < 60; k++) {
    const kg = v().king!;
    crowns[kg] = (crowns[kg] ?? 0) + 1;
    if (v().last === kg) repeats++;
    const o = v(kg).offer!;
    ok(o.length === 3, "always three to choose from");
    const c = o[0];
    // (天意's few may come back sooner: data/king.ts, `lately`)
    if (k < 20 && !c.fate && seen.has(c.id)) ok(false, `not again so soon: ${c.id}`);
    seen.add(c.id);
    t.g(kg, "issue", { id: c.id, nums: [1, 2, 3].slice(0, c.people) });
    // (a dance may be for the whole table)
    const called = c.all ? v().count : c.people;
    ok(v().called!.length === called && v().cmd!.nums.length === called, "everyone called is found");
    t.g(kg, "next");
    for (const id of t.ids) {
      t.g(id, "pull");
      t.g(id, "ready");
    }
  }
  const each = t.ids.map((id) => crowns[id] ?? 0);
  ok(Math.min(...each) >= 7 && Math.max(...each) <= 17, `sixty rounds, five people: ${each.join(" ")}`);
  ok(repeats > 0, "and yet it can be the same one twice running");

  // the king leaves: a new hand for the rest; someone called leaves: only gone from the list
  const kg = v().king!;
  t.act(kg, { a: "leave" });
  const here = t.ids.filter((id) => id !== kg);
  const at = here[0];
  ok(v(at).phase === "deal" && v(at).inRound.length === 4 && v(at).king === null, "the king left: dealt again to four");

  // someone goes home with a number in hand: nobody else's moves, and called, it's the king's
  for (const id of here) {
    t.g(id, "pull");
    t.g(id, "ready");
  }
  const lord = v(at).king!;
  const held = here.filter((id) => id !== lord).sort((a, b) => (v(a).myToken as number) - (v(b).myToken as number));
  const [gone, one, two] = held.map((id) => ({ id, n: v(id).myToken as number }));
  t.act(gone.id, { a: "leave" });
  ok(v(lord).inRound.length === 3 && v(lord).count === Math.max(two.n, v(lord).count) && v(one.id).myToken === one.n, "someone goes home: every number is still there to be called");
  t.g(lord, "issue", { own: "站起来", nums: [gone.n, one.n, two.n] });
  ok(v(lord).called!.map((c) => c.id).join() === [lord, one.id, two.id].join(), "a number left behind is the king's own");
  // one of the called goes home too: the others stay with their numbers
  t.act(one.id, { a: "leave" });
  ok(v(lord).cmd!.nums.length === 3 && v(lord).called!.map((c) => `${c.n}${c.id}`).join() === [`${gone.n}${lord}`, `${two.n}${two.id}`].join(), "someone called goes home: whoever's left keeps their own number");
});

test("king: a game saved by the version before goes on", () => {
  type V = Extract<GameView, { id: "king" }>;
  const t = setup(4);
  t.act("p0", { a: "start", game: "king" });
  const game = t.eng.d.game!;
  game.s = { phase: "crown", round: 3, tokens: { p0: 1, p1: "K", p2: 3, p3: 2 }, pulled: ["p2", "p0", "p1", "p3"], ready: ["p0", "p1", "p2", "p3"], king: "p1", cmd: null, stepped: {}, refused: [], deck: [4, 2] };
  const v = (id = "p0") => t.view<V>(id);
  ok(v("p1").myToken === "K" && v().round === 3 && v().slips === 5, "the hand is read as it was");
  t.g("p1", "command");
  ok(v().phase === "command" && !!v().cmd && v().called!.length === v().cmd!.nums.length, "and the old button still gives an order");
  t.g("p1", "next");
  ok(v().phase === "deal" && v().round === 4, "then a new hand");
  game.s = { phase: "command", round: 1, tokens: { p0: 1, p1: "K", p2: 3, p3: 2 }, pulled: ["p0", "p1", "p2", "p3"], ready: [], king: "p1", cmd: { c: 3, nums: [1, 2] }, stepped: { 1: "p0" }, refused: [], deck: [] };
  ok(!!v().cmd?.text.zh && v().called!.map((c) => c.id).join() === "p0,p3", "an order given before the update still names its people");
});
// (those dealt many hands; the tests after them were written with the dice standing here)
seed = 906_974_505;

ucTest("prompts: never + likely", () => {
  const t = setup(4);
  t.act("p0", { a: "start", game: "prompts" });
  // (none of the cards that name somebody: they sit it out, and who that is changes with the cards there are)
  const plain = (m: "never" | "likely") => PROMPT_CARDS[m].map((_, i) => i).filter((i) => !hasWho(PROMPT_CARDS[m][i]));
  Object.assign(t.eng.d.game!.s as object, { piles: { never: plain("never"), likely: plain("likely") } });
  t.g("p0", "draw");
  t.g("p0", "ans", { yes: true });
  t.g("p1", "ans", { yes: false });
  ok(t.view<Extract<GameView, { id: "prompts" }>>("p2").result === null, "answers hidden until all in");
  t.g("p2", "ans", { yes: true });
  t.g("p3", "ans", { yes: false });
  const r = t.view<Extract<GameView, { id: "prompts" }>>("p1").result!;
  ok(r.yes?.length === 2, "reveal shows who did it");
  t.advance(2000);
  ok(t.pens().some((p) => p.who.length === 2), "both drink");
  t.g("p0", "mode", { mode: "likely" });
  t.g("p1", "draw");
  t.g("p0", "draw");
  for (const id of t.ids) t.g(id, "vote", { target: id === "p3" ? "p2" : "p3" });
  const r2 = t.view<Extract<GameView, { id: "prompts" }>>("p1").result!;
  ok(r2.top?.[0] === "p3", "most voted is top");
});

ucTest("prompts: 点名卡 name someone at the table, who sits the card out", () => {
  type PV = Extract<GameView, { id: "prompts" }>;
  for (const m of ["never", "likely"] as const) {
    const named = PROMPT_CARDS[m].filter((c) => hasWho(c));
    ok(named.length >= 15, `${m}: ${named.length} 点名卡`);
    ok(named.every((c) => c.zh.split("{who}").length === 2 && c.en.split("{who}").length === 2), `${m}: each names exactly one player, in both languages`);
  }
  ok(fillWho("被{who}放过鸽子", "Ann", "zh") === "被 Ann 放过鸽子" && fillWho("被{who}放过鸽子", "小明", "zh") === "被小明放过鸽子" && fillWho("{who}最有可能", "Ann", "zh") === "Ann 最有可能", "a Latin name gets spaces in Chinese, a Chinese one doesn't");
  ok(pickWho(["a", "b"], "a") === "b" && pickWho(["a"], "a") === "a" && pickWho([], null) === null, "pickWho: not the one named last time, if anyone else will do");

  const whoNever = PROMPT_CARDS.never.findIndex((c) => hasWho(c));
  const plainNever = PROMPT_CARDS.never.findIndex((c, i) => i > 0 && !hasWho(c) && c.cat === PROMPT_CARDS.never[whoNever].cat);
  const whoLikely = PROMPT_CARDS.likely.findIndex((c) => hasWho(c));
  // two players: a 点名卡 waits in the pile; the plain card under it is dealt
  const two = setup(2);
  const v2 = () => two.view<PV>("p0");
  two.act("p0", { a: "start", game: "prompts" });
  const st2 = two.eng.d.game!.s as Record<string, unknown>;
  Object.assign(st2, { packs: [PROMPT_CARDS.never[whoNever].cat], piles: { never: [plainNever, whoNever] } });
  two.g("p0", "draw");
  ok(v2().card?.zh === PROMPT_CARDS.never[plainNever].zh && v2().who === null, "two players: no 点名卡");

  const t = setup(4);
  const v = (pid = "p0") => t.view<PV>(pid);
  t.act("p0", { a: "start", game: "prompts" });
  const st = t.eng.d.game!.s as Record<string, unknown>;
  Object.assign(st, { packs: [...PROMPT_CATS.map((k) => k.id)], piles: { never: [whoNever], likely: [whoLikely] } });
  t.g(v().reader, "draw");
  const named = v().who!;
  ok(!!named && t.ids.includes(named) && v().card?.zh.includes("{who}"), "the card names a player");
  t.g(named, "ans", { yes: true });
  ok(!v().answered.includes(named), "the named player doesn't answer");
  const rest = t.ids.filter((id) => id !== named);
  for (const id of rest) t.g(id, "ans", { yes: true });
  const r = v().result!;
  ok(v().phase === "reveal" && r.yes?.length === 3 && !r.yes.includes(named) && "all" in r && r.all === true, "everyone else answering reveals it; all of them have: 全员沦陷");
  t.g("p0", "next");
  ok(v().who === null, "the next card names nobody yet");
  t.g("p0", "mode", { mode: "likely" });
  t.g(v().reader, "draw");
  const named2 = v().who!;
  ok(!!named2 && named2 !== named, "谁最有可能 names someone too, not the same player twice running");
  const voter = t.ids.find((id) => id !== named2)!;
  t.g(voter, "vote", { target: named2 });
  ok(!v().answered.includes(voter), "nobody can vote for the named player");
  t.g(named2, "vote", { target: voter });
  ok(v().answered.includes(named2), "the named player votes like anyone");
});

ucTest("prompts on one phone: the table, what a card comes to, undo, and what's dealt when", () => {
  const { lay, turn, tap, pay, fit, slip, tear, swap, again, TITLES_EVERY } = promptsTable;
  type House = Parameters<typeof turn>[1];
  const ids = ["a", "b", "c", "d"];
  const house: House = { packs: PROMPT_MILD, fingers: 0, twists: false, players: ids };
  const all = (m: "never" | "likely") => PROMPT_CARDS[m].map((_, i) => i).filter((i) => !PROMPT_CARDS[m][i].off);
  const plain = (m: "never" | "likely") => all(m).filter((i) => !hasWho(PROMPT_CARDS[m][i]));
  const fresh = (h: House = house, piles = { never: plain("never"), likely: plain("likely") }) => lay("never", h, { never: [...piles.never], likely: [...piles.likely] }, { never: [], likely: [] });

  const t0 = fresh();
  ok(t0.up.kind === "cover" && t0.n === 0 && t0.next.kind === "card" && !!t0.next.card, "a new night: the cover up, the first card under it");
  const t1 = turn(t0, house);
  ok(t1.up === t0.next && t1.n === 1 && t1.next.key === t1.up.key + 1 && t0.up.kind === "cover", "the card under it comes up, another is dealt, and the old table is left as it was");

  ok(tap(tap(t1, "a"), "a").picked.length === 0 && pay(t1, house) === t1, "tapped twice is out again; nobody tapped, nobody drinks");
  const some = pay(tap(tap(t1, "a"), "b"), house);
  ok(some.paid?.kind === "some" && some.paid.who.join() === "a,b" && some.drinks.a === 1 && some.tally.a.y === 1 && !some.tally.a.o, "two have: a sip each");
  ok(pay(some, house) === some && tap(some, "c") === some, "a card is paid for once");
  const only = pay(tap(t1, "c"), house);
  ok(only.paid?.kind === "only" && only.tally.c.o === 1, "the only one who has: story time");
  ok(pay(ids.reduce(tap, t1), house).paid?.kind === "all", "everyone has");
  const named = { ...t1, up: { ...t1.up, who: "d" } };
  ok(tap(named, "d") === named && pay(["a", "b", "c"].reduce(tap, named), house).paid?.kind === "all", "the one a card names sits it out");

  const twist = (kind: Twist) => ({ ...t1, up: { ...t1.up, twist: kind } });
  ok(pay(tap(twist("double"), "a"), house).drinks.a === 2, "双倍: two sips");
  const flip = pay(tap(tap(twist("flip"), "a"), "b"), house);
  ok(flip.drinks.a === 1 && !flip.tally.a && flip.tally.c.y === 1 && flip.tally.d.y === 1, "反转: whoever hasn't drinks, and the others are the ones who have");
  const pair = pay(tap(tap(twist("pair"), "a"), "b"), house);
  ok(pair.drinks.b === 1 && Object.keys(pair.tally).length === 0 && pair.paid?.kind === "some", "连坐: dragged along isn't having done it");
  const scape = pay(tap(tap(tap(twist("one"), "a"), "b"), "c"), house, () => 0.5);
  ok(scape.paid?.who.join() === "b" && scape.drinks.b === 2 && !scape.drinks.a && ["a", "b", "c"].every((id) => scape.tally[id].y === 1), "替罪羊: one of them drinks two for all, and all of them have done it");
  const run = lotRun(["a", "b", "c"], "b");
  ok(run.at(-1)!.id === "b" && Math.round(run.at(-1)!.till) === PROMPTS_LOT && run.every((x, i) => !i || (x.at === run[i - 1].till && x.id !== run[i - 1].id)), "the light goes round them and stops at whoever it is, on time");
  ok(run.slice(1, -1).every((x, i) => x.till - x.at > run[i].till - run[i].at), "slower and slower");
  const asked = pay(tap(twist("ask"), "a"), house, () => 0);
  ok(!!asked.paid?.ask?.zh && asked.drinks.a === 1 && pay(tap({ ...twist("ask"), asked: asked.asked }, "a"), house, () => 0).paid?.ask?.zh !== asked.paid.ask.zh, "追问: a sip and a question, another one next time");

  const five: House = { ...house, fingers: 5 };
  const last = pay(tap({ ...t1, lost: { a: 4 } }, "a"), five);
  ok(last.out.join() === "a" && last.lost.a === 5 && last.tally.a.x === 1, "数手指: the fifth one folds, and this game is over");
  const next = again(last, five);
  ok(next.n === 2 && !next.out.length && !Object.keys(next.lost).length && !Object.keys(next.tally).length && next.drinks.a === 1, "再来一局: fingers and titles start over, the sips so far don't");

  // the rules change: the card up stays, the one under it only if it still fits, and no card is lost
  const total = (t: typeof t1) => t.piles.never.length + (t.next.at !== null ? 1 : 0);
  const love = fit(t1, { ...house, packs: ["love"] });
  ok(love.up === t1.up && love.next.card?.cat === "love" && total(love) === total(t1), "a new 分类: the next card comes from it, and the one that no longer fits goes back");
  ok(fit(t1, house) === t1, "nothing that matters changed: nothing moves");
  const other = swap(t1, "likely", house);
  ok(other.mode === "likely" && other.up.kind === "cover" && other.piles.never.length === t1.piles.never.length + 1 && other.next.key > other.up.key && other.up.key > t1.next.key, "the other game starts from its cover");
  const anew = swap(last, "likely", five);
  ok(!anew.out.length && !Object.keys(anew.lost).length && anew.up.kind === "cover" && turn(anew, five).up.kind === "card", "the other game after someone ran out of fingers: a new one, with everyone's back up");

  // the table's own cards take turns with the deck's; the AI's come first
  const own = ["x", "y"].map((zh) => ({ zh, en: zh, cat: "life" as const }));
  const slipped = slip(t1, "own", "never", own, house);
  ok(slipped.next.card?.zh === "x" && total(slipped) === total(t1) - 1 + 1 - 0 - (t1.next.at !== null ? 0 : 1) + 0, "one just written comes up next");
  const after = turn(turn(slipped, house), house);
  ok(after.up.from === "deck" && after.next.card?.zh === "y", "then one of the deck's, then the other");
  ok(tear(slipped, "never", "x", house).next.card?.zh === "y" && !tear(slipped, "never", "x", house).own.never.length, "torn up before its turn: it doesn't come");
  const ai = slip(slipped, "ai", "never", [{ zh: "z", en: "z", cat: "life" }], house);
  ok(ai.next.card?.zh === "x" && turn(ai, house).next.card?.zh === "z", "the AI's come before the deck's");

  // 中场战报, once enough has happened
  let t = t1;
  let gold = 0;
  for (let i = 0; i < 40; i++) {
    if (t.up.kind === "titles") gold++;
    t = turn(t.up.kind === "card" ? pay(tap(t, ids[i % 3]), house) : t, house);
  }
  ok(gold === 2 && TITLES_EVERY === 15 && t.n < 41, `a gold card with the titles every ${TITLES_EVERY} cards or so (${gold} in 40)`);

  // 加料卡: none in the first few, room between them, never the same twice running, none with 数手指
  const loud: House = { ...house, twists: true };
  let s = fresh(loud);
  const at: number[] = [];
  const kinds: string[] = [];
  for (let i = 0; i < 400; i++) {
    s = turn(s, loud);
    if (s.up.kind === "card" && s.up.twist) (at.push(s.n), kinds.push(s.up.twist));
  }
  ok(at[0] >= 4 && at.every((n, i) => !i || n - at[i - 1] >= 3) && kinds.every((k, i) => !i || k !== kinds[i - 1]), "加料卡: none in the first three, two plain ones or more between two, never the same twice running");
  ok(at.length > 55 && at.length < 115, `about one in five (${at.length} in 400)`);
  // which can come where
  const where = (at: TwistAt) => {
    const got = new Set<Twist>();
    for (let r = 0; r < 1; r += 0.01) {
      let k = 0;
      const t = twistFor(9, 9, null, at, () => (k++ ? r : 0));
      if (t) got.add(t);
    }
    return TWISTS.filter((t) => got.has(t)).join();
  };
  ok(twistFor(9, 9, null, { mode: "never", players: 4 }, () => 0.99) === null, "mostly none");
  ok(where({ mode: "never", players: 2 }) === "double,flip,ask,words", "two people: none that need a third");
  ok(where({ mode: "never", players: 4 }) === "double,flip,pair,one,ask,words,eyes,seat", "four on one phone, nothing hot on");
  ok(where({ mode: "likely", players: 4, hot: true }) === "double,flip,pair,ask,words,eyes,arms,seat", "谁最有可能 has no 替罪羊; 交杯 is for a hot table");
  ok(where({ mode: "never", players: 4, hot: true, online: true, custom: true }) === "double,flip,one,last,ask,words,eyes,seat", "online: 最慢, no 连坐; a table with a penalty of its own drinks no 交杯");
  let f = fresh({ ...loud, fingers: 5 });
  for (let i = 0; i < 60; i++) f = turn(f, { ...loud, fingers: 5 });
  ok(!f.up.twist && !f.next.twist, "none while counting fingers");

  // 越玩越深: mild at first, deeper later; nothing put away is ever dealt; 点名卡 need three
  ok(depthAt(0) === 1 && depthAt(30) === 4 && depthAt(3) === 1.5 && depthAt(1, 1) > depthAt(1), "depth: from 1 to 4, every fourth card comes up for air");
  ok(depthAt(1, 2) > depthAt(1, 1) && depthAt(30, 1) === 4 && depthAt(30, 2) === 5, "特辣 starts deeper still, and goes to 5");
  const deep = { life: 1, abroad: 1, work: 1, party: 2, awk: 2, love: 3, spicy: 4, extreme: 5 };
  const every: House = { ...house, packs: PROMPT_CATS.map((k) => k.id) };
  let early = 0;
  let late = 0;
  for (let game = 0; game < 60; game++) {
    let g = lay("never", every, { never: all("never").sort(() => Math.random() - 0.5), likely: [] }, { never: [], likely: [] });
    for (let i = 1; i <= 24; i++) {
      g = turn(g, every);
      if (i <= 4) early += deep[g.up.card!.cat] / 240;
      if (i > 16) late += deep[g.up.card!.cat] / 480;
      ok(!g.up.card!.off, "a card put away isn't dealt");
    }
  }
  ok(late - early > 0.3, `it gets deeper: ${early.toFixed(2)} at first, ${late.toFixed(2)} later`);
  const two: House = { ...every, players: ["a", "b"] };
  let duo = lay("never", two, { never: all("never"), likely: [] }, { never: [], likely: [] });
  for (let i = 0; i < 300; i++) {
    duo = turn(duo, two);
    ok(!hasWho(duo.up.card), "two players: no 点名卡");
  }
});

ucTest("prompts: how fast a card is let go, on a phone that hears the finger once in a while", () => {
  const at = (x: number, t: number) => ({ x, y: 0, t });
  const near = (v: number, want: number) => Math.abs(v - want) < 1;
  ok(near(speedOf([at(200, 0), at(170, 16), at(140, 33), at(110, 50), at(80, 66)]).x, -1818), "a flick heard every frame");
  ok(near(speedOf([at(200, 0), at(130, 60)]).x, -1167), "one that nothing was heard of between down and up");
  ok(near(speedOf([at(200, 0), at(132, 58), at(130, 60)]).x, -1167), "one heard a moment before it ended");
  ok(near(speedOf([at(200, 0), at(100, 80), at(100, 700)]).x, 0), "a finger that stopped first");
  ok(near(speedOf([at(200, 0), at(300, 200), at(290, 260), at(230, 320)]).x, -1000), "one that turned round: where it was going at the end");
  ok(speedOf([at(200, 0)]).x === 0 && speedOf([at(200, 5), at(150, 5)]).x === 0, "nothing to go by");
});

ucTest("prompts online (12-22): the named one's name on the stamp, one tap to the next card, 加料卡, and the table's own cards", () => {
  type PV = Extract<GameView, { id: "prompts" }>;
  const t = setup(4);
  const v = (pid = "p0") => t.view<PV>(pid);
  const st = () => t.eng.d.game!.s as Record<string, unknown>;
  t.act("p0", { a: "start", game: "prompts" });
  const who = PROMPT_CARDS.never.findIndex((c) => hasWho(c) && !c.off);
  const plain = PROMPT_CARDS.never.map((_, i) => i).filter((i) => !hasWho(PROMPT_CARDS.never[i]) && !PROMPT_CARDS.never[i].off && PROMPT_CARDS.never[i].cat !== "spicy");

  // a 点名卡 says who on the stamp, never {who}
  Object.assign(st(), { packs: PROMPT_CATS.map((k) => k.id), piles: { never: [who] }, twists: false });
  t.g("p0", "draw");
  const named = v().who!;
  ok(!!named, "a card that names someone");
  for (const id of t.ids) if (id !== named) t.g(id, "ans", { yes: true });
  t.advance(6000);
  const said = t.pens().at(-1)?.note as { zh: string; en: string } | undefined;
  const name = v(named) && t.eng.d.seats.find((s) => s.id === named)!.name;
  ok(!!said && said.zh.includes(name) && said.en.includes(name) && !/\{who\}/.test(said.zh + said.en), `the stamp says the name: ${said?.zh}`);

  // from the reveal, whoever reads next deals with one tap; nobody else can
  Object.assign(st(), { piles: { never: [...plain], likely: [] } });
  const next = v().next!;
  ok(v().phase === "reveal" && next !== v().reader, "the reveal says who reads next");
  const other = t.ids.find((id) => id !== next && id !== v().reader && id !== "p0")!;
  t.g(other, "draw");
  ok(v().phase === "reveal", "not just anyone");
  t.g(next, "draw");
  ok(v().phase === "answer" && v().reader === next && v().n === 2 && !!v().card && v().who === null, "one tap: on to them, and their card");
  t.g(next, "draw");
  ok(v().n === 2, "a second tap does nothing");

  // 反转: whoever hasn't drinks (someone who never answered doesn't); 双倍: two sips
  Object.assign(st(), { twist: "flip" });
  t.g("p0", "ans", { yes: true });
  t.g("p1", "ans", { yes: false });
  t.g("p2", "ans", { yes: false });
  t.g("p0", "force");
  ok(v().result?.yes?.join() === "p0" && v().result?.drink?.join() === "p1,p2" && v().tally?.p0?.y, "反转: p1 and p2 drink; p0 is the one with the story");
  t.advance(6000);
  ok(t.pens().at(-1)?.who.join() === "p1,p2", "and the stamp lands on them");
  t.g("p0", "draw");
  Object.assign(st(), { twist: "double" });
  for (const id of t.ids) t.g(id, "ans", { yes: id === "p3" });
  t.advance(6000);
  ok(t.pens().at(-1)?.kind === "two" && t.pens().at(-1)?.who.join() === "p3", "双倍: two sips");

  // the kinds since 12-25. A phone from before them is told of a plain card
  t.g("p0", "draw");
  Object.assign(st(), { twist: "one" });
  ok(v().twist === null && v().trick === "one", "a phone from before knows nothing of it");
  for (const id of t.ids) t.g(id, "ans", { yes: id !== "p3" });
  t.advance(6000);
  ok(v().result?.yes?.length === 3 && v().result?.drink?.length === 1 && v().result!.yes!.includes(v().result!.drink![0]), "替罪羊: one of the three who have");
  ok(t.pens().at(-1)?.kind === "two" && t.pens().at(-1)?.who.join() === v().result!.drink!.join(), "drinks two for all of them");
  t.g("p0", "draw");
  Object.assign(st(), { twist: "last" });
  for (const id of ["p2", "p0", "p3", "p1"]) t.g(id, "ans", { yes: id === "p0" });
  ok(v().result?.slow?.join() === "p1" && v().result?.drink?.join() === "p0,p1", "最慢: the last to choose drinks too");
  t.g("p0", "draw");
  Object.assign(st(), { twist: "last" });
  t.g("p2", "ans", { yes: false });
  t.advance(31_000);
  ok(v().result?.slow?.join() === "p0,p1,p3" && v().result?.drink?.length === 3, "time's up: whoever never chose is the slowest");
  const seen = new Set<string>();
  for (let i = 0; i < 6; i++) {
    t.g("p0", "draw");
    Object.assign(st(), { twist: "ask" });
    for (const id of t.ids) t.g(id, "ans", { yes: id === "p2" });
    seen.add(v().result!.ask!.zh);
  }
  ok(seen.size === 6, "追问: another question every time");
  t.g("p0", "draw");
  Object.assign(st(), { twist: "ask" });
  for (const id of t.ids) t.g(id, "ans", { yes: false });
  ok(!v().result?.ask && !v().result?.drink?.length, "nobody has: nobody is asked");

  // the table's own cards: from any phone, unsigned, turn about with the deck's
  t.g("p1", "add", { mode: "never", text: "  第一张   自己写的 " });
  t.g("p2", "add", { mode: "never", text: "第二张" });
  t.g("p2", "add", { mode: "never", text: "第二张" });
  t.g("p2", "add", { mode: "likely", text: "x".repeat(90) });
  t.g("p2", "add", { mode: "never", text: "   " });
  ok(v("p2").slips?.never === 2 && v("p2").slips?.likely === 1 && v("p2").slips?.mine === 2 && v("p0").slips?.mine === 0, "how many are waiting, and how many are mine");
  ok(!JSON.stringify(v("p0")).includes("自己写的"), "nobody sees them, or whose they are, before they're dealt");
  t.g("p0", "draw");
  const first = v().card!;
  ok(v().own === true && ["第一张 自己写的", "第二张"].includes(first.zh) && first.en === first.zh && !first.cat, "one of theirs comes next");
  for (const id of t.ids) t.g(id, "ans", { yes: true });
  t.g("p0", "draw");
  ok(v().own === false && !!v().card?.cat, "then one of the deck's");
  for (const id of t.ids) t.g(id, "ans", { yes: true });
  t.g("p0", "draw");
  ok(v().own === true && v().card!.zh !== first.zh && v().slips?.never === 0, "then the other");
  t.g("p1", "clearOwn");
  ok(v().slips?.likely === 1, "only the host empties the pile");
  t.g("p0", "clearOwn");
  ok(v().slips?.likely === 0, "the host does");

  // the AI's ten (the host's phone asked for them): next up, before the table's own and the deck's
  const ten = Array.from({ length: 12 }, (_, i) => ({ zh: `跟室友抢过第${i + 1}次厕所`, en: `fought a roommate over the bathroom ${i + 1} times` }));
  t.g("p1", "ai", { mode: "never", cards: ten });
  ok(v().aiLeft === 0, "nobody but the host can hand them over");
  t.g("p0", "ai", { mode: "never", cards: "ten" });
  t.g("p0", "ai", { mode: "never", cards: [null, 7, { zh: "只有中文" }, { zh: " ", en: " " }] });
  ok(v().aiLeft === 0, "and what isn't a card in both languages is no card");
  t.g("p0", "ai", { mode: "never", cards: ten });
  ok(v().aiLeft === 10 && v().ai === false, "ten at the most, waiting; the card that's out stays");
  t.g("p1", "add", { mode: "never", text: "写在纸条上的" });
  t.g("p0", "force");
  t.g("p0", "draw");
  ok(v().ai === true && v().own === false && v().card!.zh === ten[0].zh && v().card!.en === ten[0].en && !v().who && v().aiLeft === 9, "the first of them, in both languages, naming nobody");
  const reads = v().reader;
  t.g("p1", "skip");
  ok(v().card!.zh === ten[0].zh, "only the host passes one over");
  t.g("p0", "skip");
  ok(v().phase === "answer" && v().card!.zh === ten[1].zh && v().reader === reads, "not one to play: the next one, for the same reader");
  for (const id of t.ids) t.g(id, "ans", { yes: id === "p1" || id === "p2" });
  t.advance(6000);
  ok(t.pens().at(-1)?.note?.zh === `我曾经${ten[1].zh}` && !t.pens().some((p) => p.note?.zh.includes(ten[0].zh)), "its words are on the stamp, and nobody drank to the other");
  for (let i = 0; i < 9; i++) {
    t.g("p0", "force");
    t.g("p0", "draw");
  }
  ok(v().ai === false && v().aiLeft === 0 && v().own === true, "ten played: the table's own, then the deck");
  t.g("p0", "skip");
  ok(v().own === true, "nothing else is passed over that way");

  // the twists come and go with the host's switch, and never while counting fingers
  const run = (set: Record<string, unknown>) => {
    let k = 0;
    Object.assign(st(), { n: 0, twistAgo: 0, piles: { never: [...plain] }, ...set });
    for (let i = 0; i < 80; i++) {
      t.g("p0", "force");
      t.g("p0", "draw");
      if (v().trick) k++;
    }
    return k;
  };
  const on = run({ twists: true, fingers: 0 });
  ok(on > 6 && on < 28, `加料卡 now and then (${on} in 80)`);
  t.g("p1", "twists", { on: false });
  ok(v().twists === true, "the host's switch");
  t.g("p0", "twists", { on: false });
  ok(v().twists === false && run({ fingers: 0 }) === 0 && run({ twists: true, fingers: 5 }) === 0, "off: none; counting fingers: none");
});

ucTest("prompts: 分类, 数手指, story time, the titles, and rooms from before them", () => {
  type PV = Extract<GameView, { id: "prompts" }>;
  // the cards: every 分类 has plenty in both games, in both languages, reading on from the lead line, none twice
  for (const m of ["never", "likely"] as const) {
    const all = PROMPT_CARDS[m];
    for (const k of PROMPT_CATS) {
      const n = all.filter((c) => c.cat === k.id && !c.off).length;
      ok(n >= 20, `${m} ${k.zh}: ${n} cards`);
    }
    ok(all.every((c) => c.zh.trim() && c.en.trim() && !/^(我曾经|在座)/.test(c.zh) && !/^[A-Z]/.test(c.en)), `${m}: every card in both languages, reading on from its lead line`);
    ok(new Set(all.map((c) => c.zh)).size === all.length && new Set(all.map((c) => c.en)).size === all.length, `${m}: no card twice`);
    ok(all.slice(PROMPT_SPICY_FROM[m]).findIndex((c) => c.cat !== "spicy") >= 30, `${m}: the spicy cards of before 分类 still sit where the rooms kept them`);
  }
  // the titles at the end
  const aw = awardsOf(["a", "b", "c"], { a: { y: 3, o: 1 }, b: { y: 1, v: 2 }, c: { y: 1, v: 2 } });
  ok(aw.find((x) => x.key === "y")?.who.join() === "a", "最有故事的人: whoever had done the most");
  ok(aw.find((x) => x.key === "clean")?.who.join() === "b,c" && aw.find((x) => x.key === "clean")?.n === 1, "最清白: the fewest, ties named together");
  ok(aw.find((x) => x.key === "v")?.who.join() === "b,c" && !aw.some((x) => x.key === "x"), "众望所归 names a tie; nobody ran out of fingers, so no such title");
  ok(awardsOf(["a", "b"], {}).length === 0, "nothing happened yet: no titles");
  const f = fold({ a: 4 }, ["a", "b"], 5);
  ok(f.out.join() === "a" && f.lost.b === 1 && fold({}, ["a"], 0).out.length === 0, "fold: the fifth finger is out; not counting, nobody is");
  // dealing: only the picked 分类, each of their cards once, then they come back (not the one just up)
  const toy = [{ cat: "a" }, { cat: "b" }, { cat: "a" }, { cat: "b" }, { cat: "a" }];
  const same = <X,>(a: readonly X[]) => [...a];
  const pile = [0, 1, 2, 3, 4];
  const got = [deal(pile, toy, ["a"], same), deal(pile, toy, ["a"], same), deal(pile, toy, ["a"], same)];
  ok(got.join() === "4,2,0" && pile.join() === "1,3" && leftIn(pile, toy, ["a"]) === 0, "deal: only 分类 a, each card once");
  const back = deal(pile, toy, ["a"], same, 0);
  ok(back !== 0 && toy[back].cat === "a" && leftIn(pile, toy, ["a"]) === 1, "then a's cards come back, but not the one just up");

  const t = setup(4);
  const v = (pid = "p0") => t.view<PV>(pid);
  t.act("p0", { a: "start", game: "prompts" });
  // (点名卡 have a test of their own: this one deals none, so who answers stays fixed)
  const plain = (m: "never" | "likely") => PROMPT_CARDS[m].map((_, i) => i).filter((i) => !hasWho(PROMPT_CARDS[m][i]));
  const plainPiles = () => ({ never: plain("never"), likely: plain("likely") });
  Object.assign(t.eng.d.game!.s as object, { piles: plainPiles() });
  ok(v().packs?.join() === PROMPT_MILD.join() && v().fingers === 0, "starts on every 分类 but 辣, not counting fingers");
  t.g("p1", "packs", { packs: ["spicy"] });
  t.g("p1", "fingers", { n: 5 });
  ok(v().packs?.join() === PROMPT_MILD.join() && v().fingers === 0, "only the host sets 分类 and 数手指");
  t.g("p0", "packs", { packs: ["spicy", "nope"] });
  t.g("p0", "packs", { packs: [] });
  t.g("p0", "fingers", { n: 5 });
  ok(v().packs?.join() === "spicy" && v().fingers === 5, "the host picks 辣 alone (an unknown one is dropped, an empty pick changes nothing) and five fingers");
  const spicyCards = PROMPT_CARDS.never.filter((c) => c.cat === "spicy" && !c.season && !hasWho(c)).length;
  t.g("p0", "draw");
  ok(v().card?.cat === "spicy" && v().left === spicyCards - 1, "辣 deals a spicy card");
  t.g("p0", "fingers", { n: 10 });
  ok(v().fingers === 5 && v().phase === "answer", "the count can't change while a card is out");
  t.g("p0", "packs", { packs: ["love", "spicy"] });
  ok(v().card?.cat === "spicy" && v().packs?.join() === "spicy,love", "a new 分类 leaves the card that's up alone");

  // only one has: story time
  const others = ["p1", "p2", "p3"];
  t.g("p0", "ans", { yes: true });
  for (const id of others) t.g(id, "ans", { yes: false });
  let r = v().result!;
  ok(r.yes?.join() === "p0" && "only" in r && r.only === "p0" && !("all" in r && r.all), "the only one who has: story time");
  ok(v().lost?.p0 === 1 && v().tally?.p0?.y === 1 && v().tally?.p0?.o === 1, "who has folds a finger, and it counts for the titles");
  // everyone has
  t.g("p0", "next");
  t.g(v().reader, "draw");
  ok(["spicy", "love"].includes(v().card?.cat ?? ""), "the next card comes from the new 分类");
  for (const id of t.ids) t.g(id, "ans", { yes: true });
  r = v().result!;
  ok("all" in r && r.all === true && !("only" in r && r.only), "everyone has");
  // three more for p0 alone: the fifth finger
  for (let i = 0; i < 3; i++) {
    t.g("p0", "next");
    t.g(v().reader, "draw");
    t.g("p0", "ans", { yes: true });
    for (const id of others) t.g(id, "ans", { yes: false });
  }
  ok(v().result?.out?.join() === "p0" && v().lost?.p0 === 5, "five fingers down: p0 is out");
  t.advance(4000);
  const last = t.pens().at(-1);
  ok(last?.kind === "full" && last.who.join() === "p0", "and finishes their drink");
  ok(v().tally?.p0?.x === 1, "running out counts for the titles");
  t.g("p0", "next");
  ok(Object.keys(v().lost ?? {}).length === 0 && v().fingers === 5, "the next card starts a new game: everyone's fingers back up");

  // 谁最有可能 counts too: the table's pick folds a finger
  t.g("p0", "mode", { mode: "likely" });
  t.g(v().reader, "draw");
  for (const id of t.ids) t.g(id, "vote", { target: id === "p2" ? "p3" : "p2" });
  ok(v().result?.top?.join() === "p2" && v().lost?.p2 === 1 && v().tally?.p2?.v === 1, "谁最有可能: the table's pick folds a finger");
  t.g("p0", "next");

  // a room kept from before 分类, on 辣: its card moves to its place in the one list, and it stays on 辣
  const st = t.eng.d.game!.s as Record<string, unknown>;
  for (const k of ["packs", "piles"]) delete st[k];
  Object.assign(st, { heat: 2, decks: { never2: [1, 2] }, mode: "never", phase: "draw", card: 3, result: null });
  ok(v().card?.zh === PROMPT_CARDS.never[PROMPT_SPICY_FROM.never + 3].zh && v().packs?.join() === "spicy" && !("heat" in st), "a 辣 room from before keeps its card and stays on 辣");
  // one from before 尺度 and 数手指
  for (const k of ["packs", "heat", "fingers", "lost", "tally", "piles"]) delete st[k];
  Object.assign(st, { decks: { never: [3, 2, 1], likely: [1] }, phase: "draw", card: null, result: null, mode: "never" });
  const kept = plainPiles();
  const old = v();
  ok(old.packs?.join() === PROMPT_MILD.join() && old.fingers === 0 && Object.keys(old.lost ?? {}).length === 0 && Object.keys(old.tally ?? {}).length === 0, "a room from before 尺度: every 分类 but 辣, not counting");
  Object.assign(st, { piles: kept });
  t.g(old.reader, "draw");
  ok(PROMPT_MILD.includes(v().card?.cat ?? "spicy"), "it deals a mild card");
  for (const id of t.ids) t.g(id, "ans", { yes: id === "p1" });
  ok(v().result?.yes?.join() === "p1" && v().result?.out?.length === 0 && v().tally?.p1?.y === 1, "and plays as before");

  // one laid before the cards of 12-25: they join its pile, so 特辣 comes when it's asked for beside everything else
  const lists = { never: PROMPT_LISTED.never, likely: PROMPT_LISTED.likely };
  delete st.listed;
  Object.assign(st, { piles: { never: PROMPT_CARDS.never.map((_, i) => i).slice(0, lists.never) }, n: 12 });
  t.g("p0", "packs", { packs: PROMPT_CATS.map((k) => k.id) });
  ok(v().packs?.join() === PROMPT_CATS.map((k) => k.id).join() && v().packs?.[1] === "extreme", "the host picks 特辣 too");
  const met = new Set<string>();
  for (let i = 0; i < 12; i++) {
    t.g(v().next!, "draw");
    met.add(v().card?.cat ?? "");
    t.g("p0", "force");
  }
  ok(met.has("extreme") && (st.piles as { never: number[] }).never.length === PROMPT_CARDS.never.length - 12, `a room from before gets the new cards (${[...met].join(" ")})`);
});
ucTest("prompts online: another night at the same table starts with cards nobody there has met", () => {
  type PV = Extract<GameView, { id: "prompts" }>;
  const size = PROMPT_CARDS.never.length;
  const t0 = (t: ReturnType<typeof setup>, pid = "p0") => t.view<PV>(pid);
  const at = new Map(PROMPT_CARDS.never.map((c, i) => [c.zh, i]));
  const met: Record<string, number[]> = { p0: [], p1: [], p2: [] };
  const tell = (t: ReturnType<typeof setup>, pid: string, places = met[pid]) => t.g(pid, "met", { never: packPlaces(places, size), likely: "" });
  /** a game of `n` cards; every phone remembers them */
  const play = (t: ReturnType<typeof setup>, n: number) => {
    const got: number[] = [];
    while (got.length < n) {
      t.g("p0", "draw");
      const i = at.get(t.view<PV>("p0").card!.zh)!;
      got.push(i);
      for (const id of t.ids) met[id].push(i);
      t.g("p0", "force");
      t.g("p0", "next");
    }
    return got;
  };
  const first = setup(3);
  first.act("p0", { a: "start", game: "prompts" });
  ok(t0(first).knows === false, "the room asks every phone");
  first.g("p1", "met", { never: 7, likely: "%%" });
  ok(t0(first, "p1").knows === true && t0(first).knows === false, "nonsense from a phone counts for nothing, and it isn't asked again");
  const monday = play(first, 90);
  ok(new Set(monday).size === 90, "one evening: no card twice");

  // the next night, a table of its own: the same three, and what each of them has met
  const next = setup(3);
  next.act("p0", { a: "start", game: "prompts" });
  met.p2 = [...met.p2, ...PROMPT_CARDS.never.flatMap((c, i) => (c.cat === "abroad" ? [i] : []))];
  for (const id of next.ids) tell(next, id);
  tell(next, "p1", PROMPT_CARDS.never.map((_, i) => i));
  ok(next.ids.every((id) => t0(next, id).knows), "once each");
  const tuesday = play(next, 90);
  ok(!tuesday.some((i) => monday.includes(i)), "none of last night's");
  ok(!tuesday.some((i) => PROMPT_CARDS.never[i].cat === "abroad"), "nor one that only one of them has met, while there are others");

  // everybody has met all of them: the deal goes on as ever
  const old = setup(3);
  old.act("p0", { a: "start", game: "prompts" });
  for (const id of old.ids) tell(old, id, PROMPT_CARDS.never.map((_, i) => i));
  ok(new Set(play(old, 30)).size === 30, "people who have met everything play on");
});

ucTest("prompts online: 限定, New Year's own cards, come at New Year's only, one in three, unless the host turns them off", () => {
  type PV = Extract<GameView, { id: "prompts" }>;
  const was = clock;
  clock = Date.parse("2026-12-31T22:30:00-07:00");
  const t = setup(3);
  const v = (pid = "p1") => t.view<PV>(pid);
  t.act("p0", { a: "start", game: "prompts" });
  ok(v().fest === "nye" && v().festive === true && v().packs?.join() === PROMPT_MILD.join(), "every phone hears that it's New Year's; the 分类 are as ever");
  /** `n` cards, answered by everybody: whose each one was */
  const play = (n: number) =>
    Array.from({ length: n }, () => {
      t.g(v().phase === "reveal" ? v().next! : v().reader, "draw");
      const { card, mode, who } = v();
      for (const id of t.ids) if (id !== who || mode === "likely") t.g(id, mode === "never" ? "ans" : "vote", mode === "never" ? { yes: true } : { target: t.ids.find((x) => x !== id && x !== who) });
      // (the stamp comes once every answer has turned over)
      t.advance(6000);
      return card!;
    });
  const row = (cards: { season?: string }[]) => cards.map((c) => (c.season === "nye" ? "N" : c.season ? "?" : ".")).join("");
  const first = play(12);
  ok(row(first) === "N..N..N..N..", `one in three, from the first (${row(first)})`);
  ok(first.every((c) => c.cat !== "spicy" && c.cat !== "extreme") && first.filter((c) => c.season).every((c) => c.cat === "party"), "nothing hot at a table that hasn't asked (and to a phone on the page from before, a 派对 card)");
  const stamp = t.pens().find((p) => p.note?.zh.startsWith("过去这一年，我"));
  ok(!!stamp?.note?.en.startsWith("This past year, I have "), "the stamp says it with New Year's own words");
  t.g("p0", "mode", { mode: "likely" });
  const next = play(6);
  ok(row(next) === "N..N..", `the other game too (${row(next)})`);
  ok(t.pens().some((p) => p.note?.zh.startsWith("新的一年，在座谁最有可能")), "which looks ahead");
  // the host's to turn off, and on again
  t.g("p1", "festive", { on: false });
  t.g("p0", "festive", { on: "no" });
  ok(v().festive === true, "only the host's");
  t.g("p0", "festive", { on: false });
  ok(v().festive === false && v().fest === "nye" && row(play(9)) === ".........", "off: everyday cards only, and the switch is still there");
  t.g("p0", "festive", { on: true });
  t.g("p0", "packs", { packs: ["extreme"] });
  const hot = play(30);
  ok(row(hot).startsWith("N..N..N"), `on again (${row(hot)})`);
  ok(hot.filter((c) => c.season).every((c) => c.cat === "extreme"), "a table with only 特辣 on gets New Year's 特辣 ones, and nothing milder");
  // the night's over in the middle of a game that goes on for days
  clock = Date.parse("2027-01-04T00:10:00-07:00");
  ok(v().fest === null && row(play(9)) === ".........", "from January 4 there are none, and no switch");
  clock = Date.parse("2027-02-06T20:00:00-07:00");
  t.g("p0", "packs", { packs: PROMPT_MILD });
  const spring = play(6);
  ok(v().fest === "cny" && spring.map((c) => c.season ?? "-").join() === "cny,-,-,cny,-,-", `and at Lunar New Year that one's (${spring.map((c) => c.season ?? "-").join()})`);
  // 全家版: the ones for a family, among 过节's
  t.g("p0", "packs", { packs: PROMPT_FAMILY_ALL });
  const kin = play(15);
  ok(kin.filter((c) => c.season === "cny").length === 5 && kin.every((c) => PROMPT_FAMILY_ALL.includes(c.cat!)) && kin.filter((c) => c.season).every((c) => c.cat === "feast"), `at a family table too (${kin.map((c) => c.cat).join()})`);
  // a room that was open before there were any, with nothing written about them
  const old = setup(3);
  old.act("p0", { a: "start", game: "prompts" });
  const s = old.eng.d.game!.s as Record<string, unknown>;
  const long = { never: PROMPT_CARDS.never.findIndex((c) => c.season), likely: PROMPT_CARDS.likely.findIndex((c) => c.season) };
  Object.assign(s, { listed: long, piles: { never: Array.from({ length: long.never }, (_, i) => i), likely: [] } });
  delete s.festive;
  old.g("p0", "draw");
  ok(old.view<PV>("p1").card?.season === "cny" && old.view<PV>("p1").festive === true, "a room from before gets them as well");
  clock = was;
});

ucTest("prompts: 全家版, a finger for each card and a little act for whoever runs out", () => {
  type PV = Extract<GameView, { id: "prompts" }>;
  const theirs = (m: "never" | "likely") => PROMPT_CARDS[m].filter((c) => !c.off && PROMPT_FAMILY_ALL.includes(promptCatAt(c, PROMPT_FAMILY_ALL)));
  // the cards: plenty for a whole evening, and nothing in them that isn't for a child or a grandmother
  const grown = /酒|醉|干杯|前任|暗恋|表白|亲吻|接吻|约会|分手|初恋|恋爱|对象|裸|避孕|夜店|蹦迪|抽烟|赌(?!气)|辣妹/;
  const grownEn = /\b(drunk|tipsy|hungover|beer|wine|booze|shots|ex|exes|crush|kissed|dat(ed|ing)|hook\w*|naked|sex\w*|bar|nightclub|smok\w*|gambl\w*)\b/i;
  for (const m of ["never", "likely"] as const) {
    const list = theirs(m);
    ok(list.length >= 150, `${m}: ${list.length} cards for the family`);
    for (const k of PROMPT_FAMILY) {
      const n = list.filter((c) => promptCatAt(c, PROMPT_FAMILY_ALL) === k.id).length;
      ok(n >= 15, `${m} ${k.zh}: ${n} cards`);
    }
    const bad = list.filter((c) => c.cat === "spicy" || c.cat === "love" || grown.test(c.zh) || grownEn.test(c.en));
    ok(!bad.length, `${m}: nothing for grown-ups only (${bad.map((c) => `${c.zh} / ${c.en}`).join("; ")})`);
    ok(PROMPT_CARDS[m].every((c) => !c.fam || (!c.off && PROMPT_FAMILY_ALL.includes(c.fam) && !PROMPT_FAMILY_ALL.includes(c.cat))), `${m}: a friends' card that's also the family's says where it belongs`);
    // and the friends' table still deals none of the family's own
    ok(PROMPT_CARDS[m].filter((c) => PROMPT_FAMILY_ALL.includes(c.cat)).every((c) => !PROMPT_MILD.includes(promptCatAt(c, PROMPT_MILD))), `${m}: the family's own cards stay there`);
  }
  ok(PROMPT_SHOWS.length >= 15 && new Set(PROMPT_SHOWS.map((x) => x.zh)).size === PROMPT_SHOWS.length && PROMPT_SHOWS.every((x) => x.zh && x.en && !grown.test(x.zh) && !grownEn.test(x.en)), `${PROMPT_SHOWS.length} little acts, all different, none for grown-ups only`);
  ok(promptIsFamily(PROMPT_FAMILY_ALL) && promptIsFamily(["kid"]) && !promptIsFamily(PROMPT_MILD) && !promptIsFamily([]), "a family table is one with the family's 分类");

  // ---------- a room ----------
  const t = setup(4);
  const v = (pid = "p0") => t.view<PV>(pid);
  t.act("p0", { a: "start", game: "prompts" });
  ok(!v().family && v().fingers === 0, "a room starts as the friends' game");
  t.g("p1", "packs", { packs: PROMPT_FAMILY_ALL });
  ok(!v().family, "only the host makes it the family's");
  t.g("p0", "packs", { packs: [...PROMPT_FAMILY_ALL, "spicy", "love"] });
  ok(v().family === true && v().packs?.join() === PROMPT_FAMILY_ALL.join() && v().fingers === 5, "the family's 分类 only, five fingers each");
  t.g("p0", "fingers", { n: 0 });
  ok(v().fingers === 5, "a family table always counts fingers");
  // (the same people answer all game: none of the cards that name somebody)
  const plain = (m: "never" | "likely") => PROMPT_CARDS[m].map((_, i) => i).filter((i) => !hasWho(PROMPT_CARDS[m][i]));
  Object.assign(t.eng.d.game!.s as object, { piles: { never: plain("never"), likely: plain("likely") } });
  const paid = t.pens().length;
  const seen = new Set<string>();
  for (let i = 0; i < 5; i++) {
    t.g(v().reader, "draw");
    ok(!!v().card?.cat && PROMPT_FAMILY_ALL.includes(v().card!.cat!) && !v().twist, "a card of the family's, without a twist");
    seen.add(v().card!.zh);
    for (const id of t.ids) t.g(id, "ans", { yes: id === "p1" || (id === "p2" && i < 2) });
    if (i < 4) ok(v().result?.act === undefined && v().lost?.p1 === i + 1, `card ${i + 1}: a finger down, nobody on stage yet`);
    if (i < 4) t.g("p0", "next");
  }
  ok(seen.size === 5, "five different cards");
  const act = v().result?.act;
  ok(v().result?.out?.join() === "p1" && !!act && PROMPT_SHOWS.some((x) => x.zh === act.zh), "the last finger: called on stage, with a little act to do");
  t.advance(9000);
  ok(t.pens().length === paid, "and nobody was told to drink all game");
  t.g("p2", "act");
  ok(v().result?.act?.zh === act!.zh, "换一个 isn't for whoever is watching");
  t.g("p1", "act");
  const second = v().result?.act?.zh;
  t.g("p0", "act");
  ok(second !== act!.zh && v().result?.act?.zh !== second, "it is for whoever is on stage, and for the host");
  t.g("p0", "next");
  ok(!Object.keys(v().lost ?? {}).length && !Object.keys(v().tally ?? {}).length && v().fingers === 5 && v().family === true, "再来一局: everyone's fingers back up, still the family's");
  // 谁最有可能 too
  t.g("p0", "mode", { mode: "likely" });
  t.g(v().reader, "draw");
  for (const id of t.ids) t.g(id, "vote", { target: id === "p2" ? "p3" : "p2" });
  t.advance(9000);
  ok(v().result?.top?.join() === "p2" && v().lost?.p2 === 1 && t.pens().length === paid, "谁最有可能: the table's pick folds a finger, and that's all");
  // the table's own penalty is what the last finger costs
  t.act("p0", { a: "penalty", text: "洗碗" });
  Object.assign(t.eng.d.game!.s as object, { lost: { p3: 4 } });
  t.g("p0", "next");
  t.g(v().reader, "draw");
  for (const id of t.ids) t.g(id, "vote", { target: id === "p3" ? "p2" : "p3" });
  ok(v().result?.out?.join() === "p3" && v().result?.act === null, "a table with a penalty of its own: that is the act");
  t.g("p3", "act");
  ok(v().result?.act === null, "and there's no other to pick");
  // one 分类 is still a family table; back to the friends' and nothing of it is left
  t.g("p0", "packs", { packs: ["feast"] });
  ok(v().family === true && v().packs?.join() === "feast", "one of its 分类 alone");
  t.g("p0", "packs", { packs: PROMPT_MILD });
  ok(!v().family && v().fingers === 0 && v().phase === "draw" && !Object.keys(v().lost ?? {}).length, "back to the friends' game: a new one, not counting");
  t.g(v().reader, "draw");
  ok(PROMPT_MILD.includes(v().card?.cat ?? "spicy"), "with the friends' cards");

  // ---------- one phone ----------
  const { lay, turn, tap, pay, stage, crown, again } = promptsTable;
  const house = { packs: PROMPT_FAMILY_ALL, fingers: 5 as const, twists: false, players: ["a", "b", "c"] };
  let one = turn(lay("never", house, { never: PROMPT_CARDS.never.map((_, i) => i), likely: [] }, { never: [], likely: [] }), house);
  for (let i = 0; i < 60; i++) {
    ok(PROMPT_FAMILY_ALL.includes(one.up.card!.cat), "one phone: the card says which of the family's 分类 it is");
    one = turn({ ...one, picked: [] }, house);
  }
  const last = pay(tap({ ...one, up: { ...one.up, who: null }, lost: { b: 4 }, out: [] }, "b"), house);
  const up = stage(last, PROMPT_SHOWS[3]);
  ok(last.out.join() === "b" && up.up.kind === "show" && up.up.card?.zh === PROMPT_SHOWS[3].zh && up.out.join() === "b" && up.next.at === last.next.at, "the last finger: the stage comes up over the next card");
  const gold = crown(up);
  const anew = again(gold, house);
  ok(gold.up.kind === "titles" && gold.up.key > up.up.key && gold.next.at === last.next.at && !anew.out.length && !Object.keys(anew.lost).length && anew.up.kind === "card", "then the titles, then a new game with that card");
});
// (these hand the dice back; the tests after them were written with the dice standing here)
seed = 1_100_125_852;

test("dice + wheel", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "dice" });
  // (the tests after this one count on where eighteen numbers drawn here leave the shared random sequence)
  const were = seed;
  for (let i = 0; i < 20; i++) {
    const v = t.view<Extract<GameView, { id: "dice" }>>("p0");
    if (v.phase === "roll") t.g(v.turn, "roll", { x1: 0, z1: -60, seed: 1 });
    else if (v.phase === "assign") t.g(v.turn, "assign", { target: t.ids.find((id) => id !== v.turn) });
    else if (v.phase === "pour") t.g(v.turn, "pour", { on: false, level: 0.5 });
    else t.g(v.turn, "next");
    t.advance(1500);
  }
  ok(t.view<Extract<GameView, { id: "dice" }>>("p0").roll >= 6, "dice rolled");
  seed = were;
  for (let i = 0; i < 18; i++) host.rand();
  t.act("p0", { a: "start", game: "wheel" });
  t.act("p0", { a: "spin", scope: "wheel", index: sliceAt(t, "all"), delta: 900, duration: 2 });
  ok(t.view<Extract<GameView, { id: "wheel" }>>("p1").phase === "spinning", "wheel spinning");
  wheelLands(t);
  const last = t.pens().slice(-1)[0];
  ok(last && last.kind === "everyone" && last.who.length === 3, "everyone drinks slice");
});
// (how often a phone's old way of spinning rolls the dice depends on how many slices there are: the tests after this one
// were written with the dice standing here)
seed = 762_216_183;

test("wheel: a table of one, a reworded slice, and reset mid-result", () => {
  // (the decks shuffle with the shared dice: left as found, so the tests after this one don't feel it)
  const diceWere = seed;
  // alone, 指定一人喝 and 左右两人喝 have nobody to point at: the spinner takes the sip, and nothing waits for a pick
  const one = setup(1);
  one.act("p0", { a: "start", game: "wheel" });
  const wv = () => one.view<V<"wheel">>("p0");
  const pick = wv().slices.findIndex((x) => x.id === "pick");
  one.act("p0", { a: "spin", scope: "wheel", index: pick, delta: 720, duration: 1 });
  wheelLands(one);
  ok(wv().phase === "result" && one.pens().slice(-1)[0]?.who.join() === "p0", `wheel alone: pick one is the spinner's sip (${wv().phase})`);
  one.g("p0", "next");
  const nb = wv().slices.findIndex((x) => x.id === "neighbors");
  one.act("p0", { a: "spin", scope: "wheel", index: nb, delta: 720, duration: 1 });
  wheelLands(one);
  ok(wv().phase === "result" && one.pens().slice(-1)[0]?.who.join() === "p0", "wheel alone: neighbours is the spinner's sip");

  // the host rewords 喝一杯 and 真心话: the words change, what the slices do doesn't
  const t = setup(3);
  t.act("p0", { a: "start", game: "wheel" });
  const v = () => t.view<V<"wheel">>("p1");
  const reworded = v().slices.map((x) => (x.id === "full" ? { ...x, label: { zh: "喝一杯啤酒", en: "喝一杯啤酒" } } : x.id === "truth" ? { ...x, label: { zh: "说实话", en: "说实话" } } : x));
  t.g("p0", "slices", { slices: reworded });
  const full = v().slices.findIndex((x) => x.id === "full");
  ok(full >= 0 && v().slices[full].kind === "drink" && v().slices[full].label.zh === "喝一杯啤酒", "wheel: the reworded glass keeps its id and kind");
  t.act("p0", { a: "spin", scope: "wheel", index: full, delta: 720, duration: 1 });
  wheelLands(t);
  const glass = t.pens().slice(-1)[0];
  ok(glass?.kind === "full" && glass.who.join() === "p0" && glass.note?.zh === "喝一杯啤酒", `wheel: 喝一杯啤酒 still costs the glass, in the table's words (${glass?.kind} ${glass?.note?.zh})`);
  t.g("p0", "next");
  const truth = v().slices.findIndex((x) => x.id === "truth");
  t.act("p1", { a: "spin", scope: "wheel", index: truth, delta: 720, duration: 1 });
  wheelLands(t);
  ok(v().phase === "prompt" && v().promptKind === "truth" && !!v().prompt, "wheel: 说实话 still deals a truth card");
  t.g("p1", "done");
  t.g("p1", "next");

  // 重置 while a result is on the screen: back to the spin, not an empty result
  t.act("p2", { a: "spin", scope: "wheel", index: 0, delta: 720, duration: 1 });
  wheelLands(t);
  ok(v().phase === "result", "wheel: a sip shows as a result");
  t.g("p0", "reset");
  ok(v().phase === "spin" && v().result === null && v().turn === "p2" && v().slices[sliceAt(t, "full")]?.label.zh === "喝一杯", `wheel: reset mid-result goes back to p2's spin (${v().phase})`);

  // the heat of the cards: mild until the host says spicy; only the host; the decks refill at the new heat
  ok(v().heat === 1, "wheel: the cards start mild");
  t.g("p1", "heat", { heat: 2 });
  ok(v().heat === 1, "wheel: a guest can't turn the cards spicy");
  t.g("p0", "heat", { heat: 2 });
  ok(v().heat === 2, "wheel: the host can");
  const dare = v().slices.findIndex((x) => x.id === "dare");
  const spicyDares = new Set(DARES.filter((p) => p.heat === 2).map((p) => p.zh));
  for (let n = 0; n < 4; n++) {
    t.act("p2", { a: "spin", scope: "wheel", index: dare, delta: 720, duration: 1 });
    wheelLands(t);
    ok(v().phase === "prompt" && !!v().prompt && spicyDares.has(v().prompt!.zh), `wheel: spicy deals a spicy dare (${v().prompt?.zh})`);
    t.g("p2", "done");
    t.g("p2", "next");
    // (the turn moved on: whoever it is spins)
    t.eng.d.game!.s = { ...(t.eng.d.game!.s as object), turn: "p2" } as never;
  }

  // a slice the table wrote itself is a thing to do: its stamp says it, not 喝一口
  t.g("p0", "slices", { slices: [...v().slices, { id: "task", kind: "custom", label: { zh: "学猫叫三声", en: "Meow three times" } }] });
  const task = v().slices.findIndex((x) => x.id === "task");
  t.act("p2", { a: "spin", scope: "wheel", index: task, delta: 720, duration: 1 });
  wheelLands(t);
  const said = t.pens().slice(-1)[0];
  ok(task >= 0 && said?.say?.zh === "学猫叫三声" && said.who.join() === "p2" && !said.note, `wheel: a written slice lands as its own words (${said?.say?.zh})`);
  seed = diceWere;
});

test("buddy: penalized player calls the 2-holder", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "rogue" });
  const s = t.eng.d.game!.s as { holders: Record<string, string>; phase: string; drawer: string; card: number | null };
  s.holders.buddy = "p2";
  s.holders.trouble = "p0";
  t.g("p0", "trouble", { target: "p1" });
  const pen = t.pens().slice(-1)[0];
  ok(pen.buddy === "p2", "penalty carries buddy");
  t.act("p1", { a: "buddy", pen: pen.id });
  ok(t.pens().slice(-1)[0].who[0] === "p2", "buddy drinks too");
  t.act("p1", { a: "buddy", pen: pen.id });
  ok(t.pens().filter((p) => p.who[0] === "p2").length === 1, "buddy only once");
});

test("小姐: whoever drew the 2 is her and nobody else; a drinker has her over by calling them, and every screen hears the same line", () => {
  const t = setup(4);
  t.act("p0", { a: "start", game: "rogue" });
  const s = t.eng.d.game!.s as { holders: Record<string, string> };
  s.holders.trouble = "p0";
  const land = (who: string) => (t.g("p0", "trouble", { target: who }), t.pens().slice(-1)[0]);
  const on = (o: Output) => o.events.flatMap((e) => (e.k === "lady" ? [e] : []));
  const ask = (by: string, id: string, line: unknown = "blush") => ((clock += 1000), on(t.act(by, { a: "lady", pen: id, line } as never)));
  const none = land("p1");
  ok(["p0", "p1", "p2", "p3"].every((p) => !ask(p, none.id).length), "nobody has drawn the 2: there is no 小姐");

  s.holders.buddy = "p2";
  const pen = land("p1");
  ok(!ask("p0", pen.id).length && !ask("p3", pen.id).length && !ask("p1", pen.id).length, "p2 has it: not from anybody else's phone, the drinker's included");
  const [e] = ask("p2", pen.id);
  ok(e && e.pid === "p2" && e.pen === pen.id && e.line === "blush" && !e.by, "from p2's own");
  ok(!on(t.act("p2", { a: "lady", pen: pen.id, line: "slow" })).length, "one line at a time");
  ok(!ask("p2", "nobody").length, "not without a stamp");
  ok(!ask("p2", pen.id, "<b>hi</b>").length && !ask("p2", pen.id, 7).length && !ask("p2", pen.id, "x".repeat(40)).length, "a line is a name, not words");
  const pens = t.pens().length;
  ok(ask("p2", pen.id, "here").length === 1 && t.pens().length === pens, "and nothing else happens at the table");

  // the drinker calls their buddy: she comes with a line of the caller's phone, and drinks too
  clock += 1000;
  const called = t.act("p1", { a: "buddy", pen: pen.id, line: "slow" });
  ok(on(called).length === 1 && on(called)[0].pid === "p2" && on(called)[0].by === "p1" && on(called)[0].line === "slow", "called by the drinker: still p2");
  ok(called.events.some((x) => x.k === "penalty" && x.who.join() === "p2"), "who drinks along");
  ok(ask("p1", pen.id).length === 1 && !ask("p3", pen.id).length, "then the drinker may have another, and the rest still may not");
  clock += 1000;
  const again = t.act("p1", { a: "buddy", pen: pen.id, line: "boss" });
  ok(on(again).length === 1 && !again.events.some((x) => x.k === "penalty"), "called twice, nobody drinks twice");

  // an older phone calls without a line; whoever is her drinks alone
  const old = land("p3");
  clock += 1000;
  const mute = t.act("p3", { a: "buddy", pen: old.id });
  ok(!on(mute).length && mute.events.some((x) => x.k === "penalty"), "a phone that knows nothing of her calls as before");
  const own = land("p2");
  ok(!ask("p2", own.id).length && !ask("p1", own.id).length, "nobody comes over to herself");
  t.act("p0", { a: "end" });
  t.act("p0", { a: "start", game: "wheel" });
  ok(!ask("p2", pen.id).length, "she is 流氓十三张's");
});


type V<K extends GameView["id"]> = Extract<GameView, { id: K }>;

/**
 * The superlatives tests leave the shared dice as they found them: the deck they shuffle grows with every new title, and the
 * tests after them must not feel it. They are played on a day in July unless they say when (年终盘点 comes and goes).
 */
const ownDice = (fn: () => void, at = Date.UTC(2026, 6, 1, 20)) => () => {
  const was = seed;
  const then = clock;
  clock = at;
  try {
    fn();
  } finally {
    seed = was;
    clock = then;
  }
};

test("superlatives: the host's setup (packs, how many awards), then the first ballot", ownDice(() => {
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const t = setup(4);
  t.act("p0", { a: "start", game: "superlatives" });
  let v = t.view<V<"superlatives">>("p1");
  ok(v.phase === "setup" && v.total === 5 && v.packs.join() === "daily,table,vancouver", "opens on the setup: 5 awards, the everyday packs");
  t.g("p1", "config", { total: 12, packs: ["spicy"] });
  ok(t.view<V<"superlatives">>("p1").total === 5, "only the host sets it up");
  t.g("p0", "config", { total: 12, packs: ["spicy", "nope", "spicy"] });
  v = t.view<V<"superlatives">>("p1");
  ok(v.total === 12 && v.packs.join() === "spicy", "12 awards, the spicy pack (unknown and repeated names dropped)");
  t.g("p0", "config", { packs: [] });
  ok(t.view<V<"superlatives">>("p1").packs.join() === "spicy", "at least one pack stays on");
  t.g("p0", "config", { packs: ["year"] });
  ok(t.view<V<"superlatives">>("p1").packs.join() === "spicy", "nobody looks back on the year in July");
  t.g("p0", "config", { total: 7 });
  ok(t.view<V<"superlatives">>("p1").total === 12, "an award count that isn't offered changes nothing");
  ok(!v.quiet, "the host's voice is on");
  t.g("p1", "config", { quiet: true });
  ok(!t.view<V<"superlatives">>("p1").quiet, "only the host turns it off");
  t.g("p0", "config", { quiet: true });
  ok(t.view<V<"superlatives">>("p1").quiet === true && t.view<V<"superlatives">>("p1").total === 12, "off, for every screen, with the rest as it was");
  ok(nothing(t.g("p1", "start")), "only the host starts");
  t.g("p0", "start");
  v = t.view<V<"superlatives">>("p1");
  ok(v.phase === "vote" && v.round === 1 && v.total === 12, "started: voting on round 1 of 12");
  const spicy = deckFor(["spicy"]).map((i) => SUPER_TITLES[i].zh);
  ok(spicy.includes(v.title.zh), "the title comes from the pack picked");
  t.g("p0", "skip");
  ok(spicy.includes(t.view<V<"superlatives">>("p1").title.zh), "and so does the next one");
  ok(nothing(t.g("p0", "config", { total: 5 })), "no setting up once started");
}));

test("superlatives: at the turn of the year a table starts with 年终盘点, and every other title is the year's", ownDice(() => {
  const day = (s: string) => yearTurns(Date.parse(`${s}T20:00:00Z`));
  ok(["2026-11-30", "2027-02-21", "2027-07-01"].every((s) => day(s) === ""), "out of season it isn't there");
  ok(["2026-12-01", "2026-12-14", "2027-01-11", "2027-02-20"].every((s) => day(s) === "offered"), "from December to the Lunar New Year it can be picked");
  ok(["2026-12-15", "2026-12-31", "2027-01-10"].every((s) => day(s) === "on"), "and from mid December to early January a table starts with it");
  ok(yearTurns(Date.parse("2026-12-15T06:59:00Z")) === "offered" && yearTurns(Date.parse("2026-12-15T07:00:00Z")) === "on", "by the day in Vancouver");
  const t = setup(3);
  const see = () => t.view<V<"superlatives">>("p1");
  t.act("p0", { a: "start", game: "superlatives" });
  ok(see().packs.join() === "year,table,vancouver", "New Year's Eve: the year's in place of the everyday ones");
  t.g("p0", "config", { family: true });
  ok(see().packs.join() === "family,year,table", "with the family too");
  t.g("p0", "config", { family: false });
  t.g("p0", "start");
  const year = new Set(deckFor(["year"]).map((i) => SUPER_TITLES[i].zh));
  const met: boolean[] = [];
  for (let i = 0; i < 8; i++) {
    met.push(year.has(see().title.zh));
    t.g("p0", "skip");
  }
  ok(year.size >= 30 && met.join() === "true,false,true,false,true,false,true,false", "the first title is the year's, then every other one");
}, Date.UTC(2026, 11, 31, 20)));

test("superlatives: other packs, or another way to play, in the middle of the night and at its end", ownDice(() => {
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const t = setup(4);
  const see = (pid = "p1") => t.view<V<"superlatives">>(pid);
  const of = (...packs: string[]) => new Set(deckFor(packs).map((i) => SUPER_TITLES[i].zh));
  const everyone = (to: (pid: string) => string) => ["p0", "p1", "p2", "p3"].forEach((pid) => t.g(pid, "vote", { target: to(pid), ballot: see().ballot }));
  const award = () => {
    everyone((pid) => (pid === "p2" ? "p3" : "p2"));
    t.g("p0", "open");
    t.g("p0", "toast");
  };
  t.act("p0", { a: "start", game: "superlatives" });
  t.g("p0", "config", { packs: ["daily", "vancouver"] });
  t.g("p0", "start");
  const met = [see().title.zh];
  const ballot = see().ballot;
  ok(nothing(t.g("p1", "config", { packs: ["spicy"] })) && see().packs.join() === "daily,vancouver", "only the host changes it");
  // nobody has voted: the title on the sign is one of the new kind at once
  t.g("p0", "config", { packs: ["daily", "spicy"] });
  met.push(see().title.zh);
  ok(see().packs.join() === "daily,spicy" && see().round === 1 && see().ballot === ballot + 1 && of("spicy").has(see().title.zh), "the pack just picked comes first, on a ballot of its own");
  // somebody has: this award stays as it is, the next one is of the new kind
  t.g("p1", "vote", { target: "p2", ballot: see().ballot });
  t.g("p0", "config", { packs: ["work"] });
  ok(see().title.zh === met[1] && see().voted.length === 1, "a title someone has voted on stays");
  award();
  t.g("p0", "next");
  met.push(see().title.zh);
  ok(see().round === 2 && of("work").has(see().title.zh), "and the next one is from the new pack");
  // the other way to play: from the next round when this one is under way, and nothing hidden comes out by it
  everyone((pid) => (pid === "p2" ? "p3" : "p2"));
  t.g("p0", "config", { mode: "whisper" });
  ok(see().phase === "open" && see("p3").winners.length === (see().opener === "p3" ? 1 : 0), "an envelope on its way isn't touched");
  t.g("p0", "open");
  t.g("p0", "toast");
  t.g("p0", "next");
  ok(see().phase === "ask" && see().asker === "p0" && see().round === 3 && see("p0").title.zh !== "？？？", "the next one is read by one of them alone");
  t.g("p0", "name", { target: "p2" });
  t.g("p0", "config", { mode: "vote" });
  ok(see().phase === "dare" && see().title.zh === "？？？" && see("p2").title.zh === "？？？", "back to voting: the title nobody has paid for stays hidden");
  t.g("p2", "peek", { yes: false });
  t.g("p0", "next");
  ok(see().phase === "vote" && see().round === 4, "and the next one is a vote again");
  award();
  t.g("p0", "next");
  award();
  t.g("p0", "next");
  ok(see().phase === "ceremony" && see().total === 5, "the photograph after five");
  t.g("p0", "toast");
  // a few more, of another kind
  t.g("p0", "more", { n: 8, packs: ["family"], mode: "vote" });
  ok(see().phase === "vote" && see().round === 6 && see().total === 13 && see().packs.join() === "family" && of("family").has(see().title.zh), "eight more, from the pack picked for them");
  // nothing the night has met comes back while there is more
  const family = new Set<string>();
  for (let k = 0; k < 40; k++) {
    t.g("p0", "skip");
    t.g("p0", "config", { packs: k % 2 ? ["family"] : ["family", "work"] });
    if (family.has(see().title.zh)) break;
    family.add(see().title.zh);
  }
  ok(family.size >= of("family").size - 4, `other packs don't bring back what tonight has had (${family.size} different ones in a row)`);
}));

test("superlatives: what the host's phone met on other nights comes after all the others", ownDice(() => {
  const t = setup(3);
  const see = () => t.view<V<"superlatives">>("p1");
  const all = deckFor(["vancouver"]);
  const fresh = all.slice(-5);
  const met = all.slice(0, -5).reverse();
  t.act("p0", { a: "start", game: "superlatives" });
  t.g("p0", "config", { packs: ["vancouver"] });
  t.g("p1", "start", { met: fresh });
  ok(see().phase === "setup", "nobody but the host brings them");
  // (a list from who knows where: what isn't a title is left out)
  t.g("p0", "start", { met: [...met, met[0], -1, 2.5, "7", null, SUPER_TITLES.length] });
  const order: number[] = [];
  for (let k = 0; k < all.length; k++) {
    order.push(SUPER_TITLES.findIndex((x) => x.zh === see().title.zh));
    t.g("p0", "skip");
  }
  ok([...order.slice(0, 5)].sort().join() === [...fresh].sort().join(), "the five nobody has seen come first");
  ok(order.slice(5).join() === met.join(), "then the others, the one met longest ago first");
  const u = setup(3);
  u.act("p0", { a: "start", game: "superlatives" });
  u.g("p0", "start", { met: "everything" });
  ok(u.view<V<"superlatives">>("p1").phase === "vote", "a list that isn't one starts the night all the same");
}));

test("superlatives: 收场, the photograph before the last award, wherever the night is", ownDice(() => {
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const table = (config: Record<string, unknown> = {}) => {
    const t = setup(4);
    t.act("p0", { a: "start", game: "superlatives" });
    t.g("p0", "config", config);
    const see = (pid = "p0") => t.view<V<"superlatives">>(pid);
    const cups = () => Object.values(see().awards).flat().length;
    const vote = (...who: string[]) => who.forEach((pid) => t.g(pid, "vote", { target: pid === "p2" ? "p3" : "p2", ballot: see().ballot }));
    const all = ["p0", "p1", "p2", "p3"];
    const award = () => (vote(...all), t.g("p0", "open"), t.g("p0", "toast"));
    return { ...t, see, cups, vote, all, award };
  };
  let t = table();
  ok(nothing(t.g("p0", "photo")), "nothing to photograph at the setup");
  t.g("p0", "start");
  t.vote("p1");
  ok(nothing(t.g("p0", "photo")) && t.see().phase === "vote", "nor before anybody has an award");
  t.g("p0", "next");
  t.vote("p0", "p2", "p3");
  t.g("p0", "open");
  t.g("p0", "toast");
  const first = t.see().title.zh;
  ok(nothing(t.g("p1", "photo")) && t.see().phase === "reveal", "only the host calls it");
  // between two awards
  let drunk = t.pens().length;
  t.g("p0", "photo");
  ok(t.see().phase === "ceremony" && t.see().round === 1 && t.see().total === 1 && t.see("p3").awards.p2?.[0].zh === first && t.cups() === 1, "after the first award: the photograph, one of one");
  ok(t.see("p3").nods.p2 === 3 && t.see().stampAt === clock + 15_000 && t.pens().length === drunk, "with everything the last titles are worked out from, and the toast still to come");
  ok(nothing(t.g("p0", "photo")), "once");
  t.advance(15_100);
  ok(t.pens().length === drunk + 1 && t.pens()[drunk].kind === "everyone", "the toast lands on it");
  // on from there, and again in the middle of a vote: the title nobody has won goes
  t.g("p0", "more", { n: 5 });
  ok(t.see().phase === "vote" && t.see().round === 2 && t.see().total === 6, "five more after it");
  const dropped = t.see().title.zh;
  t.vote("p1", "p3");
  t.g("p0", "photo");
  ok(t.see().phase === "ceremony" && t.see().round === 1 && t.see().total === 1 && t.cups() === 1, "two votes in: that award is nobody's");
  t.advance(50_000);
  ok(t.see().phase === "ceremony" && t.cups() === 1, "and the ballot's clock running out changes nothing");
  t.g("p0", "more", { n: 5 });
  ok(t.see().round === 2 && t.see().title.zh !== dropped, "the next one is another title, with its number");
  // everybody has voted, the card is still in its envelope: theirs all the same
  t.vote(...t.all);
  ok(t.see().phase === "open", "the envelope");
  t.g("p0", "photo");
  ok(t.see().phase === "ceremony" && t.see().round === 2 && t.see().total === 2 && t.see().awards.p2?.length === 2 && t.see().nods.p2 === 6 && t.see().hits.p1 === 2, "opened for the photograph, its votes counted");
  t.advance(17_000);
  ok(t.see().phase === "ceremony" && t.cups() === 2, "and it isn't given twice by the envelope's clock");
  // the winner has only just come up: their sip doesn't land on the photograph
  t.g("p0", "more", { n: 5 });
  t.vote(...t.all);
  t.g("p0", "open");
  drunk = t.pens().length;
  t.g("p0", "photo");
  t.advance(9100);
  ok(t.see().round === 3 && t.cups() === 3 && t.pens().length === drunk, "nobody's sip lands on it");
  t.g("p0", "toast");
  ok(t.pens().length === drunk + 1 && t.pens()[drunk].kind === "everyone", "only the whole table's");

  // paranoia: a title nobody has been named for goes; one that is on a shelf stays, and comes out
  t = table({ mode: "whisper" });
  t.g("p0", "start");
  ok(nothing(t.g("p0", "photo")), "paranoia: nobody named yet");
  t.g("p0", "name", { target: "p1" });
  t.g("p0", "photo");
  ok(t.see("p3").phase === "ceremony" && t.see("p3").round === 1 && t.see("p3").awards.p1?.[0].by === "p0" && t.see("p3").awards.p1[0].zh !== "？？？", "paranoia: named, still wondering: everybody reads it on the photograph");
  t.advance(46_000);
  ok(t.see().phase === "ceremony", "paranoia: their clock is off");
  t.g("p0", "more", { n: 5 });
  ok(t.see().phase === "ask" && t.see().asker === "p1" && t.see().round === 2, "paranoia: on from there");
  t.g("p0", "photo");
  ok(t.see().phase === "ceremony" && t.see().round === 1 && t.cups() === 1, "paranoia: in the middle of reading one");
  t.advance(61_000);
  ok(t.see().phase === "ceremony", "paranoia: nobody is handed a title any more");
}));

test("superlatives: everybody goes home with a title of their own, those who shared every award too", () => {
  const a = (zh: string, n: number) => ({ zh, en: zh, n });
  const both = [a("厨神", 2), a("睡神", 3), a("舞王", 2)];
  const night = (awards: Record<string, ReturnType<typeof a>[]>) => lastTitles({ ids: ["p0", "p1", "p2", "p3"], awards, hits: { p3: 3 }, nods: { p0: 7, p1: 7, p2: 3, p3: 1 }, threw: {}, rounds: 4 });
  let v = night({ p0: both, p1: both });
  ok(v.p0.title.zh === "睡神" && v.p1.title.zh === "舞王", "both won the same three: one takes the biggest, the other the next");
  v = night({ p0: both, p2: [a("睡神", 3)] });
  ok(v.p2.title.zh === "睡神" && v.p0.title.zh === "舞王", "whoever has only that one keeps it");
  v = night({ p0: [a("厨神", 2)], p1: [a("厨神", 2)] });
  ok(v.p0.title.zh === "厨神" && v.p1.title.zh === "厨神", "one award between two is both of theirs");
  ok(new Set(Object.values(v).map((x) => x.title.zh)).size === 3 && v.p3.title.zh === "读心术大师", "and the rest have theirs");
});

test("superlatives: the host's family mode: no 18+ pack, no titles about drinking", ownDice(() => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "superlatives" });
  t.g("p1", "config", { family: true });
  ok(!t.view<V<"superlatives">>("p1").family, "only the host's phone says so");
  t.g("p0", "config", { family: true });
  let v = t.view<V<"superlatives">>("p1");
  ok(v.family && v.packs.join() === "family,daily,table", "family mode starts with packs of its own");
  t.g("p0", "config", { packs: ["spicy"] });
  ok(t.view<V<"superlatives">>("p1").packs.join() === "family,daily,table", "the 18+ pack isn't offered");
  t.g("p0", "config", { packs: ["table"], total: 12 });
  t.g("p0", "start");
  const drinks = new Set(deckFor(["table"]).filter((i) => !deckFor(["table"], true).includes(i)).map((i) => SUPER_TITLES[i].zh));
  ok(drinks.size >= 5 && drinks.has("千杯不醉奖"), "the table pack has titles about drinking");
  let met = 0;
  for (let i = 0; i < deckFor(["table"], true).length; i++) {
    v = t.view<V<"superlatives">>("p1");
    if (drinks.has(v.title.zh)) met++;
    t.g("p0", "skip");
  }
  ok(met === 0, "a whole deck of it goes by without one");
}));

test("superlatives: secret votes, the envelope, the award, the photograph", ownDice(() => {
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const t = setup(4);
  const see = (pid: string) => t.view<V<"superlatives">>(pid);
  t.act("p0", { a: "start", game: "superlatives" });
  t.g("p0", "start");
  let v = see("p1");
  ok(v.phase === "vote" && v.round === 1, "voting on round 1");
  t.g("p1", "vote", { target: "p1" });
  ok(see("p1").myVote === null, "no voting for yourself");
  t.g("p0", "vote", { target: "p2" });
  t.g("p1", "vote", { target: "p2" });
  t.g("p2", "vote", { target: "p3" });
  ok(see("p3").counts === null, "counts stay hidden while voting");
  t.g("p3", "vote", { target: "p2" });
  // everyone voted: the winner is in an envelope, for one of the table to open
  ok(see("p3").phase === "open" && see("p3").opener === "p0", "everyone voted: p0 has the envelope");
  ok(see("p0").winners[0] === "p2" && see("p0").counts?.p2 === 3, "the card on p0's phone says p2, with 3 votes");
  ok(["p1", "p2", "p3", "tv"].every((x) => see(x).counts === null && !see(x).winners.length && !Object.keys(see(x).awards).length), "nobody else's phone, nor the big screen, knows yet");
  // the presenter's finger: every other screen hears how far the card is out, nothing is stored
  let o = t.g("p0", "pull", { p: 0.42 });
  ok(!o.changed && !o.persist && o.events.length === 1 && o.events[0].k === "fx" && o.events[0].fx === "pull" && o.events[0].pid === "p0" && o.events[0].data?.[0] === 42, "the card 42% out: an event, nothing saved");
  ok(t.g("p0", "pull", { p: 7 }).events.every((e) => e.k === "fx" && e.data?.[0] === 100) && nothing(t.g("p0", "pull", { p: "x" })), "never more than all the way; nonsense says nothing");
  ok(nothing(t.g("p1", "pull", { p: 0.9 })), "only the presenter pulls");
  t.g("p1", "open");
  ok(see("p1").phase === "open", "and only the presenter opens it (or the host, for them)");
  ok(nothing(t.g("p1", "throw", { kind: 0 })), "nothing flies before there is a winner");
  t.g("p0", "open");
  v = see("p1");
  ok(v.phase === "reveal" && v.winners[0] === "p2" && v.counts?.p2 === 3, "it is out: p2 wins with 3");
  ok(v.awards.p2?.length === 1 && v.awards.p2[0].n === 3, "p2 holds the award, with its 3 votes");
  ok(v.hits.p0 === 1 && v.hits.p1 === 1 && v.hits.p3 === 1 && !v.hits.p2 && v.streak === 1, "the three who voted p2 each hit once; p2's first award in a row");
  // the house throws things: events, counted, never faster than a hand
  o = t.g("p1", "throw", { kind: 3 });
  ok(!o.changed && !o.persist && o.events.length === 1 && o.events[0].k === "fx" && o.events[0].fx === "throw" && o.events[0].data?.[0] === 3, "p1 throws a tomato: an event, nothing saved");
  ok(nothing(t.g("p1", "throw", { kind: 0 })), "a second one in the same instant doesn't count");
  clock += 100;
  ok(t.g("p1", "throw", { kind: 0 }).events.length === 1, "a moment later it does");
  ok(nothing(t.g("p2", "throw", { kind: 0 })), "whoever won has their hands full");
  ok(nothing(t.g("p3", "throw", { kind: 9 })) && nothing(t.g("p3", "throw", { kind: 1.5 })), "only what the house has to throw");
  // the stamp comes by itself, or the host calls it; until it has landed the host can't move on
  ok(v.stampAt === clock - 100 + 9000, "the view says when the winner's stamp lands");
  t.g("p0", "next");
  ok(see("p0").phase === "reveal" && !t.pens().length, "next before the stamp: still the winner's moment");
  ok(nothing(t.g("p1", "toast")), "only the host calls the stamp");
  t.g("p0", "toast");
  ok(t.pens().some((p) => p.who.includes("p2") && p.kind === "sip"), "the host calls it: the winner drinks");
  ok(see("p0").stampAt === 0 && nothing(t.g("p0", "toast")), "landed: nothing pending in the view, and it lands once");
  t.advance(10_000);
  ok(t.pens().length === 1, "the alarm it was set for doesn't bring a second");
  // a tie, opened by the clock
  t.g("p0", "next");
  v = see("p0");
  ok(v.phase === "vote" && v.round === 2 && v.ballot === 2, "next after the stamp: round 2, ballot 2");
  // a vote for the ballot before (a phone that came back and still showed the last award) is dropped
  t.g("p0", "vote", { target: "p1", ballot: 1 });
  ok(see("p0").myVote === null, "a vote on an older ballot doesn't count");
  t.g("p0", "vote", { target: "p1", ballot: 2 });
  t.g("p1", "vote", { target: "p0" });
  t.advance(46_000);
  ok(see("p0").phase === "open" && see("p0").opener === "p1", "time's up: the next seat, p1, has the envelope");
  t.advance(16_100);
  v = see("p0");
  ok(v.phase === "reveal" && v.winners.length === 2, "a presenter who doesn't pull: it comes out by itself, a tie with two winners");
  ok(v.streak === 0 && v.hits.p0 === 2 && v.hits.p1 === 2, "a tie: no streak; both voters hit (each voted a winner)");
  const s = t.eng.d.game!.s as { round: number; total: number };
  s.round = s.total;
  t.advance(9100);
  ok(t.pens().length === 2 && t.pens()[1].who.length === 2, "left alone, the stamp lands 9 s in");
  ok(!Object.keys(see("p0").nods).length && !Object.keys(see("p0").threw).length, "nobody hears how the votes add up before the end");
  t.g("p0", "next");
  v = see("p3");
  ok(v.phase === "ceremony", "after the last round: the photograph");
  ok(v.nods.p2 === 3 && v.nods.p3 === 1 && v.nods.p1 === 1 && v.threw.p1 === 2 && !v.threw.p2, "with what everyone's title is worked out from: all the votes, all the throwing");
  t.g("p0", "more");
  ok(see("p0").phase === "ceremony", "more awards 0 s in: the toast hasn't landed, still the photograph");
  t.g("p0", "toast");
  ok(t.pens().length === 3 && t.pens()[2].kind === "everyone" && t.pens()[2].who.length === 4, "the host calls the whole table's toast");
  t.g("p0", "more");
  ok(see("p0").phase === "vote", "a few more rounds after it");
  t.g("p0", "custom", { text: "最会点歌" });
  v = see("p0");
  ok(v.custom && v.title.zh === "最会点歌", "the host can write a title");
  ok(v.ballot === 4, "a title the host wrote is a new ballot");
}));

test("superlatives: 来真的, whoever wins a 特辣 title proves it and the others drink, or doesn't and has two", ownDice(() => {
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const t = setup(4);
  const see = (pid = "p1") => t.view<V<"superlatives">>(pid);
  const last = () => t.pens()[t.pens().length - 1];
  /** everyone votes for p2 (p2 for p3), and the host opens it */
  const award = () => {
    for (const pid of ["p0", "p1", "p2", "p3"]) t.g(pid, "vote", { target: pid === "p2" ? "p3" : "p2", ballot: see().ballot });
    t.g("p0", "open");
  };
  t.act("p0", { a: "start", game: "superlatives" });
  t.g("p0", "config", { packs: ["extreme"], total: 8 });
  t.g("p0", "start");
  ok(see().phase === "vote" && !see().real, "nothing is asked before there is a winner");
  award();
  ok(see().phase === "reveal" && see().winners.join() === "p2" && see().real === "asked", "the winner is asked");
  ok(nothing(t.g("p1", "real", { yes: true })) && nothing(t.g("p2", "real", { yes: "sure" })), "it is theirs to say, yes or no");
  t.advance(10_000);
  ok(see().real === "asked" && !t.pens().length, "and there is time to think: no sip falls on them after nine seconds");
  t.g("p0", "next");
  ok(see().phase === "reveal", "the host can't go on over it");
  // they are at it, and they do it
  t.g("p2", "real", { yes: true });
  ok(see().real === "on" && see("p3").real === "on" && !t.pens().length, "they are at it, on every phone");
  t.g("p0", "real", { yes: true });
  ok(see().real === "done" && t.pens().length === 1 && last().kind === "sip" && [...last().who].sort().join() === "p0,p1,p3", "done: everybody else drinks");
  ok(nothing(t.g("p2", "real", { yes: false })), "and it is settled once");
  t.g("p0", "next");
  ok(see().phase === "vote" && see().round === 2 && !see().real, "on to the next");
  // too shy
  award();
  t.g("p2", "real", { yes: false });
  ok(see().real === "no" && t.pens().length === 2 && last().kind === "two" && last().who.join() === "p2", "too shy: two sips");
  t.g("p0", "next");
  // tried, and the table wasn't convinced
  award();
  t.g("p0", "real", { yes: true });
  t.g("p0", "real", { yes: false });
  ok(last().kind === "two" && last().who.join() === "p2" && t.pens().length === 3, "it didn't count: two sips as well (the host can say either for them)");
  t.g("p0", "next");
  // nobody says a word
  award();
  t.advance(45_100);
  ok(see().real === "no" && last().kind === "two" && t.pens().length === 4, "45 seconds of silence are a no");
  t.g("p0", "next");
  award();
  t.g("p2", "real", { yes: true });
  t.advance(120_100);
  ok(see().real === "done" && last().kind === "sip" && last().who.length === 3 && t.pens().length === 5, "two minutes at it with nobody saying otherwise are a yes");
  t.g("p0", "next");
  // a title the table wrote itself asks nothing, nor does one from any other pack
  t.g("p0", "custom", { text: "今晚最会点歌" });
  award();
  ok(!see().real, "nobody has to prove what the table wrote");
  t.advance(9100);
  ok(last().kind === "sip" && last().who.join() === "p2", "a sip, as ever");
  t.g("p0", "config", { packs: ["spicy"] });
  t.g("p0", "next");
  award();
  ok(!see().real, "辣 is only a title");
  t.g("p0", "toast");
  t.g("p0", "config", { packs: ["extreme"] });
  t.g("p0", "next");
  // the one who was to do it goes home
  award();
  t.g("p2", "real", { yes: true });
  const before = t.pens().length;
  t.act("p2", { a: "leave" });
  ok(!see().real && !t.pens().slice(before).some((p) => p.who.length && !p.who.includes("p2")), "gone home in the middle of it: nobody drinks for that");
  t.g("p0", "next");
  ok(see().phase === "ceremony" && see().proved?.p2 === 2 && !see().proved?.p1, "the photograph knows who proved it, and how often");
}));

test("superlatives: AI 写你们的奖, titles about the people here come first; who one was about is told after the winner, and drinks if it wasn't them", ownDice(() => {
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const t = setup(4);
  const see = (pid = "p1") => t.view<V<"superlatives">>(pid);
  const last = () => t.pens()[t.pens().length - 1];
  const made = (zh: string, about: string | null) => ({ zh, en: `${zh} in English`, about });
  const award = (to: string) => {
    for (const pid of ["p0", "p1", "p2", "p3"]) if (see().phase === "vote") t.g(pid, "vote", { target: pid === to ? "p0" : to, ballot: see().ballot });
    t.g("p0", "open");
  };
  t.act("p0", { a: "start", game: "superlatives" });
  t.g("p0", "config", { packs: ["daily"], total: 12 });
  ok(nothing(t.g("p1", "made", { titles: [made("五分钟后到", "p2")] })) && nothing(t.g("p0", "made", { titles: "五分钟后到" })) && nothing(t.g("p0", "made", { titles: [null, { zh: "没有英文" }] })), "only the host's phone brings them, and only titles");
  t.g("p0", "made", { titles: [made("五分钟后到", "p2"), made("外卖备注诗人", "p1"), made("全桌都不洗碗", null), made("手机壳收藏家", "nobody"), made("停车位雷达", "p3")] });
  ok(see().phase === "setup" && see().made === 5, "they wait for the show");
  t.g("p0", "start");
  ok(see().title.zh === "五分钟后到" && see().title.en === "五分钟后到 in English" && see().ours === "one" && !see().custom && see().made === 4, "the first of them is up, in both languages");
  ok(!JSON.stringify(see("p2")).includes('"about":"p2"') && see().about === null, "and nobody's phone is told who it is about");

  // the table picks somebody else
  award("p3");
  ok(see().phase === "reveal" && see().winners.join() === "p3" && see().about === null && !see().real, "the winner first: not a word about who it was about");
  t.advance(6900);
  ok(see().about === null && !t.pens().length, "they have the stage");
  t.advance(200);
  ok(see().about === "p2" && !t.pens().length, "then everyone is told, before anyone drinks");
  t.advance(8900);
  ok(!t.pens().length, "and has time to laugh");
  t.advance(300);
  ok(t.pens().length === 1 && last().kind === "sip" && [...last().who].sort().join() === "p2,p3" && last().note.zh === "五分钟后到", "the winner drinks, and so does the one it was about");
  ok(see().awards.p3?.length === 1 && !see().awards.p2, "the award stays with whoever the table picked");

  // the table picks the right one, and the host asks
  t.g("p0", "next");
  ok(see().title.zh === "外卖备注诗人" && see().round === 2 && see().about === null, "on to the next of them");
  award("p1");
  ok(nothing(t.g("p1", "tell")), "the host asks, not the winner");
  t.g("p0", "tell");
  ok(see().about === "p1" && nothing(t.g("p0", "tell")), "told, once");
  t.g("p0", "toast");
  ok(t.pens().length === 2 && last().who.join() === "p1", "nobody else drinks");

  // about the whole table: nothing to tell
  t.g("p0", "next");
  ok(see().title.zh === "全桌都不洗碗" && see().ours === "all", "one about all of them");
  award("p2");
  t.advance(9100);
  ok(see().about === null && last().who.join() === "p2" && t.pens().length === 3, "the winner's sip after nine seconds, as ever");
  t.g("p0", "next");
  ok(see().title.zh === "手机壳收藏家" && see().ours === "all", "one about somebody who isn't here is about nobody in particular");
  t.g("p0", "skip");
  ok(see().title.zh === "停车位雷达" && see().made === 0, "another one: the next of them");

  // other packs in the middle of it: they take turns
  t.g("p0", "config", { packs: ["work"] });
  ok(!see().ours && see().made === 1 && SUPER_PACK[SUPER_TITLES.findIndex((x) => x.zh === see().title.zh)] === "work", "other packs were asked for: one of theirs is up at once, and ours is kept");
  t.g("p0", "skip");
  ok(see().title.zh === "停车位雷达" && see().ours === "one", "then it is ours again");
  t.g("p0", "custom", { text: "今晚最会点歌" });
  ok(see().ours === "" && see().custom, "what the table writes itself is about whoever they like");
  t.g("p0", "made", { titles: [made("雨天不打伞", "p3"), made("群里潜水员", "p2"), made("表情包批发商", "p3"), made("火锅底料鉴定师", "p1")] });
  ok(see().title.zh === "雨天不打伞" && see().made === 3, "new ones in the middle of the night: at once, while nobody has voted");
  award("p1");
  t.act("p3", { a: "leave" });
  ok(see().phase === "reveal" && see().ours === "all" && see().about === null, "the one it was about has gone home: nothing to tell");
  t.g("p0", "toast");
  ok(last().who.join() === "p1", "and nobody drinks for them");
  t.g("p0", "next");
  ok(see().title.zh === "群里潜水员", "on with the next");
  t.g("p0", "skip");
  ok(see().title.zh === "火锅底料鉴定师" && see().made === 0, "the ones about whoever left went with them");

  // the photograph in the middle of it: nothing is told afterwards
  for (const pid of ["p0", "p1", "p2"]) if (see().phase === "vote") t.g(pid, "vote", { target: pid === "p2" ? "p0" : "p2", ballot: see().ballot });
  t.g("p0", "open");
  t.g("p0", "photo");
  const pens = t.pens().length;
  t.advance(7500);
  ok(see().phase === "ceremony" && see().about === null && t.pens().length === pens, "收场: the photograph, and no line from before it");

  // paranoia: the title is the asker's alone, and so is that it was written about somebody here
  const u = setup(3);
  const at = (pid: string) => u.view<V<"superlatives">>(pid);
  u.act("p0", { a: "start", game: "superlatives" });
  u.g("p0", "config", { mode: "whisper" });
  u.g("p0", "made", { titles: [made("五分钟后到", "p2")] });
  u.g("p0", "start");
  ok(at("p0").title.zh === "五分钟后到" && at("p0").ours === "one" && at("p1").ours === "" && at("p1").title.zh === "？？？", "who isn't to read it isn't told anything about it");
  // family mode: what was written for another kind of table goes
  const w = setup(3);
  w.act("p0", { a: "start", game: "superlatives" });
  w.g("p0", "made", { titles: [made("三杯就倒", "p2")] });
  w.g("p0", "config", { family: true });
  w.g("p0", "start");
  ok(!w.view<V<"superlatives">>("p0").ours && w.view<V<"superlatives">>("p0").made === 0, "全家模式: not what was written before it was on");
}));

test("superlatives: the presenter leaves, or their phone is off: someone else has the envelope", ownDice(() => {
  const t = setup(4);
  const see = (pid: string) => t.view<V<"superlatives">>(pid);
  t.act("p0", { a: "start", game: "superlatives" });
  t.g("p0", "start");
  const vote = (ids: string[]) => ids.forEach((pid) => t.g(pid, "vote", { target: pid === "p3" ? "p0" : "p3" }));
  vote(["p0", "p1", "p2", "p3"]);
  ok(see("p1").opener === "p0", "p0 has the first envelope");
  t.g("p0", "open");
  t.g("p0", "toast");
  t.g("p0", "next");
  t.eng.setOnline("p1", false);
  t.eng.flush();
  vote(["p0", "p1", "p2", "p3"]);
  ok(see("p0").opener === "p2", "p1's phone is off: the next one to p2");
  t.act("p2", { a: "leave" });
  ok(see("p0").phase === "open" && ["p0", "p3"].includes(see("p0").opener ?? ""), "p2 leaves with it: someone still here has it");
  t.g("p0", "open");
  ok(see("p0").phase === "reveal", "and the host may open it for whoever has it");
}));

test("superlatives: the same winner award after award counts a streak; another winner starts over", ownDice(() => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "superlatives" });
  t.g("p0", "start");
  const round = (winner: string) => {
    for (const pid of ["p0", "p1", "p2"]) if (pid !== winner) t.g(pid, "vote", { target: winner });
    const other = ["p0", "p1", "p2"].find((pid) => pid !== winner)!;
    t.g(winner, "vote", { target: other });
    t.g("p0", "open");
    const v = t.view<V<"superlatives">>("p0");
    t.g("p0", "toast");
    t.g("p0", "next");
    return v;
  };
  ok(round("p1").streak === 1, "p1 wins: one in a row");
  ok(round("p1").streak === 2, "p1 again: two");
  const v = round("p1");
  ok(v.streak === 3 && v.hits.p0 === 3 && v.hits.p2 === 3 && !v.hits.p1, "three in a row for p1; p0 and p2 called every one");
  ok(round("p2").streak === 1, "p2 wins: the streak starts over");
  ok(t.view<V<"superlatives">>("p0").streak === 0, "the streak is a reveal thing: 0 while voting");
}));

test("superlatives: paranoia, one person reads the title and names someone, who pays a sip to see it or passes", ownDice(() => {
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const t = setup(4);
  t.act("p0", { a: "start", game: "superlatives" });
  t.g("p0", "config", { mode: "whisper", total: 5 });
  ok(t.view<V<"superlatives">>("p1").mode === "whisper", "the host picks paranoia");
  t.g("p0", "start");
  let v = t.view<V<"superlatives">>("p0");
  const title = v.title;
  ok(v.phase === "ask" && v.asker === "p0" && v.title.zh !== "？？？", "the host asks first and reads the title");
  ok(t.view<V<"superlatives">>("p1").title.zh === "？？？" && t.view<V<"superlatives">>("p1").asker === "p0", "the others see who is reading, not what");
  ok(nothing(t.g("p1", "name", { target: "p2" })) || t.view<V<"superlatives">>("p0").phase === "ask", "only the asker names");
  t.g("p0", "name", { target: "p0" });
  ok(t.view<V<"superlatives">>("p0").phase === "ask", "not themselves");
  t.g("p0", "name", { target: "p2" });
  v = t.view<V<"superlatives">>("p2");
  ok(v.phase === "dare" && v.named === "p2" && v.title.zh === "？？？" && v.awards.p2?.length === 1, "p2 is named: on the spot, title still hidden, the award on p2's shelf");
  ok(t.view<V<"superlatives">>("p0").title.zh === title.zh, "the asker still reads it");
  t.g("p1", "peek", { yes: true });
  ok(t.view<V<"superlatives">>("p0").phase === "dare", "only the one named answers");
  t.g("p2", "peek", { yes: true });
  v = t.view<V<"superlatives">>("p2");
  ok(v.phase === "peek" && v.seen === true && v.title.zh === title.zh, "p2 pays: now p2 reads it");
  ok(t.view<V<"superlatives">>("p3").title.zh === "？？？", "p3 still doesn't");
  ok(v.stampAt === clock + 600, "the sip lands 0.6 s in");
  t.g("p0", "next");
  ok(t.view<V<"superlatives">>("p0").phase === "peek", "the host can't move on under the sip");
  t.advance(700);
  const pen = t.pens().slice(-1)[0];
  ok(pen && pen.who.join() === "p2" && pen.kind === "sip" && pen.note?.zh !== title.zh, "p2 drinks; the stamp doesn't give the title away");
  t.g("p0", "next");
  v = t.view<V<"superlatives">>("p2");
  ok(v.phase === "ask" && v.round === 2 && v.asker === "p2" && v.title.zh !== "？？？", "round 2: the one named asks, and reads");
  ok(t.view<V<"superlatives">>("p0").title.zh === "？？？", "the host no longer reads it");
  // the asker swaps the title, then names p3, who passes
  const swapped = v.title.zh;
  t.g("p2", "skip");
  ok(t.view<V<"superlatives">>("p2").title.zh !== swapped && t.view<V<"superlatives">>("p2").phase === "ask", "the asker can swap the title");
  t.g("p2", "name", { target: "p3" });
  t.g("p3", "peek", { yes: false });
  v = t.view<V<"superlatives">>("p3");
  ok(v.phase === "peek" && v.seen === false && v.title.zh === "？？？" && v.stampAt === 0 && v.awards.p3?.length === 1, "p3 passes: still in the dark, no sip, the title on the shelf all the same");
  t.g("p0", "next");
  ok(t.view<V<"superlatives">>("p0").asker === "p3" && t.view<V<"superlatives">>("p0").round === 3, "round 3: p3 asks");
  // an asker who sits on it: the next seat asks; someone named who doesn't answer: passes
  t.advance(60_100);
  ok(t.view<V<"superlatives">>("p0").asker === "p0" && t.view<V<"superlatives">>("p0").phase === "ask", "a minute on: the next seat reads the title");
  t.g("p0", "name", { target: "p1" });
  t.advance(45_100);
  ok(t.view<V<"superlatives">>("p0").phase === "peek" && t.view<V<"superlatives">>("p0").seen === false, "no answer in 45 s: passed");
  // the one named leaves mid-dare: passed; the ceremony shows every title
  t.g("p0", "next");
  t.g("p1", "name", { target: "p2" });
  t.act("p2", { a: "leave" });
  ok(t.view<V<"superlatives">>("p0").phase === "peek" && t.view<V<"superlatives">>("p0").seen === false, "the one named left: passed");
  t.g("p0", "next");
  ok(t.view<V<"superlatives">>("p0").phase === "ask" && t.view<V<"superlatives">>("p0").round === 5 && t.view<V<"superlatives">>("p0").asker !== "p2", "round 5, with someone still here asking");
  const asker = t.view<V<"superlatives">>("p0").asker!;
  const other = ["p0", "p1", "p3"].find((x) => x !== asker)!;
  t.g(asker, "name", { target: other });
  t.g(other, "peek", { yes: false });
  t.g("p0", "next");
  v = t.view<V<"superlatives">>("p0");
  ok(v.phase === "ceremony" && Object.values(v.awards).flat().every((a) => !!a.by) && Object.values(v.awards).flat().length === 5 && Object.values(v.awards).flat().every((a) => a.zh !== "？？？"), "after five: the ceremony, every title on the shelves, none hidden");
}));

test("superlatives: a skipped title is a new ballot; the winner who leaves still won", ownDice(() => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "superlatives" });
  t.g("p0", "start");
  const ballot = t.view<V<"superlatives">>("p0").ballot;
  t.g("p1", "vote", { target: "p2", ballot });
  t.g("p0", "skip");
  let v = t.view<V<"superlatives">>("p1");
  ok(v.ballot === ballot + 1 && v.voted.length === 0 && v.myVote === null, "the host swapped the title: a fresh ballot, votes cleared");
  t.g("p1", "vote", { target: "p2", ballot });
  ok(t.view<V<"superlatives">>("p1").myVote === null, "a vote on the swapped title's ballot is dropped");
  t.g("p0", "vote", { target: "p2" });
  t.g("p1", "vote", { target: "p2" });
  t.g("p2", "vote", { target: "p0" });
  t.g("p0", "open");
  v = t.view<V<"superlatives">>("p0");
  ok(v.phase === "reveal" && v.winners[0] === "p2", "p2 takes the award");
  // the winner leaves the table during the reveal: the award stays theirs, and nobody else drinks for it
  t.act("p2", { a: "leave" });
  t.advance(9100);
  v = t.view<V<"superlatives">>("p0");
  ok(v.phase === "reveal" && v.winners[0] === "p2" && v.awards.p2?.length === 1, "gone, but still the winner on the reveal and in the awards");
  ok(!t.pens().length, "no stamp for a winner who left");
  t.g("p0", "next");
  ok(t.view<V<"superlatives">>("p0").phase === "vote", "and the host moves on");
}));

import { bestLines, namedOf, presentBeats, RESULT_BEATS, titlesOf, type Played } from "../src/shared/punchline";
import { PUNCH_NAMED, PUNCH_SAFETY, PUNCH_TITLES, withName } from "../src/data/punchline";
test("punchline: writers and audience, the show's phases, sweep, safety, final picks", () => {
  // (the prompts are dealt from the shared random sequence: put it back, or every prompt added here deals the later games other cards)
  const seedWas = seed;
  const t = setup(10);
  t.act("p0", { a: "start", game: "punchline" });
  let v = t.view<V<"punchline">>("p9");
  ok(v.phase === "write" && v.players.length === 8 && v.audience.length === 2 && v.audience.includes("p9"), "eight write, two watch and vote");
  ok(v.mine.length === 0, "the audience gets no prompts");
  ok(t.view<V<"punchline">>("p0").mine.length === 2, "each writer gets two prompts");
  // everyone answers; p1 asks for a stock answer
  for (const pid of t.ids.slice(0, 8))
    for (const m of t.view<V<"punchline">>(pid).mine) t.g(pid, "answer", pid === "p1" ? { k: m.k, safety: true, lang: "en" } : { k: m.k, text: `${pid} answer ${m.k}` });
  v = t.view<V<"punchline">>("p0");
  ok(v.phase === "present" && v.match?.n === 1 && v.match.answers.every((a) => a.text && a.by === null), "all written: the first matchup is presented, names hidden");
  ok(!v.match!.canVote, "no voting during the presentation");
  const beats = presentBeats(v.match!.prompt, v.match!.answers.map((a) => a.text), false);
  ok(v.endsAt - v.phaseAt === beats.end, "a phone works out the same beats as the server, from the words alone");
  t.advance(beats.end + 50);
  v = t.view<V<"punchline">>("p9");
  ok(v.phase === "vote" && v.match!.canVote && v.match!.voters === 8, "then the vote: six writers and the audience");
  const st = t.eng.d.game!.s as { matches: { authors: string[]; order: number[] }[] };
  const m0 = st.matches[0];
  ok(!t.view<V<"punchline">>(m0.authors[0]).match!.canVote, "writers can't vote on their own matchup");
  // everyone votes for slot 0: a clean sweep
  for (const pid of t.ids) if (t.view<V<"punchline">>(pid).match!.canVote) t.g(pid, "vote", { slot: 0 });
  v = t.view<V<"punchline">>("p0");
  ok(v.phase === "result" && v.match!.sweep === 0, "every vote in: result, clean sweep");
  const w = m0.authors[m0.order[0]];
  const l = m0.authors[m0.order[1]];
  const expect = headToHeadPoints([m0.order[0] === 0 ? 8 : 0, m0.order[0] === 0 ? 0 : 8], 1, [false, false]).points;
  ok(v.match!.answers[0].by === w && v.match!.answers[0].votes === 8 && v.scores[w] === Math.max(...expect), `names and points revealed (${v.scores[w]})`);
  t.advance(RESULT_BEATS.points);
  ok(!t.pens().length, "no stamp while the points are still landing");
  t.advance(RESULT_BEATS.stamp - RESULT_BEATS.points + 400);
  ok(t.pens().some((p) => p.who[0] === l && p.kind === "two"), "the swept writer drinks two");
  // play the rest out: everyone votes for the first answer they may pick
  let sawSafety = false;
  for (let i = 0; i < 80 && t.view<V<"punchline">>("p0").phase !== "end"; i++) {
    const cur = t.view<V<"punchline">>("p0");
    if (cur.phase === "write") {
      for (const pid of t.ids) for (const m of t.view<V<"punchline">>(pid).mine) if (!m.done) t.g(pid, "answer", { k: m.k, text: `x${i}` });
    } else if (cur.phase === "vote") {
      for (const pid of t.ids) {
        const mv = t.view<V<"punchline">>(pid).match!;
        if (!mv.canVote) continue;
        const picks = mv.answers.map((a, j) => j).filter((j) => j !== mv.mine && mv.answers[j].text).slice(0, mv.maxVotes);
        for (const j of picks) t.g(pid, "vote", { slot: j });
      }
    } else {
      if (cur.phase === "result" && cur.match!.answers.some((a) => a.safety)) sawSafety = true;
      t.advance(15_000);
    }
  }
  v = t.view<V<"punchline">>("p0");
  ok(sawSafety, "a stock answer is marked at its result");
  ok(v.phase === "end" && v.round === 3 && !!v.winners?.length, "three rounds, then a winner");
  ok(!(v.last ?? []).some((p) => v.audience.includes(p)), "the audience is never last");
  seed = seedWas;
});

test("punchline: final picks toggle, up to three, never your own", () => {
  // (the prompts are dealt from the shared random sequence: put it back, or every prompt added here deals the later games other cards)
  const seedWas = seed;
  const t = setup(5);
  t.act("p0", { a: "start", game: "punchline" });
  const s = t.eng.d.game!.s as { round: number };
  s.round = 3;
  t.g("p0", "next"); // write -> present (empty round 1 ends)
  // jump straight to a final round
  (t.eng.d.game!.s as { phase: string }).phase = "scores";
  t.g("p0", "next");
  let v = t.view<V<"punchline">>("p0");
  ok(v.phase === "write" && v.mine.length === 1, "the final: one prompt for everyone");
  for (const pid of t.ids) t.g(pid, "answer", { k: 0, text: `${pid} final` });
  v = t.view<V<"punchline">>("p0");
  t.advance(v.endsAt - v.phaseAt + 50);
  v = t.view<V<"punchline">>("p0");
  ok(v.phase === "vote" && v.match!.final && v.match!.maxVotes === 3, "three picks each");
  const own = v.match!.mine!;
  t.g("p0", "vote", { slot: own });
  ok(t.view<V<"punchline">>("p0").match!.myVotes.length === 0, "can't pick your own");
  const others = [0, 1, 2, 3, 4].filter((j) => j !== own);
  for (const j of others) t.g("p0", "vote", { slot: j });
  ok(t.view<V<"punchline">>("p0").match!.myVotes.length === 3, "a fourth pick is refused");
  t.g("p0", "vote", { slot: others[0] });
  ok(t.view<V<"punchline">>("p0").match!.myVotes.length === 2, "tap again to take a pick back");
  seed = seedWas;
});

test("punchline: 再来一局 deals on from the same piles, so a table doesn't get its prompts again", () => {
  // (the prompts are dealt from the shared random sequence: put it back, or every prompt added here deals the later games other cards)
  const seedWas = seed;
  type PV = V<"punchline">;
  for (const players of [8, 5]) {
    // two games past the end of the pile, however big the pile grows
    const games = Math.floor(PUNCH_PROMPTS.length / (2 * (players - namedOf(players)))) + 2;
    const t = setup(players);
    t.act("p0", { a: "start", game: "punchline" });
    const played: { h2h: string[]; final: string }[] = [];
    for (let g = 0; g < games; g++) {
      const game = { h2h: [] as string[], final: "" };
      for (let i = 0; i < 200 && t.view<PV>("p0").phase !== "end"; i++) {
        const cur = t.view<PV>("p0");
        if (cur.phase === "write") {
          const prompts = new Map<number, string>();
          for (const pid of t.ids) for (const m of t.view<PV>(pid).mine) prompts.set(m.k, m.prompt.zh);
          if (cur.round < cur.rounds) game.h2h.push(...prompts.values());
          else game.final = [...prompts.values()][0];
          for (const pid of t.ids) for (const m of t.view<PV>(pid).mine) if (!m.done) t.g(pid, "answer", { k: m.k, text: `${pid} ${g}.${i}` });
        } else if (cur.phase === "vote") {
          for (const pid of t.ids) {
            const mv = t.view<PV>(pid).match!;
            if (!mv.canVote) continue;
            const picks = mv.answers.map((_, j) => j).filter((j) => j !== mv.mine && mv.answers[j].text).slice(0, mv.maxVotes);
            for (const j of picks) t.g(pid, "vote", { slot: j });
          }
        } else t.advance(15_000);
      }
      ok(t.view<PV>("p0").phase === "end", `${players} at the table: game ${g + 1} ends`);
      played.push(game);
      t.g("p0", "again", { step: t.view<PV>("p0").step });
    }
    const perGame = 2 * players;
    played.forEach((game, k) => {
      ok(game.h2h.length === perGame && new Set(game.h2h).size === perGame, `${players} at the table: game ${k + 1} has ${perGame} different prompts (${new Set(game.h2h).size})`);
      if (k === 0) return;
      const again = game.h2h.filter((p) => played[k - 1].h2h.includes(p));
      ok(!again.length, `${players} at the table: game ${k + 1} has none of game ${k}'s prompts (${again.join(" / ")})`);
      ok(game.final !== played[k - 1].final, `${players} at the table: game ${k + 1}'s final isn't game ${k}'s (${game.final})`);
    });
    // about one in three is about somebody here: those come from a pile of their own
    const about = 2 * namedOf(players);
    const plain = played.map((game) => game.h2h.filter((p) => PUNCH_PROMPTS.some((c) => c.zh === p)));
    ok(plain.every((x) => x.length === perGame - about), `${players} at the table: ${about} of a game's ${perGame} prompts are about somebody here (${plain.map((x) => perGame - x.length).join(" ")})`);
    const onePass = Math.floor(PUNCH_PROMPTS.length / (perGame - about));
    ok(played.length > onePass, `${players} at the table: the test plays past the end of the pile`);
    const first = plain.slice(0, onePass).flat();
    ok(new Set(first).size === first.length, `${players} at the table: the first ${onePass} games never repeat a prompt`);
    const finals = played.slice(0, PUNCH_FINAL.length).map((game) => game.final);
    ok(new Set(finals).size === finals.length, `${players} at the table: ${finals.length} games, ${finals.length} different finals`);
  }
  seed = seedWas;
});

test("punchline: at Christmas and over the Lunar New Year, a table that picked nothing gets one of those a round", () => {
  // (the prompts are dealt from the shared random sequence: put it back, or every prompt added here deals the later games other cards)
  const seedWas = seed;
  const clockWas = clock;
  type PV = V<"punchline">;
  const about = (zh: string) => PUNCH_PROMPTS.find((c) => c.zh === zh)?.in;
  const asked = (t: ReturnType<typeof setup>) => {
    const all = new Map<number, string>();
    for (const pid of t.ids) for (const m of t.view<PV>(pid).mine) all.set(m.k, m.prompt.zh);
    return [...all.values()].map(about);
  };
  for (const [day, pack] of [["2026-12-24T20:00:00-07:00", "xmas"], ["2027-02-06T20:00:00-07:00", "cny"]] as const) {
    clock = Date.parse(day);
    for (let i = 0; i < 6; i++) {
      const t = setup(4);
      t.act("p0", { a: "start", game: "punchline" });
      ok(asked(t).includes(pack), `${day.slice(0, 10)}: one of the first round's prompts is ${pack} (${asked(t).join(" ")})`);
    }
    // the host picked something else: only that
    const t = setup(4);
    t.act("p0", { a: "start", game: "punchline" });
    t.g("p0", "choose", { say: false, packs: ["work"], named: false, rounds: 3 });
    ok(asked(t).length === 4 && asked(t).every((p) => p === "work"), `${day.slice(0, 10)}: a table that picked work gets work (${asked(t).join(" ")})`);
  }
  ok(seasonPack(Date.parse("2026-12-11T23:00:00-07:00")) === null && seasonPack(Date.parse("2027-01-02T23:00:00-07:00")) === "xmas" && seasonPack(Date.parse("2027-01-03T01:00:00-07:00")) === null && seasonPack(Date.parse("2027-07-01T12:00:00-07:00")) === null, "the season is Vancouver's: from December 12 through January 2");
  clock = clockWas;
  seed = seedWas;
});

test("punchline: past eight at the table, whoever watched a game writes the next one", () => {
  // (the prompts are dealt from the shared random sequence: put it back, or every prompt added here deals the later games other cards)
  const seedWas = seed;
  type PV = V<"punchline">;
  const ids = Array.from({ length: 11 }, (_, i) => `p${i}`);
  ok(nextWriters(ids.slice(0, 8), ids.slice(0, 3), {}).join() === ids.slice(0, 8).join(), "eight or fewer: everyone writes");
  ok(nextWriters(ids, null, {}).join() === ids.slice(0, 8).join(), "the first game: the first eight seats");
  const t = setup(11);
  t.act("p0", { a: "start", game: "punchline" });
  const writersOf: string[][] = [];
  for (let g = 0; g < 5; g++) {
    const v = t.view<PV>("p0");
    writersOf.push(v.players);
    ok(v.players.length === 8 && v.audience.length === 3 && v.audience.every((pid) => !v.players.includes(pid)), `game ${g + 1}: eight write, three watch`);
    ok(t.view<PV>(v.audience[0]).mine.length === 0 && t.view<PV>(v.players[0]).mine.length === 2, `game ${g + 1}: the writers get the prompts`);
    // nobody writes: the host moves the show on to the end
    for (let i = 0; i < 20 && t.view<PV>("p0").phase !== "end"; i++) t.g("p0", "next", { step: t.view<PV>("p0").step });
    ok(t.view<PV>("p0").phase === "end", `game ${g + 1} ends`);
    // (a game saved before games written were counted plays on the same way)
    if (g === 3) delete (t.eng.d.game!.s as { written?: unknown }).written;
    t.g("p0", "again", { step: t.view<PV>("p0").step });
  }
  ok(writersOf[0].join() === ids.slice(0, 8).join(), "the first game: the first eight seats write");
  writersOf.slice(1).forEach((ws, k) => {
    const watched = ids.filter((pid) => !writersOf[k].includes(pid));
    ok(watched.every((pid) => ws.includes(pid)), `game ${k + 2}: all three who watched game ${k + 1} write (${watched.join(" ")})`);
  });
  const out = ids.map((pid) => writersOf.slice(0, 4).filter((ws) => !ws.includes(pid)).length);
  ok(Math.max(...out) - Math.min(...out) <= 1, `over four games, everyone watches about as often (${out.join(" ")})`);
  seed = seedWas;
});

test("punchline: some prompts are about somebody at the table, never whoever is writing it", () => {
  // (the prompts are dealt from the shared random sequence: put it back, or every prompt added here deals the later games other cards)
  const seedWas = seed;
  type PV = V<"punchline">;
  ok(withName({ zh: "给 {A} 写一句五星好评", en: "A five-star review of {A}" }, "小林").zh === "给小林写一句五星好评", "a Chinese name sits against the words around it");
  ok(withName({ zh: "给 {A} 写一句五星好评", en: "A five-star review of {A}" }, "Mia").zh === "给 Mia 写一句五星好评", "a Latin one keeps its spaces");
  ok(PUNCH_NAMED.every((c) => c.zh.includes("{A}") && c.en.includes("{A}")), "every one of them has a place for the name, in both languages");
  for (const n of [3, 5, 10]) {
    const t = setup(n);
    t.act("p0", { a: "start", game: "punchline" });
    const names = new Map(t.eng.d.seats.map((s) => [s.id, s.name]));
    const s = t.eng.d.game!.s as { matches: { prompt: { zh: string; en: string }; authors: string[] }[]; about: string[] };
    const named = s.matches.filter((m) => !PUNCH_PROMPTS.some((c) => c.zh === m.prompt.zh));
    ok(named.length === namedOf(Math.min(8, n)), `${n} at the table: ${named.length} of ${s.matches.length} are about somebody`);
    for (const m of named) {
      const card = PUNCH_NAMED.find((c) => [...names.values()].some((name) => withName(c, name).en === m.prompt.en))!;
      const who = [...names].find(([, name]) => withName(card, name).en === m.prompt.en)![0];
      ok(!m.authors.includes(who), `${n} at the table: "${m.prompt.en}" isn't written by the one it is about`);
      ok(!m.prompt.zh.includes("{") && !m.prompt.en.includes("{"), "the name is filled in");
    }
    ok(new Set(s.about).size === s.about.length && s.about.length === Math.min(n, named.length), `${n} at the table: a different person each time`);
  }
  // the names come from the seats: a game that can't ask (or a table of strangers) just gets the plain ones
  const t = setup(3);
  for (const seat of t.eng.d.seats) seat.name = "";
  t.act("p0", { a: "start", game: "punchline" });
  ok(t.ids.every((pid) => t.view<PV>(pid).mine.every((m) => PUNCH_PROMPTS.some((c) => c.zh === m.prompt.zh))), "nobody has a name: no prompt is about anybody");
  seed = seedWas;
});

test("punchline: a stock answer picked from the die's three, and one from an older phone", () => {
  // (the prompts are dealt from the shared random sequence: put it back, or every prompt added here deals the later games other cards)
  const seedWas = seed;
  const t = setup(4);
  t.act("p0", { a: "start", game: "punchline" });
  type S = { matches: { authors: string[]; answers: string[]; safety: boolean[] }[] };
  const answer = (pid: string, k: number) => {
    const m = (t.eng.d.game!.s as S).matches[k];
    const i = m.authors.indexOf(pid);
    return { text: m.answers[i], half: m.safety[i] };
  };
  const [a, b] = t.view<V<"punchline">>("p1").mine;
  t.g("p1", "answer", { k: a.k, safety: true, idea: 12, lang: "zh" });
  ok(answer("p1", a.k).text === PUNCH_SAFETY[12].zh && answer("p1", a.k).half, "the one they picked, at half points");
  t.g("p1", "answer", { k: a.k, text: "自己写的" });
  ok(answer("p1", a.k).text === "自己写的" && !answer("p1", a.k).half, "changed for their own words: full points again");
  t.g("p1", "answer", { k: b.k, safety: true, lang: "en" });
  ok(PUNCH_SAFETY.some((c) => c.en === answer("p1", b.k).text) && answer("p1", b.k).half, "a phone that only asks for one still gets one");
  const [c] = t.view<V<"punchline">>("p2").mine;
  for (const idea of [-1, 1e9, "x", null]) {
    t.g("p2", "answer", { k: c.k, safety: true, idea, lang: "en" });
    ok(PUNCH_SAFETY.some((x) => x.en === answer("p2", c.k).text), `a number that isn't one of them (${idea}) is no way in`);
  }
  seed = seedWas;
});

test("punchline: the ending has the night's best lines and a title for everyone", () => {
  // (the prompts are dealt from the shared random sequence: put it back, or every prompt added here deals the later games other cards)
  const seedWas = seed;
  type PV = V<"punchline">;
  const t = setup(5);
  t.act("p0", { a: "start", game: "punchline" });
  ok(t.view<PV>("p0").best === undefined && t.view<PV>("p0").titles === undefined, "nothing of it before the end");
  for (let i = 0; i < 120 && t.view<PV>("p0").phase !== "end"; i++) {
    const cur = t.view<PV>("p0");
    if (cur.phase === "write") {
      for (const pid of t.ids) for (const m of t.view<PV>(pid).mine) if (!m.done) t.g(pid, "answer", pid === "p4" ? { k: m.k, safety: true, idea: m.k, lang: "en" } : { k: m.k, text: `${pid}: ${i}.${m.k}` });
    } else if (cur.phase === "vote") {
      // whoever may votes for p3's answer where there is one
      const m = (t.eng.d.game!.s as { matches: { authors: string[]; order: number[] }[] }).matches[cur.match!.k];
      const slot = m.order.indexOf(m.authors.indexOf("p3"));
      // (and where there isn't, one vote, so nobody else sweeps)
      const voters = t.ids.filter((pid) => t.view<PV>(pid).match!.canVote);
      for (const pid of slot < 0 ? voters.slice(0, 1) : voters) if (pid !== "p3") t.g(pid, "vote", { slot: Math.max(0, slot) });
      if (t.view<PV>("p0").phase === "vote") t.g("p0", "next");
    } else t.advance(20_000);
  }
  const v = t.view<PV>("p2");
  ok(v.phase === "end" && v.best?.length === 3 && v.best[0].by === "p3" && v.best[0].text.startsWith("p3:"), `the best line is by whoever got the votes (${v.best?.[0]?.by})`);
  ok(new Set(v.best!.map((b) => b.by)).size >= 2, "the three aren't all one person's");
  ok(!v.best!.some((b) => b.by === "p4"), "a stock answer is never a best line");
  ok(v.titles?.p3 === "king" && v.players.every((p) => v.titles![p] && PUNCH_TITLES[v.titles![p]]), `everyone has a title (${JSON.stringify(v.titles)})`);
  ok(new Set(Object.values(v.titles!)).size === v.players.length, "and no two the same");
  t.act("p3", { a: "leave" });
  ok(t.view<PV>("p2").best!.every((b) => b.by !== "p3"), "a line whose writer has gone home isn't read out with nobody to take the bow");
  t.g(t.eng.d.host, "again", { step: t.view<PV>("p2").step });
  ok(t.view<PV>("p2").phase === "write" && t.view<PV>("p2").best === undefined, "play again starts a new night");
  seed = seedWas;
});

test("punchline: best lines and titles from a night's log", () => {
  // (the prompts are dealt from the shared random sequence: put it back, or every prompt added here deals the later games other cards)
  const seedWas = seed;
  const p = { zh: "题", en: "prompt" };
  const h2h = (round: number, authors: string[], answers: string[], counts: number[], more: Partial<Played> = {}): Played => ({ round, final: false, prompt: p, authors, answers, safety: [false, false], counts, voters: counts[0] + counts[1], forfeit: false, ...more });
  const log = [
    h2h(1, ["a", "b"], ["全票的", "没人要的"], [5, 0]),
    h2h(1, ["b", "c"], ["又没人要", "一般般"], [0, 5]),
    h2h(1, ["c", "d"], ["差一点", "赢了一票"], [2, 3]),
    h2h(1, ["d", "a"], ["白送的", ""], [0, 0], { forfeit: true }),
  ];
  const best = bestLines(log);
  ok(best[0].text === "全票的" && best[0].sweep, "a clean sweep is the best line");
  ok(best.length === 3 && !best.some((b) => !b.text || !b.votes), "no blanks, nothing without a vote");
  ok(!best.some((b) => b.text === "白送的"), "one that won because the other was blank isn't a best line");
  ok(bestLines([]).length === 0, "an empty night has none");
  const t = titlesOf(log, ["a", "b", "c", "d"], { a: 1350, b: 0, c: 1750, d: 1200 });
  ok(t.c === "king" && t.a === "sweep" && t.b === "crickets", `the titles fit what happened (${JSON.stringify(t)})`);
  ok(new Set(Object.values(t)).size === 4, "all different");
  // 开口说: nobody wrote a word, and the night still has its lines and its titles
  const said = [h2h(1, ["a", "b"], ["", ""], [3, 0], { said: true }), h2h(1, ["b", "c"], ["", "先睡一觉再说"], [1, 2], { said: true, safety: [false, true] }), h2h(1, ["c", "a"], ["", ""], [2, 1], { said: true })];
  const lines = bestLines(said);
  ok(lines[0].by === "a" && lines[0].said === true && lines[0].text === "" && lines[0].sweep, "the line of the night can be one that was only said");
  ok(!lines.some((l) => l.votes === 2 && l.by === "c" && l.prompt === said[1].prompt && !l.said), "the die's line still isn't one");
  const going = titlesOf(said, ["a", "b", "c"], { a: 1700, b: 400, c: 900 });
  ok(["a", "b", "c"].every((x) => going[x] && !["brief", "novel"].includes(going[x])), `nobody is told how long their answers were (${JSON.stringify(going)})`);
  const quiet = titlesOf([], ["a", "b", "c"], {});
  ok(["a", "b", "c"].every((x) => quiet[x]), "nobody wrote a thing: everyone still goes home with something");
  seed = seedWas;
});

test("punchline: a game saved before 2.0 plays on", () => {
  // (the prompts are dealt from the shared random sequence: put it back, or every prompt added here deals the later games other cards)
  const seedWas = seed;
  type PV = V<"punchline">;
  const t = setup(3);
  t.act("p0", { a: "start", game: "punchline" });
  const s = t.eng.d.game!.s as { log?: unknown; about?: unknown; namedDeck?: unknown };
  delete s.log;
  delete s.about;
  delete s.namedDeck;
  for (let i = 0; i < 60 && t.view<PV>("p0").phase !== "end"; i++) {
    const cur = t.view<PV>("p0");
    if (cur.phase === "write") for (const pid of t.ids) for (const m of t.view<PV>(pid).mine) t.g(pid, "answer", { k: m.k, text: `${pid}${i}${m.k}` });
    else if (cur.phase === "vote") for (const pid of t.ids) { if (t.view<PV>(pid).match?.canVote) t.g(pid, "vote", { slot: 0 }); if (t.view<PV>("p0").phase === "vote" && pid === "p2") t.g("p0", "next"); }
    else t.advance(20_000);
  }
  ok(t.view<PV>("p0").phase === "end" && !!t.view<PV>("p0").titles, "to the end, titles and all");
  seed = seedWas;
});

test("punchline: the host chooses how the table plays it, until the first prompt has been played", () => {
  // (the prompts are dealt from the shared random sequence: put it back, or every prompt added here deals the later games other cards)
  const seedWas = seed;
  type PV = V<"punchline">;
  const t = setup(4);
  t.act("p0", { a: "start", game: "punchline" });
  const all = (pid = "p0") => t.view<PV>(pid);
  const asked = () => (t.eng.d.game!.s as { matches: { prompt: { zh: string } }[] }).matches.map((m) => m.prompt.zh);
  ok(!all().how!.say && !all().how!.packs.length && all().how!.rounds === 3 && all().how!.named, "it starts with everything as it always was");
  t.g("p1", "answer", { k: all("p1").mine[0].k, text: "先写一句" });
  t.g("p1", "choose", { say: true, packs: ["van"], rounds: 2, named: false });
  ok(!all().how!.say && all("p1").mine[0].done, "nobody but the host");
  t.g("p0", "choose", { say: false, packs: ["van", "nonsense", 7], rounds: 2, named: false });
  ok(all().how!.packs.join() === "van" && all().rounds === 2 && !all().how!.named, "the host does: packs there really are, two rounds, nobody by name");
  ok(all().phase === "write" && t.ids.every((pid) => all(pid).mine.length === 2 && all(pid).mine.every((m) => !m.done)), "and everybody starts over");
  ok(asked().every((zh) => PUNCH_PROMPTS.some((c) => c.zh === zh && c.in === "van")), `every prompt is from the pack (${asked()[0]})`);
  const step = all().step;
  t.g("p0", "choose", { say: false, packs: ["van"], rounds: 2, named: false });
  ok(all().step === step && clock - all().phaseAt < 5, "the same again changes nothing");
  // a whole pack goes round before anything comes twice
  const size = PUNCH_PROMPTS.filter((c) => c.in === "van").length;
  const had = new Set<string>();
  for (let game = 0; had.size + 4 <= size - 4 && game < 40; game++) {
    asked().forEach((zh) => {
      ok(!had.has(zh), `not seen before while there are others (${zh})`);
      had.add(zh);
    });
    t.g("p0", "choose", { say: false, packs: ["van"], rounds: game % 2 ? 2 : 3, named: false });
  }
  ok(had.size > 8, `${had.size} of ${size} dealt without a repeat`);
  // once a prompt has been played, that's how this game goes
  for (const pid of t.ids) for (const m of all(pid).mine) t.g(pid, "answer", { k: m.k, text: `${pid} ${m.k}` });
  for (let i = 0; i < 3 && all().phase !== "result"; i++) t.g("p0", "next");
  t.g("p0", "choose", { say: true, packs: [], rounds: 3, named: true });
  ok(!all().how!.say && all().phase === "result", "not in the middle of it");
  seed = seedWas;
});

test("punchline: the other language under the answers, brought by one phone for the whole table", () => {
  // (the prompts are dealt from the shared random sequence: put it back, or every prompt added here deals the later games other cards)
  const seedWas = seed;
  type PV = V<"punchline">;
  const t = setup(5);
  t.act("p0", { a: "start", game: "punchline" });
  const v = (pid = "p0") => t.view<PV>(pid);
  const lines = (pid: string, ...said: [text: string, gloss: unknown][]) => t.g(pid, "gloss", { lines: said.map(([text, gloss]) => ({ text, gloss })) });
  const under = (pid = "p0") => Object.fromEntries(v(pid).match!.answers.map((x) => [x.text, x.gloss]));
  /** everybody writes: two of a kind in each language, and a stock line from whoever `stock` is */
  const write = (stock = "") => {
    for (const pid of t.ids) for (const m of v(pid).mine) t.g(pid, "answer", pid === stock ? { k: m.k, safety: true, lang: "zh" } : { k: m.k, text: ["p1", "p3"].includes(pid) ? `${pid} says ${m.k}` : `${pid} 说 ${m.k}` });
  };
  ok(v().glosser === null && v().how!.gloss === true, "nobody has said they can, and the table would like it");
  lines("p2", ["p0 说 0", "p0 says 0"]);
  ok(v().glosser === "p2" && v("p4").glosser === "p2", "a phone says it can, while they write");
  lines("p3");
  ok(v().glosser === "p2", "one is enough");
  write();
  ok(v().phase === "present" && v().match!.answers.every((x) => x.text && x.gloss === undefined), "nothing was kept from before the answers were up");
  const [a, b] = v().match!.answers.map((x) => x.text);
  const next = (t.eng.d.game!.s as { matches: { answers: string[] }[] }).matches[1].answers.find((x) => x !== a && x !== b)!;
  lines("p3", [a, "from somebody else"]);
  ok(under()[a] === undefined, "only the phone that said so");
  const step = v().step;
  lines("p2", [a, "  A in the\nother language "], [b, b], [next, "too early"], ["nobody wrote this", "x"], [b, 7]);
  ok(under()[a] === "A in the other language" && under()[b] === undefined && under("p4")[a] === under()[a], `what is up there, for everybody, and never the same words again (${JSON.stringify(under())})`);
  ok(v().step === step, "the show doesn't start over for it");
  lines("p2", [a, "a second thought"], [b, "B in the other language"]);
  ok(under()[a] === "A in the other language" && under()[b] === "B in the other language", "the first one stays");
  // the vote and the result keep them
  t.g("p0", "next");
  ok(v().phase === "vote" && under()[a] === "A in the other language", "there at the vote");
  for (const pid of t.ids) if (v(pid).match!.canVote) t.g(pid, "vote", { slot: 0 });
  ok(v().phase === "result" && under()[a] === "A in the other language", "and at the result");
  t.advance(20_000);
  ok(v().phase === "present" && under()[next] === undefined, "what came too early wasn't kept");
  // that phone is gone: another can take over, and not before
  t.eng.setOnline("p2", false);
  lines("p3", [next, "N in the other language"]);
  ok(v().glosser === "p3" && under()[next] === "N in the other language", "somebody else's phone goes on when that one is gone");
  t.eng.setOnline("p2", true);
  lines("p2");
  ok(v().glosser === "p3", "and keeps it");
  // the night's best lines have theirs
  for (let i = 0; i < 80 && v().phase !== "end"; i++) {
    if (v().phase === "write") write("p4");
    else if (v().phase === "vote") {
      lines("p3", ...v().match!.answers.map((x): [string, string] => [x.text, /说/.test(x.text) ? `${x.text.length} in English` : "中文"]));
      for (const pid of t.ids) {
        const m = v(pid).match!;
        if (m.canVote) m.answers.map((_, j) => j).filter((j) => j !== m.mine).slice(0, m.maxVotes).forEach((j) => t.g(pid, "vote", { slot: j }));
      }
    } else t.advance(15_000);
  }
  ok(v().phase === "end" && v().best!.length > 0 && v().best!.filter((x) => x.text).every((x) => !!x.gloss), `the best lines keep them (${JSON.stringify(v().best!.map((x) => [x.text, x.gloss]))})`);

  // again, with a stock line: it has its own, and only at a table that has them at all
  t.g("p0", "again");
  ok(v().phase === "write" && v().glosser === "p3", "the same phone does the next game too");
  const stock = PUNCH_SAFETY[5];
  const two = v("p1").mine[0].k;
  const s = t.eng.d.game!.s as { matches: { authors: string[]; answers: string[] }[]; glosser: string | null; gloss: Record<string, string> };
  ok(!Object.keys(s.gloss).length, "with nothing left of the last one's");
  write();
  const typed = s.matches[0].answers[1];
  s.matches[0].answers[0] = stock.zh;
  ok(two >= 0 && under()[stock.zh] === undefined, "a stock line brings its own, and not before the others have theirs: that would give it away");
  lines("p3", [stock.zh, "something else"], [typed, "T in the other language"]);
  ok(under()[stock.zh] === stock.en && under()[typed] === "T in the other language", "then both");
  s.glosser = null;
  ok(v().match!.answers.every((x) => x.gloss === undefined), "without a phone that brings them none has: it would give the stock ones away");
  t.g("p2", "gloss", { lines: "no" });
  ok(v().glosser === "p2", "(a phone with nothing to say yet is still one that can)");

  // the host can do without, before the first prompt has been played, and nobody writes again for that
  const u = setup(4);
  u.act("p0", { a: "start", game: "punchline" });
  const w = (pid = "p0") => u.view<PV>(pid);
  u.g("p1", "gloss", { lines: [] });
  u.g("p1", "answer", { k: w("p1").mine[0].k, text: "先写一句" });
  const was = w().step;
  u.g("p0", "choose", { ...w().how!, gloss: false });
  ok(w().how!.gloss === false && w().step === was && w("p1").mine[0].done, "off, and what was written stays");
  for (const pid of u.ids) for (const m of w(pid).mine) if (!m.done) u.g(pid, "answer", { k: m.k, text: `${pid} 说 ${m.k}` });
  const [c] = w().match!.answers.map((x) => x.text);
  u.g("p1", "gloss", { lines: [{ text: c, gloss: "C" }] });
  ok(w().phase === "present" && w().match!.answers.every((x) => x.gloss === undefined), "then there are none");
  u.g("p1", "gloss", { lines: [{ text: c, gloss: "C" }, null, 3, { text: 9 }] });
  u.g("p0", "choose", { ...w().how!, gloss: true });
  ok(w().how!.gloss === true, "and back on, while nothing has been played");
  u.g("p1", "gloss", { lines: [null, 3, { text: 9 }, { text: c, gloss: "C" }] });
  ok(w().match!.answers.find((x) => x.text === c)!.gloss === "C", "whatever else is in the message");
  u.act("p1", { a: "leave" });
  ok(w().glosser === null, "whoever leaves takes it along");
  seed = seedWas;
});

test("punchline: 开口说 at an online table: the stage in turn, votes on the phones, nobody writes", () => {
  // (the prompts are dealt from the shared random sequence: put it back, or every prompt added here deals the later games other cards)
  const seedWas = seed;
  type PV = V<"punchline">;
  const t = setup(4);
  t.act("p0", { a: "start", game: "punchline" });
  const v = (pid = "p0") => t.view<PV>(pid);
  t.g("p0", "choose", { say: true, packs: [], rounds: 2, named: true });
  ok(v().phase === "write" && !v().writing.length && t.ids.every((pid) => !v(pid).mine.length), "the round's name, and nothing to write");
  t.g("p1", "answer", { k: 0, text: "偷偷写" });
  t.advance(3700);
  ok(v().phase === "present" && v().match!.turn === 0, "then the first one has the stage");
  const m = v().match!;
  const [a, b] = m.answers.map((x) => x.by!);
  const nameOf = (pid: string) => t.eng.d.seats.find((s) => s.id === pid)!.name;
  ok(m.answers[0].text === nameOf(a) && m.answers[1].text === nameOf(b), "what is up there is who it is");
  const other = t.ids.find((pid) => pid !== a && pid !== b && pid !== "p0")!;
  t.g(other, "said", { step: v().step });
  t.g(b, "said", { step: v().step });
  ok(v().match!.turn === 0, "nobody else can end their turn");
  const step = v().step;
  t.g(a, "said", { step });
  ok(v().match!.turn === 1, "they can: the other one's turn");
  t.g(b, "said", { step });
  ok(v().match!.turn === 1, "(a tap from before it was theirs isn't theirs)");
  t.g(a, "line", { idea: 3, lang: "zh" });
  t.g(b, "line", { idea: "x", lang: "zh" });
  ok(v().match!.answers[1].text === nameOf(b), "the die is for whoever is on, and gives what it has");
  t.g(b, "line", { idea: 3, lang: "zh" });
  ok(v().match!.answers[1].text === PUNCH_SAFETY[3].zh, "nothing comes to mind: a line to read out");
  t.g(b, "line", { idea: 4, lang: "zh" });
  ok(v().match!.answers[1].text === PUNCH_SAFETY[3].zh, "once");
  t.g(b, "said", { step: v().step });
  ok(v().phase === "vote" && v().match!.turn === 2, "both have said theirs: the vote");
  ok(!v(a).match!.canVote && !v(b).match!.canVote && v(other).match!.canVote, "everyone else votes");
  for (const pid of t.ids) if (v(pid).match!.canVote) t.g(pid, "vote", { slot: 1 });
  ok(v().phase === "result" && v().match!.answers[1].points === headToHeadPoints([0, 2], 1, [false, true]).points[1], "a line off the die is worth half");
  // a phone put down doesn't stop the show, the host can move it on, and so can someone leaving
  for (let i = 0; i < 20 && !(v().phase === "present" && v().match!.k === 1); i++) t.advance(4000);
  t.advance(60_000);
  ok(v().phase === "present" && v().match!.k === 1 && v().match!.turn === 1, "after a while the next one is up");
  t.g("p0", "next", { step: v().step });
  ok(v().phase === "vote", "the host moves it on");
  t.g("p0", "next");
  for (let i = 0; i < 20 && !(v().phase === "present" && v().match!.k === 2); i++) t.advance(4000);
  const on = v().match!.answers[0].by!;
  if (on !== "p0") {
    t.act(on, { a: "leave" });
    ok(v().phase === "present" && v().match!.turn === 1, "whoever is on leaves: the next one's turn");
  }
  // to the end: the last round goes through everybody, and what is kept says it was said
  for (let i = 0; i < 200 && v().phase !== "end"; i++) {
    const cur = v();
    if (cur.phase === "vote") {
      for (const pid of t.ids) if (v(pid)?.match?.canVote && v().phase === "vote") t.g(pid, "vote", { slot: cur.match!.answers.findIndex((x, s) => x.text && v(pid).match!.mine !== s) });
      if (v().phase === "vote") t.g("p0", "next");
    } else if (cur.phase === "present" && cur.match!.turn !== undefined) {
      ok(cur.match!.turn < cur.match!.answers.length && !!cur.match!.answers[cur.match!.turn].by, "somebody is on");
      t.g("p0", "next", { step: cur.step });
    } else t.advance(5000);
  }
  ok(v().phase === "end" && !!v().best?.length && v().best!.every((l) => l.said && !l.text), `the best of what was said, in nobody's words (${JSON.stringify(v().best?.[0])})`);
  t.g("p0", "again");
  ok(v().how!.say && v().rounds === 2 && !v().writing.length, "playing again goes on the same way");
  seed = seedWas;
});

// (this game throws the shared dice more with every pile of prompts it gets, and some tests further down are
// written for the throws that came next: they go on from where the dice stood when they were)
seed = 1118681671;

test("postit: chain of notes, hidden forehead, guesses", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "postit" });
  let v = t.view<V<"postit">>("p0");
  ok(v.phase === "write" && v.myTarget === "p1", "p0 writes for the next seat");
  t.g("p0", "write", { text: "孙悟空" });
  t.g("p1", "write", { text: "Pikachu" });
  ok(t.view<V<"postit">>("p2").notes.p1 === null, "notes stay hidden while writing");
  t.g("p2", "random");
  v = t.view<V<"postit">>("p1");
  ok(v.phase === "play", "all written: play");
  ok(v.notes.p1 === null && v.notes.p2?.zh === "Pikachu", "own note hidden, others visible");
  ok(t.view<V<"postit">>("p2").notes.p1?.zh === "孙悟空", "p2 sees p1's note");
  t.g(v.turn, "ask", { text: "我是动物吗？" });
  t.g("p1", "reply", { r: "no" });
  ok(t.view<V<"postit">>("p0").replies.p1 === "no", "reply counted");
  const turn = t.view<V<"postit">>("p0").turn;
  t.g(turn, "guess", { text: "definitely wrong" });
  t.advance(1000);
  ok(t.pens().some((p) => p.who[0] === turn), "wrong guess drinks");
  t.g("p0", "accept");
  ok(t.view<V<"postit">>("p0").solved.includes(turn), "host accepts a near miss");
  // p1 guesses their own note
  while (t.view<V<"postit">>("p0").turn !== "p1" && t.view<V<"postit">>("p0").phase === "play") t.g(t.view<V<"postit">>("p0").turn, "pass");
  if (t.view<V<"postit">>("p0").phase === "play") t.g("p1", "guess", { text: "是不是孙悟空" });
  v = t.view<V<"postit">>("p1");
  ok(v.solved.includes("p1") || v.phase === "end", "p1 got it in Chinese");
  ok(v.phase === "end" || v.notes.p1?.zh === "孙悟空", "a solved player sees their own note");
});

/**
 * The shared dice (seed) as they were before the test: tests further down rely on the draws they
 * get (who is cast in 戏精大赏's second scene), so a new test here must not move them on.
 */
const sameDice = (fn: () => void) => () => {
  const was = seed;
  try {
    fn();
  } finally {
    seed = was;
  }
};

/** Every note written by hand, so a test knows what is on each forehead: `notes[i]` goes on player i. */
function postitTable(notes: string[]) {
  const t = setup(notes.length);
  t.act("p0", { a: "start", game: "postit" });
  notes.forEach((_, i) => t.g(`p${i}`, "write", { text: notes[(i + 1) % notes.length] }));
  const pv = (pid = "p0") => t.view<V<"postit">>(pid);
  ok(pv().phase === "play", "every note written: play");
  return { ...t, pv };
}

test("postit: a second tap on send leaves the question and the answers alone", sameDice(() => {
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const t = postitTable(["猫", "狗", "龙"]);
  const turn = t.pv().turn;
  const other = t.ids.find((p) => p !== turn)!;
  t.g(turn, "ask", { text: "我是动物吗？" });
  t.g(other, "reply", { r: "yes" });
  ok(nothing(t.g(turn, "ask", { text: "" })), "an empty question changes nothing");
  ok(nothing(t.g(turn, "ask", { text: "   " })), "nor does one of spaces");
  ok(t.pv().asking === "我是动物吗？" && t.pv().replies[other] === "yes", `the question and its answers are still there (${t.pv().asking}, ${JSON.stringify(t.pv().replies)})`);
  t.g(turn, "ask", { text: "我会飞吗？" });
  ok(t.pv().asking === "我会飞吗？" && !Object.keys(t.pv().replies).length, "a new question starts the answers again");
}));

test("postit: a note of one character or three letters can be guessed in a sentence", sameDice(() => {
  const right = (zh: string, en: string, guess: string, alias: string[] = []) => guessMatches(guess, { zh, en }, alias);
  for (const g of ["猫", "我是猫", "是不是猫", "我是一只猫吗？", "难道我是猫", "我猜是猫吧"]) ok(right("猫", "猫", g), `猫 <- ${g}`);
  for (const g of ["cat", "a cat", "I am a cat", "am I a cat?", "I think I'm a cat, right?", "cats", "The Cat"]) ok(right("Cat", "Cat", g), `Cat <- ${g}`);
  ok(right("龙", "Dragon", "我是龙", ["中国龙"]) && right("龙", "Dragon", "am I a dragon"), "the deck's one-character note too");
  ok(right("The Beatles", "The Beatles", "beatles") && right("A Bug's Life", "A Bug's Life", "bugs life"), "a name's own article is not needed");
  for (const g of ["狗", "我是熊猫", "猫和狗", "我不是猫", "catfish", "I am not a cat", "a cat or a dog", "scat"]) ok(!right("猫", "Cat", g), `猫 / Cat is not ${g}`);
  ok(!right("只狼", "Sekiro", "狼") && right("只狼", "Sekiro", "我是只狼吗"), "a Chinese name is not cut down to fit");
  ok(right("孙悟空", "Sun Wukong", "是不是孙悟空") && right("爱因斯坦", "Albert Einstein", "einstien", ["einstein"]) && !right("超人", "Superman", "蝙蝠侠"), "what counted before still counts");

  const t = postitTable(["猫", "狗", "龙"]);
  const turn = t.pv().turn;
  const mine = ["猫", "狗", "龙"][Number(turn.slice(1))];
  t.g(turn, "guess", { text: `我是${mine}吗？` });
  t.advance(1000);
  ok(t.pv().solved.includes(turn) && !t.pens().length, `at the table: 我是${mine}吗 is right, and nobody drinks`);
}));

test("postit: someone who sits down mid-game is dealt a note and plays", sameDice(() => {
  const t = postitTable(["猫", "狗", "龙"]);
  t.eng.hello("late", "Late", false);
  t.eng.flush();
  let lv = t.view<V<"postit">>("late");
  ok(t.pv().order.join() === "p0,p1,p2,late", `they are on the end of the order (${t.pv().order.join()})`);
  ok(lv.notes.late === null && lv.notes.p0?.zh === "猫" && lv.notes.p1?.zh === "狗" && lv.notes.p2?.zh === "龙", "they see everyone's note but their own");
  ok(!!t.pv("p1").notes.late, "and the others see theirs, from the deck");
  t.g(t.pv().turn, "ask", { text: "Am I famous?" });
  t.g("late", "reply", { r: "no" });
  ok(t.pv().replies.late === "no", "their answer counts now: they can see the note");
  // round the table: their turn comes
  for (let i = 0; i < 3; i++) t.g(t.pv().turn, "pass");
  ok(t.pv().turn === "late", `their turn comes round (${t.pv().turn})`);
  t.g("late", "guess", { text: t.pv("p0").notes.late!.zh });
  ok(t.pv().solved.includes("late"), "and they can guess theirs");

  // written notes: someone who joins while they are being written is on the end of the chain
  const w = setup(3);
  w.act("p0", { a: "start", game: "postit" });
  w.g("p0", "write", { text: "A" });
  w.g("p1", "write", { text: "B" });
  w.g("p2", "write", { text: "C" });
  ok(w.view<V<"postit">>("p0").phase === "play", "three notes: play");
  const w2 = setup(3);
  w2.act("p0", { a: "start", game: "postit" });
  w2.g("p2", "write", { text: "for p0" });
  w2.eng.hello("late", "Late", false);
  w2.eng.flush();
  let wv = w2.view<V<"postit">>("p2");
  ok(wv.phase === "write" && wv.order.join() === "p0,p1,p2,late" && wv.myTarget === "late", `the last writer now writes for them (${wv.myTarget})`);
  ok(w2.view<V<"postit">>("late").myTarget === "p0", "and they write for the first");
  for (const p of ["p0", "p1", "p2"]) w2.g(p, "random");
  wv = w2.view<V<"postit">>("p0");
  ok(wv.phase === "play" && wv.written.length === 4, "everyone has a note: play");

  // a seat that stops just watching mid-game joins the same way; one that starts watching is out
  const s = postitTable(["猫", "狗", "龙"]);
  s.act("p2", { a: "watch", on: true });
  ok(s.pv().order.join() === "p0,p1", "watching: out of the game");
  s.act("p2", { a: "watch", on: false });
  lv = s.view<V<"postit">>("p2");
  ok(s.pv().order.join() === "p0,p1,p2" && lv.notes.p2 === null && !!lv.notes.p0 && !!s.pv().notes.p2, "back at the table: a new note, and the others' in view");
}));

test("postit: everyone gets the same number of turns, and the first to ask moves on", sameDice(() => {
  // two players: the first guesses right at once, and the second still gets a turn
  let t = postitTable(["猫", "狗"]);
  ok(t.pv().turn === "p0" && !t.pv().final, "the first seat asks first, the first game");
  t.g("p0", "guess", { text: "猫" });
  t.advance(3000);
  let v = t.pv();
  ok(v.phase === "play" && v.turn === "p1" && v.final === true && !t.pens().length, `the second player has a last chance (${v.phase}, ${v.turn}, final ${v.final})`);
  t.g("p1", "guess", { text: "狗" });
  t.advance(3000);
  v = t.pv();
  ok(v.phase === "end" && v.solved.length === 2 && !t.pens().length, "both got theirs: nobody drinks the glass");

  // ...and a miss on the last chance is the glass, without a sip first
  t = postitTable(["猫", "狗"]);
  t.g("p0", "guess", { text: "猫" });
  t.g("p1", "guess", { text: "不知道" });
  t.advance(3000);
  ok(t.pv().phase === "end" && t.pens().length === 1 && t.pens()[0].kind === "full" && t.pens()[0].who.join() === "p1", `the glass, once (${t.pens().map((p) => p.kind + ":" + p.who).join()})`);
  ok(t.pv().last === "p1", "and every phone is told who drinks it");
  // the game is over: the host can't count it after all (the glass has been called)
  t.g("p0", "accept");
  ok(!t.pv().solved.includes("p1") && t.pv().guess?.ok === false, "nothing is counted after the end");

  // giving up on the last chance is the glass too
  t = postitTable(["猫", "狗"]);
  t.g("p0", "guess", { text: "猫" });
  t.g("p1", "pass");
  t.advance(3000);
  ok(t.pv().phase === "end" && t.pens().length === 1 && t.pens()[0].kind === "full", "a pass on the last chance ends it");

  // no extra turn for someone who has had as many as the rest
  t = postitTable(["猫", "狗"]);
  t.g("p0", "guess", { text: "错" });
  t.g("p1", "guess", { text: "狗" });
  t.advance(3000);
  v = t.pv();
  ok(v.phase === "end" && t.pens().filter((p) => p.kind === "full").map((p) => p.who.join()).join() === "p0", "the first player had a turn already: the game ends on them");

  // three players: the last in the order hasn't had their turn when the other two get theirs
  t = postitTable(["猫", "狗", "龙"]);
  t.g("p0", "guess", { text: "猫" });
  t.g("p1", "guess", { text: "狗" });
  v = t.pv();
  ok(v.phase === "play" && v.turn === "p2" && v.final === true, "the third player gets their turn, as a last chance");
  t.g("p2", "guess", { text: "龙" });
  ok(t.pv().phase === "end", "and takes it");

  // the host counts a near miss while the one left is mid-turn: that turn becomes their last chance, question and all
  const h = postitTable(["猫", "狗", "龙"]);
  h.g("p0", "guess", { text: "猫" });
  h.g("p1", "guess", { text: "小狗狗呀呀" });
  h.g("p2", "ask", { text: "Am I big?" });
  h.g("p0", "reply", { r: "yes" });
  h.g("p0", "accept");
  const hv = h.pv();
  ok(hv.solved.includes("p1") && hv.turn === "p2" && hv.final === true && hv.asking === "Am I big?" && hv.replies.p0 === "yes", `p2's turn goes on as the last chance (${hv.turn}, ${hv.final}, ${hv.asking})`);

  // the next game, the next seat asks first; and the one after that
  t.g("p0", "again");
  ["猫", "狗", "龙"].forEach((_, i) => t.g(`p${i}`, "write", { text: ["猫", "狗", "龙"][(i + 1) % 3] }));
  ok(t.pv().phase === "play" && t.pv().turn === "p1", `second game: the second seat asks first (${t.pv().turn})`);
  for (const p of ["p1", "p2", "p0"]) t.g(p, "guess", { text: ["猫", "狗", "龙"][Number(p.slice(1))] });
  t.g("p0", "again");
  t.g("p0", "begin");
  ok(t.pv().turn === "p2", `third game: the third (${t.pv().turn})`);
}));

test("postit: when the others leave, nobody is told to drink the glass", sameDice(() => {
  // two guessing, one goes home: the other is not "last"
  let t = postitTable(["猫", "狗"]);
  t.act("p1", { a: "leave" });
  t.advance(3000);
  ok(t.pv().phase === "end" && !t.pens().length && t.pv().last === null && t.pv().order.join() === "p0", "the only one left: the game ends, no glass, and the phones are told nobody drinks it");

  // one has theirs, two are guessing, one of those leaves: the other gets a last chance, not the glass
  t = postitTable(["猫", "狗", "龙"]);
  t.g("p0", "guess", { text: "猫" });
  t.g("p1", "pass");
  t.act("p2", { a: "leave" });
  t.advance(3000);
  let v = t.pv();
  ok(v.phase === "play" && v.turn === "p1" && v.final === true && !t.pens().length, `a last chance for the one still guessing (${v.phase}, ${v.turn}, ${v.final})`);
  // the one who had theirs leaves too: nobody is left who got there first
  t.act("p0", { a: "leave" });
  t.advance(3000);
  ok(t.view<V<"postit">>("p1").phase === "end" && !t.pens().length, "and then alone: over, no glass");

  // someone with their note leaves during another's last chance: the last chance carries on
  t = postitTable(["猫", "狗", "龙"]);
  t.g("p0", "guess", { text: "猫" });
  t.g("p1", "guess", { text: "狗" });
  ok(t.pv().final === true && t.pv().turn === "p2", "p2 on a last chance");
  t.act("p1", { a: "leave" });
  v = t.pv();
  ok(v.phase === "play" && v.turn === "p2" && v.final === true && v.solved.join() === "p0", `still p2's last chance, and the one who left is off the list (${v.solved.join()})`);
  t.g("p2", "guess", { text: "错" });
  t.advance(3000);
  ok(t.pv().phase === "end" && t.pens().length === 1 && t.pens()[0].who.join() === "p2", "missed: the glass");
  // leaving the table at the end screen calls no second glass
  t.act("p2", { a: "leave" });
  t.advance(3000);
  ok(t.pens().length === 1, "nobody drinks twice");
}));

test("postit: the host picks the deck the notes nobody writes come from", sameDice(() => {
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const japan = HEADS_DECKS.find((d) => d.id === "japan")!.words.map((w) => w.zh);
  const mixed = NOTES.map((n) => n.t.zh);
  const t = setup(3);
  t.act("p0", { a: "start", game: "postit" });
  const pv = (pid = "p0") => t.view<V<"postit">>(pid);
  ok(pv().pick === "mix", "to start with, the mixed bag");
  ok(nothing(t.g("p1", "pick", { id: "japan" })) && pv().pick === "mix", "only the host picks");
  ok(nothing(t.g("p0", "pick", { id: "no-such-deck" })) && pv().pick === "mix", "a deck that isn't there changes nothing");
  t.g("p0", "pick", { id: "japan" });
  ok(pv("p2").pick === "japan", "every phone is told");
  t.g("p0", "random");
  ok(japan.includes(pv("p0").notes.p1!.zh), `Pick for me deals from 日本 (${pv("p0").notes.p1!.zh})`);
  t.g("p0", "begin");
  ok(pv().phase === "play" && japan.includes(pv("p0").notes.p2!.zh) && japan.includes(pv("p1").notes.p0!.zh), "and so does Start now, for the rest");
  ok(nothing(t.g("p0", "pick", { id: "spicy" })) && pv().pick === "japan", "not while they play: the notes are on");
  // to the end (everyone guesses theirs), then the next game: still 日本, unless the host picks again
  const playOut = () => {
    for (let i = 0; i < 12 && pv().phase === "play"; i++) {
      const tn = pv().turn;
      t.g(tn, "guess", { text: pv(tn === "p0" ? "p1" : "p0").notes[tn]!.zh });
    }
    t.advance(3000);
  };
  playOut();
  ok(pv().phase === "end", "over");
  t.g("p0", "pick", { id: "mix" });
  ok(pv().pick === "mix", "at the end the host can pick for the next game");
  t.g("p0", "pick", { id: "spicy" });
  t.g("p0", "again");
  t.g("p0", "begin");
  const spicy = HEADS_DECKS.find((d) => d.id === "spicy")!.words.map((w) => w.zh);
  ok(pv().pick === "spicy" && ["p0", "p1", "p2"].every((p) => spicy.includes(pv(p === "p0" ? "p1" : "p0").notes[p]!.zh)), "the next game deals from the deck picked at the end");
  // back to the mixed bag
  playOut();
  t.g("p0", "pick", { id: "mix" });
  t.g("p0", "again");
  t.g("p0", "begin");
  ok(["p0", "p1", "p2"].every((p) => mixed.includes(pv(p === "p0" ? "p1" : "p0").notes[p]!.zh)), "mix: the mixed bag again");

  // a word from a deck keeps the other names the mixed bag knows it by (孙悟空: 美猴王, monkey king)
  const c = setup(4);
  c.act("p0", { a: "start", game: "postit" });
  c.g("p0", "pick", { id: "people" });
  c.g("p0", "begin");
  const cv = (pid: string) => c.view<V<"postit">>(pid);
  const known = ["p0", "p1", "p2", "p3"].map((p) => ({ p, note: cv(p === "p0" ? "p1" : "p0").notes[p]! })).find(({ note }) => (NOTES.find((n) => n.t.zh === note.zh)?.alias ?? []).length);
  ok(!!known, "someone has a note with another name");
  if (known) {
    const alias = NOTES.find((n) => n.t.zh === known.note.zh)!.alias![0];
    for (let i = 0; i < 8 && cv("p0").turn !== known.p; i++) c.g(cv("p0").turn, "pass");
    c.g(known.p, "guess", { text: alias });
    ok(cv("p0").solved.includes(known.p), `${known.note.zh} is guessed as ${alias}`);
  }
}));

/** play a round of freeze to its judging */
const freezeRound = (t: ReturnType<typeof setup>, during?: (v: V<"freeze">) => void) => {
  const v = t.view<V<"freeze">>("p0");
  t.advance(v.stopAt - clock + 10);
  during?.(v);
  t.advance(v.judgeAt - clock + 10);
  return t.view<V<"freeze">>("p0");
};

test("freeze: shared stop, motion reports, knockout to a winner", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "freeze" });
  t.g("p0", "go");
  let v = t.view<V<"freeze">>("p1");
  ok(v.phase === "dance" && v.stopAt > v.musicAt, "dancing with a stop scheduled");
  t.g("p1", "moved");
  ok(t.view<V<"freeze">>("p1").moved.length === 0, "moving while the music plays is fine");
  t.advance(v.stopAt - clock + 10);
  ok(t.view<V<"freeze">>("p1").phase === "freeze", "music stopped: freeze");
  t.g("p1", "moved");
  t.g("p0", "catch", { pid: "p2" });
  t.advance(v.judgeAt - clock + 10);
  v = t.view<V<"freeze">>("p0");
  ok(v.phase === "result" && v.alive.join() === "p0" && v.winner === null && !v.nextAt, "p1 and p2 out: they drink first");
  t.g("p0", "pause");
  t.g("p0", "pause");
  t.advance(CROWN_MS - 100);
  ok(t.view<V<"freeze">>("p1").phase === "result", "nothing in between, no next round");
  t.advance(200);
  v = t.view<V<"freeze">>("p0");
  ok(v.phase === "end" && v.winner === "p0", "then p0 is crowned");
  ok(v.outAt?.p1 === 1 && v.outAt.p2 === 1 && v.falls?.p1 === 1 && !v.falls.p0, "and it's kept who fell, and when");
  ok(t.pens().some((p) => p.who.includes("p1") && p.who.includes("p2")), "both drink");
});

test("freeze: round 1 is only dance and freeze; then one new trick a round, then any of them", () => {
  const all = { poses: true, slowmo: true, fakes: true };
  let seed = 7;
  const int = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  const day = new Date(2027, 4, 1);
  let was = { pose: -1 };
  let song = drawSong("mix", [], day, int);
  const heard: string[] = [];
  let slows = 0;
  let fakes = 0;
  for (let r = 1; r <= 240; r++) {
    const p = planRound(r, all, was, int, song);
    ok(p.song === song, "the song that was lined up");
    heard.push(song);
    song = songAfter(r, song, "mix", heard, day, int);
    ok((r % 2 === 1) === (song === p.song), "two rounds to a song");
    const beat = 60000 / songBpm(p.song);
    if (r === 1) ok(p.pose === -1 && !p.slowAt && !p.fakeAt && p.fresh === null, "round 1: nothing but the music and the stop");
    ok(p.fresh === ([null, "pose", "slow", "fake"][r - 1] ?? null), `round ${r} brings ${p.fresh ?? "nothing new"}`);
    ok(r === 1 ? p.pose === -1 : p.pose >= 0 && p.pose < POSE_COUNT && p.pose !== was.pose, "a pose from round 2, never the same twice running");
    if (r === 3) ok(p.slowAt > 0, "the round that brings slow motion has it");
    if (r === 4) ok(p.fakeAt > 0, "the round that brings the fake stop has it");
    if (r < 3) ok(!p.slowAt, "no slow motion before it's been told");
    if (r < 4) ok(!p.fakeAt, "no fake stop before it's been told");
    ok(!(p.slowAt && p.fakeAt), "never both at once");
    if (p.slowAt) slows++;
    if (p.fakeAt) {
      fakes++;
      const bars = p.fakeAt / (4 * beat);
      const long = (p.fakeEnd - p.fakeAt) / beat;
      ok(Math.abs(bars - Math.round(bars)) < 1e-6 && Math.abs(long - Math.round(long)) < 1e-6, "it drops out on a bar line and comes back on a beat");
      ok(p.fakeEnd - p.fakeAt >= 900 && p.fakeEnd - p.fakeAt <= 1600, `long enough to freeze, short enough to fool (${Math.round(p.fakeEnd - p.fakeAt)} ms)`);
      ok(p.stop >= p.fakeEnd + 2400, "the real stop comes later");
    }
    ok(p.stop >= 6500 && p.stop < 32000, `a dance of a fair length (${p.stop})`);
    ok(p.hold >= 3600 && p.hold <= 6200, "the hold");
    was = { pose: p.pose };
  }
  ok(slows > 45 && fakes > 45, `both keep coming back (${slows} slow, ${fakes} fake of 240)`);
  ok(planRound(9, all, was, int, "neon").hold > planRound(2, all, was, int, "neon").hold, "a longer hold as the game goes on");
  // whichever are switched on come in order, with no empty round between
  ok(tricksOn({ poses: false, slowmo: true, fakes: true }).join() === "slow,fake", "the ones that are on");
  ok(planRound(2, { poses: false, slowmo: false, fakes: true }, was, int, "neon").fresh === "fake", "with only one on, round 2 brings it");
  const none = planRound(9, { poses: false, slowmo: false, fakes: false }, was, int, "neon");
  ok(none.pose === -1 && !none.slowAt && !none.fakeAt && !none.fresh, "all off: always plain");
  ok(POSES.length === POSE_COUNT, "the server and the pictograms count the same poses");
});

test("freeze: the film: which rounds are in it, and when everything happens", () => {
  const take = (round: number, o: Partial<Take> = {}): Take => ({ round, song: "jingle", pose: -1, moved: [], out: [], ...o });
  // the last one decided it; before it, the one with the most of them going over, better with a pose
  const night = [take(1, { moved: ["a", "b"] }), take(2, { moved: ["c"], pose: 3 }), take(3, { moved: ["c", "d"], pose: 5 }), take(4), take(5, { moved: ["b"], pose: 5 })];
  ok(takesFor(night).map((t) => t.round).join() === "1,5", "two went over in rounds 1 and 3, but 3 strikes what the last one does");
  night[4].pose = 7;
  ok(takesFor(night).map((t) => t.round).join() === "3,5", "and with another at the end, 3 is the one");
  ok(takesFor(night.slice(0, 1)).length === 1 && takesFor([]).length === 0, "one round is one round");
  for (const s of FREEZE_SONGS) {
    const beat = 60 / s.bpm;
    for (const secs of [2.8, 3.1]) {
      const long = beatsIn(s.id, secs);
      ok(Math.abs(long / beat - Math.round(long / beat)) < 1e-9 && long > 1.6 && long < 4.4, `${s.id}: cut on a beat, ${long.toFixed(2)} s in`);
    }
    for (const takes of [[take(1, { song: s.id })], [take(1, { song: s.id, moved: ["a"] }), take(2, { song: s.id, pose: 4, moved: ["b", "c"], out: ["a"] })]]) {
      const f = filmScript(takes);
      ok(f.parts[0].k === "open" && f.parts[0].at === 0 && f.parts[f.parts.length - 1].k === "end" && f.parts[f.parts.length - 1].end === f.secs, "from the wood to the winner");
      ok(f.parts.every((p, i) => p.end > p.at && (!i || p.at === f.parts[i - 1].end)), "one thing after another, no gaps");
      ok(f.secs > 10 && f.secs < 23, `${f.secs.toFixed(1)} s of it: short enough to be watched to the end`);
      for (const p of f.parts) {
        ok(filmPart(f, p.at) === p && filmPart(f, p.end - 0.001) === p, "what's on at a moment");
        // the camera has come round again before anyone goes over, and there's time to see it
        if (p.k === "freeze") ok(!p.take.moved.length || (p.falls - p.at > 1.55 && p.end - p.falls > 1.2), "they go over in front of everyone");
        if (p.k === "end") ok(p.card > p.at && p.music > p.card && p.end - p.card > 3.5, "the address stays long enough to be read");
      }
      ok(f.parts[0].k === "open" && f.parts[0].take.out.length === 0 && f.parts[0].take.pose === takes[takes.length - 1].pose, "it opens on everyone striking something, if there was anything to strike");
    }
  }
  ok(filmPart(filmScript(night), 99).k === "end", "and after it, the end");

  // the phone as the judge: what its camera had of each round
  const box = { x0: 0.3, x1: 0.6, y0: 0.2, y1: 0.9 };
  const clips = new Map([
    [1, { cut: 3.1, secs: 6.7, movers: [{ at: 1.9, box }] }],
    [2, { cut: 0, secs: 4.2, movers: [] }],
    [4, { cut: 3.2, secs: 9.2, movers: [{ at: 5.1, box }, { at: 5.6, box }] }],
  ]);
  const f = filmScript(night, clips);
  const has = f.parts.flatMap((p) => (p.k === "dance" || p.k === "freeze" ? [`${p.k}${p.take.round}`] : []));
  ok(has.join() === "dance1,freeze1,dance4,freeze4", `only the rounds it had, the best and the last of them (${has})`);
  ok(f.parts.every((p, i) => p.end > p.at && (!i || Math.abs(p.at - f.parts[i - 1].end) < 1e-9)) && f.secs < 23, `one after another, ${f.secs.toFixed(1)} s`);
  for (const p of f.parts) {
    if (p.k === "end") continue;
    const clip = clips.get(p.take.round)!;
    const [from, to] = [clipTime(p, p.at), clipTime(p, p.end - 0.001)];
    ok(from >= 0 && to <= clip.secs + 0.05, `${p.k}: inside the clip (${from.toFixed(2)} to ${to.toFixed(2)} of ${clip.secs})`);
    if (p.k === "dance") ok(Math.abs(to - clip.cut) < 0.01, "the dancing runs up to the cut");
    if (p.k === "freeze") {
      ok(Math.abs(from - clip.cut) < 1e-9 && p.falls > p.at + 1 && p.falls < p.end - 0.8, "the hold from the cut on, and whoever moves in full view");
      ok(Math.abs(clipTime(p, p.falls) - clip.cut - clip.movers[0].at) < 1e-9, "just when they did, with the empty seconds before it left out");
    }
  }
  const still = filmScript([night[1]], clips);
  ok(still.parts.map((p) => p.k).join() === "open,freeze,end", "cut by hand before the camera was rolling: straight into the hold");
  ok([...clipsToKeep(night, (r) => clips.has(r))].join() === "1,4", "the other clips can go");
});

test("freeze: the songs: where they come from, and which comes next", () => {
  let seed = 11;
  const int = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  const summer = new Date(2027, 6, 1);
  for (const s of FREEZE_SONGS) {
    ok(styleOf(s.id).bpm === s.bpm, `${s.id}: played live, it's at the server's tempo`);
    const was = olden(s.id);
    ok(!!FREEZE_SONGS.find((x) => x.id === was.song)?.groove && was.groove in GROOVES && (was.song === s.id || !s.groove), `${s.id}: what an older page plays for it`);
    ok(!!songName(s.id)?.zh && !!songName(s.id)?.en, `${s.id}: a name in both languages`);
    // a recording, or one of the nine played live
    const f = SONG_FILES[s.id];
    ok(!!f === !s.groove, `${s.id}: ${s.groove ? "live" : "a recording"}`);
    if (!f) continue;
    ok(Math.abs(f.secs - (f.bars * 240) / s.bpm) < 0.0005, `${s.id}: the recording's length is its bars at that tempo`);
    ok(f.starts.length >= 3 && f.starts[0] === 0 && f.starts.every((b, i) => Number.isInteger(b) && b < f.bars && (!i || b > f.starts[i - 1])), `${s.id}: places to start on`);
    ok(existsSync(new URL(`../public${f.file}`, import.meta.url)), `${s.id}: its file is there`);
  }
  ok(new Set(FREEZE_SONGS.map((s) => songName(s.id)!.zh)).size === FREEZE_SONGS.length, "no two called the same");

  // a mix: another kind each time, none back before half of the others have been
  const heard: string[] = [];
  for (let i = 0; i < 400; i++) {
    const id = drawSong("mix", heard, summer, int);
    const kind = (x: string) => FREEZE_SONGS.find((s) => s.id === x)!.kind;
    if (i) ok(kind(id) !== kind(heard[i - 1]), "another kind of music");
    ok(!heard.slice(-10).includes(id), `${id} so soon again`);
    ok(kind(id) !== "holiday", "no carols in July");
    heard.push(id);
  }
  ok(new Set(heard).size === FREEZE_SONGS.filter((s) => !s.season).length, "everything gets its turn");
  for (const k of SONG_KINDS) {
    const own = songsOf(k).map((s) => s.id);
    const got: string[] = [];
    for (let i = 0; i < 40; i++) got.push(drawSong(k, got, summer, int));
    ok(got.every((x, i) => own.includes(x) && x !== got[i - 1]) && new Set(got).size === own.length, `only ${k}, all of it, never the same twice running`);
    ok(!!MUSIC_KINDS[k].zh && musicSays(k, true) === MUSIC_KINDS[k].zh, "and its name");
  }
  ok(drawSong("fiesta", ["fiesta"], summer, int) === "fiesta" && musicSays("fiesta", false) === "Latin", "or one song all night");
  ok(musicOk("mix") && musicOk("guofeng") && musicOk("swans") && !musicOk("nope") && !musicOk(undefined) && !musicOk({}), "what can be asked for");

  // the holidays' songs come up around their day only
  const mixes = (d: Date) => new Set(Array.from({ length: 300 }, () => drawSong("mix", [], d, int)));
  ok(mixes(new Date(2026, 11, 23)).has("jingle") && !mixes(new Date(2026, 11, 28)).has("jingle") && !mixes(new Date(2026, 10, 30)).has("bells"), "carols in December, up to Boxing Day");
  for (const [d, on] of [[new Date(2026, 11, 26), false], [new Date(2026, 11, 31), true], [new Date(2027, 0, 3), true], [new Date(2027, 0, 10), false], [new Date(2027, 0, 22), true], [new Date(2027, 1, 20), true], [new Date(2027, 1, 21), false], [new Date(2028, 0, 26), true]] as const) ok(inSeason("year", d) === on, `新年好 ${on ? "" : "not "}on ${d.toDateString()}`);

  // where a round starts in it: another section the second time, the same on every phone
  ok([1, 2, 3, 4, 5].map((r) => sectionOf(r, 3)).join() === "0,1,2,1,0" && [1, 2, 3, 4, 5].map((r) => sectionOf(r, 4)).join() === "0,1,2,3,0" && sectionOf(7, 1) === 0, "its sections in turn");
  // half speed: as many bars heard as the step grid counts, and a late phone comes in at the right place
  const g = slowGrid(0.125, 32, 32);
  for (const n of [0, 10, 32, 40, 64, 80]) ok(Math.abs(heardBy(g.at(n), g.at(32), g.at(64)) - n * 0.125) < 1e-9, `step ${n} of the music`);
  ok(heardBy(7, 0, 0) === 7, "no slow part");
  // the click that says how late a decoder is
  const x = new Float32Array(48000);
  x.fill(0.1);
  ok(clickIn(x, 48000) === null, "no click");
  x[2300] = -0.7;
  x[20000] = 1;
  ok(clickIn(x, 48000) === 2300 / 48000, "found, and not the music after it");
});

test("freeze: the statues strike what the wall shows, each its own", () => {
  const ends = (l: Limb) => l[2];
  const shape = (pose: number, seed = 0.5, round = 0) => bonesOf(rigOf(pose, seed, round), 1);
  const joints = (b: ReturnType<typeof shape>) => [...b.arms, ...b.legs].flatMap((l) => [l[1], l[2]]).flatMap((p) => [p[0], p[1] - b.lift]);
  const apart = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  for (let i = 0; i < POSE_COUNT; i++) {
    const name = POSES[i].id;
    for (const seed of [0, 0.2, 0.5, 0.77, 0.99]) {
      const b = shape(i, seed);
      const feet = b.legs.map(ends);
      ok(Math.abs(Math.min(feet[0][1], feet[1][1]) - 0.075) < 1e-6, `${name}: standing on the floor`);
      ok([...b.arms, ...b.legs].every((l) => l.every((p) => p[1] > 0.05 && p.every(Number.isFinite))), `${name}: nothing through the floor`);
      ok(b.lift > 0.15 && b.lift < LEG[0] + LEG[1] + 0.1, `${name}: up on its legs (${b.lift.toFixed(2)})`);
      // up where the picture has it up, down where it's down, out where it's out
      const s = POSES[i].shape;
      for (const [k, l] of [s.la, s.ra].entries()) {
        const y = -Math.cos((l[0] * Math.PI) / 180) * 18 - Math.cos((l[1] * Math.PI) / 180) * 17;
        const high = b.arms[k][2][1] - b.arms[k][0][1];
        if (Math.abs(y) > 12) ok(Math.sign(high) === Math.sign(y) && Math.abs(high) > 0.1, `${name}: ${k ? "right" : "left"} hand ${y > 0 ? "up" : "down"}`);
      }
      const bent = POSES[i].shape.rl[0] > 50 && POSES[i].shape.rl[1] < -40;
      ok(bent === feet[1][1] - feet[0][1] > 0.1, `${name}: ${bent ? "one leg" : "both feet"}`);
    }
    ok(apart(joints(shape(i, 0.3)), joints(shape(i, 0.3))) === 0, `${name}: the same on every phone`);
    for (let k = 0; k < i; k++) ok(apart(joints(shape(i)), joints(shape(k))) > 0.12, `${name} can't be taken for ${POSES[k].id}`);
  }
  const free = new Set(Array.from({ length: 12 }, (_, r) => joints(shape(-1, 0.4, r)).map((v) => v.toFixed(2)).join()));
  ok(free.size >= 6, `no pose asked for: caught some other way each round (${free.size} of 12)`);
  const crown = bonesOf(crownRig(), 1);
  ok(crown.arms.every((l) => l[2][1] > 1.2), "the winner's fists in the air");
  const none = bonesOf(rigOf(2, 0.5), 0);
  ok(none.lift === 0 && none.body === 1 && [...none.arms, ...none.legs].every((l) => l[2][0] === l[0][0] && l[2][1] === l[0][1]), "folded away: a 团子 with nothing sticking out");
  ok(seedOf("p0") !== seedOf("p1") && seedOf("p0") === seedOf("p0") && seedOf("x") < 1, "everyone's own number");
});

test("freeze: only the host sets it up; the round's trick and times reach every phone", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "freeze" });
  let v = t.view<V<"freeze">>("p1");
  ok(v.poses && v.slowmo && v.fakes && v.pose === -1, "every trick on by default, no pose before the first round");
  for (const x of ["poses", "slowmo", "fakes"]) t.g("p1", x, { on: false });
  v = t.view<V<"freeze">>("p1");
  ok(v.poses && v.slowmo && !!v.fakes, "only the host switches them");
  t.g("p0", "mode", { mode: "drink" });
  t.g("p0", "go");
  const lead = t.view<V<"freeze">>("p1").musicAt - clock;
  const seen: number[] = [];
  let lined: string | undefined;
  for (let r = 1; r <= 6; r++) {
    v = t.view<V<"freeze">>("p1");
    ok(v.phase === "dance" && v.round === r, `round ${r}`);
    ok(v.fresh === ([null, "pose", "slow", "fake"][r - 1] ?? null), "the new trick, while they dance");
    if (v.fresh) ok(v.musicAt - clock > lead + 1500, "and longer before the first beat, to hear about it");
    if (r === 4) ok(v.fakeAt! > v.musicAt && v.fakeEnd! > v.fakeAt! && v.stopAt > v.fakeEnd!, "the fake stop's times, on the server's clock");
    if (r > 1) ok(v.pose >= 0 && v.pose !== seen[seen.length - 1], "a new pose");
    seen.push(v.pose);
    ok(musicOk(v.tune) && v.song === olden(v.tune).song && v.groove === olden(v.tune).groove, "a song, and what an older page plays");
    if (r > 1) ok(v.tune === lined, "the one the last round lined up");
    lined = v.next;
    if (v.fakeAt) {
      t.advance(v.fakeAt + 300 - clock);
      t.g("p1", "moved");
      ok(t.view<V<"freeze">>("p1").moved.length === 0 && t.view<V<"freeze">>("p1").phase === "dance", "nobody is judged in a fake stop");
    }
    const w = freezeRound(t);
    ok(w.fresh === null && w.pose === v.pose && w.phase === "result", "judged");
    t.advance(BETWEEN_MS + 100);
  }
  const u = setup(2);
  u.act("p0", { a: "start", game: "freeze" });
  for (const x of ["poses", "slowmo", "fakes"]) u.g("p0", x, { on: false });
  // the host chooses the music, and the phones know the first song before the round
  u.g("p1", "music", { id: "swans" });
  ok(u.view<V<"freeze">>("p1").music === "mix", "only the host");
  u.g("p0", "music", { id: "../secret" });
  ok(u.view<V<"freeze">>("p1").music === "mix", "only what there is");
  u.g("p0", "music", { id: "guofeng" });
  const first = u.view<V<"freeze">>("p1");
  ok(first.music === "guofeng" && FREEZE_SONGS.find((s) => s.id === first.next)?.kind === "guofeng", "a kind of music");
  u.g("p0", "mode", { mode: "drink" });
  u.g("p0", "go");
  for (let r = 0; r < 5; r++) {
    v = u.view<V<"freeze">>("p1");
    ok(v.pose === -1 && !v.slowAt && !v.fakeAt && !v.fresh, "all off: always plain");
    ok((r > 0 || v.tune === first.next) && FREEZE_SONGS.find((s) => s.id === v.tune)?.kind === "guofeng", "and only that kind of music");
    freezeRound(u);
    u.advance(BETWEEN_MS + 100);
  }
});

test("freeze: a game where nobody goes out ends when the host says so, with everyone's falls", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "freeze" });
  t.g("p0", "mode", { mode: "drink" });
  t.g("p0", "go");
  freezeRound(t, () => t.g("p1", "moved"));
  t.g("p1", "finish");
  ok(t.view<V<"freeze">>("p0").phase === "result", "only the host can finish");
  t.advance(BETWEEN_MS + 100);
  freezeRound(t, () => (t.g("p1", "moved"), t.g("p2", "moved")));
  t.g("p0", "finish");
  let v = t.view<V<"freeze">>("p2");
  ok(v.phase === "end" && v.winner === null && v.falls?.p1 === 2 && v.falls.p2 === 1 && !v.falls.p0, "finished: who fell how often");
  t.advance(20_000);
  ok(t.view<V<"freeze">>("p2").phase === "end", "and no round starts by itself");
  t.g("p0", "again");
  v = t.view<V<"freeze">>("p2");
  ok(v.phase === "ready" && Object.keys(v.falls ?? {}).length === 0, "a new game starts from nothing");
  const k = setup(3);
  k.act("p0", { a: "start", game: "freeze" });
  k.g("p0", "go");
  freezeRound(k);
  k.g("p0", "finish");
  ok(k.view<V<"freeze">>("p0").phase === "result", "a knockout plays to its winner");
});

test("freeze: the beat everyone dances on, through slow motion and a fake stop", () => {
  const t = { bpm: 120, start: 1000, slowAt: 5000, slowEnd: 9000 };
  ok(beatAt(t, 1000) === 0 && beatAt(t, 3000) === 4, "two beats a second");
  ok(beatAt(t, 5000) === 8 && beatAt(t, 7000) === 10 && beatAt(t, 9000) === 12, "half as fast in the slow stretch");
  ok(beatAt(t, 10_000) === 14, "and on from there");
  ok(beatAt(t, 500) === -1, "counting in before the first");
  ok(partAt(t, 900) === "wait" && partAt(t, 1000) === "play" && partAt(t, 5000) === "slow" && partAt(t, 9000) === "play", "what the music is doing");
  const f = { bpm: 120, start: 0, fakeAt: 4000, fakeEnd: 5000 };
  ok(partAt(f, 3999) === "play" && partAt(f, 4000) === "fake" && partAt(f, 5000) === "play" && beatAt(f, 5000) === 10, "a fake stop: the count goes on under it");
});

test("freeze: everyone has a place on the floor, nobody on top of anyone, whatever the table", () => {
  ok(rowsOf(5, 3).join() === "2,1,2" && rowsOf(7, 3).join() === "2,3,2" && rowsOf(8, 3).join() === "3,2,3", "five stand like the five on a die");
  for (const wide of [false, true])
    for (let n = 1; n <= 24; n++)
      for (const solo of [false, true])
        for (const f of floorsFor(n, wide, solo)) {
          ok(f.spots.length === n, `${n} people, ${f.spots.length} places`);
          for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) ok(Math.hypot(f.spots[i].x - f.spots[j].x, f.spots[i].z - f.spots[j].z) > 1.2, `${n} (${f.rows} rows): ${i} and ${j} stand apart`);
          if (solo && n > 1) ok(f.spots.every((s, i) => i === 0 || s.z < f.spots[0].z), "this phone's own in front of everyone");
        }
  ok(floorOf([3], true).rows === 1, "one row");
});

test("freeze: the four photos, and who gets a mention", () => {
  const s = (round: number, moved: number) => ({ round, moved: Array.from({ length: moved }, (_, i) => `p${i}`), pose: -1, picture: null as unknown as HTMLCanvasElement });
  const some = [s(1, 0), s(2, 3), s(3, 0), s(4, 1), s(5, 2), s(6, 0)];
  ok(
    bestShots(some)
      .map((x) => x.round)
      .join() === "1,2,5,6",
    "the first, the last, and the two with the most on the floor, in order",
  );
  ok(bestShots(some.slice(0, 3)).length === 3, "all of them when there are few");
  const people = [
    { name: "A", falls: 0 },
    { name: "B", falls: 3 },
    { name: "C", falls: 1 },
  ];
  ok(holdAwards(people, "drink", null).stillest.join() === "A" && holdAwards(people, "drink", null).fidgets.join() === "B", "stillest, and the fidget");
  ok(holdAwards(people.map((p) => ({ ...p, falls: 1 })), "drink", null).stillest.length === 0, "all the same: nobody is singled out");
  const out = holdAwards([{ name: "A", falls: 0 }, { name: "B", falls: 1, outAt: 2 }, { name: "C", falls: 1, outAt: 5 }], "out", "A");
  ok(out.stillest.join() === "A" && out.fidgets.join() === "B", "a knockout: who won, and who fell first");
});

test("freeze: a held phone's judge: a bump or a shaky hand passes, a step doesn't", () => {
  const run = (strength: (i: number) => number, n = 180) => {
    const j = freezeJudge();
    for (let i = 0; i < n; i++) if (j.feed(strength(i), i * (1000 / 60))) return i;
    return -1;
  };
  ok(run(() => 0.3) === -1, "a hand's tremor never counts");
  ok(run((i) => (i === 60 ? 5 : 0.2)) === -1, "one bump doesn't count");
  ok(run((i) => (i % 15 === 0 ? 2 : 0.3)) === -1, "a shaky hand's twitches don't add up");
  ok(run(() => 0.8) === -1, "a phone whose sensor reads noisy isn't caught for holding still");
  const step = run((i) => (i >= 60 ? 3 : 0.2));
  ok(step > 60 && step < 72, `a step counts within 200 ms (reading ${step - 60})`);
  const dancing = run(() => 3);
  ok(dancing >= 18 && dancing <= 20, `still dancing through the 300 ms it learns from: caught as soon as it's learned (reading ${dancing})`);
});

test("freeze: the next round's time, through a pause; everyone moved in knockout", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "freeze" });
  t.g("p0", "mode", { mode: "drink" });
  t.g("p0", "go");
  let v = t.view<V<"freeze">>("p1");
  ok(v.nextAt === 0, "no next round while dancing");
  t.advance(v.stopAt - clock + 10);
  t.advance(v.judgeAt - clock + 10);
  v = t.view<V<"freeze">>("p1");
  ok(v.phase === "result" && v.nextAt > clock && v.nextAt - clock <= BETWEEN_MS, "judged: the next round has a time");
  t.g("p0", "pause");
  ok(t.view<V<"freeze">>("p1").nextAt === 0 && !t.view<V<"freeze">>("p1").auto, "paused: no time, every phone can tell");
  t.advance(20_000);
  ok(t.view<V<"freeze">>("p1").phase === "result", "still waiting 20 s later");
  t.g("p0", "pause");
  v = t.view<V<"freeze">>("p1");
  ok(v.auto && v.nextAt === clock + BETWEEN_MS, "resumed: the time counts from now");
  t.advance(BETWEEN_MS + 100);
  ok(t.view<V<"freeze">>("p1").phase === "dance", "and the round starts then");
  // knockout: everyone still dancing moved, nobody goes out
  const k = setup(3);
  k.act("p0", { a: "start", game: "freeze" });
  k.g("p0", "go");
  v = k.view<V<"freeze">>("p0");
  k.advance(v.stopAt - clock + 10);
  for (const p of ["p0", "p1", "p2"]) k.g(p, "moved");
  k.advance(v.judgeAt - clock + 10);
  v = k.view<V<"freeze">>("p0");
  ok(v.phase === "result" && v.alive.length === 3 && v.out.length === 0 && v.moved.length === 3, "all moved: nobody out, all three marked");
});

test("freeze: slow motion: never round 1, on bar lines, fast movers caught only in it", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "freeze" });
  let v = t.view<V<"freeze">>("p1");
  ok(v.slowmo && v.slowAt === 0 && v.fast.length === 0, "on by default, nothing slow before a round");
  t.g("p1", "slowmo", { on: false });
  ok(t.view<V<"freeze">>("p1").slowmo, "only the host switches it");
  t.g("p0", "mode", { mode: "drink" });
  t.g("p0", "go");
  let slowRounds = 0;
  for (let r = 1; r <= 24 && slowRounds < 3; r++) {
    v = t.view<V<"freeze">>("p1");
    if (r < 3) ok(v.slowAt === 0, "not before the round that brings it");
    if (v.slowAt) {
      slowRounds++;
      const bar = (4 * 60000) / songBpm(v.tune!);
      const into = (v.slowAt - v.musicAt) / bar;
      const long = (v.slowEnd - v.slowAt) / bar;
      ok(Math.abs(into - Math.round(into)) < 1e-6 && Math.round(into) >= 2 && Math.round(into) <= 3, `slows on a bar line, after 2 or 3 bars (${into})`);
      ok(Math.abs(long - Math.round(long)) < 1e-6 && (Math.round(long) === 4 || Math.round(long) === 6), `2 or 3 bars at half speed (${long} bars of time)`);
      ok(v.stopAt >= v.slowAt + 2500 && v.stopAt <= v.slowEnd + 7000, "the cut lands in the slow part or a few seconds after it");
      // a held phone gets a moment to slow down; then moving fast gives it away
      t.advance(v.slowAt + 200 - clock);
      t.g("p1", "moved");
      ok(t.view<V<"freeze">>("p1").moved.length === 0, "not while slowing down");
      t.advance(v.slowAt + SLOW_GRACE_MS + 50 - clock);
      t.g("p1", "moved");
      let w = t.view<V<"freeze">>("p1");
      ok(w.phase === "dance" && w.fast.includes("p1") && w.moved.includes("p1"), `too fast in the slow part: caught, still dancing (${w.phase} ${w.fast} ${w.moved} ${clock - v.slowAt} ${v.stopAt - v.slowAt})`);
      if (v.stopAt > v.slowEnd + 1000) {
        t.advance(v.slowEnd + 700 - clock);
        t.g("p2", "moved");
        w = t.view<V<"freeze">>("p1");
        ok(!w.moved.includes("p2"), "back at full speed, moving is fine again");
      }
    }
    t.advance(v.stopAt - clock + 10);
    t.advance(v.judgeAt - clock + 10);
    v = t.view<V<"freeze">>("p1");
    if (slowRounds && v.round === r) ok(v.phase === "result", "judged");
    t.advance(BETWEEN_MS + 100);
    ok(t.view<V<"freeze">>("p1").fast.length === 0, "a new round starts with nobody caught");
  }
  ok(slowRounds >= 1, `some rounds go slow (${slowRounds})`);
  const u = setup(2);
  u.act("p0", { a: "start", game: "freeze" });
  u.g("p0", "slowmo", { on: false });
  u.g("p0", "go");
  for (let r = 0; r < 8; r++) {
    v = u.view<V<"freeze">>("p1");
    ok(v.slowAt === 0, "off: never slow");
    u.advance(v.stopAt - clock + 10);
    u.advance(v.judgeAt - clock + 10);
    u.advance(BETWEEN_MS + 100);
    if (u.view<V<"freeze">>("p1").phase !== "dance") break;
  }
});

test("freeze online: a phone just watching judges through its camera; the judging waits for its names", () => {
  // p0 hosts, p1 and p2 dance, p3 just watches and stands its phone on the table
  const t = setup(4);
  t.act("p3", { a: "watch", on: true });
  t.act("p0", { a: "start", game: "freeze" });
  t.g("p0", "slowmo", { on: false });
  t.g("p0", "mode", { mode: "drink" });
  t.g("p1", "cam", { on: true });
  ok(t.view<V<"freeze">>("p0").cam === null, "a dancer can't be the camera");
  t.g("p3", "cam", { on: true });
  let v = t.view<V<"freeze">>("p0");
  ok(v.cam === "p3" && !v.alive.includes("p3"), "the watcher's phone is the camera, off the floor");
  t.g("p0", "go");
  v = t.view<V<"freeze">>("p0");
  ok(v.camSaw === -1, "it hasn't said yet");
  t.advance(v.stopAt - clock + 10);
  t.g("p3", "catch", { pid: "p1" });
  ok(t.view<V<"freeze">>("p0").moved.includes("p1"), "the camera's phone can name someone in the hold");
  t.g("p3", "camsaw", { n: 2 });
  t.advance(v.judgeAt - clock + 10);
  v = t.view<V<"freeze">>("p0");
  ok(v.phase === "check" && v.camSaw === 2 && Math.abs(v.checkAt - (clock + CHECK_MS)) <= 10, "it saw two move: the judging waits for their names");
  t.g("p1", "camdone");
  ok(t.view<V<"freeze">>("p0").phase === "check", "a dancer can't end it");
  t.g("p3", "catch", { pid: "p2" });
  t.g("p3", "camdone");
  v = t.view<V<"freeze">>("p0");
  ok(v.phase === "result" && v.moved.includes("p1") && v.moved.includes("p2"), "named, then judged");
  t.advance(1200);
  ok(t.pens().some((p) => p.who.includes("p1") && p.who.includes("p2")), "both drink");
  // next round: it saw nobody move, so nothing waits
  t.advance(BETWEEN_MS - 1100);
  v = t.view<V<"freeze">>("p0");
  ok(v.phase === "dance" && v.camSaw === -1 && v.moved.length === 0, "a new round, the count cleared");
  t.advance(v.stopAt - clock + 10);
  t.g("p3", "camsaw", { n: 0 });
  t.advance(v.judgeAt - clock + 10);
  ok(t.view<V<"freeze">>("p0").phase === "result", "it saw nobody move: judged straight away");
  // a round where its phone never says: the judging waits, then goes ahead
  t.advance(BETWEEN_MS + 100);
  v = t.view<V<"freeze">>("p0");
  t.advance(v.judgeAt - clock + 10);
  ok(t.view<V<"freeze">>("p0").phase === "check", "no count: it waits for the phone");
  t.g("p3", "camsaw", { n: 3 });
  ok(t.view<V<"freeze">>("p0").phase === "check" && t.view<V<"freeze">>("p0").camSaw === 3, "a late count that saw people: still waiting");
  t.advance(CHECK_MS);
  ok(t.view<V<"freeze">>("p0").phase === "result", "and not for ever");
  // the host can name and end it too; the camera's phone going stands it down
  t.advance(BETWEEN_MS + 100);
  v = t.view<V<"freeze">>("p0");
  t.advance(v.judgeAt - clock + 10);
  t.g("p3", "camsaw", { n: 0 });
  ok(t.view<V<"freeze">>("p0").phase === "result", "a late count that saw nobody: judged");
  t.advance(BETWEEN_MS + 100);
  v = t.view<V<"freeze">>("p0");
  t.advance(v.judgeAt - clock + 10);
  t.g("p0", "camdone");
  ok(t.view<V<"freeze">>("p0").phase === "result", "the host ends the wait");
  t.g("p3", "cam", { on: false });
  ok(t.view<V<"freeze">>("p0").cam === null, "its phone stands down");
  t.g("p3", "cam", { on: true });
  t.advance(BETWEEN_MS + 100);
  v = t.view<V<"freeze">>("p0");
  t.advance(v.judgeAt - clock + 10);
  ok(t.view<V<"freeze">>("p0").phase === "check", "waiting again");
  t.act("p3", { a: "leave" } as Action);
  v = t.view<V<"freeze">>("p0");
  ok(v.cam === null && v.phase === "result", "the camera's phone left: judged at once");
  // knockout: someone out can hold the camera, and dances again next game
  const k = setup(3);
  k.act("p0", { a: "start", game: "freeze" });
  k.g("p0", "slowmo", { on: false });
  k.g("p0", "go");
  v = k.view<V<"freeze">>("p0");
  k.advance(v.stopAt - clock + 10);
  k.g("p2", "moved");
  k.advance(v.judgeAt - clock + 10);
  ok(k.view<V<"freeze">>("p0").out.includes("p2"), "p2 is out");
  k.g("p2", "cam", { on: true });
  ok(k.view<V<"freeze">>("p0").cam === "p2", "and holds the camera");
  k.advance(BETWEEN_MS + 100);
  v = k.view<V<"freeze">>("p0");
  k.advance(v.stopAt - clock + 10);
  k.g("p1", "moved");
  k.advance(v.judgeAt - clock + 10);
  v = k.view<V<"freeze">>("p0");
  ok(v.phase === "check", "p2's camera hasn't said: wait");
  k.g("p2", "camdone");
  ok(k.view<V<"freeze">>("p0").phase === "result" && k.view<V<"freeze">>("p0").alive.join() === "p0", "p1 out");
  k.g("p0", "go");
  ok(k.view<V<"freeze">>("p0").phase === "end" && k.view<V<"freeze">>("p0").winner === "p0", "p0 wins, crowned at the host's tap");
  k.g("p0", "again");
  ok(k.view<V<"freeze">>("p0").cam === null, "a new game: p2 dances again, no camera");
});

test("freeze: the slow stretch's music grid, and the held phone's slow-motion judge", () => {
  // 16 steps normal, 8 slow (16 steps of time), then normal again
  const g = slowGrid(1, 16, 8);
  ok(g.at(16) === 16 && g.at(17) === 18 && g.at(24) === 32 && g.at(25) === 33, "half speed from step 16 to 24, then full speed");
  ok(!g.isSlow(15) && g.isSlow(16) && g.isSlow(23) && !g.isSlow(24), "which steps are slow");
  for (const t of [0, 0.5, 15.9, 16, 16.1, 17.9, 31.9, 32, 32.2, 40]) {
    const n = g.after(t);
    ok(g.at(n) >= t - 1e-9 && (n === 0 || g.at(n - 1) < t), `a late phone joins on the next step (${t} → ${n})`);
  }
  ok(slowGrid(1, 16, 0).at(40) === 40, "no slow stretch: an even grid");
  // the server's times, back to steps: 2 bars in, 2 bars long at half speed
  const bar = (4 * 60000) / 118;
  const st = slowSteps(118, 2 * bar, 2 * bar + 4 * bar);
  ok(st.from === 32 && st.steps === 32, `in steps (${st.from}, ${st.steps})`);
  const run = (strength: (i: number) => number, n = 120) => {
    const j = slowJudge();
    for (let i = 0; i < n; i++) if (j.feed(strength(i), i * (1000 / 60))) return i;
    return -1;
  };
  ok(run(() => 1.6) === -1, "a slow-motion dance passes");
  ok(run((i) => (i % 30 === 0 ? 6 : 1)) === -1, "a bump now and then passes");
  const fast = run((i) => (i >= 30 ? 4 : 1));
  ok(fast > 30 && fast < 50, `a full-speed move counts within about 300 ms (reading ${fast - 30})`);
});

/* A pretend camera for the phone that judges: people drawn as blocks (head, trunk, two arms, two legs) in a room with a pattern, 240 points by 320. */
type Doll = { x: number; feet: number; tall: number; /** left and right arm: 0 hanging, 1 straight up, -1 across the chest */ arms?: [number, number]; shade?: number };
const LOOK_W = 240;
const LOOK_H = 320;
function lookAt(dolls: Doll[], o: { dx?: number; dy?: number; light?: number; lamp?: number; ghost?: boolean; seed?: number } = {}): Look {
  const { dx = 0, dy = 0, light = 1, lamp = 0 } = o;
  const who = new Uint8Array(LOOK_W * LOOK_H);
  const grey = new Float32Array(LOOK_W * LOOK_H);
  let r = o.seed ?? 5;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647 - 0.5;
  const inBox = (x: number, y: number, x0: number, y0: number, x1: number, y1: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const part = (d: Doll, x: number, y: number): number => {
    const t = d.tall;
    const u = (x - d.x) / t;
    const v = (y - (d.feet - t)) / t;
    if (Math.hypot(u, v - 0.075) < 0.07 || inBox(u, v, -0.03, 0.1, 0.03, 0.2)) return 60;
    if (inBox(u, v, -0.12, 0.15, 0.12, 0.52)) {
      for (const a of d.arms ?? [0, 0]) if (a === -1 && inBox(u, v, -0.1, 0.26, 0.1, 0.33)) return 60;
      return d.shade ?? 170;
    }
    if (inBox(u, v, -0.11, 0.52, -0.02, 1) || inBox(u, v, 0.02, 0.52, 0.11, 1)) return 45;
    for (const [side, a] of [
      [-1, d.arms?.[0] ?? 0],
      [1, d.arms?.[1] ?? 0],
    ]) {
      if (a === -1) continue;
      // (hanging down beside the trunk, straight up beside the head, or out to the side in between)
      const turn = a * Math.PI;
      const ex = side * 0.14;
      const lx = u - ex;
      const ly = v - 0.19;
      const along = lx * side * Math.sin(turn) + ly * Math.cos(turn);
      const off = Math.abs(lx * side * Math.cos(turn) - ly * Math.sin(turn));
      if (along >= -0.02 && along <= 0.34 && off < 0.032) return 60;
    }
    return -1;
  };
  for (let y = 0; y < LOOK_H; y++)
    for (let x = 0; x < LOOK_W; x++) {
      const px = x - dx;
      const py = y - dy;
      const i = y * LOOK_W + x;
      let g = 112 + 26 * Math.sin(px * 0.21) * Math.cos(py * 0.17) + (px > 150 && px < 185 && py > 40 && py < 90 ? 55 : 0) - (py > 250 ? 30 : 0);
      let p = 8;
      for (const d of dolls) {
        const c = part(d, px, py);
        if (c >= 0) ((g = c + 10 * Math.sin(py * 0.4)), (p = 235));
      }
      // (an outline that flickers on a coat: the coat is where it was)
      if (o.ghost && inBox(px, py, 20, 120, 44, 190)) p = 200;
      who[i] = p + rnd() * 10;
      grey[i] = Math.max(0, Math.min(255, g * light * (1 + lamp * Math.sin((x + y) * 0.012 + lamp * 40)) + rnd() * 8));
    }
  return { who, grey, w: LOOK_W, h: LOOK_H };
}
/** A hold: a look every 66 ms from when the judging starts. Gives back where whoever was caught stands (in points), and after how long the first was. */
function holdOf(look: (ms: number) => Look, slide: (ms: number) => { x: number; y: number } = () => ({ x: 0, y: 0 }), long = 2400) {
  const j = outlineJudge();
  j.arm();
  let first = -1;
  for (let ms = 0; ms <= long; ms += 66) {
    const o = look(ms);
    j.feed(o, 1000 + ms, torsoIn(o.who, o.w, o.h), slide(ms));
    if (first < 0 && j.caught.length) first = ms;
  }
  return { at: j.caught.map((m) => Math.round(m.x * LOOK_W)).sort((a, b) => a - b), first, boxes: j.caught.map((m) => m.box) };
}

test("freeze: the phone that judges: who holds still passes, whoever moves is caught, and nobody else", () => {
  const three: Doll[] = [
    { x: 60, feet: 300, tall: 230 },
    { x: 124, feet: 292, tall: 205, arms: [0.85, 0.85] },
    { x: 184, feet: 296, tall: 190 },
  ];
  const but = (i: number, d: Partial<Doll>) => three.map((x, k) => (k === i ? { ...x, ...d } : x));
  ok(holdOf((ms) => lookAt(three, { seed: ms + 1 })).at.length === 0, "three holding still: nobody");
  // the middle one lets an arm down, right across the one beside them
  const arm = holdOf((ms) => lookAt(ms > 900 ? but(1, { arms: [0.85, 0.25] }) : three, { seed: ms + 1 }));
  ok(arm.at.length === 1 && Math.abs(arm.at[0] - 124) < 14, `the middle one's arm: only the middle one (${arm.at})`);
  ok(arm.first > 900 && arm.first < 1300, `within a third of a second (${arm.first - 900} ms)`);
  ok(arm.boxes[0].x0 * LOOK_W > 70 && arm.boxes[0].x1 * LOOK_W < 220 && arm.boxes[0].y0 * LOOK_H < 100 && arm.boxes[0].y1 * LOOK_H > 280, `the box is round them, head to feet, and where the arm went (${JSON.stringify(arm.boxes[0])})`);
  const both = holdOf((ms) => lookAt(ms > 900 ? but(1, { arms: [0.85, 0.25] }).map((d, k) => (k === 0 ? { ...d, arms: [0.5, 0] as [number, number] } : d)) : three, { seed: ms + 1 }));
  ok(both.at.length === 2, `two move: two caught (${both.at})`);
  ok(holdOf((ms) => lookAt(ms > 900 ? but(2, { x: 187 }) : three, { seed: ms + 1 })).at.length === 0, "a sway of two or three centimetres passes");
  const step = holdOf((ms) => lookAt(ms > 900 ? but(2, { x: 200 }) : three, { seed: ms + 1 }));
  ok(step.at.length === 1 && step.at[0] > 170, `a step doesn't (${step.at})`);
  const chest = holdOf((ms) => lookAt(ms > 900 ? but(0, { arms: [0, -1], shade: 170 }) : three, { seed: ms + 1 }));
  ok(chest.at.length === 1 && Math.abs(chest.at[0] - 60) < 16, `an arm put across a chest, inside the outline (${chest.at})`);
  // far away (a third as tall) it is held to the same bar
  const far: Doll[] = [
    { x: 80, feet: 230, tall: 92 },
    { x: 150, feet: 230, tall: 88 },
  ];
  ok(holdOf((ms) => lookAt(far, { seed: ms + 1 })).at.length === 0, "far away, holding still");
  const farArm = holdOf((ms) => lookAt(ms > 900 ? [far[0], { ...far[1], arms: [0, 0.5] }] : far, { seed: ms + 1 }));
  ok(farArm.at.length === 1 && Math.abs(farArm.at[0] - 150) < 12, `far away, an arm out (${farArm.at})`);
});

test("freeze: the phone that judges isn't fooled by the lights, a flicker, or the hand that holds it", () => {
  const two: Doll[] = [
    { x: 80, feet: 300, tall: 220 },
    { x: 165, feet: 295, tall: 210, arms: [0.5, 0] },
  ];
  ok(holdOf((ms) => lookAt(two, { light: 1 + 0.3 * Math.sin(ms / 400), seed: ms + 1 })).at.length === 0, "the camera changes its exposure");
  ok(holdOf((ms) => lookAt(two, { lamp: Math.floor(ms / 200) % 2 ? 0.45 : -0.45, seed: ms + 1 })).at.length === 0, "coloured lamps go round");
  const lit = holdOf((ms) => lookAt(ms > 900 ? [two[0], { ...two[1], arms: [0, 0.6] }] : two, { lamp: Math.floor(ms / 200) % 2 ? 0.45 : -0.45, seed: ms + 1 }));
  ok(lit.at.length === 1 && Math.abs(lit.at[0] - 165) < 16, `and somebody moving under them is still caught (${lit.at})`);
  ok(holdOf((ms) => lookAt(two, { ghost: ms > 1000, seed: ms + 1 })).at.length === 0, "an outline appears on a coat that was there all along");
  ok(holdOf((ms) => lookAt(ms === 1056 ? [two[0]] : two, { seed: ms + 1 })).at.length === 0, "one odd outline doesn't count");
  // a hand is never quite still: the whole picture slides, and the room behind says by how much
  const drift = (ms: number) => ({ dx: Math.round(5 * Math.sin(ms / 500)), dy: Math.round(4 * Math.sin(ms / 700)) });
  const shrink = (o: Look) => {
    const w = 96;
    const h = 128;
    const g = new Float32Array(w * h);
    const skip = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const at = Math.floor((y + 0.5) * 2.5) * LOOK_W + Math.floor((x + 0.5) * 2.5);
        let sum = 0;
        for (const k of [-LOOK_W, -1, 0, 1, LOOK_W]) sum += o.grey[Math.max(0, Math.min(o.grey.length - 1, at + k))];
        g[y * w + x] = sum / 5;
        skip[y * w + x] = o.who[at] > 40 ? 1 : 0;
      }
    return { g, skip, w, h };
  };
  const s0 = shrink(lookAt(two, { seed: 1 }));
  const steady = makeSteady(s0.w, s0.h);
  steady.begin(s0.g, s0.skip);
  let worst = 0;
  const slides = new Map<number, { x: number; y: number }>();
  for (let ms = 0; ms <= 2400; ms += 66) {
    const d = drift(ms);
    const at = steady.since(shrink(lookAt(two, { ...d, seed: ms + 1 })).g);
    slides.set(ms, at);
    worst = Math.max(worst, Math.abs(at.x * LOOK_W - d.dx), Math.abs(at.y * LOOK_H - d.dy));
  }
  ok(worst < 1.6, `the slide is read off the room (at most ${worst.toFixed(2)} points out)`);
  ok(holdOf((ms) => lookAt(two, { ...drift(ms), seed: ms + 1 }), (ms) => slides.get(ms)!).at.length === 0, "nobody is blamed for a shaking hand");
  const shaky = holdOf((ms) => lookAt(ms > 900 ? [{ ...two[0], arms: [0.6, 0] }, two[1]] : two, { ...drift(ms), seed: ms + 1 }), (ms) => slides.get(ms)!);
  ok(shaky.at.length === 1 && Math.abs(shaky.at[0] - 80) < 20, `and somebody moving in front of one is (${shaky.at})`);
  // the yardstick doesn't grow with arms in the air
  const down = lookAt([{ x: 120, feet: 300, tall: 220 }]);
  const up = lookAt([{ x: 120, feet: 300, tall: 220, arms: [1, 1] }]);
  const [a, b] = [torsoIn(down.who, LOOK_W, LOOK_H), torsoIn(up.who, LOOK_W, LOOK_H)];
  ok(Math.abs(a - 64) < 10 && Math.abs(b / a - 1) < 0.2, `a torso is a torso, arms up or down (${a.toFixed(0)}, ${b.toFixed(0)})`);
  ok(torsoIn(lookAt([]).who, LOOK_W, LOOK_H) === 0, "an empty room has nobody in it");
  const j = outlineJudge();
  for (let ms = 0; ms < 1500; ms += 66) j.feed(lookAt(ms > 500 ? [two[0]] : two, { seed: ms + 1 }), ms, 64);
  ok(!j.caught.length, "before it's armed nobody is caught");
});

test("freeze: the wood comes off whoever moved and nobody beside them, from the middle out", () => {
  const three: Doll[] = [
    { x: 60, feet: 300, tall: 230 },
    { x: 124, feet: 292, tall: 205, arms: [0.9, 0.9] },
    { x: 184, feet: 296, tall: 190 },
  ];
  const o = lookAt(three);
  const t = torsoIn(o.who, o.w, o.h);
  const mover = { x: 124 / LOOK_W, box: { x0: 0.35, y0: 0.15, x1: 0.7, y1: 0.95 }, at: 0 };
  const all = bodiesOf(o.who, o.w, o.h, t, [mover], () => 1);
  const at = (m: Uint8Array, x: number, y: number) => m[Math.round(y) * LOOK_W + Math.round(x)];
  ok(at(all, 124, 160) > 240 && at(all, 118, 280) > 200 && at(all, 124, 102) > 200, "their trunk, a leg and their head");
  ok(at(all, 124 + 28 + 10, 126 - 40) > 200, "and the arm they hold up");
  ok(at(all, 60, 170) === 0 && at(all, 184, 190) === 0 && at(all, 178, 280) === 0, "not the ones beside them");
  const early = bodiesOf(o.who, o.w, o.h, t, [mover], () => 0.3);
  ok(at(early, 124, 160) > 240 && at(early, 118, 285) === 0, "a third of the way: the trunk, not yet the feet");
  ok(bodiesOf(o.who, o.w, o.h, t, [], () => 1).every((v) => v === 0), "nobody moved: nobody comes out");
});

/** On to `more` ms after a limbo bar opens, however long its count-in is (the first bar's is longer: the phones have to get onto everyone's chests). */
const countedIn = (t: ReturnType<typeof setup>, more = 100) => t.advance(t.view<V<"limbo">>("p0").startAt - clock + more);

test("limbo: lean to pass, miss and drink, last one wins", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "limbo" });
  for (const p of ["p0", "p1", "p2"]) t.g(p, "sensor", { on: true });
  t.g("p0", "go");
  let v = t.view<V<"limbo">>("p0");
  ok(v.phase === "go" && v.angle === 20, "first bar at 20 degrees");
  ok(v.startAt - clock === 6500, "with six and a half seconds to get the phone onto your chest");
  countedIn(t);
  t.g("p0", "pass", { deg: 24 });
  t.g("p1", "pass", { deg: 31 });
  t.g("p2", "fail");
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "result" && v.out.includes("p2"), "p2 out");
  t.advance(7100);
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "go" && v.angle === 30, "the bar drops");
  ok(v.startAt - clock <= 3500 && v.startAt - clock > 3000, "and the count-in is the usual three");
  countedIn(t);
  t.g("p0", "best", { deg: 28 });
  t.g("p1", "pass", { deg: 33 });
  t.advance(16_000);
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "end" && v.winner === "p1", "time up: p0 misses, p1 wins");
});

test("limbo: how someone looks is their own to pick, everyone sees it, and it stays for the next game", () => {
  // (the clock and the dice put back after: tests further down count on where they were)
  const seedWas = seed, clockWas = clock;
  const t = setup(3);
  t.act("p0", { a: "start", game: "limbo" });
  const looks = () => JSON.stringify(t.view<V<"limbo">>("p2").looks);
  ok(looks() === "{}", "nobody has picked yet");
  t.g("p1", "look", { n: 7 });
  ok(looks() === '{"p1":7}', "p1 picks one, and p2's phone sees it");
  for (const n of [-1, 3.5, 64, "9x", null, undefined]) t.g("p1", "look", { n });
  ok(looks() === '{"p1":7}', `anything that isn't one of them is let go (${looks()})`);
  t.g("p1", "look", { n: 4 });
  for (const p of ["p0", "p1", "p2"]) t.g(p, "sensor", { on: true });
  t.g("p0", "go");
  countedIn(t);
  t.g("p1", "pass", { deg: 25 });
  t.g("p0", "fail");
  t.g("p2", "fail");
  ok(t.view<V<"limbo">>("p0").phase === "end", "a game played through");
  t.g("p0", "again");
  ok(looks() === '{"p1":4}', "and p1 still looks the way they picked");
  seed = seedWas;
  clock = clockWas;
});

test("limbo: a bar two notches higher is everyone's bar of two levels ago, all the way down", () => {
  const down = Array.from({ length: 19 }, (_, l) => easedAngle(l));
  ok(down.join() === "14,17,20,30,38,45,51,56,60,64,67,70,73,76,79,82,85,85,85", `the bars of somebody who has it: ${down.join(", ")}`);
  ok(Array.from({ length: 17 }, (_, l) => easedAngle(l, "steady")).join() === "14,17,20,30,38,45,51,56,60,64,67,70,73,76,76,76,76", "hold steady stops at 82 for the others, and at 76 for them");
  for (const mode of LIMBO_MODES.filter((m) => m !== "blind"))
    for (let l = 0; l < 24; l++) {
      if (easedAngle(l, mode) >= limboAngle(l, mode)) ok(false, `${mode}, bar ${l + 1}: ${easedAngle(l, mode)}° is no easier than ${limboAngle(l, mode)}°`);
      if (l && easedAngle(l, mode) < easedAngle(l - 1, mode)) ok(false, `${mode}, bar ${l + 1} comes back up for them`);
    }
  ok(angleFor(4, "classic", true) === 38 && angleFor(4, "classic", false) === 51, "bar 5: 38 for them, 51 for everybody else");
  // a moving bar goes as deep as their own, on the same beat, and is never upright
  for (let l = 0; l < 20; l++) {
    const bar = barFor("moving", l, () => 0);
    const own = barTo(bar, easedAngle(l));
    const path = Array.from({ length: 200 }, (_, i) => barAngleAt(easedAngle(l), own, (i * bar.moveMs) / 199));
    if (Math.abs(Math.max(...path) - easedAngle(l)) > 0.1 || Math.min(...path) < 8 - 1e-9 || own.period !== bar.period || own.moveMs !== bar.moveMs) ok(false, `bar ${l + 1}: theirs goes from ${Math.min(...path)} to ${Math.max(...path)}`);
    if (barTo(bar, limboAngle(l)) !== bar) ok(false, `bar ${l + 1}: and everybody else's stays the very same`);
  }
  const still = barFor("tilt", 3, () => 1);
  ok(barTo(still, 20) === still, "any other bar asks the same of everybody, but for its angle");
});

test("limbo: the bar two notches higher is their own to pick, before a game; and with nobody under, closest to their own bar wins", () => {
  const was = { seed, clock };
  try {
    const t = setup(3);
    t.act("p0", { a: "start", game: "limbo" });
    const view = () => t.view<V<"limbo">>("p2");
    const ease = () => view().ease!.join();
    ok(ease() === "", "nobody has it to begin with");
    t.g("p1", "ease", { on: true });
    ok(ease() === "p1", "p1 takes it, and p2's phone sees it");
    for (const on of ["yes", 1, null, undefined]) t.g("p2", "ease", { on });
    t.g("p1", "ease", { on: true });
    ok(ease() === "p1", `anything but a plain yes is no, and twice is once (${ease()})`);
    t.g("p1", "ease", { on: false });
    ok(ease() === "", "and p1 can give it back");
    t.g("p1", "ease", { on: true });
    for (const p of ["p0", "p1", "p2"]) t.g(p, "sensor", { on: true });
    t.g("p0", "go");
    t.g("p1", "ease", { on: false });
    t.g("p2", "ease", { on: true });
    ok(ease() === "p1", "nobody's bar changes in the middle of a game");
    // two bars that everyone gets under: a pass that says no number is a pass at their own bar
    for (let l = 0; l < 2; l++) {
      countedIn(t);
      for (const p of ["p0", "p1", "p2"]) t.g(p, "pass");
      ok(view().best.p1 === easedAngle(l) && view().best.p0 === limboAngle(l), `bar ${l + 1}: under at ${view().best.p1}°, the others at ${view().best.p0}°`);
      t.advance(7100);
    }
    // the third, 38 for everybody else and 20 for p1: nobody gets under it
    ok(view().level === 2 && view().angle === 38, "the third bar, and the table's is where it always is");
    countedIn(t);
    t.g("p0", "best", { deg: 30 });
    t.g("p2", "best", { deg: 31 });
    t.g("p1", "best", { deg: 15 });
    t.advance(16_000);
    ok(view().phase === "end" && view().winner === "p1", `p1 was 5° short of their own bar and p2 7° of theirs: ${view().winner} wins`);
    t.g("p0", "again");
    ok(ease() === "p1", "p1 still has it for the next game");
    // the first bar again, 20 and for p1 14: p1 further off than p2, and then not leaning at all
    for (const [p1, p2, winner] of [[10, 17, "p2"], [0, 1, "p0"]] as const) {
      t.g("p0", "go");
      countedIn(t);
      t.g("p0", "best", { deg: 11 });
      t.g("p2", "best", { deg: p2 });
      if (p1) t.g("p1", "best", { deg: p1 });
      t.advance(16_000);
      ok(view().winner === winner, `p1 at ${p1}°, p0 at 11° and p2 at ${p2}°: ${view().winner} wins`);
      t.g("p0", "again");
    }
    t.act("p1", { a: "leave" });
    ok(ease() === "", "whoever leaves takes it with them");
  } finally {
    seed = was.seed;
    clock = was.clock;
  }
});

test("limbo: the bar goes down to the floor, and there the slowest under it is out, so the game ends", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "limbo" });
  for (const p of ["p0", "p1", "p2"]) t.g(p, "sensor", { on: true });
  t.g("p0", "go");
  // everyone gets under every bar
  const bars: number[] = [];
  for (let i = 0; i < 16; i++) {
    const v = t.view<V<"limbo">>("p0");
    bars.push(v.angle);
    countedIn(t);
    for (const p of ["p0", "p1", "p2"]) t.g(p, "pass", { deg: 90 });
    t.advance(7100);
  }
  ok(bars.join() === "20,30,38,45,51,56,60,64,67,70,73,76,79,82,85,88", `the bars kept coming down past 82 (${bars.slice(-4).join(", ")})`);
  let v = t.view<V<"limbo">>("p0");
  ok(v.phase === "go" && v.angle === 90 && v.alive.length === 3, "bar 17 is the floor, 90 degrees, all three still in");
  countedIn(t);
  t.g("p1", "pass", { deg: 90 });
  t.g("p0", "pass", { deg: 90 });
  t.g("p2", "pass", { deg: 90 });
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "result" && v.out.includes("p2") && v.alive.length === 2, "everyone got under the floor bar: p2, last to report, is out");
  t.advance(7100);
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "go" && v.angle === 90, "the bar stays on the floor");
  countedIn(t);
  t.g("p0", "pass", { deg: 90 });
  t.g("p1", "pass", { deg: 90 });
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "end" && v.winner === "p0", "p1 was slower this time: p0 wins");
});

test("limbo moving floor: the loosest followers are out, ties and older phones can go again", () => {
  const was = { seed, clock };
  try {
    const floor = (mode = "moving", level = 16) => {
      const t = setup(3);
      t.act("p0", { a: "start", game: "limbo" });
      t.g("p0", "mode", { mode });
      for (const pid of t.ids) t.g(pid, "sensor", { on: true });
      // A saved result just before this bar; a party's previous classic draws moving at this depth.
      Object.assign(t.eng.d.game!.s, { level, phase: "result" });
      t.g("p0", "go");
      const v = t.view<V<"limbo">>("p0");
      ok(v.bar.kind === "moving", `${mode}: playing a moving bar`);
      countedIn(t, v.bar.moveMs);
      return t;
    };
    const pass = (t: ReturnType<typeof setup>, gaps: unknown[]) => {
      for (const [i, pid] of t.ids.entries()) t.g(pid, "pass", { deg: 90, gap: gaps[i] });
      return t.view<V<"limbo">>("p0");
    };
    for (const mode of ["moving", "party"]) {
      const t = floor(mode);
      const v = pass(t, [1.2, 3.4, 2.0]);
      t.advance(601); // penalties appear after the result's 600 ms delay
      const pen = t.pens().at(-1);
      ok(v.phase === "result" && v.out.join() === "p1" && v.alive.join() === "p0,p2", `${mode}: 3.4 degrees is the loosest, regardless of who reports last`);
      ok(pen?.who.join() === "p1" && pen.kind === "sip" && pen.note?.zh.includes("平均差 3.4°") && pen.note?.en.includes("3.4° off on average"), `${mode}: the penalty names the gap in both languages`);
      ok(t.events.some((e) => e.k === "fx" && e.fx === "out"), `${mode}: the table hears out`);
      t.advance(7100);
      ok(t.view<V<"limbo">>("p0").phase === "go" && Object.keys(t.view<V<"limbo">>("p0").gap!).length === 0, `${mode}: the next bar clears the gaps`);
    }
    const tied = floor();
    let v = pass(tied, [2, 2, 2]);
    ok(v.phase === "result" && v.alive.length === 3 && !v.out.length && !tied.pens().length, "all equally close: nobody out and no penalty");
    ok(tied.events.some((e) => e.k === "fx" && e.fx === "level"), "an all-player tie plays the level cue");
    tied.advance(7100);
    ok(tied.view<V<"limbo">>("p0").phase === "go", "an all-player tie goes on to the next bar");
    for (const missing of [undefined, -1, NaN, Infinity, "3.4"]) {
      const t = floor();
      v = pass(t, [1.2, missing, 2]);
      ok(v.phase === "result" && v.alive.length === 3 && !v.out.length && v.gap?.p1 === undefined, `missing or invalid gap (${String(missing)}): nobody out`);
    }
    const shared = floor();
    v = pass(shared, [3.44, 1.2, 3.41]);
    ok(v.phase === "result" && v.out.join() === "p0" && v.alive.join() === "p1,p2" && v.gap?.p0 === 3.44 && v.gap?.p2 === 3.41, "compared to a hundredth: 3.44 is out alone, 3.41 stays (at a tenth both would go)");
    shared.advance(601);
    ok(shared.pens().at(-1)?.note?.zh.includes("平均差 3.4°"), "and the line shows it to a tenth");
    const both = floor();
    v = pass(both, [3.44, 1.2, 3.44]);
    ok(v.phase === "end" && v.out.join() === "p0,p2" && v.winner === "p1", "a true tie at the top: both loosest are out, the remaining player wins");
    both.g("p0", "again");
    ok(Object.keys(both.view<V<"limbo">>("p0").gap!).length === 0, "a new game clears the gaps");
    const higher = floor("moving", 15);
    v = pass(higher, [1.2, 3.4, 2]);
    ok(v.alive.length === 3 && !v.out.length, "above the floor: no gap elimination");
    const failed = floor();
    failed.g("p0", "pass", { deg: 90, gap: 4 });
    failed.g("p1", "pass", { deg: 90, gap: 1 });
    failed.g("p2", "fail");
    v = failed.view<V<"limbo">>("p0");
    ok(v.out.join() === "p2" && v.alive.join() === "p0,p1", "someone failed: only that player is out");
    const classic = setup(3);
    classic.act("p0", { a: "start", game: "limbo" });
    for (const pid of classic.ids) classic.g(pid, "sensor", { on: true });
    classic.g("p0", "go");
    countedIn(classic);
    pass(classic, [1.2, 3.4, 2]);
    ok(Object.keys(classic.view<V<"limbo">>("p0").gap!).length === 0, "a pass on a non-moving bar ignores its gap");
  } finally {
    ({ seed, clock } = was);
  }
});

test("limbo steady and tilt: the bar stops at 82, where a tilt can still be told, and there too the slowest is out", () => {
  ok(POSE_DEEPEST === 82 && limboAngle(13, "steady") === 82 && limboAngle(16, "steady") === 82 && limboAngle(16, "tilt") === 82, "hold steady and tilt through stop at 82 degrees");
  ok(limboAngle(16) === 90 && limboAngle(16, "moving") === 90 && limboAngle(16, "party") === 90 && limboAngle(14, "party") === 85, "classic, the moving bar and party go on down to 90");
  ok(!atFloor(15) && atFloor(16) && atFloor(40) && !atFloor(12, "steady") && atFloor(13, "steady") && atFloor(13, "tilt") && !atFloor(15, "party") && atFloor(16, "moving"), "the floor is each game's deepest bar");
  // a party past 82 draws no hold steady and no tilt through (its bar never comes back up), and still never the same twice
  const drawn = (last: "classic" | "steady" | "moving" | "tilt", level: number) => [0, 1, 2].map((i) => kindFor("party", last, (n) => i % n, level));
  ok(drawn("tilt", 14).every((k) => k === "classic" || k === "moving") && drawn("classic", 16).every((k) => k === "moving") && drawn("moving", 15).every((k) => k === "classic"), "past 82 a party's bar is classic or moving, turn about");
  ok(new Set(drawn("classic", 13)).size === 3 && drawn("classic", 13).includes("tilt") && drawn("classic", 13).includes("steady"), "down to 82 it draws all of them");
  ok(kindFor("steady", "steady", () => 0, 16) === "steady" && kindFor("tilt", null, () => 0, 16) === "tilt", "a game of one kind keeps its kind at any depth");

  const t = setup(3);
  t.act("p0", { a: "start", game: "limbo" });
  t.g("p0", "mode", { mode: "steady" });
  for (const p of ["p0", "p1", "p2"]) t.g(p, "sensor", { on: true });
  t.g("p0", "go");
  const bars: number[] = [];
  for (let i = 0; i < 13; i++) {
    const v = t.view<V<"limbo">>("p0");
    bars.push(v.angle);
    countedIn(t);
    for (const p of ["p0", "p1", "p2"]) t.g(p, "pass", { deg: v.angle });
    t.advance(7100);
  }
  ok(bars.join() === "20,30,38,45,51,56,60,64,67,70,73,76,79" && t.view<V<"limbo">>("p0").alive.length === 3, "thirteen bars everyone holds: nobody out on the way down");
  let v = t.view<V<"limbo">>("p0");
  ok(v.phase === "go" && v.angle === 82 && v.bar.kind === "steady", "bar 14 is 82 degrees, as deep as hold steady goes");
  countedIn(t);
  t.g("p2", "pass", { deg: 82 });
  t.g("p0", "pass", { deg: 83 });
  t.g("p1", "pass", { deg: 82 });
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "result" && v.out.join() === "p1" && v.angle === 82, "all three held it: p1, the last to, is out, and the next bar is 82 again");
  t.advance(7100);
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "go" && v.angle === 82 && v.bar.kind === "steady" && v.bar.hold === 6000, "bar 15: still 82 degrees, still a six second hold");
  countedIn(t);
  t.g("p0", "judge", { pid: "p2", ok: true });
  v = t.view<V<"limbo">>("p0");
  ok(v.best.p2 === 82, "a pass the host calls counts as the bar's own 82 degrees");
  t.g("p0", "pass", { deg: 82 });
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "end" && v.winner === "p2", "p0 held it second: p2 wins");
});

test("limbo walk under: down to the bar and four steps, told to the table as they are taken; and with nobody under, whoever got furthest", () => {
  ok(LIMBO_MODES.includes("walk") && !PARTY_KINDS.includes("walk"), "a way to play of its own, and party never springs it on anybody");
  const bar = barFor("walk", 3, () => 0);
  ok(bar.kind === "walk" && bar.steps === WALK_STEPS && kindFor("walk", null, () => 0, 3) === "walk", `every bar asks for ${WALK_STEPS} steps`);
  ok(barWindowMs(bar) > barWindowMs(barFor("classic", 3, () => 0)) + 5000, "and is open longer for them");
  ok(limboAngle(16, "walk") === POSE_DEEPEST && atFloor(13, "walk") && !atFloor(12, "walk"), "nobody walks lying flat: it stops at 82 too");
  ok(shortOf(bar, 45, 47, 3) < shortOf(bar, 45, 60, 2) && shortOf(bar, 45, 50, 2) < shortOf(bar, 45, 47, 2) && shortOf(barFor("classic", 3, () => 0), 45, 40, 3) === 5, "closest: the steps first, then how deep; at any other bar only how deep");
  const t = setup(4);
  t.act("p0", { a: "start", game: "limbo" });
  t.g("p0", "mode", { mode: "walk" });
  for (const p of ["p0", "p1", "p2", "p3"]) t.g(p, "sensor", { on: true });
  t.g("p0", "go");
  const view = () => t.view<V<"limbo">>("p3");
  ok(view().bar.kind === "walk" && view().angle === 20 && Object.keys(view().steps!).length === 0, "the first bar, nobody under it yet");
  t.g("p1", "step", { n: 1 });
  countedIn(t);
  t.g("p1", "step", { n: 2 });
  ok(view().steps!.p1 === 2, "two steps under, and everybody's phone has it");
  for (const n of [1, "x", null, -3, undefined]) t.g("p1", "step", { n });
  ok(view().steps!.p1 === 2, "nobody is seen going back");
  t.g("p2", "step", { n: 99 });
  ok(view().steps!.p2 === WALK_STEPS, "nor further than there is to go");
  t.g("p2", "pass", { deg: 24 });
  t.g("p0", "pass", { deg: 22 });
  // p1 comes up half way, p3 never sets off
  t.g("p1", "fail", { deg: 26 });
  t.g("p1", "step", { n: 4 });
  ok(view().failed.join() === "p1" && view().steps!.p1 === 2, "p1 came up into it at two, and that is where they stay");
  t.advance(23_000);
  ok(view().phase === "result" && view().out.join() === "p1,p3", `p1 and p3 are out (${view().out})`);
  t.advance(7100);
  ok(view().phase === "go" && view().angle === 30 && Object.keys(view().steps!).length === 0, "the next bar, and everybody's steps are their own again");
  countedIn(t);
  // nobody gets under this one: p0 leaned much further, p2 took one step more
  t.g("p0", "best", { deg: 47 });
  t.g("p2", "best", { deg: 31 });
  t.g("p0", "step", { n: 1 });
  t.g("p2", "step", { n: 2 });
  t.g("p0", "fail", { deg: 47 });
  t.g("p2", "fail", { deg: 31 });
  ok(view().phase === "end" && view().winner === "p2", "neither gets out on the other side: p2 got further, and wins");
  // (it waits until they have hit the water)
  t.advance(1600);
  const last = t.pens().at(-1)!;
  ok(last.who.join() === "p0" && last.note?.zh === "林波舞：走到一半，碰杆了" && t.pens()[0].note?.zh === "林波舞：没过去", `and the cards say how it went (${t.pens().map((p) => p.note?.zh).join(" / ")})`);
  // (what took a step has tried, whatever its phone got to say of the lean)
  const w = setup(2);
  w.act("p0", { a: "start", game: "limbo" });
  w.g("p0", "mode", { mode: "walk" });
  for (const p of ["p0", "p1"]) w.g(p, "sensor", { on: true });
  w.g("p0", "go");
  countedIn(w);
  w.g("p1", "step", { n: 1 });
  w.g("p1", "fail", { deg: 2 });
  w.advance(23_000);
  ok(w.view<V<"limbo">>("p0").winner === "p1", "one step, and up into it at once: closer than somebody who stood there");
  // and steps are nothing at another bar
  const c = setup(2);
  c.act("p0", { a: "start", game: "limbo" });
  for (const p of ["p0", "p1"]) c.g(p, "sensor", { on: true });
  c.g("p0", "go");
  countedIn(c);
  c.g("p1", "step", { n: 2 });
  ok(Object.keys(c.view<V<"limbo">>("p0").steps!).length === 0, "a classic bar counts none");
});

test("limbo: with nobody under the last bar, the closest is told to a tenth, and of two just as close whoever lasted longer has it", () => {
  const start = (n: number, mode = "classic") => {
    const t = setup(n);
    t.act("p0", { a: "start", game: "limbo" });
    t.g("p0", "mode", { mode });
    for (let i = 0; i < n; i++) t.g(`p${i}`, "sensor", { on: true });
    t.g("p0", "go");
    countedIn(t);
    return { t, view: () => t.view<V<"limbo">>("p0") };
  };
  {
    const { t, view } = start(3);
    t.g("p0", "best", { deg: 18.3 });
    t.g("p1", "best", { deg: 18.4 });
    t.g("p2", "best", { deg: 12 });
    t.g("p1", "best", { deg: 17 });
    t.advance(16_000);
    ok(view().phase === "end" && view().winner === "p1" && view().alive.join() === "p1", "18.4 beats 18.3, whoever sat first");
    ok(view().best.p0 === 18 && view().best.p1 === 18, "and nobody is shown the decimals");
  }
  {
    // to the tenth the same at the end of the time: both of them take it, and neither goes missing
    const { t, view } = start(3);
    for (const p of ["p0", "p2"]) t.g(p, "best", { deg: 15.5 });
    t.g("p1", "best", { deg: 9 });
    t.advance(16_000);
    ok(view().phase === "end" && view().alive.join() === "p0,p2" && view().out.join() === "p1", "a dead heat: both are in it at the end");
  }
  {
    // a moving bar, both with it as far down as it goes, and then they lose it: the one who kept up longer
    const { t, view } = start(2, "moving");
    t.advance(3000);
    t.g("p0", "fail", { deg: 20 });
    t.advance(2000);
    t.g("p1", "fail", { deg: 20 });
    ok(view().phase === "end" && view().winner === "p1" && view().out.join() === "p0", "the same depth: p1 was with it longer");
  }
  {
    // standing there isn't trying: nobody is the closest, and the bar is played again
    const { t, view } = start(2);
    t.g("p0", "best", { deg: 1.2 });
    t.advance(16_000);
    ok(view().phase === "result" && view().alive.length === 2, "a degree of standing about wins nothing");
  }
});

test("limbo: the time runs out on somebody who is holding it: they may finish, and nobody has longer than that", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "limbo" });
  for (const p of ["p0", "p1", "p2"]) t.g(p, "sensor", { on: true });
  t.g("p0", "go");
  const view = () => t.view<V<"limbo">>("p0");
  countedIn(t, view().endsAt - view().startAt + 400);
  ok(view().phase === "go", "0.4 s after the time is up the bar is still open");
  t.g("p1", "pass", { deg: 21 });
  t.advance(400);
  ok(view().phase === "end" && view().winner === "p1", "a pass that comes then counts, and that was it");
});

test("limbo: nobody plays on alone when the others have gone home, or with nobody there at all", () => {
  const start = () => {
    const t = setup(4);
    t.act("p0", { a: "start", game: "limbo" });
    for (const p of ["p1", "p2"]) t.g(p, "sensor", { on: true });
    t.g("p0", "go");
    countedIn(t);
    return t;
  };
  const t = start();
  t.act("p1", { a: "leave" });
  let v = t.view<V<"limbo">>("p0");
  ok(v.phase === "end" && v.winner === "p2", "of two at the bar one leaves: the other has it");
  t.advance(40_000);
  ok(t.view<V<"limbo">>("p0").phase === "end", "and no other bar comes down");
  t.g("p0", "again");
  ok(t.view<V<"limbo">>("p0").phase === "ready", "the host starts another");
  const u = start();
  u.g("p1", "pass", { deg: 22 });
  u.g("p2", "pass", { deg: 22 });
  ok(u.view<V<"limbo">>("p0").phase === "result", "between two bars");
  u.act("p1", { a: "leave" });
  ok(u.view<V<"limbo">>("p0").phase === "end" && u.view<V<"limbo">>("p0").winner === "p2", "the same between two bars");
});

test("limbo: hundreds of made-up evenings: whatever the phones say, late, twice or not at all, and whoever comes and goes, nothing contradicts itself and nobody is stuck", () => {
  // (the tests after this one go on from the dice and the clock as they were)
  const was = [seed, clock];
  const pick = <T,>(all: readonly T[]) => all[Math.floor(host.rand() * all.length)];
  const wrong = new Map<string, number>();
  let ends = 0;
  for (let evening = 0; evening < 400; evening++) {
    const t = setup(2 + Math.floor(host.rand() * 7));
    const here = [...t.ids];
    t.act("p0", { a: "start", game: "limbo" });
    const mode = pick(LIMBO_MODES);
    t.g("p0", "mode", { mode });
    for (const id of t.ids) {
      if (host.rand() < 0.9) t.g(id, "sensor", { on: true });
      if (host.rand() < 0.2) t.g(id, "ease", { on: true });
    }
    t.g("p0", "go");
    let since = clock;
    let bar = "";
    for (let n = 0; n < 900; n++) {
      const v = t.view<V<"limbo"> | null>(here[0]);
      if (v?.id !== "limbo" || v.phase === "ready") break;
      const no = (what: string) => wrong.set(`${what} (${mode})`, (wrong.get(`${what} (${mode})`) ?? 0) + 1);
      if (v.alive.some((id) => v.out.includes(id))) no("in and out at once");
      if (v.passed.some((id) => v.failed.includes(id))) no("under it and not under it");
      if (v.phase !== "end" && v.alive.length < 2) no(`${v.phase} for ${v.alive.length}`);
      if (Object.values(v.best).some((deg) => !Number.isInteger(deg))) no("a phone is told a decimal");
      if (v.phase === "end") {
        ends++;
        if (v.winner && !v.alive.includes(v.winner)) no("a winner who is out");
        if (v.alive.length === 1 && v.winner !== v.alive[0]) no("one left who didn't win");
        break;
      }
      const now = `${v.phase}${v.level}${v.startAt}`;
      if (now !== bar) [bar, since] = [now, clock];
      else if (clock - since > 60_000) {
        no(`stuck in ${v.phase}`);
        break;
      }
      const who = pick(here);
      const r = host.rand();
      if (r < 0.25) t.g(who, "best", { deg: host.rand() * 95 });
      else if (r < 0.4) t.g(who, "lean", { deg: host.rand() * 95 });
      else if (r < 0.5) t.g(who, "step", { n: pick([1, 2, 3, 4, 9, -1]) });
      else if (r < 0.62) t.g(who, "pass", { deg: v.angle + host.rand() * 5, gap: host.rand() * 6 });
      else if (r < 0.68) t.g(who, "fail", { deg: host.rand() * v.angle, fell: host.rand() < 0.3 });
      else if (r < 0.74) t.g(who, "lock", { deg: host.rand() * 90 });
      else if (r < 0.75 && here.length > 1) {
        t.act(who, { a: "leave" });
        here.splice(here.indexOf(who), 1);
      } else if (r < 0.76) t.g(who, pick(["again", "mode", "go", "judge", "nonsense"]), { mode: "classic", pid: pick(here), ok: true, deg: "x", n: null });
      else t.advance(200 + host.rand() * 2500);
    }
  }
  ok(!wrong.size, `something is wrong in those evenings: ${[...wrong].map(([what, n]) => `${what} ×${n}`).join(", ")}`);
  ok(ends > 300, `most of them come to an end (${ends})`);
  [seed, clock] = was;
});

test("limbo: the phone is the judge: two measuring phones to start, the others watch that game", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "limbo" });
  t.g("p0", "go");
  ok(t.view<V<"limbo">>("p0").phase === "ready", "no phone can measure: no start");
  t.g("p0", "sensor", { on: true });
  t.g("p0", "go");
  ok(t.view<V<"limbo">>("p0").phase === "ready", "one phone can measure: still no start");
  t.g("p1", "sensor", { on: true });
  t.g("p1", "sensor", { on: false });
  t.g("p0", "go");
  ok(t.view<V<"limbo">>("p0").phase === "ready", "p1 turned it off again: still no start");
  t.g("p2", "sensor", { on: true });
  t.g("p0", "go");
  let v = t.view<V<"limbo">>("p1");
  ok(v.phase === "go" && v.alive.length === 2 && v.alive.includes("p0") && v.alive.includes("p2") && !v.alive.includes("p1"), "two can measure: the bar is up and p1 watches this game");
  countedIn(t);
  t.g("p1", "pass", { deg: 40 });
  t.g("p0", "judge", { pid: "p1", ok: true });
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "go" && !v.passed.includes("p1"), "a watcher's moves don't count");
  t.g("p0", "pass", { deg: 24 });
  t.g("p2", "fail");
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "end" && v.winner === "p0", "p2 misses: p0 wins");
  t.g("p0", "again");
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "ready" && v.alive.length === 3 && v.sensors.length === 2, "play again: everyone is back in, the sensors remembered");
});

test("limbo: where everyone is right now goes out light, the same angle again goes nowhere, blind lean keeps it in", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "limbo" });
  for (const p of ["p0", "p1", "p2"]) t.g(p, "sensor", { on: true });
  t.g("p1", "lean", { deg: 30 });
  ok(Object.keys(t.view<V<"limbo">>("p0").leans).length === 0, "before the bar is up: no leans");
  t.g("p0", "go");
  countedIn(t);
  let o = t.g("p1", "lean", { deg: 33.4 });
  ok(o.light && !o.changed && t.view<V<"limbo">>("p2").leans.p1 === 33, "p1 leaning 33: everyone's view says so now, saved with the next change");
  o = t.g("p1", "lean", { deg: 33 });
  ok(!o.light && !o.changed, "the same angle again: nothing goes out");
  o = t.g("p1", "lean", { deg: 140 });
  ok(o.light && t.view<V<"limbo">>("p0").leans.p1 === 90, "clamped to 90");
  t.g("p0", "pass", { deg: 24 });
  t.g("p1", "pass", { deg: 36 });
  t.g("p2", "fail");
  t.advance(100);
  t.g("p0", "go");
  ok(Object.keys(t.view<V<"limbo">>("p0").leans).length === 0, "a new bar: the leans start over");
  // blind lean: nobody's angle is anyone else's business
  const b = setup(2);
  b.act("p0", { a: "start", game: "limbo" });
  for (const p of ["p0", "p1"]) b.g(p, "sensor", { on: true });
  b.g("p0", "mode", { mode: "blind" });
  b.g("p0", "go");
  countedIn(b);
  o = b.g("p1", "lean", { deg: 40 });
  ok(!o.light && !o.changed && Object.keys(b.view<V<"limbo">>("p0").leans).length === 0, "blind lean: the angle stays on the phone");
});

test("limbo: nobody leans at all, nobody wins for it: everyone drinks, same bar again", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "limbo" });
  for (const p of ["p0", "p1", "p2"]) t.g(p, "sensor", { on: true });
  t.g("p0", "go");
  countedIn(t);
  t.advance(16_000);
  let v = t.view<V<"limbo">>("p1");
  ok(v.phase === "result" && v.winner === null && v.alive.length === 3 && v.out.length === 0, "time up with no leans: no champion, nobody out");
  t.advance(700);
  ok(t.pens().some((p) => ["p0", "p1", "p2"].every((id) => p.who.includes(id))), "everyone drinks");
  t.advance(6400);
  v = t.view<V<"limbo">>("p1");
  ok(v.phase === "go" && v.angle === 20 && v.failed.length === 0, "the same bar again, from a clean slate");
  countedIn(t);
  t.g("p0", "best", { deg: 12 });
  t.g("p1", "fail");
  t.g("p2", "fail");
  t.advance(16_000);
  v = t.view<V<"limbo">>("p1");
  ok(v.phase === "end" && v.winner === "p0", "nobody made it, but p0 leaned furthest: p0 wins");
});

test("limbo: lean much too far and you go over backwards: out, and no deepest lean to win a bar with", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "limbo" });
  for (const p of ["p0", "p1", "p2"]) t.g(p, "sensor", { on: true });
  t.g("p0", "go");
  countedIn(t);
  t.g("p0", "best", { deg: 38 });
  t.g("p0", "fail", { deg: 44, fell: true });
  let v = t.view<V<"limbo">>("p1");
  ok(v.failed.includes("p0") && v.fell?.join() === "p0" && v.best.p0 === 0, "p0 leans 44 at the 20 bar and stays: failed, fell, and that lean counts for nothing");
  t.g("p0", "best", { deg: 46 });
  ok(t.view<V<"limbo">>("p1").best.p0 === 0, "a deepest lean that turns up after the fall changes nothing");
  t.g("p1", "pass", { deg: 23 });
  t.g("p2", "fail");
  v = t.view<V<"limbo">>("p1");
  ok(v.phase === "end" && v.winner === "p1" && v.out.includes("p0") && v.out.includes("p2") && v.fell?.join() === "p0", "the bar is settled: both out, p1 wins, and who fell still shows");
  t.advance(700);
  ok(!t.pens().some((p) => p.who.includes("p0")), "no drink card yet: it waits until the one going over has hit the floor, so every phone sees it");
  t.advance(900);
  ok(t.pens().some((p) => p.who.includes("p0") && p.who.includes("p2")), "then both drink");

  // nobody under: the one who fell can't take the bar with the lean that felled them
  const u = setup(3);
  u.act("p0", { a: "start", game: "limbo" });
  for (const p of ["p0", "p1", "p2"]) u.g(p, "sensor", { on: true });
  u.g("p0", "go");
  countedIn(u);
  u.g("p0", "fail", { deg: 50, fell: true });
  u.g("p1", "best", { deg: 14 });
  u.g("p2", "best", { deg: 9 });
  u.advance(16_000);
  v = u.view<V<"limbo">>("p0");
  ok(v.phase === "end" && v.winner === "p1", "nobody under, p0 fell at 50, p1 got to 14: p1 takes it");

  // everyone over backwards: nobody leaned (to any purpose), so the same bar again, from a clean slate
  const w = setup(2);
  w.act("p0", { a: "start", game: "limbo" });
  for (const p of ["p0", "p1"]) w.g(p, "sensor", { on: true });
  w.g("p0", "go");
  countedIn(w);
  w.g("p0", "fail", { deg: 45, fell: true });
  w.g("p1", "fail", { deg: 48, fell: true });
  v = w.view<V<"limbo">>("p0");
  ok(v.phase === "result" && v.winner === null && v.alive.length === 2 && v.fell?.length === 2, "both fall: no champion, nobody out");
  w.advance(700);
  ok(w.pens().some((p) => p.who.includes("p0") && p.who.includes("p1")), "both drink");
  w.advance(6400);
  v = w.view<V<"limbo">>("p0");
  ok(v.phase === "go" && v.angle === 20 && v.failed.length === 0 && v.fell?.length === 0, "the same bar again, and nobody has fallen at it yet");
  // the host's safety net can still put someone who fell under the bar
  countedIn(w);
  w.g("p1", "fail", { deg: 47, fell: true });
  w.g("p0", "judge", { pid: "p1", ok: true });
  v = w.view<V<"limbo">>("p0");
  ok(v.passed.includes("p1") && !v.failed.includes("p1") && v.fell?.length === 0, "judged under after all: not failed, not fallen");
});

test("limbo blind: lean to the target unseen, furthest off drinks and goes, last one wins", () => {
  const t = setup(4);
  t.act("p0", { a: "start", game: "limbo" });
  t.g("p1", "mode", { mode: "blind" });
  ok(t.view<V<"limbo">>("p0").mode === "classic", "only the host picks the mode");
  t.g("p0", "mode", { mode: "blind" });
  for (const p of ["p0", "p1", "p2"]) t.g(p, "sensor", { on: true });
  t.g("p0", "go");
  let v = t.view<V<"limbo">>("p3");
  ok(v.phase === "go" && v.mode === "blind", "blind round on");
  ok(!v.alive.includes("p3") && v.alive.length === 3, "a phone that can't measure watches this game");
  const target = v.angle;
  ok(target >= 25 && target <= 60, "a moderate target");
  countedIn(t);
  t.g("p0", "lock", { deg: target - 2 });
  t.g("p1", "lock", { deg: target + 5 });
  v = t.view<V<"limbo">>("p2");
  ok(v.locked.length === 2 && Object.keys(v.locks).length === 0, "who locked shows, how far stays hidden");
  t.g("p0", "lock", { deg: 10 });
  t.g("p2", "lock", { deg: target - 12 });
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "result" && v.out.includes("p2") && v.locks.p0 === target - 2, "furthest off is out; a second lock doesn't count");
  t.advance(700);
  ok(t.pens().some((p) => p.who.includes("p2") && !p.who.includes("p0")), "p2 drinks");
  t.advance(6400);
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "go" && v.angle !== target, "a new target");
  countedIn(t);
  t.g("p0", "lock", { deg: v.angle + 1 });
  t.advance(16_000);
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "end" && v.winner === "p0", "time up: no lock is the furthest off, p0 wins");
});

test("limbo blind: needs two phones that can measure, and the classic moves don't count", () => {
  const t = setup(2);
  t.act("p0", { a: "start", game: "limbo" });
  t.g("p0", "mode", { mode: "blind" });
  t.g("p0", "sensor", { on: true });
  t.g("p0", "go");
  ok(t.view<V<"limbo">>("p0").phase === "ready", "only one phone can measure: no start");
  t.g("p1", "sensor", { on: true });
  t.g("p0", "go");
  countedIn(t);
  t.g("p0", "pass", { deg: 80 });
  ok(t.view<V<"limbo">>("p0").phase === "go", "pass is a classic move, ignored in blind");
});

test("limbo steady: reach the bar and hold still, a longer hold every bar", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "limbo" });
  t.g("p1", "mode", { mode: "steady" });
  ok(t.view<V<"limbo">>("p0").mode === "classic", "only the host picks the mode");
  t.g("p0", "mode", { mode: "steady" });
  for (const p of ["p0", "p1", "p2"]) t.g(p, "sensor", { on: true });
  t.g("p0", "go");
  let v = t.view<V<"limbo">>("p2");
  ok(v.phase === "go" && v.mode === "steady" && v.bar.kind === "steady", "a steady bar on every phone");
  ok(v.angle === 20 && v.bar.hold === 2000, "bar 1: 20 degrees, held still for 2 seconds");
  ok(v.endsAt - v.startAt === 17_000, "the hold's time is added to the bar's");
  countedIn(t);
  t.g("p0", "pass", { deg: 22 });
  t.g("p1", "pass", { deg: 25 });
  t.g("p2", "fail");
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "result" && v.out.includes("p2"), "a phone that lost the hold: out");
  t.advance(7100);
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "go" && v.angle === 30 && v.bar.kind === "steady" && v.bar.hold === 2500, "bar 2: deeper, and half a second longer");
  ok(steadyMs(4) === 4000 && steadyMs(8) === 6000 && steadyMs(13) === 6000, "the hold grows to six seconds and stays there");
  // a phone without a motion sensor: the host judges it, as in classic
  countedIn(t);
  t.g("p0", "judge", { pid: "p1", ok: true });
  t.g("p0", "fail");
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "end" && v.winner === "p1", "the host's call counts: p1 wins");
});

test("limbo moving: one path from the start time, kept up with until it stops", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "limbo" });
  t.g("p0", "mode", { mode: "moving" });
  for (const p of ["p0", "p1", "p2"]) t.g(p, "sensor", { on: true });
  t.g("p0", "go");
  let v = t.view<V<"limbo">>("p1");
  const bar = v.bar;
  ok(bar.kind === "moving" && bar.swing === 12 && bar.period === 6000 && bar.moveMs === 13_500, "bar 1 sways 12 degrees, once every 6 seconds, twice");
  ok(JSON.stringify([t.view<V<"limbo">>("p0").bar, t.view<V<"limbo">>("p0").startAt]) === JSON.stringify([bar, v.startAt]), "every phone gets the same bar and start time");
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
  ok(barAngleAt(v.angle, bar, -800) === 8 && barAngleAt(v.angle, bar, 1500) === 8, "it waits at its top (8 degrees) first");
  ok(near(barAngleAt(v.angle, bar, 1500 + 3000), 20) && near(barAngleAt(v.angle, bar, 1500 + 1500), 14), "down to the bar's 20 degrees halfway through a sway");
  ok(near(barAngleAt(v.angle, bar, 1500 + 6000), 8) && near(barAngleAt(v.angle, bar, 1500 + 9000), 20), "back up, and down again");
  ok(near(barAngleAt(v.angle, bar, 13_500), 8) && near(barAngleAt(v.angle, bar, 40_000), 8), "it stops at its top");
  ok(v.endsAt - v.startAt === 18_500, "five seconds after it stops to say how it went");
  countedIn(t);
  t.g("p0", "pass", { deg: 20 });
  t.g("p0", "judge", { pid: "p2", ok: true });
  v = t.view<V<"limbo">>("p0");
  ok(v.passed.length === 0, "nobody has kept up with it while it still moves, by phone or by the host");
  t.g("p1", "fail", { deg: 9 });
  v = t.view<V<"limbo">>("p0");
  ok(v.failed.includes("p1") && v.best.p1 === 9, "losing it counts at once, with how deep it went while they were with it");
  t.advance(13_500);
  t.g("p0", "pass", { deg: 20 });
  t.g("p0", "judge", { pid: "p2", ok: true });
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "result" && v.out.includes("p1") && v.alive.join() === "p0,p2", "once it stops: kept up, p1 lost it");
  t.advance(7100);
  v = t.view<V<"limbo">>("p0");
  ok(v.bar.kind === "moving" && v.angle === 30 && v.bar.swing === 20 && v.bar.period === 5600, "bar 2: from 10 down to 30 degrees, a little quicker");
  countedIn(t);
  t.g("p0", "best", { deg: 25 });
  t.advance(v.bar.moveMs + 5000);
  v = t.view<V<"limbo">>("p0");
  ok(v.phase === "end" && v.winner === "p0", "nobody said they kept up: the one who followed it deepest wins");
});

test("limbo tilt: a sideways tilt as well, to a random side each bar", () => {
  const t = setup(2);
  t.act("p0", { a: "start", game: "limbo" });
  t.g("p0", "mode", { mode: "tilt" });
  for (const p of ["p0", "p1"]) t.g(p, "sensor", { on: true });
  t.g("p0", "go");
  const sides: number[] = [];
  for (let i = 0; i < 12; i++) {
    const v = t.view<V<"limbo">>("p1");
    ok(v.phase === "go" && v.bar.kind === "tilt" && v.bar.hold === 0 && v.bar.period === 0, `bar ${i + 1} is a tilt`);
    sides.push(v.bar.side);
    countedIn(t);
    t.g("p0", "pass", { deg: v.angle });
    t.g("p1", "pass", { deg: v.angle });
    t.advance(7100);
  }
  ok(sides.every((d, i) => Math.abs(d) === TILT_SIDES[Math.min(i, TILT_SIDES.length - 1)]), `15 degrees to the side first, then more (${sides.join(" ")})`);
  ok(sides.some((d) => d < 0) && sides.some((d) => d > 0), "both sides come up");
});

test("limbo party: a random variant each bar, never the same twice running, never blind", () => {
  const t = setup(2);
  t.act("p0", { a: "start", game: "limbo" });
  t.g("p0", "mode", { mode: "party" });
  for (const p of ["p0", "p1"]) t.g(p, "sensor", { on: true });
  t.g("p0", "go");
  const kinds: string[] = [];
  const angles: number[] = [];
  // (16 bars: from the 17th, the floor, a bar everyone gets under puts the slowest out)
  for (let i = 0; i < 16; i++) {
    const v = t.view<V<"limbo">>("p0");
    const b = v.bar;
    kinds.push(b.kind);
    angles.push(v.angle);
    ok(v.phase === "go" && v.mode === "party", `bar ${i + 1} is on`);
    ok((b.kind === "steady") === (b.hold > 0) && (b.kind === "tilt") === (b.side !== 0) && (b.kind === "moving") === (b.period > 0), `bar ${i + 1} asks what a ${b.kind} bar asks`);
    countedIn(t, 100 + b.moveMs);
    t.g("p0", "pass", { deg: v.angle });
    t.g("p1", "pass", { deg: v.angle });
    t.advance(7100);
  }
  ok(kinds.every((k, i) => i === 0 || k !== kinds[i - 1]), "never the same twice running");
  ok(kinds.every((k) => (PARTY_KINDS as string[]).includes(k)) && new Set(kinds).size === 4, `all four come up, and only those (${kinds.join(" ")})`);
  ok(angles.join() === "20,30,38,45,51,56,60,64,67,70,73,76,79,82,85,88", "whatever the bar, it only comes down");
  ok(kinds.slice(14).every((k) => k === "classic" || k === "moving"), `past 82 degrees: no hold steady, no tilt through (${kinds.slice(14).join(" ")})`);
  const u = setup(2);
  u.act("p0", { a: "start", game: "limbo" });
  u.g("p0", "mode", { mode: "upside-down" });
  ok(u.view<V<"limbo">>("p0").mode === "classic", "a mode the game doesn't know is classic");
});

test("limbo coach: what the phone says to someone who can't see it", () => {
  // a moving bar: with it, below it, above it; the grace second running out makes it urgent
  ok(coaching("moving", { lean: 14, target: 18 }).say === "on", "within the band: a tick");
  ok(coaching("moving", { lean: 2, target: 18 }).say === "down", "short of a moving bar: lean back more");
  const up = coaching("moving", { lean: 54, target: 12, lost: 0.7 });
  ok(up.say === "up" && up.urgency >= 0.7, "past a moving bar: come up, and urgently once the second is running out");
  ok(coaching("moving", { lean: 32, target: 18, lost: 0 }).urgency < 0.5, "just off it, with time: not urgent yet");
  // (the band is FOLLOW_DEG wide, 12; the warning starts 4 short of its edge)
  const edge = coaching("moving", { lean: 9, target: 18 });
  ok(edge.say === "down" && edge.soft === true && edge.urgency === 0, "still within the band but drifting to its edge: the quiet warning");
  ok(coaching("moving", { lean: 28, target: 18 }).soft === true && !coaching("moving", { lean: 2, target: 18 }).soft, "the warning is the band's edge, not off it");
  ok(coaching("moving", { lean: 11, target: 18 }).say === "on" && coaching("moving", { lean: 33, target: 18 }).say === "up" && !coaching("moving", { lean: 33, target: 18 }).soft, "within 8: with it; past 12: off it");
  // classic and hold steady: short, then there (the hold is heard)
  const short = coaching("classic", { lean: 5, target: 20, hold: 0 });
  ok(short.say === "down" && short.hold === 0, "short of the bar: lean back more");
  const there = coaching("classic", { lean: 24, target: 20, hold: 0.4 });
  ok(there.say === "on" && there.hold === 0.4, "past the bar: a tick, and the hold's hum");
  ok(coaching("steady", { lean: 24, target: 20, hold: 0, wobbleAt: 1234 }).wobbleAt === 1234, "a wobble is passed on (the buzz)");
  ok(coaching("classic", { lean: 60, target: 20 }).say === "on", "a classic bar doesn't say come up by itself (a game with no fall line)");
  // near the fall line (measure.ts `nearFall`, from the measuring hook): come up, harder the nearer, and the hold still hums
  const far = coaching("classic", { lean: 36, target: 20, hold: 0.5, over: true, danger: 0.6 });
  ok(far.say === "up" && far.urgency === 0.6 && far.hold === 0.5 && !far.soft, "much too far past the bar: come up, as urgently as the fall is near, the hold still counting");
  ok(coaching("steady", { lean: 39, target: 20, hold: 0.2, over: true, danger: 0.9, wobbleAt: 77 }).say === "up" && coaching("tilt", { lean: 39, target: 20, side: 0, want: 15, danger: 0.9 }).say === "up", "the same at a steady bar and a tilt bar: the fall comes before the tilt");
  ok(coaching("classic", { lean: 26, target: 20, hold: 0.3, over: true, danger: 0 }).say === "on", "a little past the bar is just past the bar");
  // tilt through: back enough but not tilted enough, to either side
  ok(coaching("tilt", { lean: 25, target: 20, side: 3, want: 15 }).say === "side", "not tilted right enough: tilt further");
  ok(coaching("tilt", { lean: 25, target: 20, side: -10, want: -15 }).say === "side", "not tilted left enough: tilt further");
  ok(coaching("tilt", { lean: 25, target: 20, side: -16, want: -15, hold: 0.2 }).say === "on", "tilted enough: there");
  ok(coaching("tilt", { lean: 10, target: 20, side: 20, want: 15 }).say === "down", "not back enough comes first");
  // walking under: lean back, walk, stay low, one more step
  const under = (m: object) => coaching("walk", { lean: 24, target: 20, over: true, left: 4, low: 0, ...m });
  ok(under({ lean: 12, over: false }).say === "down" && !under({ lean: 12, over: false }).line, "walking under: down to the bar first, as at any other");
  ok(under({}).line === "walk" && under({}).say === "on" && under({ left: 2 }).line === "walk" && under({ left: 1 }).line === "last", "then walk, up to the last step, which it says");
  ok(under({ lean: 14, low: 0.6 }).say === "down" && under({ lean: 14, low: 0.6 }).line === "low" && under({ lean: 14, low: 0.6 }).urgency === 0.6, "coming up into the bar: stay low, the nearer the harder");
  ok(under({ lean: 38, danger: 0.7 }).say === "up" && !under({ lean: 38, danger: 0.7 }).line, "and much too far back is as at any other bar");
});

test("limbo band: a gear up every bar, the calypso itself untouched", () => {
  const first = GROOVES.calypso.lead!.bars[0].find((n) => n != null)!;
  const bpms = [0, 1, 2, 3, 4, 5, 6, 9].map((l) => limboStyle(l).bpm);
  ok(bpms[0] === 112 && bpms.every((b, i) => i === 0 || b >= bpms[i - 1]) && bpms[5] === bpms[6] && bpms[6] === bpms[7], `quicker every bar up to bar 6, then the same (${bpms.join(" ")})`);
  ok(bpms[5] >= 140 && bpms[5] <= 150, "about a third quicker at the top");
  ok([0, 1, 2].every((l) => limboLift(l) === 0) && limboLift(3) === 1 && limboLift(7) === 5 && limboLift(12) === 5, "a key higher a bar from bar 4, five at most");
  const s3 = limboStyle(3);
  ok(s3.lead!.bars[0].find((n) => n != null) === first + 1 && s3.bass![0].find((n) => n != null) === GROOVES.calypso.bass![0].find((n) => n != null)! + 1 && s3.chords!.prog[0][0] === GROOVES.calypso.chords!.prog[0][0] + 1, "bar 4's lead, bass and chords are all a semitone up");
  ok(!limboStyle(0).hat && !!limboStyle(1).hat && !limboStyle(1).clap && !!limboStyle(2).clap, "hats come in at bar 2, the backbeat at bar 3");
  ok(limboStyle(2).kick === GROOVES.calypso.kick && limboStyle(3).kick !== GROOVES.calypso.kick && !!limboStyle(4).ohat && limboStyle(5).shaker!.every((x) => x === 1), "the kick drives from bar 4, open hats from bar 5, everything from bar 6");
  ok(GROOVES.calypso.bpm === 112 && GROOVES.calypso.lead!.bars[0].find((n) => n != null) === first && !GROOVES.calypso.hat, "the shared calypso is as it was");
});

/**
 * Name That Tune's tests put the shared dice and clock back as they found them: how many draws one
 * takes depends on the song list (which songs come up, how many wrong titles there are to shuffle),
 * and the tests after them are tuned to the draws they get.
 */
const tuneTest = (name: string, fn: () => void) =>
  test(name, () => {
    const seedWas = seed, clockWas = clock;
    try {
      fn();
    } finally {
      seed = seedWas;
      clock = clockWas;
    }
  });

tuneTest("tune: synced clips, buzz, wrong locks out, points by speed", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "tune" });
  t.g("p0", "mode", { mode: "melody" });
  t.g("p1", "quiz", { on: false });
  ok(t.view<V<"tune">>("p0").quiz, "only the host turns it into a race");
  t.g("p0", "quiz", { on: false });
  t.g("p0", "total", { n: 5 });
  t.g("p0", "go");
  let v = t.view<V<"tune">>("p1");
  ok(v.phase === "listen" && v.stageAt.length === 3 && v.options === null, "listening, options hidden");
  t.advance(1600);
  t.g("p1", "buzz");
  v = t.view<V<"tune">>("p2");
  ok(v.phase === "answer" && v.buzzer === "p1" && v.options?.length === 4, "p1 buzzed in");
  t.g("p2", "buzz");
  ok(t.view<V<"tune">>("p0").buzzer === "p1", "only one buzzer at a time");
  const right = (t.eng.d.game!.s as { tune: number }).tune;
  ok(v.tune === -1 && !!v.clip?.notes, "phones get the notes, not which tune it is");
  const wrong = v.options!.find((o) => o !== right)!;
  t.g("p1", "answer", { choice: wrong });
  v = t.view<V<"tune">>("p0");
  ok(v.phase === "listen" && v.locked.includes("p1"), "wrong: locked out, music resumes");
  t.g("p1", "buzz");
  ok(t.view<V<"tune">>("p0").phase === "listen", "a locked phone can't buzz again");
  t.g("p2", "buzz");
  t.g("p2", "answer", { choice: right });
  v = t.view<V<"tune">>("p0");
  ok(v.phase === "reveal" && v.correct === "p2" && v.scores.p2 === 3, "right in the first clip: 3 points");
  ok(v.tune === right, "the reveal names the tune");
  t.advance(1000);
  ok(t.pens().some((p) => p.who[0] === "p1" && p.quiet), "the wrong answer drank, with no stamp over everyone's buzzers");
  // DJ mode: host judges (a race whatever the table's setting: there are no titles to pick from)
  t.g("p0", "quiz", { on: true });
  t.g("p0", "mode", { mode: "dj" });
  t.g("p0", "go");
  t.g("p0", "buzz");
  ok(t.view<V<"tune">>("p0").phase === "listen", "the DJ doesn't buzz");
  t.g("p2", "buzz");
  t.g("p2", "judge", { ok: true });
  ok(t.view<V<"tune">>("p0").phase === "answer", "only the DJ judges");
  t.g("p0", "judge", { ok: true });
  ok(t.view<V<"tune">>("p0").scores.p2 === 4, "DJ said yes: a point");
  // the end: last place's stamp, over the whole screen this time, once the podium has had its moment
  t.g("p0", "end");
  ok(t.view<V<"tune">>("p0").phase === "end", "the host ends it");
  t.advance(2500);
  ok(!t.pens().some((p) => p.kind === "two"), "the podium first");
  t.advance(1500);
  ok(t.pens().some((p) => p.kind === "two" && !p.quiet), "then last place's stamp");
});

tuneTest("tune: real songs play in sync, never twice, and the reveal names the song", () => {
  type SongS = { song: { id: number; l: number; a: string }; next: { id: number } | null; choices: { id: number; l: number }[]; played: number[]; extra: { id: number }[] };
  const t = setup(3);
  t.act("p0", { a: "start", game: "tune" });
  let v = t.view<V<"tune">>("p1");
  ok(v.mode === "songs" && v.pool === "#hits" && v.quiz === true, "real songs everyone knows, everyone answering, by default");
  t.g("p1", "pool", { pool: "zh:any" });
  ok(t.view<V<"tune">>("p1").pool === "#hits", "only the host picks the songs");
  t.g("p0", "pool", { pool: "#ktv" });
  ok(t.view<V<"tune">>("p1").pool === "#ktv", "another record");
  t.g("p0", "pool", { pool: "#nope" });
  ok(t.view<V<"tune">>("p1").pool === "#ktv", "a record there isn't: turned away");
  t.g("p0", "quiz", { on: false });
  t.g("p0", "pool", { pool: "mix:any" });
  t.g("p0", "pool", { pool: "zh" });
  ok(t.view<V<"tune">>("p1").pool === "zh+en:any", "a pool has languages and categories");
  for (const bad of ["zh:nope", "klingon:any", ":any", "zh+:any", 7, "zh:any:rock"]) t.g("p0", "pool", { pool: bad });
  ok(t.view<V<"tune">>("p1").pool === "zh+en:any", "made-up languages and categories are turned away");
  t.g("p0", "pool", { pool: "ko+yue:rock+oldies" });
  ok(t.view<V<"tune">>("p1").pool === "yue+ko:oldies+rock", "several languages and categories at once, always written the same way");
  t.g("p0", "pool", { pool: "mix:any" });
  ok(t.view<V<"tune">>("p1").pool === "zh+en:any", "the first list's words still work");
  t.g("p0", "pool", { pool: "world+global:rock" });
  ok(t.view<V<"tune">>("p1").pool === "world+global:any", "no categories where the picks have none");
  t.g("p0", "pool", { pool: "zh:any" });
  t.g("p0", "total", { n: 5 });
  t.g("p0", "go");
  v = t.view<V<"tune">>("p1");
  let s = t.eng.d.game!.s as SongS;
  ok(v.phase === "listen" && !!v.audio?.startsWith("https://audio-ssl.itunes.apple.com/") && v.song === null && v.choices === null, "phones get the preview, not which song it is");
  ok(v.singer === (s.song as unknown as { g: number }).g, "the stage learns who sings it");
  ok(s.song.l === 0 && s.choices.length === 4 && s.choices.every((c) => c.l === 0) && s.choices.some((c) => c.id === s.song.id), "a Chinese song, four Chinese titles, the right one among them");
  ok(new Set(s.choices.map((c) => (c as unknown as { a: string }).a)).size === 4, "four different artists to pick from");
  ok(!!v.pre && v.pre !== v.audio, "the next song is named early so phones can load it");
  t.g("p1", "buzz");
  ok(t.view<V<"tune">>("p0").phase === "listen", "no buzzing before the song starts");
  t.advance(2600);
  t.g("p1", "buzz");
  v = t.view<V<"tune">>("p2");
  ok(v.phase === "answer" && v.choices?.length === 4 && v.song === null, "buzzed: four titles, still no answer");
  const start0 = v.startAt;
  t.advance(3000);
  const wrong = v.choices!.find((c) => c.id !== s.song.id)!;
  t.g("p1", "answer", { choice: wrong.id });
  v = t.view<V<"tune">>("p0");
  ok(v.phase === "listen" && v.startAt === start0 + 3000 && v.locked.includes("p1"), "wrong: locked out, the song picks up where it stopped");
  t.g("p2", "buzz");
  t.g("p2", "answer", { choice: 123 });
  ok(t.view<V<"tune">>("p0").phase === "answer", "a title that isn't on the list does nothing");
  t.g("p2", "answer", { choice: s.song.id });
  v = t.view<V<"tune">>("p0");
  ok(v.phase === "reveal" && v.song?.id === s.song.id && /^https:\/\/music\.apple\.com\/[a-z]{2}\/song\/\d+$/.test(v.song.url) && v.scores.p2 === 3, "right in the first 8 seconds: 3 points, and the song with its Apple Music link");
  ok(v.revealPos > 0 && v.revealPos <= 22_000, "the reveal picks the song up where it stopped");
  const first = s.song.id;
  const queued = s.next!.id;
  t.advance(10_000);
  s = t.eng.d.game!.s as SongS;
  ok(t.view<V<"tune">>("p0").round === 2 && s.song.id === queued && s.song.id !== first, "the next song comes up by itself: the one phones already loaded");
  // a phone's history keeps its songs off the list
  const heard = s.next!.id;
  t.g("p1", "heard", { ids: [heard, -5, "x"] });
  ok((t.eng.d.game!.s as SongS).next === null, "a queued song a phone heard lately is dropped");
  t.g("p0", "skip");
  t.advance(10_000);
  ok((t.eng.d.game!.s as SongS).song.id !== heard, "and doesn't come up");
  for (let i = 0; i < 2; i++) {
    t.g("p0", "skip");
    t.advance(10_000);
  }
  s = t.eng.d.game!.s as SongS;
  ok(new Set(s.played).size === s.played.length && s.played.length === 5, "five songs, no repeats");
  t.g("p0", "skip");
  t.advance(10_000);
  v = t.view<V<"tune">>("p1");
  ok(v.phase === "end", "after five songs: the end");
  ok(v.cards?.length === v.log?.length && !!v.cards?.length && v.cards.every((c, i) => c?.id === v.log![i].id && !!c?.t && !!c?.url), "at the end every phone gets the songs' names, to look back at");
});

tuneTest("tune: a table opens at songs everybody at it knows, by what their phones read, until the host picks", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "tune" });
  const at = (p = "p0") => t.view<V<"tune">>(p);
  ok(at().pool === "#hits" && at().reads === "", "nobody has said yet: 人人会唱");
  t.g("p0", "reads", { zh: true });
  t.g("p1", "reads", { zh: true });
  ok(at().pool === "#hits" && at().reads === "zh", "all in Chinese: 人人会唱");
  t.g("p2", "reads", { zh: false });
  ok(at("p2").pool === "#both" && at().reads === "both", "one of them isn't: what both grew up with");
  t.g("p0", "reads", { zh: false });
  t.g("p1", "reads", { zh: false });
  ok(at().pool === "#hits-en" && at().reads === "en", "none of them: the English one");
  t.g("p1", "pool", { pool: "#ktv" });
  t.g("p1", "reads", { zh: true });
  ok(at().pool === "#both", "a phone turned to Chinese counts, a guest's pick doesn't");
  t.g("p0", "pool", { pool: "#ktv" });
  t.g("p1", "reads", { zh: false });
  ok(at().pool === "#ktv" && at().reads === "en", "the host has picked: it stays, whoever sits down");
  for (const pool of ["#hits-en", "#ktv-en", "#classic-en", "top:any"]) {
    t.g("p0", "pool", { pool });
    ok(at().pool === pool, `${pool} is a record`);
  }
  // (every song on a record has the same chance: the one Korean song on it used to come up in nine games of ten)
  const n = new Map<number, number>();
  for (let i = 0; i < 60; i++) {
    const g = setup(2);
    g.act("p0", { a: "start", game: "tune" });
    g.g("p0", "pool", { pool: "#hits" });
    g.g("p0", "total", { n: 8 });
    for (let k = 0; k < 8; k++) {
      g.g("p0", "go");
      g.advance(40_000);
      const id = g.view<V<"tune">>("p0").song?.id;
      if (id) n.set(id, (n.get(id) ?? 0) + 1);
      if (g.view<V<"tune">>("p0").phase !== "reveal") break;
    }
  }
  ok(n.size > 60 && Math.max(...n.values()) < 20, `sixty first games: ${n.size} different songs, none in more than ${Math.max(...n.values())}`);
});

tuneTest("tune: the host's phone brings today's charts, and only good rows get in", () => {
  const t = setup(2);
  t.act("p0", { a: "start", game: "tune" });
  t.g("p0", "pool", { pool: "en:any" });
  const good = [9_000_000_001, "New Hit", "New Artist", "", 1, 2026, "AudioPreview1/v4/aa/bb/cc/x/mzaf_1", "", "us", 1];
  const good12 = [9_000_000_004, "New Hit 2", "New Artist 2", "", 3, 2026, "AudioPreview1/v4/aa/bb/cc/x/mzaf_4", "", "kr", 1, 0, 0];
  const bad12 = [9_000_000_005, "Odd", "Odd", "", 1, 2026, "AudioPreview1/v4/aa/bb/cc/x/mzaf_5", "", "us", 1, 9999, 7];
  const evil = [9_000_000_002, "Bad", "Bad", "", 1, 2026, "https://evil.example/x.m4a", "", "us", 1];
  const broken = [9_000_000_003, "", "No title", "", 1, 2026, "AudioPreview1/x", "", "us", 1];
  const s = t.eng.d.game!.s as { extra: { id: number }[] };
  t.g("p1", "go", { charts: [good] });
  ok(s.extra.length === 0, "another phone can't start the song or hand in charts");
  t.g("p0", "go", { charts: [good, evil, broken, "nope", good12, bad12] });
  ok(s.extra.length === 2 && s.extra.some((x) => x.id === 9_000_000_001) && s.extra.some((x) => x.id === 9_000_000_004), "the good rows are in (old and new shapes), the rest are dropped");
});

tuneTest("tune: pools by language and category, and the quiz where everyone answers", () => {
  type SongS = { song: { id: number; l: number; y: number; k: number }; choices: { id: number }[]; answers: Record<string, { c: number }> };
  const t = setup(3);
  t.act("p0", { a: "start", game: "tune" });
  t.g("p0", "pool", { pool: "en:oldies" });
  t.g("p0", "quiz", { on: true });
  t.g("p0", "total", { n: 5 });
  t.g("p0", "go");
  let v = t.view<V<"tune">>("p1");
  let s = t.eng.d.game!.s as SongS;
  ok(v.quiz && v.phase === "listen" && v.choices?.length === 4 && v.mine === null && v.answered.length === 0, "a quiz: four titles up from the start, nobody has answered");
  ok(v.stageAt[1] - v.stageAt[0] === 6000 && v.stageAt[2] - v.stageAt[0] === 13_000 && v.endsAt - v.stageAt[0] === 20_000, "20 seconds: 3 points to 6, 2 to 13, then 1");
  ok(s.song.l === 1 && (s.song.k & 1) === 1 && s.song.y < 2005, "an English song from the oldies");
  t.g("p1", "answer", { choice: s.choices[0].id });
  ok(t.view<V<"tune">>("p1").mine === null, "no answers before the song starts");
  t.advance(2600);
  t.g("p1", "buzz");
  ok(t.view<V<"tune">>("p0").phase === "listen" && t.view<V<"tune">>("p0").buzzer === null, "no buzzer in a quiz");
  t.g("p1", "answer", { choice: s.song.id });
  v = t.view<V<"tune">>("p1");
  ok(v.mine === s.song.id && v.answered.length === 1 && t.view<V<"tune">>("p2").mine === null, "my pick is mine; the others see that I answered, not what");
  t.g("p1", "answer", { choice: s.choices.find((c) => c.id !== s.song.id)!.id });
  ok(t.view<V<"tune">>("p1").mine === s.song.id, "one answer each");
  t.advance(9000);
  const wrong = s.choices.find((c) => c.id !== s.song.id)!.id;
  t.g("p2", "answer", { choice: wrong });
  ok(t.view<V<"tune">>("p0").phase === "listen", "two of three answered: the song plays on");
  t.g("p0", "answer", { choice: s.song.id });
  v = t.view<V<"tune">>("p0");
  ok(v.phase === "reveal" && v.right.join() === "p1,p0" && v.scores.p1 === 3 && v.scores.p0 === 2 && (v.scores.p2 ?? 0) === 0, "everyone in: the reveal; the right ones score by how soon they answered");
  ok(t.view<V<"tune">>("p2").mine === wrong && v.song?.id === s.song.id, "the reveal shows each phone its own pick and the answer");
  t.advance(10_000);
  s = t.eng.d.game!.s as SongS;
  ok(t.view<V<"tune">>("p0").round === 2 && Object.keys(s.answers).length === 0, "next song: fresh answers");
  t.advance(2600 + 20_000);
  ok(t.view<V<"tune">>("p0").phase === "reveal" && t.view<V<"tune">>("p0").right.length === 0, "nobody answered in time: the reveal, nobody scores");
});

tuneTest("tune: hard titles: no singers on them, and the wrong ones by the same singer", () => {
  type Row = { id: number; t: string; a: string; l: number };
  const all = SONG_ROWS.map(fromRow);
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const norm = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  const sameSinger = (a: string, b: string) => singersOf(a).some((n) => singersOf(b).includes(n));
  ok(singersOf("周杰伦 & 五月天 阿信").join("|") === "周杰伦|五月天 阿信" && singersOf("JENNIE (from BLACKPINK)").join() === "jennie" && singersOf("Ed Sheeran feat. Travis Scott").join("|") === "ed sheeran|travis scott", "who sings a song: one name each");
  ok(singersOf("Coldplay X BTS").join("|") === "coldplay|bts" && singersOf(`梅艳芳${String.fromCharCode(0x2028)}`).join() === "梅艳芳", "collaborations split, invisible characters dropped");
  const sunny = all.find((x) => x.t === "晴天" && x.a === "周杰伦")!;
  const easy = decoysFor(sunny, all, rand);
  const hard = decoysFor(sunny, all, rand, true);
  ok(easy.length === 3 && easy.every((x) => !sameSinger(x.a, sunny.a)) && new Set(easy.map((x) => x.a)).size === 3, "easy: three other singers");
  ok(hard.length === 3 && hard.every((x) => sameSinger(x.a, sunny.a) && x.l === sunny.l) && new Set(hard.map((x) => norm(x.t))).size === 3, "hard: three more of 周杰伦's own songs, all different titles");
  // a singer with just one or two other songs: those, and the rest from other singers
  const few = all.find((x) => {
    const own = new Set(all.filter((y) => y.l === x.l && y.id !== x.id && sameSinger(y.a, x.a) && norm(y.t) !== norm(x.t)).map((y) => norm(y.t)));
    return own.size === 1;
  })!;
  const mixed = decoysFor(few, all, rand, true);
  ok(mixed.length === 3 && mixed.filter((x) => sameSinger(x.a, few.a)).length === 1, "a singer with one other song: that one, then two by others");

  const t = setup(3);
  t.act("p0", { a: "start", game: "tune" });
  t.g("p1", "hard", { on: true });
  ok(!t.view<V<"tune">>("p0").hard, "only the host makes it hard");
  t.g("p0", "pool", { pool: "zh:any" });
  t.g("p0", "quiz", { on: true });
  t.g("p0", "hard", { on: true });
  ok(t.view<V<"tune">>("p1").hard, "the host makes it hard: every phone knows");
  t.g("p0", "go");
  const s = t.eng.d.game!.s as { song: Row; choices: Row[] };
  const v = t.view<V<"tune">>("p1");
  ok(v.choices?.length === 4 && v.choices.every((c) => c.a === "" && c.ae === ""), "titles only: no singer on any of the four");
  const avail = new Set(all.filter((x) => x.l === s.song.l && x.id !== s.song.id && sameSinger(x.a, s.song.a) && norm(x.t) !== norm(s.song.t)).map((x) => norm(x.t))).size;
  const own = s.choices.filter((c) => c.id !== s.song.id && sameSinger(c.a, s.song.a)).length;
  ok(own === Math.min(3, avail), `the wrong ones by the same singer as far as there are any (${own} of ${Math.min(3, avail)})`);
  t.advance(2600 + 20_000);
  ok(t.view<V<"tune">>("p0").phase === "reveal" && t.view<V<"tune">>("p0").song?.a === s.song.a, "the reveal still says who sings it");
});

tuneTest("tune: one second: snippets from the spot the host's phone found, 3 2 1 points, a buzz pauses a snippet", () => {
  type S = { song: { id: number }; stageAt: number[]; choices: { id: number }[] };
  const t = setup(3);
  t.act("p0", { a: "start", game: "tune" });
  t.g("p1", "snap", { on: true });
  ok(!t.view<V<"tune">>("p0").snap, "only the host turns it on");
  t.g("p0", "quiz", { on: false });
  t.g("p0", "snap", { on: true });
  t.g("p0", "total", { n: 5 });
  let v = t.view<V<"tune">>("p1");
  ok(v.phase === "ready" && !!v.pre && v.audio === null, "one second: the first song is picked already, so every phone loads it during the setup");
  t.g("p0", "hook", { p: v.pre, at: 3300 });
  t.g("p0", "go");
  let s = t.eng.d.game!.s as S;
  v = t.view<V<"tune">>("p1");
  ok(v.snap && v.hook === 3300, "the first song starts from the spot the host's phone found during the setup");
  t.g("p0", "hook", { p: v.audio, at: 1000 });
  ok(v.stageAt[1] - v.stageAt[0] === 6000 && v.stageAt[2] - v.stageAt[0] === 13_000 && v.endsAt - v.stageAt[0] === 25_000, "one second, three seconds at 6 s, the rest from 13 s; 25 s in all");
  t.g("p1", "hook", { p: v.audio, at: 4200 });
  ok(t.view<V<"tune">>("p0").hook === 1000, "only the host's phone says where the snippets start (and it can still change its mind before the song starts)");
  t.g("p0", "hook", { p: v.audio, at: 4200 });
  ok(t.view<V<"tune">>("p1").hook === 4200, "the host's phone says where, before the song starts: every phone plays from there");
  t.g("p0", "hook", { p: v.audio, at: 99_999 });
  t.g("p0", "hook", { p: "https://audio-ssl.itunes.apple.com/itunes-assets/x.m4a", at: 3000 });
  ok(t.view<V<"tune">>("p1").hook === 4200, "a spot past the preview, or for a song that isn't up, is turned away");
  t.g("p0", "hook", { p: v.pre, at: 2500 });
  t.advance(2600);
  t.g("p0", "hook", { p: v.audio, at: 8000 });
  ok(t.view<V<"tune">>("p1").hook === 4200, "once the song has started, its spot stays put");
  t.g("p1", "buzz");
  ok(t.view<V<"tune">>("p0").phase === "answer", "a buzz after the first second");
  t.g("p1", "answer", { choice: s.song.id });
  v = t.view<V<"tune">>("p0");
  ok(v.phase === "reveal" && v.scores.p1 === 3 && v.revealPos === 4200, "3 points in the first stage, and the reveal plays from the spot");
  t.advance(10_000);
  s = t.eng.d.game!.s as S;
  v = t.view<V<"tune">>("p0");
  ok(v.round === 2 && v.hook === 2500, "the next song: the spot the host's phone found while the last one played");
  t.advance(2600 + 6500);
  const before = s.stageAt.slice();
  t.g("p2", "buzz");
  t.advance(4000);
  t.g("p2", "answer", { choice: s.choices.find((c) => c.id !== s.song.id)!.id });
  const after = (t.eng.d.game!.s as S).stageAt;
  ok(after[0] === before[0] && after[1] - before[1] === 4000 && after[2] - before[2] === 4000, "a wrong answer: the snippet that was playing carries on, the next one moves on by the pause");
  t.g("p1", "buzz");
  t.g("p1", "answer", { choice: s.song.id });
  ok(t.view<V<"tune">>("p0").scores.p1 === 5, "right in the three-second stage: 2 more points");
  t.g("p0", "snap", { on: false });
  t.advance(10_000);
  v = t.view<V<"tune">>("p0");
  ok(!v.snap && v.hook === 0 && v.stageAt[1] - v.stageAt[0] === 8000, "turned off between songs: the next one plays whole");
});

tuneTest("tune: a pool of several languages and categories", () => {
  const all = SONG_ROWS.map(fromRow);
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pick = (pool: string, n: number) => Array.from({ length: n }, () => pickSong(all, pool, new Set(), new Set(), rand)!);
  const kj = pick("ko+ja:rock", 40);
  ok(kj.every((x) => x.l === 4 && (x.k & CAT_BIT.rock) !== 0), "Korean and Japanese rock: Korean has none, so Japanese rock only");
  const zy = pick("zh+yue:oldies+folk", 60);
  ok(new Set(zy.map((x) => x.l)).size === 2 && zy.every((x) => inPool(x, "zh+yue:oldies+folk")), "Mandarin and Cantonese oldies and folk: both languages come up");
  const wg = pick("world+global:any", 40);
  ok(wg.every((x) => x.l === 6 || x.c === 1) && wg.some((x) => x.l === 6), "world classics and today's charts");
  ok(moodOf({ t: "后来的我们哭了" }) === "sad" && moodOf({ t: "Dance Monkey" }) === "hype" && moodOf({ t: "月亮代表我的心" }) === "love" && moodOf({ t: "稻香" }) === "", "a song's mood from its title");
});

tuneTest("tune: decades, and a singer special that plays only their songs, then ends", () => {
  const all = SONG_ROWS.map(fromRow);
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const norm = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  ok(samePool("mix:any") === "zh+en:any" && samePool("en+zh:pop:90s+80s") === "zh+en:pop:80s+90s" && samePool("zh:any:any") === "zh:any", "decades come last and in order, only when there are some (the pools from before read as they did)");
  ok(samePool("world+global:any:90s") === "world+global:any" && samePool("zh:any:70s") === null, "the world classics and the charts have no decades; a decade that isn't one is turned away");
  ok(samePool("@周杰伦") === "@周杰伦" && samePool("@taylor swift") === "@taylor swift" && [samePool("@Taylor Swift"), samePool("@周杰伦 & 五月天"), samePool("@"), samePool("@" + "x".repeat(61))].every((x) => x === null), "a singer special is one singer's folded name, nothing else");
  const nineties = Array.from({ length: 40 }, () => pickSong(all, "zh+yue:any:90s", new Set(), new Set(), rand)!);
  ok(nineties.every((x) => (x.l === 0 || x.l === 2) && x.y >= 1990 && x.y <= 1999) && new Set(nineties.map((x) => x.l)).size === 2, "90s Mandarin and Cantonese: every one from the 90s, both languages");
  const old = Array.from({ length: 30 }, () => pickSong(all, "en:rock:pre80+80s", new Set(), new Set(), rand)!);
  ok(old.every((x) => x.l === 1 && x.y < 1990 && (x.k & CAT_BIT.rock) !== 0), "English rock from before 1990");
  // one singer's songs: all of them, and the wrong titles theirs too
  const jay = all.filter((x) => singersOf(x.a).includes("周杰伦"));
  ok(poolSize(all, "@周杰伦") === jay.length && jay.length >= 20 && all.every((x) => inPool(x, "@周杰伦") === jay.includes(x)), `周杰伦's special: his ${jay.length} songs, nobody else's`);
  const sunny = jay.find((x) => x.t === "晴天")!;
  const dec = decoysFor(sunny, all, rand, false, "@周杰伦");
  ok(dec.length === 3 && dec.every((x) => singersOf(x.a).includes("周杰伦")) && new Set([sunny, ...dec].map((x) => norm(x.t))).size === 4, "the wrong titles: three more of his, all different");
  ok(SPECIALS.every((x) => x[4] >= 15 && poolSize(all, `@${x[0]}`) === x[4] && samePool(`@${x[0]}`) === `@${x[0]}`), `every special on the list (${SPECIALS.length}) has the songs it says`);

  // a singer with fewer songs than the game: it plays every one of them once, then the final scores
  const few = SPECIALS.find((x) => x[4] < 20)!;
  const pool = `@${few[0]}`;
  const t = setup(3);
  t.act("p0", { a: "start", game: "tune" });
  t.g("p1", "pool", { pool });
  ok(t.view<V<"tune">>("p0").pool === "#hits", "only the host picks a singer");
  t.g("p0", "pool", { pool });
  t.g("p0", "total", { n: 20 });
  t.g("p0", "quiz", { on: true });
  ok(t.view<V<"tune">>("p1").pool === pool && t.view<V<"tune">>("p1").total === 20, "the setup shows the host's picks");
  t.g("p0", "go");
  let v = t.view<V<"tune">>("p1");
  ok(v.total === few[4], `the game is as long as their songs (${few[4]})`);
  ok(v.choices?.length === 4 && v.choices.every((c) => c.a === "" && c.ae === ""), "no singer on the four titles: they're all the same one");
  const heard: number[] = [];
  for (let n = 1; n <= 25 && t.view<V<"tune">>("p0").phase !== "end"; n++) {
    const s = t.eng.d.game!.s as { song: { id: number; a: string }; choices: { a: string }[] };
    heard.push(s.song.id);
    ok(singersOf(s.song.a).includes(few[0]) && s.choices.every((c) => singersOf(c.a).includes(few[0])), `song ${n}: theirs, and so are the four titles`);
    t.advance(2600 + 20_000);
    t.advance(10_000);
  }
  v = t.view<V<"tune">>("p0");
  ok(v.phase === "end" && heard.length === few[4] && new Set(heard).size === few[4], `all ${few[4]} of their songs, each once, then the final scores (${heard.length})`);
});

tuneTest("tune: a small pool plays each title once a game, game after game, and a mode change undoes the cap", () => {
  const all = SONG_ROWS.map(fromRow);
  const norm = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  const play = (t: ReturnType<typeof setup>) => {
    const ids: number[] = [];
    t.g("p0", "go");
    for (let n = 1; n <= 25 && t.view<V<"tune">>("p0").phase !== "end"; n++) {
      ids.push((t.eng.d.game!.s as { song: { id: number } }).song.id);
      t.advance(2600 + 20_000);
      t.advance(10_000);
    }
    return ids;
  };
  const titles = (ids: number[]) => ids.map((id) => norm(all.find((x) => x.id === id)!.t));
  // 伍佰 has 挪威的森林 twice (credited two ways): a game plays it once
  const wubai = SPECIALS.find((x) => x[0] === "伍佰")!;
  ok(!!wubai && poolSize(all, "@伍佰") === wubai[4] && all.filter((x) => singersOf(x.a).includes("伍佰")).length > wubai[4], `伍佰's special counts titles (${wubai[4]}), not rows`);
  const t = setup(3);
  t.act("p0", { a: "start", game: "tune" });
  t.g("p0", "pool", { pool: "@伍佰" });
  t.g("p0", "total", { n: 20 });
  t.g("p0", "quiz", { on: true });
  const one = play(t);
  ok(one.length === wubai[4] && new Set(titles(one)).size === one.length, `game 1: every title once (${one.length})`);
  t.g("p0", "again");
  const two = play(t);
  ok(two.length === wubai[4] && new Set(titles(two)).size === two.length && t.view<V<"tune">>("p0").phase === "end", `game 2 at the same table: all of them again, each once (${two.length}), then the scores`);
  t.g("p0", "again");
  t.g("p0", "total", { n: 8 });
  const three = play(t);
  ok(three.length === 8 && new Set(titles(three)).size === 8, "game 3, set to 8: 8 titles");
  // a decade in one category can be tiny: the game is as long as it is (whichever is tiny in today's list)
  const tiny = ["zh", "en", "yue", "ko", "ja", "vi"]
    .flatMap((l) => ["folk", "rap", "dance", "rock"].flatMap((c) => ["pre80", "80s", "90s"].map((d) => `${l}:${c}:${d}`)))
    .find((p) => poolSize(all, p) >= 3 && poolSize(all, p) < 8)!;
  const size = poolSize(all, tiny);
  t.g("p0", "again");
  t.g("p0", "pool", { pool: tiny });
  t.g("p0", "total", { n: 8 });
  const small = play(t);
  ok(size < 8 && small.length === size && new Set(titles(small)).size === size, `${tiny} has ${size} titles: the game plays each once and ends (${small.length})`);
  // the cap is for real songs only: the melodies play the game the host picked
  t.g("p0", "again");
  t.g("p0", "mode", { mode: "melody" });
  t.g("p0", "total", { n: 20 });
  t.g("p0", "go");
  ok(t.view<V<"tune">>("p0").total === 20, "melodies after a small pool: 20 songs, as picked");
});

tuneTest("tune: a challenge link carries the songs, the way they play and the score, and nothing else gets in", () => {
  const all = SONG_ROWS.map(fromRow);
  const ids = all.filter((x) => x.l === 0).slice(0, 8).map((x) => x.id);
  const c = { pool: "zh+en:any:90s", quiz: true, hard: false, snap: true, seed: 0xdeadbeef, name: "王小明|Steve\n", pts: [3, 0, 2, 1, 0, 3, 3, 0], ids };
  const code = challengeCode(c);
  const back = readChallenge(code);
  ok(/^[A-Za-z0-9_-]+$/.test(code) && code.length < 200, `the link is short and plain (${code.length} characters for 8 songs)`);
  ok(!!back && back.pool === c.pool && back.quiz && !back.hard && back.snap && back.seed === c.seed && back.ids.join() === ids.join() && back.pts.join() === c.pts.join(), "it reads back the same: songs in order, the way they play, the seed, the points");
  ok(back?.name === "王小明Steve" && challengeScore(back!) === 12, "the name without separators or control characters; 12 points");
  ok(challengeUrl(back!, "https://changle.ca") === `https://changle.ca/g/name-that-tune/play?c=${code}`, "it's played at the game's own address");
  // (made-up links with a good check, so each is turned away for what it says)
  const at = (text: string) => {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
    const full = `${text}|${(h % 46656).toString(36).padStart(3, "0")}`;
    return btoa(String.fromCharCode(...new TextEncoder().encode(full))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };
  ok(readChallenge(at("1|zh:any|q|1|x|3|1"))?.ids.join() === "1", "a made-up link that is one reads");
  const bad = [code.slice(0, -6), code.slice(0, -1) + (code.endsWith("A") ? "B" : "A"), "!!", at("2|zh:any||1|x|3|1"), at("1|zh:any|x|1|x|3|1"), at("1|nowhere|q|1|x|3|1"), at("1|zh:any|q|1|x|34|1"), at("1|zh:any|q|1|x|33|1.1"), at("1|zh:any|q|1|x|4|1"), at("1|zh:any|q|1|x|3|-1"), at(`1|zh:any|q|1|x|${"3".repeat(21)}|${Array.from({ length: 21 }, (_, i) => (i + 1).toString(36)).join(".")}`)];
  ok(bad.every((x) => readChallenge(x) === null), "cut short, mistyped, not ours, a pool or flag that isn't one, points and songs that don't match, the same song twice, too many songs: all turned away");
  // the same game seed and song give the same four titles on any phone
  const song = all.find((x) => x.t === "晴天" && x.a === "周杰伦")!;
  const one = decoysFor(song, all, seeded(42, song.id), false, "zh:any");
  const two = decoysFor(song, all, seeded(42, song.id), false, "zh:any");
  const other = decoysFor(song, all, seeded(43, song.id), false, "zh:any");
  ok(one.map((x) => x.id).join() === two.map((x) => x.id).join() && one.map((x) => x.id).join() !== other.map((x) => x.id).join(), "the same seed: the same wrong titles; another seed: others");
});

tuneTest("tune: an online game sent on as a challenge: its songs, who scored on each, and the same four titles from its seed", () => {
  const all = SONG_ROWS.map(fromRow);
  type S = { song: { id: number }; choices: { id: number }[]; stageAt: number[]; seed: number };
  const t = setup(3);
  t.act("p0", { a: "start", game: "tune" });
  t.g("p0", "quiz", { on: true });
  t.g("p0", "hard", { on: true });
  t.g("p0", "total", { n: 5 });
  t.g("p0", "go");
  const seen: { id: number; four: string; p1: number }[] = [];
  for (let n = 1; n <= 5; n++) {
    t.advance(2600);
    const s = t.eng.d.game!.s as S;
    const wrong = s.choices.find((c) => c.id !== s.song.id)!.id;
    // p1 gets the first three right at once, the last two nobody does; p2 always picks a wrong one
    t.g("p1", "answer", { choice: n <= 3 ? s.song.id : wrong });
    t.g("p2", "answer", { choice: wrong });
    t.g("p0", "answer", { choice: wrong });
    seen.push({ id: s.song.id, four: s.choices.map((c) => c.id).join(), p1: n <= 3 ? 3 : 0 });
    t.advance(10_000);
  }
  const v = t.view<V<"tune">>("p1");
  ok(v.phase === "end" && v.log?.length === 5 && v.log.every((r, i) => r.id === seen[i].id && r.b), "at the end every phone gets the five songs, in order, all built-in");
  ok(v.log!.every((r, i) => (r.pts.p1 ?? 0) === seen[i].p1 && !r.pts.p2 && !r.pts.p0), `who scored how much on each (p1: ${v.log!.map((r) => r.pts.p1 ?? 0).join(" ")})`);
  const seed = v.seed;
  const four = (id: number) => fourTitles(all.find((x) => x.id === id)!, all, seed, true, v.pool).map((x) => x.id).join();
  ok(seen.every((x) => four(x.id) === x.four), "a phone with the game's seed draws each song's same four titles, in the same order");
  t.g("p0", "again");
  t.g("p0", "go");
  ok((t.eng.d.game!.s as S).seed !== seed && t.view<V<"tune">>("p1").log === null, "the next game: a new seed, and the log only at its end");
});

/* 一人一首: a song from each of them (Dec 23) */
type Ours = NonNullable<V<"tune">["ours"]>;
function ours(n: number, quiz = true) {
  const t = setup(n);
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  t.act("p0", { a: "start", game: "tune" });
  t.g("p0", "quiz", { on: quiz });
  t.g("p0", "mode", { mode: "ours" });
  const v = (pid = "p0") => t.view<V<"tune">>(pid);
  const o = (pid = "p0") => v(pid).ours as Ours;
  const s = () => t.eng.d.game!.s as { song: { id: number; t: string }; round: number; stageAt: number[]; choices: { id: number }[]; ours: { put: Record<string, unknown[]>; deck: { song: { id: number }; by: string[] }[] } };
  const songs = SONG_ROWS.filter((r) => r[4] === 0 && r[9] === 1).slice(0, 40);
  const by = () => s().ours.deck[s().round - 1].by;
  return { t, ids, v, o, s, songs, by };
}
tuneTest("一人一首: everyone puts a song in, nobody else is told which, and three make a record", () => {
  const { t, ids, v, o, s, songs } = ours(4);
  ok(o().each === 1 && ours(3).o().each === 2, "one each; two each when there are only three of them");
  t.g("p0", "mode", { mode: "ours", theme: "rain" });
  ok(o().theme === "rain", "the host's phone brings the question with it");
  t.g("p0", "mode", { mode: "ours", theme: "nonsense" });
  t.g("p0", "pool", { pool: "@周杰伦" });
  t.g("p0", "mode", { mode: "ours" });
  t.g("p1", "theme", { id: "ktv" });
  ok(o().theme === "year", "only the host picks the question");
  t.g("p0", "theme", { id: "nonsense" });
  t.g("p0", "theme", { id: "ktv" });
  ok(o("p2").theme === "ktv", "everyone sees which it is");
  t.g("p1", "put", { i: 0, id: songs[0][0] });
  ok(!Object.keys(o().count).length, "nothing goes in before the host opens it");
  t.g("p0", "go");
  ok(v("p3").phase === "gather" && v().audio === null, "everyone's song first");
  t.g("p1", "put", { i: 0, id: songs[0][0] });
  t.g("p1", "put", { i: 1, id: songs[1][0] });
  t.g("p2", "put", { i: 0, id: 12345 });
  t.g("p2", "put", { i: 0, row: ["x"] });
  t.g("p2", "put", { i: 0, row: [987654321, "我的歌", "某人", "", 0, 2025, "https://example.com/a.m4a", "", "tw", 0, 0, 0] });
  ok(JSON.stringify(o().count) === '{"p1":1}', "one of ours, one each; a made-up song, or one that isn't on Apple's server, stays out");
  ok(o("p1").mine[0].id === songs[0][0] && !o("p2").mine.length && !JSON.stringify(v("p2")).includes(String(songs[0][0])), "only their own phone knows which");
  t.g("p1", "put", { i: 0, id: songs[2][0] });
  ok(o("p1").mine.length === 1 && o("p1").mine[0].id === songs[2][0], "they can change their mind");
  t.g("p0", "theme", { id: "year" });
  ok(o().theme === "ktv", "the question stays once someone has answered it");
  t.g("p0", "go");
  ok(v().phase === "gather" && o().songs === 1, "one song is no record");
  t.g("p2", "put", { i: 0, row: [987654321, "我的歌", "某人", "", 0, 2025, "AudioPreview221/v4/aa/bb/cc/mzaf_1", "1|Music/v4/a.jpg", "tw", 0, 0, 0] });
  t.g("p3", "put", { i: 0, id: songs[3][0] });
  t.g("p1", "go");
  ok(v().phase === "gather", "only the host starts it");
  t.g("p0", "go");
  ok(v().phase === "listen" && v().total === 3 && s().ours.deck.length === 3, "three do, without the host's");
  ok(ids.every((p) => v(p).choices === null || v(p).choices!.length === 4) && new Set(s().choices.map((c) => c.id)).size === 4, "four titles");
  t.advance(2600);
  ok(v("p1").choices!.every((c) => !!c.a), "with their singers, though a singer special was on before");
  ok(s().choices.filter((c) => s().ours.deck.some((d) => d.song.id === c.id)).length === 1, "none of them another song on this record");
});
tuneTest("一人一首: it's nobody's to win who brought it; then whose was it", () => {
  const { t, ids, v, o, s, songs, by } = ours(4);
  t.g("p0", "go");
  ids.forEach((p, i) => t.g(p, "put", { i: 0, id: songs[i][0] }));
  t.g("p0", "go");
  t.advance(2600);
  const [own] = by();
  const rest = ids.filter((p) => p !== own);
  ok(o(own).isMine && rest.every((p) => !o(p).isMine), "their own phone says it's theirs, no other does");
  t.g(own, "answer", { choice: s().song.id });
  ok(v().answered.includes(own), "they can tap one, so as not to give themselves away");
  t.g(rest[0], "answer", { choice: s().song.id });
  t.g(rest[1], "answer", { choice: s().song.id });
  t.g(rest[2], "answer", { choice: s().choices.find((c) => c.id !== s().song.id)!.id });
  ok(v().phase === "reveal" && v().scores[rest[0]] === 3 && !v().scores[own] && !v().right.includes(own), "over once the others have answered, and theirs doesn't count");
  let w = o().whose!;
  ok(!t.pens().length, "who drinks waits too: whoever neither got it nor drinks would be the one");
  ok(w.open && w.by === null && !JSON.stringify(v(rest[0]).ours).includes(`"${own}"]`), "whose it was isn't said yet");
  t.g(rest[0], "guess", { pid: own });
  ok(!o().whose!.in.length, "the title has its moment first");
  t.advance(1900);
  t.g(own, "guess", { pid: rest[0] });
  t.g(rest[0], "guess", { pid: rest[0] });
  ok(!o().whose!.in.length, "not for whoever brought it to say, and nobody guesses themselves");
  t.g(rest[0], "guess", { pid: own });
  t.g(rest[0], "guess", { pid: rest[1] });
  t.g(rest[1], "guess", { pid: rest[0] });
  w = o(rest[0]).whose!;
  ok(w.open && w.in.length === 2 && w.mine === own && o(rest[1]).whose!.mine === rest[0], "one guess each, their own to see");
  t.g(rest[2], "guess", { pid: rest[1] });
  w = o().whose!;
  ok(!w.open && w.by!.join() === own && w.right.join() === rest[0], "told as soon as everyone has guessed");
  ok(v().scores[rest[0]] === 4 && v().scores[rest[1]] === 3 && !v().scores[own], "a point for seeing it");
  ok(t.pens().length === 1 && t.pens()[0].who.join() === rest[2] && t.pens()[0].quiet === true, "and a sip for whoever missed the title, now that it's told");
  t.advance(6600);
  ok(v().phase === "listen" && v().round === 2 && by()[0] !== own, "on to the next by itself, someone else's");

  // nobody knows it: that's on whoever brought it; nobody sees whose: a point for them
  const second = by()[0];
  const others = ids.filter((p) => p !== second);
  const drank = t.pens().length;
  t.advance(2600 + 20_000);
  ok(v().phase === "reveal" && !v().right.length, "nobody knew it");
  t.advance(1900);
  ok(t.pens().length === drank, "nothing yet of who drinks");
  others.forEach((p, i) => t.g(p, "guess", { pid: others[(i + 1) % 3] }));
  const pens = t.pens().slice(drank);
  ok(pens.length === 1 && pens[0].who.join() === second && pens[0].quiet === true, "only whoever brought it drinks");
  ok(!o().whose!.right.length && v().scores[second] === (second === rest[0] ? 5 : second === own ? 1 : second === rest[1] ? 4 : 1), "kept from all of them: a point");
  // the host has heard enough: told at once, then on
  t.g("p0", "go");
  t.advance(2600 + 20_000 + 1900);
  ok(o().whose!.open, "the third");
  t.g("p0", "go");
  ok(!o().whose!.open && v().phase === "reveal", "the host's button tells it first");
  t.g("p0", "go");
  t.advance(2600 + 20_000);
  t.advance(1900 + 15_100);
  ok(!o().whose!.open && !o().whose!.right.length, "nobody says anything: told when the time is up, and no point for it");
  t.g("p0", "go");
  ok(v().phase === "end" && v().log!.length === 4 && v().log!.every((r) => r.by!.length === 1) && v().log![0].saw!.join() === rest[0], "the last screen knows whose each was, and who saw it");
  ok(v().cards!.every((c) => !!c), "and what they were");
  t.g("p0", "again");
  ok(v().phase === "ready" && !!o() && !Object.keys(o().count).length, "another round of it, empty");
  t.g("p0", "pool", { pool: "#hits" });
  ok(v().ours === null, "or another record");
});
tuneTest("一人一首: a race, two with the same song, and people who leave", () => {
  const { t, ids, v, o, s, songs, by } = ours(5, false);
  t.g("p0", "go");
  t.g("p0", "put", { i: 0, id: songs[0][0] });
  t.g("p1", "put", { i: 0, id: songs[0][0] });
  t.g("p2", "put", { i: 0, id: songs[1][0] });
  t.g("p3", "put", { i: 0, id: songs[2][0] });
  t.g("p0", "go");
  ok(v().total === 3 && s().ours.deck.some((d) => d.by.join() === "p0,p1"), "the same song twice is one song of two people's");
  t.advance(2600);
  const own = by();
  own.forEach((p) => t.g(p, "buzz"));
  ok(v().phase === "listen", "nobody slaps on their own song");
  const rest = ids.filter((p) => !own.includes(p));
  for (const p of rest) {
    t.g(p, "buzz");
    t.g(p, "answer", { choice: s().choices.find((c) => c.id !== s().song.id)!.id });
  }
  ok(v().phase === "reveal" && v().correct === null, "everyone who could has missed: over");
  t.advance(1900);
  rest.forEach((p) => t.g(p, "guess", { pid: own[own.length - 1] }));
  ok(o().whose!.right.length === rest.length, "either of the two is right");
  t.g("p0", "go");
  t.advance(2600);
  const gone = by()[0];
  t.act(gone, { a: "leave" });
  t.advance(31_000);
  ok(v().phase === "reveal" && (by().length > 1 || o().whose === null), "whoever brought it has gone home: nobody to guess about");
});

tuneTest("一人一首: three people who thought of the same song", () => {
  const { t, ids, v, o, songs } = ours(3);
  t.g("p0", "each", { n: 1 });
  t.g("p0", "go");
  ids.forEach((p) => t.g(p, "put", { i: 0, id: songs[0][0] }));
  t.g("p0", "go");
  ok(v().phase === "gather" && o().songs === 1, "all three the same: nobody could win it, so one of them puts in another");
  t.g("p2", "put", { i: 0, id: songs[1][0] });
  ok(o().songs === 2, "two songs");
  t.g("p0", "go");
  ok(v().phase === "listen" && v().total === 2, "are enough");
});

test("drama: a scene with a hidden culprit, secret cards, guesses, stars and a penalty", () => {
  type V = V<"drama">;
  const t = setup(6);
  t.act("p0", { a: "start", game: "drama" });
  let v = t.view<V>("p1");
  ok(v.phase === "setup" && v.mode === "show" && v.pen === "drink", "starts on the setup screen");
  t.g("p1", "config", { level: "spicy" });
  ok(t.view<V>("p0").level === "all", "only the host sets it up");
  t.g("p0", "config", { level: "spicy", diff: "hard", pen: "move", total: 2 });
  v = t.view<V>("p0");
  ok(v.level === "spicy" && v.diff === "hard" && v.pen === "move" && v.total === 2, "level, difficulty, penalty and rounds");
  t.g("p0", "start");
  const s = t.eng.d.game!.s as { cast: string[]; culprit: string; scene: number; votes: Record<string, unknown> };
  v = t.view<V>("p0");
  ok(v.phase === "brief" && v.scene !== null && v.cast.length >= 2 && v.cast.length <= 4, "a scene and a cast");
  const firstScene = DRAMA_SCENES[s.scene];
  ok(firstScene.level === "spicy" && firstScene.diff === "hard", "a spicy table gets a spicy scene first, at its difficulty");
  ok(v.cast.length <= 4 && 6 - v.cast.length >= 2, "a table of six puts up to four on stage, at least two still watching");
  const actors = s.cast;
  const watchers = t.ids.filter((id) => !actors.includes(id));
  ok(actors.every((a) => t.view<V>(a).me !== null) && watchers.every((w) => t.view<V>(w).me === null), "only actors get a card");
  ok(actors.filter((a) => t.view<V>(a).me!.culprit).length === 1 && t.view<V>(s.culprit).me!.culprit, "exactly one culprit, and only they know it");
  ok(watchers.every((w) => JSON.stringify(t.view<V>(w)).indexOf(JSON.stringify(t.view<V>(s.culprit).me!.secret.zh)) < 0), "nobody else sees the culprit's card");
  ok(v.twist === null, "the twist hasn't landed yet");
  for (const a of actors) t.g(a, "ready");
  v = t.view<V>("p0");
  ok(v.phase === "act" && v.actMs === 360_000, "everyone has read their card: the scene starts (hard: six minutes)");
  t.advance(181_000);
  ok(t.view<V>("p0").twist !== null, "halfway: the twist lands on every phone");
  const bystander = watchers.find((w) => w !== "p0");
  if (bystander) t.g(bystander, "cut");
  ok(t.view<V>("p0").phase === "act", "only the host or an actor ends the scene early");
  t.advance(180_000);
  v = t.view<V>("p0");
  ok(v.phase === "vote", "time's up: the audience votes");
  const stars = (good: string) => Object.fromEntries(actors.map((a) => [a, a === good ? 5 : 2]));
  t.g(actors[0], "vote", { guess: actors[1], stars: stars(actors[0]) });
  ok(t.view<V>("p0").voted.length === 0, "actors don't vote on their own scene");
  t.g(watchers[0], "vote", { guess: s.culprit, stars: { [actors[0]]: 5 } });
  ok(t.view<V>("p0").voted.length === 0, "every actor needs stars");
  const innocent = actors.find((a) => a !== s.culprit)!;
  t.g(watchers[0], "vote", { guess: s.culprit, stars: stars(innocent) });
  ok(t.view<V>(watchers[0]).myVote?.guess === s.culprit && t.view<V>(watchers[1]).myVote === null, "my vote is mine");
  for (const w of watchers.slice(1)) t.g(w, "vote", { guess: s.culprit, stars: stars(innocent) });
  v = t.view<V>("p0");
  ok(v.phase === "reveal" && !!v.result, "everyone voted: the reveal");
  ok(v.result!.culprit === s.culprit && v.result!.caught, "the culprit was caught");
  ok(v.result!.best.length === 1 && v.result!.best[0] === innocent && v.awards[innocent] === 1, "most stars: best actor");
  ok(v.result!.losers.includes(s.culprit) && v.result!.right.length === watchers.length, "the caught culprit takes the penalty; every guesser was right");
  ok(Object.keys(v.result!.cards).length === actors.length, "every card is shown at the reveal");
  ok(!!v.result!.penalty && (v.scores[watchers[0]] ?? 0) === 1 && v.scores[innocent] === 5, "an exercise penalty is named; a right guess is a point, stars are points");
  t.advance(STAMP_AFTER + 100);
  const pen = t.events.filter((e) => e.k === "penalty").pop() as { who: string[]; say?: { zh: string } } | undefined;
  ok(!!pen && pen.who.includes(s.culprit) && !!pen.say, "the penalty stamp names the exercise");
  t.g("p0", "next");
  v = t.view<V>("p0");
  ok(v.round === 2 && v.phase === "brief", "round two");
  ok(DRAMA_SCENES[s.scene].id !== firstScene.id && DRAMA_SCENES[s.scene].level === "spicy", "a different scene, still spicy");
  const second = (t.eng.d.game!.s as { cast: string[] }).cast;
  ok(watchers.every((w) => second.includes(w)), "those who watched get on stage next");
});

test("drama: an acting duel, and a culprit who fools everyone", () => {
  type V = V<"drama">;
  const t = setup(4);
  t.act("p0", { a: "start", game: "drama" });
  t.g("p0", "config", { mode: "pk", total: 1 });
  t.g("p0", "start");
  let v = t.view<V>("p0");
  const s = t.eng.d.game!.s as { cast: string[] };
  ok(v.cast.length === 2 && !!v.pk && Object.keys(v.pk.styles).length === 2 && v.pk.styles[s.cast[0]].zh !== v.pk.styles[s.cast[1]].zh, "two actors, one line, two styles");
  t.g("p0", "go");
  ok(t.view<V>("p0").phase === "act" && t.view<V>("p0").actMs === 300_000, "the host starts it: five minutes for a duel");
  t.advance(301_000);
  const aud = t.ids.filter((id) => !s.cast.includes(id));
  for (const a of aud) t.g(a, "vote", { stars: { [s.cast[0]]: 4, [s.cast[1]]: 2 } });
  v = t.view<V>("p0");
  ok(v.phase === "reveal" && v.result!.best[0] === s.cast[0] && v.result!.losers.join() === s.cast[1], "more stars wins, fewer drinks");
  t.advance(STAMP_AFTER + 100); // the stamp lands first
  t.g("p0", "next");
  ok(t.view<V>("p0").phase === "end", "after the last round: the end");

  const u = setup(3);
  u.act("p0", { a: "start", game: "drama" });
  u.g("p0", "start");
  const s2 = u.eng.d.game!.s as { cast: string[]; culprit: string };
  ok(s2.cast.length === 2, "three at the table: two act, one watches");
  u.g("p0", "go");
  u.advance(301_000);
  const watcher = u.ids.find((id) => !s2.cast.includes(id))!;
  const other = s2.cast.find((c) => c !== s2.culprit)!;
  u.g(watcher, "vote", { guess: other, stars: { [s2.cast[0]]: 3, [s2.cast[1]]: 3 } });
  v = u.view<V>("p0");
  ok(!v.result!.caught && v.scores[s2.culprit] === 6 && v.result!.losers.join() === watcher, "the culprit escapes: three points, and the fooled one takes the penalty");
});

test("drama: 不 NG 挑战 (Steve on Dec 24: \"这个可以套进去\"): teams, the original, NG, the clock, the board", () => {
  type V = V<"drama">;
  const open = (n: number, cfg: Record<string, unknown> = {}) => {
    const t = setup(n);
    t.act("p0", { a: "start", game: "drama" });
    t.g("p0", "config", { mode: "classic", way: "ng", ...cfg });
    return t;
  };
  const sizes = (v: V) => v.ng!.teams.map((x) => x.length).sort().join();

  // ---- the teams
  const small = open(3);
  ok(small.view<V>("p0").way === "ng" && !small.view<V>("p0").next!.ok, "three at the table: it can be picked, and says it can't start");
  small.g("p0", "start");
  ok(small.view<V>("p0").phase === "setup", "and it doesn't");
  const t = open(7);
  let v = t.view<V>("p3");
  t.g("p3", "config", { way: "stars" });
  ok(t.view<V>("p3").way === "ng", "only the host says which way");
  ok(sizes(v) === "3,4" && v.ng!.most === 3 && new Set(v.ng!.teams.flat()).size === 7 && v.ng!.act === null, "seven people: two teams, everybody in one");
  const at = (pid: string) => t.view<V>(pid).ng!.teams.findIndex((x) => x.includes(pid));
  const was = at("p3");
  t.g("p3", "team");
  ok(at("p3") !== was && sizes(t.view<V>("p0")) === "3,4", "one of them changes sides, and the teams stay level");
  const other = at("p4");
  t.g("p3", "team", { who: "p4" });
  ok(at("p4") === other, "nobody moves anybody else");
  t.g("p0", "team", { who: "p4", to: 1 - other });
  ok(at("p4") === 1 - other && sizes(t.view<V>("p0")) === "3,4", "but the host");
  t.g("p0", "config", { sides: 3 });
  ok(sizes(t.view<V>("p0")) === "2,2,3", "three teams");
  t.g("p0", "config", { sides: 4 });
  ok(sizes(t.view<V>("p0")) === "2,2,3", "and never one of one person");
  t.act("p6", { a: "leave" });
  ok(sizes(t.view<V>("p0")) === "2,2,2", "somebody leaves: level again");
  t.g("p0", "config", { sides: 2 });
  ok(sizes(t.view<V>("p0")) === "3,3", "back to two");
  t.g("p2", "teams");
  const before = JSON.stringify(t.view<V>("p0").ng!.teams);
  ok(before === JSON.stringify(t.view<V>("p2").ng!.teams), "only the host deals them again");
  for (let i = 0; i < 6 && JSON.stringify(t.view<V>("p0").ng!.teams) === before; i++) t.g("p0", "teams");
  ok(JSON.stringify(t.view<V>("p0").ng!.teams) !== before && sizes(t.view<V>("p0")) === "3,3", "and they come out different");

  // ---- the original, on the big screen, and how much of it
  t.g("p0", "start", { tv: true });
  v = t.view<V>("p1");
  const act = () => t.view<V>("p0").ng!.act!;
  ok(v.phase === "brief" && v.mode === "classic" && !!v.film && v.film.to === null, "it begins with the original, on the big screen");
  ok(act().casts.length === 2 && act().casts.every((c, k) => c.length === act().parts.length && c.every((p) => v.ng!.teams[k].includes(p!)) && new Set(c).size === c.length), "each team has the same parts, one each");
  ok(act().parts.length >= 2 && act().parts.length <= 3 && v.cue === null && v.me === null, "as many as the team has people for; no cards, no steps");
  ok((clipRuns(v.classic!.clips![0]) ?? 999) <= 180 && v.film!.from === 0, "an original short enough to learn, from where the scene starts");
  t.advance(2_000);
  t.g("p1", "film", { do: "here" });
  ok(!!t.view<V>("p0").film && act().to === null, "two seconds aren't a scene");
  t.advance(30_000);
  t.eng.d.game && t.g("p4", "film", { do: "here" });
  v = t.view<V>("p0");
  ok(!v.film && act().to === 32 && v.phase === "brief" && v.endsAt - clock === 120_000, "就演到这里: anybody says so, the scene ends there, and there are two minutes to go over it");
  t.g("p2", "film", { do: "open" });
  ok(t.view<V>("p0").film!.to === 32, "once more, as far as that");
  t.g("p2", "film", { do: "close" });
  t.g("p2", "film", { do: "whole" });
  t.g("p2", "film", { do: "open" });
  ok(t.view<V>("p0").film!.to === null, "or all of it, to choose again");
  // (all of it, and nobody says stop)
  t.eng.screenAct("tv-1", { x: "film", n: 0, is: "over" });
  t.eng.flush();
  ok(!t.view<V>("p0").film && act().to === clipRuns(v.classic!.clips![0]), "played to the end: the whole scene is theirs to do");
  t.g("p2", "film", { do: "whole" });
  t.g("p2", "film", { do: "open" });
  t.advance(20_000);
  t.g("p2", "film", { do: "here" });
  ok(act().to === 20, "and it's shorter now");

  // ---- parts, and ready
  const teams = v.ng!.teams;
  const [one, two] = act().order;
  const [a0, a1] = act().casts[one] as string[];
  t.g(a0, "part", { to: 1 });
  ok(act().casts[one][1] === a0 && act().casts[one][0] === a1, "two of them swap parts");
  ok(t.view<V>("p0").cast.map((c) => c.pid).join() === act().casts[one].join(), "and so they do on the stage");
  const row = [...act().casts[two]] as string[];
  t.g("p0", "spin", { team: two });
  const turned = act().casts[two];
  ok(turned.length === row.length && turned.join() !== row.join() && new Set(turned).size === row.length && turned.every((p) => teams[two].includes(p!)), "or the host has a team's parts go round");
  t.g(teams[two][0], "ready");
  t.g(teams[two][1], "ready");
  ok(act().ready.join() === String(two) && t.view<V>("p0").phase === "brief", "one of a team speaks for it");
  t.g(teams[one][2], "ready");
  v = t.view<V>("p0");
  ok(v.phase === "act" && act().stage === "wait" && act().turn === 0 && v.cue === null, "both ready: the first team gets into place");

  // ---- the clock, and NG
  const judges = teams[two];
  const actor = teams[one][0];
  ok(act().judges.slice().sort().join() === judges.slice().sort().join() && act().need === 2, "the other team are the judges, and it takes two of the three");
  t.g(judges.find((p) => p !== "p0")!, "roll");
  ok(act().stage === "wait", "a judge doesn't start them");
  t.g(actor, "roll");
  ok(act().stage === "count" && act().from === clock + 3_000, "三，二，一");
  t.advance(3_000);
  ok(act().stage === "run" && act().take === 1, "开拍");
  const from = act().from;
  t.advance(4_000);
  t.g(actor, "ng");
  t.g(teams[one][1], "ng");
  ok(act().stage === "run" && !act().calls.length, "they can't stop themselves");
  t.g(judges[0], "ng");
  ok(act().stage === "run" && act().calls.length === 1, "one judge isn't enough");
  t.advance(5_100);
  t.g(judges[1], "ng");
  ok(act().stage === "run" && act().calls.length === 1 && act().calls[0].pid === judges[1], "and a call from five seconds ago is forgotten");
  t.advance(1_000);
  t.g(judges[2], "ng");
  ok(act().stage === "ng" && act().ngs === 1 && act().why === null && act().from === from, "two together: NG, and the clock goes on");
  t.g(actor, "why", { k: 0 });
  ok(act().why === null, "it isn't for them to say what for");
  t.g(judges[1], "why", { k: 0 });
  t.g(judges[2], "why", { k: 3 });
  ok(act().why === 0, "the first judge to say what for");
  t.g(judges[0], "ng");
  t.g(judges[1], "ng");
  ok(act().stage === "ng" && act().ngs === 1, "nobody is stopped twice at once");
  t.advance(3_200);
  ok(act().stage === "run" && act().take === 2 && act().why === 0 && act().at === clock, "from the top: the second take");

  // ---- they say that's it
  t.advance(10_000);
  t.g(judges[0] === "p0" ? judges[1] : judges[0], "done");
  ok(act().stage === "run", "a judge can't say they're done");
  t.g(actor, "done");
  ok(act().stage === "check" && act().done === clock, "演完了: anything wrong with it?");
  t.g(judges[0], "ok");
  t.g(judges[1], "ng");
  t.g(judges[0], "ng");
  ok(act().stage === "ng" && act().ngs === 2 && !act().oks.length, "there was: back to the top");
  t.advance(3_200);
  t.advance(9_000);
  const end = clock;
  t.g(actor, "done");
  t.advance(2_000);
  t.g(judges[0], "ok");
  ok(act().stage === "check", "one says it's fine");
  t.g(judges[2], "ok");
  ok(act().stage === "out" && act().rows.length === 1 && act().rows[0].ms === end - from && act().rows[0].takes === 3 && act().rows[0].whys.length === 2, "two do: the time is when they said they were done, NGs and all");

  // ---- the other team: three NGs and no more
  t.advance(5_000);
  ok(act().stage === "wait" && act().turn === 1 && act().take === 1 && act().ngs === 0 && t.view<V>("p0").cast.every((c) => teams[two].includes(c.pid)), "the next team is on");
  t.g(teams[two][1], "roll");
  t.advance(3_000);
  for (let i = 0; i < 3; i++) {
    t.advance(20_000);
    for (const p of teams[one]) t.g(p, "ng");
    ok(act().stage === "ng" && act().ngs === i + 1, `NG ${i + 1}`);
    t.advance(3_200);
  }
  t.advance(2_000);
  for (const p of teams[one]) t.g(p, "ng");
  ok(act().stage === "run" && act().take === 4, "the fourth take counts, whatever they do");
  t.g(teams[two][0], "done");
  ok(act().stage === "out" && act().rows[1].takes === 4, "so nobody is asked about it");
  t.advance(5_000);

  // ---- the board
  v = t.view<V>("p0");
  const r = v.result!;
  ok(v.phase === "reveal" && r.ng!.win === one && r.ng!.rows.map((x) => x.team).join() === `${one},${two}` && v.ng!.act === null, "the quickest first");
  ok(teams[one].every((p) => r.best.includes(p) && v.scores[p] === 3 && v.awards[p] === 1) && teams[two].every((p) => r.losers.includes(p) && v.scores[p] === 1), "three points and a trophy each for the winners, one for finishing; the slowest pay");
  ok(v.cast.every((c) => teams[one].includes(c.pid)), "the winners take the bow");
  t.advance(STAMP_AFTER + 100);
  const pen = t.pens().pop();
  ok(!!pen && pen.who.slice().sort().join() === teams[two].slice().sort().join(), "the stamp is theirs");
  t.g("p0", "film", { do: "open" });
  ok(t.view<V>("p0").film!.to === 20, "and how the original did it, as far as the scene went");
  t.g("p0", "film", { do: "close" });

  // ---- the next act: the other team goes first, and another scene
  const first = v.classic!.id;
  t.g("p0", "next");
  v = t.view<V>("p0");
  ok(v.phase === "brief" && !v.film && v.classic!.id !== first && act().order[0] === two && JSON.stringify(v.ng!.teams) === JSON.stringify(teams), "next: the same teams, another scene, the other team first");
  t.g("p0", "go");
  const acts = () => t.eng.d.game!.s as { acts: { ng?: unknown; cast: unknown[] }[] };
  ok(acts().acts.length === 1 && !!acts().acts[0].ng && acts().acts[0].cast.length === 2 * act().casts[0].length, "the night's log has everybody who was on");

  // giving up, and time running out
  t.g("p0", "roll");
  t.advance(3_000);
  t.g("p0", "cut");
  ok(act().stage === "out" && act().rows[0].out === true, "they can give up");
  t.advance(5_000);
  t.g("p0", "roll");
  t.advance(3_000);
  t.advance(300_000);
  ok(act().stage === "out" && act().rows[1].out === true, "and five minutes is all there is");
  t.advance(5_000);
  v = t.view<V>("p0");
  ok(v.phase === "reveal" && v.result!.ng!.win === null && v.result!.losers.length === 6 && !v.result!.best.length, "nobody finished: everybody pays");
  ok(/没拍完|正片/.test(frontPage(storyOf(v)!, (p) => p)!.head.zh), "and that makes the front page too");

  // ---- the night: the credits, the papers, and an award for the whole team
  t.advance(STAMP_AFTER + 100);
  t.g("p0", "next");
  t.g("p0", "go");
  for (const _ of [0, 1]) {
    t.g("p0", "roll");
    t.advance(3_000 + (_ ? 9_000 : 20_000));
    t.g("p0", "done");
    t.advance(6_000);
    t.advance(5_000);
  }
  v = t.view<V>("p0");
  ok(v.phase === "reveal" && v.result!.ng!.rows.every((x) => !x.whys.length && x.takes === 1), "nobody was stopped once");
  const best = v.result!.ng!.win!;
  const page = frontPage(storyOf(v)!, (p) => p)!;
  ok(!/[{}]/.test(page.head.zh + page.head.en + page.quote.zh + page.quote.en) && teams[best].includes(page.pid), "the front page is the winners', every word filled in");
  t.advance(STAMP_AFTER + 100);
  t.g("p0", "next");
  v = t.view<V>("p0");
  ok(v.phase === "end" && v.acts!.length === 3, "three acts, and the curtain call");
  ok(JSON.stringify(frontPage(storyOfAct(v.acts![2], 2), (p) => p)) === JSON.stringify(page), "the same front page out of the night's file");
  const prizes = nightAwards(v, t.ids.filter((p) => p !== "p6"));
  const crew = prizes.find((x) => x.key === "crew");
  const wins = teams.map((_, k) => v.acts!.filter((x) => x.ng!.win === k).length);
  ok(wins[0] === wins[1] ? !crew : crew?.winners.slice().sort().join() === teams[wins[0] > wins[1] ? 0 : 1].slice().sort().join(), `黄金剧组 is the team with more wins (${wins}), if there is one`);
  ok(!prizes.some((x) => x.key === "best"), "and nobody is best actor for a race");
  ok(Object.keys(tonightsParts(v)).length === 6, "everybody comes to the curtain call as what they played");
});

test("drama: 不 NG 挑战's front pages: every headline fits what happened, in both languages", () => {
  const row = (team: number, ms: number, ngs: number, out = false) => ({ team, ms, takes: ngs + 1, ...(out ? { out: true } : {}), whys: Array.from({ length: ngs }, () => null) });
  const teams = [["a", "b"], ["c", "d"], ["e", "f"]];
  const cast = [{ pid: "a", role: { zh: "白素贞", en: "Bai Suzhen" } }, { pid: "b", role: { zh: "许仙", en: "Xu Xian" } }];
  const seen = new Set<string>();
  for (let no = 0; no < 24; no++)
    for (const ng of [
      { rows: [row(0, 48_300, 1), row(1, 72_400, 3)], teams, win: 0 },
      { rows: [row(0, 48_300, 1), row(1, 72_400, 0)], teams, win: 0 },
      { rows: [row(0, 48_300, 2)], teams, win: 0 },
      { rows: [row(0, 61_000, 2), row(1, 300_000, 1, true)], teams, win: 0 },
      { rows: [row(0, 9_000, 0), row(1, 12_000, 1), row(2, 80_000, 2)], teams, win: 0 },
      { rows: [row(0, 300_000, 0, true), row(1, 300_000, 3, true)], teams, win: null },
    ]) {
      const f = frontPage({ no, mode: "classic", cast, culprit: null, caught: false, best: ng.win === null ? [] : ["a", "b"], stars: {}, ng }, (p) => p.toUpperCase())!;
      const all = [f.head, f.quote, f.caption, f.critic].flatMap((x) => [x.zh, x.en]).join("|");
      ok(!/[{}]|undefined|NaN/.test(all), `nothing left to fill in: ${all}`);
      ok(!/ 0 次|第 1 条|^0 Cuts|Take 1\b/.test(`${f.head.zh}|${f.head.en}`), `and it's true: ${f.head.zh} / ${f.head.en}`);
      ok(/^[A-Z0-9“]/.test(f.head.en) && f.stars === 0, `an English headline starts like one: ${f.head.en}`);
      seen.add(f.head.zh.replace(/[\d.]+/g, ""));
    }
  ok(seen.size >= 8, "all of them come round");
});

test("drama: 不 NG 挑战, when people come and go, and on one phone", () => {
  type V = V<"drama">;
  const open = (n: number) => {
    const t = setup(n);
    t.act("p0", { a: "start", game: "drama" });
    t.g("p0", "config", { mode: "classic", way: "ng", sides: 2 });
    t.g("p0", "start");
    return { t, act: () => t.view<V>("p0").ng!.act!, teams: t.view<V>("p0").ng!.teams };
  };
  {
    // someone with a part goes home in the middle of it: whoever was helping from the side takes it
    const { t, act, teams } = open(9);
    const k = act().order[0];
    const team = teams[k];
    t.g("p0", "go");
    t.g("p0", "roll");
    t.advance(3_000);
    const spare = team.filter((p) => !act().casts[k].includes(p));
    const gone = act().casts[k].find((p) => p !== "p0")!;
    t.act(gone, { a: "leave" });
    ok(!act().casts[k].includes(gone) && (spare.length ? act().casts[k].some((p) => spare.includes(p!)) : act().casts[k].includes(null)), "the part goes to whoever was free, or nobody");
    ok(act().stage === "run" && t.view<V>("p0").cast.every((c) => c.pid !== gone), "and on it goes");
    // a judge leaves, and the ones who have called it are enough
    const judges = act().judges;
    const need = act().need;
    for (const p of judges.slice(0, need - 1)) t.g(p, "ng");
    ok(act().stage === "run", "one short");
    for (const p of judges.slice(need - 1).filter((p) => p !== "p0")) if (act().stage === "run") t.act(p, { a: "leave" });
    ok(act().stage === "ng", "fewer judges: it's enough now");
  }
  {
    // the whole team goes
    const { t, act, teams } = open(4);
    t.g("p0", "go");
    const k = act().order[0];
    const others = act().order[1];
    const [stay, go] = teams[k].includes("p0") ? [k, others] : [others, k];
    if (go === k) {
      for (const p of teams[go]) t.act(p, { a: "leave" });
      ok(t.view<V>("p0").phase === "act" && act().turn === 1 && t.view<V>("p0").cast.every((c) => teams[stay].includes(c.pid)), "the team that was on has gone home: the next one's go");
    } else {
      t.g("p0", "roll");
      t.advance(3_000);
      for (const p of teams[go]) t.act(p, { a: "leave" });
      t.advance(9_000);
      t.g("p0", "done");
      ok(act().stage === "out", "nobody left to judge: it counts as it is");
      t.advance(5_000);
      const v = t.view<V>("p0");
      ok(v.phase === "reveal" && v.result!.losers.length === 0 && v.result!.ng!.win === stay, "the only team there is wins, and nobody pays");
      ok(!v.next!.ok, "and there aren't enough for another");
    }
  }
  {
    // a phone that has gone dark isn't waited for
    const { t, act } = open(6);
    t.g("p0", "go");
    const judges = act().judges;
    ok(act().need === 2, "two of three");
    t.eng.setOnline(judges.find((p) => p !== "p0")!, false);
    t.eng.setOnline(judges.filter((p) => p !== "p0")[1], false);
    t.eng.flush();
    ok(act().need === 1, "one of one");
  }
  {
    // every size of team has a scene, in both sets, at both levels, and none comes back before it must
    for (const cset of ["zh", "en"] as const)
      for (const level of ["all", "spicy"] as const)
        for (const n of [4, 6, 8, 11]) {
          const t = setup(n);
          t.act("p0", { a: "start", game: "drama" });
          t.g("p0", "config", { mode: "classic", way: "ng", sides: 2, cset, level, total: 6 });
          const seen: string[] = [];
          for (let i = 0; i < 6; i++) {
            t.g("p0", i ? "skip" : "start");
            const v = t.view<V>("p0");
            const c = DRAMA_CLASSICS.find((x) => x.id === v.classic!.id)!;
            const k = v.ng!.act!.parts.length;
            ok(c.set === cset && (level === "spicy" || c.level === "all") && k >= 2 && k >= (c.min ?? c.roles.length) && k <= Math.floor(n / 2), `${c.id} suits ${n} in two teams`);
            seen.push(c.id);
          }
          ok(new Set(seen).size === 6, `six different ones (${cset}, ${level}, ${n})`);
        }
  }
  {
    // back to the ordinary way: the stars, as ever
    const { t } = open(5);
    t.g("p0", "go");
    t.g("p0", "skip");
    ok(t.view<V>("p0").phase === "brief" && t.view<V>("p0").ng!.act!.stage === "wait", "another scene, in the middle of one");
    const u = setup(5);
    u.act("p0", { a: "start", game: "drama" });
    u.g("p0", "config", { mode: "classic" });
    u.g("p0", "start");
    const v = u.view<V>("p0");
    ok(v.way === "stars" && v.ng === null && v.phase === "brief" && !v.film, "名场面 for stars is as it was");
    u.g("p0", "go");
    ok(u.view<V>("p0").cue?.kind === "beat", "with its steps");
  }
});

test("drama: scenes written at the table and from the public library", () => {
  type V = V<"drama">;
  const t = setup(5);
  t.act("p0", { a: "start", game: "drama" });
  const draft = {
    title: "冰箱里的蛋糕",
    setup: "生日蛋糕被人从冰箱里偷吃了一半。",
    kind: "family",
    roles: [{ name: "寿星", brief: "今天过生日" }, { name: "室友", alibi: "你昨晚确实开过冰箱，拿的是啤酒" }, { name: "男朋友" }],
    culprit: "偷吃蛋糕的人",
    culpritCard: "蛋糕是你吃的，奶油还在你袖子上。",
  };
  t.g("p3", "write", { scene: draft });
  t.g("p3", "write", { scene: { ...draft, title: "" } });
  t.g("p4", "write", { scene: { ...draft, roles: [{ name: "只有一个人" }] } });
  let v = t.view<V>("p1");
  ok(v.mine.length === 1 && v.mine[0].by === "p3" && v.mine[0].title.zh === "冰箱里的蛋糕" && !v.mine[0].played, "a written scene joins the table; one without a title, or with one role, doesn't");
  ok(!JSON.stringify(v).includes("奶油"), "nobody sees a written scene's cards before it's played");
  t.g("p1", "unwrite", { id: v.mine[0].id });
  ok(t.view<V>("p1").mine.length === 1, "only its writer or the host takes a scene back");
  // the host's phone brings two scenes from the public library (one broken)
  t.g("p0", "lib", { scenes: [{ id: 7, name: "小雨", scene: { ...draft, title: "Library cake", setup: "Someone ate half the cake.", roles: [{ name: "A" }, { name: "B" }], culprit: "The cake thief", culpritCard: "You ate it." } }, { id: 8, scene: {} }] });
  t.g("p2", "lib", { scenes: [{ id: 9, name: "x", scene: draft }] });
  ok(t.view<V>("p0").lib === 1, "the library's scene is in (the broken one and a guest's aren't)");
  t.g("p0", "start");
  v = t.view<V>("p0");
  const s = t.eng.d.game!.s as { cast: string[]; culprit: string; scene: number | null };
  ok(v.scene?.title.zh === "冰箱里的蛋糕" && s.scene === null, "the scene written here is played first");
  ok(s.cast.includes("p3"), "its writer is on stage, so they never guess their own story");
  ok(v.credit?.pid === "p3", "the playbill credits the writer");
  ok(v.scene?.ask.zh === "谁是「偷吃蛋糕的人」？", "no question given: it comes from the culprit's name");
  const blank = s.cast.find((c) => c !== s.culprit && v.cast.find((x) => x.pid === c)?.role.zh === "男朋友");
  if (blank) ok(!!t.view<V>(blank).me?.secret.zh, "a role left blank gets a generic secret");
  for (const c of s.cast) t.g(c, "ready");
  t.advance(t.view<V>("p0").actMs / 2 + 1000);
  ok(!!t.view<V>("p0").twist?.zh, "no twist given: a generic one lands");
  ok(t.view<V>("p0").mine[0].played, "the written scene is marked played");
  t.g("p3", "unwrite", { id: t.view<V>("p0").mine[0].id });
  ok(t.view<V>("p0").mine.length === 1, "a played scene can't be taken back");
  // the rest of the night: the library's scene comes up among the built-in ones
  let seen = false;
  // (a 新手 table plays every scene that has lines first, and since Dec 22 that's all of them it may play)
  for (let r = 0; r < 90 && !seen; r++) {
    t.g("p0", "skip");
    seen = t.view<V>("p0").scene?.title.en === "Library cake";
  }
  ok(seen && t.view<V>("p0").credit?.name === "小雨", "the library's scene comes up, credited to its writer");
});

test("drama: 辣 (Steve on Dec 2: \"微辣一点感觉都没有\"): a spicy table gets the spicy ones first in every mode", () => {
  type V = V<"drama">;
  // the acting duel: two spicy styles
  const t = setup(4);
  t.act("p0", { a: "start", game: "drama" });
  t.g("p0", "config", { mode: "pk", level: "spicy" });
  t.g("p0", "start");
  const s = t.eng.d.game!.s as { cast: string[]; pk: { styles: Record<string, number> } };
  ok(s.cast.every((c) => DRAMA_STYLES[s.pk.styles[c]].level === "spicy"), "a spicy duel deals spicy styles only");
  // a scene: the hottest ones (Dec 2) first, at the table's difficulty
  for (const diff of ["easy", "hard"] as const) {
    const w = setup(4);
    w.act("p0", { a: "start", game: "drama" });
    w.g("p0", "config", { level: "spicy", diff });
    w.g("p0", "start");
    const sc = DRAMA_SCENES[(w.eng.d.game!.s as { scene: number }).scene];
    ok(sc.level === "spicy" && sc.diff === diff && DRAMA_HOT.some((x) => x.id === sc.id), `${diff}: the first scene at a 辣 table is one of the new hot ones (${sc.id})`);
  }
  // a reading and a famous scene: a spicy one while the set has one not played yet
  for (const mode of ["read", "classic"] as const) {
    for (const set of ["zh", "en", "both"] as const) {
      if (mode === "classic" && set === "both") continue;
      const u = setup(4);
      u.act("p0", { a: "start", game: "drama" });
      u.g("p0", "config", { mode, level: "spicy", ...(mode === "read" ? { rset: set } : { cset: set }) });
      u.g("p0", "start");
      const st = u.eng.d.game!.s as { read: number | null; classic: number | null };
      const got = mode === "read" ? DRAMA_READINGS[st.read!] : DRAMA_CLASSICS[st.classic!];
      const hot = mode === "read" ? DRAMA_READINGS.some((x) => x.set === set && x.level === "spicy") : DRAMA_CLASSICS.some((x) => x.set === set && x.level === "spicy");
      ok(!!got && got.set === set && (got.level === "spicy" || !hot), `${mode} ${set}: ${hot ? "a spicy one first" : "no spicy one yet, so an all-ages one"}`);
      ok(u.view<V>("p0").level === "spicy", `${mode} ${set}: the table stays spicy`);
    }
  }
});

test("drama: every acting style explains itself, in Chinese and in English, each written for its own audience", () => {
  type V = V<"drama">;
  const cjk = /[一-鿿]/;
  ok(DRAMA_STYLES.filter((x) => x.level === "all").length >= 2 && DRAMA_STYLES.some((x) => x.level === "spicy"), "styles for an all-ages table and for a spicy one");
  ok(new Set(DRAMA_STYLES.map((x) => x.s.zh)).size === DRAMA_STYLES.length && new Set(DRAMA_STYLES.map((x) => x.s.en)).size === DRAMA_STYLES.length, "no two styles share a name");
  for (const st of DRAMA_STYLES) {
    const name = st.s.zh;
    ok(!!st.how.zh && !!st.how.en && !!st.demo.zh && !!st.demo.en && !!st.see.zh && !!st.see.en, `${name}: what to do, an example and a search, in both languages`);
    ok(cjk.test(st.how.zh) && cjk.test(st.demo.zh) && !cjk.test(st.how.en + st.demo.en + st.see.en), `${name}: the Chinese is Chinese and the English is English`);
    ok(st.demo.zh.includes("下雨") && /rain/i.test(st.demo.en), `${name}: its example says the everyday sentence`);
    ok(pkStyle(st.s) === st, `${name}: found by its name`);
    ok(pkSeeUrl("zh", st.see.zh).startsWith("https://search.bilibili.com/all?keyword=") && pkSeeUrl("en", st.see.en).startsWith("https://www.youtube.com/results?search_query="), `${name}: its videos are a search, not one address that can go dead`);
  }
  // in a duel, each card and the cast list name a style from that list: the phone finds its example by the name
  const t = setup(4);
  t.act("p0", { a: "start", game: "drama" });
  t.g("p0", "config", { mode: "pk", level: "spicy" });
  t.g("p0", "start");
  const s = t.eng.d.game!.s as { cast: string[] };
  ok(s.cast.length === 2 && s.cast.every((c) => !!pkStyle(t.view<V>(c).me?.secret)), "each actor's card names a style with an example");
  ok(t.view<V>("p0").cast.every((c) => !!pkStyle(c.role)), "and so does the cast list the audience reads");
  ok(pkStyle(null) === undefined && pkStyle({ zh: "没有这个演法", en: "No such style" }) === undefined, "a name nobody knows has no example (the card falls back to the plain line)");
});

test("drama: every built-in scene in both languages, and an evening of hard scenes for a table of three or four", () => {
  type V = V<"drama">;
  const cjk = /[㐀-鿿]/;
  ok(new Set(DRAMA_SCENES.map((s) => s.id)).size === DRAMA_SCENES.length, "no two scenes share an id");
  const bad = DRAMA_SCENES.filter((s) => {
    // a monologue: one role (no secret of its own) and three secrets to choose from; a big scene
    // can play with fewer, never with fewer than two
    const solo = s.roles.length === 1;
    const texts = [s.title, s.setup, s.culprit, s.culpritCard, s.ask, s.twist, ...s.roles.flatMap((r) => (solo ? [r.name, r.brief] : [r.name, r.brief, r.alibi])), ...(s.secrets ?? [])];
    const shape = solo ? s.secrets?.length === 3 && s.min === undefined : !s.secrets && s.roles.length <= DRAMA_MAX_CAST && (s.min === undefined || (s.min >= 2 && s.min < s.roles.length));
    return !shape || !texts.every((x) => cjk.test(x.zh) && !!x.en && !cjk.test(x.en));
  });
  ok(!bad.length, `every scene has one to eight roles (a monologue three secrets) and every line in Chinese and in English (${bad.map((s) => s.id).join(", ")})`);
  // three or four at the table put two on stage: on hard, scenes written for two, an evening's worth
  const two = DRAMA_SCENES.filter((s) => s.diff === "hard" && s.roles.length === 2);
  ok(two.filter((s) => s.level === "all").length >= 10 && two.length >= 16, "ten all-ages hard scenes for two actors, sixteen for a spicy table");
  const t = setup(4);
  t.act("p0", { a: "start", game: "drama" });
  t.g("p0", "config", { diff: "hard" });
  t.g("p0", "start");
  const seen = new Set<string>();
  for (let i = 0; i < 10; i++) {
    const v = t.view<V>("p0");
    const sc = DRAMA_SCENES.find((x) => x.id === v.scene?.id);
    ok(v.phase === "brief" && v.cast.length === 2 && sc?.diff === "hard" && sc.level === "all" && sc.roles.length === 2, `four at the table, scene ${i + 1}: hard, all ages, written for two`);
    if (sc) seen.add(sc.id);
    t.g("p0", "skip");
  }
  ok(seen.size === 10, "ten different scenes before one comes round again");
});

test("drama: how to act a scene: every guide fits its scene, in Chinese and in English", () => {
  const cjk = /[㐀-鿿]/;
  const both = (x: { zh: string; en: string }) => cjk.test(x.zh) && !!x.en && !cjk.test(x.en);
  const bad: string[] = [];
  for (const [id, gd] of Object.entries(DRAMA_GUIDES)) {
    const sc = DRAMA_SCENES.find((s) => s.id === id);
    if (!sc) {
      bad.push(`${id}: no such scene`);
      continue;
    }
    if (gd.roles.length !== sc.roles.length) bad.push(`${id}: ${gd.roles.length} role guides for ${sc.roles.length} roles`);
    if (gd.beats.length < 3 || gd.beats.length > 5) bad.push(`${id}: ${gd.beats.length} steps`);
    if (![...gd.beats, ...gd.roles.flatMap((r) => [r.play, r.first])].every(both)) bad.push(`${id}: a line missing or in the wrong language`);
  }
  ok(!bad.length, `every guide matches its scene (${bad.join("; ")})`);
  // every built-in scene has one (a new scene comes with its guide)
  const missing = DRAMA_SCENES.filter((s) => !DRAMA_GUIDES[s.id]).map((s) => s.id);
  ok(!missing.length, `every built-in scene has a guide (${missing.join(", ")})`);
  ok(DRAMA_GENERIC_BEATS.length >= 3 && DRAMA_TIPS.length === 5 && [...DRAMA_GENERIC_BEATS, ...DRAMA_TIPS].every(both), "any other scene still has steps to follow, and a first-timer has five tips");
  // the card and the cast list ask for a role's guide by the role's name
  const sc = DRAMA_SCENES.find((s) => s.id === "family-new-year-dumplings")!;
  ok(dramaRoleGuide(sc.id, sc.roles[1].name) === DRAMA_GUIDES[sc.id].roles[1], "a role's guide is found by its name");
  ok(dramaRoleGuide(sc.id, { zh: "没有这个角色", en: "Nobody" }) === undefined && dramaRoleGuide("w1", sc.roles[0].name) === undefined, "a role that isn't there, or a scene a player wrote, has none");
});

test("drama: who acts: each player says on stage or watching, and the scene fits however many go up", () => {
  type V = V<"drama">;
  const t = setup(10);
  t.act("p0", { a: "start", game: "drama" });
  t.g("p0", "config", { total: 20 });
  const st = () => t.eng.d.game!.s as { cast: string[]; culprit: string; order: number[]; scene: number | null };
  let v = t.view<V>("p4");
  ok(v.next?.ok && v.next.auto && v.next.lo === 2 && v.next.hi === dramaCastSize(10), "nobody has said: two to six of them go up");
  t.g("p1", "want", { want: "act" });
  t.g("p2", "want", { who: "p3", want: "watch" });
  ok(t.view<V>("p4").want?.p1 === "act" && !t.view<V>("p4").want?.p3, "I say for myself; a guest can't say for someone else");
  t.g("p0", "want", { who: "p3", want: "watch" });
  ok(t.view<V>("p4").want?.p3 === "watch", "the host can (the one phone says for everyone)");
  v = t.view<V>("p4");
  ok(v.next?.ok && !v.next.auto && v.next.lo === 1 && v.next.hi === 1, "one volunteer: one goes up");

  // one volunteer: a monologue, and the audience picks the real secret out of three
  t.g("p0", "start");
  v = t.view<V>("p4");
  const sc = DRAMA_SCENES[st().scene!];
  ok(v.phase === "brief" && v.cast.length === 1 && v.cast[0].pid === "p1" && sc.roles.length === 1, "the volunteer, alone on stage");
  ok(v.options?.length === 3 && v.options.some((o) => o.zh === sc.secrets![0].zh), "everyone sees the three secrets");
  ok(t.view<V>("p1").me?.secret.zh === sc.culpritCard.zh && !t.view<V>("p1").me?.culprit, "the actor's card is the real secret and what to do");
  ok(!JSON.stringify(v).includes(sc.culpritCard.zh), "nobody else sees which one it is");
  t.g("p1", "ready");
  ok(t.view<V>("p4").phase === "act" && t.view<V>("p4").actMs === 300_000, "a monologue runs five minutes too");
  t.advance(301_000);
  const answer = String(st().order.indexOf(0));
  const wrong = answer === "0" ? "1" : "0";
  const crowd = t.ids.filter((id) => id !== "p1");
  t.g("p4", "vote", { guess: "p1", stars: { p1: 4 } });
  ok(t.view<V>("p4").voted.length === 0, "a monologue's guess is one of the secrets");
  t.g("p1", "vote", { guess: answer, stars: {} });
  ok(t.view<V>("p4").voted.length === 0, "the actor doesn't vote");
  crowd.forEach((id, i) => t.g(id, "vote", { guess: i < 6 ? answer : wrong, stars: { p1: 4 } }));
  v = t.view<V>("p4");
  ok(v.phase === "reveal" && v.result!.answer === Number(answer) && v.result!.caught, "most found the secret: caught");
  ok(v.result!.right.length === 6 && v.result!.losers.join() === "p1" && !v.result!.best.length && !v.awards.p1, "six were right; the actor pays, and a monologue has no best actor to beat");

  // eight want to act: a scene for eight, and a longer one
  t.g("p1", "want", { want: "watch" });
  for (const id of ["p2", "p4", "p5", "p6", "p7", "p8", "p9", "p0"]) t.g(id, "want", { want: "act" });
  ok(t.view<V>("p4").next?.lo === 8, "eight volunteers: eight go up");
  t.advance(STAMP_AFTER + 100); // the stamp lands first
  t.g("p0", "next");
  v = t.view<V>("p4");
  const big = DRAMA_SCENES[st().scene!];
  const [lo, hi] = dramaSizes(big);
  ok(v.cast.length === 8 && lo <= 8 && hi >= 8 && st().cast.every((c) => t.view<V>("p4").want?.[c] === "act"), "all eight on stage, in a scene written for that many");
  for (const c of st().cast) t.g(c, "ready");
  // (a scene in the actors' own words; one with lines gets time for every turn, up to a few minutes more)
  ok(t.view<V>("p4").actMs === (dramaCuePlan({ mode: "show", cast: 8, script: !!DRAMA_SCRIPTS[big.id] }).kind === "line" ? 32 * DRAMA_TURN_MS + DRAMA_FREE_MS : 420_000), "eight actors: time for all of them");
  t.g("p0", "cut");
  ok(!t.view<V>("p4").peer, "two still watch: they vote");
  // nine volunteers: eight go up, whoever has acted least
  t.g("p3", "want", { want: "act" });
  t.g("p0", "reveal");
  for (const id of ["p1", "p3"]) t.g(id, "vote", { guess: st().cast[0], stars: Object.fromEntries(st().cast.map((c) => [c, 3])) });
  t.advance(STAMP_AFTER + 100);
  t.g("p0", "next");
  ok(st().cast.length === 8 && st().cast.includes("p3"), "nine want to act: eight go up, and the one who hasn't yet is among them");
  // everyone would rather watch: nobody can go on
  for (const id of t.ids) t.g(id, "want", { want: "watch" });
  t.g("p0", "skip");
  ok(!t.view<V>("p4").next?.ok && st().cast.includes("p3"), "everyone only watching: no new scene");
  for (const id of t.ids) t.g(id, "want", { want: null });
  ok(t.view<V>("p4").next?.auto && !Object.keys(t.view<V>("p4").want ?? {}).length, "and back to anyone");
});

test("drama: nobody watching: the actors vote on each other, never on themselves", () => {
  type V = V<"drama">;
  const t = setup(3);
  t.act("p0", { a: "start", game: "drama" });
  for (const id of t.ids) t.g(id, "want", { want: "act" });
  t.g("p0", "start");
  const s = t.eng.d.game!.s as { cast: string[]; culprit: string };
  ok(s.cast.length === 3 && t.view<V>("p0").peer === true, "all three act: they'll vote on each other");
  for (const c of s.cast) t.g(c, "ready");
  t.g("p0", "cut");
  const innocents = s.cast.filter((c) => c !== s.culprit);
  const others = (me: string) => s.cast.filter((c) => c !== me);
  t.g(innocents[0], "vote", { guess: innocents[0], stars: Object.fromEntries(others(innocents[0]).map((c) => [c, 3])) });
  ok(t.view<V>("p0").voted.length === 0, "nobody suspects themselves");
  t.g(innocents[0], "vote", { guess: s.culprit, stars: { [s.culprit]: 3 } });
  ok(t.view<V>("p0").voted.length === 0, "stars for everyone else");
  t.g(innocents[0], "vote", { guess: s.culprit, stars: { [s.culprit]: 2, [innocents[1]]: 5, [innocents[0]]: 1 } });
  t.g(innocents[1], "vote", { guess: innocents[0], stars: { [s.culprit]: 2, [innocents[0]]: 4 } });
  t.g(s.culprit, "vote", { guess: innocents[0], stars: { [innocents[0]]: 4, [innocents[1]]: 5 } });
  const v = t.view<V>("p0");
  ok(v.phase === "reveal" && v.result!.counts[innocents[0]] === 2 && !v.result!.caught, "the culprit's own vote counts: an innocent takes the blame");
  ok(v.result!.stars[innocents[0]] === 4 && v.result!.stars[innocents[1]] === 5 && v.result!.stars[s.culprit] === 2, "my stars for myself don't count");
  ok(v.result!.losers.includes(innocents[1]) && !v.result!.losers.includes(innocents[0]) && v.scores[s.culprit] === 2 + 3, "the fooled one pays; the culprit isn't 'fooled' by their own vote, and walks off with three");
  ok(v.result!.right.join() === innocents[0] && v.result!.best.join() === innocents[1], "one guessed right; most stars wins");
});

test("drama: one person can start: monologues and readings, the room guesses out loud, the host reveals, nobody scores", () => {
  type V = V<"drama">;
  const t = setup(1);
  t.act("p0", { a: "start", game: "drama" });
  ok(t.view<V>("p0")?.id === "drama", "one person can open the game");
  // famous scenes and duels take two
  t.g("p0", "config", { mode: "classic" });
  ok(t.view<V>("p0").next?.ok === false, "no famous scene alone");
  t.g("p0", "config", { mode: "pk" });
  ok(t.view<V>("p0").next?.ok === false, "no duel alone");
  t.g("p0", "start");
  ok(t.view<V>("p0").phase === "setup", "the curtain stays down for them");

  // a scene: always a monologue
  t.g("p0", "config", { mode: "show", total: 2 });
  t.g("p0", "start");
  let v = t.view<V>("p0");
  ok(v.phase === "brief" && v.cast.length === 1 && v.cast[0].pid === "p0" && v.options?.length === 3, "alone on stage: a monologue with three secrets");
  ok(v.crowd === true && !v.peer, "nobody at the table can vote");
  t.g("p0", "ready");
  t.g("p0", "cut");
  v = t.view<V>("p0");
  ok(v.phase === "vote" && v.crowd === true, "the room's turn to guess, out loud");
  t.g("p0", "vote", { guess: "0", stars: {} });
  ok(t.view<V>("p0").voted.length === 0, "the actor can't vote on their own secret");
  t.g("p0", "reveal");
  v = t.view<V>("p0");
  const r = v.result!;
  ok(v.phase === "reveal" && r.quiet === true && typeof r.answer === "number" && r.answer >= 0 && r.answer < 3, "the host's tap reveals the real secret");
  ok(!Object.keys(r.counts).length && !Object.keys(r.stars).length && !r.best.length && !r.losers.length && !r.right.length && !Object.keys(r.gained).length, "no votes, no stars, no best actor, nobody pays");
  ok(!v.scores.p0 && !t.pens().length, "nobody scores, and no penalty");
  ok(r.cards.p0?.secret !== undefined, "the card turns over");

  // the next one runs out of time instead: the answer comes out anyway
  t.g("p0", "next");
  t.g("p0", "ready");
  t.g("p0", "cut");
  t.advance(50_000);
  v = t.view<V>("p0");
  ok(v.phase === "reveal" && v.result?.quiet === true && typeof v.result.answer === "number", "the clock reveals it too");
  t.g("p0", "next");
  ok(t.view<V>("p0").phase === "end" && !t.pens().length, "the curtain call: nobody's last, nobody pays");
  const early = t.view<V>("p0");
  ok(early.galaAt! - early.endsAt === GALA_NOW, "so the awards open almost at once");

  // a reading: nobody here to give stars, so it ends on the applause
  const u = setup(1);
  u.act("p0", { a: "start", game: "drama" });
  u.g("p0", "config", { mode: "read" });
  u.g("p0", "start");
  v = u.view<V>("p0");
  ok(v.phase === "brief" && v.cast.length === 1 && !!v.read && v.crowd === true, "one person reads");
  u.g("p0", "ready");
  u.g("p0", "cut");
  v = u.view<V>("p0");
  ok(v.phase === "reveal" && v.result?.quiet === true && !Object.keys(v.result.stars).length && !v.result.losers.length, "done reading: straight to the applause, no stars, nobody pays");
});

test("drama: two at the table: one acts a monologue, the other guesses", () => {
  type V = V<"drama">;
  const t = setup(2);
  t.act("p0", { a: "start", game: "drama" });
  ok(t.view<V>("p0").next?.ok === true && t.view<V>("p0").next?.hi === 1, "nobody has said: one goes up");
  for (const id of t.ids) t.g(id, "want", { want: "act" });
  ok(t.view<V>("p0").next?.lo === 1 && t.view<V>("p0").next?.hi === 1, "both want to act: still one at a time (two voting on each other would always catch the culprit)");
  t.g("p0", "start");
  let v = t.view<V>("p0");
  ok(v.cast.length === 1 && v.options?.length === 3 && !v.peer && !v.crowd, "a monologue, with someone to guess");
  const actor = v.cast[0].pid;
  const guesser = t.ids.find((x) => x !== actor)!;
  t.g(actor, "ready");
  t.g(actor, "cut");
  const s = t.eng.d.game!.s as { order: number[] };
  const answer = String(s.order.indexOf(0));
  t.g(guesser, "vote", { guess: answer, stars: { [actor]: 4 } });
  v = t.view<V>("p0");
  ok(v.phase === "reveal" && v.result!.caught && v.result!.right.join() === guesser && !v.result!.quiet && v.scores[guesser] === 1, "the guess counts as usual");
  // a scene written at the table waits for a third
  t.g("p1", "write", { scene: { title: { zh: "两个人的戏", en: "A two-hander" }, setup: { zh: "这是一个两个人演的戏，有一个坏人。", en: "A scene for two, one of them the culprit." }, culprit: { zh: "坏人", en: "The culprit" }, culpritCard: { zh: "你干的", en: "You did it" }, ask: { zh: "谁干的？", en: "Who did it?" }, roles: [{ name: { zh: "甲", en: "A" }, brief: { zh: "你是甲", en: "You're A" } }, { name: { zh: "乙", en: "B" }, brief: { zh: "你是乙", en: "You're B" } }] } });
  ok(t.view<V>("p0").next?.hi === 1, "two at the table: the written scene waits");
  // a duel and a famous scene take the two of them
  const u = setup(2);
  u.act("p0", { a: "start", game: "drama" });
  u.g("p0", "config", { mode: "pk" });
  ok(u.view<V>("p0").next?.ok === true && u.view<V>("p0").next?.hi === 2, "a duel for the two of them");
  u.g("p0", "config", { mode: "classic" });
  ok(u.view<V>("p0").next?.ok === true && u.view<V>("p0").next?.hi === 2, "a famous scene for the two of them");
  u.g("p0", "config", { mode: "pk" });
  u.g("p0", "start");
  v = u.view<V>("p0");
  ok(v.phase === "brief" && v.cast.length === 2 && v.peer === true && !v.crowd, "two on stage in a duel: they vote on each other, nobody shouts");
});

test("drama: between acts or at the curtain call, the host goes back to the setup to play it another way; the night's scores stay", () => {
  type V = V<"drama">;
  const t = setup(4);
  t.act("p0", { a: "start", game: "drama" });
  t.g("p0", "config", { mode: "show", total: 3 });
  t.g("p0", "start");
  const s = t.eng.d.game!.s as { cast: string[]; culprit: string | null; order: number[]; round: number; total: number; used: string[] };
  // the cast reads their cards, the host calls cut, everyone watching votes
  const play = () => {
    const actors = [...s.cast];
    for (const a of actors) t.g(a, "ready");
    t.g("p0", "cut");
    const guess = s.order.length ? String(s.order.indexOf(0)) : s.culprit;
    for (const w of t.ids.filter((id) => !actors.includes(id))) t.g(w, "vote", { guess, stars: Object.fromEntries(actors.map((a) => [a, 4])) });
  };
  play();
  let v = t.view<V>("p0");
  ok(v.phase === "reveal" && Object.keys(v.scores).length > 0, "the first act played, points on the board");
  const scores = JSON.stringify(v.scores);
  const played = s.used.length;
  t.advance(STAMP_AFTER + 100); // the act's stamp lands first
  t.g("p1", "setup");
  ok(t.view<V>("p0").phase === "reveal", "only the host goes back to the setup");
  t.g("p0", "setup");
  v = t.view<V>("p0");
  ok(v.phase === "setup" && v.round === 0 && v.total === 3 && v.mode === "show" && !v.result && !v.cast.length, "back to the setup, as the host left it");
  ok(JSON.stringify(v.scores) === scores && s.used.length === played, "the night's scores stay, and the scene played won't come back");
  t.g("p0", "config", { mode: "read" });
  t.g("p0", "start");
  v = t.view<V>("p0");
  ok(v.phase === "brief" && v.mode === "read" && v.round === 1 && v.total === 3, "a reading this time, three acts again");
  t.g("p0", "setup");
  ok(t.view<V>("p0").phase === "brief", "not while an act is on");
  play();
  ok(t.view<V>("p0").phase === "reveal", "read, and starred");
  s.round = s.total;
  t.advance(STAMP_AFTER + 100);
  t.g("p0", "next");
  ok(t.view<V>("p0").phase === "end", "the curtain call");
  t.advance(3_100);
  t.g("p0", "more");
  ok(t.view<V>("p0").phase === "brief" && t.view<V>("p0").total === 6, "three more acts");
  play();
  t.advance(STAMP_AFTER + 100);
  t.g("p0", "setup");
  v = t.view<V>("p0");
  ok(v.phase === "setup" && v.total === 3, "back to the setup: the acts count from the three picked, not the three more");
  t.g("p0", "start");
  play();
  s.round = s.total;
  t.advance(STAMP_AFTER + 100);
  t.g("p0", "next");
  t.advance(3_100);
  t.g("p0", "setup");
  ok(t.view<V>("p0").phase === "setup", "and straight from the curtain call");
});

test("drama: the act's stamp is the game's own: the host waits for it, and it never lands on the next act", () => {
  type V = V<"drama">;
  const t = setup(5);
  t.act("p0", { a: "start", game: "drama" });
  t.g("p0", "want", { want: "watch" });
  t.g("p0", "config", { mode: "show", total: 2 });
  t.g("p0", "start");
  const s = t.eng.d.game!.s as { cast: string[]; culprit: string | null; order: number[]; round: number; total: number };
  // everyone watching picks wrong, so they pay
  const play = () => {
    const actors = [...s.cast];
    for (const a of actors) t.g(a, "ready");
    t.g("p0", "cut");
    const wrong = s.order.length ? String((s.order.indexOf(0) + 1) % s.order.length) : actors.find((a) => a !== s.culprit)!;
    for (const w of t.ids.filter((id) => !actors.includes(id))) t.g(w, "vote", { guess: wrong, stars: Object.fromEntries(actors.map((a) => [a, 3])) });
  };
  play();
  let v = t.view<V>("p0");
  ok(v.phase === "reveal" && v.result!.losers.length > 0 && v.stampAt! > 0, "the reveal: someone pays, and the stamp is on its way");
  const before = t.pens().length;
  t.g("p0", "next");
  t.g("p0", "setup");
  ok(t.view<V>("p0").phase === "reveal" && t.pens().length === before, "too soon: the host's next and 换个玩法 wait for the stamp");
  t.advance(STAMP_AFTER + 100);
  ok(t.pens().length === before + 1 && !t.view<V>("p0").stampAt, "the stamp lands on the reveal it belongs to");
  t.g("p0", "next");
  ok(t.view<V>("p0").phase === "brief" && t.pens().length === before + 1, "then the next act, with nothing left to land on it");
  play();
  t.advance(STAMP_AFTER + 100);
  t.g("p0", "next");
  v = t.view<V>("p0");
  ok(v.phase === "end" && v.stampAt! > 0, "the curtain call: last place's stamp is on its way");
  ok(v.galaAt! - v.endsAt === GALA_AFTER_PAY, "and the awards wait until it has been seen");
  const atEnd = t.pens().length;
  t.g("p0", "more");
  ok(t.view<V>("p0").phase === "end", "three more acts wait for it too");
  t.advance(3_100);
  ok(t.pens().length === atEnd + 1 && t.pens()[atEnd].kind === "two", "last place pays at the curtain call");
  t.g("p0", "more");
  ok(t.view<V>("p0").phase === "brief" && t.pens().length === atEnd + 1, "then three more, clean");
});

test("drama: an actor walking out mid-act: without the culprit, a duelist or anyone on stage nothing counts; otherwise the rest play on", () => {
  type V = V<"drama">;
  const open = (n: number, mode: string) => {
    const t = setup(n);
    t.act("p0", { a: "start", game: "drama" });
    t.g("p0", "want", { want: "watch" });
    t.g("p0", "config", { mode });
    t.g("p0", "start");
    return { t, s: t.eng.d.game!.s as { cast: string[]; culprit: string | null; order: number[] } };
  };
  // the culprit leaves while the cards are read
  let { t, s } = open(5, "show");
  t.act(s.culprit!, { a: "leave" });
  let v = t.view<V>("p0");
  ok(v.phase === "reveal" && !!v.result?.quiet && !!v.result.left && !v.result.losers.length && !t.pens().length, "the culprit walked out: the cards turn over, nothing counts");
  t.g("p0", "next");
  ok(t.view<V>("p0").phase === "brief", "and the night goes on");

  // someone else on stage leaves during the vote: nobody has to star them
  ({ t, s } = open(7, "show"));
  ok(s.cast.length >= 2 && !s.order.length, "a scene with a cast");
  const actors = [...s.cast];
  for (const a of actors) t.g(a, "ready");
  t.g("p0", "cut");
  const gone = actors.find((a) => a !== s.culprit)!;
  t.act(gone, { a: "leave" });
  ok(t.view<V>("p0").phase === "vote", "someone else left: the vote goes on");
  const here = actors.filter((a) => a !== gone);
  const watchers = t.ids.filter((id) => !actors.includes(id) && id !== gone);
  t.g(watchers[0], "vote", { guess: gone, stars: Object.fromEntries(here.map((a) => [a, 4])) });
  ok(!t.view<V>("p0").voted.includes(watchers[0]), "the one who left can't be picked");
  for (const w of watchers) t.g(w, "vote", { guess: s.culprit, stars: Object.fromEntries(here.map((a) => [a, 4])) });
  v = t.view<V>("p0");
  ok(v.phase === "reveal" && !v.result!.quiet && v.result!.caught && !v.result!.losers.includes(watchers[0]), "stars for the ones still here, and the guess counts");

  // a duelist leaves
  ({ t, s } = open(4, "pk"));
  t.act(s.cast[1], { a: "leave" });
  v = t.view<V>("p0");
  ok(v.phase === "reveal" && !!v.result?.left && !t.pens().length, "a duel needs two: it stops, nothing counts");

  // the only reader leaves
  ({ t, s } = open(3, "read"));
  t.act(s.cast[0], { a: "leave" });
  ok(!!t.view<V>("p0").result?.left, "nobody left to read: it stops");
});

test("drama: 跟读: a scripted scene goes line by line, whoever's turn it is, with the twist on its cue and a free minute at the end", () => {
  type V = V<"drama">;
  const t = setup(6);
  t.act("p0", { a: "start", game: "drama" });
  for (const id of t.ids) t.g(id, "want", { want: ["p1", "p2", "p3"].includes(id) ? "act" : "watch" });
  t.g("p0", "start");
  const s = t.eng.d.game!.s as { cast: string[]; culprit: string; cue: number };
  const v = () => t.view<V>("p5");
  ok(s.cast.length === 3 && v().phase === "brief" && v().cue === null, "no cue while the cards are read");
  t.g(s.cast[0], "cue", { at: 0 });
  ok(s.cue === 0, "and nothing moves it");
  for (const c of s.cast) t.g(c, "ready");
  ok(v().phase === "act" && v().cue?.kind === "line" && v().cue?.n === 12 && v().cue?.i === 0 && v().cue?.twist === 6, "three actors, four steps: twelve turns, the twist with the third step");
  let c = dramaLiveCue(v())!;
  ok(c.who === s.cast[0] && c.next === s.cast[1] && !!c.say?.zh && !!c.ask?.en && !!c.trait?.zh && !!c.beat?.zh, "the first actor has a line, a question, their habit and the step");
  ok(dramaNextTurn(v(), s.cast[2])?.i === 2 && dramaNextTurn(v(), s.cast[0])?.i === 3, "the others see their next one coming");

  t.g("p5", "cue", { at: 0 });
  ok(s.cue === 0, "someone watching can't move it on");
  t.advance(4000);
  t.g(s.cast[0], "cue", { at: 0 });
  t.g(s.cast[1], "cue", { at: 0 });
  ok(s.cue === 1 && v().cue!.at > 0, "two taps on the same line move it on once");
  t.g(s.cast[1], "cue", { at: 1, back: true });
  ok(s.cue === 0, "and back a line");
  t.g(s.cast[1], "cue", { at: 0, back: true });
  ok(s.cue === 0, "never before the first");
  t.g("p0", "cue", { at: 0 });
  ok(s.cue === 1, "the host can move it on for an actor who forgot");
  const since = v().cue!.at;
  t.advance(2000);
  t.g("p4", "call", { kind: "again" });
  ok(v().cue!.at > since && v().cue!.i === 1, "换个说法: the line starts over");
  for (let i = 1; i < 5; i++) t.g(s.cast[i % 3], "cue", { at: i });
  ok(s.cue === 5 && !v().twist, "no twist before its cue");
  t.g(s.cast[2], "cue", { at: 5 });
  ok(s.cue === 6 && !!v().twist, "the third step opens with the twist");
  t.g(s.cast[0], "cue", { at: 6, back: true });
  ok(s.cue === 5 && !!v().twist, "going back doesn't take it back");

  // someone else on stage leaves while it's their line: the next actor has it, and their turns are skipped from then on
  const gone = s.cast.find((x) => x !== s.culprit && x !== "p0")!;
  const j = s.cast.indexOf(gone);
  while (s.cue % 3 !== j) t.g("p0", "cue", { at: s.cue });
  const at = s.cue;
  t.act(gone, { a: "leave" });
  ok(v().phase === "act" && s.cue === at + 1, "they left on their line: on to the next");
  for (let k = 0; k < 2; k++) t.g("p0", "cue", { at: s.cue });
  ok(s.cue === 12 || s.cue % 3 !== j, "and their other lines are passed over");
  let guard = 20;
  while (s.cue < 12 && guard--) t.g("p0", "cue", { at: s.cue });
  c = dramaLiveCue(v())!;
  ok(c.free && c.who === null && v().phase === "act", "the last line said: the stage is free");
  ok(v().endsAt - clock <= DRAMA_FREE_MS, "for a minute at most");
  t.g("p0", "cue", { at: 12 });
  ok(s.cue === 12, "nothing after that");
  t.advance(DRAMA_FREE_MS + 100);
  ok(v().phase === "vote" && v().cue === null, "then the vote");
});

test("drama: 跟读: a reading goes line by line and a duel one after the other, then straight to the stars; a scene in their own words goes by its four steps", () => {
  type V = V<"drama">;
  const open = (mode: string, more: Record<string, unknown> = {}) => {
    const t = setup(4);
    t.act("p0", { a: "start", game: "drama" });
    t.g("p0", "want", { want: "watch" });
    t.g("p0", "config", { mode, ...more });
    t.g("p0", "start");
    const s = t.eng.d.game!.s as { cast: string[]; cue: number; read: number | null };
    for (const c of s.cast) t.g(c, "ready");
    return { t, s, v: () => t.view<V>("p0") };
  };
  let { t, s, v } = open("read");
  const lines = DRAMA_READINGS[s.read!].lines;
  ok(v().cue?.kind === "read" && v().cue?.n === lines.length && dramaLiveCue(v())?.say?.zh === lines[0].zh && dramaLiveCue(v())?.who === s.cast[0], "the reader starts on the first line");
  for (let i = 0; i < lines.length; i++) t.g(s.cast[0], "cue", { at: i });
  ok(v().phase === "vote", "the last line read: the stars");

  // its own set and clothes, and the music turns on the line the piece turns on, however the reader gets there
  for (const [id, jump] of [["zh-cry-ex-message", false], ["en-cry-employee-month", true], ["both-voice-captain", true]] as const) {
    ({ t, s, v } = open("read"));
    s.read = DRAMA_READINGS.findIndex((r) => r.id === id);
    const stage = dramaReadSets().get(id)!;
    const n = DRAMA_READINGS[s.read].lines.length;
    ok(v().read?.art === stage.set && v().cast[0].dress === stage.dress, `${id}: ${stage.set}, in a ${stage.dress}'s clothes`);
    if (stage.turn) {
      t.g(s.cast[0], "cue", { at: 0, to: stage.turn - 2 });
      ok(!v().cue?.turned, `${id}: the line before it, still the first music`);
      t.advance(1000);
      t.g(s.cast[0], "cue", jump ? { at: 0, to: Math.min(n - 1, stage.turn) } : { at: stage.turn - 2 });
      const at = v().cue?.turned;
      t.advance(1000);
      t.g(s.cast[0], "cue", { at: 0, to: 0 });
      ok(!!at && v().cue?.turned === at, `${id}: it turns there, once`);
    } else {
      t.g(s.cast[0], "cue", { at: 0, to: n - 1 });
      ok(!v().cue?.turned, `${id}: the same music all the way`);
    }
  }

  ({ t, s, v } = open("pk"));
  ok(v().cue?.kind === "turn" && v().cue?.n === 2 && dramaLiveCue(v())?.who === s.cast[0] && !!dramaLiveCue(v())?.trait, "the first of the duel, with how to play the style");
  t.g(s.cast[0], "cue", { at: 0 });
  ok(dramaLiveCue(v())?.who === s.cast[1] && dramaLiveCue(v())?.next === null, "then the other");
  t.g(s.cast[1], "cue", { at: 1 });
  ok(v().phase === "vote", "and the stars");

  ({ t, s, v } = open("show", { diff: "hard" }));
  ok(v().cue?.kind === "beat" && v().cue?.n === DRAMA_STEPS && v().cue?.twist === 2 && dramaLiveCue(v())?.who === null && !!dramaLiveCue(v())?.beat, "进阶、高手: the story's four steps, everyone's");
  t.g(s.cast[0], "cue", { at: 0 });
  t.g(s.cast[0], "cue", { at: 1 });
  ok(!!v().twist, "the twist lands with the third");
  t.g(s.cast[0], "cue", { at: 2 });
  t.g(s.cast[0], "cue", { at: 3 });
  ok(v().phase === "act" && dramaLiveCue(v())?.free, "after the last the stage is free");

  ({ t, s, v } = open("classic"));
  ok(v().cue?.kind === "beat" && v().cue?.twist === null, "a famous scene: its four steps, no twist");
});

test("drama: 现编一出: the table's ideas, a scene written from them with its lines, on next with anyone in it; its script stays between the actors and the screens", () => {
  type V = V<"drama">;
  const src = DRAMA_SCENES.find((x) => x.id === "office-party-speech")!;
  const book = DRAMA_SCRIPTS[src.id];
  const scene = (more: Record<string, unknown> = {}) => ({
    title: src.title, setup: src.setup, kind: src.kind, level: "all", culprit: src.culprit, culpritCard: src.culpritCard, ask: src.ask, twist: src.twist, art: "love-ktv-dedication",
    roles: src.roles.map((r, i) => ({ ...r, dress: ["boss", "event staff", "a towel"][i] })),
    // (the second role's first question is for the first, whatever its words say)
    lines: { beats: DRAMA_GUIDES[src.id].beats, roles: book.roles.map((r, j) => ({ ...r, steps: r.steps.map((x, k) => (j === 1 && !k ? { ...x, to: 0 } : j === 2 ? { ...x, to: 9 } : x)) })), culprit: book.culprit },
    ...more,
  });
  const t = setup(5);
  t.act("p0", { a: "start", game: "drama" });
  const v = (p = "p4") => t.view<V>(p);
  t.g("p1", "idea", { text: "老板的假发" });
  ok(v().own === null, "nothing to throw ideas at until the host puts it on");
  t.g("p0", "config", { mode: "pk" });
  t.g("p1", "config", { own: true });
  ok(!v().own, "only the host does");
  t.g("p0", "config", { own: true });
  ok(!!v().own && v().mode === "show", "现编一出 is on, and it's a scene with a culprit");

  t.g("p1", "idea", { text: "  老板的\n假发  " });
  t.g("p2", "idea", { text: "一只会说话的鹦鹉" });
  t.g("p2", "idea", { text: "一只会说话的鹦鹉" });
  t.g("p2", "idea", { text: "一".repeat(80) });
  t.g("p2", "idea", { text: "第三个" });
  t.g("p3", "idea", { text: "   " });
  ok(v().own!.ideas.length === 3 && v().own!.ideas[0].text === "老板的 假发" && Array.from(v().own!.ideas[2].text).length === 60, "two each, no copies, no blanks, kept short");
  t.g("p3", "unidea", { n: v().own!.ideas[0].n });
  ok(v().own!.ideas.length === 3, "nobody else's to take back");
  t.g("p2", "unidea", { n: v().own!.ideas[2].n });
  t.g("p0", "unidea", { n: v().own!.ideas[0].n });
  ok(v().own!.ideas.length === 1, "their own, or the host's to clear");
  t.g("p1", "idea", { text: "年会" });

  t.g("p1", "writing", { on: true });
  ok(v().own!.writing === null, "the host's phone does the asking");
  t.g("p0", "writing", { on: true });
  const at = v().own!.writing!.at;
  ok(at > 0 && v().own!.writing!.title === null, "everybody sees that it's being written");
  t.g("p3", "idea", { text: "太晚了" });
  ok(v().own!.ideas.length === 2, "too late for another idea");
  t.advance(900);
  t.g("p0", "writing", { on: true, title: src.title, roles: [{ name: src.roles[0].name, dress: "boss" }, { name: { zh: "", en: "" }, dress: "x" }, { name: src.roles[1].name, dress: "nonsense" }] });
  ok(v().own!.writing!.at === at && v().own!.writing!.title?.zh === src.title.zh && v().own!.writing!.roles.length === 2 && v().own!.writing!.roles[1].dress === "", "and how far it has got");
  t.g("p0", "writing", { on: false });
  ok(v().own!.writing === null && v().own!.ideas.length === 2, "called off: the ideas are still there");
  t.g("p0", "writing", { on: true });
  t.advance(100_000);
  ok(v().own!.writing === null, "a phone that went away doesn't leave the table waiting");

  t.g("p1", "write", { ai: true, scene: scene() });
  t.g("p0", "write", { ai: true, scene: scene({ lines: undefined }) });
  t.g("p0", "write", { ai: true, scene: scene({ lines: { beats: [], roles: [], culprit: [] } }) });
  ok(!v().mine.length, "not from a guest, and not without its lines");
  t.g("p3", "write", { scene: { ...scene(), title: "手写的" } });
  t.g("p0", "write", { ai: true, scene: scene({ title: { zh: "旧的", en: "An old one" } }) });
  t.g("p2", "idea", { text: "一只会说话的鹦鹉" });
  t.g("p1", "idea", { text: "年会" });
  t.g("p0", "write", { ai: true, scene: scene() });
  ok(v().mine.length === 2 && v().mine[0].title.zh === src.title.zh && v().mine[0].by === null && !v().own!.ideas.length && !v().own!.writing, "it's on next, before a written one, in place of one nobody played; the ideas are used up");

  t.g("p0", "start");
  const s = t.eng.d.game!.s as { cast: string[]; culprit: string; cue: number; mine: { scene: { lines?: unknown } }[] };
  ok(v().scene?.title.zh === src.title.zh && s.cast.length === 3 && v().scene?.art === "love-ktv-dedication", "the scene the AI wrote, in the picture it borrows");
  ok(v().cast[0].dress === "boss" && v().cast[2].dress === undefined, "everyone dressed, by name if the costume isn't one we have");
  ok(v().credit?.name === "AI" && v().credit?.ideas?.join() === "p2,p1", "credited, with whose ideas they were");
  const innocent = s.cast.find((x) => x !== s.culprit)!;
  const out = t.ids.find((x) => !s.cast.includes(x))!;
  ok(t.view<V>(s.culprit).scene!.lines!.culprit.length === 2 && !t.view<V>(innocent).scene!.lines!.culprit.length && !v(out).scene!.lines!.culprit.length, "what the culprit slips in is on the culprit's phone alone");
  ok(!v(out).me && !JSON.stringify(v(out)).includes(src.roles[0].alibi.zh) && !JSON.stringify(v(out)).includes(src.culpritCard.zh), "and nobody's secret is on anyone else's");
  for (const c of s.cast) t.g(c, "ready");
  ok(v().phase === "act" && v().cue?.kind === "line" && v().cue?.n === 12, "line by line");
  const c = dramaLiveCue(v())!;
  ok(c.who === s.cast[0] && c.say?.zh === book.roles[0].steps[0].say.zh && c.beat?.zh === DRAMA_GUIDES[src.id].beats[0].zh && c.to === s.cast[1], "its own lines, and whom they're thrown at");
  ok(dramaCueOf(v(), 1)?.to === s.cast[0] && v().scene!.lines!.roles[2].steps[0].to === undefined, "whom a question is for, as the writer says it, if there is such a role");
  t.g("p0", "cut");
  for (const p of t.ids.filter((x) => !s.cast.includes(x))) t.g(p, "vote", { guess: s.cast[0], stars: Object.fromEntries(s.cast.map((c) => [c, 4])) });
  ok(v().phase === "reveal" && !v().scene?.lines, "the act over, the script is put away");
  t.g(out, "idea", { text: "会飞的火锅" });
  ok(v().own!.ideas.length === 1, "ideas for the next one while the faces are still red");
  t.advance(20_000);
  t.g("p0", "next");
  ok(v().phase === "brief" && v().scene?.title.zh === "手写的" && !s.mine[0].scene.lines, "nothing new written: the next one waiting goes on, and the played script is dropped");

  // written between acts and sent up at once; never past the last act
  const y = setup(4);
  y.act("p0", { a: "start", game: "drama" });
  y.g("p0", "config", { own: true, total: 2 });
  y.g("p0", "writing", { on: true, title: src.title, lines: 5, of: 12 });
  ok(y.view<V>("p1").own!.writing!.lines === 5 && y.view<V>("p1").own!.writing!.of === 12, "how many lines it has done");
  y.g("p0", "write", { ai: true, go: true, scene: scene() });
  ok(y.view<V>("p1").phase === "brief" && y.view<V>("p1").round === 1 && y.view<V>("p1").scene?.title.zh === src.title.zh, "ready: the curtain goes up on it");
  const over = () => {
    for (const c of y.view<V>("p0").cast) y.g(c.pid, "ready");
    y.g("p0", "cut");
    y.advance(60_000);
    y.advance(20_000);
  };
  over();
  ok(y.view<V>("p0").phase === "reveal", "that act over");
  y.g("p0", "write", { ai: true, go: true, scene: scene({ title: { zh: "第二出", en: "The second" } }) });
  ok(y.view<V>("p1").phase === "brief" && y.view<V>("p1").round === 2 && y.view<V>("p1").scene?.title.zh === "第二出", "and the next, from the reveal");
  over();
  y.g("p0", "write", { ai: true, go: true, scene: scene({ title: { zh: "第三出", en: "The third" } }) });
  ok(y.view<V>("p1").phase === "reveal" && y.view<V>("p1").round === 2, "two acts were two acts");

  // a table that all reads one language is written for in that alone: every phone says what it reads
  const three = setup(3);
  three.act("p0", { a: "start", game: "drama" });
  three.g("p0", "config", { own: true });
  const own = (p = "p0") => three.view<V>(p).own!;
  ok(own().tongue === null && own().only === null, "nobody has said yet");
  for (const p of ["p0", "p1"]) three.g(p, "speak", { lang: "zh" });
  three.g("p2", "speak", { lang: "fr" });
  ok(own().tongue === "zh" && own("p2").tongue === null && own().only === null, "not while one of them hasn't");
  three.eng.setOnline("p2", false);
  ok(own().only === "zh", "(a phone that's gone dark isn't waited for)");
  three.eng.setOnline("p2", true);
  three.g("p2", "speak", { lang: "zh" });
  ok(own().only === "zh", "all in Chinese");
  three.g("p1", "speak", { lang: "en" });
  ok(own().only === null && own("p1").tongue === "en", "one switched to English: both, then");
  // in English alone, an English line has room in both halves
  const inEnglish = "The Raccoon Who Ate Grandpa's Birthday Cake";
  three.g("p0", "writing", { on: true, title: { zh: inEnglish, en: inEnglish }, of: 12 });
  ok(own("p1").writing!.title!.zh === inEnglish, "a title isn't cut short for being in English");

  // two people: one alone on stage, with three secrets
  const solo = DRAMA_SCENES.find((x) => x.id === "solo-parents-evening")!;
  const u = setup(2);
  u.act("p0", { a: "start", game: "drama" });
  u.g("p0", "config", { own: true });
  u.g("p0", "write", { ai: true, scene: scene() });
  u.g("p0", "start");
  ok(u.view<V>("p0").cast.length === 1 && u.view<V>("p0").scene?.title.zh !== src.title.zh, "three roles can't go on with two people");
  const w = setup(2);
  w.act("p0", { a: "start", game: "drama" });
  w.g("p0", "config", { own: true });
  w.g("p0", "write", { ai: true, scene: { ...solo, lines: { beats: DRAMA_GUIDES[solo.id].beats, roles: DRAMA_SCRIPTS[solo.id].roles, culprit: DRAMA_SCRIPTS[solo.id].culprit } } });
  w.g("p0", "start");
  const x = w.view<V>("p0");
  ok(x.scene?.title.zh === solo.title.zh && x.cast.length === 1 && x.options?.length === 3 && x.next!.ok, "a monologue can");
  w.g(x.cast[0].pid, "ready");
  ok(w.view<V>("p0").cue?.n === 8, "a line, then a question, four times");

  // another show: the ideas are put away with it
  t.advance(1000);
  const z = setup(4);
  z.act("p0", { a: "start", game: "drama" });
  z.g("p0", "config", { own: true });
  z.g("p0", "config", { mode: "read" });
  ok(z.view<V>("p1").own === null && z.view<V>("p1").mode === "read", "picking another show turns it off");
});

test("drama: 跟读: every script, for every cast it can have, turns into whole cues; a question finds whom it's for; the karaoke keeps a reading pace", () => {
  for (const sc of DRAMA_SCENES.filter((x) => DRAMA_SCRIPTS[x.id])) {
    const [lo, hi] = dramaSizes(sc);
    for (let n = lo; n <= Math.min(hi, sc.roles.length); n++) {
      const cast = sc.roles.slice(0, n).map((r, i) => ({ pid: `a${i}`, role: r.name, brief: r.brief }));
      const plan = dramaCuePlan({ mode: "show", cast: n, script: true });
      const v = { mode: "show" as const, scene: { id: sc.id, kind: sc.kind, title: sc.title, setup: sc.setup, ask: sc.ask, culprit: sc.culprit }, cast, classic: null, read: null, pk: null, cue: { ...plan, i: 0, at: 0 } };
      const turns: Record<string, number> = {};
      for (let i = 0; i < plan.n; i++) {
        const c = dramaCueOf(v, i)!;
        ok(!!c.who && !!c.say?.zh && !!c.say.en && !!c.beat, `${sc.id} with ${n}: cue ${i} has a speaker, a line and a step`);
        ok(n === 1 || (!!c.ask?.zh && c.to !== c.who), `${sc.id} with ${n}: cue ${i} asks someone else`);
        turns[c.who!] = (turns[c.who!] ?? 0) + 1;
      }
      ok(Object.values(turns).every((k) => k === plan.n / n), `${sc.id} with ${n}: everyone has the same number of turns`);
    }
  }
  ok([1, 2, 3, 8].every((n) => dramaCueAt("line", 0, n).step === 0 && dramaCueAt("line", dramaCuePlan({ mode: "show", cast: n, script: true }).n - 1, n).step === 3), "from the first step to the last");
  const cast = [
    { pid: "a", role: { zh: "奶奶", en: "Grandma" }, brief: { zh: "", en: "" } },
    { pid: "b", role: { zh: "接电话的舅舅", en: "The uncle on the phone" }, brief: { zh: "", en: "" } },
    { pid: "c", role: { zh: "大孙子", en: "The grandson" }, brief: { zh: "", en: "" } },
  ];
  ok(dramaAskedOf({ zh: "大孙子，你说呢？", en: "" }, cast, "a") === "c", "a role called by its whole name");
  ok(dramaAskedOf({ zh: "舅舅，你说呢？", en: "" }, cast, "a") === "b", "or a short one");
  ok(dramaAskedOf({ zh: "你们俩，说话！", en: "" }, cast, "a") === null, "or nobody in particular");
  ok(dramaAskedOf({ zh: "你说呢？", en: "" }, cast.slice(0, 2), "a") === "b", "with two on stage, the other one");
  const zh = dramaBitsOf("（拍桌子）谁动了我的手机？", true);
  ok(zh[0].dir && zh.map((b) => b.s).join("") === "（拍桌子）谁动了我的手机？", "a direction is one piece, and nothing is lost");
  const en = dramaBitsOf("Who touched my phone? (slams the table)", false);
  ok(en.map((b) => b.s).join("") === "Who touched my phone? (slams the table)" && en[en.length - 1].dir, "in English too, a word at a time");
  const pace = dramaBitsMs(dramaBitsOf("今天这顿饭谁都别想走先把话说清楚", true)) / 16;
  ok(pace > 150 && pace < 260, `about four or five characters a second (${Math.round(pace)}ms each)`);
});

test("drama: from the audience: calls out mid-scene, twice each and not on top of each other; a guess locked in early binds the vote and, if right, scores one more", () => {
  type V = V<"drama">;
  const t = setup(6);
  t.act("p0", { a: "start", game: "drama" });
  t.g("p0", "config", { total: 2 });
  // two on stage, four watching
  for (const id of t.ids) t.g(id, "want", { want: id === "p1" || id === "p2" ? "act" : "watch" });
  t.g("p0", "start");
  const s = t.eng.d.game!.s as { cast: string[]; culprit: string };
  const actors = s.cast;
  const watchers = t.ids.filter((id) => !actors.includes(id));
  const innocent = actors.find((a) => a !== s.culprit)!;
  ok(actors.length === 2 && watchers.length === 4, "two acting, four watching");
  t.g(watchers[0], "call", { kind: "again" });
  t.g(watchers[0], "lock", { guess: s.culprit });
  ok(!t.view<V>("p0").calls?.length && !t.view<V>(watchers[0]).myLock, "nothing to call out or lock in while the cards are read");
  for (const a of actors) t.g(a, "ready");
  ok(t.view<V>("p0").phase === "act", "the scene plays");

  // 台下喊一嗓子
  t.g(actors[0], "call", { kind: "again" });
  ok(!t.view<V>("p0").calls?.length, "actors don't call out at their own scene");
  t.g(watchers[0], "call", { kind: "again" });
  let calls = t.view<V>(actors[1]).calls ?? [];
  ok(calls.length === 1 && calls[0].by === watchers[0] && calls[0].kind === "again" && calls[0].to === null, "换个说法 reaches every phone, with who called it");
  t.g(watchers[1], "call", { kind: "again" });
  ok((t.view<V>("p0").calls ?? []).length === 1, "not on top of the last call");
  t.advance(STAMP_AFTER + 100);
  t.g(watchers[1], "call", { kind: "mood", to: watchers[2], mood: 1 });
  t.g(watchers[1], "call", { kind: "mood", to: actors[0], mood: 99 });
  t.g(watchers[1], "call", { kind: "mood", to: actors[0] });
  t.g(watchers[1], "call", { kind: "shout" });
  ok((t.view<V>("p0").calls ?? []).length === 1, "a mood needs an actor on stage and one of the moods");
  t.g(watchers[1], "call", { kind: "mood", to: actors[0], mood: 1 });
  calls = t.view<V>("p0").calls ?? [];
  ok(calls.length === 2 && calls[1].kind === "mood" && calls[1].to === actors[0] && calls[1].mood === 1, "a mood for one actor");
  t.advance(STAMP_AFTER + 100);
  t.g(watchers[0], "call", { kind: "again" });
  t.advance(STAMP_AFTER + 100);
  t.g(watchers[0], "call", { kind: "again" });
  ok((t.view<V>("p0").calls ?? []).filter((c) => c.by === watchers[0]).length === 2, "twice an act each");

  // 当场识破
  t.g(actors[0], "lock", { guess: actors[1] });
  ok(t.view<V>("p0").locked === 0, "actors don't lock in on their own scene");
  t.g(watchers[0], "lock", { guess: watchers[1] });
  ok(t.view<V>("p0").locked === 0, "only someone on stage can be named");
  t.g(watchers[0], "lock", { guess: s.culprit });
  t.g(watchers[0], "lock", { guess: innocent });
  ok(t.view<V>(watchers[0]).myLock === s.culprit, "locked in once, for good");
  t.advance(30_000);
  t.g(watchers[1], "lock", { guess: innocent });
  ok(t.view<V>(actors[0]).locked === 2 && t.view<V>(actors[0]).myLock === null && t.view<V>(watchers[2]).myLock === null, "everyone sees how many have locked in, only the guesser sees whom");
  t.advance(400_000);
  let v = t.view<V>("p0");
  ok(v.phase === "vote" && !v.calls?.length && v.locked === 2, "the vote: the calls are over, the locks still hold");
  const stars = Object.fromEntries(actors.map((a) => [a, 4]));
  t.g(watchers[0], "vote", { guess: innocent, stars });
  t.g(watchers[1], "vote", { guess: s.culprit, stars });
  ok(t.view<V>(watchers[0]).myVote?.guess === s.culprit && t.view<V>(watchers[1]).myVote?.guess === innocent, "a locked-in guess is the vote's guess, whatever is sent later");
  for (const w of watchers.slice(2)) t.g(w, "vote", { guess: s.culprit, stars });
  v = t.view<V>("p0");
  ok(v.phase === "reveal" && v.result!.caught, "the reveal");
  const early = v.result!.early ?? [];
  ok(early.length === 1 && early[0].pid === watchers[0] && early[0].at > 0 && early[0].at < 60_000, "eagle eyes: the right guess locked in early, and when");
  ok(v.result!.gained[watchers[0]] === 2 && v.result!.gained[watchers[2]] === 1 && !v.result!.gained[watchers[1]], "a right guess is a point, locked in early one more; a wrong lock-in is just wrong");

  // the next act starts clean; a lock on an actor who walks out is let go
  t.advance(STAMP_AFTER + 100);
  t.g("p0", "next");
  v = t.view<V>(watchers[0]);
  ok(v.phase === "brief" && v.locked === 0 && v.myLock === null && !v.calls?.length, "the next act starts clean");
  const s2 = t.eng.d.game!.s as { cast: string[]; culprit: string };
  for (const a of s2.cast) t.g(a, "ready");
  const watcher = t.ids.find((id) => !s2.cast.includes(id))!;
  const bystander = s2.cast.find((a) => a !== s2.culprit);
  if (bystander && s2.cast.length > 2) {
    t.g(watcher, "lock", { guess: bystander });
    ok(t.view<V>(watcher).myLock === bystander, "locked in on an actor");
    t.act(bystander, { a: "leave" });
    ok(t.view<V>(watcher).myLock === null && t.view<V>("p0").phase === "act", "they walk out: the lock is let go, the scene plays on");
  }
});

test("drama: from the house: roses, tomatoes and lines fly at the stage, from someone watching, not too fast; the act's counts and the night's", () => {
  type V = V<"drama">;
  const t = setup(5);
  t.act("p0", { a: "start", game: "drama" });
  t.g("p0", "config", { mode: "show", total: 2 });
  // two on stage, three watching
  for (const id of t.ids) t.g(id, "want", { want: id === "p1" || id === "p2" ? "act" : "watch" });
  t.g("p0", "start");
  const s = t.eng.d.game!.s as { cast: string[]; culprit: string | null };
  const actors = [...s.cast];
  const watchers = t.ids.filter((id) => !actors.includes(id));
  const tosses = () => t.events.filter((e): e is Extract<RoomEvent, { k: "fx" }> => e.k === "fx" && e.fx === "toss");
  const last = () => tosses()[tosses().length - 1]?.data ?? [];
  t.g(watchers[0], "toss", { kind: "rose", to: actors[0] });
  t.g(watchers[0], "say", { p: 0 });
  ok(!tosses().length && !t.view<V>("p0").says?.length, "nothing flies while the cards are read");
  for (const a of actors) t.g(a, "ready");
  ok(t.view<V>("p0").phase === "act", "the scene plays");

  // 送花、扔番茄
  let o = t.g(watchers[0], "toss", { kind: "rose", to: actors[0] });
  ok(o.light && !o.changed && tosses().length === 1, "a throw goes out as an event, the view with it (it's been a while)");
  ok(tosses()[0].pid === watchers[0] && last().join() === "0,0,1,0", "a rose at the first actor on stage, with their count this act");
  t.g(watchers[0], "toss", { kind: "tomato", to: actors[1] });
  ok(tosses().length === 1, "one throw a moment, no faster");
  t.advance(500);
  o = t.g(watchers[0], "toss", { kind: "tomato", to: actors[1] });
  ok(last().join() === "1,1,0,1", "a tomato at the second");
  ok(!o.light && !o.changed, "the next throws go out alone (a party throws lots)");
  t.advance(500);
  t.g(actors[0], "toss", { kind: "tomato", to: actors[1] });
  t.g(watchers[1], "toss", { kind: "rose", to: watchers[2] });
  t.g(watchers[1], "toss", { kind: "kiss", to: actors[0] });
  t.g(watchers[1], "toss", { kind: "rose" });
  ok(tosses().length === 2, "only someone watching throws, only a rose or a tomato, only at someone on stage");
  for (let n = 0; n < 15; n++) {
    t.advance(500);
    t.g(watchers[1], "toss", { kind: "rose", to: actors[1] });
  }
  ok(tosses().length === 17 && last().join() === "0,1,12,1", "one person's roses at one actor count twelve times an act; the rest still fly");

  // 飘弹幕
  t.g(watchers[2], "say", { p: 1 });
  let v = t.view<V>(actors[0]);
  ok(v.says?.length === 1 && v.says[0].p === 1 && v.says[0].by === watchers[2] && v.says[0].n > 0, "a ready line reaches every phone, numbered");
  t.g(watchers[2], "say", { p: 2 });
  ok(t.view<V>("p0").says?.length === 1, "one line every few seconds");
  t.advance(3_200);
  t.g(watchers[2], "say", { t: "  演得好  fuck \n" });
  v = t.view<V>("p0");
  ok(v.says?.length === 2 && v.says[1].t === "演得好 ****" && v.says[1].p === undefined, "a line of one's own, on one line, the worst words starred out");
  t.advance(3_200);
  t.g(watchers[2], "say", { t: " \u200b " });
  t.g(watchers[2], "say", { p: 99 });
  t.g(actors[0], "say", { p: 0 });
  ok(t.view<V>("p0").says?.length === 2, "an empty line, one that isn't there, or one from the stage is turned away");
  t.g(watchers[0], "say", { t: "这一句写得特别特别长，长到一行都放不下，还要再长一点点才行" });
  ok(Array.from(t.view<V>("p0").says?.[2]?.t ?? "").length === 24, "a line of one's own is cut to fit the stage");

  // the counts go out with the next change; the reveal shows the act's, the night keeps them all
  t.g(actors[0], "cut");
  v = t.view<V>("p0");
  ok(v.phase === "vote" && !Object.keys(v.cheer ?? {}).length && !v.says?.length, "the curtain's down for the vote: nothing flies");
  ok(v.night?.[actors[0]]?.join() === "1,0" && v.night?.[actors[1]]?.join() === "12,1", "the night's counts so far");
  t.g(watchers[0], "toss", { kind: "rose", to: actors[0] });
  ok(tosses().length === 17, "no throwing at a closed curtain");
  for (const w of watchers) t.g(w, "vote", { guess: actors[0], stars: Object.fromEntries(actors.map((a) => [a, 4])) });
  v = t.view<V>("p0");
  ok(v.phase === "reveal" && v.cheer?.[actors[1]]?.join() === "12,1", "the reveal shows the act's counts");
  t.advance(500);
  t.g(watchers[0], "toss", { kind: "rose", to: actors[0] });
  ok(last().join() === "0,0,2,0" && t.view<V>("p0").night?.[actors[0]]?.join() === "2,0", "roses for the bows count too");
  t.advance(10_000);
  t.g("p0", "next");
  v = t.view<V>("p0");
  ok(v.phase === "brief" && !Object.keys(v.cheer ?? {}).length && !v.says?.length && v.night?.[actors[1]]?.join() === "12,1", "a new act starts clean; the night keeps its counts");
});

test("drama: the night's log, for the curtain call: who played whom, the culprit and how many they fooled, early calls, roses and tomatoes; the awards, each only when earned", () => {
  type V = V<"drama">;
  const t = setup(5);
  t.act("p0", { a: "start", game: "drama" });
  t.g("p0", "config", { mode: "show", total: 2 });
  for (const id of t.ids) t.g(id, "want", { want: id === "p1" || id === "p2" ? "act" : "watch" });
  t.g("p0", "start");
  const s = t.eng.d.game!.s as { cast: string[]; culprit: string | null };
  const play = (fool: boolean) => {
    const actors = [...s.cast];
    const target = s.culprit!;
    const innocent = actors.find((a) => a !== target)!;
    const watchers = t.ids.filter((id) => !actors.includes(id));
    for (const a of actors) t.g(a, "ready");
    if (!fool) t.g(watchers[0], "lock", { guess: target });
    t.advance(500);
    t.g(watchers[1], "toss", { kind: "rose", to: actors[0] });
    t.advance(500);
    t.g(watchers[2], "toss", { kind: "tomato", to: actors[1] });
    t.g(actors[0], "cut");
    for (const w of watchers) t.g(w, "vote", { guess: fool ? innocent : target, stars: { [actors[0]]: 5, [actors[1]]: 3 } });
    return { actors, target, watchers };
  };
  const one = play(true);
  ok(!t.view<V>("p0").acts?.length, "the log is for the curtain call only");
  // (for the front page: party/drama/frontPage.ts)
  const wronged = one.actors.find((a) => a !== one.target)!;
  const shown = t.view<V>("p0");
  const r1 = shown.result!;
  ok(JSON.stringify(frontPage(storyOf(shown)!, (p) => p)) === JSON.stringify(frontPage(storyOf(t.view<V>(one.watchers[2]))!, (p) => p)), "the same front page on every screen");
  ok(r1.framed?.pid === wronged && r1.framed.votes === 3, "the innocent everyone pointed at");
  // a rose for the bows
  t.advance(500);
  t.g(one.watchers[1], "toss", { kind: "rose", to: one.actors[0] });
  const thrown = t.view<V>("p0").result!.thrown!;
  ok(thrown[one.actors[0]]?.join() === "1,0" && thrown[one.actors[1]]?.join() === "0,1", "what was thrown in the act, before the bows");
  t.advance(STAMP_AFTER + 100);
  t.g("p0", "next");
  const two = play(false);
  ok(!t.view<V>("p0").result!.framed, "caught: nobody was wronged");
  t.advance(STAMP_AFTER + 100);
  t.g("p0", "next");
  const v = t.view<V>("p0");
  ok(v.phase === "end" && v.acts?.length === 2 && v.endsAt > 0, "the curtain call has the night's two acts, and when it began");
  const [a1, a2] = v.acts!;
  ok(a1.mode === "show" && !!a1.title.zh && a1.cast.length === 2 && a1.cast.every((c) => !!c.role.zh && !!c.role.en), "what was played, and who played whom");
  ok(a1.culprit === one.target && !a1.caught && a1.fooled === 3, "act one: the culprit got away, fooling all three");
  ok(!!a1.label?.zh && !!a1.label.en && a1.framed?.pid === wronged && !a2.framed && !!a2.label, "and what they were called, and who was wronged");
  ok(typeof a1.paper === "number" && a2.paper === a1.paper + 1, "the night's papers are numbered as they come out");
  ok(JSON.stringify(frontPage(storyOfAct(a1, 0), (p) => p)) === JSON.stringify(frontPage(storyOf(shown)!, (p) => p)), "the act's front page again, word for word, however many roses the bows brought");
  ok(!!a1.setup?.zh && !!a1.set?.scene && a1.counts?.[wronged] === 3 && a1.thrown?.[one.actors[0]]?.[0] === 1, "and what else the whole page tells");
  ok(a2.caught && a2.early.join() === two.watchers[0] && a2.right.length === 3, "act two: caught, and called early");
  ok(a1.cheer[one.actors[0]]?.[0] === 2 && a1.cheer[one.actors[1]]?.[1] === 1, "the act's roses (the bows' too) and tomatoes");
  ok(a1.best.join() === one.actors[0] && a1.stars[one.actors[0]] === 5, "the best actor and the stars");

  const aw = nightAwards(v, t.ids);
  const slow = ceremonySteps(aw.length, 2);
  const soon = ceremonySteps(aw.length, 2, 0, GALA_NOW);
  ok(slow[1].from === GALA_AFTER_PAY / 1000 && soon[1].from === GALA_NOW / 1000 && ceremonyAt(soon, 4) === 1 && ceremonyAt(slow, 4) === 0, "the ceremony opens when the room says, and everything after keeps its own time");
  const by = (k: string) => aw.find((a) => a.key === k);
  ok(aw[aw.length - 1].key === "best", "best actor is handed out last");
  ok(by("liar")?.winners.join() === one.target && by("liar")?.stat(true) === "骗过了 3 个人" && by("liar")?.stat(false) === "Fooled 3 people", "the culprit who got away: master of deception, in both languages");
  ok(by("eagle")?.winners.join() === two.watchers[0] && by("eagle")?.stat(false) === "Called it early once", "eagle eye");
  ok(!!by("fans") && !!by("tomato") && !by("writer") && !by("detective"), "roses, tomatoes; no writer, and nobody right twice");
  ok(!nightAwards(v, t.ids.filter((id) => id !== one.target)).some((a) => a.key === "liar"), "only those still at the table win");
  const flat = nightAwards({ acts: [], night: { a: [1, 0], b: [1, 0], c: [1, 0], d: [1, 0] } }, ["a", "b", "c", "d"]);
  ok(!flat.length, "four level on roses: nobody stands out, no award");
  const level = (night: Record<string, [number, number]>) => nightAwards({ acts: [], night }, ["a", "b", "c", "d"]).find((x) => x.key === "fans")?.winners.join();
  ok(level({ a: [2, 0], b: [2, 0], c: [2, 0], d: [1, 0] }) === undefined && level({ a: [2, 0], b: [2, 0], c: [1, 0], d: [1, 0] }) === "a,b", "three level: nobody's either; two share it");
  const even = { acts: [], night: { a: [2, 1] as [number, number], b: [2, 0] as [number, number] } };
  ok(nightAwards(even, ["a", "b"]).map((a) => a.key).join() === "tomato" && nightAwards(even, ["a", "b", "c"]).map((a) => a.key).join() === "tomato,fans", "two level is an award for two of three, not for both of two");
});

test("drama: 谢幕 in costume: everyone comes as the part they were best in, or their last, in what they wore; level points share a place", () => {
  type Act = NonNullable<V<"drama">["acts"]>[number];
  const role = (zh: string, en: string) => ({ zh, en });
  const act = (x: Partial<Act>): Act => ({ mode: "show", title: role("一幕", "An act"), cast: [], culprit: null, caught: false, fooled: 0, best: [], stars: {}, right: [], early: [], cheer: {}, by: null, credit: null, ...x });
  const parts = tonightsParts({
    acts: [
      act({ cast: [{ pid: "a", role: role("皇上", "The Emperor") }, { pid: "b", role: role("宫里的人", "Somebody at court") }], palace: true, best: ["a"] }),
      act({ cast: [{ pid: "a", role: role("保安", "Security guard") }, { pid: "c", role: role("会说话的马桶", "The talking toilet"), dress: "chef" }], best: ["c"] }),
      act({ mode: "read", cast: [{ pid: "d", role: DRAMA_READ_KINDS[0].name }] }),
      act({ cast: [{ pid: "b", role: role("邻居", "Neighbour") }, { pid: "c", role: role("猫", "Cat"), dress: "spaceman" }] }),
    ],
  });
  ok(parts.a.role.zh === "皇上" && parts.a.palace === true, "the best part, not the last one, and from the palace");
  ok(parts.b.role.zh === "邻居" && parts.b.wears.zh === "邻居" && !parts.b.palace, "never best: the last one");
  ok(parts.c.role.zh === "会说话的马桶" && costumeOf(parts.c.wears)?.outfit === "chef", "what the AI dressed them in, whatever the part is called");
  ok(parts.d.wears === DRAMA_READ_DRESS[DRAMA_READ_KINDS[0].key], "a reader: dressed for how they read");
  ok(!parts.e && partIn(act({ cast: [] }), { pid: "c", role: role("猫", "Cat"), dress: "spaceman" }).wears.zh === "猫", "never on stage: no part; a costume nobody has: by the part's name");
  const { ranked, place, score } = ranking({ scores: { a: 3, b: 9, c: 9 } }, ["a", "b", "c", "d"]);
  ok(ranked.join() === "b,c,a,d" && ranked.map(place).join() === "1,1,3,4" && score("d") === 0, "most points first, level ones share the place, nobody's left out");
});

test("drama: 新手 scripts: one per role, four steps each, both languages, short enough to read mid-scene, and never naming a role that may be off stage", () => {
  const cjk = /[一-鿿]/;
  const fine = (x: { zh: string; en: string }, most: number) => !!x.zh.trim() && !!x.en.trim() && cjk.test(x.zh) && !cjk.test(x.en) && [...x.zh].length <= most && x.en.length <= most * 3;
  const ids = Object.keys(DRAMA_SCRIPTS);
  ok([...DRAMA_SCRIPTED].sort().join() === [...ids].sort().join(), "dramaScriptIds.ts lists the scenes with lines, no more and no fewer");
  ok(ids.length >= 10, `${ids.length} scenes have a 新手 script`);
  // since Dec 22: a 新手 table never has to make it up, whatever it plays
  const bare = DRAMA_SCENES.filter((x) => !(x.id in DRAMA_SCRIPTS)).map((x) => x.id);
  ok(!bare.length, `every scene in the game comes with its lines (${bare.join(", ")})`);
  ok(Object.keys(DRAMA_SPICY_SCRIPTS).every((id) => DRAMA_SCENES.find((x) => x.id === id)?.level === "spicy"), "the third book is the spicy one");
  ok(DRAMA_INNOCENT.length === 2 && DRAMA_INNOCENT.every((x) => fine(x, 60)), "and two things for everyone innocent, in both languages");
  for (const id of ids) {
    const sc = DRAMA_SCENES.find((x) => x.id === id);
    const sp = DRAMA_SCRIPTS[id];
    ok(!!sc, `${id}: a built-in scene`);
    if (!sc) continue;
    ok(sp.roles.length === sc.roles.length, `${id}: a script for each of its ${sc.roles.length} roles`);
    const beats = DRAMA_GUIDES[id]?.beats.length ?? 0;
    ok(sp.roles.every((r) => r.steps.length === 4 && beats === 4), `${id}: four steps, one for each beat of its guide`);
    ok(sp.roles.every((r) => fine(r.trait, 50) && r.steps.every((st) => fine(st.say, 50) && fine(st.ask, 50))), `${id}: every line in Chinese and in English, short enough to read off a phone`);
    ok(sp.culprit.length === 2 && sp.culprit.every((x) => fine(x, 60)), `${id}: two things for the culprit, in both languages`);
    // the first `min` roles are always on stage; the rest only with more actors
    const min = sc.min ?? sc.roles.length;
    const maybe = sc.roles.slice(min).map((r) => r.name.zh);
    const names = sp.roles.slice(0, min).flatMap((r) => [r.trait, ...r.steps.flatMap((st) => [st.say, st.ask])]).map((x) => x.zh);
    ok(maybe.every((n) => names.every((line) => !line.includes(n))), `${id}: the roles always on stage never name one that may not be`);
    // whoever a question calls by name hears it, whether everyone is on stage or only some
    if ((id in DRAMA_MORE_SCRIPTS || id in DRAMA_SPICY_SCRIPTS) && sc.roles.length > 2) {
      const cast = sc.roles.map((r, i) => ({ pid: `r${i}`, role: r.name })) as V<"drama">["cast"];
      const lost = sp.roles.flatMap((r, i) => r.steps.slice(0, 3).filter((st) => st.to === undefined && [Math.max(min, i + 1), cast.length].some((n) => !dramaAskedOf(st.ask, cast.slice(0, n), `r${i}`))).map((st) => st.ask.zh));
      ok(!lost.length, `${id}: each question in the first three steps finds the person it's for (${lost.join(" / ")})`);
      ok(sp.roles.every((r, i) => r.steps.every((st) => st.to === undefined || (st.to !== i && st.to < Math.max(min, i + 1)))), `${id}: a question given a place goes to someone else, who is on whenever it's asked`);
    }
  }
});

test("drama: three levels: a new table starts on 新手 and plays the scenes with lines first, then the easy ones; 进阶 and 高手 as before", () => {
  type V = V<"drama">;
  const t = setup(4);
  t.act("p0", { a: "start", game: "drama" });
  ok(t.view<V>("p0").diff === "starter", "a new table starts on 新手");
  t.g("p0", "config", { total: 8 });
  t.g("p0", "start");
  const s = t.eng.d.game!.s as { scene: number | null; cast: string[] };
  const seen: string[] = [];
  for (let i = 0; i < 4; i++) {
    const sc = DRAMA_SCENES[s.scene!];
    seen.push(sc.id);
    t.g("p0", "skip");
  }
  // four at the table: two act; three scenes for two have lines, then the easy ones fill in
  const withLines = DRAMA_SCENES.filter((x) => x.id in DRAMA_SCRIPTS && x.roles.length === s.cast.length).length;
  ok(withLines >= 2 && seen.slice(0, withLines).every((id) => id in DRAMA_SCRIPTS), `新手: the scenes with lines come first (${seen.join(", ")})`);
  ok(seen.slice(withLines).every((id) => DRAMA_SCENES.find((x) => x.id === id)!.diff === "easy"), "then the easy ones");
  t.g("p0", "config", { diff: "easy" });
  ok(t.view<V>("p0").diff === "starter", "the level is set before the show, not in the middle of it");
  const u = setup(4);
  u.act("p0", { a: "start", game: "drama" });
  u.g("p0", "config", { diff: "easy" });
  ok(u.view<V>("p0").diff === "easy", "进阶");
  u.g("p0", "config", { diff: "expert" });
  ok(u.view<V>("p0").diff === "easy", "only the three levels");
  u.g("p0", "config", { diff: "hard" });
  u.g("p0", "start");
  const us = u.eng.d.game!.s as { scene: number | null };
  ok(DRAMA_SCENES[us.scene!].diff === "hard", "高手 plays the hard scenes");
});

test("drama: a scene written for every number of actors, at every table", () => {
  type V = V<"drama">;
  const missing: string[] = [];
  for (const level of ["all", "spicy"] as const) {
    for (const diff of ["easy", "hard"] as const) {
      for (let k = 1; k <= DRAMA_MAX_CAST; k++) {
        const t = setup(10);
        t.act("p0", { a: "start", game: "drama" });
        t.g("p0", "config", { level, diff });
        t.ids.forEach((id, i) => t.g(id, "want", { want: i < k ? "act" : "watch" }));
        t.g("p0", "start");
        const v = t.view<V>("p9");
        const sc = DRAMA_SCENES.find((x) => x.id === v.scene?.id);
        const [lo, hi] = sc ? dramaSizes(sc) : [0, 0];
        if (!sc || v.cast.length !== k || lo > k || hi < k || (level === "all" && sc.level !== "all")) missing.push(`${level} ${diff} ${k}: ${sc?.id ?? "none"} with ${v.cast.length}`);
      }
    }
  }
  ok(!missing.length, `every table finds a scene for one to eight actors (${missing.join("; ")})`);
  // tables of four to six get choices: several scenes for each of those numbers, on easy
  for (let k = 4; k <= 6; k++) {
    const n = DRAMA_SCENES.filter((s) => s.level === "all" && s.diff === "easy" && dramaSizes(s)[0] <= k && dramaSizes(s)[1] >= k).length;
    ok(n >= 4, `all ages, easy, ${k} actors: ${n} scenes`);
  }
});

test("drama: whose stories: the host's groups come first, everyone's fill in, other groups' stay out", () => {
  type V = V<"drama">;
  const sceneOf = (v: V) => DRAMA_SCENES.find((x) => x.id === v.scene?.id)!;
  // nobody picked: everyone's scenes only
  const t = setup(6);
  t.act("p0", { a: "start", game: "drama" });
  t.g("p0", "config", { total: 20 });
  ok(t.view<V>("p1").groups?.length === 0, "no groups to begin with");
  t.g("p0", "start");
  const seen: string[] = [];
  for (let i = 0; i < 12; i++) {
    seen.push(sceneOf(t.view<V>("p1")).group ?? "-");
    t.g("p0", "skip");
  }
  ok(seen.every((x) => x === "-"), "a table that picks none never gets a group's scene");

  // the host picks the Filipino stories (a guest can't, and a group nobody wrote is ignored)
  const u = setup(6);
  u.act("p0", { a: "start", game: "drama" });
  u.g("p1", "config", { groups: ["jp"] });
  u.g("p0", "config", { groups: ["ph", "xx", "ph"], total: 20 });
  ok(u.view<V>("p1").groups?.join() === "ph", "the host's pick, once, and only real groups");
  u.g("p0", "start");
  const ph = DRAMA_SCENES.filter((x) => x.group === "ph" && x.level === "all" && dramaSizes(x)[0] <= 4).length;
  const got: (string | undefined)[] = [];
  for (let i = 0; i < ph + 2; i++) {
    const v = u.view<V>("p1");
    got.push(v.scene?.group);
    if (i === 0) ok(v.scene?.group === "ph" && sceneOf(v).group === "ph", "the view says whose story it is");
    u.g("p0", "skip");
  }
  ok(got.slice(0, ph).every((x) => x === "ph"), `the ${ph} Filipino scenes for two to four come first`);
  ok(got.slice(ph).every((x) => x === undefined), "then everyone's fill in, never another group's");
  // two groups: theirs before everyone's
  const w = setup(6);
  w.act("p0", { a: "start", game: "drama" });
  w.g("p0", "config", { groups: ["kr", "ca"], total: 20 });
  ok(w.view<V>("p1").groups?.join() === "ca,kr", "in the setup's order");
  w.g("p0", "start");
  const first = sceneOf(w.view<V>("p1")).group;
  ok(first === "ca" || first === "kr", "one of the picked groups' scenes first");
});

test("drama: every picture the backdrops ask for is there", () => {
  const dir = fileURLToPath(new URL("../public/drama/", import.meta.url));
  // a scene's own picture is named for a built-in scene, a famous one's for it
  const known = (name: string) => /^(classic|group-(cn|ca|sa|ph|kr|jp|ir|eu))$/.test(name) || (name.startsWith("scene-") && DRAMA_SCENES.some((s) => `scene-${s.id}` === name)) || (name.startsWith("classic-") && DRAMA_CLASSICS.some((c) => `classic-${c.id}` === name));
  for (const name of DRAMA_DRAWN_ART) ok(known(name) && existsSync(`${dir}${name}.webp`), `${name}: a name the backdrop uses, with its file`);
  ok(DRAMA_CLASSICS.every((c) => DRAMA_DRAWN_ART.has(`classic-${c.id}`)), "every famous scene has a set of its own");
  for (const k of ["family", "love", "office", "crime", "palace", "show"]) ok(existsSync(`${dir}kind-${k}.webp`), `kind-${k}: the first set's picture`);
  ok(existsSync(`${dir}stage.webp`) && existsSync(`${dir}pk.webp`), "the empty stage and the duel");
});

test("drama: every group has scenes for two to five actors, all ages, with guides", () => {
  for (const gr of DRAMA_GROUPS) {
    const list = DRAMA_SCENES.filter((x) => x.group === gr.key);
    ok(list.length >= 3 && list.every((x) => x.level === "all" && !x.secrets), `${gr.key}: ${list.length} scenes, all ages`);
    for (let k = 2; k <= 5; k++) ok(list.some((x) => dramaSizes(x)[0] <= k && dramaSizes(x)[1] >= k), `${gr.key}: a scene for ${k}`);
    ok(list.every((x) => DRAMA_GUIDES[x.id]?.roles.length === x.roles.length), `${gr.key}: every scene has its guide`);
    ok(!!gr.name.zh && !!gr.name.en, `${gr.key}: named in both languages`);
  }
});

test("drama: 看原片: every famous scene has its original, and where the scene is in it", () => {
  const seen = new Set<string>();
  for (const c of DRAMA_CLASSICS) {
    const list = DRAMA_CLIPS[c.id] ?? [];
    ok(list.length >= 1 && list.length <= 2, `${c.id}: one to play, at most one to spare`);
    for (const x of list) {
      const [id, secs, from = 0, to] = x;
      ok(/^BV\w{10}$|^[\w-]{11}$/.test(id) && !seen.has(id), `${c.id}: ${id} is a video, and nobody else's`);
      seen.add(id);
      ok(!!secs && from >= 0 && from < (to ?? secs) && (to ?? 0) < secs, `${c.id}: ${id}: from ${from} to ${to ?? secs} of ${secs} s`);
      const runs = clipRuns(x)!;
      ok(runs === (to ?? secs) - from && runs >= 10 && runs <= 300, `${c.id}: ${id}: the scene, not the whole of an episode (${runs} s)`);
    }
    // 不 NG 挑战: the first is the better one, unless it's too long to learn
    const brief = clipsBriefly(c.id, 180);
    ok(brief.length === list.length && (clipRuns(list[0])! <= 180 ? brief[0] === list[0] : clipRuns(brief[0])! <= clipRuns(list[0])!), `${c.id}: one to learn by heart`);
  }
  ok(Object.keys(DRAMA_CLIPS).every((id) => DRAMA_CLASSICS.some((c) => c.id === id)), "and no original without its scene");
  ok(DRAMA_CLASSICS.filter((c) => clipRuns(clipsBriefly(c.id, 180)[0])! <= 180).length >= 38, "plenty short enough for 不 NG 挑战");
});

test("drama: famous scenes: the host picks the films, every phone shows the parts and their lines, and only stars count", () => {
  type V = V<"drama">;
  const t = setup(5);
  const st = () => t.eng.d.game!.s as { cast: string[]; culprit: string | null; classic: number | null; roles: number[] };
  t.act("p0", { a: "start", game: "drama" });
  ok(t.view<V>("p1").cset === "zh", "Chinese film and TV until the host says otherwise");
  t.g("p0", "config", { mode: "classic", cset: "en", total: 2 });
  t.g("p1", "config", { cset: "zh" });
  let v = t.view<V>("p1");
  ok(v.mode === "classic" && v.cset === "en", "the host picks famous scenes from English film and TV; a guest can't change it");
  ok(v.next?.ok && v.next.auto && v.next.lo === 2 && v.next.hi === 3, "nobody has said: two or three of five go up");
  t.g("p0", "start");
  v = t.view<V>("p4");
  const c = DRAMA_CLASSICS[st().classic!];
  ok(v.phase === "brief" && v.classic?.id === c.id && c.set === "en" && !v.scene && !v.pk && !v.options, "an English famous scene: no culprit, no duel");
  ok(v.classic!.beats.length === c.beats.length && v.classic!.setup.zh === c.setup.zh && v.classic!.year === c.year, "what happens and how it goes, on every phone");
  ok(
    v.cast.length >= 2 && v.cast.length <= 3 && v.cast.every((x, j) => x.role.zh === c.roles[st().roles[j]].name.zh && x.brief.zh === c.roles[st().roles[j]].play.zh && x.first?.zh === c.roles[st().roles[j]].first.zh),
    "every part, how to play it and the line it opens with",
  );
  const lo = Math.min(c.min ?? c.roles.length, c.roles.length);
  ok(st().roles.length === v.cast.length && c.roles.slice(0, Math.min(lo, v.cast.length)).every((_, i) => st().roles.includes(i)), "the parts the moment can't do without come first");
  ok(st().culprit === null && v.cast.every((x) => { const me = t.view<V>(x.pid).me; return !!me && !me.culprit && !me.secret.zh && !me.task.zh; }), "nobody's a culprit, and nothing is secret");
  ok(pkSeeUrl(v.classic!.set, v.classic!.see).startsWith("https://www.youtube.com/results?search_query="), "the original, to find on YouTube");
  for (const x of v.cast) t.g(x.pid, "ready");
  v = t.view<V>("p4");
  ok(v.phase === "act" && v.actMs === 300_000 + (v.cast.length - 2) * 30_000 && !v.twistAt, "five minutes, half a minute more for each actor past two, and no plot twist");
  t.advance(v.actMs + 1000);
  ok(t.view<V>("p4").phase === "vote" && !t.view<V>("p4").twist, "time's up: the vote");
  const cast = st().cast;
  const aud = t.ids.filter((id) => !cast.includes(id));
  const stars = Object.fromEntries(cast.map((id, i) => [id, i === 0 ? 5 : 2]));
  t.g(aud[0], "vote", { guess: cast[0], stars });
  ok(t.view<V>(aud[0]).myVote?.guess === null, "there's nobody to guess: only the stars count");
  for (const a of aud.slice(1)) t.g(a, "vote", { stars });
  v = t.view<V>("p4");
  ok(v.phase === "reveal" && v.result!.best.join() === cast[0] && v.result!.losers.join() === cast.slice(1).join() && !v.result!.right.length && !v.result!.caught, "most stars takes best actor; the fewest pay");
  ok(v.scores[cast[0]] === 5 && cast.slice(1).every((id) => v.scores[id] === 2), "each actor scores their stars");
  t.advance(STAMP_AFTER + 100);
  const pen = t.pens().at(-1);
  ok(!!pen && pen.note?.zh === c.title.zh && pen.who.join() === cast.slice(1).join(), "the penalty names the moment");
  t.g("p0", "next");
  ok(DRAMA_CLASSICS[st().classic!].id !== c.id && DRAMA_CLASSICS[st().classic!].set === "en", "the next act: another one, from the same films");

  // one volunteer, Chinese film and TV: a moment one person can carry
  const u = setup(4);
  u.act("p0", { a: "start", game: "drama" });
  u.g("p0", "config", { mode: "classic" });
  u.g("p1", "want", { want: "act" });
  ok(u.view<V>("p2").next?.lo === 1, "one volunteer: one goes up");
  u.g("p0", "start");
  const w = u.view<V>("p2");
  ok(w.cast.length === 1 && w.cast[0].pid === "p1" && w.classic?.set === "zh" && !w.options, "a famous scene played solo, from Chinese film and TV");
  ok(pkSeeUrl(w.classic!.set, w.classic!.see).startsWith("https://search.bilibili.com/all?keyword="), "the original, to find on Bilibili");
  u.g("p1", "ready");
  u.g("p1", "cut");
  for (const a of ["p0", "p2", "p3"]) u.g(a, "vote", { stars: { p1: 4 } });
  const r = u.view<V>("p2").result!;
  ok(r.stars.p1 === 4 && !r.best.length && !r.losers.length, "alone on stage: nobody to beat, and nobody pays");
});

test("drama: every famous scene in both languages, with its parts, its steps and a search for the original", () => {
  type V = V<"drama">;
  const bi = (x: { zh: string; en: string }) => !!x.zh.trim() && !!x.en.trim();
  const ids = new Set<string>();
  for (const c of DRAMA_CLASSICS) {
    ok(!ids.has(c.id), `${c.id}: one id`);
    ids.add(c.id);
    ok(bi(c.show) && bi(c.title) && bi(c.setup) && c.year > 1900 && c.year <= 2026, `${c.id}: the show, the moment and what happens, in both languages`);
    ok(c.beats.length >= 3 && c.beats.every(bi), `${c.id}: how it goes, step by step`);
    ok(c.roles.length >= 1 && c.roles.length <= 4 && c.roles.every((r) => bi(r.name) && bi(r.play) && bi(r.first)), `${c.id}: every part says how to play it and what to open with`);
    ok(new Set(c.roles.map((r) => r.name.zh)).size === c.roles.length && new Set(c.roles.map((r) => r.name.en)).size === c.roles.length, `${c.id}: no two parts with the same name`);
    ok(c.min === undefined || (Number.isInteger(c.min) && c.min >= 1 && c.min < c.roles.length), `${c.id}: the parts it can't do without`);
    // the famous line, not the script
    ok(c.roles.every((r) => r.first.zh.length <= 40 && r.first.en.length <= 90), `${c.id}: the opening lines stay short`);
    ok(c.see.trim().length >= 4, `${c.id}: something to search for`);
  }
  ok(DRAMA_CLASSIC_TIPS.length === 5 && DRAMA_CLASSIC_TIPS.every(bi) && bi(DRAMA_CSET_NAME.zh) && bi(DRAMA_CSET_NAME.en), "the tips and the two sets, in both languages");
  for (const set of ["zh", "en"] as const) {
    const list = DRAMA_CLASSICS.filter((c) => c.set === set && c.level === "all");
    ok(list.length >= 12, `${set}: ${list.length} famous scenes`);
    // the exact number who volunteer, one to four, at every table
    for (let k = 1; k <= 4; k++) {
      const t = setup(6);
      t.act("p0", { a: "start", game: "drama" });
      t.g("p0", "config", { mode: "classic", cset: set });
      t.ids.forEach((id, i) => t.g(id, "want", { want: i < k ? "act" : "watch" }));
      t.g("p0", "start");
      const v = t.view<V>("p5");
      ok(v.classic?.set === set && v.cast.length === k && v.cast.every((x) => t.view<V>("p5").want?.[x.pid] === "act"), `${set}: ${k} volunteers, ${k} on stage`);
    }
  }
  // more volunteers than any famous scene has parts: four go up
  const t = setup(6);
  t.act("p0", { a: "start", game: "drama" });
  t.g("p0", "config", { mode: "classic" });
  for (const id of t.ids) t.g(id, "want", { want: "act" });
  ok(t.view<V>("p1").next?.lo === 4, "six volunteers: the biggest famous scene takes four");
  t.g("p0", "start");
  const v = t.view<V>("p1");
  ok(v.cast.length === 4 && !!v.peer === false, "four on stage, two watch and vote");
});

test("drama: the live sound can be switched off before and during, and the music knows when the story turns", () => {
  type V = V<"drama">;
  const t = setup(4);
  t.act("p0", { a: "start", game: "drama" });
  ok(t.view<V>("p1").scape === true, "on, to begin with");
  t.g("p1", "config", { scape: false });
  ok(t.view<V>("p1").scape === true, "only the host sets the table");
  t.g("p0", "config", { mode: "show", scape: false, total: 2 });
  ok(t.view<V>("p1").scape === false, "off, before the show");
  t.g("p0", "config", { scape: true });
  t.g("p0", "start");
  const cast = t.view<V>("p0").cast.map((c) => c.pid);
  for (const c of cast) t.g(c, "ready");
  let v = t.view<V>("p0");
  ok(v.phase === "act" && !!v.cue && !v.cue.turned, "the act is on, and hasn't turned");
  const out = t.ids.find((id) => id !== "p0" && !cast.includes(id));
  if (out) t.g(out, "scape", { on: false });
  ok(t.view<V>("p0").scape === true, "not for the audience to switch");
  t.g(cast[0], "scape", { on: false });
  ok(t.view<V>("p0").scape === false, "an actor can, in the middle");
  t.g("p0", "scape", { on: "yes" });
  ok(t.view<V>("p0").scape === false, "on or off, nothing else");
  t.g("p0", "scape", { on: true });
  while ((v = t.view<V>("p0")).cue && v.cue!.i < v.cue!.twist!) {
    t.advance(2000);
    t.g("p0", "cue", { at: v.cue!.i });
  }
  ok(v.cue!.turned === clock && !!v.twist, "it turns as the twist lands");
  const turned = v.cue!.turned;
  t.advance(3000);
  t.g("p0", "cue", { at: v.cue!.i });
  t.g("p0", "cue", { at: t.view<V>("p0").cue!.i, back: true });
  ok(t.view<V>("p0").cue!.turned === turned, "once, however they go back and forth");
  // a famous scene has no twist: with its third step
  const c = setup(4);
  c.act("p0", { a: "start", game: "drama" });
  c.g("p0", "config", { mode: "classic", total: 2 });
  c.g("p0", "start");
  for (const p of c.view<V>("p0").cast.map((x) => x.pid)) c.g(p, "ready");
  c.g("p0", "cue", { at: 0 });
  ok(!c.view<V>("p0").cue?.turned, "not at the second step");
  c.advance(4000);
  c.g("p0", "cue", { at: 1 });
  ok(c.view<V>("p0").cue?.turned === clock, "at the third");
});

test("drama: a famous scene's original on the big screen, worked from the phones; and its steps read out", () => {
  type V = V<"drama">;
  const t = setup(4);
  const s = () => t.eng.d.game!.s as { cast: string[]; classic: number | null };
  t.eng.screenHello("tv-1", false);
  t.eng.setScreens(1);
  t.act("p0", { a: "start", game: "drama" });
  t.g("p0", "config", { mode: "classic", cset: "zh", total: 2, steps: false });
  ok(t.view<V>("p1").steps === false, "the host turns the steps' voice off before the show");
  t.g("p0", "config", { steps: true });
  t.g("p1", "want", { want: "act" });
  t.g("p2", "want", { want: "act" });
  t.g("p0", "start");
  let v = t.view<V>("p3");
  ok(v.phase === "brief" && !v.film && v.steps === true && (v.classic?.clips?.length ?? 0) >= 1, "a famous scene, and where its original is");
  // (one with another scene before it in the upload, and a spare that starts elsewhere)
  s().classic = DRAMA_CLASSICS.findIndex((c) => c.id === "zh-infernal-affairs-rooftop");
  const cast = [...s().cast];
  const first = v.endsAt;
  t.advance(20_000);
  t.g("p3", "film", { do: "open" });
  v = t.view<V>("p0");
  ok(!!v.film && v.film.n === 0 && !v.film.paused && v.film.vol === 70 && v.film.from === 0, "anyone at the table puts it on");
  t.g("p3", "film", { do: "vol", vol: 90 });
  t.g("p0", "film", { do: "vol", vol: 400 });
  ok(t.view<V>("p1").film?.vol === 100, "louder, and no louder than it goes");
  t.advance(30_000);
  t.g("p1", "film", { do: "pause" });
  t.advance(10_000);
  ok(t.view<V>("p1").film?.paused === true && t.view<V>("p1").film?.from === 30, "paused where it was");
  // 退 10 秒, 进 10 秒: from any phone, paused or not, and never past either end
  t.g("p2", "film", { do: "back" });
  ok(t.view<V>("p1").film?.from === 20 && t.view<V>("p1").film?.paused === true && t.view<V>("p1").film?.hops === 1, "ten seconds back, still paused");
  t.g("p1", "film", { do: "play" });
  t.advance(5000);
  t.g("p3", "film", { do: "on" });
  ok(t.view<V>("p1").film?.from === 35 && t.view<V>("p1").film?.hops === 2, "ten on, from wherever it has got to");
  for (let i = 0; i < 6; i++) t.g("p3", "film", { do: "back" });
  ok(t.view<V>("p1").film?.from === 0, "no further back than the start");
  const [clip, spare] = t.view<V>("p1").classic!.clips!;
  ok(clipFrom(clip) > 60 && clipFrom(spare) === 0 && clipRuns(clip)! < clip[1]! - clipFrom(clip), "(the scene is only a part of that upload)");
  for (let i = 0; i < 95; i++) t.g("p3", "film", { do: "on" });
  ok(t.view<V>("p1").film?.from === clipRuns(clip)! - 2 && t.view<V>("p1").phase === "brief", "and it stops short of the scene's end, not the upload's");
  t.advance(30_000);
  ok(clock > first && t.view<V>("p1").phase === "brief", "the curtain waits for it");
  for (const c of cast) t.g(c, "ready");
  ok(t.view<V>("p1").phase === "brief" && !!t.view<V>("p1").film, "even when they've all read their cards");
  ok(!t.eng.screenAct("tv-1", { x: "film", n: 1, is: "over" }) && !t.eng.screenAct("tv-1", { x: "cut" }), "the big screen only speaks for the clip it's on, and only of that");
  t.eng.screenAct("tv-1", { x: "film", n: 0, is: "over" });
  t.eng.flush();
  v = t.view<V>("p1");
  ok(v.phase === "act" && !v.film, "it's over: up goes the curtain");
  // the steps, during the act
  const out = t.ids.find((id) => !cast.includes(id) && id !== "p0")!;
  t.g(out, "steps", { on: false });
  ok(t.view<V>("p1").steps === true, "not the audience's to switch off");
  t.g(cast[0], "steps", { on: false });
  ok(t.view<V>("p1").steps === false, "an actor can, in the middle of it");
  t.g("p0", "steps", { on: true });
  t.advance(5000);
  const at = t.view<V>("p1").cue!.at;
  t.g(cast[0], "cue", { at: 0, again: true });
  ok(t.view<V>("p1").cue!.i === 0 && t.view<V>("p1").cue!.at > at, "once more: the same step from the top");
  t.g("p1", "film", { do: "open" });
  ok(!t.view<V>("p1").film, "no original in the middle of the act");
  t.g(cast[0], "cut");
  for (const id of t.ids.filter((x) => !cast.includes(x))) t.g(id, "vote", { stars: Object.fromEntries(cast.map((c) => [c, 4])) });
  ok(t.view<V>("p1").phase === "reveal", "the stars");
  t.g("p2", "film", { do: "open" });
  ok(!!t.view<V>("p1").film, "and then the original, to compare");
  // one that won't play: the spare, then nothing
  const n = t.view<V>("p1").classic!.clips!.length;
  for (let i = 0; i < n; i++) t.eng.screenAct("tv-1", { x: "film", n: i, is: "bad" });
  t.eng.flush();
  ok(t.view<V>("p1").film?.say === "bad" && t.view<V>("p1").film?.n === n - 1, "neither plays here: it says so");
  t.g("p0", "film", { do: "close" });
  ok(!t.view<V>("p1").film && t.view<V>("p1").phase === "reveal", "closed from a phone");
  t.g("p2", "film", { do: "open" });
  t.advance(STAMP_AFTER + 100);
  t.g("p0", "next");
  ok(t.view<V>("p1").phase === "brief" && !t.view<V>("p1").film, "the next act takes it off");

  // no big screen: whoever is watching on their own phone has the curtain wait for them
  const u = setup(4);
  u.act("p0", { a: "start", game: "drama" });
  u.g("p0", "config", { mode: "classic" });
  u.g("p0", "start");
  const ends = u.view<V>("p0").endsAt;
  u.g("p3", "film", { do: "mine", secs: 120 });
  ok(u.view<V>("p0").endsAt >= ends + 100_000 - 1000 && !u.view<V>("p0").film, "two minutes of film, and a while to read the card again");
  u.g("p3", "film", { do: "mine", secs: 99_999 });
  ok(u.view<V>("p0").endsAt <= clock + 16 * 60_000, "never for ever");
  ok(u.view<V>("p0").dealtAt! <= clock, "and the lots aren't drawn again for it");
});

test("drama: read aloud: one reader, the host's set and kinds, the words for everyone once the reading starts, under three stars pays", () => {
  type V = V<"drama">;
  const t = setup(5);
  const st = () => t.eng.d.game!.s as { cast: string[]; read: number | null; culprit: string | null };
  t.act("p0", { a: "start", game: "drama" });
  ok(t.view<V>("p1").rset === "zh" && t.view<V>("p1").rkinds?.length === 0, "Chinese internet and every kind until the host says otherwise");
  t.g("p0", "config", { mode: "read", rset: "en", rkinds: ["deadpan", "cry", "nonsense"], total: 3 });
  t.g("p1", "config", { rset: "zh", rkinds: [] });
  let v = t.view<V>("p1");
  ok(v.mode === "read" && v.rset === "en" && v.rkinds?.join() === "cry,deadpan", "the host picks the English set and two kinds (in order, nothing made up); a guest can't change them");
  ok(v.next?.ok && v.next.auto && v.next.lo === 1 && v.next.hi === 1, "nobody has said: one of them reads");
  t.g("p2", "want", { want: "act" });
  t.g("p0", "start");
  v = t.view<V>("p1");
  const piece = DRAMA_READINGS[st().read!];
  ok(v.phase === "brief" && st().cast.join() === "p2" && v.cast.length === 1 && v.cast[0].pid === "p2", "the volunteer reads, alone");
  ok(piece.set === "en" && ["cry", "deadpan"].includes(piece.kind) && v.read?.id === piece.id && v.read.kind === piece.kind, "a piece from the host's set and kinds");
  ok(!v.scene && !v.pk && !v.classic && !v.options && st().culprit === null, "no culprit, no duel, no famous scene");
  const kind = DRAMA_READ_KINDS.find((k) => k.key === piece.kind)!;
  ok(v.read!.title.zh === piece.title.zh && v.read!.how.en === piece.how.en && v.cast[0].role.zh === kind.name.zh && v.cast[0].brief.zh === piece.how.zh, "everyone sees the title, the kind and how to read it");
  ok(v.read!.lines.length === 0 && t.view<V>("p2").read!.lines.length === piece.lines.length, "the words: only the reader has them while reading it over");
  const me = t.view<V>("p2").me;
  ok(!!me && !me.culprit && !me.secret.zh && !me.task.zh, "nothing secret on the reader's card");
  t.g("p1", "ready");
  ok(t.view<V>("p1").phase === "brief", "only the reader says they're ready");
  t.g("p2", "ready");
  v = t.view<V>("p1");
  ok(v.phase === "act" && v.actMs === 300_000 && !v.twistAt && v.read!.lines.length === piece.lines.length, "five minutes at most, no twist, and every phone can follow along");
  // it goes by itself: the reader's phone says which line they've got to
  t.g("p2", "cue", { at: 0, to: 2 });
  ok(t.view<V>("p1").cue?.i === 2, "the reader is on the third line: everyone sees it");
  t.g("p2", "cue", { at: 0, to: 1 });
  ok(t.view<V>("p1").cue?.i === 1, "a tap on a word further up: back to that line (whatever the phone last knew)");
  t.g("p1", "cue", { at: 1, to: 3 });
  t.g("p2", "cue", { at: 1, to: 99 });
  t.g("p2", "cue", { at: 1, to: -1 });
  t.g("p2", "cue", { at: 1, to: 1.5 });
  t.g("p2", "cue", { at: 1, to: "2" });
  ok(t.view<V>("p1").cue?.i === 1 && t.view<V>("p1").phase === "act", "not from the audience, and not to a line there isn't");
  t.g("p0", "cue", { at: 1 });
  ok(t.view<V>("p1").cue?.i === 2, "the host can still move it on a line");
  t.g("p2", "cut");
  ok(t.view<V>("p1").phase === "vote", "the reader says when they're done");
  t.g("p1", "vote", { guess: "p2", stars: { p2: 2 } });
  ok(t.view<V>("p1").myVote?.guess === null, "nobody to guess: only the stars count");
  t.g("p2", "vote", { stars: { p2: 5 } });
  ok(!t.view<V>("p2").myVote, "the reader doesn't rate themselves");
  for (const a of ["p0", "p3"]) t.g(a, "vote", { stars: { p2: 2 } });
  ok(t.view<V>("p1").phase === "vote", "still waiting on one");
  t.g("p4", "vote", { stars: { p2: 3 } });
  v = t.view<V>("p1");
  ok(v.phase === "reveal" && v.result!.stars.p2 === 2.3 && v.result!.losers.join() === "p2" && !v.result!.best.length, `under ${DRAMA_READ_PASS} stars on average: the reader pays`);
  ok(v.scores.p2 === 2, "and scores their stars");
  t.advance(STAMP_AFTER + 100);
  const pen = t.pens().at(-1);
  ok(!!pen && pen.who.join() === "p2" && pen.note?.en === piece.title.en, "the penalty names the piece");

  // the next act: another volunteer goes first, with the other kind
  t.g("p3", "want", { want: "act" });
  t.g("p0", "next");
  v = t.view<V>("p1");
  const second = DRAMA_READINGS[st().read!];
  ok(st().cast.join() === "p3", "two volunteers: whoever has read least goes first");
  ok(second.id !== piece.id && second.set === "en" && second.kind !== piece.kind && ["cry", "deadpan"].includes(second.kind), "another piece, and the kinds take turns");
  t.g("p3", "ready");
  t.g("p3", "cue", { at: 0, to: second.lines.length });
  ok(t.view<V>("p1").phase === "vote", "past the last line, the reading is over");
  for (const a of ["p0", "p1", "p2", "p4"]) t.g(a, "vote", { stars: { p3: 5 } });
  v = t.view<V>("p1");
  ok(v.result!.stars.p3 === 5 && v.result!.best.join() === "p3" && !v.result!.losers.length && v.awards.p3 === 1, "five stars from everyone takes the trophy, and nobody pays");

  // exactly three passes; a skip brings another piece for the same reader
  const u = setup(4);
  u.act("p0", { a: "start", game: "drama" });
  u.g("p0", "config", { mode: "read", rset: "both" });
  u.g("p0", "start");
  const ust = () => u.eng.d.game!.s as { cast: string[]; read: number | null };
  const firstPiece = DRAMA_READINGS[ust().read!];
  ok(firstPiece.set === "both" && ust().cast.length === 1, "nobody volunteered: one of them reads a piece that works for both");
  u.g("p1", "want", { want: "act" });
  u.g("p0", "skip");
  const reader = "p1";
  ok(ust().cast.join() === reader && DRAMA_READINGS[ust().read!].id !== firstPiece.id, "another piece, and now the volunteer reads it");
  u.g(reader, "ready");
  u.advance(300_000 + 1000);
  ok(u.view<V>("p0").phase === "vote", "time's up: the vote");
  for (const a of u.ids.filter((id) => id !== reader)) u.g(a, "vote", { stars: { [reader]: 3 } });
  const r = u.view<V>("p0").result!;
  ok(r.stars[reader] === 3 && !r.losers.length && !r.best.length, "exactly three stars passes");
});

test("drama: read aloud: eleven kinds in three sets, three or more of each, every piece in both languages", () => {
  const bi = (x: { zh: string; en: string }) => !!x.zh.trim() && !!x.en.trim();
  const cjk = /[一-鿿]/;
  const kinds = DRAMA_READ_KINDS.map((k) => k.key);
  // the protocol and the data name the same kinds and sets
  const protoKinds: Record<DramaReadKind, true> = { cry: true, deadpan: true, breakup: true, court: true, anchor: true, rant: true, melodrama: true, sell: true, sorry: true, voice: true, deep: true };
  const protoSets: Record<DramaReadSet, true> = { zh: true, en: true, both: true };
  ok(kinds.length === 11 && new Set(kinds).size === 11 && kinds.every((k) => protoKinds[k]) && Object.keys(protoKinds).length === kinds.length, "eleven kinds, the same in the protocol");
  ok(DRAMA_READ_KINDS.every((k) => bi(k.name) && bi(k.how) && bi(k.ask)), "every kind: its name, how to read it and what the stars are for, in both languages");
  ok(Object.keys(DRAMA_RSET_NAME).every((s) => protoSets[s as DramaReadSet]) && Object.values(DRAMA_RSET_NAME).every(bi), "three sets, named in both languages");
  ok(DRAMA_READ_TIPS.length === 5 && DRAMA_READ_TIPS.every(bi), "five tips for a first-time reader");
  const ids = new Set<string>();
  for (const r of DRAMA_READINGS) {
    ok(!ids.has(r.id) && r.id.startsWith(`${r.set}-`), `${r.id}: one id, named for its set`);
    ids.add(r.id);
    ok(bi(r.title) && bi(r.how) && r.lines.length >= 9 && r.lines.length <= 16 && r.lines.every(bi), `${r.id}: the title, how to read it and nine to sixteen lines, in both languages`);
    ok(cjk.test(r.title.zh) && cjk.test(r.how.zh) && r.lines.every((l) => cjk.test(l.zh)), `${r.id}: the Chinese is Chinese`);
    ok(!cjk.test(r.title.en) && !cjk.test(r.how.en) && r.lines.every((l) => !cjk.test(l.en)), `${r.id}: the English has no Chinese in it`);
    // a minute and a half or so out loud (the reader has two minutes), and it fits on a phone
    const zh = r.lines.map((l) => l.zh).join("").length;
    const en = r.lines.map((l) => l.en).join(" ").split(/\s+/).length;
    ok(zh >= 180 && zh <= 360 && en >= 110 && en <= 210, `${r.id}: a minute and a half or so to read (${zh} characters, ${en} words)`);
    ok(r.level === "all" || r.level === "spicy", `${r.id}: a spice level`);
  }
  for (const set of ["zh", "en", "both"] as const)
    for (const k of kinds) ok(DRAMA_READINGS.filter((r) => r.set === set && r.kind === k && r.level === "all").length >= 3, `${set}: three or more ${k} pieces for all ages`);
});

test("drama: music: the theme off stage, and on stage a piece of its own for every scene, famous scene, reading and duel", () => {
  const moods = new Set(DRAMA_MOODS);
  for (const id of Object.keys(DRAMA_SCENE_MOOD)) ok(DRAMA_SCENES.some((s) => s.id === id) && moods.has(DRAMA_SCENE_MOOD[id]), `${id}: a scene that exists, in a mood that does`);
  for (const id of Object.keys(DRAMA_CLASSIC_MOOD)) ok(DRAMA_CLASSICS.some((c) => c.id === id), `${id}: a famous scene that exists`);
  ok(DRAMA_CLASSICS.every((c) => moods.has(DRAMA_CLASSIC_MOOD[c.id])), "every famous scene has its mood");
  ok(DRAMA_READ_KINDS.every((k) => moods.has(DRAMA_READ_MOOD[k.key])), "every kind of reading has its mood");
  // a piece a phone can play: two times through four phrases of four bars, every hit inside its bar
  const playable = (name: string, p: ReturnType<typeof dramaCompose>) => {
    const bad = p.bars.flat().filter((h) => !(h.s >= 0 && h.s < p.steps && h.v > 0 && h.v <= 1 && (h.m === undefined || (h.m >= 28 && h.m <= 100)) && (h.d === undefined || h.d > 0)));
    ok(p.bars.length === 32 && (p.steps === 16 || p.steps === 12) && p.bpm >= 56 && p.bpm <= 140 && p.gain > 0 && !bad.length, `${name}: a piece that plays (${bad.length} bad hits)`);
  };
  playable("the theme", DRAMA_THEME);
  const tunes = new Map<string, string>();
  const own = (name: string, p: ReturnType<typeof dramaCompose>) => {
    playable(name, p);
    const tune = `${p.bpm}|` + p.bars.slice(0, 16).map((bar) => bar.map((h) => `${h.i}${h.s}:${h.m ?? ""}`).join(",")).join("|");
    ok(!tunes.has(tune), `${name}: music of its own (not ${tunes.get(tune)}'s)`);
    tunes.set(tune, name);
  };
  for (const s of DRAMA_SCENES) own(s.id, dramaActPiece({ mode: "show", scene: { id: s.id, kind: s.kind } as never, classic: null, read: null, pk: null }));
  for (const c of DRAMA_CLASSICS) own(c.id, dramaActPiece({ mode: "classic", scene: null, classic: { id: c.id } as never, read: null, pk: null }));
  for (const r of DRAMA_READINGS) own(r.id, dramaActPiece({ mode: "read", scene: null, classic: null, read: { id: r.id, kind: r.kind } as never, pk: null }));
  for (const line of DRAMA_PK_LINES) own(`duel: ${line.en}`, dramaActPiece({ mode: "pk", scene: null, classic: null, read: null, pk: { line, styles: {} } }));
  // a scene written at the table sounds like its kind; every phone composes the same piece
  for (const m of DRAMA_MOODS) for (let k = 0; k < 12; k++) playable(`${m} #${k}`, dramaCompose(m, dramaSeedOf(`${m}${k}`)));
  ok(JSON.stringify(dramaCompose("noir", 7)) === JSON.stringify(dramaCompose("noir", 7)), "the same seed, the same piece");
});

test("euchre: bots fill seats, legal play, hands score", () => {
  const t = setup(2);
  t.act("p0", { a: "start", game: "euchre" });
  let v = t.view<V<"euchre">>("p1");
  ok(v.phase === "setup" && v.seats[0].pid === "p0" && v.seats[2].pid === "p1" && v.seats[1].bot !== null, "two people are partners, bots opposite");
  t.g("p0", "seats", { mode: "rivals" });
  ok(t.view<V<"euchre">>("p1").seats[1].pid === "p1", "rivals: p1 moves next to p0");
  t.g("p0", "start");
  v = t.view<V<"euchre">>("p0");
  ok(v.hand.length === 5 && t.view<V<"euchre">>("p1").hand.length === 5, "five cards each");
  ok(v.hand.every((c) => !t.view<V<"euchre">>("p1").hand.includes(c)), "hands are private");
  // let everything run: humans pass/auto through the "slow" timer, bots play
  let guard = 0;
  while (t.view<V<"euchre">>("p0").phase !== "end" && guard++ < 3000) {
    const cur = t.view<V<"euchre">>("p0");
    const seat = cur.turn;
    const pid = cur.seats[seat].pid;
    if (pid && cur.phase !== "trick" && cur.phase !== "hand") {
      const mine = t.view<V<"euchre">>(pid);
      if (cur.phase === "play") t.g(pid, "move", { mv: { t: "play", card: mine.legal[0] } });
      else if (cur.phase === "discard") t.g(pid, "move", { mv: { t: "discard", card: mine.hand[0] } });
      else if (cur.phase === "bid2" && cur.dealer === seat) t.g(pid, "move", { mv: { t: "call", suit: (["S", "H", "D", "C"] as const).find((s) => !cur.upcard?.endsWith(s)) } });
      else t.g(pid, "move", { mv: { t: "pass" } });
    } else t.advance(7100);
  }
  v = t.view<V<"euchre">>("p0");
  ok(v.phase === "end" && v.winner !== null && Math.max(...v.score) >= 10, "played to ten");
});

test("euchre: moving seats, first to five, sorted hands", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "euchre" });
  let v = t.view<V<"euchre">>("p0");
  ok(v.seats[3].pid === null && v.seats[3].bot !== null, "three people, a bot in the last seat");
  t.g("p1", "sit", { seat: 3 });
  v = t.view<V<"euchre">>("p0");
  ok(v.seats[3].pid === "p1" && v.seats[1].pid === null, "p1 moves to the empty seat");
  t.g("p1", "target", { n: 5 });
  ok(t.view<V<"euchre">>("p0").target === 10, "only the host picks the target");
  t.g("p0", "target", { n: 5 });
  ok(t.view<V<"euchre">>("p2").target === 5, "first to five");
  t.g("p2", "stand");
  ok(t.view<V<"euchre">>("p0").seats[2].pid === null && t.view<V<"euchre">>("p2").mySeat === null, "p2 stands up to watch");
  t.g("p0", "start");
  v = t.view<V<"euchre">>("p0");
  ok(v.target === 5 && v.phase === "bid1", "the game keeps the target");
  ok(t.view<V<"euchre">>("p2").hand.length === 0, "a watcher sees no cards");
  ok(sortHand(["9S", "AH", "KC", "QD", "10H", "QS", "JD"], "H").join(" ") === "JD AH 10H QS 9S QD KC", "trump first with the left bower, then colors alternate");
  ok(sortHand(["9D", "AC", "KH", "JS", "QS"], "C").join(" ") === "JS AC KH QS 9D", "black trump: clubs, hearts, spades, diamonds");
});

test("euchre: a phone that drops on its turn gets the computer after 15 s, one that's back gets 75 s", () => {
  const t = setup(4);
  t.act("p0", { a: "start", game: "euchre" });
  t.g("p0", "start");
  const at = () => {
    const v = t.view<V<"euchre">>("p0");
    return { phase: v.phase, turn: v.turn, pid: v.seats[v.turn].pid };
  };
  const a = at();
  ok(a.phase === "bid1" && a.pid, "a person bids first");
  t.advance(20_000);
  ok(at().turn === a.turn, "an open phone isn't hurried after 20 s");
  t.eng.setOnline(a.pid!, false);
  t.eng.flush();
  t.advance(16_000);
  const b = at();
  ok(b.turn !== a.turn, "dropped on its turn: the computer has played for it within 16 s");
  // the next one drops and comes straight back: the usual time again
  t.eng.setOnline(b.pid!, false);
  t.eng.flush();
  t.advance(5_000);
  ok(t.eng.hello(b.pid!, "Back", false) === null, "back at the table");
  t.eng.flush();
  t.advance(20_000);
  ok(at().turn === b.turn, "back in time: not hurried");
});

/** a steady stream of numbers, so a failing deal can be dealt again */
const euRand = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
/** a hand under way, made up: only what the test is about differs */
const euState = (over: Partial<EState>): EState => ({
  ...euNew(euRand(1), 0, 10),
  dealer: 0, turn: 0, phase: "bid1", upcard: "QH", kitty: ["AS", "9H", "10H"], bids: [],
  hands: [["JH", "JD", "AH", "KH", "9S"], ["9D", "10D", "QS", "KC", "AC"], ["10C", "9C", "QD", "KS", "AD"], ["10S", "JS", "QC", "JC", "KD"]],
  ...over,
});

test("euchre: the computer players' sums: every card known, the best line is the best there is", () => {
  const rand = euRand(7);
  const next = (s: number, sitter: number | null) => ((s + 1) % 4 === sitter ? (s + 2) % 4 : (s + 1) % 4);
  // the long way: every order of play there is
  const brute = (hands: string[][], turn: number, trick: { seat: number; card: string }[], trump: "S" | "H" | "D" | "C", sitter: number | null, makers: 0 | 1): number => {
    if (trick.length === (sitter === null ? 4 : 3)) {
      const w = euWinner(trick, trump);
      const one = euTeam(w) === makers ? 1 : 0;
      return hands[w].length ? one + brute(hands, w, [], trump, sitter, makers) : one;
    }
    const all = euLegal(hands[turn], trick, trump).map((c) => brute(hands.map((h, i) => (i === turn ? h.filter((x) => x !== c) : h)), next(turn, sitter), [...trick, { seat: turn, card: c }], trump, sitter, makers));
    return euTeam(turn) === makers ? Math.max(...all) : Math.min(...all);
  };
  let same = 0;
  for (let k = 0; k < 60; k++) {
    const d = euDeck().map((c) => ({ c, r: rand() })).sort((a, b) => a.r - b.r).map((x) => x.c);
    const sitter = k % 5 === 0 ? Math.floor(rand() * 4) : null;
    const hands = [0, 1, 2, 3].map((i) => (i === sitter ? [] : d.slice(i * 3, i * 3 + 3)));
    const trump = EU_SUITS[Math.floor(rand() * 4)];
    let turn = Math.floor(rand() * 4);
    if (turn === sitter) turn = (turn + 1) % 4;
    const makers = (sitter === null ? Math.floor(rand() * 2) : sitter % 2) as 0 | 1;
    const bit = euBits(trump);
    const got = new EuSolver(makers, sitter).from(hands.map((h) => h.reduce((a, c) => a | bit[c], 0)), turn, 0, 0, turn, 0);
    if (got === brute(hands, turn, [], trump, sitter, makers)) same++;
  }
  ok(same === 60, `${same} of 60 deals the same as trying everything`);
});

test("euchre: 200 games between computer players: always by the rules, rarely stuck, and every trick counted", () => {
  let hands = 0;
  let stuck = 0;
  let euchres = 0;
  for (let g = 1; g <= 200; g++) {
    const rand = euRand(g);
    const st = euNew(rand, g % 4, 10);
    let guard = 0;
    while (st.phase !== "end" && guard++ < 4000) {
      if (st.phase === "hand") euNext(st, rand);
      else if (st.phase === "trick") {
        euCollect(st);
        if (!st.result) continue;
        hands++;
        if (st.result.euchre) euchres++;
        const last = st.bids[st.bids.length - 1];
        if (last.act === "call" && last.seat === st.dealer) stuck++;
        ok(st.seen!.length === (st.sitter === null ? 20 : 15) && new Set(st.seen!.map((p) => p.card)).size === st.seen!.length, "every card played is remembered, once");
      } else ok(euApply(st, st.turn, euBot(st, st.turn)), `a move the rules allow (${st.phase})`);
    }
    ok(st.phase === "end", "played to ten");
    ok(st.tally!.taken.reduce((a, b) => a + b, 0) === st.handNo * 5, "the tally has every trick of the game");
    ok(st.tally!.named.reduce((a, b) => a + b, 0) === st.handNo && st.tally!.made.every((n, i) => n <= st.tally!.named[i]), "...and who named trump, and how often it came off");
  }
  // (before, two hands in five went all the way round to a dealer who had to take what was left)
  ok(stuck / hands < 0.02, `the dealer is left with it in ${((100 * stuck) / hands).toFixed(1)}% of hands`);
  ok(euchres / hands > 0.08 && euchres / hands < 0.25, `a call goes wrong in ${((100 * euchres) / hands).toFixed(1)}% of hands: not timid, not wild`);
});

test("euchre: what your partner whispers: a move you may make, for the reason it gives", () => {
  // both bowers, the ace and the king of the suit turned up, and the card comes to you
  const strong = euState({});
  const a = euAdvise(euMind(strong, 0))!;
  ok(a.move.t === "order" && a.move.alone === true && a.why.k === "up-right", "the four biggest trumps: take it, alone");
  const weak = euState({ turn: 1, dealer: 0 });
  const b = euAdvise(euMind(weak, 1))!;
  ok(b.move.t === "pass" && b.why.k === "no-few", "no hearts at all: pass, too few");
  // everyone passed twice: the dealer has to name one, and never the suit turned down
  const last = euState({ phase: "bid2", hands: [["9S", "10C", "9D", "QS", "10D"], ["JH", "JD", "AH", "KH", "AC"], ["10S", "9C", "QD", "KS", "AD"], ["JC", "JS", "QC", "KC", "KD"]] });
  const c = euAdvise(euMind(last, 0))!;
  ok(c.move.t === "call" && c.move.suit !== "H", "the dealer is told to name one");
  ok(euApply(last, 0, c.move), "...and may");
  // two hearts in hand, and the nine on the table is the third: it says which, and that it isn't held yet
  const e = euAdvise(euMind(euState({ upcard: "9H", hands: [["AH", "KH", "AS", "9D", "10D"], ["JH", "10H", "QS", "KC", "AC"], ["10C", "9C", "QD", "KS", "AD"], ["10S", "JS", "QC", "JC", "KD"]] }), 0))!;
  ok(e.move.t === "order" && e.why.k === "up-many" && e.why.n === 3 && e.why.mine && !e.why.jack, `three with the one turned up (${JSON.stringify(e.why)})`);
  // two spades and the jack of clubs make three, which nobody new would count
  const f = euAdvise(euMind(euState({ phase: "bid2", hands: [["AS", "KS", "JC", "9D", "10D"], ["9H", "10H", "QS", "KC", "AC"], ["10C", "9C", "QD", "KH", "AD"], ["10S", "JS", "QC", "JD", "KD"]] }), 0))!;
  ok(f.move.t === "call" && f.move.suit === "S" && f.why.k === "call-many" && f.why.n === 3 && f.why.left, `three with the other jack (${JSON.stringify(f.why)})`);
  // a full hand to throw one from
  const six = euState({ phase: "discard", trump: "H", maker: 0, hands: [["JH", "JD", "AH", "KH", "QH", "9S"], ["9D", "10D", "QS", "KC", "AC"], ["10C", "9C", "QD", "KS", "AD"], ["10S", "JS", "QC", "JC", "KD"]] });
  const d = euAdvise(euMind(six, 0))!;
  ok(d.move.t === "discard" && d.move.card === "9S" && d.why.k === "bury-void", "the lone nine goes, and why");
  // last to play, their ace on the table, one trump in hand: take it
  const m = euMind(euState({ phase: "play", trump: "H", maker: 1, dealer: 3, turn: 3, upcard: "9H", hands: [["9C"], ["9D"], ["10C"], ["9H", "KD"]], trick: [{ seat: 0, card: "AC" }, { seat: 1, card: "QC" }, { seat: 2, card: "JS" }] }), 3);
  const w = new EuWeigher(m, euRand(3));
  for (let i = 0; i < 24; i++) w.more();
  ok(w.ranked()[0].card === "9H" && euWhy(m, "9H").k === "win-last", "the little trump takes their ace");
  ok(euWhy(m, "KD").k === "cant-win", "the king of another suit can't");
});

test("euchre: each seat sees its own: what the dealer buried, what is over, how hard a card fell", () => {
  const t = setup(4);
  t.act("p0", { a: "start", game: "euchre" });
  t.g("p0", "start");
  const turnOf = () => t.view<V<"euchre">>("p0").turn;
  const pidOf = (seat: number) => t.view<V<"euchre">>("p0").seats[seat].pid!;
  const up = t.view<V<"euchre">>("p0").upcard!;
  t.g(pidOf(turnOf()), "move", { mv: { t: "order" } });
  const dealer = pidOf(t.view<V<"euchre">>("p0").dealer);
  const mine = t.view<V<"euchre">>(dealer).hand;
  ok(mine.length === 6 && mine.includes(up), "the dealer holds the card that was turned up");
  const thrown = mine.find((c) => c !== up)!;
  t.g(dealer, "move", { mv: { t: "discard", card: thrown } });
  const others = ["p0", "p1", "p2", "p3"].filter((p) => p !== dealer);
  ok(t.view<V<"euchre">>(dealer).buried === thrown, "the dealer remembers what they threw away");
  ok(others.every((p) => t.view<V<"euchre">>(p).buried === null && !JSON.stringify(t.view<V<"euchre">>(p)).includes(`"${thrown}"`)), "nobody else is told");
  ok(others.every((p) => t.view<V<"euchre">>(p).turned === up), "everyone saw what was turned up");
  // a card thrown down hard: everyone's screen knows how hard, and only in tenths, never more than one
  const first = pidOf(turnOf());
  t.g(first, "move", { mv: { t: "play", card: t.view<V<"euchre">>(first).legal[0], hit: 7.1234 } });
  ok(t.view<V<"euchre">>(others[0]).trick[0].hit === 1, "harder than hard is as hard as it gets");
  const second = pidOf(turnOf());
  t.g(second, "move", { mv: { t: "play", card: t.view<V<"euchre">>(second).legal[0], hit: 0.4321 } });
  ok(t.view<V<"euchre">>("p0").trick[1].hit === 0.4, "in tenths");
  const third = pidOf(turnOf());
  t.g(third, "move", { mv: { t: "play", card: t.view<V<"euchre">>(third).legal[0], hit: "very" } });
  ok(t.view<V<"euchre">>("p0").trick[2].hit === undefined, "anything else is just a card put down");
  // the whisper works from that view and nothing else
  const st = euState({ phase: "play", trump: "H", maker: 0, turn: 1, seen: [], hands: [["JH", "JD", "AH", "KH", "QH"], ["9D", "10D", "QS", "KC", "AC"], ["10C", "9C", "QD", "KS", "AD"], ["10S", "JS", "QC", "JC", "KD"]], buried: "9S" });
  const seats = [0, 1, 2, 3].map((i) => ({ pid: `p${i}`, bot: null }));
  ok(euMindOfView(euView(st, null, seats)) === null, "no seat, no whisper");
  const m = euMindOfView(euView(st, 1, seats))!;
  ok(m.buried === null && m.hand.join() !== st.hands[0].join() && JSON.stringify(m).indexOf("JH") < 0, "a seat's mind holds no one else's cards");
});

test("euchre: the table takes its time over a deal and a call, and no longer", () => {
  const half = () => 0.5;
  const deal = euPause(euState({}), half);
  const later = euPause(euState({ bids: [{ seat: 1, act: "pass" }] }), half);
  ok(deal > later + 1500 && later < 1100, `nobody bids while the cards are in the air (${deal} ms, then ${later})`);
  ok(euPause(euState({ phase: "discard", trump: "H", maker: 1 }), half) > later + 1000, "nor while trump is being announced");
  ok(euPause(euState({ phase: "trick", trump: "H", maker: 1 }), half) >= 1300, "a finished trick lies there long enough to be seen");
});

test("player ids: plain characters, never an object's own key", () => {
  const e = new RoomEngine(freshRoom("ABCD", clock), host);
  ok(e.hello("constructor", "x", true) === "bad", "constructor refused");
  ok(e.hello("__proto__", "x", true) === "bad", "__proto__ refused");
  ok(e.hello("a b", "x", true) === "bad", "spaces refused");
  ok(e.hello("p1x9z", "x", true) === null, "a phone id is fine");
});

test("big screen: opens a table, phones sit down, first one hosts", () => {
  const e = new RoomEngine(freshRoom("TVTV", clock), host);
  ok(e.screenHello("tv-abc123", true, "punchline") === null, "a screen opens a fresh table");
  e.setScreens(1);
  e.flush();
  ok(e.exists && e.d.seats.length === 0 && e.d.front === ONLINE_GAMES.indexOf("punchline"), "the table exists with the game queued, nobody seated");
  ok(e.hello("p1", "Amy", false) === null && e.d.host === "p1", "the first phone sits down and hosts");
  ok(e.hello("p2", "Ben", false) === null && e.d.host === "p1", "the second one just sits");
  ok(e.view("tv-abc123").screens === 1 && e.view("p2").screens === 1, "everyone knows a screen is watching");
  ok(e.screenHello("tv-other1", true) === "exists", "another screen can't open the same code");
  ok(e.screenHello("tv-abc123", true) === null, "the screen that opened it can say hello again");
  ok(e.screenHello("tv-other1", false) === null, "a second screen can watch");
  e.hello("p3", "Cat", false);
  e.act("p1", { a: "start", game: "punchline" });
  const tv = e.view("tv-abc123").game as V<"punchline">;
  ok(tv.phase === "write" && tv.mine.length === 0 && tv.players.length === 3, "the screen sees the game, writes nothing");
});

test("big screen: another table can have it while nobody is at the one it shows", () => {
  const e = new RoomEngine(freshRoom("TVTW", clock), host);
  ok(e.handOver === "screen", "a table nobody opened has no screen to give");
  e.screenHello("tv-abc123", true);
  e.setScreens(1);
  ok(e.handOver === "ok" && e.info().screens === 1 && e.info().seated === 0, "a TV that has just opened: whoever scans it first can bring their table, and its door says it is a screen");
  e.hello("p1", "Amy", false);
  ok(e.handOver === "taken", "somebody sat down at it: it's theirs");
  e.setOnline("p1", false);
  ok(e.handOver === "ok" && e.info().seated === 1, "left on since last week, nobody there any more: tonight's table can have it");
  e.setScreens(0);
  ok(e.handOver === "screen", "the TV is off");
});

test("punchline: a host tap only moves the step it was made on", () => {
  // (the prompts are dealt from the shared random sequence: put it back, or every prompt added here deals the later games other cards)
  const seedWas = seed;
  const diceAfter = seed;
  const t = setup(4);
  t.act("p0", { a: "start", game: "punchline" });
  for (const pid of t.ids) for (const m of t.view<V<"punchline">>(pid).mine) t.g(pid, "answer", { k: m.k, text: `${pid} ${m.k}` });
  let v = t.view<V<"punchline">>("p0");
  ok(v.phase === "present", "all written: the first matchup is presented");
  t.g("p0", "next", { step: v.step - 1 });
  ok(t.view<V<"punchline">>("p0").phase === "present", "a tap from an earlier step is ignored");
  t.g("p0", "next", { step: v.step });
  ok(t.view<V<"punchline">>("p0").phase === "vote", "a tap for this step opens the vote");
  t.g("p0", "next", { step: v.step });
  ok(t.view<V<"punchline">>("p0").phase === "vote", "the same tap arriving twice does nothing more");
  t.g("p0", "next");
  ok(t.view<V<"punchline">>("p0").phase === "result", "an older phone's tap with no step still works");
  v = t.view<V<"punchline">>("p0");
  t.g("p0", "again", { step: v.step });
  ok(t.view<V<"punchline">>("p0").phase === "result", "play again only works at the end");
  seed = diceAfter;
  seed = seedWas;
});

test("punchline: a host in a hurry never gets the last stamp on top of the next prompt", () => {
  // (the prompts are dealt from the shared random sequence: put it back, or every prompt added here deals the later games other cards)
  const seedWas = seed;
  type PV = V<"punchline">;
  const diceAfter = seed;
  const t = setup(4);
  t.act("p0", { a: "start", game: "punchline" });
  for (const pid of t.ids) for (const m of t.view<PV>(pid).mine) t.g(pid, "answer", { k: m.k, text: `${pid} ${m.k}` });
  t.g("p0", "next");
  for (const pid of t.ids) if (t.view<PV>(pid).match!.canVote) t.g(pid, "vote", { slot: 0 });
  let v = t.view<PV>("p0");
  ok(v.phase === "result" && !t.pens().length, "the votes are in, the loser's stamp still to come");
  const { step, endsAt } = v;
  t.advance(1000);
  t.g("p0", "next", { step });
  v = t.view<PV>("p0");
  ok(v.phase === "result" && v.match!.n === 1 && t.pens().length === 1, "moving on brings it at once, on the prompt it is for");
  ok(clock - v.phaseAt >= RESULT_BEATS.stamp && v.endsAt < endsAt && v.endsAt > clock + 2000, "with everything revealed, and time left to see it");
  t.g("p0", "next", { step });
  ok(t.view<PV>("p0").match!.n === 1, "(the same tap twice does nothing more)");
  t.g("p0", "next", { step: v.step });
  v = t.view<PV>("p0");
  ok(v.phase === "present" && v.match!.n === 2, "another tap goes on");
  t.advance(4000);
  ok(t.pens().length === 1, "and nothing lands on the next prompt");
  // left alone, the show goes on by itself after the stamp
  const u = setup(4);
  u.act("p0", { a: "start", game: "punchline" });
  for (const pid of u.ids) for (const m of u.view<PV>(pid).mine) u.g(pid, "answer", { k: m.k, text: `${pid} ${m.k}` });
  u.g("p0", "next");
  for (const pid of u.ids) if (u.view<PV>(pid).match!.canVote) u.g(pid, "vote", { slot: 0 });
  u.g("p0", "next");
  u.advance(5000);
  ok(u.view<PV>("p0").phase === "present" && u.view<PV>("p0").match!.n === 2 && u.pens().length === 1, "one tap is enough");
  seed = diceAfter;
  seed = seedWas;
});

test("big screen: sees every game, but nobody's secrets; a kicked id stays out", () => {
  const e = new RoomEngine(freshRoom("TVTW", clock), host);
  ok(e.screenHello("tv-scr1", true) === null, "a screen opens a table");
  e.hello("p1", "Amy", false);
  e.hello("p2", "Ben", false);
  e.hello("p3", "Cat", false);
  e.act("p1", { a: "start", game: "postit" });
  e.flush();
  let tv = e.view("tv-scr1");
  ok(tv.game?.id === "postit" && tv.playing === "postit", "the screen watches Post-it");
  ok(e.view("p2").game !== null && e.view("p2").playing === "postit", "a seated phone gets the game");
  for (const p of ["p1", "p2", "p3"]) e.act(p, { a: "g", g: { x: "write", text: `note for ${(e.view(p).game as { myTarget: string }).myTarget}` } });
  e.flush();
  const notes = (e.view("tv-scr1").game as { notes: Record<string, string | null>; phase: string }).notes;
  ok((e.view("p1").game as { phase: string }).phase === "play" && Object.values(notes).every((n) => n === null), "while they play, the screen shows no note (the person it is about might be looking)");
  ok(Object.values((e.view("p2").game as { notes: Record<string, string | null> }).notes).filter((n) => n !== null).length === 2, "a phone sees everyone's note but its own");
  e.act("p1", { a: "end" });
  e.act("p1", { a: "start", game: "king" });
  e.flush();
  tv = e.view("tv-scr1");
  ok(tv.game?.id === "king" && (tv.game as { myToken: unknown }).myToken === null, "King's Game: the screen holds no token");
  e.act("p1", { a: "end" });
  e.act("p1", { a: "end" });
  e.act("p1", { a: "start", game: "punchline" });
  e.flush();
  ok(e.view("tv-scr1").game?.id === "punchline", "Punchline goes to the screen in full");
  e.act("p1", { a: "kick", pid: "p3" });
  e.flush();
  e.adminKick("p3", true);
  ok(e.screenHello("p3", false) === "kicked", "a banned id can't come back as a screen");
});

test("到此一游: only the host opens the room, the table and the big screen learn its number", () => {
  const e = new RoomEngine(freshRoom("TRIP", clock), host);
  ok(e.screenHello("tv-trip", true) === null, "a screen opens a table");
  e.hello("p1", "Amy", false);
  e.hello("p2", "Ben", false);
  e.act("p1", { a: "start", game: "trip" });
  e.flush();
  ok(e.view("p2").game?.id === "trip" && (e.view("p2").game as { code: string | null }).code === null, "the game is on, no room yet");
  e.act("p2", { a: "g", g: { x: "open", code: "1234" } });
  e.flush();
  ok((e.view("p2").game as { code: string | null }).code === null, "only the host opens it");
  e.act("p1", { a: "g", g: { x: "open", code: "12a4" } });
  e.flush();
  ok((e.view("p1").game as { code: string | null }).code === null, "a room number is four digits");
  e.act("p1", { a: "g", g: { x: "open", code: "4072" } });
  e.flush();
  ok((e.view("p2").game as { code: string | null }).code === "4072", "every phone gets the number");
  ok(e.view("tv-trip").game?.id === "trip" && (e.view("tv-trip").game as { code: string | null }).code === "4072", "so does the big screen");
  // (they all follow it to its own page: nobody's line to the table is open, and it says how long that has been)
  for (const p of ["p1", "p2"]) e.setOnline(p, false);
  e.setScreens(0);
  e.flush();
  clock += 60_000;
  ok(e.info().online === 0 && e.info().screens === 0 && e.info().seated === 2 && e.info().out === 60_000, "everybody out in the game: the table still says so to a phone that slipped back to the hall");
  e.hello("p1", "Amy", false);
  e.act("p1", { a: "end" });
  e.flush();
  ok(e.view("p2").game === null, "the host ends it: back to the lobby");
  ok(e.info().out === undefined, "and nobody is out any more");
});

test("dj: changle.ca/dj opens the booth, the speaker starts the music, the night moves on by its clock", () => {
  const e = new RoomEngine(freshRoom("DJDJ", clock), host);
  const events: RoomEvent[] = [];
  const run = () => events.push(...e.flush().events);
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    run();
  };
  ok(e.screenHello("tv-dj1", true, "dj") === null, "a screen at /dj opens a table");
  e.setScreens(1);
  const opened = e.flush();
  ok(!opened.events.some((x) => x.k === "fx" && x.fx === "start"), "the booth opens without the table's start sound (the phones stay silent)");
  ok(e.view("tv-dj1").playing === "dj" && dv("tv-dj1").phase === "wait", "the booth is open before anyone sits down, no music yet");
  ok(e.d.front === ONLINE_GAMES.indexOf("dj"), "the booth is the game up");
  ok(e.hello("p1", "Amy", false) === null && e.d.host === "p1", "the first phone sits down and hosts");
  e.hello("p2", "Ben", false);
  run();
  ok(dv("p2").phase === "wait", "a phone that sits down lands in the booth");

  e.act("p1", { a: "g", g: { x: "phase", phase: "peak" } });
  run();
  ok(dv("p1").phase === "wait", "the host can't skip ahead before the music starts");

  e.act("p2", { a: "g", g: { x: "fire" } });
  const fired = e.flush();
  events.push(...fired.events);
  ok(events.some((x) => x.k === "fx" && x.fx === "fire" && x.pid === "p2"), "🔥 tells the room who pressed it");
  ok(fired.light && !fired.changed, "🔥 is a light change: sent at once, stored with the next save");
  e.act("p2", { a: "g", g: { x: "fire" } });
  run();
  ok(dv("p1").total.p2 === 1, "a second 🔥 at once doesn't count");
  advance(310);
  e.act("p2", { a: "g", g: { x: "fire" } });
  run();
  ok(dv("p1").total.p2 === 2 && dv("p1").fires.length === 2, "after the gap it counts again");

  const t0 = clock;
  e.screenAct("tv-dj1", { x: "live", source: "fake" });
  run();
  let v = dv("p1");
  ok(v.phase === "warm" && v.liveAt === t0 && v.capAt === t0 + 12 * 3600_000, "the speaker plays: the warm-up starts and the 12-hour cap with it");
  ok(v.nextAt === t0 + 15 * 60_000 && v.energy > 0 && v.mix.bpm === 125, "the warm-up has a clock, an energy and a tempo");
  ok(!e.screenAct("tv-dj1", { x: "live", source: "fake" }) && !e.flush().changed, "saying it again changes nothing, and costs nothing");
  ok(dv("p1").liveAt === t0, "the set's start stays put");

  advance(15 * 60_000);
  ok(dv("p1").phase === "build" && dv("p1").energy > v.energy, "15 minutes in: the build, harder than the warm-up");
  const built = dv("p1").energy;
  advance(15 * 60_000);
  v = dv("p1");
  ok(v.phase === "peak" && v.nextAt === 0 && v.energy > built, "then the peak, the hardest, which waits for the host");
  advance(60 * 60_000);
  ok(dv("p1").phase === "peak", "an hour later, still the peak");

  e.act("p2", { a: "g", g: { x: "phase", phase: "cool" } });
  run();
  ok(dv("p1").phase === "peak", "only the host moves the night");
  e.act("p1", { a: "g", g: { x: "phase", phase: "warm" } });
  run();
  ok(dv("p1").phase === "warm" && dv("p1").nextAt === clock + 15 * 60_000, "the host drags it back to the warm-up, with a fresh clock");
  e.act("p1", { a: "g", g: { x: "phase", phase: "sideways" } });
  run();
  ok(dv("p1").phase === "warm", "a phase that doesn't exist is ignored");
  e.act("p1", { a: "g", g: { x: "phase", phase: "cool" } });
  run();
  ok(dv("p1").phase === "cool", "the host winds it down");
  advance(15 * 60_000);
  ok(dv("p1").phase === "end", "15 minutes later the set is over");
  e.act("p1", { a: "g", g: { x: "phase", phase: "peak" } });
  run();
  ok(dv("p1").phase === "end", "an ended set stays ended");

  e.act("p2", { a: "g", g: { x: "again" } });
  run();
  ok(dv("p1").phase === "end", "only the host starts another set");
  e.act("p1", { a: "g", g: { x: "again" } });
  run();
  v = dv("p1");
  ok(v.phase === "wait" && v.set === 2 && v.liveAt === 0 && v.total.p2 === 2, "another set: waiting for the speaker again, the night's 🔥 kept");
  const t1 = clock;
  e.screenAct("tv-dj1", { x: "live", source: "lyria" });
  run();
  ok(dv("p1").phase === "warm" && dv("p1").capAt === t1 + 4 * 3600_000, "the speaker starts it on Lyria, with a new cap");
  advance(15 * 60_000);
  advance(15 * 60_000);
  advance(2 * 3600_000);
  e.act("p2", { a: "g", g: { x: "fire" } });
  run();
  advance(3600_000 + 14 * 60_000);
  ok(dv("p1").phase === "peak", "3 h 44 in: still the peak");
  advance(60_000);
  ok(dv("p1").phase === "cool", "15 minutes before the cap: the wind-down");
  advance(15 * 60_000);
  ok(dv("p1").phase === "end", "at 4 hours the set ends itself");

  ok(e.hello("p3", "Cat", false) === null && dv("p3").phase === "end", "someone arriving late lands in the booth too");
  e.act("p1", { a: "g", g: { x: "again" } });
  e.screenAct("tv-dj1", { x: "live", source: "fake" });
  run();
  for (const pid of ["p1", "p2", "p3"]) e.act(pid, { a: "leave" });
  run();
  ok(e.d.seats.length === 0 && dv("tv-dj1").phase === "warm", "every phone leaves: the booth plays on for the speaker");
  ok(e.hello("p4", "Dan", false) === null && e.d.host === "p4" && dv("p4").phase === "warm", "the next phone lands in the booth, and hosts");
  e.hello("p1", "Amy", false);
  e.hello("p2", "Ben", false);
  run();
  e.act("p4", { a: "end" });
  run();
  ok(e.view("p1").game === null && e.d.front === ONLINE_GAMES.indexOf("dj"), "the host closes the booth: the lobby, with the booth still up front");
  e.act("p4", { a: "start", game: "dj" });
  run();
  ok(dv("p2").phase === "wait" && dv("p2").set === 1, "and can open it again from there");
});

test("dj: the speaker can't play host, a phone can't speak for the speaker", () => {
  const e = new RoomEngine(freshRoom("DJDK", clock), host);
  ok(e.screenHello("tv-dj2", true, "dj") === null, "a screen opens the booth");
  e.hello("p1", "Amy", false);
  e.hello("p2", "Ben", false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  e.act("p1", { a: "g", g: { x: "live", source: "fake" } });
  e.flush();
  ok(dv("p1").phase === "wait", "a phone saying the music started does nothing");
  e.screenAct("p1", { x: "live", source: "fake" });
  e.flush();
  ok(dv("p1").phase === "wait", "a seated id can't talk as a screen");
  e.screenAct("tv-dj2", { x: "phase", phase: "peak" });
  e.screenAct("tv-dj2", { x: "again" });
  e.screenAct("tv-dj2", { x: "fire" });
  e.flush();
  ok(dv("p1").phase === "wait" && Object.keys(dv("p1").total).length === 0, "the screen can't move the night or press 🔥");
  e.screenAct("tv-dj2", { x: "live", source: "lyria" });
  e.flush();
  ok(dv("p1").phase === "warm" && dv("p1").source === "lyria", "the screen starts the music (and says where it comes from)");
  const st = () => (e.d.game?.s as { speaker: { stalls: number; resets: number; seconds: number } }).speaker;
  ok(e.screenAct("tv-dj2", { x: "stats", stalls: 2, resets: 1, seconds: 60 }), "the speaker's minute report is taken");
  ok(!e.screenAct("tv-dj2", { x: "stats", stalls: 9, resets: 0, seconds: 60 }), "another straight after is not (a screen can't be kicked: it can't flood the room)");
  clock += 31_000;
  ok(!e.screenAct("tv-dj2", { x: "stats", stalls: "lots", resets: 0, seconds: 1 }), "a garbled one is dropped");
  e.screenAct("tv-dj2", { x: "stats", stalls: 1, resets: 0, seconds: 99_999 });
  e.flush();
  ok(st().stalls === 3 && st().resets === 1 && st().seconds === 180, "the reports add up, each no more than a report's worth");
  ok(!e.screenAct("tv-dj2", null) && !e.screenAct("tv-dj2", { y: 1 }) && !e.screenAct("tv-dj2", { x: "nonsense" }), "junk from a screen is ignored");
  ok(!e.flush().changed && dv("p1").phase === "warm", "and costs nothing");
  e.act("p1", { a: "g", g: { x: "phase", phase: "end" } });
  e.act("p1", { a: "g", g: { x: "again" } });
  e.flush();
  ok(st().stalls === 3 && dv("p1").set === 2, "another set keeps the speaker's record for the night");

  const p = new RoomEngine(freshRoom("PUNC", clock), host);
  p.screenHello("tv-p1", true, "punchline");
  p.hello("p1", "Amy", false);
  p.hello("p2", "Ben", false);
  p.hello("p3", "Cat", false);
  p.act("p1", { a: "start", game: "punchline" });
  p.flush();
  const before = JSON.stringify(p.d.game?.s);
  p.screenAct("tv-p1", { x: "next" });
  p.flush();
  ok(JSON.stringify(p.d.game?.s) === before, "a game that doesn't listen to screens hears nothing from them");
  const q = new RoomEngine(freshRoom("PUND", clock), host);
  q.screenHello("tv-q1", true, "punchline");
  q.flush();
  ok(q.view("tv-q1").game === null, "only the booth opens by itself; other games wait for the host");
});

test("dj: ❄️, knobs, drops and songs are kept and limited; nobody else reads a song before it's checked", () => {
  const e = new RoomEngine(freshRoom("DJDQ", clock), host);
  const events: RoomEvent[] = [];
  e.screenHello("tv-dj3", true, "dj");
  e.hello("p1", "Amy", false);
  e.hello("p2", "Ben", false);
  e.hello("p3", "Cat", false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    const o = e.flush();
    events.push(...o.events);
    return o;
  };
  const fx = (name: string, pid: string) => events.filter((x) => x.k === "fx" && x.fx === name && x.pid === pid).length;

  // ❄️: like 🔥, and one of either per 300 ms a phone
  const cold = g("p2", "cold");
  ok(cold.light && !cold.changed && fx("cold", "p2") === 1 && dv("p1").colds.length === 1, "❄️ is kept, told to the room, and light");
  g("p2", "fire");
  ok(dv("p1").fires.length === 0 && !dv("p1").total.p2, "🔥 straight after a ❄️ from the same phone doesn't count");
  clock += 310;
  g("p2", "fire");
  g("p3", "cold");
  ok(dv("p1").total.p2 === 1 && dv("p1").colds.length === 2, "after the gap both count, and other phones have their own");

  // knobs: on the grid, -1 to 1, a style that exists, 0 takes it back
  const k = g("p1", "knob", { style: "latin", value: 0.6 });
  ok(k.light && dv("p2").knobs.p1?.latin === 0.5, "a knob turned to 0.6 sits on the grid at 0.5, and everyone sees it");
  g("p1", "knob", { style: "techno", value: -7 });
  ok(dv("p2").knobs.p1?.techno === -1, "past the end it stops at -1");
  g("p1", "knob", { style: "polka", value: 1 });
  g("p1", "knob", { style: "house", value: "loud" });
  ok(Object.keys(dv("p1").knobs.p1 ?? {}).sort().join() === "latin,techno", "a style that isn't one of the 12, or a value that isn't a number, is ignored");
  g("p1", "knob", { style: "latin", value: 0.1 });
  g("p1", "knob", { style: "techno", value: 0 });
  ok(!("p1" in dv("p1").knobs), "back to 0 (0.1 rounds there) takes them back, and a player with none is left out");

  // DROP counts only in a drop's countdown (the beginner deck's test has the rest)
  const early = g("p2", "drop");
  ok(dv("p1").drops.length === 0 && !early.changed && !early.light, "no DROP before the music starts, and it costs nothing");
  e.screenAct("tv-dj3", { x: "live", source: "fake" });
  e.flush();
  const d = g("p2", "drop");
  ok(dv("p1").drops.length === 0 && !d.light && fx("drop", "p2") === 0, "nor with no drop on its way");

  // songs: cleaned, limited, and unread by others until the text check passes
  g("p2", "ask", { text: "  a reggaeton for\nJackie's   birthday‮  ", style: "latin" });
  let q = dv("p2").queue;
  ok(q.length === 1 && q[0].ask === "a reggaeton for Jackie's birthday" && q[0].style === "latin" && q[0].status === "queued" && q[0].by === "p2", "a song is kept on one line, without the invisible characters, with its style");
  ok(fx("ask", "p2") === 1, "and the room hears someone asked");
  ok(dv("p3").queue[0].ask === null && dv("tv-dj3").queue[0].ask === null, "another phone and the big screen see that a song is waiting, not what it says");
  ok(dv("p1").queue[0].ask === "a reggaeton for Jackie's birthday", "the host reads it (to take it back if needed)");
  g("p2", "ask", { text: "another one" });
  ok(dv("p2").queue.length === 1, "one song waiting a player");
  g("p3", "ask", { text: "x" });
  g("p3", "ask", { text: "🎉".repeat(300), style: "polka" });
  q = dv("p3").queue;
  ok(q.length === 2 && Array.from(q[1].ask ?? "").length === 120 && q[1].style === null, "too short is ignored; too long is cut at 120 characters (an emoji is one); an unknown style is none");
  for (let i = 4; i <= 14; i++) {
    e.hello(`p${i}`, `P${i}`, false);
    g(`p${i}`, "ask", { text: `song ${i}` });
  }
  ok(dv("p1").queue.length === 12, "12 songs waiting at most, the whole table");

  // the song pipeline's statuses (A5): checked songs show to all, refused ones only to their own
  const st = e.d.game?.s as { queue: { id: string; by: string; status: string; why?: unknown }[] };
  const mine = st.queue.find((t) => t.by === "p2")!;
  mine.status = "making";
  ok(dv("p3").queue.find((t) => t.by === "p2")?.ask === "a reggaeton for Jackie's birthday", "once it passes the check, everyone can read it");
  const theirs = st.queue.find((t) => t.by === "p3")!;
  theirs.status = "refused";
  theirs.why = { zh: "这句不行", en: "Not that line" };
  ok(!dv("p2").queue.some((t) => t.by === "p3") && dv("tv-dj3").queue.every((t) => t.by !== "p3" || t.status !== "refused"), "a refused song is hidden from everyone else");
  ok(dv("p3").queue.find((t) => t.id === theirs.id)?.status === "refused", "its player sees it, with why");

  // taking a song back
  const waiting = st.queue.find((t) => t.by === "p4")!;
  g("p5", "unask", { id: waiting.id });
  ok(st.queue.some((t) => t.id === waiting.id), "only its player (or the host) can take a song back");
  g("p4", "unask", { id: waiting.id });
  ok(!st.queue.some((t) => t.id === waiting.id), "its player can");
  g("p2", "unask", { id: mine.id });
  ok(st.queue.some((t) => t.id === mine.id), "not once it's being made");
  const other = st.queue.find((t) => t.by === "p6")!;
  g("p1", "unask", { id: other.id });
  ok(!st.queue.some((t) => t.id === other.id), "the host can take back anyone's");
  g("p3", "unask", { id: theirs.id });
  ok(!st.queue.some((t) => t.id === theirs.id), "a refused one can be cleared");

  // another set keeps the knobs and the songs, not the moment's ❄️ and drops
  g("p1", "knob", { style: "house", value: 1 });
  g("p1", "phase", { phase: "end" });
  g("p1", "again");
  const v = dv("p1");
  ok(v.knobs.p1?.house === 1 && v.queue.length > 0 && v.colds.length === 0 && v.drops.length === 0, "another set keeps the knobs and the songs, and clears ❄️ and drops");

  // a booth saved before these existed still works
  const old = e.d.game?.s as Record<string, unknown>;
  delete old.colds;
  delete old.knobs;
  delete old.drops;
  ok(Array.isArray(dv("p1").colds) && typeof dv("p1").knobs === "object", "a booth saved before ❄️ and knobs existed gets them empty");
  clock += 400;
  g("p2", "cold");
  ok(dv("p1").colds.length === 1, "and takes them");
});

/**
 * The build-up and DROP back on, from the speaker (点歌模式 has been the booth's only way since Nov 12,
 * "不需要drop了"; the deck as it was is still in the engine, and these tests are of it).
 */
function dropMode(e: RoomEngine, sid: string) {
  ok(e.screenAct(sid, { x: "juke", on: false }), "(the build-up and DROP on, as the deck was before Nov 12)");
  e.flush();
}

test("dj: the beginner deck: pads on a leash, the build-up, the countdown, DROP on the cue, picks and the fader", () => {
  const e = new RoomEngine(freshRoom("DJBD", clock), host);
  const events: RoomEvent[] = [];
  e.screenHello("tv-bd", true, "dj");
  dropMode(e, "tv-bd");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
    ["p3", "Cat"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const deck = () => dv("p2").deck;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    const o = e.flush();
    events.push(...o.events);
    return o;
  };
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    events.push(...e.flush().events);
  };
  const pads = (pid: string) => events.filter((x) => x.k === "fx" && x.fx === "pad" && x.pid === pid);

  ok(deck().a === "house" && deck().b === null && deck().fader === 0 && !("pending" in deck()), "the decks start with house on A, B empty, the fader on A");
  const before = g("p1", "pad", { pad: "echo" });
  ok(!before.light && !before.changed && pads("p1").length === 0, "no pads before the music: nothing sent, nothing stored");
  e.screenAct("tv-bd", { x: "live", source: "fake" });
  e.flush();

  // the speaker's bars: bar 0 starts now, 125 BPM (a beat is 480 ms)
  const beat = 480;
  ok(e.screenAct("tv-bd", { x: "grid", at: clock, bar: 0, bpm: 125 }), "the speaker says where its bars fall");
  e.flush();
  ok(!e.screenAct("tv-bd", { x: "grid", at: clock + 10, bar: 0, bpm: 125 }), "the same bars again (10 ms off) is nothing new");
  ok(!e.screenAct("tv-bd", { x: "grid", at: "soon", bar: 0, bpm: 125 }) && !e.screenAct("tv-bd", { x: "grid", at: clock, bar: 0, bpm: 900 }), "nonsense bars are turned away");
  e.flush();

  // pads: light, named, on a leash
  const p = g("p1", "pad", { pad: "echo" });
  ok(p.light && !p.changed && pads("p1").length === 1 && pads("p1")[0].data?.[0] === 0 && deck().pads.length === 1, "a pad is sent at once and named (echo is pad 0)");
  g("p1", "pad", { pad: "horn" });
  ok(deck().pads.length === 1, "one pad a phone per 600 ms");
  g("p2", "pad", { pad: "echo" });
  ok(deck().pads.length === 1, "the same pad from two phones at the same moment is one");
  g("p2", "pad", { pad: "horn" });
  g("p3", "pad", { pad: "polka" });
  ok(deck().pads.length === 2 && deck().pads[1].pad === "horn" && deck().pads[1].pid === "p2", "another pad from another phone counts at once; a pad that doesn't exist doesn't");
  advance(160);
  advance(700);
  g("p3", "pad", { pad: "brake" });
  advance(700);
  g("p1", "pad", { pad: "brake" });
  ok(deck().pads.filter((x) => x.pad === "brake").length === 1, "one brake per 4 seconds");
  advance(700);
  g("p2", "pad", { pad: "scratch" });
  ok(!deck().pads.some((x) => x.pad === "scratch"), "a scratch or a rewind moves the music too: not within 4 seconds of the brake");
  advance(700);
  g("p1", "pad", { pad: "siren" });
  g("p2", "pad", { pad: "laser" });
  ok(deck().pads.slice(-2).map((x) => x.pad).join() === "siren,laser" && pads("p1").some((x) => x.data?.[0] === 4) && pads("p2").some((x) => x.data?.[0] === 5), "the siren and the laser from two phones at once both play (pads 4 and 5)");
  advance(2600);
  g("p3", "pad", { pad: "rewind" });
  ok(deck().pads[deck().pads.length - 1].pad === "rewind" && pads("p3").some((x) => x.data?.[0] === 7), "4 seconds on, a rewind (pad 7)");

  // picks: the off-air deck takes the floor's choice
  // the fader has nothing to blend into while deck B is empty
  const empty = g("p2", "fader", { value: 0.6 });
  ok(deck().fader === 0 && !empty.light && !empty.changed, "no fader while deck B is empty");
  g("p1", "vote", { style: "latin" });
  ok(deck().b === "latin" && deck().votes.p1 === "latin", "a pick goes on deck B (off the air)");
  g("p2", "vote", { style: "techno" });
  g("p3", "vote", { style: "techno" });
  ok(deck().b === "techno", "the most picked wins");
  const fast = g("p3", "vote", { style: "techno" });
  ok(deck().votes.p3 === "techno" && !fast.changed, "a phone's picks wait 300 ms between them");
  advance(310);
  g("p3", "vote", { style: "techno" });
  ok(!("p3" in deck().votes) && deck().b === "techno", "picking it again takes it back; a tie goes to the one picked last (Ben's techno, after Amy's latin)");
  advance(310);
  g("p3", "vote", { style: "house" });
  ok(deck().b === "techno", "what's on the air already isn't loaded again");
  advance(310);
  g("p3", "vote", { style: "jazz" });
  ok(deck().votes.p3 === "house", "a style that isn't one of the 12 is ignored");
  ok(dv("p1").mix.weights.house === 1 && !dv("p1").mix.weights.latin, "the fader on A: the mix is all house");

  // the fader: whoever moves it holds it
  const f = g("p2", "fader", { value: 0.3 });
  ok(f.light && deck().fader === 0.3 && deck().faderBy === "p2", "the fader moves, light, and says who has it");
  ok(dv("p1").mix.weights.house === 0.7 && dv("p1").mix.weights.techno === 0.3, "the mix follows it");
  g("p3", "fader", { value: 0.9 });
  ok(deck().fader === 0.3, "someone else waits while it's held");
  advance(1300);
  g("p3", "fader", { value: 0.75 });
  ok(deck().fader === 0.75 && deck().faderBy === "p3" && Object.keys(deck().votes).length === 0, "after a moment they can take it; past the middle B is on the air and the picks start over");
  g("p1", "vote", { style: "afro" });
  ok(deck().a === "afro" && deck().b === "techno", "now a pick goes on A, the deck off the air");
  advance(1300);
  g("p3", "fader", { value: 0.2 });
  ok(deck().fader === 0.2 && Object.keys(deck().votes).length === 0, "back past the middle: A on the air (afro), picks start over");
  g("p2", "vote", { style: "bass" });
  ok(deck().b === "bass", "and the next pick loads B");

  // the speaker says what its decks really sound (a new style waits for its next section)
  ok(cued(deck()) === null && loaded(deck()) === "b", "B has the pick loaded, but the speaker hasn't said it plays it yet");
  ok(e.screenAct("tv-bd", { x: "decks", a: "afro", b: "bass" }) && cued(deck()) === "b", "once it does, B is cued");
  ok(!e.screenAct("tv-bd", { x: "decks", a: "afro", b: "bass" }) && !e.screenAct("tv-bd", { x: "decks", a: "afro", b: "polka" }), "the same again, or a style that isn't one, is nothing");
  e.flush();

  // the build-up: taps add up a few times a second, never faster than a quarter a second
  advance(1300);
  const quiet = g("p1", "charge", { n: 5 });
  ok(quiet.light && deck().charge > 0 && deck().charge <= 0.25, "taps fill the build-up, light");
  const held = g("p2", "charge", { n: 8 });
  ok(!held.light && !held.changed, "taps within 200 ms wait, sent with the next");
  const c0 = deck().charge;
  advance(210);
  g("p3", "charge", { n: 8 });
  const c1 = deck().charge;
  ok(Math.abs(c1 - c0 - 0.25 * 0.21) < 1e-9, "the waiting taps go in with the next, no faster than a quarter a second");
  g("p1", "charge", { n: 3 });
  advance(250);
  const nudge = g("p1", "charge", { n: 0 });
  ok(nudge.light && deck().charge > c1, "a phone's last word (0 taps) adds what was waiting");
  advance(3000);
  g("p1", "charge", { n: 1 });
  ok(deck().charge < c1 + 0.03, "left alone it falls back after a moment");
  // fill it
  let armedWith: ReturnType<typeof g> | null = null;
  for (let i = 0; i < 30 && !deck().drop; i++) {
    advance(250);
    armedWith = g(`p${(i % 3) + 1}`, "charge", { n: 8 });
  }
  const dr = deck().drop!;
  ok(!!dr && deck().charge === 1 && dr.hits.length === 0 && !dr.auto, "full: a drop is on its way");
  ok(armedWith?.changed === true, "the tap that fills it is a real change: stored, with the drop's timer");
  const beatNow = (clock - deck().grid!.at) / beat;
  ok(dr.bar % 2 === 0 && dr.bar * 4 >= beatNow + 17 && dr.bar * 4 < beatNow + 17 + 8, "it lands on the next 2-bar line that leaves room for the whole count (8, 7 … 1 two beats each, then DROP: 17 beats)");
  ok(countdown(dr, deck().grid, dr.at - 17 * beat + 1) === "8" && countdown(dr, deck().grid, dr.at - 15 * beat + 1) === "7" && countdown(dr, deck().grid, dr.at - 2 * beat) === "1" && countdown(dr, deck().grid, dr.cue + 1) === "drop" && countdown(dr, deck().grid, dr.at - 17 * beat - 1) === null, "the count: 8 at 17 beats out, 7 two beats on, 1, then DROP on the cue's beat");
  ok(dr.at === deck().grid!.at + dr.bar * 4 * beat && dr.cue === dr.at - beat, "at that bar's time, the cue a beat before");
  ok(dr.to === "b", "B has a new style loaded: the drop swaps to it");
  g("p1", "charge", { n: 8 });
  ok(deck().drop?.bar === dr.bar, "more taps don't move it");
  advance(700);
  g("p3", "pad", { pad: "brake" });
  ok(deck().pads[deck().pads.length - 1].pad !== "brake" || deck().pads.filter((x) => x.pad === "brake").length === 1, "no brake while a drop is on its way");
  advance(600);
  g("p2", "pad", { pad: "scratch" });
  ok(!deck().pads.some((x) => x.pad === "scratch"), "no scratch either");

  // the speaker's clock drifts a little mid-countdown: the same bar, its time corrected, presses kept
  advance(1100);
  const was = deck().drop!;
  ok(e.screenAct("tv-bd", { x: "grid", at: deck().grid!.at + 30, bar: deck().grid!.bar, bpm: 125 }), "the speaker's bars, 30 ms later");
  e.flush();
  const after = deck().drop!;
  ok(after.bar === was.bar && after.at === was.at + 30 && after.cue === was.cue + 30, "the drop keeps its bar, 30 ms later too");
  ok(!e.screenAct("tv-other", { x: "grid", at: clock, bar: 5000, bpm: 64 }) && deck().grid!.bpm === 125, "another screen can't move the bars");
  ok(!e.screenAct("tv-bd", { x: "grid", at: deck().grid!.at + 60, bar: deck().grid!.bar, bpm: 125 }), "nor the speaker itself more than once a second");
  const dr2 = deck().drop!;

  // DROP: too early, on the cue, good, too late
  clock = dr2.at - 5 * beat;
  g("p1", "drop", { c: clock });
  ok(deck().drop!.hits.length === 0, "before the count gets to 1 it doesn't count");
  clock = dr2.cue + 60;
  const hit = g("p2", "drop", { c: dr2.cue + 40 });
  ok(hit.light && deck().drop!.hits[0]?.pid === "p2" && deck().drop!.hits[0].grade === "perfect", "on the cue (40 ms off): perfect");
  ok(events.some((x) => x.k === "fx" && x.fx === "drop" && x.pid === "p2" && x.data?.[0] === 1), "the room hears it, perfect");
  g("p2", "drop", { c: clock });
  ok(deck().drop!.hits.length === 1, "once a phone");
  clock = dr2.at - 2.5 * beat;
  g("p3", "drop", { c: dr2.at - 2.6 * beat });
  ok(deck().drop!.hits[1]?.grade === "good", "on the count's 1: good");
  clock = dr2.at - 100;
  g("p1", "drop", { c: clock });
  ok(deck().drop!.hits.length === 2, "too close to the bar for the speaker: it doesn't count");
  clock = dr2.at - 10;
  g("p1", "drop", { c: clock + 5000 });
  ok(deck().drop!.hits.length === 2, "a phone's clock can't make a late press early");

  // it lands
  advance(20);
  let last = deck().last!;
  ok(!deck().drop && last.bar === dr2.bar && last.hits.length === 2 && !last.auto && last.to === "b" && last.style === "bass", "at the bar it lands on deck B, with who pressed");
  ok(deck().fader === 1 && deck().charge === 0 && Object.keys(deck().votes).length === 0 && deck().perfects.p2 === 1, "the fader jumps to B, the build-up and the picks start over, a perfect is counted");
  ok(dv("p1").mix.weights.bass === 1, "the mix is the new deck");

  // nobody presses: another countdown 4 bars on, then the DJ drops it
  for (let i = 0; i < 30 && !deck().drop; i++) {
    advance(250);
    g(`p${(i % 3) + 1}`, "charge", { n: 8 });
  }
  const d2 = deck().drop!;
  ok(d2.to === "b", "nothing new loaded: the drop stays on the deck that's on");
  advance(d2.at - clock + 5);
  const d3 = deck().drop!;
  ok(d3 && d3.misses === 1 && d3.bar === d2.bar + 6 && d3.at === d2.at + 24 * beat && d3.auto, "nobody pressed: another whole countdown (the next 2-bar line 17 beats on), and this time the DJ will drop it");
  advance(d3.at - clock + 5);
  last = deck().last!;
  ok(!deck().drop && last.auto && last.hits.length === 0, "and does");

  // the speaker's bars move while a drop counts down: it counts down to the new ones
  for (let i = 0; i < 30 && !deck().drop; i++) {
    advance(250);
    g(`p${(i % 3) + 1}`, "charge", { n: 8 });
  }
  e.screenAct("tv-bd", { x: "grid", at: clock + 100, bar: 1000, bpm: 125 });
  e.flush();
  const d5 = deck().drop!;
  ok(d5.bar % 2 === 0 && d5.bar >= 1000 && d5.at === clock + 100 + (d5.bar - 1000) * 4 * beat && d5.at - clock >= 17 * beat, "a new stream's bars: the drop is aimed at them, a whole count away");

  // the end of the set: nothing on its way; another set keeps the decks and the perfects
  g("p1", "phase", { phase: "end" });
  ok(!deck().drop && deck().charge === 0, "the set ends: no drop on its way");
  g("p1", "again");
  ok(deck().a === "afro" && deck().b === "bass" && deck().perfects.p2 === 1 && deck().pads.length === 0, "another set keeps the decks and the perfect drops");
  g("p1", "fader", { value: 0.5 });
  ok(deck().fader === 1, "no fader before the music");
});

test("dj: the beginner deck: picks wait for a drop; one screen speaks, said again until the room has it; corrections keep a drop; turned-away words cost nothing", () => {
  const e = new RoomEngine(freshRoom("DJBE", clock), host);
  e.screenHello("tv-a", true, "dj");
  e.screenHello("tv-b", true, "dj");
  dropMode(e, "tv-a");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
  ])
    e.hello(p, n, false);
  e.flush();
  const deck = () => (e.view("p2").game as V<"dj">).deck;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    return e.flush();
  };
  const sc = (sid: string, x: string, rest: Record<string, unknown> = {}) => {
    const took = e.screenAct(sid, { x, ...rest });
    e.flush();
    return took;
  };
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    e.flush();
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;

  // turned away: nothing to send or store
  ok(nothing(g("p1", "knob", { style: "polka", value: 1 })) && nothing(g("p1", "knob", { style: "house", value: 0 })), "a knob that isn't one, or one turned to where it already is, costs nothing");
  ok(nothing(g("p1", "ask", { text: "x" })) && nothing(g("p1", "unask", { id: "nope" })), "a song too short, or taking back one that isn't there, costs nothing");
  sc("tv-a", "live", { source: "fake" });
  g("p1", "fire");
  ok(nothing(g("p1", "fire")), "a 🔥 too soon after the last costs nothing");

  // one screen speaks for the speaker: the one giving the bars, while it keeps saying them
  ok(sc("tv-a", "grid", { at: clock, bar: 0, bpm: 125 }), "the speaker gives the bars");
  advance(40_000);
  ok(!sc("tv-a", "grid", { at: clock - 40_000, bar: 0, bpm: 125 }), "40 s on, the same bars again: nothing new (it shows it's still there)");
  ok(!sc("tv-b", "grid", { at: clock, bar: 7, bpm: 125 }) && !sc("tv-b", "decks", { a: "house", b: null }) && !sc("tv-b", "src", { source: "lyria" }), "another screen can't speak for it, however long since the bars last moved");
  ok(sc("tv-a", "decks", { a: "house", b: null }) && deck().sounding?.b === null, "the speaker says what its decks sound");
  ok(!sc("tv-a", "decks", { a: "house", b: "latin" }), "and at most once a second");
  advance(1000);
  ok(sc("tv-a", "decks", { a: "house", b: "latin" }) && deck().sounding?.b === "latin", "a second later it's taken");
  ok(sc("tv-a", "src", { source: "lyria" }) && !sc("tv-a", "src", { source: "fake" }), "the source too: once a second");
  advance(1000);
  ok(sc("tv-a", "src", { source: "fake" }), "then again");
  advance(31_000);
  ok(sc("tv-b", "grid", { at: clock, bar: 9, bpm: 125 }) && !sc("tv-a", "grid", { at: clock, bar: 0, bpm: 125 }), "the speaker quiet for 30 s: another screen can take over (and then it speaks)");

  // picks wait while a drop is on its way: it lands on the deck the floor had cued
  advance(1000);
  sc("tv-b", "grid", { at: clock, bar: 0, bpm: 125 });
  g("p1", "vote", { style: "latin" });
  advance(1000);
  sc("tv-b", "decks", { a: "house", b: "latin" });
  ok(cued(deck()) === "b", "latin loaded on B, and the speaker plays it there");
  for (let i = 0; i < 30 && !deck().drop; i++) {
    advance(250);
    g(`p${(i % 2) + 1}`, "charge", { n: 8 });
  }
  const dr = deck().drop!;
  ok(!!dr && dr.to === "b", "a drop on its way, to B");
  const pick = g("p2", "vote", { style: "techno" });
  ok(nothing(pick) && deck().b === "latin" && !deck().votes.p2, "a pick in the countdown waits: B stays latin");

  // a correction moments before it lands leaves the drop where it is, presses and all
  clock = dr.cue + 20;
  g("p2", "drop", { c: clock });
  ok(deck().drop!.hits.length === 1, "Ben pressed on the cue");
  clock = dr.cue + 260;
  g("p1", "drop", { c: clock });
  ok(deck().drop!.hits[1]?.pid === "p1" && deck().drop!.hits[1].grade === "good", "Amy a quarter second after the cue (she saw DROP, then pressed): it counts, good");
  ok(pressBy(dr) === dr.at - 200 && pressBy(dr) - dr.cue === 280, "a phone's press counts until 280 ms after the cue (80 ms to reach the room, 120 ms before the bar)");
  clock = dr.at - 100;
  ok(sc("tv-b", "grid", { at: deck().grid!.at + 40, bar: deck().grid!.bar, bpm: 125 }), "the bars, 40 ms later, 100 ms before the drop");
  ok(deck().drop!.at === dr.at && deck().drop!.bar === dr.bar && deck().drop!.hits.length === 2, "the drop stays where it is, with its presses");
  advance(150);
  const last = deck().last!;
  ok(!deck().drop && last.bar === dr.bar && last.to === "b" && last.style === "latin" && last.hits.length === 2, "and lands on latin");
});

test("dj: songs asked for by name: up next on the deck off the air, the drop plays its remix, the DJ drops it itself; a typed name, word-filtered, for everyone", () => {
  const e = new RoomEngine(freshRoom("DJRQ", clock), host);
  const events: RoomEvent[] = [];
  e.screenHello("tv-rq", true, "dj");
  dropMode(e, "tv-rq");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
    ["p3", "Cat"],
    ["p4", "Dan"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const deck = () => dv("p4").deck;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    const o = e.flush();
    events.push(...o.events);
    return o;
  };
  const sc = (x: string, rest: Record<string, unknown> = {}) => {
    const took = e.screenAct("tv-rq", { x, ...rest });
    events.push(...e.flush().events);
    return took;
  };
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    events.push(...e.flush().events);
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const sunny = SONG_ROWS.find((r) => r[1] === "晴天" && r[2] === "周杰伦")!;
  const humble = SONG_ROWS.find((r) => r[1] === "HUMBLE.")!;
  const beat = 480;

  // before the music: asked for, waiting
  g("p2", "req", { text: "qing tian", song: sunny[0] });
  let r = deck().reqs[0];
  ok(deck().reqs.length === 1 && r.by === "p2" && r.text === "晴天" && r.artist === "周杰伦" && r.song === sunny[0] && r.style === "cpop" && r.track === trackFor("晴天"), "a song picked from the song list: its title and artist (the list's, not what was typed), in its style (Jay Chou: C-pop), its remix's track from its name");
  ok(r.p === undefined && r.yt === undefined, "no clip of it, no video (the phone found none): the remix alone");
  ok(events.some((x) => x.k === "fx" && x.fx === "req" && x.pid === "p2") && deck().up === null, "the room hears it; nothing is up before the music");
  ok(nothing(g("p2", "req", { text: "another" })), "a phone asks at most once every 5 seconds");
  ok(nothing(g("p3", "req", { text: "   " })) && nothing(g("p3", "req", {})), "an empty name isn't a song");
  g("p3", "req", { text: "  reggaeton para\nmi prima‮ ", song: 12 });
  r = deck().reqs[1];
  ok(r.by === "p3" && r.song === undefined && r.style === "latin" && r.text === "reggaeton para mi prima", "a name typed in (a number that isn't on the list is ignored): its style from its words; the whole table reads it (word-filtered, since Dec 21)");
  ok(dv("p3").deck.reqs[1].text === "reggaeton para mi prima" && dv("p1").deck.reqs[1].text === "reggaeton para mi prima", "its player reads it, on one line without the invisible characters, and so does the host");
  ok((e.view("tv-rq").game as V<"dj">).deck.reqs[1].text === "reggaeton para mi prima" && (e.view("tv-rq").game as V<"dj">).deck.reqs[0].text === "晴天", "the big screen shows both by name");
  ok(!("reqAt" in deck()), "the room's bookkeeping stays in the room");
  advance(6000);
  g("p4", "req", { text: "流".repeat(80) });
  ok(Array.from(dv("p4").deck.reqs[2].text ?? "").length === 60, "a typed name is cut at 60 characters");
  g("p4", "unreq", { id: dv("p4").deck.reqs[2].id });
  ok(deck().reqs.length === 2, "and taken back");
  ok(nothing(g("p4", "req", { text: "again" })), "a phone asks at most once every 5 seconds");

  // the music starts: the oldest goes on the deck off the air
  sc("live", { source: "fake" });
  sc("grid", { at: clock, bar: 0, bpm: 125 });
  ok(deck().up?.text === "晴天" && deck().b === "cpop" && deck().reqs.length === 1, "the music starts: 晴天 is up next, C-pop on deck B (off the air)");
  ok(dv("p1").mix.weights.house === 1, "the fader is still on A");
  const pick = g("p1", "vote", { style: "techno" });
  ok(nothing(pick) && deck().b === "cpop", "the picks wait for it");
  ok(loaded(deck()) === "b" && cued(deck()) === null, "loaded on B; cued once the speaker plays it there");
  advance(1000);
  sc("decks", { a: "house", b: "cpop" });
  ok(cued(deck()) === "b", "now it does");

  // the table drops into it
  for (let i = 0; i < 30 && !deck().drop; i++) {
    advance(250);
    g(`p${(i % 3) + 1}`, "charge", { n: 8 });
  }
  const dr = deck().drop!;
  ok(dr.to === "b" && !dr.auto, "the build-up full: the drop goes to B");
  clock = dr.cue + 20;
  g("p1", "drop", { c: clock });
  advance(dr.at - clock + 5);
  ok(deck().last?.to === "b" && deck().now?.text === "晴天" && deck().now?.by === "p2", "it lands: 晴天's remix is on the air, named for Ben");
  ok(deck().up?.by === "p3" && deck().a === "latin" && deck().fader === 1, "the next one asked for goes on the deck now off the air (A): latin");

  // nobody drops into it: the DJ does, 40 s on, once A really plays it
  advance(40_000);
  ok(!deck().drop, "40 s on, but A isn't playing latin yet: it waits");
  advance(1000);
  sc("decks", { a: "latin", b: "cpop" });
  advance(5000);
  const auto = deck().drop!;
  ok(auto && auto.auto && auto.to === "a" && auto.hits.length === 0 && deck().charge === 1, "then the DJ starts the countdown into it itself");
  clock = auto.cue + 30;
  g("p4", "drop", { c: clock });
  ok(deck().drop!.hits[0]?.pid === "p4", "anyone can still press DROP for a grade");
  advance(auto.at - clock + 5);
  ok(deck().last?.to === "a" && deck().now?.by === "p3" && deck().up === null && deck().reqs.length === 0, "it lands on A: Cat's song plays, nothing waiting");
  ok(!nothing(g("p1", "vote", { style: "techno" })) && deck().b === "techno", "with nothing up the picks are back");
  advance(DECK.reqPlayMs + 10);
  ok(deck().now === null, "the screens name the remix for a minute and a half");

  // taking back, and the host
  advance(6000);
  g("p2", "req", { song: humble[0] });
  ok(deck().up?.text === "HUMBLE." && deck().up?.style === "hiphop" && deck().b === "hiphop", "Kendrick Lamar: hip-hop, straight up next on B (it replaces the pick)");
  g("p3", "req", { song: sunny[0] });
  ok(nothing(g("p3", "unreq", { id: deck().up!.id })), "only its player or the host takes one back");
  g("p2", "unreq", { id: deck().up!.id });
  ok(deck().up?.by === "p3" && deck().up?.text === "晴天" && deck().reqs.length === 0, "Ben takes his back: the next one comes up");
  g("p1", "unreq", { id: deck().up!.id });
  ok(deck().up === null, "the host can take back anyone's");

  // the fader across the middle plays it too
  advance(6000);
  g("p4", "req", { song: sunny[0] });
  ok(deck().up?.by === "p4" && deck().b === "cpop", "Dan's 晴天 up next on B");
  advance(1300);
  g("p2", "fader", { value: 0.8 });
  ok(deck().now?.by === "p4" && deck().up === null && Object.keys(deck().votes).length === 0, "Ben slides the fader over: it plays now");
  advance(1300);
  g("p2", "fader", { value: 0.1 });
  ok(deck().now === null, "and back: it's off the air");

  // up to 8 waiting; the end of the set keeps them for the next
  for (const [i, pid] of ["p1", "p2", "p3"].entries()) {
    advance(6000);
    g(pid, "req", { text: `song ${i}` });
  }
  ok(deck().up?.by === "p1" && deck().reqs.length === 2, "one up next, two waiting");
  g("p1", "phase", { phase: "end" });
  ok(deck().up === null && deck().now === null && deck().reqs.length === 3 && deck().reqs[0].by === "p1", "the set ends: the one up next goes back to the front of the line");
  ok(nothing(g("p4", "req", { text: "late" })), "no asking after the end");
  g("p1", "again");
  ok(deck().reqs.length === 3 && deck().up === null, "another set keeps them");
  sc("live", { source: "fake" });
  ok(deck().up?.by === "p1" && deck().reqs.length === 2, "and its music starts with the first");
  const e2 = new RoomEngine(freshRoom("DJRM", clock), host);
  e2.screenHello("tv-m", true, "dj");
  dropMode(e2, "tv-m");
  // (a full table, 15, seven each would be 105)
  for (let i = 1; i <= 15; i++) e2.hello(`q${i}`, `Q${i}`, false);
  e2.flush();
  for (let round = 0; round < 7; round++) {
    for (let i = 1; i <= 15; i++) {
      e2.act(`q${i}`, { a: "g", g: { x: "req", text: `song ${i} ${round}` } });
      e2.flush();
    }
    clock += 6000;
    e2.due();
    e2.flush();
  }
  ok((e2.view("q1").game as V<"dj">).deck.reqs.length === DECK.reqMax, `${DECK.reqMax} waiting at most, the whole table`);
  void beat;
});

test("dj: 点给谁 (Steve on Dec 2): who a song is for and a line to them, cut and filtered, for the whole room and the big screen; a birthday song by the 🎂 or by its words", () => {
  const e = new RoomEngine(freshRoom("DJGF", clock), host);
  e.screenHello("tv-gf", true, "dj");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
    ["p3", "Cat"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    return e.flush();
  };
  g("p2", "req", { text: "晴天", to: "  Amy\n🎈 ", note: "祝你" + "快乐".repeat(40) });
  let r = dv("p3").deck.reqs[0];
  ok(r.to === "Amy 🎈" && Array.from(r.note ?? "").length === GIFT.note && r.bday === undefined, `who it's for (one line, trimmed) and a line cut at ${GIFT.note} characters, read by another phone too; no birthday`);
  ok((e.view("tv-gf").game as V<"dj">).deck.reqs[0].to === "Amy 🎈", "and by the big screen");
  g("p3", "req", { text: "生日歌", to: "x".repeat(30), bday: true });
  r = dv("p1").deck.reqs[1];
  ok(r.bday === true && Array.from(r.to ?? "").length === GIFT.to && r.note === undefined, `the 🎂: a birthday song; who it's for cut at ${GIFT.to} characters; no line`);
  g("p1", "req", { text: "晴天", note: "Happy birthday Ben" });
  ok(dv("p1").deck.reqs[2].bday === true, "a line wishing a happy birthday makes it a birthday song too");
  clock += 6000;
  g("p2", "req", { text: "稻香", to: "", note: "   ", bday: "yes" });
  r = dv("p2").deck.reqs[3];
  ok(r.to === undefined && r.note === undefined && r.bday === undefined, "left empty (or not a yes): a song like any other");
});

test("dj: 唱歌模式 (Steve on Dec 2): a song its player sings, its karaoke video over the whole TV while it plays (back in its corner after), the table's cheers counted, and who sang with how many", () => {
  const e = new RoomEngine(freshRoom("DJSG", clock), host);
  e.screenHello("tv-sg", true, "dj");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
    ["p3", "Cat"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    return e.flush();
  };
  const sc = (x: string, rest: Record<string, unknown> = {}) => {
    const took = e.screenAct("tv-sg", { x, ...rest });
    e.flush();
    return took;
  };
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    e.flush();
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const onAir = () => {
    advance(DECK.jukeWaitMs + 10);
    const sw = dv("p1").deck.drop!;
    advance(sw.at - clock + 5);
  };
  sc("live", { source: "fake" });
  sc("grid", { at: clock, bar: 0, bpm: 125 });
  ok(nothing(g("p3", "cheer", { k: 0 })), "nobody sings: a cheer goes nowhere");
  g("p2", "req", { yt: ["kJQP7kiw5Fk", "晴天 KTV", "KTV Channel"], sing: true });
  ok(dv("p3").deck.up?.sing === true, "Ben's song, to sing: the whole room knows");
  onAir();
  let song = dv("p1").deck.song;
  ok(song?.by === "p2" && song.sing === true && dv("p1").full === true, "it plays whole, sung: its video over the whole TV");
  ok(nothing(g("p3", "cheer", { k: 4 })) && nothing(g("p3", "cheer", { k: 1.5 })) && nothing(g("p3", "cheer", {})), "a cheer that isn't one of the four: not taken");
  const o = g("p3", "cheer", { k: 0 });
  ok(o.light && o.events.some((ev) => ev.k === "fx" && ev.fx === "cheer" && ev.pid === "p3" && ev.data?.[0] === 0), "Cat's 👏: flies up the big screen (light: a party sends lots)");
  ok(nothing(g("p3", "cheer", { k: 1 })), "a second one at once from the same phone: not taken");
  clock += CHEER.gapMs;
  g("p3", "cheer", { k: 1 });
  g("p1", "cheer", { k: 3 });
  g("p2", "cheer", { k: 2 });
  ok(dv("p1").deck.song?.cheers === 4, "a moment later it is; and everyone's counts, the singer's own too (4)");
  g("p1", "pause");
  clock += CHEER.gapMs;
  ok(nothing(g("p3", "cheer", { k: 0 })), "暂停: no cheers");
  g("p1", "play");
  clock += DECK.sungMs;
  ok(sc("songdone", { id: song!.id }) && dv("p1").deck.song === null, "it ends");
  const sung = dv("p3").deck.sung;
  ok(sung?.by === "p2" && sung.n === 4 && sung.at === clock && dv("p1").full === false, "who sang it, with how many cheers, for the big screen's 唱完了; the video back in its corner");
  ok(dv("p3").deck.heard.find((h) => h.id === sung?.id)?.cheers === 4, "and the cheers kept on the night's list, for the poster");
  // a phone that put the video in its corner while someone sang: it stays there after
  g("p3", "req", { yt: ["abcdefghijk", "Yellow karaoke", "Sing King"], sing: true });
  advance(DECK.jukeGapMs + 10);
  onAir();
  song = dv("p1").deck.song;
  ok(song?.sing === true && dv("p1").full === true, "Cat sings next: over the whole TV");
  g("p2", "full", { on: false });
  g("p2", "full", { on: true });
  ok(sc("songdone", { id: song!.id }) && dv("p1").full === true, "Ben put it back over the whole TV himself: it stays there after");
  ok(dv("p3").deck.sung?.by === "p2", "off again as it began: nobody sang, nothing to applaud");
  // a song not to sing, and one asked to sing that only has the DJ's remix
  g("p1", "full", { on: false });
  g("p1", "req", { yt: ["zyxwvutsrqp", "Song", "Chan"] });
  advance(DECK.jukeGapMs + 10);
  onAir();
  ok(dv("p1").deck.song?.sing === undefined && dv("p1").full === false, "a song not to sing: in its corner, as before");
  ok(nothing(g("p2", "cheer", { k: 0 })), "and no cheers for it");
  g("p2", "req", { text: "稻香", sing: "yes" });
  ok(dv("p2").deck.reqs.at(-1)?.sing === undefined, "a sing that isn't a yes: not taken");
});

test("dj: 歌单空了自动续歌 (Steve on Dec 2): the speaker's pick when the 歌单 runs out, one at a time, with its video, after every song asked for; anyone's switch", () => {
  const e = new RoomEngine(freshRoom("DJAN", clock), host);
  e.screenHello("tv-an", true, "dj");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    return e.flush();
  };
  const sc = (x: string, rest: Record<string, unknown> = {}) => {
    const took = e.screenAct("tv-an", { x, ...rest });
    e.flush();
    return took;
  };
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    e.flush();
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  sc("live", { source: "fake" });
  sc("grid", { at: clock, bar: 0, bpm: 125 });
  ok(dv("p1").autoNext === true, "on from the start");
  // (the night's first song is somebody's: from then on the DJ's pick waits its turn as any does)
  g("p1", "req", { yt: ["aaaaaaaaaaa", "First", "Chan"] });
  for (let i = 0; i < 40 && !dv("p1").deck.song; i++) advance(500);
  ok(dv("p1").deck.song?.by === "p1", "Amy's song plays");
  const YT1: [string, string, string] = ["kJQP7kiw5Fk", "稻香 MV", "周杰伦"];
  const YT2: [string, string, string] = ["abcdefghijk", "晴天 MV", "周杰伦"];
  ok(nothing(g("p2", "req", { yt: YT1, auto: true })), "a phone's pick: not taken (only the speaker picks)");
  ok(!sc("req", { text: "稻香", auto: true }), "the speaker's pick without its video: not taken");
  const took = e.screenAct("tv-an", { x: "req", yt: YT1, auto: true });
  const said = e.flush();
  ok(took && !said.events.some((ev) => ev.k === "fx" && ev.fx === "req"), "the speaker's pick, with its video: taken, without the TV's \"点了一首歌\" chip");
  ok(dv("p1").deck.up?.auto === true && dv("p1").deck.up?.by === SHARED_BY, "up next, the table's");
  ok(!sc("req", { yt: YT2, auto: true }), "one at a time");
  // a song asked for goes before it
  advance(1100);
  g("p2", "req", { yt: ["zyxwvutsrqp", "Song", "Chan"] });
  ok(dv("p1").deck.up?.by === "p2" && dv("p1").deck.reqs.length === 1 && dv("p1").deck.reqs[0].auto === true, "Ben's song goes up next; the pick waits after it");
  advance(1100);
  g("p1", "req", { yt: ["mnopqrstuvw", "Other", "Chan"] });
  const order = () => reqOrder(dv("p1").deck.reqs, dv("p1").deck.reqOn, clock).map((r) => (r.auto ? "auto" : r.by)).join(",");
  ok(order() === "p1,auto", `a later song asked for waits before the pick too, on every phone's 歌单 (${order()})`);
  g("p1", "shuffle", { on: true });
  g("p1", "unreq", { id: dv("p1").deck.up!.id });
  ok(dv("p1").deck.up?.by === "p1" && dv("p1").deck.reqs.length === 1 && dv("p1").deck.reqs[0].auto === true, "随机 on, Ben's taken back: Amy's goes up next, never the pick before a song asked for");
  // its switch, anyone's (the host's till Dec 24); off, the pick waiting goes
  g("p2", "autonext", { on: false });
  ok(dv("p1").autoNext === false && !dv("p1").deck.reqs.some((r) => r.auto), "Ben turns it off: the pick waiting goes");
  ok(!sc("req", { yt: YT2, auto: true }), "and the speaker can't pick while it's off");
  g("p1", "autonext", { on: true });
  ok(dv("p2").autoNext === true, "back on");
});

test("dj: straight into the party (Steve on Dec 25: \"不需要这个页面，直接开始进行\"): the DJ opens with a song, on at once; the first one asked for takes its place; a second screen is told where the music is", () => {
  const night = (code: string) => {
    const e = new RoomEngine(freshRoom(code, clock), host);
    e.screenHello("tv-one", true, "dj");
    for (const [p, n] of [
      ["p1", "Amy"],
      ["p2", "Ben"],
    ])
      e.hello(p, n, false);
    e.flush();
    const t = {
      e,
      dv: (pid = "p1") => e.view(pid).game as V<"dj">,
      g: (pid: string, x: string, rest: Record<string, unknown> = {}) => (e.act(pid, { a: "g", g: { x, ...rest } }), e.flush()),
      sc: (x: string, rest: Record<string, unknown> = {}, sid = "tv-one") => {
        const took = e.screenAct(sid, { x, ...rest });
        e.flush();
        return took;
      },
      wait: (ms: number) => {
        const end = clock + ms;
        for (let at = e.nextAlarm(); at !== null && at <= end; at = e.nextAlarm()) {
          clock = Math.max(clock, at);
          e.due();
          e.flush();
        }
        clock = end;
      },
    };
    t.sc("live", { source: "fake" });
    return t;
  };
  const DJ1: [string, string, string] = ["kJQP7kiw5Fk", "稻香", "周杰伦"];
  const DJ2: [string, string, string] = ["abcdefghijk", "晴天", "周杰伦"];
  const BEN: [string, string, string] = ["zyxwvutsrqp", "Ben's", "Chan"];

  const t = night("DJO1");
  ok(t.sc("req", { yt: DJ1, auto: true }) && t.dv().deck.song?.yt === DJ1[0] && !t.dv().deck.up, "the DJ's opening song is on the moment it's picked");
  ok(t.dv("tv-two").other === true && t.dv("tv-one").other === undefined && t.dv("p1").other === undefined, "another screen is told the music comes out of this one, before it has given any bars");
  ok(!t.sc("req", { yt: DJ2, auto: true }, "tv-two") && !t.sc("songdone", { id: t.dv().deck.song!.id }, "tv-two"), "and can't speak for it");
  t.sc("tap", { on: true });
  t.wait(30 * 60_000);
  ok(t.dv().deck.song?.yt === DJ1[0] && t.dv().deck.heard.length === 1, "its video waits for a tap: half an hour later it's still that song, not eight others nobody heard");
  t.g("p2", "req", { yt: BEN });
  ok(t.dv().deck.song?.yt === BEN[0] && t.dv().deck.song.by === "p2" && t.dv().deck.heard.map((r) => r.by).join() === "p2", "Ben asks for one: it's on now, and the one nobody heard isn't on the night's list");
  t.g("p1", "req", { yt: ["mnopqrstuvw", "Amy's", "Chan"] });
  ok(t.dv().deck.song?.yt === BEN[0] && t.dv().deck.up?.by === "p1", "Amy's waits for Ben's to end");
  t.sc("songdone", { id: t.dv().deck.song!.id });
  t.sc("songdone", { id: t.dv().deck.song!.id });
  t.sc("req", { yt: DJ1, auto: true });
  t.wait(60_000);
  ok(t.dv().deck.song?.yt === DJ1[0], "nobody's left: the DJ's again");
  t.wait(1100);
  t.g("p2", "req", { yt: ["bbbbbbbbbbb", "Ben again", "Chan"] });
  ok(t.dv().deck.song?.yt === DJ1[0] && t.dv().deck.up?.by === "p2", "later in the night one asked for waits for the song on, the DJ's or not");

  const h = night("DJO2");
  h.sc("req", { yt: DJ1, auto: true });
  h.sc("len", { id: h.dv().deck.song!.id, s: 200 });
  h.g("p1", "pause");
  h.g("p2", "req", { yt: BEN });
  ok(h.dv().deck.song?.yt === DJ1[0] && h.dv().deck.up?.by === "p2", "paused, nothing comes on");
  h.wait(1100);
  h.g("p1", "play");
  ok(h.dv().deck.song?.yt === BEN[0] && h.dv().deck.heard.length === 2, "played on: Ben's, and the one they heard some of stays on the list");

  const n = night("DJO3");
  n.sc("req", { yt: DJ1, auto: true });
  n.g("p2", "import", { names: [["夜曲", "周杰伦"]], from: "ne" });
  if (n.dv().deck.up?.find) {
    ok(n.dv().deck.song?.yt === DJ1[0], "one by its name only: the DJ's plays till its video is found");
    n.sc("found", { id: n.dv().deck.up!.id, yt: ["ccccccccccc", "夜曲 MV", "周杰伦"] });
    ok(n.dv().deck.song?.yt === "ccccccccccc", "found: on");
  } else ok(false, "a song by its name goes on the 歌单");

  const l = night("DJO4");
  l.g("p1", "plan", { songs: [["ddddddddddd", "老歌", "邓丽君"], ["eeeeeeeeeee", "老歌二", "邓丽君"]], name: ["爸妈的歌", "Old ones"], say: ["走起", "Here we go"] });
  l.wait(30_000);
  ok(l.dv().deck.song?.yt === "ddddddddddd", "a list someone had the DJ pick is on");
  l.g("p2", "req", { yt: BEN });
  ok(l.dv().deck.song?.yt === "ddddddddddd" && l.dv().deck.up?.by === "p2", "that's somebody's: one asked for waits for its song to end");
});

test("dj: 导入歌单 (Steve on Dec 2): a YouTube playlist's songs onto the 歌单 at once, in its order, as many as the player has room for, one chip on the TV", () => {
  const e = new RoomEngine(freshRoom("DJIM", clock), host);
  e.screenHello("tv-im", true, "dj");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const imp = (pid: string, yt: unknown) => {
    e.act(pid, { a: "g", g: { x: "import", yt } });
    return e.flush();
  };
  const vid = (i: number) => `vid${String(i).padStart(8, "0")}`;
  const list = (n: number, from = 0) => Array.from({ length: n }, (_, i) => [vid(from + i), `Song ${from + i}`, "Chan"]);
  ok(nothing(imp("p2", [])) && nothing(imp("p2", "nope")), "nothing to import: nothing");
  const o = imp("p2", [...list(3), ["bad", "x", "y"], [vid(9), "", "Chan"]]);
  const mine = dv("p2").deck.reqs.filter((r) => r.by === "p2");
  ok(mine.length === 3 && mine.map((r) => r.yt).join() === [vid(0), vid(1), vid(2)].join() && mine.every((r) => r.text === "Song " + mine.indexOf(r)), `the good ones, in the playlist's order (${mine.map((r) => r.yt).join(", ")}); one that isn't a video, or has no title: left out`);
  ok(o.events.filter((ev) => ev.k === "fx" && ev.fx === "req").length === 1, "one chip on the TV for the whole playlist");
  ok(nothing(imp("p2", list(2, 20))), "another import at once: not taken (one a second, as for a song)");
  clock += DECK.reqGapMs;
  imp("p2", list(DECK.reqEach + 5, 40));
  const theirs = dv("p2").deck.reqs.filter((r) => r.by === "p2").length + (dv("p2").deck.up?.by === "p2" ? 1 : 0);
  ok(theirs === DECK.reqEach, `as many as they have room for (${theirs} of ${DECK.reqEach})`);
});

test("dj: 照片墙 (Steve on Dec 2): the speaker says a player's photo is on its wall: counted for them (the photo stays on the big screen)", () => {
  const e = new RoomEngine(freshRoom("DJPH", clock), host);
  e.screenHello("tv-ph", true, "dj");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const sc = (x: string, rest: Record<string, unknown> = {}) => {
    const took = e.screenAct("tv-ph", { x, ...rest });
    return { took, out: e.flush() };
  };
  sc("live", { source: "fake" });
  sc("grid", { at: clock, bar: 0, bpm: 125 });
  const a = sc("photo", { by: "p2" });
  ok(a.took && dv("p1").deck.photos.p2 === 1 && a.out.events.some((ev) => ev.k === "fx" && ev.fx === "photo" && ev.pid === "p2"), "Ben's photo: counted, and the phones hear of it");
  sc("photo", { by: "p2" });
  ok(dv("p2").deck.photos.p2 === 2, "his second");
  ok(!sc("photo", { by: "nobody" }).took && !sc("photo", {}).took, "someone not at the table, or nobody: not taken");
});

test("dj: 导入歌单 from another app (Steve on Dec 2): songs by name, word-filtered for the whole table, their videos found by the speaker once each is up next (none in time: the DJ's remix)", () => {
  const e = new RoomEngine(freshRoom("DJOT", clock), host);
  e.screenHello("tv-ot", true, "dj");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const imp = (pid: string, rest: Record<string, unknown>) => {
    e.act(pid, { a: "g", g: { x: "import", ...rest } });
    return e.flush();
  };
  const sc = (x: string, rest: Record<string, unknown> = {}) => {
    const took = e.screenAct("tv-ot", { x, ...rest });
    e.flush();
    return took;
  };
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    e.flush();
  };
  ok(nothing(imp("p2", { names: [["晴天", "周杰伦"]] })) && nothing(imp("p2", { from: "xx", names: [["晴天", "周杰伦"]] })), "names without the app they're from, or another app: not taken");
  imp("p2", { from: "ne", names: [["晴天", "周杰伦"], ["", "nobody"], ["稻香\n", "周杰伦"], "bad"] });
  const theirs = dv("p1").deck.reqs.filter((r) => r.by === "p2");
  ok(theirs.length === 2 && theirs[0].text === "晴天" && theirs[0].artist === "周杰伦" && theirs[0].from === "ne" && theirs[0].find === true && theirs[1].text === "稻香", `two songs, in order, the names the whole table reads (another phone: ${theirs.map((r) => r.text).join(", ")}); an empty one, or not a pair: left out`);
  ok((e.view("tv-ot").game as V<"dj">).deck.reqs[0].text === "晴天", "the big screen reads them too (it finds their videos by them)");
  imp("p1", { from: "qq", names: [["安静", "周杰伦"]], sing: true });
  ok(dv("p2").deck.reqs.at(-1)!.sing === true && theirs.every((r) => !r.sing), "in KTV 模式 they're hers to sing (Dec 25)");
  e.act("p1", { a: "g", g: { x: "unreq", id: dv("p1").deck.reqs.at(-1)!.id } });
  e.flush();
  // the night starts: the first is up next, and waits a moment for its video
  sc("live", { source: "fake" });
  sc("grid", { at: clock, bar: 0, bpm: 125 });
  const up = dv("p1").deck.up!;
  ok(up.text === "晴天" && up.find === true, "up next, its video still to find");
  advance(DECK.jukeWaitMs + 10);
  ok(dv("p1").deck.drop === null, "a moment on, the switch waits for its video (not the usual 1.5 s)");
  ok(!sc("found", { id: "other", yt: ["kJQP7kiw5Fk", "晴天 MV", "周杰倫 Jay Chou"] }) && !sc("found", { id: up.id, yt: ["bad", "", ""] }), "another song's, or a video that isn't one: not taken");
  ok(sc("found", { id: up.id, yt: ["kJQP7kiw5Fk", "晴天 MV", "周杰倫 Jay Chou"] }) && dv("p1").deck.up?.yt === "kJQP7kiw5Fk" && dv("p1").deck.up?.find === undefined, "the speaker found it: it has its video");
  advance(DECK.jukeWaitMs + 10);
  const sw = dv("p1").deck.drop!;
  ok(!!sw && sw.quiet === true, "and its switch starts as any other's");
  advance(sw.at - clock + 5);
  ok(dv("p1").deck.song?.yt === "kJQP7kiw5Fk", "it plays whole");
  // the next: nothing found in time
  sc("songdone", { id: dv("p1").deck.song!.id });
  const next = dv("p1").deck.up!;
  ok(next.text === "稻香" && next.find === true, "the next one up, its video to find");
  advance(DECK.jukeWaitMs + 10);
  ok(dv("p1").deck.drop === null, "it waits for its video too");
  // (the DJ's remix: once the speaker's deck plays its style, as for any song by name)
  sc("decks", { a: dv("p1").deck.a, b: dv("p1").deck.b });
  advance(DECK.findMs);
  const sw2 = dv("p1").deck.drop!;
  ok(!!sw2, `no word from the speaker in ${DECK.findMs / 1000} s: it goes on without`);
  advance(sw2.at - clock + 5);
  ok(dv("p1").deck.song === null && dv("p1").deck.now?.text === "稻香" && dv("p1").deck.now?.find === undefined, "as the DJ's remix");
  ok(!sc("found", { id: next.id }), "a late word: let go");
});

test("dj: a song found on YouTube: every field checked, its name word-filtered for everyone, played whole on the big screen, the deck waiting", () => {
  const e = new RoomEngine(freshRoom("DJYT", clock), host);
  e.screenHello("tv-yt", true, "dj");
  dropMode(e, "tv-yt");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
    ["p3", "Cat"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    return e.flush();
  };
  const sc = (x: string, rest: Record<string, unknown> = {}) => {
    const took = e.screenAct("tv-yt", { x, ...rest });
    e.flush();
    return took;
  };
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    e.flush();
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const ID = "kJQP7kiw5Fk";
  ok(nothing(g("p2", "req", { yt: ["not-an-id", "Song", "Chan"] })) && nothing(g("p2", "req", { yt: [ID, "  ", "Chan"] })) && nothing(g("p2", "req", { yt: [ID, "Song"] })), "a video id that isn't one, no title, or not every field: not taken");
  ok(nothing(g("p2", "req", { apple: [1, "Song", "Singer", "x", "us"] })), "Apple's songs aren't taken any more");
  g("p2", "req", { yt: [ID, "Despacito‮", "Luis Fonsi"] });
  const r = dv("p2").deck.reqs[0];
  ok(r.text === "Despacito" && r.artist === "Luis Fonsi" && r.yt === ID && r.ytT === "Despacito" && r.p === undefined, "a song found on YouTube: its title (cleaned), channel and video");
  ok(r.style === styleForRequest("Despacito Luis Fonsi"), `in a style from its title and channel (${r.style})`);
  const other = dv("p3").deck.reqs[0];
  ok(other.text === "Despacito" && other.artist === "Luis Fonsi" && other.yt === ID, "every phone reads its title and channel (since Dec 21; till then only its player and the host)");
  ok(dv("p1").deck.reqs[0].text === "Despacito", "the host reads it");
  // the drop into it: the song plays whole from the drop's bar, the deck waiting
  sc("live", { source: "fake" });
  sc("grid", { at: clock, bar: 0, bpm: 125 });
  ok(dv("p1").deck.up?.yt === ID, "up next");
  advance(1000);
  sc("decks", { a: "house", b: dv("p1").deck.b });
  for (let i = 0; i < 40 && !dv("p1").deck.drop; i++) {
    advance(250);
    g(`p${(i % 3) + 1}`, "charge", { n: 8 });
  }
  const dr = dv("p1").deck.drop!;
  clock = dr.cue + 20;
  g("p1", "drop", { c: clock });
  advance(dr.at - clock + 5);
  const song = dv("p1").deck.song;
  ok(!!song && song.yt === ID && song.by === "p2" && song.at === clock, "it lands: the whole song plays from the drop's bar (the big screen has it ready, the DJ lets go with the boom)");
  // (an older speaker's word for where its beats fall, for 跟着跳, taken out on Nov 14: nothing)
  ok(!sc("songbeat", { id: song!.id, off: 250, bpm: 95.99, slow: true }) && !("beat" in (dv("p3").deck.song ?? {})), "an older speaker's song beat: not taken, nothing stored");
  ok(nothing(g("p1", "charge", { n: 8 })) && nothing(g("p1", "pad", { pad: "echo" })) && nothing(g("p1", "pad", { pad: "brake" })) && nothing(g("p1", "fader", { value: 0.3 })), "while it plays the deck waits: no build-up, no fader, none of the pads that work the music");
  ok(!nothing(g("p1", "pad", { pad: "horn" })) && !nothing(g("p2", "pad", { pad: "siren" })), "but the pads that are a sound of their own play over it (Steve: the effects to hype the floor)");
  ok(!sc("songdone", { id: "other" }), "the big screen's word for another song: not taken");
  ok(sc("songdone", { id: song!.id }) && dv("p1").deck.song === null, "the big screen says it ended: the DJ comes back");
  // and the time limit, and a skip
  g("p3", "req", { yt: ["abcdefghijk", "Another", "Chan"] });
  ok(dv("p1").deck.up?.yt === "abcdefghijk", "the next one is up");
  advance(41_000);
  sc("decks", { a: dv("p1").deck.a, b: dv("p1").deck.b });
  advance(6000);
  const auto = dv("p1").deck.drop;
  ok(!!auto, "nobody drops into it: the DJ does");
  advance(auto!.at - clock + 5);
  ok(dv("p1").deck.song?.by === "p3", "it plays whole");
  ok(!nothing(g("p2", "songskip")) && dv("p1").deck.song === null, "anyone at the table skips it (an older page's 切歌; since Nov 12 the player is on every phone): the DJ comes back");
  // a video YouTube won't play here: the big screen finds out while getting it ready
  advance(6000);
  g("p2", "req", { yt: ["zyxwvutsrqp", "Gone song", "Chan"] });
  const dead = dv("p1").deck.up;
  ok(dead?.yt === "zyxwvutsrqp", "Ben's next is up, with its video");
  ok(!e.screenAct("tv-other", { x: "nosong", id: dead!.id }), "another screen can't take it off");
  ok(!sc("nosong", { id: "someone-else" }), "nor a word about a song that isn't up next");
  ok(sc("nosong", { id: dead!.id }), "the speaker's word that it won't play is taken");
  const mended = dv("p2").deck.up;
  ok(mended?.id === dead!.id && mended.yt === undefined && mended.ytT === undefined && mended.find === true && mended.lost === "zyxwvutsrqp", "the video comes off it, another to be found by its name (Dec 22)");
  ok(!sc("nosong", { id: dead!.id }), "said again: nothing more to do");
  ok(sc("found", { id: dead!.id, yt: ["zyxwvutsrqp", "Gone song", "Chan"] }), "the same one found again");
  const stripped = dv("p2").deck.up;
  ok(stripped?.id === dead!.id && stripped.yt === undefined && stripped.find === undefined && stripped.ytNo === true, "is no use: no video for it");
  advance(70_000);
  sc("decks", { a: dv("p1").deck.a, b: dv("p1").deck.b });
  advance(6000);
  const plain = dv("p1").deck.drop;
  ok(!!plain, "the DJ drops into it");
  advance(plain!.at - clock + 5);
  ok(dv("p1").deck.now?.id === dead!.id && dv("p1").deck.song === null, "it lands as the DJ's remix alone: no whole song to wait for");
});

test("dj: 点歌模式 (the jukebox), the booth's only way since Nov 12: no build-up, DROP or picks; the songs asked for one after another, nothing between them (Steve on Dec 24: \"不需要停顿\"); the video over the whole TV on anyone's word", () => {
  const e = new RoomEngine(freshRoom("DJJK", clock), host);
  e.screenHello("tv-jk", true, "dj");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
    ["p3", "Cat"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    return e.flush();
  };
  const sc = (x: string, rest: Record<string, unknown> = {}) => {
    const took = e.screenAct("tv-jk", { x, ...rest });
    e.flush();
    return took;
  };
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    e.flush();
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  ok(dv("p2").juke === true && dv("p2").full === false, "点歌模式 from the start (Steve on Nov 12: \"不需要drop了\"), the video in its corner");
  // a booth saved before Nov 12, with the build-up and DROP on: it goes over to 点歌模式, once
  const saved = e.d.game!.s as { juke: boolean; rev?: number };
  saved.juke = false;
  delete saved.rev;
  ok(dv("p2").juke === true, "a booth saved before goes over to 点歌模式");
  sc("live", { source: "fake" });
  sc("grid", { at: clock, bar: 0, bpm: 125 });
  ok(nothing(g("p1", "juke", { on: false })) && dv("p2").juke === true, "no phone switches it off, the host's neither (an older page's switch)");
  ok(nothing(g("p2", "charge", { n: 8 })), "no build-up");
  ok(nothing(g("p3", "vote", { style: "techno" })), "nor picks");
  // a song asked for, nothing else playing: it starts a few seconds on, with no countdown to press
  g("p2", "req", { yt: ["kJQP7kiw5Fk", "Despacito", "Luis Fonsi"] });
  ok(dv("p1").deck.up?.by === "p2", "Ben's song is up next");
  advance(DECK.jukeWaitMs + 10);
  const sw = dv("p1").deck.drop;
  ok(!!sw && sw.quiet === true && sw.auto === true, "a moment later the switch into it is on its way, without the DJ's deck having the style yet (the song plays whole)");
  const beat = 60_000 / 125;
  ok(!!sw && sw.at - clock >= (DECK.jukeBeats - 0.01) * beat && sw.at - clock <= (DECK.jukeBeats + 4) * beat, `on the first bar ${DECK.jukeBeats} beats on (${Math.round(sw!.at - clock)} ms)`);
  ok(dv("p1").deck.charge === 0, "the build-up stays empty");
  clock = sw!.cue + 10;
  ok(nothing(g("p3", "drop", { c: clock })), "DROP doesn't count on it");
  advance(sw!.at - clock + 5);
  const song = dv("p1").deck.song;
  ok(song?.by === "p2" && song.yt === "kJQP7kiw5Fk" && dv("p1").deck.last?.quiet === true && dv("p1").deck.last?.hits.length === 0, "on its bar the song plays whole, a quiet switch (no boom, no party)");
  // the next one, asked for while it plays, follows the moment it ends
  g("p3", "req", { yt: ["abcdefghijk", "Another", "Chan"] });
  ok(dv("p1").deck.up?.by === "p3" && dv("p1").deck.drop === null, "Cat's is up next, waiting for Ben's to end");
  advance(30_000);
  ok(dv("p1").deck.drop === null && dv("p1").deck.song?.by === "p2", "nothing cuts Ben's song short");
  ok(sc("songdone", { id: song!.id }) && dv("p1").deck.song?.by === "p3" && dv("p1").deck.song.at === clock && dv("p1").deck.drop === null, "it ends: Cat's is on that very moment, no DJ in between");
  ok(dv("p1").deck.last?.quiet === true && dv("p1").deck.now?.by === "p3" && dv("p1").deck.up === null, "a quiet switch, the screens name hers, nothing more up next");
  ok(!sc("songdone", { id: song!.id }) && dv("p1").deck.song?.by === "p3", "Ben's over, said again: Cat's plays on");
  // the video over the whole TV: anyone's word, back in its corner the same way
  ok(!nothing(g("p2", "full", { on: true })) && dv("p1").full === true && dv("p3").full === true, "Ben puts the video over the whole TV");
  ok(nothing(g("p3", "full", { on: true })), "asked again: nothing more to do");
  ok(!nothing(g("p3", "full", { on: false })) && dv("p1").full === false, "Cat puts it back in its corner");
  ok(sc("songdone", { id: dv("p1").deck.song!.id }) && dv("p1").deck.song === null, "Cat's ends, nothing else asked for: the DJ plays on");
  advance(DECK.jukeGapMs + 10);
  ok(dv("p1").deck.drop === null, "and no switch is on its way");
  // a new set keeps it
  g("p1", "phase", { phase: "end" });
  g("p1", "again");
  ok(dv("p2").juke === true && dv("p2").full === false, "another set: still 点歌模式, the video back in its corner");
});

test("dj: the player on every phone (Steve on Nov 12: \"一键播放，切歌，暂停，上一曲\"): anyone at the table, or the shared phone, holds the room's music and carries it on, skips to the next song, goes back to the one before", () => {
  const e = new RoomEngine(freshRoom("DJPY", clock), host);
  e.screenHello("tv-py", true, "dj");
  e.screenHello("tv-py2", true, "dj");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
    ["p3", "Cat"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    return e.flush();
  };
  const sc = (x: string, rest: Record<string, unknown> = {}, sid = "tv-py") => {
    const took = e.screenAct(sid, { x, ...rest });
    e.flush();
    return took;
  };
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    e.flush();
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const ask = (pid: string, id: string) => g(pid, "req", { yt: [id, `Song ${id}`, "Chan"] });
  /** the switch on its way into the next song lands; `soon` (切歌, 上一曲): it's on already, nothing to wait for */
  const landed = (what: string, soon = false) => {
    const sw = dv("p1").deck.drop;
    if (soon) return ok(!sw && dv("p1").deck.song?.at === clock, what);
    ok(!!sw && sw.quiet === true, `${what}${sw ? ` (${Math.round(sw.at - clock)} ms on)` : ""}`);
    if (sw) advance(sw.at - clock + 5);
  };
  const playing = () => dv("p2").deck.song?.yt ?? null;
  const A = "aaaaaaaaaa1";
  const B = "bbbbbbbbbb2";
  const C = "cccccccccc3";
  const D = "dddddddddd4";
  ok(nothing(g("p3", "pause")) && nothing(g("p3", "next")) && nothing(g("p3", "prev")), "before the music starts: nothing to pause, skip or go back to");
  sc("live", { source: "fake" });
  sc("grid", { at: clock, bar: 0, bpm: 125 });
  ask("p1", A);
  advance(DECK.jukeWaitMs + 10);
  landed("Amy's song comes on");
  ok(playing() === A, "Amy's plays");
  ok(nothing(g("p3", "prev")), "上一曲 with none before it: nothing");
  ask("p2", B);
  ask("p3", C);
  ok(dv("p1").deck.up?.yt === B && dv("p1").deck.reqs[0]?.yt === C, "Ben's up next, Cat's after it");

  // 暂停 and 播放: anyone (Cat: not the host, not her song)
  advance(20_000);
  const t0 = dv("p1").deck.song!.at;
  ok(!nothing(g("p3", "pause")) && dv("p2").deck.paused === clock, "Cat pauses it: the room's music held, every phone reads it");
  ok(nothing(g("p2", "pause")), "paused already: nothing more to do");
  ok(nothing(g("p2", "pad", { pad: "echo" })) && !nothing(g("p2", "pad", { pad: "horn" })), "the DJ's pads wait with it (the air horn and the other sounds of their own still play)");
  advance(13 * 60_000);
  ok(playing() === A && !dv("p1").deck.drop, "held 13 minutes: the song's 12-minute limit doesn't run, nothing comes up next");
  ok(!nothing(g("p2", "play")) && dv("p3").deck.paused === 0, "Ben carries it on");
  ok(dv("p1").deck.song!.at === t0 + 13 * 60_000, "from where it stopped: its start moved on by the pause (the TV plays it from there)");
  ok(nothing(g("p2", "play")), "playing: 播放 again does nothing");

  // 切歌: the next now
  ok(!nothing(g("p3", "next")) && playing() === B, "Cat skips Amy's song (anyone can)");
  landed("Ben's comes straight on", true);
  ok(nothing(g("p1", "next")) && playing() === B, "the host's 切歌 a moment later skips nothing more (Ben's is on already)");
  ok(playing() === B && dv("p1").deck.up?.yt === C, "Ben's plays, Cat's up next");

  // 上一曲: Amy's again, Ben's and Cat's after it as they were
  advance(5000);
  ok(!nothing(g("p2", "prev")), "Ben goes back a song");
  landed("Amy's comes on again", true);
  const d = dv("p1").deck;
  ok(d.song?.yt === A && d.song.by === "p1", "Amy's plays again, hers");
  ok(d.up?.yt === B && d.reqs[0]?.yt === C && !!d.reqs[0].back, "Ben's and Cat's back first on the 歌单, in their order");
  ok(playing() === A && dv("p1").deck.up?.yt === B, "Amy's plays again, Ben's up next");
  ok(dv("p1").deck.heard.map((r) => r.yt).join() === A, "on the night's list once");
  advance(DECK.reqGapMs);
  ask("p1", D);
  ok(dv("p1").deck.reqs.map((r) => r.yt).join() === [C, D].join(), "a song asked for now waits behind the ones put back");
  ok(reqOrder(dv("p3").deck.reqs, dv("p3").deck.reqOn, clock)[0]?.yt === C, "and the phones' 歌单 shows them so");

  // the shared phone (the speaker) has the player too; another screen with the code doesn't
  advance(DECK.ctlGapMs + 10);
  // (the speaker says the bars every 10 s while it plays: still there, still the one speaking)
  sc("tap", { on: false });
  ok(!sc("pause", {}, "tv-py2"), "another screen with the code can't pause it");
  ok(sc("pause") && dv("p2").deck.paused > 0, "the shared phone can");
  ok(sc("play") && dv("p2").deck.paused === 0, "and carry it on");
  ok(!sc("next", {}, "tv-py2"), "nor skip it");
  ok(sc("next"), "the shared phone skips it");
  landed("Ben's comes on", true);
  ok(playing() === B, "Ben's plays");

  // the TV's YouTube player wants a tap on the video (an iPhone's): the phones can say so
  ok(!sc("tap", { on: true }, "tv-py2") && dv("p1").deck.tap === false, "another screen's word that it wants a tap: not taken");
  ok(sc("tap", { on: true }) && dv("p3").deck.tap === true, "the speaker's: every phone reads it");
  ok(!sc("tap", { on: true }), "said again: nothing");
  ok(sc("tap", { on: false }) && dv("p3").deck.tap === false, "tapped: it doesn't any more");
  sc("tap", { on: true });
  advance(DECK.ctlGapMs + 10);
  ok(!nothing(g("p3", "next")) && dv("p1").deck.tap === false, "切歌: the word goes with the song");
  landed("Cat's comes on", true);
  ok(playing() === C && dv("p1").deck.up?.yt === D, "Cat's plays, Amy's next");

  // a song that ends: the next at once; 切歌 on the last one, and the DJ plays on
  ok(sc("songdone", { id: dv("p1").deck.song!.id }), "Cat's ends");
  landed("Amy's is on that moment", true);
  advance(DECK.ctlGapMs + 10);
  ok(playing() === D && !dv("p1").deck.up, "Amy's plays, nothing up next");
  ok(!nothing(g("p3", "next")) && dv("p1").deck.song === null && !dv("p1").deck.drop, "切歌 on the last one: the DJ plays on");
  advance(DECK.ctlGapMs + 10);
  ok(nothing(g("p3", "next")), "nothing playing, nothing up next: nothing to skip to");

  // 上一曲 with nothing playing: the last one again
  ok(!nothing(g("p1", "prev")), "上一曲 with the DJ playing");
  landed("Amy's last one again, now", true);
  ok(playing() === D, "it plays");

  // paused between songs, nothing comes up until 播放
  ok(sc("songdone", { id: dv("p1").deck.song!.id }) && dv("p1").deck.song === null, "it ends: the DJ plays");
  ok(!nothing(g("p1", "pause")), "Amy pauses the DJ");
  advance(DECK.reqGapMs);
  ask("p2", "eeeeeeeeee5");
  advance(10_000);
  ok(dv("p1").deck.up?.yt === "eeeeeeeeee5" && !dv("p1").deck.drop, "a song asked for while it's held waits up next");
  ok(!nothing(g("p2", "play")) && !dv("p1").deck.drop, "播放: the DJ carries on");
  advance(DECK.jukeGapMs + 10);
  ok(!!dv("p1").deck.drop, "and the song up next comes on a moment later");
  // the end of the night lets go of a pause
  g("p3", "pause");
  ok(dv("p1").deck.paused > 0, "held again");
  g("p1", "phase", { phase: "end" });
  ok(dv("p2").deck.paused === 0 && dv("p2").deck.tap === false, "the set ends: nothing held");
  ok(nothing(g("p3", "play")), "and nothing to carry on");
});

test("dj: the player's 快退 and 快进 30 秒 (Steve on Nov 18: \"手机控制端也要有一个快进和快退30秒的功能\"): the song playing whole jumps, anyone at the table's or the shared phone's, paused too, never to before its start", () => {
  const e = new RoomEngine(freshRoom("DJSK", clock), host);
  e.screenHello("tv-sk", true, "dj");
  e.screenHello("tv-sk2", true, "dj");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    return e.flush();
  };
  const sc = (x: string, rest: Record<string, unknown> = {}, sid = "tv-sk") => {
    const took = e.screenAct(sid, { x, ...rest });
    e.flush();
    return took;
  };
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    e.flush();
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  /** how far into the song playing the room is, in seconds */
  const into = () => {
    const d = dv("p2").deck;
    return d.song ? ((d.paused || clock) - d.song.at) / 1000 : null;
  };
  ok(nothing(g("p2", "seek", { by: 30 })), "before the music starts: nothing to jump in");
  sc("live", { source: "fake" });
  sc("grid", { at: clock, bar: 0, bpm: 125 });
  advance(5000);
  ok(nothing(g("p2", "seek", { by: 30 })), "the DJ playing, no song: nothing to jump in");
  g("p1", "req", { yt: ["aaaaaaaaaa1", "Song A", "Chan"] });
  advance(DECK.jukeWaitMs + 10);
  const sw = dv("p1").deck.drop;
  if (sw) advance(sw.at - clock + 5);
  ok(!!dv("p1").deck.song?.yt, "Amy's song plays whole");
  advance(20_000);
  ok(into() === 20, "20 seconds in");

  // anyone at the table (Ben: not the host, not his song)
  ok(!nothing(g("p2", "seek", { by: DECK.seekS })) && into() === 50, "Ben jumps ahead 30 seconds: 50 in, every phone reads it");
  ok(!nothing(g("p1", "seek", { by: -DECK.seekS })) && into() === 20, "Amy back 30: 20 in");
  ok(!nothing(g("p2", "seek", { by: -DECK.seekS })) && into() === 0, "back 30 from 20 seconds in: its start, not before");
  ok(nothing(g("p2", "seek", { by: -DECK.seekS })), "at its start: back does nothing");
  ok(nothing(g("p2", "seek", { by: "30" })) && nothing(g("p2", "seek", { by: Number.NaN })) && nothing(g("p2", "seek", {})), "a jump that isn't a number of seconds: nothing");
  ok(!nothing(g("p2", "seek", { by: 10_000 })) && into() === DECK.seekMaxS, `a jump of hours: ${DECK.seekMaxS / 60} minutes at most`);
  g("p2", "seek", { by: -DECK.seekMaxS });
  g("p2", "seek", { by: 50 });
  ok(into() === 50, "50 in");

  // its 12 minutes count from where it is now
  advance(12 * 60_000 - 51_000);
  ok(!!dv("p1").deck.song, "12 minutes of it less a second: still playing");
  g("p2", "seek", { by: -DECK.seekS });
  advance(29_000);
  ok(!!dv("p1").deck.song, "back 30: half a minute more of it");
  advance(2000);
  ok(dv("p1").deck.song === null, "then the 12-minute limit");

  // paused: it jumps and stays paused there; 播放 carries it on from the new place
  g("p1", "req", { yt: ["bbbbbbbbbb2", "Song B", "Chan"] });
  advance(DECK.jukeGapMs + DECK.jukeWaitMs + 10);
  const sw2 = dv("p1").deck.drop;
  if (sw2) advance(sw2.at - clock + 5);
  ok(dv("p1").deck.song?.yt === "bbbbbbbbbb2", "Amy's next song plays");
  advance(40_000);
  g("p2", "pause");
  advance(60_000);
  ok(into() === 40 && dv("p1").deck.paused > 0, "paused 40 seconds in, a minute ago");
  ok(!nothing(g("p1", "seek", { by: DECK.seekS })) && into() === 70 && dv("p1").deck.paused > 0, "ahead 30 while paused: 70 in, still paused");
  g("p2", "play");
  advance(5000);
  ok(into() === 75, "播放: on from 70");

  // the shared phone (the speaker) has it too; another screen with the code doesn't
  // (the speaker says the bars every 10 s while it plays: still there, still the one speaking)
  sc("tap", { on: false });
  ok(!sc("seek", { by: DECK.seekS }, "tv-sk2") && into() === 75, "another screen with the code can't jump it");
  ok(sc("seek", { by: DECK.seekS }) && into() === 105, "the shared phone can");
  ok(!sc("seek", { by: "x" }), "not with a jump that isn't a number");

  // 教她踩拍子 (Dec 31): a phone's taps go to the big screen as they are; what it makes of them, every phone reads on the song
  const id = dv("p1").deck.song!.id;
  const beats = (n: number, from = clock - 5000) => Array.from({ length: n }, (_, i) => from + i * 500);
  const heardTaps = (o: Output) => o.events.find((x) => x.k === "fx" && x.fx === "taps");
  const sent = g("p2", "taps", { id, t: beats(8) });
  ok(!sent.changed && JSON.stringify((heardTaps(sent) as { data?: number[] })?.data) === JSON.stringify(beats(8)), "Ben's eight taps: said to the screens, nothing of the room's changes");
  ok(nothing(g("p2", "taps", { id, t: beats(8) })), "and again within the second: not");
  clock += 1500;
  ok(nothing(g("p2", "taps", { id, t: beats(7) })) && nothing(g("p2", "taps", { id: "no", t: beats(8) })) && nothing(g("p2", "taps", { id, t: [...beats(7), "x"] })), "too few, another song's, or not all of them times: nothing");
  ok(nothing(g("p2", "taps", { id, t: beats(8).reverse() })) && nothing(g("p2", "taps", { id, t: beats(8, clock - 120_000) })) && nothing(g("p2", "taps", { id })), "back to front, from two minutes ago, or none: nothing");
  ok(!sc("step", { id, bpm: 120, first: 300, taught: true }, "tv-sk2") && !sc("step", { id, bpm: 9, first: 300 }) && !sc("step", { id: "no", bpm: 120, first: 300 }), "another screen's word, no tempo at all, another song's: not kept");
  ok(sc("step", { id, bpm: 120, first: 2300, taught: true }) && JSON.stringify(dv("p2").deck.song?.step) === '{"bpm":120,"first":300,"n":1}', "the big screen's answer: on the song, for every phone");
  ok(!sc("step", { id, bpm: 120, first: 300 }) && sc("step", { id, bpm: 120, first: 300, taught: true }) && dv("p2").deck.song?.step?.n === 2, "the same again changes nothing, unless it was tapped again");
  g("p2", "pause");
  clock += 1500;
  ok(nothing(g("p2", "taps", { id, t: beats(8) })), "paused: there's nothing to tap to");
});

test("dj: a song coming on (点歌模式's quiet switch): a speaker whose bars keep moving doesn't put it off, 切歌 skips it too, 上一曲 puts the last one in on its bar (Steve on Nov 12: \"播放下一首全程没办法使用\")", () => {
  const e = new RoomEngine(freshRoom("DJQS", clock), host);
  e.screenHello("tv-qs", true, "dj");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
    ["p3", "Cat"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    return e.flush();
  };
  const sc = (x: string, rest: Record<string, unknown> = {}) => {
    const took = e.screenAct("tv-qs", { x, ...rest });
    e.flush();
    return took;
  };
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    e.flush();
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const ask = (pid: string, id: string) => g(pid, "req", { yt: [id, `Song ${id}`, "Chan"] });
  const playing = () => dv("p2").deck.song?.yt ?? null;
  const land = () => {
    const sw = dv("p1").deck.drop;
    if (sw) advance(sw.at - clock + 5);
  };
  const A = "aaaaaaaaaa1";
  const B = "bbbbbbbbbb2";
  const C = "cccccccccc3";
  const D = "dddddddddd4";
  sc("live", { source: "fake" });
  sc("grid", { at: clock, bar: 0, bpm: 125 });
  ask("p1", A);
  advance(DECK.jukeWaitMs + 10);
  const sw = dv("p1").deck.drop;
  ok(!!sw && sw.quiet === true, "Amy's song is coming on");
  // the speaker's sound stopped: its bars drift along with the clock, every second or so
  for (let k = 1; k <= 3; k++) {
    advance(DECK.gridGapMs + 100);
    ok(sc("grid", { at: clock + 333 * k, bar: 2 + k, bpm: 125 }), `(new bars from the speaker, ${k})`);
  }
  ok(dv("p1").deck.drop?.at === sw!.at && dv("p1").deck.drop?.bar === sw!.bar, "the switch keeps its moment: new bars don't put it off (they did, for good, while a phone's sound was stopped)");
  land();
  ok(playing() === A, "and it lands: Amy's plays");

  // (a song comes on over the DJ only: after another it's on at once, the test above)
  // 切歌 while Ben's is coming on: Cat's goes in on that bar instead
  ok(sc("songdone", { id: dv("p1").deck.song!.id }) && playing() === null, "Amy's ends, nothing up next: the DJ plays");
  ask("p2", B);
  ask("p3", C);
  ok(dv("p1").deck.up?.yt === B && dv("p1").deck.reqs[0]?.yt === C, "Ben's up next, Cat's after it");
  advance(DECK.jukeWaitMs + 10);
  const sw2 = dv("p1").deck.drop;
  ok(!!sw2 && sw2.quiet === true && dv("p1").deck.up?.yt === B, "Ben's is coming on");
  ok(!nothing(g("p3", "next")), "切歌 while it's coming on: taken (the keys aren't grey then any more)");
  ok(dv("p1").deck.up?.yt === C && dv("p1").deck.drop?.at === sw2!.at, "Ben's skipped too: Cat's goes in on the same bar");
  ok(dv("p1").deck.reqs.length === 0, "nothing else waiting");
  land();
  ok(playing() === C, "Cat's plays");
  ok(dv("p1").deck.heard.map((r) => r.yt).join() === [A, C].join(), "the night's list: Amy's, Cat's (Ben's never played)");

  // 上一曲 while the next is coming on: the last one played goes in instead
  ok(sc("songdone", { id: dv("p1").deck.song!.id }) && playing() === null, "Cat's ends: the DJ plays");
  advance(DECK.reqGapMs + 10);
  ask("p1", D);
  advance(DECK.jukeWaitMs + 10);
  const sw3 = dv("p1").deck.drop;
  ok(!!sw3 && dv("p1").deck.up?.yt === D, "Amy's next one is coming on");
  ok(!nothing(g("p2", "prev")), "上一曲 while it's coming on: taken");
  let d = dv("p1").deck;
  ok(d.up?.yt === C && d.drop?.at === sw3!.at, "Cat's goes in again on that bar");
  ok(d.reqs[0]?.yt === D && !!d.reqs[0].back, "Amy's back first on the 歌单");
  ok(d.heard.map((r) => r.yt).join() === A, "the night's list steps back");
  land();
  ok(playing() === C && dv("p1").deck.up?.yt === D, "Cat's plays again, Amy's up next");

  // 切歌 while the last one is coming on: the switch goes to the DJ
  ok(sc("songdone", { id: dv("p1").deck.song!.id }) && playing() === D, "Cat's ends again: Amy's is on");
  ok(sc("songdone", { id: dv("p1").deck.song!.id }) && playing() === null, "and ends");
  advance(DECK.reqGapMs + 10);
  ask("p1", D);
  advance(DECK.jukeWaitMs + 10);
  ok(!!dv("p1").deck.drop && dv("p1").deck.up?.yt === D, "Amy's is coming on");
  advance(DECK.ctlGapMs);
  ok(!nothing(g("p3", "next")), "切歌 while the last one is coming on");
  d = dv("p1").deck;
  ok(d.up === null && !!d.drop, "nothing up next: the switch goes to the DJ");
  land();
  ok(playing() === null && !dv("p1").deck.drop, "the DJ plays");
  advance(DECK.ctlGapMs);
  ok(nothing(g("p3", "next")), "and there's nothing to skip to");
});

test("dj: the shared phone (公用手机): the big screen itself asks for songs as the table's, takes its own back, skips the song playing, switches 随机 and the video, with nobody seated; another screen can't", () => {
  const e = new RoomEngine(freshRoom("DJSP", clock), host);
  e.screenHello("tv-sp", true, "dj");
  e.screenHello("tv-other", true, "dj");
  e.flush();
  const events: RoomEvent[] = [];
  const sc = (x: string, rest: Record<string, unknown> = {}, sid = "tv-sp") => {
    const took = e.screenAct(sid, { x, ...rest });
    events.push(...e.flush().events);
    return took;
  };
  const tv = () => e.view("tv-sp").game as V<"dj">;
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    e.flush();
  };
  const mine = () => tv().deck.reqs.filter((r) => r.by === SHARED_BY).length + (tv().deck.up?.by === SHARED_BY ? 1 : 0);
  ok(sc("live", { source: "fake" }) && tv().phase !== "wait", "nobody seated: the shared phone starts the night");
  sc("grid", { at: clock, bar: 0, bpm: 125 });
  ok(!sc("req", { yt: ["kJQP7kiw5Fk", "Despacito", "Luis Fonsi"] }, "tv-other"), "another screen with the code can't ask for a song");
  ok(sc("req", { yt: ["kJQP7kiw5Fk", "Despacito", "Luis Fonsi"] }), "the shared phone asks for one");
  ok(tv().deck.up?.by === SHARED_BY && tv().deck.up?.text === "Despacito", "up next, the table's, its name read on the screen");
  ok(events.some((x) => x.k === "fx" && x.fx === "req" && x.pid === SHARED_BY), "the room says the shared phone asked for a song");
  ok(!sc("req", { yt: ["abcdefghijk", "Two", "Chan"] }), "not again within a few seconds");
  // more than a player's songs: the table's limit only (its first plays meanwhile: 点歌模式)
  for (const id of ["abcdefghij1", "abcdefghij2", "abcdefghij3", "abcdefghij4"]) {
    advance(DECK.reqGapMs + 10);
    ok(sc("req", { yt: [id, `Song ${id.slice(-1)}`, "Chan"] }), `the shared phone's song ${id.slice(-1)}`);
  }
  // (its first comes on by itself a few seconds after it went up)
  advance(DECK.jukeWaitMs);
  const sw0 = tv().deck.drop;
  if (sw0) advance(sw0.at - clock + 5);
  ok(tv().deck.song?.by === SHARED_BY && tv().deck.song?.yt === "kJQP7kiw5Fk", "its first plays whole meanwhile, one after another (点歌模式)");
  ok(mine() === 4, `four more of its own waiting (${mine()})`);
  for (let k = 5; k <= DECK.reqEach + 1; k++) {
    advance(DECK.reqGapMs + 10);
    sc("req", { text: `Song ${k}, typed on the shared phone` });
  }
  ok(mine() === DECK.reqEach + 1, `more than a player's ${DECK.reqEach} (${mine()}): the table's limit only`);
  // phones at the table read the shared phone's songs by name; only the host can take them out
  e.hello("p1", "Amy", false);
  e.hello("p2", "Ben", false);
  e.flush();
  const pv = (pid: string) => e.view(pid).game as V<"dj">;
  ok(pv("p2").deck.reqs.filter((r) => r.by === SHARED_BY).every((r) => (r.text ?? "").startsWith("Song")), "a phone reads the shared phone's songs by name");
  const n0 = tv().deck.reqs.length;
  e.act("p2", { a: "g", g: { x: "unreq", id: tv().deck.reqs[0].id } });
  e.flush();
  ok(tv().deck.reqs.length === n0, "Ben can't take them out");
  // its own taken back; a player's isn't its to take
  const first = tv().deck.reqs[0].id;
  ok(sc("unreq", { id: first }) && !tv().deck.reqs.some((r) => r.id === first), "the shared phone takes one of its own back");
  e.act("p2", { a: "g", g: { x: "req", yt: ["zyxwvutsrqp", "Ben's", "Chan"] } });
  e.flush();
  const bens = tv().deck.reqs.find((r) => r.by === "p2");
  ok(!!bens && !sc("unreq", { id: bens.id }), "Ben's song isn't the shared phone's to take back");
  ok(!sc("songskip", {}, "tv-other"), "another screen can't skip it");
  ok(sc("full", { on: true }) && tv().full === true && pv("p1").full === true, "the shared phone puts the video over the whole TV");
  ok(!sc("full", { on: true }), "asked again: nothing to do");
  ok(sc("full", { on: false }) && tv().full === false, "and back in its corner");
  const skipped = tv().deck.song!.id;
  ok(sc("songskip") && !!tv().deck.song && tv().deck.song!.id !== skipped && !tv().deck.drop, "the shared phone skips it (an older page's 切歌): the next is on at once");
  ok(!sc("shuffle", { on: true }, "tv-other"), "another screen can't switch the playlist to 随机");
  ok(sc("shuffle", { on: true }) && tv().shuffle === true && !sc("shuffle", { on: true }), "the shared phone does (once)");
  ok(sc("shuffle", { on: false }) && tv().shuffle === false, "and back to 按顺序");
});

test("dj: the 歌单 (playlist): three songs each, thirty in all; anyone's 随机 or 按顺序; after a whole song the DJ plays a minute before the next", () => {
  const room = (code: string) => {
    const e = new RoomEngine(freshRoom(code, clock), host);
    e.screenHello(`tv-${code}`, true, "dj");
    dropMode(e, `tv-${code}`);
    for (const [p, n] of [
      ["p1", "Amy"],
      ["p2", "Ben"],
      ["p3", "Cat"],
      ["p4", "Dan"],
    ])
      e.hello(p, n, false);
    e.flush();
    const dv = (pid: string) => e.view(pid).game as V<"dj">;
    const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
      e.act(pid, { a: "g", g: { x, ...rest } });
      return e.flush();
    };
    const sc = (x: string, rest: Record<string, unknown> = {}) => {
      const took = e.screenAct(`tv-${code}`, { x, ...rest });
      e.flush();
      return took;
    };
    const advance = (ms: number) => {
      clock += ms;
      e.due();
      e.flush();
    };
    return { e, dv, g, sc, advance };
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const { dv, g, sc, advance } = room("DJPL");
  ok(DECK.reqEach >= 24 && DECK.reqMax === 100, `at least 24 each (Steve on Nov 12: "一个人一次性可以至少点24首歌"; ${DECK.reqEach}), a hundred in all`);
  g("p2", "req", { text: "song 1 for ben" });
  ok(nothing(g("p2", "req", { text: "too soon" })), "a second song the same moment: one a second");
  for (let k = 2; k <= DECK.reqEach; k++) {
    advance(DECK.reqGapMs + 10);
    g("p2", "req", { text: `song ${k} for ben` });
  }
  ok(dv("p2").deck.reqs.filter((r) => r.by === "p2").length === DECK.reqEach, `Ben puts ${DECK.reqEach} songs on the playlist, one after another`);
  advance(DECK.reqGapMs + 10);
  ok(nothing(g("p2", "req", { text: "one more" })), "one more waits till one has played");
  // anyone's switch (Steve on Dec 24: "为什么只有我能看到shuffle 和设置，应该所有人都能看到"; the host's till then)
  ok(dv("p1").shuffle === false && !nothing(g("p2", "shuffle", { on: true })) && dv("p3").shuffle === true, "it starts 按顺序; Ben, not the host, turns 随机 on: every phone sees it");
  ok(nothing(g("p1", "shuffle", { on: true })), "on again: nothing");
  g("p1", "shuffle", { on: false });
  // in order: the oldest goes up first
  g("p3", "req", { text: "cat's one" });
  advance(6000);
  sc("live", { source: "fake" });
  sc("grid", { at: clock, bar: 0, bpm: 125 });
  ok(dv("p2").deck.up?.text === "song 1 for ben", "按顺序: the first asked for is up first");

  // 随机: any of the waiting ones (over many rooms, not always the first)
  const firsts = new Set<string>();
  for (let k = 0; k < 24; k++) {
    const r = room(`DJS${k}`);
    r.g("p1", "shuffle", { on: true });
    for (const p of ["p2", "p3", "p4"]) r.g(p, "req", { text: `from ${p}` });
    r.advance(6000);
    r.sc("live", { source: "fake" });
    r.sc("grid", { at: clock, bar: 0, bpm: 125 });
    firsts.add(r.dv("p1").deck.up?.by ?? "none");
  }
  ok(firsts.size >= 2 && !firsts.has("none"), `随机: the first up is any of them (${[...firsts].join(", ")})`);

  // after a whole song, the DJ's turn: a minute before it drops into the next by itself
  const y = room("DJTN");
  y.g("p2", "req", { yt: ["kJQP7kiw5Fk", "Despacito", "Luis Fonsi"] });
  y.advance(6000);
  y.g("p3", "req", { yt: ["abcdefghijk", "Another", "Chan"] });
  y.sc("live", { source: "fake" });
  y.sc("grid", { at: clock, bar: 0, bpm: 125 });
  y.advance(1000);
  y.sc("decks", { a: "house", b: y.dv("p1").deck.b });
  for (let i = 0; i < 40 && !y.dv("p1").deck.drop; i++) {
    y.advance(250);
    y.g(`p${(i % 3) + 1}`, "charge", { n: 8 });
  }
  const dr = y.dv("p1").deck.drop!;
  clock = dr.cue + 20;
  y.g("p1", "drop", { c: clock });
  y.advance(dr.at - clock + 5);
  const song = y.dv("p1").deck.song!;
  ok(song.by === "p2" && y.dv("p1").deck.up?.by === "p3", "Ben's song plays whole, Cat's is up next");
  y.sc("decks", { a: y.dv("p1").deck.a, b: y.dv("p1").deck.b });
  y.advance(30_000);
  ok(!y.dv("p1").deck.drop, "the DJ doesn't drop into Cat's while Ben's plays");
  y.sc("songdone", { id: song.id });
  y.advance(55_000);
  y.sc("decks", { a: y.dv("p1").deck.a, b: y.dv("p1").deck.b });
  ok(y.dv("p1").deck.song === null && !y.dv("p1").deck.drop, "Ben's ended: the DJ plays (55 s on, no drop yet)");
  y.advance(10_000);
  ok(!!y.dv("p1").deck.drop?.auto, "a minute on, the DJ drops into Cat's itself");
});

test("dj: the mixer (混音台): knobs anyone turns (held a moment by whoever moved one), effects on the next beat that go off by themselves, the drop whole", () => {
  const e = new RoomEngine(freshRoom("DJMX", clock), host);
  const events: RoomEvent[] = [];
  e.screenHello("tv-mx", true, "dj");
  dropMode(e, "tv-mx");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
    ["p3", "Cat"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const mx = () => dv("p3").deck.mixer;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    const o = e.flush();
    events.push(...o.events);
    return o;
  };
  const sc = (x: string, rest: Record<string, unknown> = {}) => {
    const took = e.screenAct("tv-mx", { x, ...rest });
    events.push(...e.flush().events);
    return took;
  };
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    events.push(...e.flush().events);
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  ok(nothing(g("p1", "mix", { knob: "low", value: -1 })) && mx().knobs.low === 0, "before the music: nothing to mix");
  sc("live", { source: "fake" });
  sc("grid", { at: clock, bar: 0, bpm: 125 });
  const o = g("p1", "mix", { knob: "low", value: -1 });
  ok(o.light && !o.persist && mx().knobs.low === -1 && mx().knobBy.low === "p1", "Amy cuts the bass: sent at once, stored later (a knob turns many times a second)");
  ok(nothing(g("p2", "mix", { knob: "low", value: 0.5 })) && mx().knobs.low === -1, "Ben's turn of the same knob waits while she has it");
  g("p2", "mix", { knob: "filter", value: 0.33 });
  ok(mx().knobs.filter === 0.35, "another knob is his to turn (in steps of 0.05)");
  g("p2", "mix", { knob: "high", value: 7 });
  ok(mx().knobs.high === 1, "past the end: the end");
  ok(nothing(g("p2", "mix", { knob: "bass", value: 0 })) && nothing(g("p2", "mix", { knob: "mid", value: "loud" })), "a knob there isn't, a value that isn't one: nothing");
  advance(MIXER.holdMs + 100);
  g("p2", "mix", { knob: "low", value: 0.5 });
  ok(mx().knobs.low === 0.5 && mx().knobBy.low === "p2", "once she lets go, Ben has it");
  ok(!("mixAt" in dv("p1").deck), "the room's bookkeeping stays in the room");

  g("p3", "mixfx", { fx: "pump", on: true });
  ok(mx().fx.pump?.by === "p3", "Cat turns the pump on");
  const said = events.filter((x) => x.k === "fx" && x.fx === "mix");
  ok(said.length === 1 && said[0].k === "fx" && said[0].pid === "p3" && said[0].data?.[0] === MIX_FX.indexOf("pump") && said[0].data?.[1] === 1, "the screens hear who turned what on");
  ok(nothing(g("p3", "mixfx", { fx: "gate", on: true })), "a phone switches one at a time, a moment apart");
  ok(nothing(g("p1", "mixfx", { fx: "pump", on: true })), "on already: nothing");
  advance(3000);
  g("p1", "mixfx", { fx: "gate", on: true });
  g("p2", "mixfx", { fx: "crush", on: true });
  ok(!!mx().fx.gate && !!mx().fx.crush && !mx().fx.flange, "three on");
  advance(MIXER.fxGapMs + 10);
  g("p2", "mixfx", { fx: "crush", on: false });
  ok(!mx().fx.crush, "and off again");

  // the drop hits whole: the knobs back to 0, the effects on
  g("p1", "vote", { style: "latin" });
  advance(1000);
  sc("decks", { a: "house", b: "latin" });
  for (let i = 0; i < 30 && !dv("p1").deck.drop; i++) {
    advance(250);
    g(`p${(i % 3) + 1}`, "charge", { n: 8 });
  }
  const dr = dv("p1").deck.drop!;
  clock = dr.cue + 20;
  g("p1", "drop", { c: clock });
  advance(dr.at - clock + 5);
  ok(dv("p1").deck.last?.bar === dr.bar, "the drop lands");
  ok(Object.values(mx().knobs).every((v) => v === 0) && Object.keys(mx().knobBy).length === 0, "the knobs are back at 0 for it");
  ok(!!mx().fx.pump && !!mx().fx.gate, "the effects stay on");

  // the effects go off by themselves
  const pumpAt = mx().fx.pump!.at;
  clock = pumpAt + MIXER.fxMs - 50;
  e.due();
  e.flush();
  ok(!!mx().fx.pump, "just before its time: still on");
  advance(100);
  ok(!mx().fx.pump && !!mx().fx.gate, "32 bars after it went on, the pump goes off by itself (the gate, turned on later, after it)");
  advance(MIXER.fxMs);
  ok(Object.keys(mx().fx).length === 0, "and the gate");

  // everything back at once
  advance(1000);
  g("p3", "mix", { knob: "mid", value: -0.5 });
  g("p3", "mixfx", { fx: "flange", on: true });
  g("p2", "mixoff");
  ok(Object.values(mx().knobs).every((v) => v === 0) && Object.keys(mx().fx).length === 0, "the reset: every knob at 0, every effect off");
  ok(events.some((x) => x.k === "fx" && x.fx === "mix" && x.pid === "p2" && x.data?.[0] === -1), "the screens hear who reset it");
  ok(nothing(g("p1", "mixoff")), "as it plays already: nothing");
  g("p3", "mixfx", { fx: "flange", on: true });
  g("p1", "phase", { phase: "end" });
  ok(Object.keys(mx().fx).length === 0, "the end of the set: the mixer as the music plays");
});

test("dj: 跟着跳 taken out (Steve on Nov 14: \"把跟着跳的功能也删了\"): an older phone's bar danced changes nothing, and the view has no dancing in it", () => {
  const e = new RoomEngine(freshRoom("DJDN", clock), host);
  e.screenHello("tv-dn", true, "dj");
  e.hello("p1", "Amy", false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    return e.flush();
  };
  const sc = (x: string, rest: Record<string, unknown> = {}) => {
    e.screenAct("tv-dn", { x, ...rest });
    e.flush();
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  sc("live", { source: "fake" });
  sc("grid", { at: clock, bar: 0, bpm: 125 });
  clock += 2500;
  ok(nothing(g("p1", "dance", { bar: 0, n: 4, of: 4 })), "an older phone's bar danced: nothing");
  const v = dv("p1") as unknown as Record<string, unknown>;
  ok(!("dance" in v) && !("combo" in v), "no dancers' counts and no combo in the view");
});

test("dj: the plan's floor: ❄️ and reading the room (读场), one person's two songs 10 minutes apart, the night's recap (今晚回顾), 报幕's switch", () => {
  const e = new RoomEngine(freshRoom("DJFL", clock), host);
  e.screenHello("tv-fl", true, "dj");
  dropMode(e, "tv-fl");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
    ["p3", "Cat"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const deck = () => dv("p3").deck;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    return e.flush();
  };
  const sc = (x: string, rest: Record<string, unknown> = {}) => {
    const took = e.screenAct("tv-fl", { x, ...rest });
    e.flush();
    return took;
  };
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    e.flush();
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  // the table drops into what's up next: the speaker plays it there, everyone builds it up, Amy presses on the cue
  const dropIn = () => {
    sc("decks", { a: deck().a, b: deck().b });
    for (let i = 0; i < 40 && !deck().drop; i++) {
      advance(250);
      g(`p${(i % 3) + 1}`, "charge", { n: 8 });
    }
    const dr = deck().drop!;
    clock = dr.cue + 20;
    g("p1", "drop", { c: clock });
    advance(dr.at - clock + 5);
  };

  ok(heatLean([], [], clock) === 0 && heatLean([{ at: clock }], [], clock + 61_000) === 0, "读场: no reactions in the last minute, no lean");
  const r3 = (x: number) => Math.round(x * 1000) / 1000;
  ok(mixFor("warm", FAKE_MIX, 1).density === r3(ENERGY.warm.density + LEAN) && mixFor("peak", FAKE_MIX, 1).density === 1 && mixFor("wait", FAKE_MIX, 1).density === 0, "a full lean moves a stretch's energy by LEAN (never past full); no music, none");

  sc("live", { source: "fake" });
  sc("grid", { at: clock, bar: 0, bpm: 125 });
  const warm = ENERGY.warm;
  ok(dv("p1").mix.density === warm.density, "the warm-up's own energy");
  for (let i = 0; i < 6; i++) {
    g(`p${(i % 3) + 1}`, "fire");
    advance(400);
  }
  ok(dv("p1").mix.density === r3(warm.density + LEAN / 2) && dv("p1").mix.brightness === r3(warm.brightness + LEAN / 2), "six 🔥 and no ❄️: the room leans halfway up (Lyria plays denser and brighter)");
  const cold = g("p2", "cold");
  ok(cold.light && cold.events.some((x) => x.k === "fx" && x.fx === "cold" && x.pid === "p2"), "❄️ from a phone: the screens hear it");
  ok(dv("p1").mix.density < r3(warm.density + LEAN / 2), "and it pulls the energy back");
  advance(61_000);
  ok(dv("p1").mix.density === warm.density, "a minute with nothing: back to the stretch's own");
  for (let i = 0; i < 6; i++) {
    g(`p${(i % 3) + 1}`, "cold");
    advance(400);
  }
  ok(dv("p1").mix.density === r3(warm.density - LEAN / 2), "six ❄️: down as far");
  advance(61_000);

  // songs asked for: Ben's comes on the air
  g("p2", "req", { text: "reggaeton uno" });
  ok(deck().up?.by === "p2", "Ben's song is up next");
  dropIn();
  ok(deck().now?.by === "p2" && deck().reqOn.p2 === clock && deck().heard.length === 1, "it lands: on the air, and the night's recap has it");
  advance(6000);
  g("p3", "req", { text: "techno cat" });
  advance(6000);
  g("p2", "req", { text: "trance two" });
  advance(6000);
  g("p1", "req", { text: "afrobeats amy" });
  ok(deck().up?.by === "p3" && deck().reqs.map((r) => r.by).join() === "p2,p1", "Cat's is up; Ben's second waits before Amy's in the line");
  ok(reqOrder(deck().reqs, deck().reqOn, clock).map((r) => r.by).join() === "p1,p2", "but Ben's just had one: for 10 minutes the others' go first");
  dropIn();
  ok(deck().now?.by === "p3" && deck().up?.by === "p1", "Cat's lands, and Amy's comes up ahead of Ben's");
  dropIn();
  ok(deck().up?.by === "p2", "Amy's lands: Ben's is the only one left, and it still plays (nobody's turn is taken)");
  dropIn();

  // the recap: what went on the air and the songs that played
  const aired = deck().aired;
  ok(aired.map((a) => a.style).join() === "house,latin,techno,afro,trance" && aired.every((a, k) => k === 0 || a.style !== aired[k - 1].style), "the styles on the air, as they changed");
  ok(deck().heard.map((r) => r.by).join() === "p2,p3,p1,p2", "the four songs that played, in order");
  ok(["p1", "p2", "p3"].every((p) => dv(p).deck.heard[0].text === "reggaeton uno"), "a typed song's name in the recap, for everyone");
  ok(dv("p1").voice === true && !nothing(g("p2", "voice", { on: false })) && dv("p3").voice === false, "报幕: anyone switches it");
  ok(nothing(g("p2", "voice", { on: false })), "off already: nothing");
  g("p1", "phase", { phase: "end" });
  ok(deck().aired.at(-1)!.style === "off", "the set ends: the recap notes the music stopped");
  const r = recapOf(dv("p1"), clock);
  ok(r.minutes >= 2 && r.songs.length === 4 && r.fans[0].n >= 2 && r.perfect[0].pid === "p1" && r.styles.length >= 1, "the recap: minutes of music, the songs, who was most fired up, Amy's perfect drops, the styles");
  g("p1", "again");
  ok(deck().heard.length === 4 && deck().aired.length === aired.length + 1 && dv("p1").voice === false && deck().reqOn.p2 > 0, "another set: tonight's recap, the 10-minute rule and the switch carry on");
});

test("dj: 我的歌 from the host's phone: the switch is the room's (the host's phone or the big screen), and the phone hears how a song it sent went", () => {
  const e = new RoomEngine(freshRoom("DJMN", clock), host);
  const events: RoomEvent[] = [];
  e.screenHello("tv-mn", true, "dj");
  e.hello("p1", "Amy", false);
  e.hello("p2", "Ben", false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    const o = e.flush();
    events.push(...o.events);
    return o;
  };
  const sc = (x: string, rest: Record<string, unknown> = {}) => {
    const took = e.screenAct("tv-mn", { x, ...rest });
    events.push(...e.flush().events);
    return took;
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  ok(dv("p2").mine === false, "the stand-in to start with");
  ok(nothing(g("p2", "mine", { on: true })) && !dv("p1").mine, "only the host switches");
  g("p1", "mine", { on: true });
  ok(dv("p2").mine === true && dv("tv-mn").mine === true, "the host's phone: the night on their songs (the big screen switches once it has some)");
  ok(nothing(g("p1", "mine", { on: true })), "again: nothing");
  ok(sc("mine", { on: false }) && dv("p1").mine === false, "the big screen's own switch");
  ok(!sc("mine", { on: false }), "again: nothing");
  ok(sc("song", { by: "p1", id: 12345, code: 0 }), "the big screen says how a song from the host's phone went");
  const fx = events.filter((x) => x.k === "fx" && x.fx === "song");
  ok(fx.length === 1 && fx[0].k === "fx" && fx[0].pid === "p1" && fx[0].data?.[0] === 0 && fx[0].data?.[1] === 12345, "the phone hears it: added, its file's number");
  ok(!sc("song", { by: "p9", id: 1, code: 0 }) && !sc("song", { by: "p1", id: 1, code: 99 }) && !sc("song", { by: "p1", id: -1, code: 0 }), "not for a phone at the table, a word it doesn't know, a bad number: nothing");
  g("p1", "mine", { on: true });
  sc("live", { source: "fake" });
  g("p1", "phase", { phase: "end" });
  g("p1", "again");
  ok(dv("p2").mine === true, "another set keeps the switch");
});

test("dj: a night of the host's songs: their names from the speaker, a song on each deck, asked for by name, the DJ drops into the next as one ends", () => {
  const e = new RoomEngine(freshRoom("DJLC", clock), host);
  e.screenHello("tv-lc", true, "dj");
  dropMode(e, "tv-lc");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
    ["p3", "Cat"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const deck = () => dv("p3").deck;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    return e.flush();
  };
  const sc = (x: string, rest: Record<string, unknown> = {}) => {
    const took = e.screenAct("tv-lc", { x, ...rest });
    e.flush();
    return took;
  };
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    e.flush();
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const songs = [
    ["s1", "One", "Artist A", 128, 200],
    ["s2", "Two", "", 124, 190],
    ["s3", "Three", "B", 100, 180],
    ["s4", "Four", "", 126.04, 210],
    ["s5", "Five", "", 130, 200],
    ["bad id", "Six", "", 120, 200],
    ["s7", "", "", 120, 200],
    ["s8", "Eight", "", 900, 200],
  ];

  // the speaker's computer has songs: their names reach the room (the files stay there)
  ok(sc("crate", { songs }), "the speaker says which songs it has");
  ok(dv("p1").crateN === 5 && dv("p1").crateV === 1 && !("crate" in dv("p1")), "five of them make sense (a bad id, no title, a tempo that isn't one are left out); the list isn't in the view");
  const data = e.gameData() as { v: number; crate: { id: string; t: string; a: string; bpm: number; s: number }[] };
  ok(data.v === 1 && data.crate.length === 5 && data.crate[3].bpm === 126 && data.crate[0].a === "Artist A", "it's fetched apart from the view (GET /room/CODE/data), tempos to a tenth");
  advance(1100);
  ok(!sc("crate", { songs }), "the same list again is nothing new");

  // the night starts on them
  sc("live", { source: "local" });
  sc("grid", { at: clock, bar: 0, bpm: 128 });
  let d = deck();
  ok(dv("p1").source === "local" && d.local && !!d.songs.a && !!d.songs.b && d.songs.a !== d.songs.b, `a night of the host's songs: one on each deck (${d.songs.a}, ${d.songs.b})`);
  ok(d.played.includes(d.songs.a!) && dv("p2").onDecks.a?.t === data.crate.find((x) => x.id === d.songs.a)?.t, "the one on the air is counted as played, and named for the phones");
  ok(nothing(g("p1", "vote", { style: "techno" })), "no styles to pick");
  ok(nothing(g("p2", "req", { text: "something else" })) && nothing(g("p2", "req", { local: "nope" })), "a name typed in, or a song that isn't there, isn't asked for");

  // asked for by name: it goes on the deck off the air (one on neither deck: which two the night
  // starts on is random, and changes with the clock the tests before this one leave)
  const want = ["s3", "s5", "s1", "s2", "s4"].find((id) => id !== d.songs.a && id !== d.songs.b)!;
  g("p2", "req", { local: want });
  d = deck();
  ok(d.up?.local === want && d.up?.by === "p2" && d.songs.b === want, `Ben asks for ${want}: up next, on deck B`);
  ok(dv("p3").deck.up?.text === data.crate.find((x) => x.id === want)?.t && (e.view("tv-lc").game as V<"dj">).deck.up?.text !== null, "named for everyone, the big screen too (they're the host's songs)");
  ok(cued(deck()) === null, "cued once the speaker says deck B has it");
  advance(1100);
  ok(sc("decks", { a: d.a, b: d.b ?? "house", sa: d.songs.a, sb: want }) && cued(deck()) === "b", "it does: cued");

  // the table drops into it
  for (let i = 0; i < 30 && !deck().drop; i++) {
    advance(250);
    g(`p${(i % 3) + 1}`, "charge", { n: 8 });
  }
  const dr = deck().drop!;
  ok(dr.to === "b", "the build-up full: the drop goes to B");
  clock = dr.cue + 20;
  g("p1", "drop", { c: clock });
  advance(dr.at - clock + 5);
  d = deck();
  ok(d.fader === 1 && d.now?.local === want && d.up === null, `it lands: ${want} on the air, named for Ben`);
  ok(!!d.songs.a && d.songs.a !== want && !d.played.slice(0, -1).includes(d.songs.a) && d.played.includes(want), `the deck now off the air (A) takes the next, one not played yet (${d.songs.a})`);

  // the song on the air nearly over: the DJ drops into the next
  ok(!sc("ending", { id: d.songs.a }), "the speaker can only say the one on the air is ending");
  ok(sc("ending", { id: want }) && deck().ending === want && !deck().drop, "it says so; the deck off the air isn't ready yet: the DJ waits");
  advance(1100);
  sc("decks", { a: d.a, b: d.b ?? "house", sa: d.songs.a, sb: want });
  advance(3000);
  const auto = deck().drop!;
  ok(auto && auto.auto && auto.to === "a", "then it starts the countdown into A itself");
  advance(auto.at - clock + 5);
  d = deck();
  ok(d.fader === 0 && d.ending === null && d.now === null && d.last?.auto === true, "and drops: A on the air, nothing ending");

  // back to the stand-in, and on again
  advance(1100);
  sc("src", { source: "fake" });
  ok(!deck().local && dv("p1").source === "fake", "the speaker goes back to the stand-in: no longer a night of the host's songs");
  ok(!nothing(g("p1", "vote", { style: "techno" })), "the picks are back");
  advance(1100);
  sc("src", { source: "local" });
  ok(deck().local && Object.keys(deck().votes).length === 0, "and on again");
  advance(1300);
  g("p2", "fader", { value: 0.4 });
  ok(deck().fader === 0.4, "the fader works: deck B has a song (no style needed)");
  advance(1300);
  g("p2", "fader", { value: 0 });

  // the speaker's songs change: one on a deck that's gone is replaced
  advance(1100);
  const offId = deck().songs.b!;
  ok(sc("crate", { songs: songs.filter((x) => x[0] !== offId) }), "a song taken off the speaker's list");
  ok(deck().songs.b !== offId && !!deck().songs.b && dv("p1").crateV === 2, "leaves its deck for another");

  // the end of the set keeps the songs for the next
  g("p1", "phase", { phase: "end" });
  g("p1", "again");
  ok(dv("p1").crateN === 4 && (e.gameData() as { crate: unknown[] }).crate.length === 4, "another set keeps the host's songs");
  sc("live", { source: "local" });
  ok(deck().local && !!deck().songs.a, "and plays them again");
  ok(!sc("live", { source: "local" }), "(once)");
  // two songs take turns
  const e3 = new RoomEngine(freshRoom("DJLE", clock), host);
  e3.screenHello("tv-le", true, "dj");
  dropMode(e3, "tv-le");
  e3.hello("q1", "Q1", false);
  e3.flush();
  const s3 = (x: string, rest: Record<string, unknown> = {}) => {
    const took = e3.screenAct("tv-le", { x, ...rest });
    e3.flush();
    return took;
  };
  const d3 = () => (e3.view("q1").game as V<"dj">).deck;
  s3("crate", { songs: [["t1", "One", "", 128, 200], ["t2", "Two", "", 126, 200]] });
  s3("live", { source: "local" });
  s3("grid", { at: clock, bar: 0, bpm: 128 });
  const first = d3().songs.a;
  ok(!!first && !!d3().songs.b && d3().songs.b !== first, "two songs: one on each deck");
  clock += 1100;
  s3("decks", { a: d3().a, b: d3().b ?? "house", sa: d3().songs.a, sb: d3().songs.b });
  s3("ending", { id: first });
  const dr3 = d3().drop!;
  clock = dr3.at + 5;
  e3.due();
  e3.flush();
  ok(d3().fader === 1 && d3().songs.a === first, `the next plays, and the one before comes round again on the deck off the air (${d3().songs.a})`);
  const e2 = new RoomEngine(freshRoom("DJLD", clock), host);
  e2.screenHello("tv-ld", true, "dj");
  dropMode(e2, "tv-ld");
  e2.flush();
  e2.screenAct("tv-ld", { x: "live", source: "local" });
  e2.flush();
  ok((e2.view("tv-ld").game as V<"dj">).source === "fake", "no songs on the speaker: a night of them can't start (the stand-in plays)");
});

test("dj: the private Lyria test: only with one of the owner's accounts at the table, never shown; the speaker says when its music changes hands", () => {
  const e = new RoomEngine(freshRoom("DJLB", clock), host);
  e.screenHello("tv-lb", true, "dj");
  e.hello("p1", "Steve", false, { uid: "u1", name: "Steve", av: 0, ac: 0 });
  e.hello("p2", "Ben", false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  ok(dv("tv-lb").lab === false, "nobody is the owner: no Lyria");
  e.setOwner("p1", true);
  ok(e.flush().changed && dv("tv-lb").lab === true && dv("p2").lab === true, "the rooms server finds one of the owner's accounts at the table: Lyria may play");
  ok(!e.view("p2").seats.some((x) => "owner" in x), "which seat it is, no phone is told");
  e.setOnline("p1", false);
  e.flush();
  ok(dv("tv-lb").lab === true, "the owner's phone locks: it keeps its seat, and Lyria");
  e.setOnline("p1", true);
  e.setOwner("p1", false);
  e.flush();
  ok(dv("tv-lb").lab === false, "signed out of that account: no more Lyria");
  e.setOwner("p1", true);
  e.hello("p3", "Cat", false, { uid: "u3", name: "Cat", av: 0, ac: 0 });
  e.setOwner("p3", true);
  e.act("p3", { a: "leave" });
  e.flush();
  ok(dv("tv-lb").lab === true && !e.d.seats.some((x) => x.id === "p3"), "another owner's account leaving changes nothing while one is still seated");
  ok(!e.screenAct("tv-lb", { x: "src", source: "lyria" }), "before the music starts there's nothing to hand over");
  e.screenAct("tv-lb", { x: "live", source: "fake" });
  e.flush();
  ok(dv("p2").source === "fake", "the stand-in starts the night");
  ok(e.screenAct("tv-lb", { x: "src", source: "lyria" }) && dv("p2").source === "lyria", "Lyria takes over: every phone sees it");
  ok(!e.screenAct("tv-lb", { x: "src", source: "lyria" }) && !e.screenAct("tv-lb", { x: "src", source: "radio" }), "saying it again, or a source that isn't one, changes nothing");
  e.act("p1", { a: "g", g: { x: "src", source: "fake" } });
  e.flush();
  ok(dv("p2").source === "lyria", "a phone can't say it");
  e.act("p1", { a: "g", g: { x: "phase", phase: "end" } });
  e.flush();
  ok(!e.screenAct("tv-lb", { x: "src", source: "fake" }), "after the set, nothing to say");
});

test("custom penalty: no card, command or note tells anyone to drink", () => {
  // (dice rolls and decks use the shared random sequence: put it back afterwards)
  const s0 = seed;
  // "act out someone drunk" is acting, not a penalty
  const drinks = (x: { zh: string; en: string } | undefined) => !!x && (/喝(?!醉)|酒|干杯/.test(x.zh) || /\b(drinks?|drank|drinking|sips?|glass|downs?)\b/i.test(x.en));
  for (const r of [...ROGUE_RULES, ...Object.values(ROGUE_VARIANTS).flat()]) {
    const w = ruleWords(r, true);
    ok(!drinks(w.title) && !drinks(w.rule) && !drinks(w.line) && !drinks(w.badge), `rogue ${r.rank} reads without drinking (${w.rule.zh})`);
    ok(ruleWords(r, false).rule === r.rule, `rogue ${r.rank} unchanged when drinking`);
  }
  // (in the king's orders people lie down and count down, and a bar or a hotel isn't a drink)
  const told = (x: { zh: string; en: string }) => /喝|酒(?!吧|店)|干杯/.test(x.zh) || /\b(drinks?|drank|drinking|sips?|downs? (it|the|a|your|their))\b/i.test(x.en);
  for (const c of KING_COMMANDS) ok(!told(commandText(c, true)), `king command without drinking (${commandText(c, true).zh})`);
  for (const sl of BUILT_IN) ok(!drinks(sliceLabel(sl, true)), `wheel slice ${sl.id} without drinking (${sliceLabel(sl, true).zh})`);
  for (const d of [...DARES, ...FESTIVE.dare]) if (d.custom) ok(!drinks(promptText(d, true)), `dare without drinking (${promptText(d, true).zh})`);
  // the wheel of fate deals the mild cards as they are, so a drinking card is spicy and has a dry version
  // (told by its Chinese: "turned down" or "get down on one knee" isn't a drink)
  for (const p of [...TRUTHS, ...DARES, ...FESTIVE.truth, ...FESTIVE.dare]) {
    if (/喝(?!醉)|酒|干杯/.test(p.zh)) ok(p.heat >= 2 && !!p.custom && !drinks(promptText(p, true)), `a drinking card is spicy and has a dry version (${p.zh})`);
  }

  const PEN = "做十个深蹲";
  const notes = (t: ReturnType<typeof setup>, from = 0) => t.pens().slice(from).map((p) => p.note);

  // seven eight nine: every penalty the dice give out, and the shared glass is a pot
  const d = setup(3);
  d.act("p0", { a: "penalty", text: PEN });
  d.act("p0", { a: "start", game: "dice" });
  for (let i = 0; i < 200 && d.pens().length < 3; i++) {
    const v = d.view<V<"dice">>("p0");
    if (v.phase === "roll") d.g(v.turn, "roll");
    else if (v.phase === "assign") d.g(v.turn, "assign", { target: d.ids.find((id) => id !== v.turn) });
    else d.g(v.turn, "next");
    d.advance(1500);
  }
  ok(d.pens().length >= 3, `the dice gave out penalties (${d.pens().length})`);
  ok(notes(d).every((n) => n && !drinks(n) && /罚/.test(n.zh)), `dice notes speak of the penalty: ${notes(d).map((n) => n?.zh).join(" / ")}`);

  // wheel: the built-in slices read as the penalty, the notes too
  const w = setup(3);
  w.act("p0", { a: "penalty", text: PEN });
  w.act("p0", { a: "start", game: "wheel" });
  w.act("p0", { a: "spin", scope: "wheel", index: sliceAt(w, "sip"), delta: 900, duration: 2 });
  wheelLands(w);
  let last = w.pens().slice(-1)[0];
  ok(last?.kind === "sip" && last.who.join() === "p0" && !last.note, `a sip slice is the spinner's penalty, and the stamp needs no more words (${last?.note?.zh})`);
  w.g("p0", "next");
  w.act("p1", { a: "spin", scope: "wheel", index: sliceAt(w, "all"), delta: 900, duration: 2 });
  wheelLands(w);
  last = w.pens().slice(-1)[0];
  ok(last?.kind === "everyone" && !!last.note && !drinks(last.note), `the whole table slice (${last?.note?.zh})`);
  ok(w.view<V<"wheel">>("p0").slices[sliceAt(w, "sip")].label.zh === "喝一口", "the slices themselves are kept: each phone words them");

  // rogue: the card's title, the bathroom pass and the buddy
  const r = setup(3);
  r.act("p0", { a: "penalty", text: PEN });
  r.act("p0", { a: "start", game: "rogue" });
  const rs = r.eng.d.game!.s as { deck: number[]; holders: Record<string, string> };
  rs.deck.push(8); // the nine of spades, "drink yourself"
  r.g("p0", "draw");
  r.advance(PACE.quick.told + 100);
  ok(r.pens().slice(-1)[0]?.note?.zh === "自罚", `a nine is 自罚 (${r.pens().slice(-1)[0]?.note?.zh})`);
  r.g("p1", "wc");
  ok(r.pens().slice(-1)[0]?.note?.zh === "没有 WC 票：先受罚再去", "no bathroom pass: penalty first");
  rs.holders.buddy = "p2";
  rs.holders.trouble = "p0";
  r.g("p0", "trouble", { target: "p1" });
  r.act("p1", { a: "buddy", pen: r.pens().slice(-1)[0].id });
  ok(r.pens().slice(-1)[0]?.note?.zh === "陪罚：谢谢老板！", "the buddy takes the penalty too");
  ok(notes(r).every((n) => !drinks(n)), "no rogue note says drink");

  // king: the command on every phone
  const k = setup(4);
  k.act("p0", { a: "penalty", text: PEN });
  k.act("p0", { a: "start", game: "king" });
  const ks = k.eng.d.game!.s as { cmd: { c: string; nums: number[] } | null; phase: string };
  ks.cmd = { c: KING_COMMANDS.find((c) => c.zh.startsWith("{a}号喝一口"))!.id, nums: [1, 2] };
  ks.phase = "command";
  ok(k.view<V<"king">>("p1").cmd?.text.zh === "1号受罚一次，2号受罚两次。", `one sip and two sips become once and twice (${k.view<V<"king">>("p1").cmd?.text.zh})`);
  k.act("p0", { a: "penalty", text: "" });
  ok(k.view<V<"king">>("p1").cmd?.text.zh === "1号喝一口，2号喝两口。", "back to drinking, the command drinks again");

  // truth or dare: the one dare that is a drink
  const td = setup(3);
  td.act("p0", { a: "penalty", text: PEN });
  td.act("p0", { a: "start", game: "truth" });
  const ts = td.eng.d.game!.s as { kind: string | null; prompt: number | null; phase: string };
  Object.assign(ts, { kind: "dare", prompt: DARES.findIndex((x) => !!x.custom), phase: "card" });
  ok(!drinks(td.view<V<"truth">>("p1").prompt ?? undefined), `the drinking dare has a dry version (${td.view<V<"truth">>("p1").prompt?.zh})`);

  // superlatives: paranoia's price for a look, and the whole table's toast at the photograph
  const wh = setup(3);
  wh.act("p0", { a: "penalty", text: PEN });
  wh.act("p0", { a: "start", game: "superlatives" });
  wh.g("p0", "config", { mode: "whisper" });
  wh.g("p0", "start");
  wh.g("p0", "name", { target: "p1" });
  wh.g("p1", "peek", { yes: true });
  wh.advance(700);
  ok(wh.pens().length === 1 && !drinks(wh.pens()[0].note), `paranoia: paying to see it (${wh.pens()[0]?.note?.zh})`);
  const su = setup(4);
  su.act("p0", { a: "penalty", text: PEN });
  su.act("p0", { a: "start", game: "superlatives" });
  su.g("p0", "start");
  for (const [a, b] of [["p0", "p2"], ["p1", "p2"], ["p2", "p3"], ["p3", "p2"]]) su.g(a, "vote", { target: b });
  (su.eng.d.game!.s as { round: number; total: number }).round = (su.eng.d.game!.s as { total: number }).total;
  su.g("p0", "open");
  su.g("p0", "toast");
  su.g("p0", "next");
  su.g("p0", "toast");
  last = su.pens().slice(-1)[0];
  ok(last?.kind === "everyone" && last.note?.zh === "颁奖夜，全场一起来", `the photograph (${last?.note?.zh})`);

  // punchline: fewer votes
  const pl = setup(5);
  pl.act("p0", { a: "penalty", text: PEN });
  pl.act("p0", { a: "start", game: "punchline" });
  for (const pid of pl.ids) for (const m of pl.view<V<"punchline">>(pid).mine) pl.g(pid, "answer", { k: m.k, text: `${pid} ${m.k}` });
  pl.advance(pl.view<V<"punchline">>("p0").endsAt - pl.view<V<"punchline">>("p0").phaseAt + 50);
  const voters = pl.ids.filter((pid) => pl.view<V<"punchline">>(pid).match?.canVote);
  voters.forEach((pid, i) => pl.g(pid, "vote", { slot: i === voters.length - 1 ? 1 : 0 }));
  pl.advance(RESULT_BEATS.stamp + 400);
  last = pl.pens().slice(-1)[0];
  ok(voters.length === 3 && last?.note?.zh === "神回复：票少的受罚", `fewer votes takes the penalty (${last?.note?.zh})`);

  // and with no penalty of the table's own, the same moments still drink
  const plain = setup(3);
  plain.act("p0", { a: "start", game: "wheel" });
  plain.act("p0", { a: "spin", scope: "wheel", index: 0, delta: 900, duration: 2 });
  wheelLands(plain);
  ok(plain.pens().slice(-1)[0]?.kind === "sip", "drinking table: a sip");
  plain.act("p0", { a: "start", game: "rogue" });
  plain.g("p1", "wc");
  ok(plain.pens().slice(-1)[0]?.note?.zh === "没有 WC 票：先喝再去", "drinking table: drink first");
  seed = s0;
});

test("seven eight nine: with the table's own penalty the glass is a pot, counted in times", () => {
  // (the dice use the shared random sequence: put it back afterwards)
  const s0 = seed;
  const is = (x: { take: number; pot: number }, take: number, pot: number) => x.take === take && x.pot === pot;
  ok(is(potStep(1, "seven"), 0, 2), "a seven adds one");
  ok(is(potStep(3, "eight"), 2, 1), "an eight takes half, rounded up");
  ok(is(potStep(4, "eight"), 2, 2), "an eight of 4 leaves 2");
  ok(is(potStep(1, "eight"), 1, 1), "an eight of 1 takes it, and the pot is back to 1");
  ok(is(potStep(5, "nine"), 5, 1), "a nine takes it all");
  ok(is(potStep(3, "ones"), 3, 1), "double ones: all of it");
  ok(is(potStep(3, "safe"), 0, 3), "anything else leaves it");
  // how many times the table's own penalty is done
  ok(timesOf({ kind: "sip" }) === 1 && timesOf({ kind: "two" }) === 2 && timesOf({ kind: "full", times: 3 }) === 3 && timesOf({ kind: "two", times: 1 }) === 1, "once, twice for two sips, or as the game says");
  ok(timesOf({ kind: "two", say: { zh: "学一种动物叫三声", en: "Do three animal noises" } }) === 1, "a forfeit the game names is done once");

  // a whole game: every penalty is as many times as the pot held, and every phone sees the pot
  const d = setup(3);
  d.act("p0", { a: "penalty", text: "做十个深蹲" });
  d.act("p0", { a: "start", game: "dice" });
  ok(d.view<V<"dice">>("p1").pot === 1, "the pot starts at 1");
  let pot = 1;
  let given = 0;
  let more = 0;
  for (let i = 0; i < 400 && (given < 6 || more < 1); i++) {
    const v = d.view<V<"dice">>("p0");
    const before = d.pens().length;
    let take = 0;
    if (v.phase === "roll") {
      d.g(v.turn, "roll");
      const o = d.view<V<"dice">>("p1").outcome!;
      if (o === "eight" || o === "nine") ({ take, pot } = potStep(pot, o));
    } else if (v.phase === "pour") {
      // three dropped in at a time: more than six in the glass, and they're all whoever's who did it
      d.g(v.turn, "pour", { on: true });
      d.advance(1300);
      d.g(v.turn, "pour", { on: false, add: 3 });
      if (pot + 3 > POT_MAX) [take, pot] = [POT_MAX, 1];
      else pot += 3;
      ok(d.view<V<"dice">>("p2").over === take > 0, `a pot of ${pot}: ${take ? "over" : "it holds"}`);
    } else if (v.phase === "assign") {
      [take, pot] = [pot, 1];
      d.g(v.turn, "assign", { target: d.ids.find((id) => id !== v.turn) });
    } else d.g(v.turn, "next");
    d.advance(2600);
    const fresh = d.pens().slice(before);
    ok(take ? fresh.length === 1 && fresh[0].times === take : !fresh.length, `${v.phase} ${v.outcome ?? ""}: ${take} times (${fresh.map((p) => p.times)})`);
    if (take) given++;
    if (take > 1) more++;
    ok(d.view<V<"dice">>("p1").pot === pot, `the pot reads ${pot} (${d.view<V<"dice">>("p1").pot})`);
  }
  ok(given >= 6 && more >= 1, `the dice gave out penalties (${given}, ${more} of them more than once)`);

  // a drinking table: the glass is a glass, and no penalty counts times
  const plain = setup(3);
  plain.act("p0", { a: "start", game: "dice" });
  for (let i = 0; i < 200 && plain.pens().length < 3; i++) {
    const v = plain.view<V<"dice">>("p0");
    if (v.phase === "roll") plain.g(v.turn, "roll");
    else if (v.phase === "assign") plain.g(v.turn, "assign", { target: plain.ids.find((id) => id !== v.turn) });
    else plain.g(v.turn, "next");
    plain.advance(1500);
  }
  ok(plain.pens().length >= 3 && plain.pens().every((p) => p.times === undefined), "drinking: no times on the penalties");
  seed = s0;
});

test("just watching: the players are the ring and every list; a watcher is never picked or voted for, and makes no moves (a watching host still runs the table)", () => {
  // (the games draw from the shared random sequence: put it back afterwards)
  const s0 = seed;
  // four at the table, the third just watching: the players are p0, p1 and p3, in that order
  const t = setup(4);
  t.act("p2", { a: "watch", on: true });
  // a watcher's move reaches no game: nothing changes, nothing is sent or saved
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const pensFor = (pid: string) => t.pens().filter((p) => p.who.includes(pid)).length;

  // 真心话大冒险: every phone's ring is the three players, so the bottle's slot 2 is p3, not the watcher in seat 2
  t.act("p0", { a: "start", game: "truth" });
  t.act("p0", { a: "spin", scope: "truth", index: 2, delta: 720, duration: 1 });
  ok(t.view<V<"truth">>("p1").chosen === "p3", `truth: slot 2 of the three players is p3 (${t.view<V<"truth">>("p1").chosen})`);
  ok(t.events.some((e) => e.k === "spin" && e.scope === "truth" && e.index === 2), "truth: every phone replays the spin onto slot 2");

  // 命运转盘: the slice that says pick someone: never the watcher
  t.act("p0", { a: "start", game: "wheel" });
  const slot = t.view<V<"wheel">>("p0").slices.findIndex((x) => x.id === "pick");
  t.act("p0", { a: "spin", scope: "wheel", index: slot, delta: 720, duration: 1 });
  wheelLands(t);
  ok(slot >= 0 && t.view<V<"wheel">>("p0").phase === "pick", "wheel: landed on pick someone");
  const p1Before = pensFor("p1");
  t.g("p0", "pick", { target: "p2" });
  ok(t.view<V<"wheel">>("p0").phase === "pick" && pensFor("p2") === 0, "wheel: the watcher can't be picked");
  t.g("p0", "pick", { target: "p1" });
  ok(t.view<V<"wheel">>("p0").phase === "result" && pensFor("p1") === p1Before + 1, "wheel: a player can");

  // 七八九: double ones hands the glass to someone: never the watcher
  t.act("p0", { a: "start", game: "dice" });
  (t.eng.d.game!.s as { phase: string }).phase = "assign";
  t.g("p0", "assign", { target: "p2" });
  ok(t.view<V<"dice">>("p0").phase === "assign" && pensFor("p2") === 0, "dice: the glass can't go to the watcher");
  t.g("p0", "assign", { target: "p3" });
  ok(t.view<V<"dice">>("p0").phase === "result", "dice: it goes to a player");

  // 国王游戏: sticks for the players only, and the king can't punish the watcher
  t.act("p0", { a: "start", game: "king" });
  let kv = t.view<V<"king">>("p0");
  ok(kv.count === 3 && !kv.inRound.includes("p2"), `king: three sticks, none for the watcher (${kv.inRound.join()})`);
  ok(nothing(t.g("p2", "pull")), "king: the watcher draws nothing");
  for (const p of ["p0", "p1", "p3"]) {
    t.g(p, "pull");
    t.g(p, "ready");
  }
  kv = t.view<V<"king">>("p0");
  ok(kv.phase === "crown" && !!kv.king, "king: crowned once the three players are ready");
  const king = kv.king!;
  const subject = ["p0", "p1", "p3"].find((p) => p !== king)!;
  t.g(king, "issue", { own: "鞠躬", nums: [t.view<V<"king">>(subject).myToken as number] });
  t.g(king, "refuse", { target: "p2" });
  ok(t.view<V<"king">>("p0").refused.length === 0 && pensFor("p2") === 0, "king: the watcher can't have refused");
  t.g(king, "refuse", { target: subject });
  ok(t.view<V<"king">>("p0").refused.includes(subject), "king: a player can");

  // 谁最有可能: the watcher neither votes nor gets voted for; the three players' votes decide it
  t.act("p0", { a: "start", game: "prompts" });
  t.g("p0", "mode", { mode: "likely" });
  // (cards that name nobody: whoever a 点名卡 names sits it out, and which card comes up is chance)
  const nobody = (m: "never" | "likely") => PROMPT_CARDS[m].map((_, i) => i).filter((i) => !hasWho(PROMPT_CARDS[m][i]));
  Object.assign(t.eng.d.game!.s as object, { piles: { never: nobody("never"), likely: nobody("likely") } });
  t.g("p0", "draw");
  ok(nothing(t.g("p2", "vote", { target: "p0" })), "likely: the watcher's vote changes nothing");
  t.g("p0", "vote", { target: "p2" });
  ok(t.view<V<"prompts">>("p0").answered.length === 0, "likely: nobody can vote for the watcher");
  // (a card can be about one of them, "who'd let p1's secret slip", and then nobody can vote for that one: which card comes is up to the dice)
  const about = t.view<V<"prompts">>("p0").who;
  const [most, other] = ["p0", "p1", "p3"].filter((p) => p !== about);
  for (const p of ["p0", "p1", "p3"]) t.g(p, "vote", { target: p === most ? other : most });
  const pv = t.view<V<"prompts">>("p0");
  const counts = pv.result?.counts ?? {};
  ok(pv.phase === "reveal" && !("p2" in counts) && pv.result?.top?.join() === most, "likely: in once the three players voted, and only their votes count");
  // 我从来没有: the watcher doesn't answer
  t.g("p0", "next");
  t.g("p0", "mode", { mode: "never" });
  t.g(t.view<V<"prompts">>("p0").reader, "draw");
  ok(nothing(t.g("p2", "ans", { yes: true })) && !t.view<V<"prompts">>("p0").answered.includes("p2"), "never: the watcher doesn't answer");

  // 最佳称号: the three players vote for each other
  t.act("p0", { a: "start", game: "superlatives" });
  t.g("p0", "start");
  ok(nothing(t.g("p2", "vote", { target: "p0" })), "superlatives: the watcher's vote changes nothing");
  t.g("p1", "vote", { target: "p2" });
  ok(t.view<V<"superlatives">>("p0").voted.length === 0, "superlatives: nobody can vote for the watcher");
  t.g("p0", "vote", { target: "p1" });
  t.g("p1", "vote", { target: "p0" });
  t.g("p3", "vote", { target: "p0" });
  let sv = t.view<V<"superlatives">>("p0");
  ok(sv.phase === "open" && sv.opener !== "p2", "superlatives: the envelope is ready once the three players voted, and not for the watcher to open");
  t.g("p0", "open");
  ok(nothing(t.g("p2", "throw", { kind: 0 })), "the watcher throws nothing");
  sv = t.view<V<"superlatives">>("p0");
  ok(sv.phase === "reveal" && sv.winners.join() === "p0" && !("p2" in (sv.counts ?? {})), "superlatives: p0 wins");
  // the host sits down to watch: their buttons still work, their vote doesn't count
  t.act("p0", { a: "watch", on: true });
  t.advance(9100); // (the host moves on once the winner's stamp has landed)
  t.g("p0", "next");
  sv = t.view<V<"superlatives">>("p1");
  ok(sv.phase === "vote" && sv.round === 2, "a watching host still moves the game on");
  t.g("p0", "custom", { text: "最会点歌" });
  ok(t.view<V<"superlatives">>("p1").title.zh === "最会点歌", "and writes the next award");
  t.g("p0", "vote", { target: "p1" });
  ok(!t.view<V<"superlatives">>("p1").voted.includes("p0"), "but doesn't vote");

  // the host watches too from here: the players are p1 and p3
  // 你画我猜: neither watcher guesses or scores
  t.act("p0", { a: "start", game: "draw" });
  ok(t.view<V<"draw">>("p1").drawer === "p1", "draw: the first player draws");
  t.g("p1", "pick", { d: 1 });
  const word = t.view<V<"draw">>("p1").word!.zh;
  ok(nothing(t.g("p2", "guess", { text: word })), "draw: the watcher's guess changes nothing");
  t.g("p0", "guess", { text: word });
  let dv = t.view<V<"draw">>("p1");
  ok(!dv.solved.includes("p0") && !dv.scores.p0, "draw: nor does the watching host's");
  t.g("p3", "guess", { text: word });
  dv = t.view<V<"draw">>("p1");
  ok(dv.phase === "result" && dv.solved.join() === "p3" && !dv.scores.p2, "draw: the one player guessing got it, and the round is over");

  // 额头便利贴: the watchers don't answer the questions
  t.act("p0", { a: "start", game: "postit" });
  t.g("p0", "begin");
  let pi = t.view<V<"postit">>("p1");
  ok(pi.phase === "play" && pi.order.join() === "p1,p3", `post-it: notes for the players only (${pi.order.join()}), started by the watching host`);
  t.g(pi.turn, "ask", { text: "Am I an animal?" });
  const answerer = pi.turn === "p1" ? "p3" : "p1";
  ok(nothing(t.g("p2", "reply", { r: "yes" })), "post-it: the watcher's answer changes nothing");
  t.g("p0", "reply", { r: "yes" });
  t.g(answerer, "reply", { r: "no" });
  pi = t.view<V<"postit">>("p1");
  ok(Object.keys(pi.replies).join() === answerer, `post-it: only the player's answer is in (${Object.keys(pi.replies).join()})`);

  // 流氓十三张: the watchers can't be picked, take no number and don't touch their nose
  t.act("p0", { a: "start", game: "rogue" });
  const rs = t.eng.d.game!.s as { phase: string; drawer: string | null; holders: Record<string, string>; grab: unknown };
  Object.assign(rs, { phase: "pick", drawer: "p1" });
  t.g("p1", "pick", { target: "p2" });
  t.g("p1", "pick", { target: "p0" });
  ok(t.view<V<"rogue">>("p1").phase === "pick", "rogue: neither watcher can be picked");
  t.g("p1", "pick", { target: "p3" });
  ok(t.view<V<"rogue">>("p1").phase === "done", "rogue: a player can");
  Object.assign(rs, { phase: "grab", drawer: "p1", grab: { next: 2, claimed: { p1: 1 }, endsAt: clock + 15_000, last: null } });
  ok(nothing(t.g("p2", "grab", { n: 2 })), "rogue: the watcher's grab changes nothing");
  t.g("p0", "grab", { n: 2 });
  ok(Object.keys(t.view<V<"rogue">>("p1").grab?.claimed ?? {}).join() === "p1", "rogue: nor does the watching host's");
  t.g("p3", "grab", { n: 2 });
  ok(t.view<V<"rogue">>("p1").phase === "done", "rogue: the last player grabbed: the card is done");
  rs.holders.nose = "p1";
  t.g("p1", "nose");
  t.g("p2", "tap");
  t.g("p0", "tap");
  const it = t.view<V<"rogue">>("p1").interrupt;
  ok(it?.kind === "nose" && it.tapped.length === 0, "rogue: the watchers don't touch their nose");
  t.g("p3", "tap");
  ok(!t.view<V<"rogue">>("p1").interrupt, "rogue: the one player touched theirs: done");

  // 尤克牌: the watchers can't take a computer player's seat
  t.act("p0", { a: "start", game: "euchre" });
  let ev = t.view<V<"euchre">>("p1");
  const free = ev.seats.findIndex((x) => !x.pid);
  ok(free >= 0 && ev.seats.filter((x) => x.pid).length === 2, "euchre: the two players sit, computers fill the rest");
  ok(nothing(t.g("p2", "sit", { seat: free })), "euchre: the watcher's tap changes nothing");
  t.g("p0", "sit", { seat: free });
  ev = t.view<V<"euchre">>("p1");
  ok(!ev.seats.some((x) => x.pid === "p0" || x.pid === "p2") && t.view<V<"euchre">>("p0").mySeat === null, "euchre: nor does the watching host's");

  // 神回复: a writer who sits down to watch doesn't hold the others up
  const pu = setup(4);
  pu.act("p0", { a: "start", game: "punchline" });
  for (const pid of ["p0", "p1", "p2"]) for (const p of pu.view<V<"punchline">>(pid).mine) pu.g(pid, "answer", { k: p.k, text: `${pid} says hi` });
  ok(pu.view<V<"punchline">>("p0").phase === "write", "punchline: one writer still writing");
  pu.act("p3", { a: "watch", on: true });
  const pl = pu.view<V<"punchline">>("p0");
  // (on to the answers: a matchup they were in goes to the other writer without a vote)
  ok(pl.phase !== "write" && !pl.players.includes("p3"), `punchline: they sit down to watch: on with the show, without them (${pl.phase})`);

  // 打碟: a watcher's 🔥 doesn't count; a watching host still hears how their song went
  const e = new RoomEngine(freshRoom("DJWA", clock), host);
  e.screenHello("tv-wa", true, "dj");
  e.hello("p1", "Amy", false);
  e.hello("p2", "Ben", false);
  e.act("p2", { a: "watch", on: true });
  e.act("p1", { a: "watch", on: true });
  e.flush();
  e.act("p2", { a: "g", g: { x: "fire" } });
  ok(nothing(e.flush()) && !(e.view("p1").game as V<"dj">).total.p2, "dj: the watcher's 🔥 doesn't count");
  ok(e.screenAct("tv-wa", { x: "song", by: "p1", id: 5, code: 0 }) && e.flush().events.some((x) => x.k === "fx" && x.fx === "song" && x.pid === "p1"), "dj: the watching host still hears how their song went");
  seed = s0;
});

test("postit: questions off the cards, and what the table said is kept", sameDice(() => {
  const t = postitTable(["猫", "狗", "龙", "鱼"]);
  const asker = t.pv().turn;
  const [a, b, c] = t.ids.filter((p) => p !== asker);
  t.g(asker, "ask", { q: "animal", lang: "zh" });
  ok(t.pv().asking === "我是动物吗？" && t.pv().askingT?.en === "Am I an animal?", "a card is a question in both languages");
  for (const p of [a, b]) t.g(p, "reply", { r: "yes" });
  ok(!t.pv().moveAt, "most said yes: they go on asking");
  t.g(asker, "ask", { q: "animal", lang: "zh" });
  ok(Object.keys(t.pv().replies).length === 2, "the same card tapped twice is one question");
  t.g(asker, "ask", { aloud: true, lang: "zh" });
  ok(t.pv().spoken === true && !Object.keys(t.pv().replies).length, "asked out loud: a new question, and the phones say so");
  const kept = t.pv(b).clues?.[asker] ?? [];
  ok(kept.length === 1 && kept[0].id === "animal" && kept[0].yes === 2 && kept[0].q?.zh === "我是动物吗？", `the answer to the last one is kept (${JSON.stringify(kept)})`);
  t.g(a, "reply", { r: "no" });
  ok(!t.pv().moveAt, "one no of three: not decided");
  t.g(b, "reply", { r: "no" });
  ok(!!t.pv().moveAt, "most of the table said no: the turn is about to move on");
  t.g(b, "reply", { r: "yes" });
  t.g(c, "reply", { r: "yes" });
  ok(!t.pv().moveAt, "and stays when the answers turn round");
  t.g(b, "reply", { r: "no" });
  t.g(c, "reply", { r: "no" });
  t.advance(9000);
  ok(t.pv().turn !== asker && !t.pv().asking, "left alone, it moves on by itself");
  ok((t.pv().clues?.[asker] ?? []).length === 2 && t.pv().clues![asker][1].q === null, "with the spoken one kept too");
  // asked out loud with nothing tapped: the first answer makes it a question
  const next = t.pv().turn;
  t.g(asker, "reply", { r: "maybe" });
  ok(t.pv().spoken === true && t.pv().replies[asker] === "maybe" && t.pv().turn === next, "an answer to a question nobody tapped is an answer");
  // a guess stops the clock
  for (const p of t.ids) if (p !== next) t.g(p, "reply", { r: "no" });
  ok(!!t.pv().moveAt, "all said no");
  t.g(next, "claim");
  t.advance(20_000);
  ok(t.pv().turn === next && t.pv().claim?.by === next, "a guess said in time holds the turn");
}));

test("postit: a guess said out loud is for the table to judge", sameDice(() => {
  const t = postitTable(["猫", "狗", "龙", "鱼"]);
  const one = t.pv().turn;
  const [a, b, c] = t.ids.filter((p) => p !== one);
  t.g(a, "claim");
  ok(!t.pv().claim, "only whoever is up guesses");
  t.g(one, "claim");
  t.g(one, "judge", { ok: true });
  ok(t.pv().claim?.yes.length === 0, "nobody judges their own");
  t.g(one, "unclaim");
  ok(!t.pv().claim, "thought better of it");
  t.g(one, "claim");
  t.g(a, "judge", { ok: true });
  ok(t.pv().claim?.yes.length === 1 && !t.pv().solved.length, "one says right: not yet");
  t.g(one, "unclaim");
  ok(!!t.pv().claim, "too late to take it back");
  t.g(b, "judge", { ok: true });
  t.advance(1000);
  ok(t.pv().solved.includes(one) && t.pv().guess?.ok === true && t.pv().guess?.spoken === true && !t.pens().length, "two agree: right, and nobody drinks");
  ok(!!t.pv(one).notes[one] && !!t.pv().by?.[one], "their note is theirs to see now, and who wrote it");
  const two = t.pv().turn;
  const rest = t.ids.filter((p) => p !== two);
  t.g(two, "claim");
  t.g(rest[0], "judge", { ok: false });
  t.g(rest[0], "judge", { ok: true });
  t.g(rest[0], "judge", { ok: false });
  ok(t.pv().claim?.no.length === 1 && t.pv().claim?.yes.length === 0, "a mind changed is still one voice");
  t.g(rest[1], "judge", { ok: false });
  t.advance(1000);
  ok(!t.pv().claim && !t.pv().solved.includes(two) && t.pens().some((p) => p.who[0] === two && p.kind === "sip"), "two say no: a sip, and the turn moves on");
  t.g("p0", "accept");
  ok(t.pv().solved.includes(two), "the host can still count it");

  // three at the table: one each way is a tie, and a tie is theirs
  const w = postitTable(["猫", "狗", "龙"]);
  const up = w.pv().turn;
  const [x, y] = w.ids.filter((p) => p !== up);
  w.g(up, "claim");
  w.g(x, "judge", { ok: false });
  w.g(y, "judge", { ok: true });
  ok(w.pv().solved.includes(up), "even: whoever guessed gets it");
  void c;
}));

test("postit: a note drawn with a finger", sameDice(() => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "postit" });
  const pv = (pid = "p0") => t.view<V<"postit">>(pid);
  t.g("p0", "write", { ink: "AbC-9_z~x.Q" });
  ok(pv("p0").inks?.p1 === "AbC-9_z~x.Q" && !!pv("p0").notes.p1, "whoever drew it sees it");
  ok(!pv("p1").inks?.p1 && !pv("p2").inks?.p1, "nobody else does while the notes are being written");
  t.g("p1", "write", { ink: "<svg onload=x>" });
  ok(!pv().written.includes("p2"), "only strokes are a drawing");
  t.g("p1", "write", { ink: "x".repeat(9000) });
  ok(!pv().written.includes("p2"), "and not a mile of them");
  t.g("p1", "random");
  t.g("p2", "random");
  ok(pv().phase === "play" && pv("p2").inks?.p1 === "AbC-9_z~x.Q" && !pv("p1").inks?.p1, "in play everyone sees it but the one wearing it");
  while (pv().turn !== "p1") t.g(pv().turn, "pass");
  t.g("p1", "guess", { text: "是不是一只猫" });
  ok(pv().claim?.by === "p1" && pv().claim?.text === "是不是一只猫", "a guess typed about a drawing is for the table too");
  t.g("p0", "judge", { ok: true });
  t.g("p2", "judge", { ok: true });
  ok(pv("p1").solved.includes("p1") && pv("p1").inks?.p1 === "AbC-9_z~x.Q" && pv("p1").by?.p1 === "p0", "and then it is theirs to see");
  // family mode: the deck's grown-up words stay in the box
  const f = setup(2);
  f.act("p0", { a: "start", game: "postit" });
  f.g("p0", "pick", { id: "food", family: true });
  const grown = new Set(HEADS_DECKS.find((d) => d.id === "food")!.words.map((w) => w.zh).filter((w) => !wordsOf(HEADS_DECKS.find((d) => d.id === "food")!, true).some((x) => x.zh === w)));
  let bad = 0;
  for (let i = 0; i < 80; i++) {
    f.g("p0", "random");
    if (grown.has(f.view<V<"postit">>("p0").notes.p1?.zh ?? "")) bad++;
  }
  ok(grown.size > 0 && bad === 0, `the host's phone is in family mode: no ${[...grown].slice(0, 3).join(", ")}`);
}));

test("postit: the one everybody was waiting for has gone", sameDice(() => {
  const t = postitTable(["猫", "狗", "龙"]);
  const one = t.pv().turn;
  const [a, b] = t.ids.filter((p) => p !== one);
  t.g(one, "claim");
  t.g(a, "judge", { ok: true });
  ok(!!t.pv().claim, "waiting for the other");
  t.eng.setOnline(b, false);
  t.eng.flush();
  ok(!t.pv().claim && t.pv().solved.includes(one), "their phone dropped off: what the rest said stands");
}));

test("postit: there is always something left to ask", () => {
  const ids = new Set(QUESTIONS.map((x) => x.id));
  ok(ids.size === QUESTIONS.length, "every card has an id of its own");
  ok(QUESTIONS.every((x) => [x.t, x.yes, x.no].every((y) => y.zh.trim() && y.en.trim())), "in both languages, answers and all");
  ok(QUESTIONS.every((x) => !x.after || (ids.has(x.after[0]) && x.after[0] !== x.id)), "and follows from a card there is");
  // play it out: any answers, never the same card twice, never one the answers rule out
  let dull = 0;
  for (let g = 0; g < 200; g++) {
    const known: Record<string, "yes" | "no"> = {};
    const asked: string[] = [];
    for (let k = 0; k < 14; k++) {
      const next = suggest(known, asked, ["mix", "food", "japan", "movies"][g % 4]);
      if (next.length < 3) dull++;
      if (!next.length) break;
      ok(next.every((x) => !asked.includes(x.id)), "an asked card doesn't come back");
      const one = next[(g * 7 + k * 3) % next.length];
      asked.push(one.id);
      const isKind = KINDS.includes(one.id as (typeof KINDS)[number]);
      known[one.id] = (isKind ? k === g % 5 : (g + k) % 2 === 0) ? "yes" : "no";
      const kind = KINDS.find((x) => known[x] === "yes");
      ok(suggest(known, asked).every((x) => !kind || !x.kind || x.kind === kind), "nor one about something else entirely");
    }
  }
  ok(dull === 0, `there are always a few to choose from (${dull})`);
});

test("postit: every one-phone deck reads in both languages, on a shelf, with no word twice", () => {
  const shelves = new Set(HEADS_DECK_GROUPS.map((g) => g.id));
  const ids = new Set<string>();
  const seen = new Map<string, string>();
  for (const d of HEADS_DECKS) {
    ok(!ids.has(d.id), `deck ids are different (${d.id})`);
    ids.add(d.id);
    ok(shelves.has(d.group), `${d.id} is on a shelf (${d.group})`);
    ok(!!d.name.zh.trim() && !!d.name.en.trim(), `${d.id} has a name in both languages`);
    ok(d.words.length >= 25, `${d.id} has enough words for a few turns (${d.words.length})`);
    for (const w of d.words) {
      ok(!!w.zh.trim() && !!w.en.trim() && w.zh === w.zh.trim() && w.en === w.en.trim(), `${d.id}: a word in both languages (${JSON.stringify(w)})`);
      // (the same word in two decks would come up twice for a table that plays both; a holiday's deck
      // is that holiday, whatever else has it: party/postit/words.ts keeps a word from coming twice in a night)
      if (d.season) continue;
      for (const k of [w.zh, w.en.toLowerCase()]) {
        const was = seen.get(k);
        ok(!was || was === d.id, `${k} is in one deck only (${was}, ${d.id})`);
        seen.set(k, d.id);
      }
    }
  }
  for (const g of HEADS_DECK_GROUPS) ok(HEADS_DECKS.some((d) => d.group === g.id), `the ${g.id} shelf has decks`);
});

/* ------------------------------------------------------------------ 最后一张 · Last Card */

/** The rooms server's state for 最后一张, as far as these tests reach into it. */
type LcS = {
  phase: string;
  stack: boolean;
  target: number;
  round: number;
  order: string[];
  hands: Record<string, number[]>;
  pile: number[];
  discard: number[];
  color: LcColor;
  turn: string;
  dir: 1 | -1;
  pending: number;
  pendingKind: string | null;
  drawn: number | null;
  called: string[];
  open: string | null;
  tn: number;
};

/** The `n`th card with this face (0: the first). */
function lcId(c: LcColor | null, k: LcKind, n = 0) {
  const ids = FACES.map((f, i) => (f.c === c && f.k === k ? i : -1)).filter((i) => i >= 0);
  if (n >= ids.length) throw new Error(`no card ${c}${k} #${n}`);
  return ids[n];
}

/** A table of `n` dealt in at 最后一张, with a way to set the cards and to move. */
function lcTable(n: number, opts: { stack?: boolean; target?: number } = {}) {
  const t = setup(n);
  t.act("p0", { a: "start", game: "lastcard" });
  if (opts.stack) t.g("p0", "stack", { on: true });
  if (opts.target !== undefined) t.g("p0", "target", { n: opts.target });
  t.g("p0", "deal");
  const s = () => t.eng.d.game!.s as LcS;
  const lv = (pid: string) => t.view<V<"lastcard">>(pid);
  /** the hands given (calls, catches and stacks start afresh), the pile's face-up card, what's drawn next (last first), whose turn */
  const rig = (r: { hands?: Record<string, number[]>; top?: number; color?: LcColor; pile?: number[]; turn?: string; dir?: 1 | -1 }) => {
    const st = s();
    if (r.hands) {
      for (const [p, h] of Object.entries(r.hands)) st.hands[p] = h.slice();
      Object.assign(st, { called: [], open: null, pending: 0, pendingKind: null, drawn: null });
    }
    if (r.top !== undefined) {
      st.discard = [r.top];
      st.color = faceOf(r.top).c ?? "r";
    }
    if (r.color) st.color = r.color;
    if (r.turn) st.turn = r.turn;
    if (r.dir) st.dir = r.dir;
    const used = new Set([...st.discard, ...Object.values(st.hands).flat()]);
    st.pile = st.pile.filter((c) => !used.has(c));
    if (r.pile) st.pile = [...st.pile.filter((c) => !r.pile!.includes(c)), ...r.pile];
  };
  const play = (pid: string, card: number, color?: string) => t.g(pid, "play", { card, color, at: lv(pid).tn });
  const draw = (pid: string) => t.g(pid, "draw", { at: lv(pid).tn });
  const keep = (pid: string) => t.g(pid, "keep", { at: lv(pid).tn });
  const pensOf = (pid: string) => t.pens().filter((e) => e.who.length === 1 && e.who[0] === pid).map((e) => e.kind);
  return { ...t, s, lv, rig, play, draw, keep, pensOf };
}

test("lastcard: the deck: 108 cards, every kind counted, and what goes on what", () => {
  ok(DECK_SIZE === 108, `108 cards (${DECK_SIZE})`);
  const n = (c: LcColor | null, k?: LcKind) => FACES.filter((f) => f.c === c && (!k || f.k === k)).length;
  for (const c of ["r", "y", "g", "b"] as LcColor[])
    ok(n(c) === 25 && n(c, "0") === 1 && n(c, "7") === 2 && n(c, "9") === 2 && n(c, "skip") === 2 && n(c, "rev") === 2 && n(c, "d2") === 2, `${c}: 25 cards, one 0, two of every other`);
  ok(n(null, "wild") === 4 && n(null, "d4") === 4, "four wilds, four +4 wilds");
  const [r5, b5, b7, r9, rSkip, gSkip, w, d4, yd2, bd2] = [lcId("r", "5"), lcId("b", "5"), lcId("b", "7"), lcId("r", "9"), lcId("r", "skip"), lcId("g", "skip"), lcId(null, "wild"), lcId(null, "d4"), lcId("y", "d2"), lcId("b", "d2")];
  ok(canPlay(b5, r5, "r") && canPlay(r9, r5, "r") && !canPlay(b7, r5, "r"), "the same number or the same colour, nothing else");
  ok(canPlay(gSkip, rSkip, "r") && canPlay(w, r5, "r") && canPlay(d4, r5, "r"), "the same symbol; a wild on anything");
  ok(canPlay(b7, w, "b") && !canPlay(lcId("r", "7"), w, "b"), "on a wild, the colour that was picked");
  ok(canPlay(bd2, yd2, "y", "d2") && !canPlay(d4, yd2, "y", "d2") && !canPlay(lcId("y", "3"), yd2, "y", "d2"), "a +2 stack: only another +2");
  ok(canPlay(lcId(null, "d4", 1), d4, "g", "d4") && !canPlay(bd2, d4, "g", "d4"), "a +4 stack: only another +4");
});

test("lastcard: the deal, the host's house rules, secret hands, and a watcher at the table", () => {
  const s0 = seed;
  const t = setup(4);
  t.act("p3", { a: "watch", on: true });
  t.act("p0", { a: "start", game: "lastcard" });
  let v = t.view<V<"lastcard">>("p1");
  ok(v.phase === "setup" && v.order.join() === "p0,p1,p2" && !v.stack && v.target === 3, `setup: the three players (not the watcher), stacking off, first to 3 (${v.order.join()})`);
  t.g("p1", "stack", { on: true });
  t.g("p1", "target", { n: 5 });
  t.g("p1", "deal");
  v = t.view<V<"lastcard">>("p1");
  ok(v.phase === "setup" && !v.stack && v.target === 3, "only the host sets the house rules and deals");
  t.g("p0", "stack", { on: true });
  t.g("p0", "target", { n: 7 });
  ok(t.view<V<"lastcard">>("p2").stack && t.view<V<"lastcard">>("p2").target === 3, "stacking on; a target that isn't on offer is ignored");
  t.g("p0", "target", { n: 0 });
  ok(t.view<V<"lastcard">>("p2").target === 0, "no target: just play rounds");
  t.g("p0", "deal");
  const st = t.eng.d.game!.s as LcS;
  v = t.view<V<"lastcard">>("p0");
  ok(v.phase === "play" && v.round === 1 && v.turn === "p0", "dealt: round 1, p0 moves first");
  ok(["p0", "p1", "p2"].every((p) => v.counts[p] === 7) && v.counts.p3 === undefined, "seven cards each, none for the watcher");
  const all = [...st.pile, ...st.discard, ...Object.values(st.hands).flat()];
  ok(all.length === 108 && new Set(all).size === 108, `all 108 cards accounted for, each once (${all.length})`);
  ok(v.top !== null && /^[0-9]$/.test(faceOf(v.top).k) && v.color === faceOf(v.top).c, "the pile starts on a number card, its colour in force");
  const hands = ["p0", "p1", "p2"].map((p) => t.view<V<"lastcard">>(p).hand);
  ok(hands.every((h, i) => h.length === 7 && h.join() === st.hands[`p${i}`].slice().sort((a, b) => a - b).join()), "each phone gets its own hand, sorted");
  for (const p of ["p0", "p1", "p2"]) {
    const json = JSON.stringify(t.eng.view(p));
    const others = ["p0", "p1", "p2"].filter((q) => q !== p).flatMap((q) => st.hands[q]);
    ok(!json.includes('"hands"') && !/"pile":\[/.test(json) && t.view<V<"lastcard">>(p).hand.every((c) => !others.includes(c)), `${p}'s view: only its own hand, no draw pile`);
  }
  const w = t.view<V<"lastcard">>("p3");
  ok(w.hand.length === 0 && w.legal.length === 0 && w.drawn === null, "the watcher gets no cards");
  const tv = t.eng.view("tv-screen1").game as V<"lastcard">;
  ok(tv.hand.length === 0 && tv.legal.length === 0 && tv.counts.p1 === 7, "a big screen sees how many each holds, never a hand");
  ok(t.view<V<"lastcard">>("p1").legal.length === 0 && v.legal.every((c) => v.hand.includes(c) && canPlay(c, v.top, v.color)), "only the player on turn has cards to play, each one that fits");
  const before = JSON.stringify(st);
  t.g("p3", "call");
  t.g("p3", "draw", { at: v.tn });
  t.g("p3", "catch", { pid: "p0" });
  ok(JSON.stringify(t.eng.d.game!.s) === before, "the watcher makes no moves");
  seed = s0;
});

test("lastcard: numbers, skips and reverses go round three players", () => {
  const s0 = seed;
  const t = lcTable(3);
  const [r5, r7, y7, ySkip, yRev, g3, b9, g8] = [lcId("r", "5"), lcId("r", "7"), lcId("y", "7"), lcId("y", "skip"), lcId("y", "rev"), lcId("g", "3"), lcId("b", "9"), lcId("g", "8")];
  t.rig({ top: r5, turn: "p0", dir: 1, hands: { p0: [r7, g3, b9], p1: [y7, yRev, lcId("g", "4")], p2: [ySkip, lcId("b", "1"), lcId("b", "2")] } });
  const tn = t.lv("p0").tn;
  t.g("p0", "play", { card: r7, at: tn - 1 });
  ok(t.lv("p0").top === r5, "a move that names an old turn lands nowhere");
  t.play("p1", y7);
  ok(t.lv("p0").top === r5, "not your turn: nothing");
  t.play("p0", g3);
  ok(t.lv("p0").top === r5 && t.lv("p0").turn === "p0", "a card that doesn't fit stays in the hand");
  t.play("p0", r7);
  let v = t.lv("p1");
  ok(v.top === r7 && v.color === "r" && v.turn === "p1" && v.counts.p0 === 2, "red 7 on red 5: on to p1");
  t.play("p1", y7);
  v = t.lv("p2");
  ok(v.color === "y" && v.turn === "p2", "yellow 7 on red 7 (the same number): yellow now");
  t.play("p2", ySkip);
  v = t.lv("p1");
  ok(v.turn === "p1" && v.log.some((e) => e.k === "skip" && e.p === "p0"), "a skip: p0 misses out, p1 plays");
  t.play("p1", yRev);
  v = t.lv("p0");
  ok(v.dir === -1 && v.turn === "p0" && v.log.some((e) => e.k === "rev"), "a reverse: play turns the other way, back to p0");
  t.rig({ pile: [g8] });
  t.draw("p0");
  ok(t.lv("p0").turn === "p2", "and on backwards: p0 draws, nothing fits, p2 is next");
  seed = s0;
});

test("lastcard: two players: a reverse is a skip, and so is a +2", () => {
  const s0 = seed;
  const t = lcTable(2);
  const [r5, rRev, rSkip, rd2, r1] = [lcId("r", "5"), lcId("r", "rev"), lcId("r", "skip"), lcId("r", "d2"), lcId("r", "1")];
  t.rig({ top: r5, turn: "p0", hands: { p0: [rRev, rSkip, rd2, r1], p1: [lcId("b", "1"), lcId("b", "2")] } });
  t.play("p0", rRev);
  ok(t.lv("p0").turn === "p0" && t.lv("p0").dir === 1, "a reverse with two players: p0 goes again");
  t.play("p0", rSkip);
  ok(t.lv("p0").turn === "p0", "a skip: p0 again");
  t.play("p0", rd2);
  ok(t.lv("p0").turn === "p0" && t.lv("p1").counts.p1 === 4, "a +2: p1 draws 2, and p0 goes again");
  t.advance(1000);
  ok(t.pensOf("p1").join() === "sip", "p1 takes a sip for the +2");
  seed = s0;
});

test("lastcard: +2 and +4 land at once with stacking off; a wild picks the colour", () => {
  const s0 = seed;
  const t = lcTable(3);
  const [r5, rd2, rd2b, w, d4, b6] = [lcId("r", "5"), lcId("r", "d2"), lcId("r", "d2", 1), lcId(null, "wild"), lcId(null, "d4"), lcId("b", "6")];
  t.rig({ top: r5, turn: "p0", hands: { p0: [rd2, b6, lcId("g", "1")], p1: [rd2b, lcId("y", "1")], p2: [w, d4, lcId("y", "2")] } });
  t.play("p0", rd2);
  let v = t.lv("p2");
  ok(v.turn === "p2" && v.counts.p1 === 4 && v.pending === 0, "a +2: p1 draws 2 at once and misses the turn (their own +2 can't answer it)");
  t.play("p2", w);
  ok(t.lv("p2").top === rd2, "a wild needs a colour picked");
  t.g("p2", "play", { card: w, color: "purple", at: t.lv("p2").tn });
  ok(t.lv("p2").top === rd2, "one of the four");
  t.play("p2", w, "b");
  v = t.lv("p0");
  ok(v.top === w && v.color === "b" && v.turn === "p0" && v.log.some((e) => e.k === "play" && e.c === w && e.col === "b"), "a wild: blue now, and everyone hears it");
  t.play("p0", b6);
  t.rig({ turn: "p2" });
  t.play("p2", d4, "g");
  v = t.lv("p1");
  ok(v.color === "g" && v.counts.p0 === 5 && v.turn === "p1", "a +4: green now, p0 draws 4 and misses the turn");
  t.advance(1000);
  ok(t.pensOf("p1").join() === "sip" && t.pensOf("p0").join() === "two", "a sip for taking the +2, two for the +4");
  seed = s0;
});

test("lastcard: stacking: a +2 answers a +2, a +4 a +4, and whoever can't takes the lot", () => {
  const s0 = seed;
  const t = lcTable(3, { stack: true });
  const [r5, rd2, bd2, d4a, d4b] = [lcId("r", "5"), lcId("r", "d2"), lcId("b", "d2"), lcId(null, "d4"), lcId(null, "d4", 1)];
  t.rig({ top: r5, turn: "p0", hands: { p0: [rd2, d4a, lcId("g", "1")], p1: [bd2, d4b, lcId("y", "1")], p2: [lcId("g", "2"), lcId("g", "3")] } });
  t.play("p0", rd2);
  let v = t.lv("p1");
  ok(v.turn === "p1" && v.pending === 2 && v.pendingKind === "d2" && v.counts.p1 === 3, "a +2 waits on p1: answer it or take 2");
  ok(v.legal.join() === String(bd2), `only a +2 answers it (${v.legal.join()})`);
  t.play("p1", d4b, "y");
  ok(t.lv("p1").turn === "p1" && t.lv("p1").pending === 2, "a +4 doesn't answer a +2");
  t.play("p1", bd2);
  v = t.lv("p2");
  ok(v.turn === "p2" && v.pending === 4 && v.color === "b", "p1 stacks a +2: 4 waiting on p2");
  t.draw("p2");
  v = t.lv("p0");
  ok(v.counts.p2 === 6 && v.pending === 0 && v.turn === "p0", "p2 can't answer: takes all 4 and misses the turn");
  t.play("p0", d4a, "g");
  v = t.lv("p1");
  ok(v.pending === 4 && v.pendingKind === "d4" && v.legal.join() === String(d4b), "a +4 waits on p1, and only a +4 answers");
  t.play("p1", d4b, "r");
  v = t.lv("p2");
  ok(v.pending === 8 && v.color === "r", "8 waiting on p2");
  t.draw("p2");
  ok(t.lv("p0").counts.p2 === 14, "p2 takes all 8");
  t.advance(1000);
  ok(t.pensOf("p2").join() === "two,two", `two sips for each stack of 4 or more (${t.pensOf("p2").join()})`);
  seed = s0;
});

test("lastcard: drawing: a card that fits can be played or kept; one that doesn't passes the turn", () => {
  const s0 = seed;
  const t = lcTable(3);
  const [r5, r8, b2, g9, r1, r2] = [lcId("r", "5"), lcId("r", "8"), lcId("b", "2"), lcId("g", "9"), lcId("r", "1"), lcId("r", "2")];
  t.rig({ top: r5, turn: "p0", hands: { p0: [r1, b2], p1: [lcId("y", "3")], p2: [lcId("y", "4")] }, pile: [g9, r8] });
  t.draw("p0");
  let v = t.lv("p0");
  ok(v.turn === "p0" && v.drawn === r8 && v.legal.join() === String(r8) && v.hand.includes(r8), "p0 draws a red 8, which fits: play it or keep it");
  ok(t.lv("p1").drawn === null && !JSON.stringify(t.lv("p1")).includes(`"c":${r8}`), "nobody else learns what was drawn");
  t.draw("p0");
  ok(t.lv("p0").counts.p0 === 3, "a second draw on the same turn does nothing");
  t.play("p0", r1);
  ok(t.lv("p0").top === r5, "after a draw, only the card drawn can go down");
  t.play("p0", r8);
  ok(t.lv("p1").top === r8 && t.lv("p1").turn === "p1", "the red 8 goes down");
  t.draw("p1");
  v = t.lv("p2");
  ok(v.turn === "p2" && v.counts.p1 === 2, "p1 draws a green 9, which doesn't fit: on to p2");
  t.rig({ pile: [r2] });
  t.draw("p2");
  t.keep("p2");
  ok(t.lv("p0").turn === "p0" && t.lv("p0").counts.p2 === 2, "p2 draws one that fits and keeps it");
  // an empty draw pile is made again from the discards; the face-up card stays
  const st = t.s();
  st.pile = [];
  st.discard = [lcId("y", "5"), lcId("y", "6"), lcId("g", "6"), r8];
  t.draw("p0");
  v = t.lv("p0");
  ok(v.top === r8 && v.under === 1 && v.pile === 2 && v.log.some((e) => e.k === "shuffle"), `the discards are reshuffled into a new pile (${v.pile} left, ${v.under} down)`);
  // nothing at all left to draw: the turn passes
  st.pile = [];
  st.discard = [r8];
  const who = t.lv("p0").turn!;
  t.draw(who);
  ok(t.lv("p0").turn !== who && t.lv("p0").log.some((e) => e.k === "pass"), "no cards left anywhere: pass");
  seed = s0;
});

test("lastcard: calling last card, and catching someone who didn't", () => {
  const s0 = seed;
  const t = lcTable(3);
  const [r3, r7, r8] = [lcId("r", "3"), lcId("r", "7"), lcId("r", "8")];
  const deal = (p0: number[]) => t.rig({ top: r3, turn: "p0", dir: 1, hands: { p0, p1: [lcId("r", "4"), lcId("r", "5"), lcId("b", "1")], p2: [lcId("r", "6"), lcId("g", "1"), lcId("g", "2")] } });
  // no call: caught
  deal([r7, r8]);
  t.play("p0", r7);
  let v = t.lv("p2");
  ok(v.open === "p0" && v.counts.p0 === 1, "p0 is down to one without calling: open to a catch");
  t.g("p0", "catch", { pid: "p0" });
  ok(t.lv("p2").open === "p0", "you can't catch yourself");
  t.g("p2", "catch", { pid: "p0" });
  v = t.lv("p2");
  ok(v.open === null && v.counts.p0 === 3 && v.log.some((e) => e.k === "catch" && e.p === "p0" && e.by === "p2"), "p2 catches p0 first: p0 draws 2");
  t.g("p1", "catch", { pid: "p0" });
  ok(t.lv("p1").counts.p0 === 3, "a second catch finds nothing");
  t.advance(1000);
  ok(t.pensOf("p0").join() === "sip", "and p0 takes a sip");
  // called at two cards, before playing
  deal([r7, r8]);
  t.g("p0", "call");
  ok(t.lv("p1").called.includes("p0"), "p0 calls with two cards, on their turn");
  t.play("p0", r7);
  v = t.lv("p1");
  ok(v.open === null && v.counts.p0 === 1, "down to one, and safe");
  t.g("p1", "catch", { pid: "p0" });
  ok(t.lv("p1").counts.p0 === 1, "nobody can catch p0");
  // called just after playing, before anyone else moves
  deal([r7, r8]);
  t.play("p0", r7);
  ok(t.lv("p1").open === "p0", "open again");
  t.g("p0", "call");
  v = t.lv("p1");
  ok(v.open === null && v.called.includes("p0"), "p0 calls in time");
  t.g("p2", "catch", { pid: "p0" });
  ok(t.lv("p2").counts.p0 === 1, "too late to catch");
  // nobody catches before the next player moves: p0 got away with it
  deal([r7, r8]);
  t.play("p0", r7);
  t.play("p1", lcId("r", "4"));
  v = t.lv("p2");
  t.g("p2", "catch", { pid: "p0" });
  ok(v.open === null && t.lv("p2").counts.p0 === 1, "p1 moved: too late to catch p0");
  // a call means nothing at three cards; a hand that grows has to call again
  deal([r7, r8, lcId("b", "9")]);
  t.g("p0", "call");
  ok(!t.lv("p0").called.includes("p0"), "no call at three cards");
  deal([r7, r8]);
  t.g("p0", "call");
  t.rig({ pile: [lcId("g", "7")] });
  t.draw("p0");
  ok(!t.lv("p0").called.includes("p0") && t.lv("p0").counts.p0 === 3, "p0 called, then drew: the call is gone");
  t.advance(2000);
  ok(t.pensOf("p0").join() === "sip", "one catch, one sip, all along");
  seed = s0;
});

test("lastcard: a round ends when someone goes out; the most cards drink; first to the target wins", () => {
  const s0 = seed;
  const [r3, r7, rd2] = [lcId("r", "3"), lcId("r", "7"), lcId("r", "d2")];
  const t = lcTable(3, { target: 1 });
  t.rig({ top: r3, turn: "p0", hands: { p0: [r7], p1: [lcId("b", "1"), lcId("b", "2"), lcId("b", "3")], p2: [lcId("g", "1"), lcId("g", "2"), lcId("g", "3"), lcId("g", "4"), lcId("g", "5")] } });
  t.play("p0", r7);
  let v = t.lv("p1");
  ok(v.phase === "end" && v.winner === "p0" && v.champ === "p0" && v.wins.p0 === 1, "p0 goes out: first to one round wins the match");
  ok(v.most.join() === "p2" && v.counts.p2 === 5, "p2 is left holding the most");
  t.advance(2000);
  ok(t.pensOf("p2").join() === "sip" && t.events.some((e) => e.k === "fx" && e.fx === "win"), "p2 drinks a sip; the table hears the win");
  t.g("p1", "again");
  ok(t.lv("p1").phase === "end", "only the host starts a new match");
  const tn = t.lv("p0").tn;
  t.g("p0", "again");
  v = t.lv("p0");
  ok(v.phase === "setup" && Object.keys(v.wins).length === 0 && v.target === 1 && v.tn > tn && v.hand.length === 0, "a new match: back to setup, the score cleared, the rules kept");

  const u = lcTable(3, { target: 3 });
  u.rig({ top: r3, turn: "p0", hands: { p0: [r7], p1: [lcId("b", "1"), lcId("b", "2")], p2: [lcId("g", "1"), lcId("g", "2")] } });
  u.play("p0", r7);
  ok(u.lv("p0").phase === "round" && u.lv("p0").wins.p0 === 1, "first to 3: the round is over, not the match");
  ok(u.lv("p1").most.join() === "p1,p2", "a tie for the most: both drink");
  u.eng.hello("p9", "Late", false);
  u.eng.flush();
  ok(!u.lv("p9").order.includes("p9") && u.lv("p9").hand.length === 0, "someone who sits down now waits for the next round");
  u.g("p1", "next");
  ok(u.lv("p0").phase === "round", "only the host deals the next round");
  u.g("p0", "next");
  v = u.lv("p0");
  ok(v.phase === "play" && v.round === 2 && v.turn === "p1" && v.wins.p0 === 1 && ["p0", "p1", "p2", "p9"].every((p) => v.counts[p] === 7), "round 2: everyone dealt in, the late one too; p1 moves first; the score kept");
  u.rig({ top: r3, turn: "p1", dir: 1, hands: { p1: [rd2], p2: [lcId("g", "1")] } });
  u.play("p1", rd2);
  ok(u.lv("p0").phase === "round" && u.lv("p0").winner === "p1" && u.lv("p0").counts.p2 === 3, "going out on a +2: p2 still draws 2");

  const big = lcTable(12);
  const bv = big.lv("p11");
  ok(bv.order.length === 10 && !bv.order.includes("p11") && bv.hand.length === 0 && big.lv("p9").hand.length === 7, "twelve at the table: ten play, the last two sit the round out");
  seed = s0;
});

test("lastcard: an away phone draws after 15 s, the host can skip, and a player who leaves gives their cards back", () => {
  const s0 = seed;
  const t = lcTable(3);
  const r3 = lcId("r", "3");
  t.rig({ top: r3, turn: "p1", hands: { p0: [lcId("b", "1"), lcId("b", "2")], p1: [lcId("g", "1"), lcId("g", "2")], p2: [lcId("y", "1"), lcId("y", "2")] }, pile: [lcId("b", "9")] });
  t.eng.setOnline("p1", false);
  t.eng.flush();
  t.advance(LC_AWAY_MS - 1000);
  ok(t.lv("p0").turn === "p1", "an away phone gets 15 seconds");
  t.eng.setOnline("p2", false);
  t.eng.setOnline("p2", true);
  t.eng.flush();
  t.advance(1500);
  let v = t.lv("p0");
  ok(v.turn === "p2" && v.counts.p1 === 3 && v.log.some((e) => e.k === "auto" && e.p === "p1"), "then it draws one and passes (another phone coming and going doesn't put that off)");
  t.advance(60_000);
  ok(t.lv("p0").turn === "p2", "an open phone isn't hurried");
  const tn = t.lv("p0").tn;
  t.g("p1", "skip", { at: tn });
  ok(t.lv("p0").turn === "p2", "only the host can skip");
  t.g("p0", "skip", { at: tn });
  t.g("p0", "skip", { at: tn });
  v = t.lv("p0");
  ok(v.turn === "p0" && v.counts.p2 === 3, "the host's skip: p2 draws one and passes, and a doubled tap skips only once");
  for (const p of ["p0", "p2"]) t.eng.setOnline(p, false);
  t.eng.flush();
  t.advance(LC_AWAY_MS * 3);
  ok(t.lv("p0").turn === "p0", "with everyone away, the game waits");

  const u = lcTable(3);
  const total = () => {
    const st = u.s();
    return st.pile.length + st.discard.length + Object.values(st.hands).flat().length;
  };
  u.act("p0", { a: "leave" });
  v = u.lv("p1");
  ok(!v.order.includes("p0") && v.turn === "p1" && total() === 108, `p0 leaves on their turn: their cards go back under the pile (${total()}), p1 plays`);
  u.act("p2", { a: "watch", on: true });
  v = u.lv("p1");
  ok(v.phase === "setup" && v.hand.length === 0, "p2 sits down to watch: one player left, back to the deal");
  seed = s0;
});

test("lastcard: random rounds at every size: every card kept, every hand private, every round ends", () => {
  const s0 = seed;
  let rng = 12345;
  const r = () => (rng = (rng * 48271) % 2147483647) / 2147483647;
  const pick = <X>(a: X[]) => a[Math.floor(r() * a.length)];
  const colors: LcColor[] = ["r", "y", "g", "b"];
  let rounds = 0;
  let moves = 0;
  let bad = "";
  for (const [n, stack] of [[2, false], [3, true], [4, false], [6, true], [10, false], [10, true]] as [number, boolean][]) {
    const t = lcTable(n, { stack, target: 0 });
    const ids = Array.from({ length: n }, (_, i) => `p${i}`);
    for (let round = 0; round < 3 && !bad; round++) {
      if (round > 0) t.g("p0", "next");
      for (let step = 0; step < 4000 && !bad; step++) {
        const st = t.s();
        const all = [...st.pile, ...st.discard, ...Object.values(st.hands).flat()];
        if (all.length !== 108 || new Set(all).size !== 108) bad = `${n} players: ${all.length} cards, ${new Set(all).size} different`;
        const v = t.lv("p0");
        if (v.phase !== "play") break;
        for (const p of ids) {
          const pv = t.lv(p);
          if (pv.hand.join() !== st.hands[p].slice().sort((a, b) => a - b).join() || pv.counts[p] !== st.hands[p].length) bad = `${p}'s view isn't its own hand`;
          if (pv.turn !== p && (pv.legal.length || pv.drawn !== null)) bad = `${p} can move out of turn`;
          if (pv.legal.some((c) => !pv.hand.includes(c) || !canPlay(c, pv.top, pv.color, pv.pendingKind))) bad = `${p} may play a card that doesn't fit`;
        }
        // someone left on one card, uncalled: caught now and then
        if (v.open && r() < 0.4) t.g(pick(ids.filter((p) => p !== v.open)), "catch", { pid: v.open });
        const me = t.lv(v.turn!);
        if (me.hand.length === 2 && r() < 0.6) t.g(me.turn!, "call");
        if (me.legal.length && r() < 0.85) t.play(me.turn!, pick(me.legal), pick(colors));
        else if (me.drawn !== null) t.keep(me.turn!);
        else t.draw(me.turn!);
        if (t.lv("p0").open && r() < 0.5) t.g(t.lv("p0").open!, "call");
        moves++;
      }
      const end = t.lv("p0");
      if (end.phase !== "round") bad = bad || `${n} players: round ${round + 1} never ended (${end.phase})`;
      else rounds++;
    }
  }
  ok(!bad, bad || `${rounds} rounds, ${moves} moves`);
  ok(rounds === 18, `every round ends with someone out (${rounds} of 18)`);
  seed = s0;
});

// (last: the tests share one seeded random, and the ones before draw their numbers as before)
test("rogue: each power's use is an effect of its own, for its sound", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "rogue" });
  const s = t.eng.d.game!.s as { holders: Record<string, string>; wcUsed: boolean };
  s.holders = { buddy: "p2", camera: "p0", nose: "p1", wc: "p0", trouble: "p1" };
  const fxs = () => t.events.filter((e) => e.k === "fx").map((e) => (e as { fx: string; pid?: string }).fx + ":" + (e as { pid?: string }).pid);
  t.g("p0", "camera");
  ok(fxs().includes("camera:p0"), "the camera");
  t.advance(4000);
  t.g("p0", "moved", {});
  t.g("p1", "nose");
  ok(fxs().includes("nose:p1"), "the nose");
  t.advance(7000);
  t.g("p0", "wc");
  ok(fxs().includes("wc:p0") && t.view<Extract<GameView, { id: "rogue" }>>("p0").wcUsed, "the pass, used by its holder");
  const before = t.pens().length;
  t.g("p1", "trouble", { target: "p0" });
  ok(fxs().includes("trouble:p1") && t.pens().length === before + 1, "the troublemaker's call, and the penalty with it");
  t.act("p0", { a: "buddy", pen: t.pens().slice(-1)[0].id });
  ok(fxs().includes("buddy:p2") && t.pens().slice(-1)[0].who[0] === "p2", "the buddy's call, and the buddy's penalty");
  ok(ROGUE_RULES.filter((r) => r.kind === "hold").every((r) => r.power) && ROGUE_RULES.filter((r) => r.kind !== "hold").every((r) => !r.power), "every hold card names its power, no other card does");
});

test("rogue: the camera's judgement has a deadline, so a holder who walks away can't freeze the table", () => {
  const t = setup(4);
  t.act("p0", { a: "start", game: "rogue" });
  const s = t.eng.d.game!.s as { holders: Record<string, string> };
  s.holders.camera = "p2";
  const rv = () => t.view<Extract<GameView, { id: "rogue" }>>("p0");
  t.g("p2", "camera");
  t.advance(3600);
  const it = rv().interrupt;
  ok(it?.kind === "camera" && it.phase === "judge" && it.endsAt > clock + 15000, "after the freeze the holder gets a while to say who moved");
  t.g(rv().turn, "draw");
  ok(rv().card === null, "meanwhile nobody draws");
  const before = t.pens().length;
  t.advance(19000);
  ok(rv().interrupt?.kind === "camera", "still waiting with a second to go");
  t.advance(1500);
  ok(rv().interrupt === null && t.pens().length === before, "the deadline passes: nobody moved, no penalty");
  (t.eng.d.game!.s as { deck: number[] }).deck.push(8); // the nine of spades: a card that is done at once (not a 5, which would move the camera)
  t.g(rv().turn, "draw");
  ok(rv().card !== null, "and the table draws again");
  t.advance(1500);
  // an answer in time: the deadline is forgotten
  t.g(rv().drawer ?? rv().turn, "next");
  ok(rv().phase === "draw", "on to the next draw");
  (t.eng.d.game!.s as { used: Record<string, boolean> }).used = {}; // (a fresh 5, say: the camera goes once per card)
  t.g("p2", "camera");
  t.advance(3600);
  t.g("p2", "moved", { target: "p1" });
  ok(rv().interrupt === null && t.pens().slice(-1)[0].who[0] === "p1", "the holder names p1");
  t.advance(25000);
  ok(rv().interrupt === null && t.pens().slice(-1)[0].who[0] === "p1", "and the old deadline does nothing later");
  ok(rv().interrupt === null, "nothing left over");
});

test("rogue: the camera and the nose wait while a timed round is on", () => {
  const t = setup(4);
  t.act("p0", { a: "start", game: "rogue" });
  const s = t.eng.d.game!.s as { holders: Record<string, string>; deck: number[] };
  s.holders.camera = "p2";
  s.holders.nose = "p3";
  const rv = () => t.view<Extract<GameView, { id: "rogue" }>>("p0");
  s.deck.push(3); // the four of spades: grab the number
  t.g(rv().turn, "draw");
  ok(rv().phase === "grab", "a grab round is on");
  t.g("p2", "camera");
  t.g("p3", "nose");
  ok(rv().interrupt === null, "neither the camera nor the nose goes off during it");
  t.advance(16000 + PACE.quick.ready);
  ok(rv().phase === "done", "the round ends on its own clock");
  t.g("p2", "camera");
  ok(rv().interrupt?.kind === "camera", "now the camera works");
  t.advance(3600);
  t.g("p2", "moved", {});
  t.g("p3", "nose");
  ok(rv().interrupt?.kind === "nose", "and the nose");
});

test("rogue: the garden's judge can name the one who just finished, not only the one speaking", () => {
  const t = setup(4);
  t.act("p0", { a: "start", game: "rogue" });
  const s = t.eng.d.game!.s as { deck: number[] };
  const rv = () => t.view<Extract<GameView, { id: "rogue" }>>("p0");
  s.deck.push(2); // the three of spades
  const drawer = rv().turn;
  t.g(drawer, "draw");
  t.g(drawer, "garden", { kind: 0 });
  const first = rv().garden!.speaker;
  ok(rv().garden!.last === undefined, "nobody has finished yet");
  t.g(first, "said");
  const second = rv().garden!.speaker;
  ok(rv().garden!.last === first && second !== first, "the first speaker is remembered once the next one is up");
  const before = t.pens().length;
  t.g(drawer, "repeat", { who: "nobody" });
  ok(t.pens().length === before && rv().phase === "garden", "someone else can't be named");
  t.g(drawer, "repeat", { who: first });
  ok(t.pens().length === before + 1 && t.pens().slice(-1)[0].who[0] === first && rv().phase === "done", "the one who just finished takes the penalty");
  // without a name, as before: the one speaking
  t.g(rv().drawer ?? rv().turn, "next");
  s.deck.push(15); // the three of hearts
  const d2 = rv().turn;
  t.g(d2, "draw");
  t.g(d2, "garden", { kind: 1 });
  const sp = rv().garden!.speaker;
  t.g(d2, "repeat");
  ok(t.pens().slice(-1)[0].who[0] === sp, "no name given: the one speaking");
});

test("rogue: sevens never starts on a seven; a phone that is away sits out the grab and the nose", () => {
  const t = setup(4);
  t.act("p0", { a: "start", game: "rogue" });
  const s = t.eng.d.game!.s as { deck: number[]; holders: Record<string, string> };
  const rv = () => t.view<Extract<GameView, { id: "rogue" }>>("p0");
  s.deck.push(6); // the seven of spades
  const drawer = rv().turn;
  t.g(drawer, "draw");
  for (const n of [7, 14, 17]) {
    t.g(drawer, "sevens", { start: n });
    ok(rv().phase === "sevens-start", `can't start on ${n}`);
  }
  t.g(drawer, "sevens", { start: 16 });
  ok(rv().phase === "sevens" && rv().sevens!.n === 17, "16 starts, and 17 is next (a 过)");
  t.act("p0", { a: "end" });

  // the grab: p3's phone is away; the last one in the race is the last one here
  const u = setup(4);
  u.act("p0", { a: "start", game: "rogue" });
  const us = u.eng.d.game!.s as { deck: number[]; holders: Record<string, string> };
  const uv = () => u.view<Extract<GameView, { id: "rogue" }>>("p0");
  u.eng.setOnline("p3", false);
  u.eng.flush();
  us.deck.push(3); // the four of spades
  const d = uv().turn;
  u.g(d, "draw");
  const free = u.ids.filter((id) => id !== d && id !== "p3");
  const before = u.pens().length;
  u.advance(PACE.quick.ready);
  u.g(free[0], "grab", { n: 2 });
  u.advance(1000);
  const last = u.pens().slice(before)[0];
  ok(uv().phase === "done" && last && last.who.join() === free[1], `with p3 away the race is over once one of the two here has grabbed: the other is the last one, not p3 (${last?.who})`);
  u.g(uv().drawer ?? uv().turn, "next");
  // the nose: p3 away, the two here touch theirs: done, nobody missed
  us.holders.nose = d;
  u.g(d, "nose");
  for (const id of free) {
    u.g(id, "tap");
    clock += 80;
  }
  const n2 = u.pens().slice(-1)[0];
  ok(uv().interrupt === null && n2 && n2.who[0] === free[1] && n2.note?.zh === "摸鼻子：最慢", `the nose ends when everyone here has touched; the slowest of them pays (${n2?.who}, ${n2?.note?.zh})`);
  // p3 comes back: in the next race and the next nose as usual
  u.eng.setOnline("p3", true);
  u.eng.flush();
  (u.eng.d.game!.s as { used: Record<string, boolean> }).used = {}; // (a fresh 6, say: the nose goes once per card)
  u.g(d, "nose");
  u.g(free[0], "tap");
  u.g(free[1], "tap");
  ok(uv().interrupt?.kind === "nose", "with p3 back, the nose waits for p3");
  u.advance(6500);
  ok(u.pens().slice(-1)[0].who[0] === "p3" && u.pens().slice(-1)[0].note?.zh === "摸鼻子：没摸", "and p3 pays for not touching");
});

test("rogue: the camera and the nose go once per card; the next card of theirs is a new shot", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "rogue" });
  const s = t.eng.d.game!.s as { holders: Record<string, string>; deck: number[] };
  s.holders.camera = "p1";
  s.holders.nose = "p2";
  const rv = () => t.view<Extract<GameView, { id: "rogue" }>>("p0");
  t.g("p1", "camera");
  ok(rv().interrupt?.kind === "camera" && rv().used?.camera === true, "the camera goes, and that was its one go");
  t.advance(3600);
  t.g("p1", "moved", {});
  t.g("p1", "camera");
  ok(rv().interrupt === null, "not again");
  t.advance(120000);
  t.g("p1", "camera");
  ok(rv().interrupt === null, "not later either");
  t.g("p2", "nose");
  ok(rv().interrupt?.kind === "nose" && rv().used?.nose === true, "the nose has its own one go");
  t.advance(6500);
  t.g("p2", "nose");
  ok(rv().interrupt === null, "and it is spent too");
  // a new 5: a fresh shot for whoever draws it
  s.deck.push(4); // the five of spades
  const d = rv().turn;
  t.g(d, "draw");
  ok(rv().holders.camera === d && rv().used?.camera === undefined, "the card changes hands: a new shot");
  t.g(rv().drawer ?? d, "next");
  t.g(d, "camera");
  ok(rv().interrupt?.kind === "camera", "and the new holder takes it when they like");
  t.advance(3600);
  t.g(d, "moved", {});
  // the same player draws the 5 again: a new card, a new shot
  s.deck.push(17); // the five of hearts
  while (rv().turn !== d) {
    s.deck.push(8); // nines of spades until it is d's turn again
    t.g(rv().turn, "draw");
    t.g(rv().drawer ?? rv().turn, "next");
  }
  t.g(d, "draw");
  ok(rv().holders.camera === d && rv().used?.camera === undefined, "the same holder, a new 5: a new shot");
  t.g(rv().drawer ?? d, "next");
  t.g(d, "camera");
  ok(rv().interrupt?.kind === "camera", "and it goes");
  // the deck runs out: the powers go back in with it
  t.advance(3600);
  t.g(d, "moved", {});
  ok(rv().used?.camera === true, "spent again");
  s.deck.length = 0;
  t.g(rv().turn, "draw");
  ok(rv().reshuffled && rv().used?.camera === undefined, "a new deck: nothing used");
});

test("rogue: 牌谱和剩牌 (Steve, 11-26): the deck's log says who drew each card and who it landed on; the stock counts what is left of each rank; a power's penalty stays off the card's line but counts in the deck's tally; a new deck starts it all over", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "rogue" });
  const s = t.eng.d.game!.s as { holders: Record<string, string>; deck: number[] };
  const rv = () => t.view<Extract<GameView, { id: "rogue" }>>("p0");
  const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);
  const at = (rank: string) => ROGUE_RANKS.indexOf(rank as Rank);
  ok(sum(rv().stock!) === 52 && rv().stock!.every((n) => n === 4) && rv().log!.length === 0, "a full deck: four of each, nothing turned yet");
  // a nine: the drawer drinks, and the log says so
  s.deck.push(8); // the nine of spades
  const nines = rv().stock![at("9")];
  const d1 = rv().turn;
  t.g(d1, "draw");
  let line = rv().log![rv().log!.length - 1];
  ok(rv().log!.length === 1 && line.rank === "9" && line.suit === "spade" && line.by === d1 && line.hit.join() === d1, "the nine's line: drawn by d1, d1 drank");
  ok(rv().tally![d1] === 1 && Object.keys(rv().tally!).length === 1, "and the deck's tally has d1 once");
  ok(rv().stock![at("9")] === nines - 1 && sum(rv().stock!) === 52, "one nine fewer to come (the card up is out of the stock)");
  t.g(d1, "next");
  // an ace: the pick lands on the line once it is made
  s.deck.push(0); // the ace of spades
  const d2 = rv().turn;
  t.g(d2, "draw");
  line = rv().log![rv().log!.length - 1];
  ok(rv().log!.length === 2 && line.rank === "A" && line.by === d2 && line.hit.length === 0, "the ace's line waits for the pick");
  const target = t.ids.find((id) => id !== d2)!;
  t.g(d2, "pick", { target });
  ok(rv().log![1].hit.join() === target, "picked: on the line");
  // the trouble-maker's penalty lands during the ace: not on the ace's line
  s.holders.trouble = d2;
  const victim = t.ids.find((id) => id !== d2 && id !== target) ?? target;
  const before = t.pens().length;
  t.g(d2, "trouble", { target: victim });
  ok(t.pens().length === before + 1 && rv().log![1].hit.join() === target, "the power's penalty was given, but the card's line is the card's own");
  ok(rv().tally![victim] === (victim === target ? 2 : 1) && rv().tally![target]! >= 1, "the tally counts the power's penalty too");
  t.g(d2, "next");
  // a seven's round: the one who slips is on the seven's line
  s.deck.push(6); // the seven of spades
  const d3 = rv().turn;
  t.g(d3, "draw");
  t.g(d3, "sevens", { start: 5 });
  const speaker = rv().sevens!.speaker;
  t.g(speaker, "say", { pass: true }); // 6 is not a seven: wrong
  ok(rv().log![2].rank === "7" && rv().log![2].hit.join() === speaker, "the sevens' loser is on the seven's line");
  t.g(d3, "next");
  // the deck runs out: a new deck, a new log, a full stock again
  s.deck.length = 0;
  const d4 = rv().turn;
  t.g(d4, "draw");
  ok(rv().reshuffled && rv().log!.length === 1 && rv().log![0].by === d4, "a new deck's log starts with its first card");
  ok(Object.keys(rv().tally!).length <= 1 && Object.values(rv().tally!).every((n) => n === 1), "and a new tally (at most the first card's own penalty)");
  ok(sum(rv().stock!) === 51, "and the stock is a full deck less the card up");
  ok(rv().deck === 2, "the night's second deck");
});

test("rogue: the next player draws straight on; the host moves people to where they sit; a new deck is shuffled first, and last deck's king wears the crown (Dec 22)", () => {
  const t = setup(4);
  t.act("p0", { a: "start", game: "rogue" });
  const s = t.eng.d.game!.s as { deck: number[]; phase: string; tally: Record<string, number> };
  const rv = () => t.view<Extract<GameView, { id: "rogue" }>>("p0");
  const last = () => t.pens().slice(-1)[0];
  ok(rv().order!.join() === "p0,p1,p2,p3", "they sit as they joined");
  t.g("p1", "seat", { a: "p1", b: "p3" });
  ok(rv().order!.join() === "p0,p1,p2,p3", "a guest moves nobody");
  t.g("p0", "seat", { a: "p1", b: "p3" });
  t.g("p0", "seat", { a: "p0", b: "p9" });
  ok(rv().order!.join() === "p0,p3,p2,p1" && rv().turn === "p0", `the host has p1 and p3 change places (${rv().order})`);
  t.g("p0", "seat", { a: "p0", b: "p2" });
  ok(rv().order!.join() === "p2,p3,p0,p1" && rv().turn === "p2", "whoever sits first draws first");
  // the right-hand card goes to whoever sits there now, not to whoever joined next
  s.deck.push(11); // the queen of spades: right
  t.g("p2", "draw");
  t.advance(PACE.quick.told - 200);
  const waited = t.pens().length;
  t.advance(300);
  ok(waited === 0 && last()?.who.join() === "p3", `the queen lands on the right-hand neighbour, once the table has read the card (${last()?.who})`);
  t.g("p0", "seat", { a: "p0", b: "p3" });
  ok(rv().order!.join() === "p2,p3,p0,p1", "no moving once a card is out");
  // done: the next player just draws; anyone else can't
  s.deck.push(10); // the jack of spades: left
  t.g("p1", "draw");
  ok(rv().phase === "done" && rv().drawer === "p2", "somebody further round can't draw yet");
  t.g("p3", "draw");
  ok(rv().drawer === "p3" && rv().card?.rank === "J", "the next player's draw moves the turn on by itself: nobody has to press anything first");
  t.advance(PACE.quick.told + 100);
  // the deck runs out: whoever it landed on most has the crown for the next
  s.deck.length = 0;
  s.tally = { p1: 4, p2: 1, p3: 4 };
  s.phase = "draw";
  const up = rv().turn;
  const other = t.ids.find((id) => id !== up && id !== "p0")!;
  t.g(other, "shuffle");
  ok(rv().deck === 1, "whoever isn't next can't shuffle");
  t.g(up, "shuffle");
  ok(rv().deck === 2 && rv().kings!.join() === "p1,p3", `two kings this time (${rv().kings})`);
  ok(rv().card === null && rv().left === 52 && rv().log!.length === 0 && rv().turn === up && rv().phase === "draw", "a full deck on the table, its first card for whoever was next");
  t.g(up, "shuffle");
  ok(rv().deck === 2, "a second tap shuffles nothing");
  // people may move again before its first card, and the turn stays with its person
  const [a, b] = [up, rv().order![(rv().order!.indexOf(up) + 2) % 4]];
  t.g("p0", "seat", { a, b });
  ok(rv().turn === up && rv().order!.indexOf(up) !== -1, `moved, and still ${up}'s turn`);
  s.deck.push(8); // the nine of spades
  t.g(up, "draw");
  ok(rv().drawer === up && rv().left === 52 && rv().log!.length === 1, "and they pull the first card");
  t.advance(PACE.quick.told + 100);
  // straight from the last card: the next player shuffles, and the turn has moved on to them
  s.deck.length = 0;
  const next = rv().order![(rv().order!.indexOf(up) + 1) % 4];
  t.g(next, "shuffle");
  ok(rv().deck === 3 && rv().turn === next && rv().drawer === null, "off a finished card, the next player's shuffle moves the turn on");
});

test("rogue: phones asleep are passed over the same way for turns, neighbours and what every screen says (Steve, 01-01: 左边右边都很不明确)", () => {
  for (const moved of [false, true]) {
    const t = setup(6);
    t.act("p0", { a: "start", game: "rogue" });
    const s = t.eng.d.game!.s as { deck: number[] };
    const rv = () => t.view<Extract<GameView, { id: "rogue" }>>("p0");
    // (the host having moved somebody used to change the rule)
    if (moved) {
      t.g("p0", "seat", { a: "p1", b: "p2" });
      t.g("p0", "seat", { a: "p1", b: "p2" });
    }
    const how = moved ? "after the host has moved people" : "as they joined";
    ok(rv().order!.join() === "p0,p1,p2,p3,p4,p5" && rv().next === "p0", `everyone is here (${how})`);
    for (const id of ["p1", "p2", "p5"]) t.eng.setOnline(id, false);
    t.eng.flush();
    s.deck.push(11); // the queen of spades: whoever comes after
    t.g("p0", "draw");
    ok(rv().log![0].hit.join() === "p3", `the queen passes over p1 and p2, who are asleep (${rv().log![0].hit}, ${how})`);
    ok(rv().next === "p3", `and every screen hears that p3 is next (${rv().next}, ${how})`);
    t.advance(PACE.slow.told + 100);
    ok(t.pens().slice(-1)[0].who.join() === "p3", "the stamp is for whoever the card said");
    s.deck.push(10); // the jack of spades: whoever came before
    t.g("p3", "draw");
    ok(rv().drawer === "p3" && rv().log![1].hit.join() === "p0", `p3 draws without the host's help, and the jack finds p0 (${rv().drawer}, ${rv().log![1].hit}, ${how})`);
    t.advance(PACE.slow.told + 100);
    // one of them wakes up: they are next again
    t.eng.setOnline("p5", true);
    t.eng.flush();
    s.deck.push(8);
    t.g("p4", "draw");
    ok(rv().next === "p5", `whoever wakes up is back in the round (${rv().next}, ${how})`);
  }
});
test("rogue: 慢慢来 (Steve, 01-01: 人多之后玩起来就很混乱，节奏有点快): from six people on, nobody draws until whoever a card landed on has drunk", () => {
  const rv = (t: ReturnType<typeof setup>) => t.view<Extract<GameView, { id: "rogue" }>>("p0");
  const few = setup(MANY - 1);
  few.act("p0", { a: "start", game: "rogue" });
  (few.eng.d.game!.s as { deck: number[] }).deck.push(8);
  few.g("p0", "draw");
  ok(!rv(few).slow && !rv(few).rest, "a small table goes as it always did");
  const t = setup(MANY);
  t.act("p0", { a: "start", game: "rogue" });
  const s = t.eng.d.game!.s as { deck: number[]; holders: Record<string, string>; phase: string };
  ok(rv(t).slow === true && !rv(t).rest, "a big one takes its time by itself");
  s.deck.push(11); // the queen of spades: p1, the next one
  t.g("p0", "draw");
  const told = clock + PACE.slow.told;
  ok(rv(t).rest?.who.join() === "p1" && rv(t).rest?.from === told && rv(t).rest?.until === told + REST_MS.sip, `the table waits for p1, from their stamp on (${JSON.stringify(rv(t).rest)})`);
  s.holders = { camera: "p3" };
  t.g("p3", "camera");
  ok(rv(t).interrupt === null, "nobody calls the camera in the middle of it");
  t.advance(PACE.slow.told + 50);
  const pen = t.pens().slice(-1)[0];
  ok(pen.who.join() === "p1" && pen.note?.zh === "HOST 的下家".replace("HOST", "Host"), `the stamp says why it is theirs (${pen.note?.zh})`);
  t.act("p1", { a: "drank", pen: pen.id });
  ok(!rv(t).rest && rv(t).next === "p1", "they have drunk: the table goes on at once");
  // whoever never says so is waited for only so long
  s.deck.push(8);
  t.g("p1", "draw");
  t.advance(PACE.slow.told + REST_MS.sip - 100);
  ok(rv(t).rest?.who.join() === "p1", "still waiting");
  t.advance(200);
  ok(!rv(t).rest, "and no longer");
  // the one they never said so about, said at last while the table waits for their next: that one is still to drink
  const late = t.pens().slice(-1)[0];
  s.deck.push(10); // the jack of spades: p2 draws it, and p1 came before
  t.g("p2", "draw");
  t.act("p1", { a: "drank", pen: late.id });
  ok(rv(t).rest?.who.join() === "p1", "an older one drunk at last: the table still waits for the one on this card");
  t.advance(PACE.slow.told + 50);
  t.act("p1", { a: "drank", pen: t.pens().slice(-1)[0].id });
  ok(!rv(t).rest, "and goes on once that is down too");
  // a page that draws before the last card's penalty has landed: it lands first, not over the new card
  s.deck.push(8, 8);
  t.g("p3", "draw");
  const before = t.pens().length;
  t.g("p4", "draw");
  ok(t.pens().length === before + 1 && t.pens().slice(-1)[0].who.join() === "p3", `p3's lands as p4 draws (${t.pens().slice(before).map((p) => p.who)})`);
  t.advance(PACE.slow.told + 50);
  ok(t.pens().length === before + 2 && t.pens().slice(-1)[0].who.join() === "p4", "and once only");
  t.advance(REST_MS.sip + 100);
  s.holders = { camera: "p3" };
  t.g("p0", "skip", { at: `done:${rv(t).turn}` });
  for (let k = 0; k < MANY && rv(t).next !== "p2"; k++) {
    t.g("p0", "next");
    t.g("p0", "skip");
  }
  ok(rv(t).next === "p2" && !rv(t).rest, `p2 again (${rv(t).next})`);
  // both neighbours: each of them counts; the next player may go on all the same, a bystander may not say so
  t.g("p0", "house", { rank: "8", id: "sides" });
  s.deck.push(7);
  t.g("p2", "draw");
  t.advance(PACE.slow.told + 50);
  ok([...(rv(t).rest?.who ?? [])].sort().join() === "p1,p3", `both of them (${rv(t).rest?.who})`);
  t.act("p1", { a: "drank", pen: t.pens().slice(-1)[0].id });
  ok(rv(t).rest?.who.join() === "p3", "one down");
  t.g("p5", "enough");
  ok(rv(t).rest?.who.join() === "p3", "somebody looking on can't hurry them");
  t.g("p3", "enough", { me: true });
  ok(!rv(t).rest, "I'll do it later, says p3, and nobody waits for that");
  s.deck.push(8);
  t.g("p3", "draw");
  t.advance(PACE.slow.told + 50);
  t.g("p4", "enough");
  ok(!rv(t).rest, "whoever is next may go ahead");
  // an older page just draws
  s.deck.push(8, 8);
  t.g("p4", "draw");
  t.advance(PACE.slow.told + 50);
  t.g("p5", "draw");
  ok(rv(t).drawer === "p5" && rv(t).rest?.who.join() === "p5", "a draw is always a draw");
  t.advance(PACE.slow.told + REST_MS.sip + 100);
  t.g("p3", "camera");
  ok(rv(t).interrupt?.kind === "camera", "between two cards the camera may stop the table");
  t.advance(ROGUE_MS.freeze + 50);
  t.g("p3", "moved", { target: "p5" });
  ok(rv(t).rest?.who.join() === "p5", "and whoever moved is waited for too");
  t.g("p1", "pace", { slow: false });
  ok(rv(t).slow === true, "a guest doesn't set the pace");
  t.g("p0", "pace", { slow: false });
  ok(rv(t).slow === false && !rv(t).rest, "the host does, and the waiting is over");
  few.g("p0", "pace", { slow: true });
  ok(rv(few).slow === true, "a small table may take its time as well");
});

/** 报数: they say so one after another, from whoever did last. */
const counts = (t: ReturnType<typeof setup>, who: string[]) => {
  for (const id of who) t.act(id, { a: "here", after: t.eng.view("p0").line?.at(-1) ?? "" });
};
const round = (t: ReturnType<typeof setup>) => t.eng.view("p0").seats.map((x) => x.id).join();

test("room: 报数 (Jan 1): everybody says so in turn, each on the right of the one before, and the table sits as the room does", () => {
  const t = setup(6);
  const rv = () => t.eng.view("p0");
  t.act("p2", { a: "line" });
  ok(!rv().line, "a guest doesn't start it");
  t.act("p0", { a: "line" });
  ok(rv().line?.join() === "p0", "the host is number one");
  t.act("p3", { a: "here", after: "p0" });
  t.act("p1", { a: "here", after: "p0" });
  ok(rv().line?.join() === "p0,p3", `two at once: only the first of them sits beside the host (${rv().line})`);
  t.act("p1", { a: "here", after: "p3" });
  t.act("p3", { a: "oops" });
  ok(rv().line?.join() === "p0,p3,p1", "only the last one takes it back");
  t.act("p1", { a: "oops" });
  ok(rv().line?.join() === "p0,p3", "like this");
  t.act("p4", { a: "here", after: "p3", who: "p2" });
  ok(rv().line?.join() === "p0,p3,p4", "a guest speaks for nobody else");
  // p2's phone is away: the host says where they are. p5's is too, and nobody says anything
  for (const id of ["p2", "p5"]) t.eng.setOnline(id, false);
  t.eng.flush();
  t.act("p0", { a: "here", after: "p4", who: "p2" });
  ok(rv().line?.join() === "p0,p3,p4,p2" && !rv().placed, "the host may");
  const heard = t.events.length;
  counts(t, ["p1"]);
  ok(!rv().line && rv().placed === true && round(t) === "p0,p1,p2,p4,p3,p5", `everyone who is here is seated, the way a clock goes, and whoever isn't comes after them (${round(t)})`);
  ok(t.events.slice(heard).some((e) => e.k === "seated"), "and every screen hears so");
  // p5 is back, and is asked; so is somebody new; nobody else is
  t.eng.setOnline("p5", true);
  t.eng.flush();
  ok(!rv().placed && rv().late?.join() === "p5", "p5 is back: where are they?");
  t.act("p1", { a: "beside", of: "p3" });
  ok(round(t) === "p0,p1,p2,p4,p3,p5", "whoever is seated stays where they are");
  t.act("p5", { a: "beside", of: "p4" });
  ok(rv().placed === true && !rv().late && round(t) === "p0,p1,p2,p5,p4,p3", `p4 is on p5's left, so comes after them as a clock goes (${round(t)})`);
  ok(t.eng.hello("p6", "P6", false) === null, "somebody new");
  t.eng.flush();
  t.act("p6", { a: "beside", of: "p0" });
  ok(rv().placed === true && round(t) === "p0,p1,p2,p5,p4,p3,p6", `before the first is after the last: the first stays the first (${round(t)})`);
  ok(t.eng.hello("p7", "P7", false) === null, "and another");
  t.eng.flush();
  ok(rv().late?.join() === "p7" && !rv().placed, "asked too");
  t.act("p7", { a: "beside" });
  ok(rv().placed === true && !rv().late && round(t).endsWith("p6,p7"), "can't say: nobody asks them again");
  // called off; nobody presses for a good while; the host leaves it at that; one alone says nothing
  t.act("p0", { a: "line" });
  t.act("p0", { a: "line", on: false });
  ok(!rv().line && rv().placed === true && round(t) === "p0,p1,p2,p5,p4,p3,p6,p7", "called off, and nobody has moved");
  t.act("p0", { a: "line" });
  counts(t, ["p7"]);
  t.advance(80_000);
  ok(!rv().line && round(t) === "p0,p1,p2,p5,p4,p3,p6,p7", "the host has wandered off: no phone waits for ever");
  t.act("p0", { a: "line" });
  t.act("p0", { a: "seated" });
  ok(!rv().line && rv().placed === true, "only the host has: nothing has been said");
  t.act("p0", { a: "line" });
  counts(t, ["p7", "p2"]);
  t.act("p0", { a: "seated" });
  ok(round(t).startsWith("p0,p2,p7,") && rv().late?.length === 5 && !rv().placed, `that will do: the others are asked on their own phones (${round(t)}; ${rv().late})`);
  // somebody goes in the middle of it, and it was them the others were waiting for
  t.act("p0", { a: "line" });
  counts(t, ["p1", "p2", "p3", "p4", "p5", "p6"]);
  t.act("p3", { a: "leave" });
  ok(rv().line?.join() === "p0,p1,p2,p4,p5,p6", "whoever leaves is out of it");
  t.act("p7", { a: "leave" });
  ok(!rv().line && rv().placed === true && round(t) === "p0,p6,p5,p4,p2,p1", `and the last one who hadn't has gone: that was it (${round(t)})`);
  // a screen that only looks on isn't in it, and a host who does may still run it
  t.act("p0", { a: "watch", on: true });
  t.act("p0", { a: "line" });
  ok(rv().line?.length === 0, "the host only looks on: whoever they tap is the first");
  for (const who of ["p4", "p6", "p1"]) t.act("p0", { a: "here", after: rv().line?.at(-1) ?? "", who });
  t.act("p0", { a: "here", after: "p1", who: "p0" });
  ok(rv().line?.join() === "p4,p6,p1", "they aren't counted themselves");
  counts(t, ["p2", "p5"]);
  ok(rv().placed === true && round(t) === "p4,p5,p2,p1,p6,p0", `the five who play are seated (${round(t)})`);
  t.act("p0", { a: "watch", on: false });
  ok(rv().late?.join() === "p0" && !rv().placed, "and the host is asked, once they play again");
  // a game begins: whoever was counting isn't any more; and under a game that isn't ready for it, nobody does
  t.act("p0", { a: "line" });
  t.act("p0", { a: "start", game: "undercover" });
  ok(!rv().line && !rv().late, "a game is on: nobody counts, and nobody is asked");
  t.act("p0", { a: "line" });
  ok(!rv().line, "not in the middle of it");
});

test("room: the seats counted off are the order every game that goes round goes round in; 真心话大冒险 may count off between two spins (Jan 1)", () => {
  const t = setup(5);
  t.act("p0", { a: "line" });
  counts(t, ["p3", "p1", "p4", "p2"]);
  ok(round(t) === "p0,p2,p4,p1,p3", `as a clock goes (${round(t)})`);
  t.act("p0", { a: "start", game: "prompts" });
  const pv = () => t.view<Extract<GameView, { id: "prompts" }>>("p0");
  ok(pv().next === "p2", `我从来没有: the next one to read is the host's neighbour (${pv().next})`);
  t.act("p0", { a: "end" });
  t.act("p0", { a: "start", game: "truth" });
  ok(t.eng.view("p0").placed === true, "the bottle points at the real person from the first spin");
  t.act("p0", { a: "line" });
  ok(t.eng.view("p0").line?.join() === "p0", "somebody has moved: between two spins they count off again");
  counts(t, ["p1", "p2", "p3", "p4"]);
  ok(round(t) === "p0,p4,p3,p2,p1" && t.eng.view("p0").placed === true, `and sit anew (${round(t)})`);
  t.act("p0", { a: "line" });
  t.act("p0", { a: "spin", scope: "truth", index: 2, delta: 1800, duration: 3 });
  ok(!t.eng.view("p0").line, "a spin ends it: nobody changes seats under a bottle on its way");
  t.act("p0", { a: "line" });
  ok(!t.eng.view("p0").line, "nor starts to");
});

test("rogue: a table that has counted off goes round to the right, as it counted, and the jack and the queen find the people beside you (Jan 1)", () => {
  const t = setup(5);
  t.act("p0", { a: "start", game: "rogue" });
  const s = t.eng.d.game!.s as { deck: number[] };
  const rv = () => t.view<Extract<GameView, { id: "rogue" }>>("p0");
  const line = () => t.eng.view("p0").line;
  t.act("p0", { a: "line" });
  counts(t, ["p3", "p4", "p2", "p1"]);
  ok(!line() && rv().order!.join() === "p0,p3,p4,p2,p1" && rv().turn === "p0", `in the order they said so (${rv().order})`);
  ok(round(t) === "p0,p1,p2,p4,p3" && t.eng.view("p0").placed === true, `the room keeps it the way a clock goes (${round(t)})`);
  s.deck.push(10); // the jack: whoever came before, who sits on the left
  t.g("p0", "draw");
  ok(rv().log![0].hit.join() === "p1", "the jack finds whoever sits on the host's left");
  // the next game of it, and a table another game has seated: the same seats
  t.act("p0", { a: "end" });
  t.act("p0", { a: "start", game: "rogue" });
  ok(rv().order!.join() === "p0,p3,p4,p2,p1", `nobody has to count again (${rv().order})`);
  t.act("p0", { a: "end" });
  t.act("p0", { a: "sit", order: ["p0", "p1", "p2", "p3", "p4"] });
  t.act("p0", { a: "start", game: "rogue" });
  ok(rv().order!.join() === "p0,p4,p3,p2,p1", "seated in Truth or Dare, where the next one is on the left: the same people beside each other here");
  // half of it is enough; whoever hasn't said is at the end until they have
  t.act("p0", { a: "line" });
  counts(t, ["p3"]);
  t.act("p0", { a: "seated" });
  ok(rv().order!.slice(0, 2).join() === "p0,p3" && rv().order!.length === 5, `that will do, says the host (${rv().order})`);
  // a page that knows nothing of it draws, and that is that
  t.act("p0", { a: "line" });
  t.g("p0", "draw");
  ok(!line() && rv().drawer === "p0", "a card ends it");
  t.act("p0", { a: "line" });
  ok(!!line() === (rv().phase === "done" && !rv().rest), "and nobody counts off while it is up and asks for something");
});

test("rogue: somebody who comes late to a seated table says who is on their left, and draws after them; the table can count off again in the middle of a deck (Jan 1)", () => {
  const t = setup(4);
  const rv = () => t.view<Extract<GameView, { id: "rogue" }>>("p0");
  const comes = (id: string) => (ok(t.eng.hello(id, id.toUpperCase(), false) === null, `${id} comes`), t.eng.flush());
  const room = () => t.eng.view("p0");
  t.act("p0", { a: "start", game: "rogue" });
  comes("p4");
  ok(!room().late, "a table that never counted asks nobody");
  t.act("p0", { a: "line" });
  counts(t, ["p2", "p1", "p4", "p3"]);
  ok(rv().order!.join() === "p0,p2,p1,p4,p3" && room().placed === true && !room().late, `seated (${rv().order})`);
  t.g("p0", "draw");
  comes("p5");
  comes("p6");
  ok(rv().order!.join() === "p0,p2,p1,p4,p3,p5,p6" && room().late!.join() === "p5,p6" && !room().placed, "two come while a card is up: at the end, until they say");
  t.act("p5", { a: "beside", of: "p2" });
  ok(rv().order!.join() === "p0,p2,p5,p1,p4,p3,p6" && room().late!.join() === "p6" && !room().placed, `p2 is on p5's left: p5 draws right after them (${rv().order})`);
  ok(room().seats.length === 7, "and nobody has lost their seat in the room");
  t.act("p6", { a: "beside" });
  ok(!room().late && room().placed === true && rv().order!.join() === "p0,p6,p2,p5,p1,p4,p3", `p6 doesn't know: between the first and the last, and not asked again (${rv().order})`);
  // everybody has moved: they count off again between two cards, and the turn stays with whoever had it
  t.g("p0", "skip");
  t.g("p0", "next");
  ok(rv().turn === "p6", "p6 is next");
  t.act("p0", { a: "line" });
  counts(t, ["p6", "p5", "p4", "p3", "p2", "p1"]);
  ok(rv().order!.join() === "p0,p6,p5,p4,p3,p2,p1" && rv().turn === "p6" && rv().left === 51, `seated anew, and it is still p6's turn (${rv().order}, ${rv().turn})`);
});
test("rogue: 快局 (Dec 22): before a deck's first card the host has the table play with half of it, two of every rank; the next deck is dealt the same, and the king's cup is poured once and drunk once", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "rogue" });
  const s = t.eng.d.game!.s as { deck: number[] };
  const rv = () => t.view<Extract<GameView, { id: "rogue" }>>("p0");
  ok(rv().quick === false && rv().left === 52, "a whole deck, unless somebody says");
  t.g("p1", "quick", { on: true });
  ok(!rv().quick && rv().left === 52, "a guest can't halve it");
  t.g("p0", "quick", { on: true });
  ok(rv().quick === true && rv().left === 26 && rv().stock!.every((n) => n === 2) && new Set(s.deck).size === 26, "half a deck: two of every rank, no card twice");
  t.g("p0", "quick", { on: false });
  ok(!rv().quick && rv().left === 52 && rv().stock!.every((n) => n === 4), "and the whole of it again");
  t.g("p0", "quick", { on: true });
  t.g("p0", "house", { rank: "K", id: "cup" });
  /** Everything left in the deck, card by card; the host ends what needs somebody. */
  const through = () => {
    let kings = 0;
    while (rv().left) {
      const by = rv().phase === "done" ? rv().order![(rv().order!.indexOf(rv().drawer!) + 1) % 3] : rv().turn;
      t.g(by, "draw");
      if (rv().card?.rank === "K") {
        const n = t.pens().length;
        t.advance(PACE.quick.told + 100);
        kings += 1;
        if (kings === 1) ok(rv().cup === 1 && t.pens().length === n, "the first king pours, and nobody drinks");
        else ok(t.pens().slice(-1)[0].kind === "full" && t.pens().slice(-1)[0].who.join() === by && t.pens().slice(-1)[0].note?.zh === "国王杯：整杯喝掉", "the second drinks the whole cup");
      }
      t.advance(PACE.quick.told + 100);
      for (let k = 0; k < 4 && rv().phase !== "done"; k++) t.g("p0", "skip", { at: `${rv().phase}:${rv().turn}` });
      if (rv().log!.length === 1) {
        t.g("p0", "quick", { on: false });
        ok(rv().quick === true && rv().left === 25, "once a card has been turned, this deck stays as it is");
      }
    }
    return kings;
  };
  ok(through() === 2 && rv().log!.length === 26, "26 cards, two kings");
  t.g(rv().order![(rv().order!.indexOf(rv().drawer!) + 1) % 3], "shuffle");
  ok(rv().deck === 2 && rv().quick === true && rv().left === 26 && rv().cup === 0, "the next deck is half of one too");
  t.g("p0", "quick", { on: false });
  ok(rv().left === 52 && rv().deck === 2 && rv().house?.K === "cup", "unless the host wants a long one: everything else stays");
});
test("rogue: 国王杯 (Dec 22): every king pours into the cup, and the deck's last one pays for it: the whole cup, or the table's own penalty as often as it was saved up", () => {
  const t = setup(3);
  t.act("p0", { a: "start", game: "rogue" });
  const s = t.eng.d.game!.s as { deck: number[]; cup?: number };
  const rv = () => t.view<Extract<GameView, { id: "rogue" }>>("p0");
  const last = () => t.pens().slice(-1)[0];
  const kings = [12, 25, 38, 51];
  /** The next card is `c`, whoever is up; what it lands on has landed. */
  const deal = (c: number) => {
    s.deck = [...s.deck.filter((x) => x !== c), c];
    const by = rv().phase === "done" ? rv().order![(rv().order!.indexOf(rv().drawer!) + 1) % 3] : rv().turn;
    t.g(by, "draw");
    t.advance(PACE.quick.told + 100);
    return by;
  };
  // nothing chosen: a king is a king
  ok(rv().cup === 0, "no cup on the table");
  const first = deal(kings[0]);
  ok(last()?.who.join() === first && last().kind === "full" && last().note?.zh === "国王" && rv().cup === 0, "a king finishes their own drink, as ever");
  t.g("p1", "house", { rank: "K", id: "cup" });
  ok(!rv().house?.K, "a guest can't put the cup out");
  t.g("p0", "shuffle"); // (cards left: nothing)
  t.g("p0", "house", { rank: "K", id: "cup" });
  ok(rv().house?.K === "cup" && rv().cup === 0, "the host puts the cup out, empty");
  // two kings pour; nobody pays; the other cards go on as usual
  let n = t.pens().length;
  deal(kings[1]);
  ok(rv().phase === "done" && rv().cup === 1 && t.pens().length === n, "a king pours: nobody drinks");
  ok(rv().log!.slice(-1)[0].rank === "K" && rv().log!.slice(-1)[0].hit.length === 0, "and the log says so");
  deal(8); // the nine of spades
  ok(rv().cup === 1, "what is in the cup stays in it");
  deal(kings[2]);
  ok(rv().cup === 2 && t.pens().length === n + 1, "the next one pours too");
  // the last one drinks it
  const by = deal(kings[3]);
  ok(last().who.join() === by && last().kind === "full" && last().times === undefined && last().note?.zh === "国王杯：整杯喝掉", `the last king drinks the whole cup (${JSON.stringify(last())})`);
  ok(rv().cup === 2 && rv().log!.slice(-1)[0].hit.join() === by, "it is in the cup for as long as the card is up");
  const seen = (up: boolean) => cupNow(rv().cup!, rv().stock![12], up);
  ok(seen(true).holds === 2 && !seen(true).drunk && seen(false).holds === 0 && seen(false).drunk, "full until the card has gone by, then drunk to the last drop");
  deal(21); // the nine of hearts
  ok(seen(false).drunk, "and it stays that way for the rest of the deck");
  // the deck runs out in the middle of a cup: the next one starts empty
  s.cup = 2;
  s.deck = [kings[0]];
  s.deck.length = 0;
  t.g(rv().order![(rv().order!.indexOf(rv().drawer!) + 1) % 3], "shuffle");
  ok(rv().deck === 2 && rv().cup === 0, "a new deck, an empty cup");
  deal(kings[0]);
  ok(rv().cup === 1 && cupNow(1, 3, true).holds === 0 && cupNow(1, 3, false).holds === 1, "its first king pours: on the table, once the card has been read");
  // changing the way empties it, there and back
  t.g("p0", "house", { rank: "K", id: "king" });
  ok(!rv().house?.K && rv().cup === 0, "back to the classic king: the cup is taken away");
  t.g("p0", "house", { rank: "K", id: "cup" });
  ok(rv().cup === 0, "and put out again it is empty");
  // (put out so late that nobody has poured: the last king is a king like any other)
  s.deck = s.deck.filter((c) => !kings.includes(c));
  n = t.pens().length;
  const late = deal(kings[3]);
  ok(t.pens().length === n + 1 && last().who.join() === late && last().kind === "full" && last().times === undefined && last().note?.zh === "国王杯", "nothing in it: the last king finishes their own drink");

  // a penalty of the table's own: one saved up with every king, and the last one does them all
  const c = setup(3);
  c.act("p0", { a: "penalty", text: "做 10 个俯卧撑" });
  c.act("p0", { a: "start", game: "rogue" });
  const cs = c.eng.d.game!.s as { deck: number[] };
  const cv = () => c.view<Extract<GameView, { id: "rogue" }>>("p0");
  c.g("p0", "house", { rank: "K", id: "cup" });
  let who = "";
  for (const k of kings) {
    ok(c.pens().length === 0, "nobody has paid yet");
    cs.deck = [...cs.deck.filter((x) => x !== k), k];
    who = cv().turn;
    c.g(who, "draw");
    c.advance(PACE.quick.told + 100);
    if (k !== kings[3]) c.g(who, "next");
  }
  const paid = c.pens();
  ok(paid.length === 1 && paid[0].who.join() === who && paid[0].times === 3, `the last king does it three times (${JSON.stringify(paid)})`);
  ok(cv().tally![who] === 3, "and the deck's tally counts all three");
});

test("rogue: 每张牌可换玩法 (Steve, 11-26): the host picks a rank's way; the card then plays that way (everyone, both sides, a judged round, the 10's cousins); the card up waits; a held power goes back when its rank changes; the classic choice clears the entry", () => {
  const t = setup(4);
  t.act("p0", { a: "start", game: "rogue" });
  const s = t.eng.d.game!.s as { holders: Record<string, string>; deck: number[]; phase: string };
  const rv = () => t.view<Extract<GameView, { id: "rogue" }>>("p0");
  const last = () => t.pens()[t.pens().length - 1];
  // a guest can't; the host can; an unknown way is ignored
  t.g("p1", "house", { rank: "A", id: "waterfall" });
  ok(!rv().house?.A, "a guest's choice changes nothing");
  t.g("p0", "house", { rank: "A", id: "tsunami" });
  ok(!rv().house?.A, "nor does a way that doesn't exist");
  t.g("p0", "house", { rank: "A", id: "waterfall" });
  ok(rv().house?.A === "waterfall", "the host picks the waterfall for aces");
  // the ace: everyone drinks, on the card's line and in the tally
  s.deck.push(0);
  let d = rv().turn;
  const before = t.pens().length;
  t.g(d, "draw");
  t.advance(PACE.quick.told + 100); // (the card's own penalty lands once the card has turned over)
  ok(rv().phase === "done" && t.pens().length === before + 1 && last().kind === "everyone" && last().who.length === 4, "an ace is a waterfall: everyone, at once");
  ok(rv().log![rv().log!.length - 1].hit.length === 4 && t.ids.every((id) => rv().tally![id] === 1), "everyone on the ace's line and in the tally");
  t.g(d, "next");
  // 8 as both sides
  t.g("p0", "house", { rank: "8", id: "sides" });
  s.deck.push(7);
  d = rv().turn;
  t.g(d, "draw");
  t.advance(PACE.quick.told + 100);
  ok(last().who.length === 2 && !last().who.includes(d) && rv().holders.wc === undefined, "an 8 hits both neighbours and hands out no pass");
  t.g(d, "next");
  // 9 as a judged round: the drawer names the loser, or nobody
  t.g("p0", "house", { rank: "9", id: "rhyme" });
  s.deck.push(8);
  d = rv().turn;
  t.g(d, "draw");
  ok(rv().phase === "judge", "a rhyme round waits for the drawer's verdict");
  const loser = t.ids.find((id) => id !== d && id !== "p0")!; // (a guest: the host may judge too)
  const n = t.pens().length;
  t.g(loser, "judge", { target: d });
  ok(rv().phase === "judge" && t.pens().length === n, "only the drawer (or the host) judges");
  t.g(d, "judge", { target: loser });
  ok(rv().phase === "done" && last().who.join() === loser && last().note?.zh === "押韵", "the loser drinks under the round's name");
  t.g(d, "next");
  s.deck.push(21); // the nine of hearts
  d = rv().turn;
  t.g(d, "draw");
  const m = t.pens().length;
  t.g(d, "judge", {});
  ok(rv().phase === "done" && t.pens().length === m, "nobody lost: no penalty");
  t.g(d, "next");
  // the 10 as the question master: the same held card, its own line
  t.g("p0", "house", { rank: "10", id: "question" });
  s.deck.push(9);
  d = rv().turn;
  t.g(d, "draw");
  ok(rv().holders.trouble === d, "the question master is held like the troublemaker");
  t.g(d, "next");
  const victim = t.ids.find((id) => id !== d)!;
  t.g(d, "trouble", { target: victim });
  ok(last().who.join() === victim && last().note?.zh.startsWith("问题大师"), "and its penalty carries the question master's line");
  // switching the 10 back to the troublemaker keeps the held card (the same power); to a non-power way it goes
  t.g("p0", "house", { rank: "10", id: "trouble" });
  ok(rv().house?.["10"] === undefined && rv().holders.trouble === d, "back to the classic way: the entry clears, the card stays (same power)");
  t.g("p0", "house", { rank: "8", id: "wc" });
  s.deck.push(20); // the eight of hearts
  d = rv().turn;
  t.g(d, "draw");
  ok(rv().holders.wc === d, "an 8 hands out the pass again");
  t.g(d, "next");
  t.g("p0", "house", { rank: "8", id: "sides" });
  ok(rv().holders.wc === undefined, "the pass goes back in when the 8 stops handing it out");
  // the card up waits: a 3 in its garden can't change way mid-round
  t.g("p0", "house", { rank: "3", id: "gardens" });
  s.deck.push(2);
  d = rv().turn;
  t.g(d, "draw");
  t.g(d, "garden", { kind: 1 });
  ok(rv().phase === "garden", "a garden is on");
  t.g("p0", "house", { rank: "3", id: "me" });
  ok(rv().house?.["3"] === undefined, "the 3's way waits for the round to end");
  t.g("p0", "house", { rank: "4", id: "floor" });
  ok(rv().house?.["4"] === "floor", "another rank's way changes any time");
  // a way of the table's own: its words travel, cut to size; a half one is ignored; it plays by its kind
  t.g("p0", "house", { rank: "J", id: "custom", title: "  讲个笑话  ", rule: "讲个笑话，没人笑就喝。", kind: "judge" });
  const way = rv().house?.J;
  ok(typeof way === "object" && way.title === "讲个笑话" && way.kind === "judge", "the host's own way, trimmed");
  t.g("p0", "house", { rank: "Q", id: "custom", title: "", rule: "x", kind: "judge" });
  ok(rv().house?.Q === undefined, "no name, no way");
  t.g("p0", "house", { rank: "Q", id: "custom", title: "x", rule: "y", kind: "sides" });
  ok(rv().house?.Q === undefined, "a kind the form doesn't offer is ignored");
  t.g("p0", "house", { rank: "K", id: "custom", title: "国王请客", rule: "全场喝一口", kind: "all" });
  ok(typeof rv().house?.K === "object", "a written king");
  // (still in the 3's garden: the host closes the round, the drawer passes the turn)
  t.g("p0", "skip", {});
  t.g(rv().drawer, "next");
  s.deck.push(10); // the jack of spades
  let dj = rv().turn;
  t.g(dj, "draw");
  ok(rv().phase === "judge" && rv().card?.rank === "J", "the written jack is a judged round");
  t.g(dj, "judge", {});
  t.g(dj, "next");
  s.deck.push(12); // the king of spades
  dj = rv().turn;
  const pk = t.pens().length;
  t.g(dj, "draw");
  t.advance(PACE.quick.told + 100);
  ok(t.pens().length === pk + 1 && t.pens()[t.pens().length - 1].kind === "everyone" && t.pens()[t.pens().length - 1].note?.zh === "国王请客", "the written king: everyone, under its own name");
});

test("dj: 弹幕 (Steve on Nov 13: \"玩家可以发弹幕…推荐几个弹幕表情之类的，也可以自定义\"): a ready line or one's own words for every screen, the worst masked, one a second and a half a phone, fresh ones only in the view, anyone's switch", () => {
  const e = new RoomEngine(freshRoom("DJDM", clock), host);
  e.screenHello("tv-dm", true, "dj");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const lines = (pid = "p1") => dv(pid).danmu ?? [];
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    return e.flush();
  };
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    e.flush();
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;

  ok(dv("p1").danmuOn === true && lines().length === 0, "on from the start, nothing yet");
  const o = g("p2", "say", { p: 1 });
  ok(o.light && !o.persist, "a line is light: sent at once, stored with the next save");
  ok(lines().length === 1 && lines()[0].pid === "p2" && lines()[0].p === 1 && lines()[0].t === undefined && lines()[0].n === 1, "Ben's ready one, in every view (the big screen's too: before the music starts as well)");
  ok(nothing(g("p2", "say", { p: 2 })), "another at once: not taken");
  ok(!nothing(g("p1", "say", { p: 0 })) && lines().map((l) => l.n).join() === "1,2", "Amy's own gap: hers is, numbered on (a screen shows each once)");
  advance(DANMU.gapMs);
  g("p2", "say", { t: "  这首\n太好听了  " });
  ok(lines().at(-1)!.t === "这首 太好听了" && lines().at(-1)!.p === undefined, `his own words, one line (${lines().at(-1)!.t})`);
  advance(DANMU.gapMs);
  g("p2", "say", { t: "F.U.C.K 傻逼们 spicy 生日你" });
  ok(lines().at(-1)!.t === "*.*.*.* **们 spicy 生日你", `the worst words starred out, whatever the dots; everyday words left (${lines().at(-1)!.t})`);
  advance(DANMU.gapMs);
  g("p2", "say", { t: "哈".repeat(60) });
  ok(Array.from(lines().at(-1)!.t!).length === DANMU.chars, `${DANMU.chars} characters at most`);
  advance(DANMU.gapMs);
  ok(nothing(g("p2", "say", { t: "   " })) && nothing(g("p2", "say", {})) && nothing(g("p2", "say", { p: DANMU_READY.length })) && nothing(g("p2", "say", { p: 1.5 })) && nothing(g("p2", "say", { p: -1 })), "nothing to say, or no such ready one: not taken");
  ok(nothing(g("p2", "say", { p: "1" })), "a ready one's number, not text");
  ok(lines().map((l) => l.n).join() === "3,4,5", `the view has the fresh ones only (${lines().map((l) => l.n).join()})`);
  advance(DANMU.freshMs);
  ok(lines().length === 0, "a few seconds on, none in the view: a screen opened later doesn't fly the old ones");

  // the room keeps the latest few
  for (let i = 0; i < DANMU.keep + 5; i++) {
    g(i % 2 ? "p1" : "p2", "say", { p: i % DANMU_READY.length });
    advance(DANMU.gapMs / 2);
  }
  ok(lines().length > 0 && lines().every((l) => clock - l.at < DANMU.freshMs) && lines().at(-1)!.n === 5 + DANMU.keep + 5, `the latest only, numbered on (${lines().length}, last ${lines().at(-1)!.n})`);

  // anyone's switch
  advance(DANMU.gapMs);
  g("p2", "danmu", { on: false });
  ok(dv("p2").danmuOn === false && lines("p2").length === 0, "off: and the lines on their way go");
  advance(DANMU.gapMs);
  ok(nothing(g("p2", "say", { p: 0 })) && nothing(g("p1", "say", { t: "hi" })), "off: nobody's taken, the host's neither");
  ok(nothing(g("p1", "danmu", { on: false })), "off again: nothing");
  g("p1", "danmu", { on: true });
  g("p2", "say", { p: 3 });
  ok(lines().length === 1 && lines()[0].p === 3, "on again");

  // another set keeps the switch and the count
  e.screenAct("tv-dm", { x: "live", source: "fake" });
  e.flush();
  g("p1", "danmu", { on: false });
  g("p1", "phase", { phase: "end" });
  g("p1", "again");
  g("p1", "danmu", { on: true });
  advance(DANMU.gapMs);
  g("p2", "say", { p: 0 });
  ok(dv("p1").danmuOn === true && lines().at(-1)!.n === 5 + DANMU.keep + 5 + 2, `another set: the count carries on (${lines().at(-1)!.n})`);
});

test("dj: the dancer on the big screen, the host's switch (Steve on Nov 18: \"需要有个按钮可以关闭模特跳舞\"): on to start with, only the host turns her off or on, another set keeps it", () => {
  const e = new RoomEngine(freshRoom("DJDN", clock), host);
  e.screenHello("tv-dn", true, "dj");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    return e.flush();
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  ok(dv("p2").dancer === true, "on from the start, every view reads it");
  ok(!nothing(g("p2", "dancer", { on: false })) && dv("p1").dancer === false, "anyone turns her off (Steve on Dec 24: the button beside 视频铺满电视)");
  ok(!nothing(g("p2", "dancer", { on: true })) && dv("p1").dancer === true, "and on");
  ok(!nothing(g("p1", "dancer", { on: false })) && dv("p2").dancer === false, "the host does: every view reads it");
  ok(nothing(g("p1", "dancer", { on: false })), "off again: nothing");
  ok(nothing(g("p2", "dancer", { on: false })) && dv("p1").dancer === false, "off already: nothing, whoever asks");
  e.screenAct("tv-dn", { x: "live", source: "fake" });
  e.flush();
  g("p1", "phase", { phase: "end" });
  g("p1", "again");
  ok(dv("p2").dancer === false, "another set keeps it");
  ok(!nothing(g("p1", "dancer", { on: true })) && dv("p2").dancer === true, "the host turns her on again");
});

test("dj: she comes up to the glass, and changes (Steve on Jan 1: 可以让人物前进后退…感觉人物像是能走出屏幕撩你的感觉): any phone calls her over, once in forty seconds for the room; any phone has her change; neither with her off, nor before the night starts, nor on a screen that can't show it", () => {
  const e = new RoomEngine(freshRoom("DJCL", clock), host);
  e.screenHello("tv-cl", true, "dj");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    return e.flush();
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  e.screenAct("tv-cl", { x: "live", source: "fake" });
  e.flush();
  ok(dv("p2").closer === 0 && dv("p2").wear === 0, "nobody's called her yet, and she's in what the song goes with");
  ok(nothing(g("p2", "closer")) && dv("p2").walks === false, "a screen that hasn't said she can walk: nobody can call her, and no phone offers it");
  e.screenAct("tv-cl", { x: "grid", at: clock, bar: 0, bpm: 120 });
  e.screenHello("tv-two", true, "dj");
  e.screenAct("tv-two", { x: "walks", can: true });
  e.flush();
  ok(dv("p2").walks === false, "another screen's word isn't the speaker's");
  e.screenAct("tv-cl", { x: "walks", can: true });
  ok(e.flush().changed && dv("p2").walks === true, "the one that plays says she can");
  const o = g("p2", "closer");
  ok(o.events.some((x) => x.k === "fx" && x.fx === "closer" && x.pid === "p2") && dv("p1").closer === clock, "anyone calls her: the big screen hears it and who did, every phone sees when");
  ok(nothing(g("p1", "closer")), "again straight away, from anyone: nothing (she's on her way)");
  clock += 39_000;
  ok(nothing(g("p1", "closer")), "39 s on: not yet");
  clock += 1_500;
  ok(!nothing(g("p1", "closer")) && dv("p2").closer === clock, "after 40 s she comes again");
  ok(!nothing(g("p2", "wear")) && dv("p1").wear === 1, "换一套: the next of what goes with the song");
  ok(nothing(g("p1", "wear")) && dv("p1").wear === 1, "a second tap in the same moment: still that one");
  clock += 4_500;
  ok(!nothing(g("p1", "wear")) && dv("p2").wear === 2, "and the next");
  g("p1", "dancer", { on: false });
  clock += 60_000;
  ok(nothing(g("p2", "closer")) && nothing(g("p2", "wear")), "with her turned off: nothing");
  g("p1", "dancer", { on: true });
  g("p1", "phase", { phase: "end" });
  ok(nothing(g("p2", "closer")), "nor once the night's over");
  g("p1", "again");
  ok(dv("p2").wear === 2, "another set: she keeps what she has on");
});

test("dj: songs from the phones (Steve on Nov 13: \"要允许所有玩家都可以上传自己的歌上去，不仅是host\"): a song file a phone sent goes on the 歌单 as theirs the moment the big screen has it, plays whole like a YouTube one, the next after it; one the big screen had already goes on theirs too; one the big screen no longer has is skipped", () => {
  const e = new RoomEngine(freshRoom("DJPS", clock), host);
  e.screenHello("tv-ps", true, "dj");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
    ["p3", "Cat"],
  ])
    e.hello(p, n, false);
  e.flush();
  const dv = (pid: string) => e.view(pid).game as V<"dj">;
  const deck = () => dv("p3").deck;
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    return e.flush();
  };
  const sc = (x: string, rest: Record<string, unknown> = {}) => {
    const took = e.screenAct("tv-ps", { x, ...rest });
    e.flush();
    return took;
  };
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    e.flush();
  };
  const land = () => {
    for (let i = 0; i < 40 && !deck().drop; i++) advance(250);
    const sw = deck().drop!;
    advance(sw.at - clock + 5);
  };
  sc("live", { source: "fake" });
  sc("grid", { at: clock, bar: 0, bpm: 125 });
  const row = (id: string, t: string, by: string) => [id, t, "Band", 120, 200, by];

  // Ben's file: the big screen has it, and it's his on the 歌单 at once
  ok(sc("crate", { songs: [row("sben1", "Ben Song", "p2")] }), "the big screen says it has Ben's file");
  ok(deck().up?.by === "p2" && deck().up?.local === "sben1" && deck().up?.text === "Ben Song", `up next: Ben's, by its name (${JSON.stringify(deck().up)})`);
  ok(dv("p1").deck.up?.text === "Ben Song" && dv("p2").crateN === 1, "named for everyone");
  land();
  ok(deck().song?.local === "sben1" && deck().song?.by === "p2" && !deck().song?.yt && deck().heard.at(-1)?.local === "sben1", "on its bar it plays whole on the big screen (a file, not a video)");
  // Cat's two, while Ben's plays: in line behind it, not cutting it short
  sc("crate", { songs: [row("sben1", "Ben Song", "p2"), row("scat1", "Cat One", "p3"), row("scat2", "Cat Two", "p3")] });
  ok(deck().up?.local === "scat1" && deck().reqs.map((r) => r.local).join() === "scat2", `Cat's two, sent at once, both on the 歌单 (${deck().up?.local}, ${deck().reqs.map((r) => r.local).join()})`);
  advance(30_000);
  ok(deck().song?.local === "sben1" && deck().drop === null, "nothing cuts Ben's short");
  ok(sc("songdone", { id: deck().song!.id }) && deck().song?.local === "scat1" && deck().song?.by === "p3" && !deck().drop, "it ends on the big screen: Cat's first at once, whole");
  // 切歌 and 上一曲 as with any song
  ok(!!g("p2", "next").changed, "Ben skips it");
  ok(deck().song?.local === "scat2", "Cat's second comes on");
  advance(DECK.ctlGapMs);
  g("p1", "prev");
  ok(deck().song?.local === "scat1" && deck().up?.local === "scat2", "上一曲: the one before again, the one that was on next after it");
  // the same file sent from Amy's phone: the big screen had it, it goes on her 歌单 too
  const before = deck().reqs.length;
  ok(sc("song", { by: "p1", id: 7, code: SONG_SENT.indexOf("there"), local: "sben1" }), "the big screen tells Amy's phone it had that one");
  ok(deck().reqs.length === before + 1 && deck().reqs.at(-1)!.by === "p1" && deck().reqs.at(-1)!.local === "sben1", "on the 歌单 as hers");
  ok(!sc("song", { by: "p1", id: 8, code: SONG_SENT.indexOf("there"), local: "nope" }) || deck().reqs.length === before + 1, "one it doesn't have: nothing");
  // a file from someone who isn't at the table: on the big screen, not on anyone's 歌单 (the big
  // screen says its list once a second at most)
  advance(DECK.gridGapMs);
  sc("crate", { songs: [row("sben1", "Ben Song", "p2"), row("scat1", "Cat One", "p3"), row("scat2", "Cat Two", "p3"), row("sx", "Stranger", "p9")] });
  ok(!deck().reqs.some((r) => r.local === "sx") && dv("p1").crateN === 4, "a file from someone not at the table: kept, not asked for");
  // a file's name with the worst words in it: starred, as in 弹幕
  advance(DECK.gridGapMs);
  sc("crate", { songs: [row("sben1", "Ben Song", "p2"), row("scat1", "Cat One", "p3"), row("scat2", "Cat Two", "p3"), row("sx", "Stranger", "p9"), ["srude", "傻逼 Song", "fuck band", 120, 200, "p2"]] });
  ok(deck().reqs.at(-1)!.text === "** Song" && deck().reqs.at(-1)!.artist === "**** band", `a rude file name, starred (${deck().reqs.at(-1)!.text} · ${deck().reqs.at(-1)!.artist})`);
  // (Dec 22: a video, its picture on the TV: the phones know, and it plays to its end, past 12 minutes)
  advance(DECK.gridGapMs);
  sc("crate", { songs: [["svid", "Birthday wish", "", 120, 20 * 60, "p2", 1], row("sben1", "Ben Song", "p2")] });
  const line = [deck().up, ...deck().reqs];
  ok(line.at(-1)?.local === "svid" && line.at(-1)?.video === true && !line.some((r) => r?.local === "sben1" && r.video), "a video a phone sent: on the 歌单 as one");
  for (let i = 0; i < 6 && deck().song?.local !== "svid"; i++) {
    if (deck().song) sc("songdone", { id: deck().song!.id });
    else land();
  }
  ok(deck().song?.local === "svid" && deck().song?.video === true, "its turn: a video on the big screen");
  advance(15 * 60_000);
  ok(deck().song?.local === "svid", "a long one isn't cut at 12 minutes");
  advance(6 * 60_000);
  ok(deck().song?.local !== "svid", "but it doesn't stay on forever");
  // the big screen opened again without them: the song playing ends, so do the ones waiting
  advance(DECK.gridGapMs);
  sc("crate", { songs: [] });
  ok(deck().song === null && !deck().reqs.some((r) => r.local) && deck().up?.local === undefined, "the big screen without them: the song playing ends, the waiting ones go");
  // the host's songs on the decks (the big screen's own switch, 用我的歌放) still play them there
  advance(DECK.gridGapMs);
  sc("crate", { songs: [row("smine", "Mine", "")] });
  ok(!deck().reqs.some((r) => r.local === "smine") && deck().up?.local !== "smine", "the big screen's own file: not on anyone's 歌单");
});

test("dj: the sound board (Steve on Nov 13: his own sounds, in categories, \"把你的音效全部替换掉\"): a sound by its number, on the big screen at once; one per phone a moment, the same one for the room once in a while; nothing else", () => {
  const e = new RoomEngine(freshRoom("DJSF", clock), host);
  e.screenHello("tv-sf", true, "dj");
  for (const [p, n] of [
    ["p1", "Amy"],
    ["p2", "Ben"],
  ])
    e.hello(p, n, false);
  e.flush();
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    return e.flush();
  };
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    e.flush();
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const played = (o: Output) => o.events.filter((x) => x.k === "fx" && x.fx === "sfx").map((x) => (x as { pid?: string; data?: number[] }).pid + ":" + ((x as { data?: number[] }).data ?? []).join());
  const bbq = SFX.findIndex((x) => x.id === "rude-bbq");
  const o = g("p2", "sfx", { i: bbq });
  ok(o.light && !o.persist && played(o).join() === `p2:${bbq}`, "Ben's 芭比Q了: the screens hear it at once (light), his and its number (before the music too)");
  ok(nothing(g("p2", "sfx", { i: 0 })), "another from him straight after: not taken");
  ok(nothing(g("p1", "sfx", { i: bbq })), "the same one from Amy a moment later: not taken (one for the room)");
  ok(played(g("p1", "sfx", { i: 0 })).join() === "p1:0", "a different one from her: it plays");
  advance(SFX_TIMES.takeMs);
  ok(nothing(g("p2", "sfx", { i: bbq })), "the same one again before the room's gap: not yet");
  ok(played(g("p2", "sfx", { i: 2 })).join() === "p2:2", "another from him once his moment's up (a little under the phone's own gap: the network bunches presses)");
  advance(SFX_TIMES.roomGapMs);
  ok(played(g("p2", "sfx", { i: bbq })).join() === `p2:${bbq}`, "a moment on: again");
  advance(SFX_TIMES.roomGapMs);
  ok(nothing(g("p1", "sfx", { i: -1 })) && nothing(g("p1", "sfx", { i: SFX.length })) && nothing(g("p1", "sfx", { i: 1.5 })) && nothing(g("p1", "sfx", { i: "0" })) && nothing(g("p1", "sfx", {})), "no such sound: nothing");
  e.screenAct("tv-sf", { x: "live", source: "fake" });
  e.flush();
  g("p1", "phase", { phase: "end" });
  advance(SFX_TIMES.roomGapMs);
  ok(nothing(g("p2", "sfx", { i: 3 })), "the set over: none");
  ok(SFX_CATS.every((c) => SFX.some((x) => x.cat === c.id)) && new Set(SFX.map((x) => x.id)).size === SFX.length, "every category has sounds; every sound its own name");
});

test("dj: the shared phone's own 音效 (Steve on Nov 14: \"投屏的手机也可以发音效\"): the speaker plays sounds as the table's, under the same gaps; another screen with the code can't", () => {
  const e = new RoomEngine(freshRoom("DJSS", clock), host);
  e.screenHello("tv-ss", true, "dj");
  e.hello("p1", "Amy", false);
  e.flush();
  const scr = (sid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.screenAct(sid, { x, ...rest });
    return e.flush();
  };
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    return e.flush();
  };
  const played = (o: Output) => o.events.filter((x) => x.k === "fx" && x.fx === "sfx").map((x) => (x as { pid?: string; data?: number[] }).pid + ":" + ((x as { data?: number[] }).data ?? []).join());
  scr("tv-ss", "live", { source: "fake" });
  // (the speaker says the bars: from then on it's the one)
  scr("tv-ss", "grid", { at: clock, bar: 0, bpm: 125 });
  const horn = SFX.findIndex((x) => x.id === "dj-airhorn");
  ok(played(scr("tv-ss", "sfx", { i: horn })).join() === `${SHARED_BY}:${horn}`, "the speaker's air horn: played, as the table's");
  ok(played(scr("tv-ss", "sfx", { i: 1 })).length === 0, "another from it straight after: not taken");
  ok(played(g("p1", "sfx", { i: horn })).length === 0, "the same one from Amy a moment later: once for the room");
  e.screenHello("tv-other", true, "dj");
  e.flush();
  clock += SFX_TIMES.roomGapMs;
  ok(played(scr("tv-other", "sfx", { i: 2 })).length === 0, "another screen with the table's code: nothing");
  ok(played(scr("tv-ss", "sfx", { i: 2 })).join() === `${SHARED_BY}:2`, "the speaker again a moment on: plays");
});


/** A booth with a TV playing and some players, for the tests of Dec 21. */
function dec21(code: string, names: string[], live = true) {
  const e = new RoomEngine(freshRoom(code, clock), host);
  const tv = `tv-${code}`;
  e.screenHello(tv, true, "dj");
  names.forEach((n, i) => e.hello(`p${i + 1}`, n, false));
  e.flush();
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => {
    e.act(pid, { a: "g", g: { x, ...rest } });
    return e.flush();
  };
  const sc = (x: string, rest: Record<string, unknown> = {}) => {
    const took = e.screenAct(tv, { x, ...rest });
    e.flush();
    return took;
  };
  const v = (p = "p1") => e.view(p).game as V<"dj">;
  const deck = (p?: string) => v(p).deck;
  const advance = (ms: number) => {
    clock += ms;
    e.due();
    e.flush();
  };
  /** the song up next comes on */
  const land = () => {
    for (let k = 0; k < 12 && !deck().drop; k++) advance(1000);
    if (deck().drop) advance(deck().drop!.at - clock + 5);
  };
  const nothing = (o: Output) => !o.changed && !o.light && !o.persist && o.events.length === 0;
  const fxs = (o: Output, fx: string) => o.events.filter((x) => x.k === "fx" && x.fx === fx) as { pid?: string; data?: number[] }[];
  if (live) {
    sc("live", { source: "fake" });
    sc("grid", { at: clock, bar: 0, bpm: 125 });
  }
  return { e, tv, g, sc, v, deck, advance, land, nothing, fxs };
}
const vid = (n: number) => `abcdefgh${String(n).padStart(3, "0")}`;

test("dj: a tap puts a song on the 歌单, the rest after (Dec 21): the phone's own mark on it, 点给谁, 🎂 and 我来唱 on a song waiting, its own player's only; names word-filtered for everyone", () => {
  const { g, deck, nothing, land, advance } = dec21("DR21", ["Amy", "Ben", "Cat"]);
  g("p1", "req", { yt: [vid(1), "First", "A"], key: "k1" });
  ok(deck().up?.key === "k1", "the phone's mark comes back on its song");
  advance(DECK.reqGapMs);
  ok(nothing(g("p1", "req", { yt: [vid(1), "First", "A"], key: "k1" })), "the same tap said again: taken once");
  g("p2", "req", { yt: [vid(2), "Second", "B"], key: "NOT OK!" });
  ok(deck().reqs[0].key === undefined, "a mark that isn't one: left off");
  const id = deck().reqs[0].id;
  ok(nothing(g("p3", "dress", { id, to: "Ben" })) && nothing(g("p1", "dress", { id, to: "Ben" })), "only its own player dresses it (not the host either)");
  g("p2", "dress", { id, to: " Cat\n", note: "傻逼 love" });
  ok(deck("p3").reqs[0].to === "Cat" && deck("p3").reqs[0].note === "** love", "who it's for and the line, word-filtered, for everyone");
  g("p2", "dress", { id, note: "生日快乐" });
  ok(deck().reqs[0].bday === true && deck().reqs[0].to === "Cat", "a birthday's words make it a birthday song; what's left out stays");
  g("p2", "dress", { id, bday: false, note: "", to: "" });
  ok(deck().reqs[0].bday === undefined && deck().reqs[0].note === undefined && deck().reqs[0].to === undefined, "taken off again");
  ok(nothing(g("p2", "dress", { id, to: "" })), "nothing changed: nothing said");
  g("p2", "dress", { id, sing: true, yt: [vid(9), "Second KTV", "K"] });
  ok(deck().reqs[0].sing === true && deck().reqs[0].yt === vid(9), "我来唱: its karaoke video");
  ok(deck().reqs[0].text === "Second", "still named as it was asked for");
  land();
  ok(deck().song?.yt === vid(1) && deck().up?.id === id, "the first plays; his is up next");
  g("p2", "dress", { id, sing: false, yt: [vid(2), "Second", "B"] });
  ok(deck().up?.sing === undefined && deck().up?.yt === vid(2), "not singing after all: the song's own video back");
  advance(1000);
  ok(nothing(g("p1", "dress", { id: deck().song!.id, to: "Ben" })), "the one playing: too late");
  g("p3", "req", { yt: [vid(3), "fuck this", "操你 band"] });
  ok(deck("p2").reqs[0].text === "**** this" && deck("p2").reqs[0].artist === "** band", "a video's title and channel, word-filtered");
});

test("dj: the host moves a song up, and a song played tonight is asked for again (Dec 21)", () => {
  const { g, deck, nothing, land, sc, advance } = dec21("BU21", ["Amy", "Ben", "Cat"]);
  for (let i = 1; i <= 4; i++) {
    g(i % 2 ? "p2" : "p3", "req", { yt: [vid(i), `Song ${i}`, "A"] });
    advance(DECK.reqGapMs);
  }
  land();
  ok(deck().song?.yt === vid(1) && deck().up?.yt === vid(3 - 1), "the first plays, the second is up");
  const last = deck().reqs.find((r) => r.yt === vid(4))!;
  ok(nothing(g("p3", "bump", { id: last.id })), "only the host");
  g("p1", "bump", { id: last.id });
  ok(deck().up?.id === last.id && reqOrder(deck().reqs, deck().reqOn, clock)[0].yt === vid(2), "it's up next; the one that was waits right after it");
  ok(nothing(g("p1", "bump", { id: "nope" })), "no such song: nothing");
  sc("songdone", { id: deck().song!.id });
  land();
  ok(deck().song?.yt === vid(4), "and it plays next");
  const old = deck().heard[0];
  const o = g("p3", "redo", { id: old.id, key: "again1" });
  const again = deck().reqs.at(-1)!;
  ok(o.events.some((x) => x.k === "fx" && x.fx === "req") && again.yt === vid(1) && again.by === "p3" && again.text === "Song 1" && again.key === "again1" && again.id !== old.id, "a song played tonight, again, as hers");
  ok(nothing(g("p3", "redo", { id: old.id })), "not twice in the same moment");
  ok(nothing(g("p2", "redo", { id: "nope" })), "one that didn't play: nothing");
});

test("dj: how long the song is, and the bar dragged (Dec 21): the speaker says, any phone jumps to a place in it", () => {
  const { e, g, sc, deck, land, nothing, advance } = dec21("LN21", ["Amy", "Ben"]);
  g("p2", "req", { yt: [vid(1), "First", "A"] });
  ok(!sc("len", { id: "x", s: 200 }), "no song playing: nothing");
  land();
  const id = deck().song!.id;
  e.screenHello("tv-other", true, "dj");
  ok(!e.screenAct("tv-other", { x: "len", id, s: 200 }), "another screen can't say it");
  ok(sc("len", { id, s: 200.4 }) && deck().song!.len === 200, "the speaker: 200 seconds");
  ok(!sc("len", { id, s: 200 }) && !sc("len", { id, s: 1 }) && !sc("len", { id, s: "long" }), "said again, or nonsense: nothing");
  advance(10_000);
  g("p2", "seek", { to: 90 });
  ok(Math.abs(clock - deck().song!.at - 90_000) < 5, "the bar dragged to 1:30");
  g("p1", "seek", { to: 9999 });
  ok(Math.abs(clock - deck().song!.at - 198_000) < 5, "never past its last moments");
  g("p1", "seek", { by: -30 });
  ok(Math.abs(clock - deck().song!.at - 168_000) < 5, "快退 30 秒 still");
  ok(nothing(g("p1", "seek", { to: "x" })) && nothing(g("p1", "seek", {})), "nonsense: nothing");
});

test("dj: an ad held the song back (Dec 22): the TV says when it really started, and the bar follows", () => {
  const { e, g, sc, deck, land, advance } = dec21("PL22", ["Amy", "Ben"]);
  g("p2", "req", { yt: [vid(1), "First", "A"] });
  ok(!sc("place", { id: "x", at: clock, was: clock }), "no song playing: nothing");
  land();
  const id = deck().song!.id;
  const was = deck().song!.at;
  advance(17_000);
  e.screenHello("tv-other", true, "dj");
  ok(!e.screenAct("tv-other", { x: "place", id, at: clock - 2000, was }), "another screen can't say it");
  ok(!sc("place", { id: "nope", at: clock - 2000, was }) && !sc("place", { id, at: "soon", was }) && !sc("place", { id, at: clock + 60_000, was }), "another song, or nonsense: nothing");
  ok(sc("place", { id, at: clock - 2000, was }) && Math.abs(clock - deck().song!.at - 2000) < 5, "15 seconds of ads: the song's 2 seconds in, not 17");
  ok(!sc("place", { id, at: clock - 2100, was: deck().song!.at }), "a tenth of a second: not worth saying");
  const at = deck().song!.at;
  g("p2", "seek", { to: 90 });
  ok(!sc("place", { id, at: clock - 2300, was: at }) && Math.abs(clock - deck().song!.at - 90_000) < 5, "a phone dragged it meanwhile: the word from before that is dropped");
  advance(1000);
  g("p1", "pause", {});
  ok(!sc("place", { id, at: clock - 5000, was: deck().song!.at }), "paused: nothing");
});

test("dj: the TV gone in the middle of a night (Dec 23): its song and the 歌单 wait for it where it stopped, the phones know, and it plays on from there", () => {
  const { e, tv, v, g, sc, deck, land, nothing, advance } = dec21("GO23", ["Amy", "Ben"]);
  let bar = 4000;
  const grid = () => ({ x: "grid", at: clock, bar: (bar += 1000), bpm: 125 });
  e.setScreens(1);
  g("p2", "req", { yt: [vid(1), "First", "A"] });
  land();
  g("p2", "req", { yt: [vid(2), "Second", "B"] });
  const id = deck().song!.id;
  ok(!deck().still && !deck().paused, "playing");
  // refreshed at 1:00: its line closes, the page is back in a moment and waits for a press
  advance(60_000 - (clock - deck().song!.at));
  e.setScreens(0, tv);
  ok(v().deck.still === false && !("goneAt" in v().deck), "its line closed: kept to the room (its Wi-Fi may be back in a second, playing on)");
  advance(3000);
  ok(e.screenHello(tv, false) === null, "its page again");
  e.setScreens(1);
  ok(sc("still", {}) && deck().still && Math.abs(deck().paused - deck().song!.at - 60_000) < 5, "it plays nothing yet: the song's held at 1:00, where it stopped, not where the clock is");
  ok(!sc("still", {}), "said again: nothing new");
  ok(nothing(g("p1", "play")) && nothing(g("p1", "next")) && nothing(g("p2", "prev")) && deck().still, "the phones' player waits for it too");
  const waiting = (deck().reqs.length + (deck().up ? 1 : 0));
  g("p1", "req", { yt: [vid(3), "Third", "C"] });
  ok(deck().reqs.length + (deck().up ? 1 : 0) === waiting + 1, "songs are asked for as ever");
  advance(30 * 60_000);
  ok(deck().song?.id === id && deck().reqs.length + (deck().up ? 1 : 0) === waiting + 1, "half an hour: nobody's song has gone by unheard");
  ok(sc("play", {}) && !deck().still && !deck().paused && Math.abs(clock - deck().song!.at - 60_000) < 5, "接着放: on from 1:00");
  // its Wi-Fi gone for a while: it plays on by itself, and nothing here is touched
  const at = deck().song!.at;
  e.setScreens(0, tv);
  advance(20_000);
  e.setScreens(1);
  ok(e.screenAct(tv, grid()) && deck().song!.at === at && !deck().still && !deck().paused, "back on its Wi-Fi: as if it had never gone");
  // closed for good: at the end of the time a song may take, the room holds instead of going on
  e.setScreens(0, tv);
  advance(13 * 60_000);
  ok(deck().still && deck().song?.id === id && deck().reqs.length + (deck().up ? 1 : 0) === waiting + 1, "nobody came back: the night waits, with everyone's songs");
  // another screen takes its place
  ok(e.screenHello("tv-laptop1", false) === null, "a laptop instead");
  e.setScreens(1);
  ok(e.screenAct("tv-laptop1", { x: "play" }) && !deck().still && !deck().paused, "接着放 there");
  ok(e.screenAct("tv-laptop1", grid()) && !e.screenAct(tv, { x: "still" }) && !deck().still, "it's the one that plays now; the old one can't stop it");
  // 暂停 pressed on a phone, then the TV's page opened again: held from the 暂停, and still on 暂停 once the page plays again
  // by itself (Steve on Dec 26: "视频点了暂停过一会却会自动播放"); 播放, or 接着放 pressed there, carries it on
  advance(10_000);
  g("p2", "pause");
  const into = deck().paused - deck().song!.at;
  advance(60_000);
  e.setScreens(0, "tv-laptop1");
  e.screenHello("tv-laptop1", false);
  e.setScreens(1);
  ok(e.screenAct("tv-laptop1", { x: "still" }) && deck().paused - deck().song!.at === into, "held already: from then, not from when the page went");
  const from = deck().paused;
  ok(e.screenAct("tv-laptop1", { x: "play" }) && !deck().still && deck().paused === from && !("keep" in deck()), "its page is back, and nobody pressed anything: still on 暂停, the phones' player with it");
  ok(!e.screenAct("tv-laptop1", grid()) || deck().paused === from, "nor do its bars carry it on");
  advance(5000);
  g("p1", "play");
  ok(!deck().paused && clock - deck().song!.at === into, "播放 on a phone: on from there");
  g("p1", "pause");
  e.setScreens(0, "tv-laptop1");
  e.screenHello("tv-laptop1", false);
  e.setScreens(1);
  e.screenAct("tv-laptop1", { x: "still" });
  ok(e.screenAct("tv-laptop1", { x: "play", press: true }) && !deck().still && !deck().paused && clock - deck().song!.at === into, "接着放 pressed there: on from there");
  // (paused by nobody: it goes on by itself, as since Dec 25)
  e.setScreens(0, "tv-laptop1");
  e.screenHello("tv-laptop1", false);
  e.setScreens(1);
  ok(e.screenAct("tv-laptop1", { x: "still" }) && e.screenAct("tv-laptop1", { x: "play" }) && !deck().paused, "a song nobody paused goes on by itself");
});

test("dj: a second screen opened while the TV plays (Dec 23) doesn't stop the music; an older page that plays ends the wait by its bars", () => {
  const { e, tv, g, sc, deck, land, advance } = dec21("SE23", ["Amy", "Ben"]);
  g("p2", "req", { yt: [vid(1), "First", "A"] });
  land();
  sc("grid", { at: clock, bar: 5000, bpm: 125 });
  e.screenHello("tv-second1", false);
  e.setScreens(2);
  ok(!e.screenAct("tv-second1", { x: "still" }) && !deck().still, "it plays nothing, and the first does: nothing to hold");
  advance(5 * 60_000);
  ok(!e.screenAct("tv-second1", { x: "still" }) && !deck().still, "nor when the first has been quiet for a while (the room may have slept through its words)");
  e.setScreens(1, tv);
  advance(4000);
  ok(!e.screenAct("tv-second1", { x: "still" }) && !deck().still, "the first's line closed 4 seconds ago: it may be back");
  advance(5000);
  ok(e.screenAct("tv-second1", { x: "still" }) && deck().still, "9 seconds: it's gone, and the other waits for a press");
  e.screenHello(tv, false);
  e.setScreens(2);
  ok(e.screenAct(tv, { x: "grid", at: clock, bar: 6000, bpm: 125 }) && !deck().still && !deck().paused, "the first is back and gives its bars: the music plays, whatever its page knows to say");
});

test("dj: 甩表情 and 全场沸腾 (Dec 21): throws go to every screen at once, nothing stored; they count for the night, for a singer, and fill one meter with everyone's; full, the stage goes off, then it rests", () => {
  const { g, v, deck, advance, nothing, fxs, land } = dec21("TO21", ["Amy", "Ben", "Cat"]);
  const o = g("p2", "toss", { k: 0, n: 3, px: 0.25, v: 0.9 });
  ok(!o.changed && !o.light && !o.persist && fxs(o, "toss").length === 1 && fxs(o, "toss")[0].pid === "p2" && fxs(o, "toss")[0].data!.join() === "0,3,25,90", "thrown: an event for the screens, no view, nothing stored");
  ok(nothing(g("p2", "toss", { k: 0 })), "another message straight after: not taken");
  ok(nothing(g("p3", "toss", { k: 99 })) && nothing(g("p3", "toss", { k: 1.5 })) && nothing(g("p3", "toss", {})), "no such face: nothing");
  ok(fxs(g("p3", "toss", { k: 2, n: 500, px: -4, v: 7 }), "toss")[0].data!.join() === `2,${TOSS.most},0,100`, "as many as a message takes, inside the screen");
  g("p1", "shuffle", { on: true });
  ok(v().total.p2 === 3 && v().total.p3 === TOSS.most, "counted for the night");
  // the meter: one phone alone can't, everyone together can
  const fill = fillOf(3);
  let n = 0;
  let boiled = false;
  for (let k = 0; k < 12; k++) {
    advance(TOSS.gapMs);
    if (fxs(g("p2", "toss", { k: 0, n: 1 }), "boil").length) boiled = true;
  }
  ok(!boiled && v().boil?.n === 0, "one phone, slowly: no");
  for (let k = 0; k < 200 && !boiled; k++) {
    advance(TOSS.gapMs);
    for (const p of ["p1", "p2", "p3"]) {
      const r = g(p, "toss", { k: k % 7, n: 3 });
      n += 3;
      if (fxs(r, "boil").length) {
        boiled = true;
        ok(r.changed, "全场沸腾: a change, for everyone");
      }
    }
  }
  ok(boiled && n < fill * 2 && v().boil?.n === 1 && v().boil!.at === clock, `everyone at it: full after ${n} (${fill} fills it)`);
  // it rests
  boiled = false;
  for (let k = 0; k < 40; k++) {
    advance(TOSS.gapMs);
    for (const p of ["p1", "p2", "p3"]) if (fxs(g(p, "toss", { k: 0, n: 4 }), "boil").length) boiled = true;
  }
  ok(!boiled, "straight after: it rests");
  // ❄️ is heard, and doesn't count
  const was = v().total.p1;
  advance(1000);
  g("p1", "toss", { k: TOSS.cold, n: 2 });
  g("p1", "shuffle", { on: false });
  ok(v().total.p1 === was && v().colds.at(-1)?.pid === "p1", "🥶: the floor's dragging, not a 🔥");
  // a singer's cheers
  g("p3", "req", { yt: [vid(1), "KTV", "A"], sing: true });
  land();
  advance(1000);
  g("p1", "toss", { k: 1, n: 4 });
  g("p2", "toss", { k: 1, n: 2 });
  g("p1", "shuffle", { on: true });
  ok(deck().song?.cheers === 6, "while someone sings: cheers for them");
  ok(meterAt({ m: 30, at: 0 }, BOIL.tauMs) > 11 && meterAt({ m: 30, at: 0 }, BOIL.tauMs) < 11.1, "it falls to a third in tauMs");
});

test("dj: a night isn't cut off at four hours (Dec 21): twelve, less on Lyria; and it ends by itself once no phone has been touched for three with nothing asked for left", () => {
  const { sc, g, v, deck, advance, land } = dec21("NI21", ["Amy", "Ben"]);
  const t0 = v().liveAt;
  ok(v().capAt === t0 + 12 * 3600_000, "twelve hours");
  for (let k = 0; k < 10; k++) {
    advance(30 * 60_000);
    g("p2", "toss", { k: 0, n: 1 });
  }
  ok(v().phase === "peak", "five hours in, somebody there: it plays on");
  g("p1", "req", { yt: [vid(1), "A long one", "A"] });
  land();
  advance(3 * 3600_000 - 60_000);
  ok(v().phase === "peak" && !deck().song, "nearly three hours with nobody at it");
  g("p1", "req", { yt: [vid(2), "One more", "A"] });
  sc("grid", { at: clock, bar: 0, bpm: 125 });
  land();
  ok(sc("req", { yt: [vid(3), "The shared phone's", "A"] }), "one on the 歌单 from the shared phone");
  advance(3 * 3600_000);
  ok(v().phase === "peak", "three hours, with a song asked for still to play: it plays");
  for (let k = 0; k < 6; k++) advance(16 * 60_000);
  ok(v().phase === "end", "nothing left, nobody there: the night's poster");
  const b = dec21("NI22", ["Amy", "Ben"]);
  const t1 = clock;
  ok(b.sc("src", { source: "lyria" }) && b.v().capAt === t1 + 4 * 3600_000, "Lyria coming in: its four hours from there");
});

test("dj: 跨年 (Dec 21): the new year's first song put forward and voted for, one vote each; at midnight, said by the speaker, the one the most want plays now, the rest wait as they were; once a midnight, and only about it; nobody asked, the speaker's own", () => {
  clock = Math.max(clock, Date.UTC(2027, 0, 1, 3)); // eight in the evening of Dec 31 in Vancouver
  const { g, sc, v, deck, nothing, land, advance, e } = dec21("NY21", ["Amy", "Ben", "Cat"]);
  const list = () => v().first!.list.map((x) => `${x.text}:${x.votes.join("+")}`);
  g("p1", "req", { yt: [vid(1), "On now", "A"] });
  land();
  g("p2", "req", { yt: [vid(2), "Waiting", "B"] });
  advance(DECK.reqGapMs);
  g("p2", "req", { yt: [vid(3), "Later", "B"] });
  g("p1", "first", { yt: [vid(7), "Happy", "ABBA"] });
  g("p2", "first", { yt: [vid(8), "傻逼 倒数", "G.E.M."] });
  ok(list().join() === "Happy:p1,** 倒数:p2" && v("p3").first!.list.length === 2, `two put forward, word-filtered, everyone sees them (${list().join()})`);
  g("p3", "first", { id: vid(8) });
  ok(list().join() === "Happy:p1,** 倒数:p2+p3", "a vote");
  ok(nothing(g("p3", "first", { id: vid(8) })) && nothing(g("p3", "first", { id: "nope" })) && nothing(g("p3", "first", {})) && nothing(g("p3", "first", { yt: ["bad", "x", "y"] })), "the same one again, one that isn't there, nonsense: nothing");
  g("p1", "first", { yt: [vid(8), "x", "y"] });
  ok(list().join() === "** 倒数:p2+p3+p1", "the same video: a vote for it, their other one gone with nobody left on it");
  ok(!sc("newyear", { key: "cny2027" }) && !sc("newyear", { key: "nye2026" }) && !sc("newyear", { key: "xx" }) && !sc("newyear", {}), "no such midnight");
  // what time it is there: what most of the phones say, for the TV and all of them
  ok(v().first!.off === undefined, "no phone has said what time it is");
  g("p2", "here", { off: 480 });
  ok(v().first!.off === 480, "one from Beijing did");
  g("p1", "here", { off: -420 });
  ok(v().first!.off === -420 && v("p3").first!.off === -420, "the host's of two");
  ok(nothing(g("p3", "here", { off: -420 })) && v().first!.off === -420, "a third says the same: nothing new to tell");
  ok([undefined, "x", 1.5, 9999, -421.5].every((off) => nothing(g("p3", "here", { off }))), "nonsense: nothing");
  ok(!("here" in v().first!), "who said what stays in the room");
  const at = Date.UTC(2027, 0, 1, 7); // midnight in Vancouver
  advance(at - clock - 60_000);
  g("p1", "req", { yt: [vid(1), "On now", "A"] });
  land();
  const playing = deck().song?.id;
  ok(!!playing && deck().up?.yt !== vid(8), "a song on, another up next");
  clock = at;
  e.screenHello("other", true, "dj");
  sc("grid", { at: clock, bar: 0, bpm: 125 });
  ok(!e.screenAct("other", { x: "newyear", key: "nye2027" }), "another screen with the code can't say it");
  ok(sc("newyear", { key: "nye2027", yt: [vid(9), "Spare", "S"] }), "the speaker says it");
  const up = deck().up!;
  ok(deck().song === null && up.yt === vid(8) && up.first === "nye2027" && up.by === "p2" && !up.auto, "the song on ends; the one most wanted is up, as whose it was");
  ok(v().first!.list.length === 0 && v().first!.done === "nye2027", "and the list is done with");
  land();
  ok(deck().song?.yt === vid(8) && deck().heard.at(-1)?.first === "nye2027" && clock - at < 12_000, `on within seconds (${clock - at} ms), and the night's record knows`);
  ok(!sc("newyear", { key: "nye2027" }), "said again: once");
  // its switch, and a night with nothing asked for
  const b = dec21("NY22", ["Amy", "Ben"]);
  ok(!b.nothing(b.g("p2", "midnight", { on: false })), "anyone turns it off");
  ok(b.nothing(b.g("p2", "first", { yt: [vid(1), "A", "B"] })) && !b.sc("newyear", { key: "nye2027" }), "off: nothing put forward, no midnight");
  b.g("p1", "midnight", { on: true });
  ok(b.sc("newyear", { key: "nye2027", yt: [vid(9), "Spare", "S"] }) && b.deck().up?.yt === vid(9) && b.deck().up?.auto === true && b.deck().up?.first === "nye2027", "nobody asked for anything: the speaker's own");
  const c = dec21("NY23", ["Amy", "Ben"]);
  c.g("p2", "req", { yt: [vid(4), "Next", "B"] });
  ok(c.sc("newyear", { key: "nye2027", yt: [vid(9), "Spare", "S"] }) && c.deck().up?.yt === vid(4) && c.deck().up?.first === "nye2027", "none put forward: the next on the 歌单 is it");
});

test("dj: a song only YouTube itself plays (Dec 25): asked for like any other, opened there from the big screen, the next straight after it", () => {
  const { g, sc, v, deck, land, advance, nothing } = dec21("OUTS", ["Amy", "Ben", "Cat"]);
  sc("juke", { on: true });
  g("p2", "req", { yt: [vid(1), "One", "Band"], out: true, to: "Amy" });
  ok(deck().up?.out === true && deck().up?.to === "Amy", "on the 歌单, marked");
  land();
  ok(deck().song?.yt === vid(1) && deck().song?.out === true && deck().heard.at(-1)?.out === true, "its turn: the big screen has a button for it");
  sc("tap", { on: true });
  ok(deck().tap === true, "the phones say to tap it");
  // nothing of it here: no 暂停, no ±30 s
  advance(1000);
  ok(nothing(g("p1", "pause")) && !deck().paused, "no 暂停");
  ok(nothing(g("p1", "seek", { by: 30 })), "no ±30 s");
  ok(sc("tap", { on: false }), "opened there");
  g("p1", "req", { yt: [vid(2), "Two", "Band"] });
  ok(deck().up?.text === "Two" && !deck().up?.out, "the next, an ordinary one, up meanwhile");
  advance(200_000);
  ok(deck().song?.yt === vid(1), "it takes as long as it takes");
  ok(sc("songdone", { id: deck().song!.id }) && deck().song?.yt === vid(2) && !deck().song?.out && !deck().drop && !deck().tap, "back on the page: the next is on at once");
  // 上一曲 and 再点一次 keep the mark
  advance(DECK.ctlGapMs + 100);
  g("p1", "prev");
  land();
  ok(deck().song?.yt === vid(1) && deck().song?.out === true, "上一曲: it's there again");
  advance(DECK.ctlGapMs + 100);
  g("p1", "next");
  land();
  ok(deck().song?.yt === vid(2) && !deck().song?.out, "切歌: on without it");
  // 我来唱: its karaoke video plays here
  advance(DECK.reqGapMs);
  g("p3", "req", { yt: [vid(3), "Three", "Band"], out: true });
  const three = deck().up!;
  g("p3", "dress", { id: three.id, sing: true, yt: [vid(13), "Three", "Band"] });
  ok(deck().up?.yt === vid(13) && deck().up?.sing === true && !deck().up?.out, "sung: from its karaoke video, here");
  sc("songdone", { id: deck().song!.id });
  // a video YouTube refuses here but plays itself: another that plays here first, else there
  advance(DECK.reqGapMs);
  g("p2", "req", { yt: [vid(4), "Four", "Band"] });
  const four = deck().up!;
  ok(sc("nosong", { id: four.id, out: true }) && deck().up?.find === true && deck().up?.lost === vid(4) && !deck().up?.out, "refused: another looked for first");
  ok(sc("found", { id: four.id, yt: [vid(4), "Four", "Band"], out: true }) && deck().up?.yt === vid(4) && deck().up?.out === true && !deck().up?.ytNo && !deck().up?.find, "none: it plays there");
  sc("songdone", { id: deck().song!.id });
  ok(deck().song?.yt === vid(4) && deck().song?.out === true, "not a remix, not skipped");
  sc("songdone", { id: deck().song!.id });
  // one from another app's playlist, its first video refused: straight there
  advance(DECK.reqGapMs);
  g("p1", "import", { from: "ne", names: [["Five", "Band"]] });
  for (let i = 0; i < 20 && !deck().up; i++) advance(500);
  const five = deck().up!;
  ok(five?.find === true && sc("found", { id: five.id, yt: [vid(5), "Five", "Band"] }) && sc("nosong", { id: five.id, out: true }) && deck().up?.yt === vid(5) && deck().up?.out === true && !deck().up?.ytNo, "one from a playlist too");
  land();
  // refused as it comes on, for good
  ok(deck().song?.out === true, "it's on");
  ok(!sc("nosong", { id: deck().song!.id, out: true }) || deck().up?.out === true || deck().song === null, "nothing of it to refuse");
  ok(v().phase !== "end", "the night goes on");
});

test("dj: a video that won't play here (Dec 22): another is found by the song's name, once, getting it ready or as it comes on; none, and the night goes on", () => {
  const { g, sc, v, deck, land, advance } = dec21("LOST", ["Amy", "Ben", "Cat"]);
  const heard = () => deck().heard.map((r) => r.text).join();
  // getting it ready
  g("p2", "req", { yt: [vid(1), "One", "Band"], to: "Amy" });
  const one = deck().up!;
  ok(one.yt === vid(1) && sc("nosong", { id: one.id }) && deck().up?.find === true && deck().up?.lost === vid(1) && !deck().up?.yt && deck().up?.to === "Amy", "getting it ready: its video off it, another to be found, the rest of it kept");
  advance(DECK.jukeWaitMs + 500);
  ok(!deck().drop && !deck().song, "the room waits for that a moment");
  ok(sc("found", { id: one.id, yt: [vid(11), "One (Official)", "Band"] }) && deck().up?.yt === vid(11) && !deck().up?.find && !deck().up?.ytNo, "found: it plays that");
  land();
  ok(deck().song?.yt === vid(11) && heard() === "One", "whole");
  // that one won't either, as it comes on: once is enough
  g("p3", "req", { yt: [vid(2), "Two", "Band"] });
  ok(sc("nosong", { id: deck().song!.id }) && deck().song === null && deck().up?.text === "Two" && heard() === "One", "that one won't either: over, the next comes");
  land();
  ok(deck().song?.yt === vid(2), "it does");
  // as it comes on, with another up next
  advance(DECK.reqGapMs);
  g("p1", "req", { yt: [vid(3), "Three", "Band"] });
  const two = deck().song!;
  ok(deck().up?.text === "Three" && !sc("nosong", { id: "nobody" }) && sc("nosong", { id: two.id }), "refused as it came on");
  ok(deck().song === null && deck().up?.id === two.id && deck().up?.find === true && deck().up?.lost === vid(2) && deck().up?.by === "p3" && deck().reqs.map((r) => r.text).join() === "Three" && heard() === "One", "back up next, nobody having heard it; what was up next waits after it");
  ok(!sc("songdone", { id: two.id }), "the big screen's word that it's over, on its heels: nothing more");
  sc("found", { id: two.id, yt: [vid(12), "Two (Official)", "Band"] });
  land();
  ok(deck().song?.yt === vid(12) && deck().song?.by === "p3" && heard() === "One,Two" && deck().up?.text === "Three", "another found: on, then the one that waited");
  // none found: the room doesn't wait for ever
  sc("nosong", { id: deck().up!.id });
  sc("songdone", { id: deck().song!.id });
  sc("found", { id: deck().up!.id });
  ok(deck().up?.text === "Three" && deck().up?.ytNo === true && !deck().up?.find, "none found: said so");
  const ready = () => sc("decks", { a: deck().a, b: deck().b });
  ready();
  land();
  ok(deck().now?.text === "Three" && deck().song === null, "the DJ's remix in its place");
  // no word from the big screen at all
  advance(DECK.reqGapMs);
  g("p2", "req", { yt: [vid(4), "Four", "Band"] });
  for (let i = 0; i < 90 && deck().up?.text !== "Four"; i++) advance(1000);
  sc("nosong", { id: deck().up!.id });
  ready();
  advance(DECK.findMs + 100);
  land();
  ok(deck().now?.text === "Four", `nothing heard back: on it goes (${deck().now?.text})`);
  // one player, one video: with a song on, the next one's is first tried between the two, its quiet
  // switch on the way already (what mostly happens). That's called off till the other one's found
  g("p1", "req", { yt: [vid(5), "Five", "Band"] });
  for (let i = 0; i < 90 && deck().up?.text !== "Five"; i++) advance(1000);
  for (let i = 0; i < 90 && !deck().drop; i++) advance(500);
  const five = deck().up!;
  ok(!!deck().drop?.quiet && five?.yt === vid(5) && sc("nosong", { id: five.id }) && deck().drop === null && deck().up?.find === true && deck().up?.lost === vid(5), "refused with its switch on the way: called off, another to be found");
  advance(2500);
  ok(!deck().drop && deck().up?.id === five.id, "the DJ plays on meanwhile");
  ok(sc("found", { id: five.id, yt: [vid(15), "Five (Live)", "Band"] }) && !!deck().drop?.quiet && deck().drop!.at - clock < 6000, "found, and nothing on: straight in");
  land();
  ok(deck().song?.yt === vid(15) && deck().now?.text === "Five", "whole, not a remix, not skipped");
  // a screen YouTube plays nothing on (its robot check, a country): two searches, then no more
  sc("len", { id: deck().song!.id, s: 200 });
  const refuse = (n: number) => {
    advance(DECK.reqGapMs);
    g("p2", "req", { yt: [vid(n), `N${n}`, "Band"] });
    for (let i = 0; i < 400 && deck().up?.text !== `N${n}`; i++) {
      if (deck().song) sc("songdone", { id: deck().song!.id });
      advance(1000);
    }
    const id = deck().up!.id;
    sc("nosong", { id });
    const asked = deck().up?.find === true;
    if (asked) {
      sc("found", { id, yt: [vid(n + 50), `N${n} (Live)`, "Band"] });
      sc("nosong", { id });
    }
    ok(deck().up?.id === id && deck().up?.ytNo === true && !deck().up?.find, `N${n}: refused, the remix`);
    ready();
    land();
    return asked;
  };
  ok(refuse(21) && refuse(22) && !refuse(23), "two found and refused as well: the third isn't looked for");
  advance(DECK.reqGapMs);
  g("p2", "req", { yt: [vid(31), "Plays", "Band"] });
  for (let i = 0; i < 400 && deck().song?.yt !== vid(31); i++) advance(1000);
  ok(sc("len", { id: deck().song!.id, s: 200 }), "one plays after all");
  ok(refuse(24), "looked for again");
  ok(v().phase !== "end", "the night's still on");
});

test("dj: a song of the DJ's own choosing that won't play here (Dec 26): another of its songs, no search, no trip to YouTube", () => {
  const { g, sc, deck, land, advance } = dec21("OWNS", ["Amy", "Ben"]);
  sc("juke", { on: true });
  const auto = (n: number) => sc("req", { yt: [vid(n), `DJ ${n}`, "Band"], auto: true });
  // the one that opens the night, refused as it comes on
  ok(auto(1) && deck().song?.yt === vid(1), "the DJ's opening song");
  ok(sc("nosong", { id: deck().song!.id, out: true }) && !deck().song && !deck().up && deck().heard.length === 0, "refused: gone, nobody heard it, nothing to open on YouTube");
  advance(1000);
  ok(auto(2) && deck().song?.yt === vid(2), "the next it picks is on");
  // getting ready behind a song, one refused
  sc("len", { id: deck().song!.id, s: 200 });
  advance(DECK.reqGapMs);
  ok(auto(3) && deck().up?.yt === vid(3) && sc("nosong", { id: deck().up!.id, out: true }) && !deck().up && deck().song?.yt === vid(2), "one up next refused: gone, the song on goes on");
  // one asked for meanwhile takes its place
  advance(DECK.reqGapMs);
  auto(4);
  g("p1", "autonext", { on: true });
  const four = deck().up!.id;
  g("p2", "req", { yt: [vid(5), "Five", "Band"] });
  ok(deck().song?.yt === vid(5) || deck().up?.yt === vid(5), "a song asked for goes before it");
  ok(!sc("nosong", { id: four, out: true }) || deck().song?.yt === vid(5) || deck().up?.yt === vid(5), "and a late word about it changes nothing of that");
  // DJ 配歌: the list goes on with its next one
  const b = dec21("OWNP", ["Amy"]);
  b.sc("juke", { on: true });
  b.g("p1", "plan", { songs: [[vid(11), "P1", "B"], [vid(12), "P2", "B"], [vid(13), "P3", "B"]], name: ["派对", "Party"], say: ["走起", "Here we go"] });
  if (!b.deck().song) b.land();
  ok(b.deck().song?.yt === vid(11), "the DJ's list is on");
  ok(b.sc("nosong", { id: b.deck().song!.id, out: true }) && !b.deck().up?.out && !b.deck().up?.find && b.deck().heard.length === 0, "its first one refused: not opened on YouTube, not searched for");
  b.land();
  ok(b.deck().song?.yt === vid(12), "the list goes on with its next");
});

test("dj: a song to sing whose KTV version won't play here (Dec 26): the next version, and the next, the original last; then as any other", () => {
  const { g, sc, deck, land, advance } = dec21("KTVN", ["Amy", "Ben", "Cat"]);
  g("p2", "req", { yt: [vid(1), "晴天 KTV", "KTV"], sing: true });
  const id = deck().up!.id;
  const refused = (n: number) => sc("nosong", { id, out: true }) && deck().up?.find === true && deck().up?.lost === vid(n) && deck().up?.sing === true && deck().up?.by === "p2";
  const another = (n: number) => sc("found", { id, yt: [vid(n), `晴天 ${n}`, "KTV"] }) && deck().up?.yt === vid(n);
  ok(refused(1) && deck().up?.tries === 1 && another(2), "the first is kept to YouTube's own site: the next is looked for, still theirs to sing");
  ok(refused(2) && deck().up?.tries === 2 && another(3), "that one too: one more");
  ok(refused(3) && deck().up?.tries === DECK.singTries - 1 && another(4), "and the last look, for the original");
  land();
  ok(deck().song?.yt === vid(4) && deck().song?.sing === true && deck().song?.by === "p2", "on, theirs to sing");
  // refused as it comes on, not getting ready (one player, one video)
  sc("songdone", { id: deck().song!.id });
  ok(!deck().sung, "over in a moment: nobody sang");
  advance(DECK.reqGapMs);
  g("p3", "req", { yt: [vid(5), "Yellow karaoke", "Sing King"], sing: true });
  land();
  const two = deck().song!;
  ok(two.yt === vid(5) && sc("nosong", { id: two.id, out: true }) && deck().song === null && deck().up?.id === two.id && deck().up?.find === true && deck().up?.tries === 1, "as it came on: back up next, another looked for");
  ok(!deck().sung, "no applause for a song nobody heard");
  // all of them refused: YouTube itself has the last one
  for (const n of [6, 7, 8]) sc("found", { id: two.id, yt: [vid(n), `Yellow ${n}`, "X"] }) && sc("nosong", { id: two.id, out: true });
  ok(deck().up?.yt === vid(8) && deck().up?.out === true && !deck().up?.find, "all four: it's opened on YouTube");
  sc("songdone", { id: deck().song?.id ?? "" });
  land();
  sc("songdone", { id: deck().song!.id });
  // one from another app's playlist, in KTV 模式
  advance(DECK.reqGapMs);
  g("p1", "import", { from: "ne", names: [["Five", "Band"]], sing: true });
  for (let i = 0; i < 20 && !deck().up; i++) advance(500);
  const five = deck().up!;
  ok(five?.sing === true && sc("found", { id: five.id, yt: [vid(9), "Five KTV", "KTV"] }) && sc("nosong", { id: five.id, out: true }) && deck().up?.find === true && deck().up?.tries === 1, "one from a playlist to sing: its next version too");
});

test("dj: DJ 配歌 (Dec 21): a list someone had the DJ pick plays while no song asked for waits: anyone's goes first; none played twice; a new one in its place; its own player's or the host's to drop; over a pause, another set and the host's 自动放 switch", () => {
  const { g, sc, v, deck, nothing, land, advance, e } = dec21("PL21", ["Amy", "Ben", "Cat"]);
  const songs = (...n: number[]) => n.map((i) => [vid(i), `Song ${i}`, `Singer ${i}`]);
  const left = () => (v().plan?.songs ?? []).map((x) => x[1].slice(5)).join();
  ok(v().plan === null, "none to start with");
  ok(nothing(g("p2", "plan", {})) && nothing(g("p2", "plan", { songs: [] })) && nothing(g("p2", "plan", { songs: [["bad", "x", "y"], "no", null] })) && nothing(g("p2", "unplan")), "nonsense, or none to drop: nothing");
  const said = g("p2", "plan", { songs: [...songs(1, 2, 2, 3, 4, 5), ["nope", "x", "y"]], name: ["傻逼 爸妈也会唱", "Mom knows this one"], say: ["先放爸妈的老歌", "Mom and Dad first"] });
  ok(said.events.some((x) => x.k === "fx" && x.fx === "plan" && x.pid === "p2"), "the room hears of it");
  ok(v().plan!.n === 5 && v().plan!.by === "p2" && v().plan!.name?.zh === "** 爸妈也会唱" && v("p3").plan!.name?.en === "Mom knows this one", "each song once, only real ones; its name, word-filtered, everyone's to see");
  ok(v("p3").plan!.say?.zh === "先放爸妈的老歌" && v().plan!.say?.en === "Mom and Dad first", "and what the DJ says about it");
  ok(deck().up?.yt === vid(1) && deck().up?.auto === true && deck().up?.plan === true && left() === "2,3,4,5", `with nothing on, its first is up at once (${left()})`);
  land();
  ok(deck().song?.yt === vid(1) && deck().up?.yt === vid(2) && left() === "3,4,5", "on whole, the next up behind it");
  // a song asked for goes before it, and one of its own asked for is that player's, once
  g("p3", "req", { yt: [vid(20), "Cat's", "C"] });
  ok(deck().up?.yt === vid(20) && deck().reqs.map((r) => r.yt).join() === vid(2), "one asked for goes first; the DJ's waits after it");
  advance(DECK.reqGapMs);
  g("p1", "req", { yt: [vid(2), "Song 2", "Singer 2"] });
  ok(deck().reqs.length === 1 && deck().reqs[0].by === "p1" && !deck().reqs[0].auto, "one of the DJ's asked for: theirs, not there twice");
  advance(DECK.reqGapMs);
  g("p1", "req", { yt: [vid(4), "Song 4", "Singer 4"] });
  ok(left() === "3,5", `nor one still on the list (${left()})`);
  // the host's switch for the speaker's own picks leaves it be
  g("p1", "autonext", { on: false });
  ok(left() === "3,5", "自动放 off: a list someone asked for stays");
  const skipTo = (yt: string) => {
    for (let i = 0; i < 12 && deck().song?.yt !== yt; i++) {
      g("p1", "next");
      advance(DECK.ctlGapMs);
      land();
    }
    return deck().song?.yt === yt;
  };
  ok(skipTo(vid(20)) && skipTo(vid(2)) && skipTo(vid(4)), "the ones asked for, one after another");
  ok(skipTo(vid(3)) && deck().up?.yt === vid(5) && left() === "", "then the DJ's again");
  ok(v().plan?.name?.en === "Mom knows this one", "the last ones still know whose list they're off");
  ok(!deck().heard.filter((r) => r.plan).some((r) => r.by !== "table" && r.by !== deck().heard[0].by), "its songs are the table's, nobody's own");
  // a new one takes its place, without what the table's heard
  ok(nothing(g("p3", "unplan")), "someone else can't drop it");
  g("p3", "plan", { songs: songs(1, 2, 6, 7, 8, 9) });
  ok(v().plan!.by === "p3" && v().plan!.name === null && v().plan!.say === null && v().plan!.n === 4 && deck().up?.yt === vid(6) && !deck().reqs.some((r) => r.plan) && left() === "7,8,9", `in its place, the old one's gone, none heard tonight (${left()})`);
  ok(nothing(g("p2", "unplan", { yt: vid(7) })), "not Ben's now");
  g("p3", "unplan", { yt: vid(7) });
  ok(left() === "8,9" && nothing(g("p3", "unplan", { yt: vid(7) })), "one song off it, by whoever had it picked");
  // 暂停, then 播放
  g("p1", "pause");
  advance(60_000);
  ok(deck().up?.yt === vid(6), "paused, it waits");
  g("p1", "play");
  land();
  // the shared phone (the speaker's page) has one picked as the table's; another screen can't
  e.screenHello("other", true, "dj");
  sc("grid", { at: clock, bar: 0, bpm: 125 });
  ok(!e.screenAct("other", { x: "plan", songs: songs(11, 12) }) && !e.screenAct("other", { x: "unplan" }), "not another screen with the code");
  ok(sc("plan", { songs: songs(11, 12, 13) }) && left() === "12,13" && deck().up?.yt === vid(11), "the shared phone's");
  g("p1", "unplan");
  ok(left() === "" && deck().up === null && nothing(g("p1", "unplan")), "the host drops it all: nothing of it is left waiting");
  // before the music, and into another set
  const b = dec21("PL22", ["Amy", "Ben"], false);
  b.g("p2", "plan", { songs: songs(1, 2, 3) });
  ok(b.v().plan!.songs.length === 3 && b.deck().up === null, "before the music starts, it waits whole");
  b.sc("live", { source: "fake" });
  ok(b.deck().up?.yt === vid(1), "and starts the night");
  b.g("p1", "phase", { phase: "end" });
  ok(nothing(b.g("p2", "plan", { songs: songs(5, 6) })), "none for a night that's over");
  b.g("p1", "again");
  ok(b.v().plan!.songs.length === 2, "another set goes on with it");
});

test("rogue: the bathroom pass can be snatched (Steve, 12-31)", () => {
  type RV = Extract<GameView, { id: "rogue" }>;
  const open = (n = 4) => {
    const t = setup(n);
    t.act("p0", { a: "start", game: "rogue" });
    const s = t.eng.d.game!.s as { deck: number[]; holders: Record<string, string>; wcUsed: boolean; tried?: string[] };
    s.holders.wc = "p1";
    const rv = (pid = "p0") => t.view<RV>(pid);
    const it = () => {
      const i = rv().interrupt;
      return i?.kind === "snatch" ? i : null;
    };
    /** somebody goes after it and the holder takes them on: both stand ready, and the word comes `opens - clock` from now */
    const set = (by: string) => {
      t.g(by, "snatch");
      t.g(it()!.holder, "take");
      return it()!;
    };
    const last = () => t.pens()[t.pens().length - 1];
    return { t, s, rv, it, set, last };
  };

  // the 8 as it comes: its holder keeps the pass, the others may come for it
  {
    const { t, s, rv } = open();
    s.holders = {};
    s.wcUsed = true;
    s.tried = ["p2>p0"];
    s.deck.push(7); // the eight of spades
    t.g("p0", "draw");
    ok(rv().holders.wc === "p0" && !rv().wcUsed && rv().tried?.length === 0, "a new 8: a fresh pass, and everyone's one try with it");
  }

  // the challenger is faster by their own phone's clock, though their tap comes in after the holder's
  {
    const { t, s, rv, it, set, last } = open();
    t.g("p1", "snatch");
    ok(!it(), "nobody snatches their own pass");
    t.g("p2", "snatch");
    ok(it()?.by === "p2" && it()?.holder === "p1" && it()?.phase === "dare" && it()!.endsAt === clock + SNATCH_MS.dare, "p2 is after p1's pass: will p1 take them on?");
    ok(rv().tried?.join() === "p2", "that was p2's one try at p1");
    const turn = rv().turn;
    t.g(turn, "draw");
    t.g("p1", "wc");
    t.g("p3", "snatch");
    ok(rv().card === null && !rv().wcUsed && it()?.by === "p2", "the table waits: no card, no going now, nobody else cuts in");
    t.g("p2", "take");
    t.g("p2", "slap", { ms: 100 });
    ok(it()?.phase === "dare", "only its holder can take it up, and nobody slaps before that");
    t.g("p1", "take");
    const w = it()!;
    ok(w.phase === "set" && w.opens >= clock + SNATCH_MS.tense[0] && w.opens <= clock + SNATCH_MS.tense[1] && w.endsAt === w.opens + SNATCH_MS.slap, `the word comes when it comes (${w.opens - clock} ms)`);
    const before = t.pens().length;
    t.advance(w.opens - clock + 330);
    t.g("p1", "slap", { ms: 310 });
    ok(it()?.phase === "set" && !Object.keys(it()!.slaps).length, "one slap in: the other's may be on its way, and nobody is told how fast it was");
    t.g("p3", "slap", { ms: 1 });
    t.advance(200);
    t.g("p2", "slap", { ms: 250 });
    ok(it()?.phase === "done" && it()?.won === "p2" && it()?.why === "slow" && it()?.slaps.p1 === 310 && it()?.slaps.p2 === 250, "p2's hand was faster, whatever the lines did");
    ok(s.holders.wc === "p2" && !rv().wcUsed && t.pens().length === before, "the pass is p2's, still good for a visit; the penalty waits until everyone has seen it");
    ok(rv().tried?.length === 0, "nobody has tried p2 yet");
    t.advance(SNATCH_MS.won + 20);
    ok(!it() && last().who.join() === "p1" && last().kind === "sip" && last().note?.zh === "抢票：慢了一步", "then the slower one drinks, and the table goes on");
    // p1 comes for it back: a new holder, so a new try. p2 can't then come for p1 again
    const w2 = set("p1");
    t.advance(w2.opens - clock + 260);
    t.g("p1", "slap", { ms: 240 });
    t.g("p2", "slap", { ms: 260 });
    ok(s.holders.wc === "p1", "and back again");
    t.advance(SNATCH_MS.won + 20);
    ok(rv().tried?.join() === "p2", "p2 has had their go at p1");
    t.g("p2", "snatch");
    ok(!it(), "so they can't go on for ever");
  }

  // as fast as each other: it stays; too early: the other one's
  {
    const { t, s, it, set, last } = open();
    let w = set("p2");
    t.advance(w.opens - clock + 300);
    t.g("p2", "slap", { ms: 280 });
    t.g("p1", "slap", { ms: 280 });
    ok(it()?.won === "p1" && s.holders.wc === "p1", "as fast as each other: its holder keeps it");
    t.advance(SNATCH_MS.won + 20);
    ok(last().who.join() === "p2", "and the challenger drinks");
    w = set("p3");
    t.advance(500);
    t.g("p1", "slap", { early: true });
    ok(it()?.phase === "done" && it()?.why === "early" && it()?.won === "p3" && s.holders.wc === "p3", "the holder couldn't wait for the word: the pass is gone");
    t.g("p3", "slap", { early: true });
    ok(it()?.won === "p3", "the first to jump the gun is the one who did");
    t.advance(SNATCH_MS.won + 20);
    ok(last().who.join() === "p1" && last().note?.zh === "抢票：抢跑了", "too early drinks too");
    w = set("p0");
    t.advance(w.opens - clock - 900);
    t.g("p0", "slap", { ms: 5 });
    ok(it()?.why === "early" && it()?.won === "p3", "a phone that says it was in time, a second before the word, was not");
  }

  // one slaps and the other never does; neither does; the holder never answers, or lets them have it
  {
    const { t, s, rv, it, set } = open();
    const w = set("p2");
    t.advance(w.opens - clock + 400);
    t.g("p2", "slap", {});
    ok(it()?.phase === "set", "a slap with no time on it goes by when it came in");
    t.advance(SNATCH_MS.line + 20);
    ok(it()?.won === "p2" && it()?.slaps.p2 === 400, "the other one's never came: the pass is p2's");
    t.advance(SNATCH_MS.won + 20);
    const n = t.pens().length;
    const w2 = set("p3");
    t.advance(w2.endsAt - clock + 20);
    ok(it()?.why === "nobody" && it()?.won === "p2", "nobody slapped: it stays where it was");
    t.advance(SNATCH_MS.won + 20);
    ok(!it() && t.pens().length === n && rv().holders.wc === "p2", "and nobody drinks");
    t.g("p1", "snatch");
    t.advance(SNATCH_MS.dare + 20);
    ok(it()?.why === "given" && s.holders.wc === "p1", "the holder never answers: it goes without a fight");
    t.advance(SNATCH_MS.won + 20);
    t.g("p0", "snatch");
    t.g("p1", "take", { no: true });
    ok(it()?.why === "given" && s.holders.wc === "p0", "or they let them have it");
    t.advance(SNATCH_MS.won + 20);
    ok(!it() && t.pens().length === n, "and nobody drinks for that either");
  }

  // when it can't be snatched
  {
    const { t, s, rv, it } = open();
    s.wcUsed = true;
    t.g("p2", "snatch");
    ok(!it(), "a used pass isn't worth it");
    s.wcUsed = false;
    t.eng.setOnline("p1", false);
    t.g("p2", "snatch");
    ok(!it() && !rv().tried?.length, "nor can it be taken behind the back of a phone that is asleep");
    t.eng.setOnline("p1", true);
    t.g("p0", "house", { rank: "8", id: "wc" });
    ok(rv().house?.["8"] === "wc" && s.holders.wc === "p1", "the host has the 8 played the old way: the pass stays with whoever has it");
    t.g("p2", "snatch");
    ok(!it(), "and nobody can take it");
    t.g("p0", "house", { rank: "8", id: "snatch" });
    ok(!rv().house?.["8"], "back to the usual way");
    t.g("p2", "snatch");
    ok(it()?.by === "p2", "and it can be again");
    t.g("p0", "house", { rank: "8", id: "sides" });
    ok(s.holders.wc === "p1" && it()?.phase === "dare", "the 8 waits with its other ways while two people are at it");
    t.act("p1", { a: "leave" });
    ok(!it() && !s.holders.wc, "the holder leaves: the fight is off, and the pass goes with them");
    // a round with a clock isn't interrupted
    s.holders.wc = "p2";
    (t.eng.d.game!.s as { phase: string }).phase = "garden";
    t.g("p3", "snatch");
    ok(!it(), "nor while a round is on");
  }
});

console.log(failures ? `\n${failures} failure(s)` : "\nall passed");
process.exit(failures ? 1 : 0);
