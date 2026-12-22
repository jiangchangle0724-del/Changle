// 闯关 (room/levels.ts): thirty-two levels that can all be played, how a goal is judged and when a level is
// over, what a phone keeps of it (client/levels.ts), and that only practice can play one.
import assert from "node:assert/strict";
import test from "node:test";
import { ARENAS, BLACKOUT_MS, FEAST_POINTS, SIMULATION_STEP_MS as step, characterForOwner, momentAt, type MatchState } from "../src/engine";
import { GAUNTLET_SEATS } from "../src/room/gauntlet";
import { CHAPTER, isLimit, judge, judgeGauntlet, LEVELS, levelAt, settled, starsOf, type GoalNow, type LevelSpec } from "../src/room/levels";
import type { RoomView, ServerMsg } from "../src/room/protocol";
import { Room } from "../src/room/room";
import { STRINGS } from "../src/client/i18n";

const kept = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) };
const { afterTry, allStars, goalCount, goalText, hatsWon, isOpen, LET_BY, loadLevels, rivalsOf, savedHat, saveHat, starCount, toHat, twistsOf, whereNow } = await import("../src/client/levels");

const ME = "practice-you";
let clock = 1_800_000_000_000;
/** A room of one, as practice makes it, on this level: the clock already running. */
function onLevel(id: number, seed = 7): { room: Room; now: number; me: () => NonNullable<ReturnType<typeof characterForOwner>>; run: (ms: number) => void; view: () => RoomView } {
  clock += 1_000_000;
  const room = Room.create("0000", clock, seed, {});
  room.st.settings.penalties = false;
  room.st.settings.match = false;
  room.join(ME, "Me", "zh", "player", clock);
  room.claimHost(clock);
  room.playLevel(id, clock, false);
  const at = { room, now: room.st.game!.startedAt + step, me: () => characterForOwner(room.st.game!, ME)!, run: (ms: number) => { for (let t = 0; t < ms; t += step) { at.now += step; room.advance(at.now); } }, view: () => room.view(ME, "player", at.now) };
  room.advance(at.now);
  return at;
}
const spec = (id: number): LevelSpec => levelAt(id)!;
const states = (goals: readonly GoalNow[]) => goals.map((goal) => goal.state);

test("thirty-two levels, eight to a place, each one that can be played and won", () => {
  assert.equal(LEVELS.length, 32);
  LEVELS.forEach((level, index) => {
    const id = index + 1;
    assert.equal(level.arena, ARENAS[Math.floor(index / CHAPTER)], `level ${id} is in its chapter's place`);
    const players = level.rivals.length + 1;
    assert.ok(players >= 2 && players <= GAUNTLET_SEATS, `level ${id}: ${players} players`);
    // (the floor and the pictures hold twenty-six)
    assert.ok((level.crowd ?? 18) + players <= 26, `level ${id}: too many bodies`);
    const [main, ...rest] = level.goals;
    // what it takes must be there to be had, and the other two something else
    if (level.fists !== undefined && main.k === "tags") assert.ok(level.fists > main.n, `level ${id}: more punches than rivals to spot`);
    if (level.hearts && main.k === "hidden") assert.fail(`level ${id}: hearts say it already`);
    for (const goal of rest) assert.ok(goal.k !== main.k || goal.n !== main.n, `level ${id}: the same goal twice`);
    for (const goal of level.goals) {
      if (goal.k === "top") assert.ok(goal.n < players, `level ${id}: everyone's in the top ${goal.n}`);
      if (goal.k === "worn") assert.ok(level.play === "crown" && goal.n < level.crown!, `level ${id}: the crown is over before that`);
      if (goal.k === "fast") assert.ok(goal.n < (level.seconds ?? Infinity), `level ${id}: the whole time is fast`);
      if (["passes", "burnt"].includes(goal.k)) assert.equal(level.play, "hot", `level ${id}`);
      if (goal.k === "still") assert.equal(level.play, "statues", `level ${id}`);
      if (["tags", "quest", "clean", "fists"].includes(goal.k)) assert.equal(level.play, "classic", `level ${id}`);
    }
    if (level.twists?.includes("dark")) assert.equal(level.arena, "metro", `level ${id}: only the station's lights go out`);
    if (level.twists?.includes("hold")) assert.ok(isLimit(main.k) && level.seconds, `level ${id}: hiding until time's up`);
    // and all of it has its words
    for (const text of [STRINGS[`lv${id}`]?.join(), ...level.goals.map((goal) => goalText(level, goal)), ...twistsOf(level).flatMap((twist) => [twist.name, twist.why]), ...rivalsOf(level).map((rival) => rival.text)]) assert.ok(text && !/undefined|\{/.test(text), `level ${id}: ${text}`);
  });
  assert.equal(LEVELS.at(-1)!.play, "gauntlet");
});

test("a level is over the moment it's won: the last rival spotted, the other goals kept", () => {
  const at = onLevel(3);
  assert.equal(at.view().level?.id, 3);
  assert.deepEqual(states(at.view().level!.goals), ["open", "open", "open"]);
  assert.equal(at.view().level?.hearts, 3);
  at.me().score = 1;
  at.run(200);
  assert.equal(at.room.st.game!.phase, "playing", "one to go");
  at.me().score = 2;
  at.run(100);
  const view = at.view();
  assert.equal(view.phase, "over");
  assert.deepEqual(view.level?.end, { passed: true, stars: [true, true, true] });
  assert.equal(view.result?.youWon, true);
});

test("hearts: punched three times and it's lost, however many are spotted; a broken limit costs its star only", () => {
  const at = onLevel(3);
  at.me().tagged = 1;
  at.run(100);
  assert.deepEqual(states(at.view().level!.goals), ["open", "lost", "open"]);
  assert.equal(at.view().level?.hearts, 2);
  at.me().tagged = 3;
  at.run(100);
  assert.equal(at.view().phase, "over");
  assert.deepEqual(at.view().level?.end, { passed: false, stars: [false, false, false] });
  assert.equal(at.view().level?.hearts, 0);
  // the points of the side quest are no rivals spotted
  const fed = onLevel(3);
  fed.me().score = FEAST_POINTS;
  fed.me().feasts = 1;
  assert.equal(judge(spec(3), fed.room.st.game!, ME, fed.now)[0].have, 0);
});

test("a second star that's more of the same keeps the round going; only so many punches run out", () => {
  const at = onLevel(7);
  assert.equal(at.view().level?.fists, 5);
  at.me().score = 1;
  at.run(300);
  assert.equal(at.view().phase, "playing", "through, and one more would be another star");
  assert.equal(at.view().level?.goals[0].state, "done");
  // five punches, and a sixth that doesn't come
  for (let punch = 0; punch < 6; punch++) {
    // (out of the corner of the floor, at nobody)
    Object.assign(at.me(), { x: 3, y: 4, facing: Math.PI });
    at.room.handle(ME, { t: "punch" }, at.now);
    at.run(1_600);
    if (at.room.st.game!.phase === "over") break;
  }
  assert.equal(at.me().punches, 5);
  assert.equal(at.view().level?.fists, 0);
});

test("hiding lasts until time's up, and then it's won; found once too often, it's lost there and then", () => {
  const held = onLevel(11);
  held.run(1_000);
  held.room.st.game!.endsAt = held.now + 500;
  held.run(700);
  assert.equal(held.view().phase, "over");
  assert.equal(held.view().level?.end?.passed, true);
  assert.equal(held.view().result?.youWon, true, "whoever has the most points");
  const found = onLevel(11);
  found.me().tagged = 2;
  found.run(100);
  assert.equal(found.view().phase, "over");
  assert.equal(found.view().level?.end?.passed, false);
});

test("the side quest counts spot by spot, all of its rounds", () => {
  const at = onLevel(30);
  at.me().bites = 0b0101;
  at.me().feasts = 1;
  const [quest] = judge(spec(30), at.room.st.game!, ME, at.now);
  assert.equal(quest.have, 6);
  assert.equal(goalCount(spec(30), quest), "6/12");
  assert.equal(quest.state, "open");
});

test("a place in the first two: settled in the dumpling's rounds once two are left, in the walk once you're home", () => {
  const hot = onLevel(4);
  const two = { ...hot.room.st.game!, fallen: [hot.room.st.game!.roster!.find((owner) => owner !== ME)!] } as MatchState;
  assert.deepEqual(states(judge(spec(4), two, ME, hot.now)), ["done", "open", "open"]);
  const out = { ...hot.room.st.game!, fallen: [ME] } as MatchState;
  assert.deepEqual(states(judge(spec(4), out, ME, hot.now)), ["lost", "lost", "lost"]);
  const walk = onLevel(2);
  const rival = walk.room.st.game!.roster!.find((owner) => owner !== ME)!;
  assert.deepEqual(states(judge(spec(2), { ...walk.room.st.game!, home: [rival] } as MatchState, ME, walk.now)), ["open", "open", "lost"]);
  assert.deepEqual(states(judge(spec(2), { ...walk.room.st.game!, home: [rival, ME] } as MatchState, ME, walk.now)), ["done", "open", "lost"]);
  assert.equal(settled([{ k: "top", n: 2, have: 2, state: "done" }, { k: "still", n: 0, have: 0, state: "open" }, { k: "top", n: 1, have: 2, state: "lost" }]), "through");
  // the last level: by the place in the whole gauntlet
  assert.deepEqual(states(judgeGauntlet(spec(32), 8, 3, false)), ["done", "lost", "lost"]);
  assert.deepEqual(starsOf(judgeGauntlet(spec(32), 1, 1, true)).stars, [true, true, true]);
});

test("the last train: the station's lights go out by themselves, again and again", () => {
  const at = onLevel(9);
  let dark = 0;
  let was = false;
  for (let t = 0; t < 60_000; t += step) {
    at.run(step);
    const out = momentAt(at.room.st.game!, at.now)?.kind === "blackout";
    if (out && !was) dark++;
    was = out;
  }
  assert.ok(dark >= 4, `${dark} times in a minute, each ${BLACKOUT_MS} ms`);
});

test("everyone dressed alike, few or many about, a level's own punches: only what the level says", () => {
  assert.equal(onLevel(17).view().level?.look, 3);
  const crowd = (id: number) => onLevel(id).room.st.game!.characters.filter((body) => body.kind === "npc").length;
  assert.equal(crowd(14), 9);
  assert.equal(crowd(23), 22);
  assert.equal(onLevel(14).view().level?.fists, undefined);
});

test("only practice plays a level: a room takes no notice, and its views have none", () => {
  const room = Room.create("1234", clock, 5, {});
  room.join("a".repeat(24), "A", "zh", "player", clock);
  room.handle("a".repeat(24), { t: "level", id: 3, card: true }, clock);
  assert.equal(room.st.level, undefined);
  assert.equal(room.st.game, null);
  assert.equal("level" in room.view("a".repeat(24), "player", clock), false);
});

test("what a phone keeps: stars from every try, the next level once this one's through, or after three tries", () => {
  kept.clear();
  let records = loadLevels();
  assert.equal(records.length, 32);
  assert.equal(whereNow(records), 1);
  assert.equal(isOpen(records, 2), false);
  records = afterTry(records, 1, { passed: true, stars: [true, false, true] });
  records = afterTry(records, 1, { passed: true, stars: [true, true, false] });
  assert.equal(starCount(records[0]), 3, "a star once earned stays");
  assert.equal(whereNow(records), 2);
  // lost: no stars, and after three times the one after it opens
  for (let lost = 0; lost < LET_BY; lost++) {
    assert.equal(isOpen(records, 3), false);
    records = afterTry(records, 2, { passed: false, stars: [false, false, false] });
  }
  assert.equal(isOpen(records, 3), true);
  assert.equal(whereNow(records), 3, "on to the next one; the one skipped stays open");
  assert.equal(isOpen(records, 2), true);
  assert.equal(allStars(records), 3);
  assert.deepEqual(loadLevels(), records, "kept on the phone");
  // rubbish in the storage: from the start
  for (const rubbish of ["", "{", "null", "[1,2]", '[[9,-1],["x"]]', '{"a":1}']) {
    kept.set("hc.levels", rubbish);
    assert.equal(loadLevels().length, 32);
    assert.ok(loadLevels().every((record) => record.stars >= 0 && record.stars <= 7 && record.lost >= 0), rubbish);
  }
  // all of them through: the first that's short of a star
  const all = LEVELS.map((_, index) => ({ stars: index === 4 ? 3 : 7, lost: 0 }));
  assert.equal(whereNow(all), 5);
  assert.equal(whereNow(all.map((record) => ({ ...record, stars: 7 }))), 32);
});

test("hats: a place's is yours once all eight of its levels are through, and only then can it be kept on", () => {
  kept.clear();
  let records = loadLevels();
  const pass = { passed: true, stars: [true, false, false] };
  for (let id = 1; id < CHAPTER; id++) records = afterTry(records, id, pass);
  assert.equal(toHat(records, 1), 1);
  assert.deepEqual(hatsWon(records), []);
  saveHat(1);
  assert.equal(savedHat(), 0, "not yours yet");
  records = afterTry(records, CHAPTER, pass);
  assert.deepEqual(hatsWon(records), [1]);
  assert.equal(savedHat(), 1);
  assert.equal(toHat(records, 2), CHAPTER);
  // (one skipped on the way keeps its place's hat back until it's played)
  records = LEVELS.map((_, index) => ({ stars: index === 11 ? 0 : 1, lost: 0 }));
  assert.deepEqual(hatsWon(records), [1, 3, 4]);
  for (const rubbish of ["", "9", "-1", "1.5", "hat", "null"]) {
    kept.set("hc.hat", rubbish);
    assert.equal(savedHat(), 0, rubbish);
  }
  kept.clear();
});

test("a hat goes with its player into a room, for everyone to see; one there isn't is taken off, a computer has none", () => {
  clock += 1_000_000;
  const room = Room.create("0000", clock, 7, {});
  const [ari, bo, tv] = ["hats-ari", "hats-bo", "hats-tv"].map((id) => id.padEnd(16, "0"));
  room.join(ari, "A", "zh", "player", clock);
  room.join(bo, "B", "zh", "player", clock);
  const hats = (viewer: string, role: "player" | "screen" = "player") => room.view(viewer, role, clock).players.map((player) => player.hat ?? 0);
  assert.deepEqual(hats(ari), [0, 0]);
  room.takeDirty();
  room.handle(bo, { t: "hat", hat: 3 }, clock);
  assert.equal(room.takeDirty(), true, "everyone's told");
  room.handle(bo, { t: "hat", hat: 3 }, clock);
  assert.equal(room.takeDirty(), false, "the same again is no news");
  assert.deepEqual(hats(ari), [0, 3]);
  room.join(tv, "TV", "zh", "screen", clock);
  assert.deepEqual(hats(tv, "screen"), [0, 3]);
  // through a round (a gauntlet's empty places are computers', bareheaded), and a page loaded again
  room.claimHost(clock);
  room.handle(ari, { t: "play", play: "gauntlet" }, clock);
  room.handle(ari, { t: "start" }, clock);
  assert.deepEqual(hats(ari).sort(), [0, 0, 0, 0, 0, 0, 0, 3]);
  room.join(bo, "B", "zh", "player", clock);
  assert.ok(hats(ari).includes(3));
  for (const hat of [9, -1, 1.5, "2", null, undefined, {}] as unknown as number[]) {
    room.handle(bo, { t: "hat", hat: 2 }, clock);
    room.handle(bo, { t: "hat", hat }, clock);
    assert.ok(hats(ari).every((on) => on === 0), String(hat));
  }
});

test("a 团子 with a hat on: every hat over its head, inside what a marker, a name and a place leave for it; a crown goes on instead", async () => {
  const { dangoShapes, HATS } = await import("../src/client/dango");
  const { STRINGS: words } = await import("../src/client/i18n");
  const bare = dangoShapes("happy").length;
  for (const hat of HATS) {
    assert.ok(words[`hat${hat}` as keyof typeof words], `hat ${hat} has a name`);
    const shapes = dangoShapes("happy", false, hat);
    assert.ok(shapes.length > bare, `hat ${hat} is drawn`);
    assert.deepEqual(dangoShapes("happy", true, hat), dangoShapes("happy", true), "a crown instead");
    // (where each of its strokes begins: from 13 over the square down to its eyes)
    for (const { d } of shapes.slice(bare - 1)) for (const [, x, y] of d.matchAll(/M(-?[\d.]+)[ ]?(-?[\d.]+)/g)) assert.ok(+x >= -2 && +x <= 60 && +y >= -13 && +y <= 24, `hat ${hat}: ${x} ${y}`);
  }
});

test("practice: a level from the address, the next from its results, and out to the map in the middle of one", async () => {
  let now = clock + 5_000_000;
  let tick: (() => void) | null = null;
  const real = Date.now;
  (globalThis as { window?: unknown }).window = { setInterval: (fn: () => void) => ((tick = fn), 1), clearInterval: () => {} };
  (globalThis as { location?: unknown }).location = { search: "?level=5" };
  Date.now = () => now;
  try {
    const { openPractice } = await import("../src/client/practice");
    let view: RoomView | null = null;
    const connection = openPractice("zh", "我", (message: ServerMsg) => void (message.t === "view" && (view = message.view)), () => {});
    const seen = () => view as RoomView | null;
    assert.equal(seen()?.level?.id, 5);
    assert.equal(seen()?.phase, "playing");
    connection.send({ t: "lobby" });
    assert.equal(seen()?.phase, "lobby", "nobody else to wait for");
    connection.send({ t: "level", id: 6, card: true });
    assert.equal(seen()?.level?.id, 6);
    assert.equal(seen()?.game?.mode, "crown");
    assert.equal(seen()?.players.length, 3);
    connection.send({ t: "lobby" });
    // and a round of whatever you like is no level
    connection.send({ t: "play", play: "hot" });
    connection.send({ t: "vote", arena: "market" });
    connection.send({ t: "start" });
    now += step;
    (tick as (() => void) | null)?.();
    assert.equal(seen()?.level, undefined);
    assert.equal(seen()?.game?.mode, "hot");
    assert.equal(seen()?.players.length, 5);
    connection.close();
  } finally {
    Date.now = real;
    delete (globalThis as { location?: unknown }).location;
  }
});
