// A call between places (跟外地的人视频): the hours when everyone is awake, the grid and the words by
// each reader's own clock, and what is said to the group. The world clock hands the cities over, so
// where the two have to agree they are held against each other.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import {
  addDays,
  aheadAt,
  awakeHours,
  callDays,
  CITIES,
  CITY_BY_ID,
  cleanPlaces,
  clockLink,
  columnsOf,
  deadlineAt,
  deadlineLabel,
  deadlineSoon,
  instant,
  inviteText,
  layOf,
  linkCard,
  momentAt,
  offClock,
  partsOf,
  readerOf,
  readerZone,
  resultText,
  resultWords,
  rollText,
  setDay,
  slotsOf,
  tally,
  toIcs,
  wallAt,
} from "../src/engine";
import type { Day, EventState, Hours, Person } from "../src/engine";
import { EventRoom, memoryStore } from "../src/room/event";

const WED = "2026-12-23";
const SAT = "2026-12-26";
const week = (from: Day, n = 7): Day[] => Array.from({ length: n }, (_, i) => addDays(from, i));
const said = (hours: Hours) =>
  Object.entries(hours)
    .map(([part, [from, to]]) => `${part} ${from / 60}-${to / 60}`)
    .join(", ");
/** A call's days, hours and places, as a gathering keeps them. */
const callOf = (places: string[], days = callDays(places, WED)) => ({ grain: "periods" as const, days, places, hours: awakeHours(places, days) });

const clocks = new URL("../../../site/src/shared/cities.ts", import.meta.url);
const beside = existsSync(clocks);

test("the cities are the world clock's", { skip: !beside && "the site isn't beside this tool" }, async () => {
  const theirs = (await import(clocks.href)) as { CITIES: { id: string; tz: string; zh: string; en: string }[] };
  assert.deepEqual(
    CITIES,
    theirs.CITIES.map(({ id, tz, zh, en }) => ({ id, tz, zh, en })),
    "a city added to site/src/shared/cities.ts goes into src/engine/cities.ts too",
  );
});

test("which cities make a call", () => {
  assert.deepEqual(cleanPlaces(["vancouver", "china", "china", "atlantis", 7, "constructor"]), ["vancouver", "china"]);
  assert.deepEqual(cleanPlaces(["vancouver"]), [], "one place is no call between places");
  assert.deepEqual(cleanPlaces("vancouver,china"), []);
  assert.deepEqual(cleanPlaces(undefined), []);
  assert.equal(cleanPlaces(CITIES.map((city) => city.id)).length, 12);
});

test("the hours when everyone is awake, seven in the morning to eleven at night", () => {
  assert.equal(said(awakeHours(["vancouver", "china"], week(WED))), "morning 7-8, afternoon 16-18, eve 18-23");
  assert.equal(said(awakeHours(["vancouver", "toronto"], week(WED))), "morning 7-11, noon 11-14, afternoon 14-18, eve 18-21");
  assert.equal(said(awakeHours(["vancouver", "china", "london"], week(WED))), "morning 7-8");
  assert.equal(said(awakeHours(["vancouver", "delhi"], week(WED))), "morning 7-10.5, eve 18.5-23", "India is half an hour off");
  // Vancouver, Tokyo and Paris are never all awake: then it's when two of the three are, which is always
  assert.deepEqual(Object.keys(awakeHours(["vancouver", "tokyo", "paris"], week(WED))), ["dawn", "morning", "noon", "afternoon", "eve"]);
  // Toronto's clocks go forward on 14 March 2027: the hours that hold on both sides of it
  assert.equal(said(awakeHours(["vancouver", "toronto"], week("2027-03-10"))), "morning 7-11, noon 11-14, afternoon 14-18, eve 18-20");
});

test("and they are the ones the world clock finds", { skip: !beside && "the site isn't beside this tool" }, async () => {
  const { slots } = (await import(new URL("../../../site/src/tools/clock/meet.ts", import.meta.url).href)) as { slots: (zones: string[], now: number) => { from: number; to: number }[] };
  for (const places of [["vancouver", "china"], ["vancouver", "toronto", "london"], ["vancouver", "delhi", "singapore"], ["toronto", "china"], ["vancouver", "sydney", "china"], ["vancouver", "seattle"], ["calgary", "winnipeg", "tokyo"]]) {
    const now = instant(WED, 0);
    const theirs = new Set<number>();
    for (const slot of slots(places.map((id) => CITY_BY_ID[id].tz), now)) for (let at = slot.from; at < slot.to; at += 1_800_000) theirs.add(at);
    const ours = new Set<number>();
    for (const day of week(WED, 2)) for (const [from, to] of Object.values(awakeHours(places, week(WED, 2)))) for (let at = from; at < to; at += 30) ours.add(instant(day, 0, at));
    assert.deepEqual([...ours].sort(), [...theirs].sort(), places.join(", "));
  }
});

test("a new call asks about a week, or six days where that would be eight for somebody", () => {
  assert.equal(callDays(["vancouver", "toronto"], WED).length, 7);
  assert.equal(callDays(["vancouver", "china"], WED).length, 6);
  for (const places of [["vancouver", "china"], ["vancouver", "delhi"], ["vancouver", "sydney", "toronto"], ["toronto", "china"], ["vancouver", "auckland"], ["honolulu", "vancouver", "london"]]) {
    const call = callOf(places);
    for (const id of places) assert.ok(layOf(call, partsOf("periods", call.hours), CITY_BY_ID[id].tz).days.length <= 7, `${id} of ${places.join(", ")}`);
  }
});

test("by anyone's clock every time is on the grid once, under its own day and beside its own hours", () => {
  const readers = ["America/Vancouver", "Asia/Shanghai", "America/Toronto", "Europe/London", "Asia/Kolkata", "Asia/Kathmandu", "Australia/Sydney", "Pacific/Honolulu", "America/St_Johns"];
  for (const [places, days] of [
    [["vancouver", "china"], week(WED, 6)],
    [["vancouver", "toronto"], week("2027-03-10", 9)],
    [["vancouver", "tokyo", "paris"], week(WED, 14)],
    [["vancouver", "sydney"], week("2027-03-30", 10)],
    [["ottawa", "china"], week("2027-03-31", 6)],
  ] as const) {
    const call = callOf([...places], days);
    const parts = partsOf("periods", call.hours);
    for (const tz of readers) {
      const lay = layOf(call, parts, tz);
      const wall = new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
      const seen: string[] = [];
      for (const { block, rows, slotAt } of lay.bands) {
        assert.deepEqual(rows.map((row) => row.hours![0]), rows.map((row) => row.hours![0]).sort((a, b) => a - b), "the hours go down in order");
        for (const day of columnsOf(block)) {
          for (const row of rows) {
            const slot = day && slotAt(day, row.part);
            if (!slot) continue;
            seen.push(slot);
            const [its, part] = slot.split(":") as [Day, keyof Hours];
            const at = Object.fromEntries(wall.formatToParts(instant(its, 0, call.hours[part]![0])).map((x) => [x.type, x.value]));
            // (Vancouver is UTC-7 all year here, whatever this computer's tables say)
            if (tz !== "America/Vancouver") assert.equal(`${at.year}-${at.month}-${at.day} ${Number(at.hour) * 60 + Number(at.minute)}`, `${day} ${row.hours![0]}`, `${slot} in ${tz}`);
          }
        }
      }
      assert.deepEqual(seen.sort(), slotsOf(call.days, "periods", call.hours).sort(), tz);
    }
  }
});

test("where the clocks change there, new bands start with the new hours", () => {
  const call = callOf(["vancouver", "toronto"], week("2027-03-10"));
  const lay = layOf(call, partsOf("periods", call.hours), "America/Toronto");
  assert.deepEqual(
    lay.bands.map((band) => [columnsOf(band.block).join(), band.rows[0].hours]),
    [
      ["2027-03-10,2027-03-11,2027-03-12,2027-03-13", [540, 780]],
      ["2027-03-14,2027-03-15,2027-03-16", [600, 840]],
    ],
  );
  assert.equal(layOf(call, partsOf("periods", call.hours)).bands.length, 1, "Vancouver's don't");
  // Sydney's go back on Sunday, April 4: what began at midnight begins at eleven that same night, so Sunday has both
  const late = callOf(["ottawa", "china"], week("2027-03-31", 6));
  const bands = layOf(late, partsOf("periods", late.hours), "Australia/Sydney").bands.map(({ block, rows, slotAt }) => {
    const days = columnsOf(block).filter((day): day is Day => day !== null);
    return { days, sunday: rows.filter((row) => slotAt("2027-04-04", row.part)).map((row) => `${row.part} ${row.hours![0] / 60}`) };
  });
  assert.deepEqual(bands.map((band) => [band.days[0], band.days[band.days.length - 1]]), [["2027-03-31", "2027-04-04"], ["2027-04-04", "2027-04-06"]]);
  assert.deepEqual(bands.map((band) => band.sunday), [["morning 0"], ["afternoon 9", "eve 11", "dawn 21", "morning 23"]]);
});

test("filling many at once goes by the reader's own weekend and evening", () => {
  const call = callOf(["vancouver", "china"]);
  const lay = layOf(call, partsOf("periods", call.hours), "Asia/Shanghai");
  // Saturday and Sunday in China: from Friday afternoon here to Sunday morning here
  assert.deepEqual(lay.quick({ kind: "weekends" }), ["2026-12-25:afternoon", "2026-12-25:eve", "2026-12-26:morning", "2026-12-26:afternoon", "2026-12-26:eve", "2026-12-27:morning"]);
  assert.deepEqual(lay.quick({ kind: "evenings" }), call.days.map((day) => `${day}:morning`), "ten to eleven at night there is seven in the morning here");
  assert.deepEqual(lay.quick({ kind: "day", day: "2026-12-27" }), ["2026-12-26:afternoon", "2026-12-26:eve", "2026-12-27:morning"]);
  assert.equal(lay.quick({ kind: "all" }).length, 18);
});

test("a time as each of them reads it", () => {
  const call = callOf(["vancouver", "china", "toronto"]);
  const by = (tz: string, lang: "zh" | "en") => readerOf(call, tz, lang);
  const mum = by("Asia/Shanghai", "zh");
  assert.equal(mum.short(SAT, "eve"), "周日 9–12 点");
  assert.equal(mum.under(SAT, "eve"), "12月27日 · 中国时间");
  assert.equal(mum.full(SAT, "eve"), "12月27日 周日 9–12 点");
  assert.equal(mum.short(SAT, "eve", 1140, 1230), "周日 10:00–11:30");
  assert.equal(mum.full(SAT, "eve", 1140), "12月27日 周日 10:00 开始");
  assert.equal(mum.span(SAT, [1140, 1230]), "10:00–11:30");
  assert.equal(mum.clock(SAT, 1140), "10:00");
  assert.equal(mum.dayOf(SAT, "eve"), "2026-12-27");
  assert.equal(mum.period(SAT, "eve"), "早上");
  assert.deepEqual(mum.elsewhere(SAT, "eve"), [{ name: "温哥华", when: "周六 18–21 点" }, { name: "多伦多", when: "周六 20–23 点" }]);
  const steve = by("America/Vancouver", "en");
  assert.equal(steve.short(SAT, "eve"), "Sat 6–9 pm");
  assert.equal(steve.under(SAT, "eve"), "Dec 26 · Vancouver time");
  assert.deepEqual(steve.elsewhere(SAT, "eve", 1140), [{ name: "China", when: "Sun 10 am" }, { name: "Toronto", when: "Sat 9 pm" }]);
  assert.deepEqual(steve.row("eve", [1080, 1260]), { name: "6–\u200b9", under: "Eve" });
  // Montreal keeps Toronto's time: one line for both
  assert.deepEqual(readerOf({ ...call, places: ["vancouver", "toronto", "montreal"] }, "America/Vancouver", "zh").elsewhere(SAT, "eve", 1140), [{ name: "多伦多、蒙特利尔", when: "周六 21:00" }]);
});

test("the day it is set for, in the list of gatherings on each phone", () => {
  const call = { ...callOf(["vancouver", "china"]), settled: { day: SAT, part: "eve" as const, at: 0 } };
  assert.equal(setDay(call, 0, "Asia/Shanghai"), "2026-12-27");
  assert.equal(setDay(call, 0, "America/Vancouver"), SAT);
  assert.equal(setDay({ ...call, settled: { ...call.settled, part: "morning" } }, 0, "Asia/Shanghai"), SAT, "their evening is still Saturday");
  assert.equal(setDay({ ...call, places: undefined, hours: undefined }, 0, "Asia/Shanghai"), SAT, "people who meet go by the day here");
  assert.equal(setDay({ ...call, settled: null }, 0, "Asia/Shanghai"), undefined);
});

test("a phone on another clock than Vancouver's is told whose time a gathering here is in", () => {
  const winter = week(WED);
  assert.deepEqual(["America/Vancouver", "America/Phoenix", "Asia/Shanghai", "America/Toronto", "America/Los_Angeles"].map((tz) => offClock(winter, tz)), [false, false, true, true, true]);
  assert.equal(offClock(week("2027-07-01"), "America/Los_Angeles"), false, "in summer Seattle's says the same");
  const say = readerOf({ grain: "periods" }, "America/Vancouver", "zh", true);
  assert.equal(say.under(SAT, "eve"), "12月26日 · 18–24 点 · 温哥华时间");
  assert.equal(say.marked, true);
  assert.equal(readerOf({ grain: "periods" }, "America/Vancouver", "zh").under(SAT, "eve"), "12月26日 · 18–24 点");
});

test("a gathering where people meet is in Vancouver's time, wherever it is read", () => {
  const meet = { grain: "periods" as const, days: week(WED, 14) };
  const parts = partsOf("periods");
  const stands = (tz?: string) => layOf(meet, parts, tz).bands.map(({ block, rows, slotAt }) => [block, rows.map((row) => [row.hours, ...columnsOf(block).map((day) => day && slotAt(day, row.part))])]);
  assert.deepEqual(stands("Asia/Shanghai"), stands());
  const say = readerOf(meet, "Asia/Shanghai", "zh");
  assert.equal(say.call, false);
  assert.equal(say.short(SAT, "eve"), "周六晚上");
  assert.equal(say.under(SAT, "eve"), "12月26日 · 18–24 点");
  assert.equal(say.full(SAT, "eve", 1140, 1230), "12月26日 周六 晚上 19:00–20:30");
  assert.deepEqual(say.row("eve", [1080, 1439]), { name: "晚上", under: "18–24" });
  assert.equal(readerOf({ grain: "day" }, "Asia/Shanghai", "en").short(SAT, "day"), "Sat");
});

test("whose clock a phone reads it by", () => {
  const days = week(WED);
  assert.equal(readerZone(["vancouver", "china"], days, "Asia/Shanghai"), "Asia/Shanghai");
  assert.equal(readerZone(["vancouver", "china"], days, "America/Phoenix"), "America/Vancouver", "the same clock as here");
  assert.equal(readerZone(["vancouver", "china"], days, "America/New_York"), "America/New_York", "not one of the places, but one that has a name");
  assert.equal(readerZone(["vancouver", "toronto"], days, "America/Detroit"), "America/Toronto", "no name of its own: the place with the same time");
  assert.equal(readerZone(["vancouver", "china"], days, "Asia/Kathmandu"), "Asia/Kathmandu");
  assert.equal(readerZone(["vancouver", "china"], days, "Not/A_Zone"), "America/Vancouver");
  assert.equal(readerOf(callOf(["vancouver", "china"]), "America/New_York", "zh").whose, "纽约时间");
  assert.equal(readerOf(callOf(["vancouver", "chengdu"]), "Asia/Shanghai", "zh").whose, "成都时间", "the place that was asked for");
});

test("the provinces that stopped changing their clocks, whatever an old phone's tables say", () => {
  assert.equal(aheadAt("America/Vancouver", instant(SAT, 12)), -420);
  assert.equal(aheadAt("America/Edmonton", instant(SAT, 12)), -360);
  assert.equal(aheadAt("America/Winnipeg", instant(SAT, 12)), -300);
  assert.deepEqual(wallAt("Asia/Shanghai", instant(SAT, 19)), { day: "2026-12-27", minutes: 600 });
  assert.equal(momentAt("Asia/Shanghai", "2026-12-27", 600), instant(SAT, 19));
  // the night the clocks go forward in Toronto: nine in the morning is an hour sooner than the day before
  assert.equal(momentAt("America/Toronto", "2027-03-14", 540) - momentAt("America/Toronto", "2027-03-13", 540), 23 * 3_600_000);
});

test("a deadline by the host's own clock", () => {
  const at = deadlineAt("2026-12-25", 20 * 60, "Asia/Shanghai");
  assert.equal(at, instant("2026-12-25", 5));
  assert.equal(deadlineLabel(at, "zh", "Asia/Shanghai"), "12月25日 周五 20:00");
  assert.equal(deadlineLabel(at, "zh"), "12月25日 周五 5:00");
  assert.equal(deadlineSoon(at, instant("2026-12-24", 20), "zh", "Asia/Shanghai"), "今天 20:00");
});

const person = (id: string, name: string, answers: Person["answers"], times?: Person["times"]): Person => ({ id, name, must: false, proxy: false, answers, ...(times ? { times } : {}), at: 0 });

test("the words for the group have the time in every place", () => {
  const call = callOf(["vancouver", "china", "toronto"]);
  const people = [person("a", "Steve", { [`${SAT}:eve`]: 2 }), person("b", "妈妈", { [`${SAT}:eve`]: 2 })];
  const best = tally({ ...call, people, minPeople: 1 }).find((x) => x.slot === `${SAT}:eve`)!;
  const url = "https://changle.ca/when/abcdefgh";
  assert.equal(
    resultText(resultWords({ title: "视频聊天", day: SAT, part: "eve", from: 1140, tally: best, people, url, call }), "plain", "zh"),
    `「视频聊天」\n定了：12月26日 周六 19:00（温哥华时间）。2 个人都能来。详情见链接。\n中国：12月27日 周日 10:00\n多伦多：12月26日 周六 21:00\n${url}`,
  );
  assert.equal(
    resultText(resultWords({ title: "Video call", day: SAT, part: "eve", tally: best, people, url, call, starts: [1080, 1140] }), "plain", "en"),
    `"Video call"\nThe time is set: Sat, Dec 26, 6–9 pm (Vancouver time). All 2 can come. See the link for details.\nChina: Sun, Dec 27, 9 am–12 pm\nToronto: Sat, Dec 26, 8–11 pm\nWhat time to start? Tap the ones that suit you at the link.\n${url}`,
  );
  assert.match(rollText({ title: "视频聊天", url, people, left: { names: [], n: 1 }, best, ask: "rest", call }, "plain", "zh"), /现在最合适：12月26日 周六 18–21 点（温哥华时间），2 个人都能来。\n中国：12月27日 周日 9–12 点\n多伦多：/);
  assert.match(inviteText({ title: "视频聊天", url, days: call.days, call }, "plain", "zh"), /点开看到的，都是自己那边的时间。/);
  assert.doesNotMatch(inviteText({ title: "周末火锅", url, days: call.days }, "plain", "zh"), /自己那边/);
});

test("and so does what a link says in a chat", () => {
  const call = callOf(["vancouver", "china"]);
  assert.deepEqual(linkCard({ title: "视频聊天", settled: { day: SAT, part: "eve", at: 0, from: 1140 }, ...call }), {
    title: "视频聊天 · 12月26日 周六 19:00（温哥华时间）",
    line: "中国：12月27日 周日 10:00 · 点开加到日历",
    picture: "call",
  });
  assert.equal(linkCard({ title: "Video call", settled: null, ...call }).line, "It's all in your own time. Tap what suits you. No sign-in.");
});

test("the calendar has a call's own hours, or an hour from when it starts", () => {
  const entry = { code: "abcdefgh", title: "视频聊天", day: SAT, part: "eve" as const, setAt: 0, hours: [1080, 1380] };
  assert.match(toIcs(entry), /DTSTART:20261227T010000Z\r\nDTEND:20261227T060000Z/);
  assert.match(toIcs({ ...entry, from: 1140 }), /DTSTART:20261227T020000Z\r\nDTEND:20261227T030000Z/);
});

test("and the way to the world clock at that moment", () => {
  assert.equal(clockLink(["vancouver", "china"], instant(SAT, 19)), "/tools/clock?t=20261227T0200Z&c=vancouver,china&s=1");
});

test("the room keeps a call's places and hours, and takes nothing outside them", () => {
  const NOW = instant("2026-12-22", 20);
  const make = (over: Record<string, unknown> = {}) => {
    const store = memoryStore();
    const room = new EventRoom(store);
    let n = 0;
    const made = room.create({ code: "abcdefgh", title: "视频聊天", days: week(WED, 6), grain: "periods", places: ["vancouver", "china", "nowhere"], hostHash: "host", adminHash: "a", adminSalt: "s", now: NOW, today: "2026-12-22", ...over });
    const save = (key: string, name: string, answers: unknown, times?: unknown) => room.saveMine({ keyHash: key, newId: () => `p${++n}`, name, answers, times, now: NOW });
    return { store, room, made, save, state: () => room.state() as EventState };
  };
  const { room, store, save, state } = make();
  assert.deepEqual(state().places, ["vancouver", "china"]);
  assert.deepEqual(state().hours, { morning: [420, 480], afternoon: [960, 1080], eve: [1080, 1380] });
  // noon here is the middle of the night there: it isn't asked about
  save("k1", "Steve", { [`${SAT}:noon`]: 2, [`${SAT}:eve`]: 2 });
  assert.deepEqual(state().people[0].answers, { [`${SAT}:eve`]: 2 });
  // seven to eleven is all of that evening; eight to midnight isn't in it
  save("k2", "妈妈", { [`${SAT}:eve`]: 2, [`${WED}:eve`]: 2 }, { [`${SAT}:eve`]: [1080, 1380], [`${WED}:eve`]: [1200, 1439] });
  assert.equal(state().people[1].times, undefined);
  save("k2", "妈妈", { [`${SAT}:eve`]: 2 }, { [`${SAT}:eve`]: [1140, 1260] });
  assert.deepEqual(state().people[1].times, { [`${SAT}:eve`]: [1140, 1260] });
  assert.deepEqual(room.hostAct("host", { do: "settle", slot: `${SAT}:noon` }, NOW), { ok: false, error: "bad" });
  // it sets itself at the hours they share, and what time to start is asked within them
  room.hostAct("host", { do: "edit", seats: 2, auto: true }, NOW);
  assert.deepEqual(state().settled, { day: SAT, part: "eve", at: NOW, from: 1140, to: 1260 });
  room.hostAct("host", { do: "settle", slot: `${SAT}:eve` }, NOW);
  assert.deepEqual(room.hostAct("host", { do: "starts", times: [1080, 1350] }, NOW), { ok: true });
  assert.deepEqual(room.hostAct("host", { do: "starts", times: [1080, 1380] }, NOW), { ok: false, error: "bad" });
  // it's all there after a restart
  assert.deepEqual(new EventRoom(store).state(), state());
  // people who meet, and a call asked by the whole day, have none of it
  for (const over of [{ places: undefined }, { places: ["vancouver"] }, { grain: "day" }]) {
    const other = make(over).state();
    assert.equal("places" in other || "hours" in other, false, JSON.stringify(over));
  }
});
