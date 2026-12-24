// 今日一关: a level a day, the same for everyone (room/daily.ts), what a phone keeps of it (client/today.ts) and a
// challenge in a link (room/challenge.ts).
import assert from "node:assert/strict";
import test from "node:test";
import { READY_MS } from "../src/engine";
import { isLimit, levelAt, LEVELS } from "../src/room/levels";
import { challengeCode, readChallenge, seconds } from "../src/room/challenge";
import { crowdOf, DAILIES, dailyAt, dailyId, dayIn, dayOf, dayStart, FIRST_DAY } from "../src/room/daily";
import { Room } from "../src/room/room";
import { todayCard } from "../src/server/today";
import { afterGo, beginGo, challengeLink, loadDays, recordOf, streakOf, weekOf, type Days } from "../src/client/today";

const ME = "practice-you";

test("a day begins at midnight in Vancouver, summer and winter", () => {
  assert.equal(dayOf(Date.parse("2026-12-24T07:00:00Z")), FIRST_DAY);
  assert.equal(dayOf(Date.parse("2026-12-24T06:59:59Z")), FIRST_DAY - 1);
  // (UTC-7 all year since March 2026)
  const july = dayOf(Date.parse("2027-07-01T07:00:00Z"));
  assert.equal(dayOf(Date.parse("2027-07-01T06:59:59Z")), july - 1);
  assert.equal(new Date(dayStart(july)).toISOString(), "2027-07-01T07:00:00.000Z");
});

test("every day has its level, and days next to each other differ", () => {
  assert.equal(DAILIES.length % 7, 0);
  for (let day = FIRST_DAY - 3; day < FIRST_DAY + DAILIES.length * 2; day++) {
    const [spec, next, after] = [dailyAt(day), dailyAt(day + 1), dailyAt(day + 2)];
    assert.ok(spec, `day ${day}`);
    assert.notEqual(spec.arena, next.arena, `days ${day} and ${day + 1} are at the same place`);
    assert.ok(!(spec.play === next.play && next.play === after.play), `three days of ${spec.play} from ${day}`);
    assert.equal(dayIn(dailyId(day)), day);
    assert.equal(levelAt(dailyId(day)), spec);
  }
  assert.equal(dayIn(LEVELS.length), null);
});

test("a day's level ends the moment its first goal is reached: the other two only watch how", () => {
  for (const { goals, play, arena } of DAILIES) {
    assert.ok(!isLimit(goals[0].k), `${arena} ${play}`);
    assert.ok(isLimit(goals[1].k) && goals[2].k === "fast" && goals[2].n >= 30, `${arena} ${play}`);
  }
});

test("everyone's first go meets the same crowd, and the second go another", () => {
  const crowd = (now: number, day: number, go: number) => {
    const room = Room.create("0000", now, Math.floor(Math.random() * 1e9), {});
    room.st.settings.penalties = false;
    room.st.settings.match = false;
    room.join(ME, "Me", "zh", "player", now);
    room.claimHost(now);
    room.playLevel(dailyId(day), now, false, crowdOf(day, go));
    return room.st.game!.characters.map(({ x, y, kind, ownerId }) => [Math.round(x * 10), Math.round(y * 10), kind, ownerId ?? ""].join(" "));
  };
  assert.deepEqual(crowd(1_000_000, FIRST_DAY, 0), crowd(987_654_321, FIRST_DAY, 0));
  assert.notDeepEqual(crowd(1_000_000, FIRST_DAY, 0), crowd(1_000_000, FIRST_DAY, 1));
  assert.notEqual(crowdOf(FIRST_DAY, 0), crowdOf(FIRST_DAY + 1, 0));
});

test("how long it took is told once it's over, from 开始", () => {
  let now = 5_000_000;
  const room = Room.create("0000", now, 7, {});
  room.st.settings.penalties = false;
  room.join(ME, "Me", "zh", "player", now);
  room.claimHost(now);
  // (木头人 across the seawall: straight over, stopping when it says)
  const day = FIRST_DAY + DAILIES.findIndex((spec) => spec.play === "statues");
  room.playLevel(dailyId(day), now, false, crowdOf(day, 0));
  const began = now + READY_MS;
  for (let step = 0; step < 6_000 && !room.st.levelEnd; step++) {
    now += 50;
    const { game } = room.view(ME, "player", now);
    room.handle(ME, { t: "move", x: game?.beat && game.beat.phase === "stop" ? 0 : 1, y: 0 }, now);
    room.advance(now, true);
  }
  const { end } = room.view(ME, "player", now).level!;
  assert.ok(end?.passed);
  assert.equal(end.ms, now - began);
  assert.ok(end.ms > 15_000 && end.ms < 180_000, `${end.ms}`);
});

const through = (ms: number, stars = [true, false, false]) => ({ passed: true, stars, ms });
const lost = { passed: false, stars: [false, false, false], ms: 9_000 };

test("a day keeps its quickest go and every star, and the days running are counted", () => {
  let days: Days = {};
  const go = (day: number, end: Parameters<typeof afterGo>[2], today = day) => (days = afterGo(beginGo(days, day), day, end, today));
  go(100, lost);
  assert.deepEqual(recordOf(days, 100), { ms: 0, stars: 0, goes: 1 });
  go(100, through(52_340, [true, true, false]));
  go(100, through(61_000, [true, false, true]));
  go(100, lost);
  assert.deepEqual(recordOf(days, 100), { ms: 52_340, stars: 7, goes: 4 });
  assert.equal(streakOf(days, 100), 1);
  // (tomorrow still to be played doesn't break it; a day left out does)
  assert.equal(streakOf(days, 101), 1);
  assert.equal(streakOf(days, 102), 0);
  go(101, through(40_000));
  go(103, through(40_000));
  assert.equal(streakOf(days, 103), 1);
  // (made up for later: it's through, but the days running are the ones played on their day)
  go(102, through(40_000), 103);
  assert.equal(recordOf(days, 102).late, true);
  assert.equal(streakOf(days, 103), 1);
  go(104, through(40_000));
  assert.equal(streakOf(days, 104), 2);
  // (and one got through on its day stays so, played again the day after)
  go(104, through(30_000), 105);
  assert.deepEqual(recordOf(days, 104), { ms: 30_000, stars: 1, goes: 2 });
  assert.equal(seconds(52_390), "52.3");
  go(200, through(1_000));
  assert.deepEqual(Object.keys(days), ["200"]);
});

test("its page shows the last seven days, or in the first week the days to come", () => {
  assert.deepEqual(weekOf(FIRST_DAY), [0, 1, 2, 3, 4, 5, 6].map((day) => FIRST_DAY + day));
  assert.deepEqual(weekOf(FIRST_DAY + 3)[0], FIRST_DAY);
  assert.deepEqual(weekOf(FIRST_DAY + 40), [34, 35, 36, 37, 38, 39, 40].map((day) => FIRST_DAY + day));
});

test("what a phone kept is read back, whatever else is there", () => {
  const kept = new Map<string, string>();
  Object.assign(globalThis, { localStorage: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value) } });
  try {
    assert.deepEqual(loadDays(), {});
    let days = afterGo(beginGo({}, 20_811), 20_811, through(41_300, [true, true, true]), 20_811);
    days = beginGo(days, 20_812);
    days = afterGo(beginGo(days, 20_813), 20_813, through(50_000), 20_815);
    assert.deepEqual(loadDays(), days);
    kept.set("hc.today", '{"20811":[-5,99,"x"],"x":[1,1,1],"20812":7,"20813":[0,7,2,1]}');
    assert.deepEqual(loadDays(), { 20811: { ms: 0, stars: 0, goes: 0 }, 20813: { ms: 0, stars: 0, goes: 2 } });
    kept.set("hc.today", "[broken");
    assert.deepEqual(loadDays(), {});
  } finally {
    Reflect.deleteProperty(globalThis, "localStorage");
  }
});

test("a challenge travels in its link, and a link that's cut, changed or stale is none", () => {
  const now = dayStart(FIRST_DAY + 2) + 3_600_000;
  const challenge = { day: FIRST_DAY + 2, ms: 41_300, stars: 5, name: "小美" };
  const code = challengeCode(challenge);
  assert.match(code, /^[\w-]+$/);
  assert.deepEqual(readChallenge(code, now), challenge);
  assert.match(challengeLink(challenge), /^\/hide\/today\?c=[\w-]+&from=friend$/);
  assert.deepEqual(readChallenge(challengeCode({ ...challenge, name: "a|b\u0000 very long name indeed" }), now)?.name, "ab very long".slice(0, 12));
  assert.equal(readChallenge(code.slice(0, -3), now), null);
  assert.equal(readChallenge(challengeCode({ ...challenge, day: FIRST_DAY + 3 }), now), null);
  assert.equal(readChallenge(code, now + 8 * 86_400_000), null);
  // (a friend opens it the next morning: it's still good)
  assert.deepEqual(readChallenge(code, now + 86_400_000), challenge);
  for (const odd of [null, "", "?", "aGVsbG8", "x".repeat(300)]) assert.equal(readChallenge(odd, now), null);
});

test("a chat's words for the link: whose time it is to beat, in both languages, or what this is", () => {
  const now = dayStart(FIRST_DAY + 2);
  const card = (name: string) => todayCard(challengeCode({ day: FIRST_DAY + 2, ms: 41_390, stars: 1, name }), now);
  assert.deepEqual(card("小美"), { title: "小美 用了 41.3 秒，你能更快吗？", line: "藏在人群里 · 今日一关。小美 did today's level of Hide in the Crowd in 41.3 s. Can you beat that?" });
  assert.match(card("").title, /^朋友用了 41\.3 秒/);
  assert.match(card("").line, /A friend did/);
  for (const none of [null, "nonsense"]) assert.match(todayCard(none, now).title, /^今日一关/);
});
