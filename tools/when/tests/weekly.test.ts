// A call that is every week (每周都这个时间, src/engine/weekly.ts): which one is next, by whose clock it
// stays the same time, what the calendars are told and what the group reads, and what the room keeps.
// Run with `npx tsx --test tests/weekly.test.ts`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, aheadAt, awakeHours, CITY_BY_ID, googleCalendarUrl, homeZone, instant, linkCard, momentAt, readerOf, resultText, setDay, toIcs, turnOf, wallAt, type CalendarEntry, type Day, type EventState } from "../src/engine";
import { EventRoom, KEEP_MS, memoryStore } from "../src/room/event";

const WEEK = 7 * 86_400_000;
/** The Saturday after Christmas 2026; nine o'clock in the evening here is noon or one on Sunday in China. */
const SAT: Day = "2026-12-26";
const days = [SAT, addDays(SAT, 1), addDays(SAT, 2)];
const call = (places: string[], settled: Partial<NonNullable<EventState["settled"]>> = { from: 1140, to: 1200 }, more: Partial<EventState> = { weekly: true }): EventState => ({
  code: "abcdefgh", title: "跟爸妈聊天", days, grain: "periods", createdAt: 0, expiresAt: 0, deadline: null, invited: [], seats: 0, auto: false, minPeople: 1, starts: [], spot: null, ledger: null, people: [],
  places, hours: awakeHours(places, days), settled: { day: SAT, part: "eve", at: 0, ...settled }, v: 7, ...more,
});

test("the next one is the first until that is over, then a week on, and so on", () => {
  const state = call(["vancouver", "china"]);
  for (const [now, day, begun] of [
    [instant(SAT, 8), SAT, false],
    [instant(SAT, 19, 30), SAT, true],
    // (the evening of a call runs to eleven, when they go to bed: until then it may still be going on)
    [instant(SAT, 22, 59), SAT, true],
    [instant(SAT, 23), addDays(SAT, 7), false],
    [instant(addDays(SAT, 7), 22, 59), addDays(SAT, 7), true],
    [instant(addDays(SAT, 7), 23), addDays(SAT, 14), false],
    [instant(addDays(SAT, 7 * 40 + 3), 12), addDays(SAT, 7 * 41), false],
  ] as const) {
    const turn = turnOf(state, now)!;
    assert.deepEqual([turn.set.day, now >= turn.begins], [day, begun], new Date(now).toISOString());
    assert.deepEqual({ ...turn.set, day: SAT }, state.settled, "its hours are what was set");
    assert.equal(turn.n, (Date.parse(day) - Date.parse(SAT)) / WEEK);
  }
  // one that isn't every week is itself, whenever it's looked at; and nothing set is nothing
  const once = call(["vancouver", "china"], undefined, {});
  assert.equal(turnOf(once, instant(addDays(SAT, 30), 0))!.set, once.settled);
  assert.equal(turnOf({ ...once, settled: null }, 0), null);
  // one that stopped stays at the last there was
  assert.equal(turnOf({ ...once, weeks: 3 }, instant(addDays(SAT, 60), 0))!.set.day, addDays(SAT, 21));
});

test("it stays the same time by the clock of its first place, whatever the clocks do anywhere", () => {
  for (const places of [["vancouver", "china"], ["toronto", "china"], ["london", "vancouver"], ["sydney", "vancouver"], ["auckland", "toronto"], ["china", "london"], ["edmonton", "tokyo"]]) {
    const tz = homeZone(places);
    assert.equal(tz, CITY_BY_ID[places[0]].tz);
    for (const settled of [{ from: 1140, to: 1200 }, { from: 1170 }, {}, { part: "morning" as const, from: 420, to: 480 }]) {
      const state = call(places, settled);
      if (!state.hours![state.settled!.part]) continue;
      const first = turnOf(state, 0)!;
      const wall = wallAt(tz, first.begins);
      let now = 0;
      for (let n = 0; n < 70; n++) {
        const turn = turnOf(state, now)!;
        const label = `${places} ${JSON.stringify(settled)} week ${n}`;
        assert.equal(turn.n, n, label);
        assert.deepEqual(wallAt(tz, turn.begins), { day: addDays(wall.day, 7 * n), minutes: wall.minutes }, label);
        // as a gathering keeps a time: the day in Vancouver, and its minutes there
        const { day, from, to } = turn.set;
        assert.equal(instant(day, 0, from ?? state.hours![turn.set.part]![0]), turn.begins, label);
        const moved = turn.begins - first.begins !== n * WEEK;
        // all of its period, until the clocks have moved it: then by its minutes, as long as it was
        if (settled.from === undefined) assert.deepEqual([from === undefined, to === undefined], [!moved, !moved], label);
        if (to !== undefined) assert.equal(to - from!, (first.set.to ?? state.hours![turn.set.part]![1]) - (first.set.from ?? state.hours![turn.set.part]![0]), label);
        else if (settled.from !== undefined) assert.equal(settled.to, undefined, label);
        // the ticket turns over the moment this one is over
        assert.equal(turnOf(state, turn.ends - 1)!.n, n, label);
        now = turn.ends;
      }
    }
  }
});

test("a call made in Toronto is an hour off for the others once Toronto's clocks have changed; one made here never is", () => {
  const seen = (places: string[], tz: string, day: Day) => {
    const state = call(places, { from: 1080, to: 1140 });
    const { set } = turnOf(state, instant(day, 0))!;
    return readerOf(state, tz, "zh").everyFull(set.day, set.part, set.from, set.to);
  };
  // Toronto goes to summer time on 14 March 2027
  for (const [day, toronto, china, here] of [
    ["2027-03-06", "每周六 20–21 点", "每周日 9–10 点", "每周六 18–19 点"],
    ["2027-03-20", "每周六 20–21 点", "每周日 8–9 点", "每周六 17–18 点"],
  ] as const) {
    assert.equal(seen(["toronto", "china"], "America/Toronto", day), toronto);
    assert.equal(seen(["toronto", "china"], "Asia/Shanghai", day), china);
    assert.equal(seen(["toronto", "china"], "America/Vancouver", day), here);
  }
  for (const day of ["2027-03-06", "2027-03-20", "2027-11-20"]) assert.equal(seen(["vancouver", "china", "toronto"], "Asia/Shanghai", day), "每周日 9–10 点", day);
  assert.equal(seen(["vancouver", "toronto"], "America/Toronto", "2027-03-20"), "每周六 21–22 点");
  // past midnight here, the evening of one is the next day's
  const late = call(["toronto", "vancouver"], { from: 1350, to: 1380 });
  assert.equal(readerOf(late, "America/Toronto", "en").everyFull(SAT, "eve", 1350, 1380), "Every Sunday, 12:30–1 am");
});

test("each phone's list has its own weekday; who reads, by their clock", () => {
  const state = call(["vancouver", "china"]);
  const now = instant(addDays(SAT, 20), 12);
  assert.equal(setDay(state, now, "Asia/Shanghai"), addDays(SAT, 22));
  assert.equal(setDay(state, now, "America/Vancouver"), addDays(SAT, 21));
  const say = readerOf(state, "Asia/Shanghai", "en");
  assert.equal(say.every(SAT, "eve", 1140), "Every Sunday");
});

const entry = (state: EventState, now = 0): CalendarEntry => {
  const { set } = turnOf(state, now)!;
  return { code: state.code, title: state.title, day: set.day, part: set.part, setAt: set.at, from: set.from, to: set.to, hours: state.hours?.[set.part], weekly: homeZone(state.places), changes: state.v };
};
const lines = (ics: string): string[] => ics.replace(/\r\n /g, "").split("\r\n");
/** What the event itself has under a name. */
const value = (ics: string, name: string): string => lines(ics).slice(lines(ics).indexOf("BEGIN:VEVENT")).filter((line) => new RegExp(`^${name}[;:]`).test(line)).map((line) => line.slice(name.length)).join("|");

test("the calendar file repeats it, from the one that is next on; in UTC where the clocks it goes by stand still", () => {
  const state = call(["vancouver", "china", "toronto"]);
  const ics = toIcs(entry(state, instant(addDays(SAT, 10), 0)));
  assert.equal(value(ics, "DTSTART"), ":20270110T020000Z");
  assert.equal(value(ics, "DTEND"), ":20270110T030000Z");
  assert.equal(value(ics, "RRULE"), ":FREQ=WEEKLY");
  assert.equal(value(ics, "SEQUENCE"), ":7", "a calendar that has the first one alone takes this for it");
  assert.doesNotMatch(ics, /TZ/);
  // one that isn't every week is once
  assert.doesNotMatch(toIcs({ ...entry(state), weekly: undefined }), /RRULE/);
});

test("where they change, the file has that zone's own time, and when its clocks change", () => {
  const rules = (id: string) => {
    const ics = toIcs(entry(call([id, "vancouver"], { part: "morning", from: 480, to: 540 })));
    assert.ok(ics.split("\r\n").every((line) => Buffer.byteLength(line) <= 75));
    return ics;
  };
  const toronto = rules("toronto");
  assert.equal(value(toronto, "DTSTART"), ";TZID=America/Toronto:20261226T100000");
  assert.equal(value(toronto, "DTEND"), ";TZID=America/Toronto:20261226T110000");
  const from = lines(toronto).indexOf("BEGIN:VTIMEZONE");
  assert.ok(from > 0 && from < lines(toronto).indexOf("BEGIN:VEVENT"));
  assert.deepEqual(lines(toronto).slice(from, lines(toronto).indexOf("END:VTIMEZONE") + 1), [
    "BEGIN:VTIMEZONE", "TZID:America/Toronto",
    "BEGIN:DAYLIGHT", "DTSTART:20260308T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU", "TZOFFSETFROM:-0500", "TZOFFSETTO:-0400", "END:DAYLIGHT",
    "BEGIN:STANDARD", "DTSTART:20261101T020000", "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU", "TZOFFSETFROM:-0400", "TZOFFSETTO:-0500", "END:STANDARD",
    "END:VTIMEZONE",
  ]);
  assert.match(rules("london"), /DTSTART:20260329T010000\r\nRRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU[^]*DTSTART:20261025T020000\r\nRRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU/);
  assert.match(rules("sydney"), /STANDARD\r\nDTSTART:20260405T030000\r\nRRULE:FREQ=YEARLY;BYMONTH=4;BYDAY=1SU[^]*DAYLIGHT\r\nDTSTART:20261004T020000\r\nRRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=1SU/);
});

test("what the calendars make of it is what the ticket says, every week for over a year", () => {
  for (const places of [["vancouver", "china"], ["toronto", "china"], ["london", "vancouver"], ["sydney", "vancouver"], ["calgary", "tokyo"], ["china", "paris"]]) {
    const state = call(places, { part: "eve", from: 1140, to: 1200 });
    const asked = entry(state);
    // the file: weekly by the clock in the zone it names, or in UTC
    const [, tz, stamp] = /^(?:;TZID=([^:]+))?:(\d{8}T\d{6})/.exec(value(toIcs(asked), "DTSTART"))!;
    for (const own of [CITY_BY_ID[places[0]].tz, "America/Vancouver", "Asia/Shanghai", "America/Toronto", "Europe/London"]) {
      const query = new URL(googleCalendarUrl(asked, own)).searchParams;
      assert.equal(query.get("recur"), "RRULE:FREQ=WEEKLY");
      for (const [zone, first] of [[tz ?? "UTC", stamp], [query.get("ctz")!, query.get("dates")!.split("/")[0]]]) {
        const day = `${first.slice(0, 4)}-${first.slice(4, 6)}-${first.slice(6, 8)}`;
        const minutes = Number(first.slice(9, 11)) * 60 + Number(first.slice(11, 13));
        let now = 0;
        for (let n = 0; n < 60; n++) {
          const turn = turnOf(state, now)!;
          assert.equal(new Date(momentAt(zone, addDays(day, 7 * n), minutes)).toISOString(), new Date(turn.begins).toISOString(), `${places} in ${zone}, week ${n}`);
          now = turn.ends;
        }
      }
    }
  }
});

test("Google is given the reader's own clock wherever that keeps in step", () => {
  const at = (places: string[], own: string) => {
    const { searchParams: query } = new URL(googleCalendarUrl(entry(call(places)), own));
    return [query.get("ctz"), query.get("dates")];
  };
  assert.deepEqual(at(["vancouver", "china"], "Asia/Shanghai"), ["Asia/Shanghai", "20261227T100000/20261227T110000"]);
  assert.deepEqual(at(["vancouver", "china"], "America/Vancouver"), ["America/Vancouver", "20261226T190000/20261226T200000"]);
  assert.deepEqual(at(["vancouver", "toronto"], "America/Toronto"), ["America/Vancouver", "20261226T190000/20261226T200000"]);
  assert.deepEqual(at(["toronto", "newyork"], "America/New_York"), ["America/New_York", "20261226T210000/20261226T220000"]);
  // London's clocks change with Toronto's but for four weeks of the year, whichever week it starts in
  for (let week = 0; week < 52; week++) {
    const asked = entry(call(["toronto", "london"]), instant(addDays(SAT, week * 7), 0));
    assert.equal(new URL(googleCalendarUrl(asked, "Europe/London")).searchParams.get("ctz"), "America/Toronto", asked.day);
  }
  // once is once, in UTC as ever
  const once = new URL(googleCalendarUrl({ ...entry(call(["vancouver", "china"])), weekly: undefined }, "Asia/Shanghai")).searchParams;
  assert.deepEqual([once.get("ctz"), once.get("recur"), once.get("dates")], [null, null, "20261227T020000Z/20261227T030000Z"]);
});

test("the group reads which day of the week, in every place, and which one is the first or the next", () => {
  const state = call(["vancouver", "china", "toronto"]);
  const words = (lang: "zh" | "en", weekly: "first" | "next", now = 0) => {
    const { set } = turnOf(state, now)!;
    return resultText({ title: state.title, url: "https://changle.ca/when/abcdefgh", day: set.day, part: set.part, from: set.from, to: set.to, coming: 2, asked: 2, maybe: [], call: state, weekly }, "plain", lang, 0).split("\n");
  };
  assert.deepEqual(words("zh", "first"), ["「跟爸妈聊天」", "定了：每周六 19–20 点（温哥华时间）。2 个人都能来。详情见链接。", "中国：每周日 10–11 点", "多伦多：每周六 21–22 点", "从 12月26日 周六 开始", "https://changle.ca/when/abcdefgh"]);
  assert.deepEqual(words("en", "next", instant(addDays(SAT, 8), 0)).slice(1, 5), ["The time is set: every Saturday, 7–8 pm (Vancouver time). All 2 can come. See the link for details.", "China: every Sunday, 10–11 am", "Toronto: every Saturday, 9–10 pm", "Next one: Sat, Jan 9"]);
});

test("a link to it has no date: it stays in the chat for as long as they call", () => {
  const state = call(["vancouver", "china"]);
  for (const now of [0, instant(addDays(SAT, 100), 0)]) {
    assert.deepEqual(linkCard(state, "zh", now), { title: "跟爸妈聊天 · 每周六 19–20 点（温哥华时间）", line: "中国：每周日 10–11 点 · 点开加到日历", picture: "call" });
    assert.equal(linkCard({ ...state, title: "Call home" }, "en", now).title, "Call home · Every Saturday, 7–8 pm (Vancouver time)");
  }
  // one that stopped has the date it stopped at
  assert.match(linkCard({ ...state, weekly: undefined, weeks: 2 }, "zh").title, /1月9日 周六 19–20 点/);
});

test("the room: a host's switch, on a call whose time is set", () => {
  const NOW = instant("2026-12-24", 20);
  const make = (places: string[] | undefined) => {
    const store = memoryStore();
    const room = new EventRoom(store);
    room.create({ code: "abcdefgh", title: "视频聊天", days, grain: "periods", places, hostHash: "host", adminHash: "a", adminSalt: "s", now: NOW, today: "2026-12-24" });
    return { store, room, state: () => room.state()!, turn: (on: unknown, now = NOW, key = "host") => room.hostAct(key, { do: "weekly", on }, now) };
  };
  const { store, room, state, turn } = make(["vancouver", "china"]);
  const bad = { ok: false, error: "bad" };
  assert.deepEqual(turn(true), bad, "nothing is set yet");
  room.hostAct("host", { do: "settle", slot: `${SAT}:eve`, from: 1140, to: 1200 }, NOW);
  assert.deepEqual(turn(true, NOW, "guest"), { ok: false, error: "forbidden" });
  assert.deepEqual(turn("yes"), bad);
  assert.deepEqual(turn(true), { ok: true });
  assert.equal(state().weekly, true);
  assert.deepEqual(new EventRoom(store).state(), state(), "it's there after a restart");
  // its hours change, and what time it starts: it is every week still
  room.hostAct("host", { do: "settle", slot: `${SAT}:eve`, from: 1200, to: 1260 }, NOW);
  room.hostAct("host", { do: "start", at: 1215 }, NOW);
  assert.deepEqual([state().weekly, state().settled!.from], [true, 1215]);
  // turned off before the first is over: that one alone. Three weeks on: the one that was next then
  turn(false);
  assert.deepEqual([state().weekly, state().weeks], [undefined, undefined]);
  turn(true);
  const later = instant(addDays(SAT, 16), 9);
  assert.deepEqual(turn(false, later), { ok: true });
  assert.deepEqual([state().weekly, state().weeks, turnOf(state(), later)!.set.day], [undefined, 3, addDays(SAT, 21)]);
  // its hours can still be changed; on again, it goes on from where it would be by then
  room.hostAct("host", { do: "settle", slot: `${SAT}:eve`, from: 1140, to: 1200 }, later);
  assert.equal(state().weeks, 3);
  turn(true, instant(addDays(SAT, 40), 0));
  assert.deepEqual([state().weekly, state().weeks], [true, undefined]);
  // another day is a first one again; choosing again is no time at all
  turn(false, later);
  room.hostAct("host", { do: "settle", slot: `${days[1]}:eve` }, later);
  assert.equal(state().weeks, undefined);
  turn(true);
  room.hostAct("host", { do: "reopen" }, NOW);
  assert.deepEqual([state().weekly, state().weeks, state().settled], [undefined, undefined, null]);
  // people who meet have a place and a bill that are each time's own
  const meet = make(undefined);
  meet.room.hostAct("host", { do: "settle", slot: `${SAT}:eve` }, NOW);
  assert.deepEqual(meet.turn(true), bad);
});

test("its 60 days start again whenever somebody opens it, and nobody else's do", () => {
  const NOW = instant("2026-12-24", 20);
  const DAY = 86_400_000;
  const store = memoryStore();
  const room = new EventRoom(store);
  room.create({ code: "abcdefgh", title: "视频聊天", days, grain: "periods", places: ["vancouver", "china"], hostHash: "host", adminHash: "a", adminSalt: "s", now: NOW, today: "2026-12-24" });
  room.hostAct("host", { do: "settle", slot: `${SAT}:eve` }, NOW);
  room.stay(NOW + 9 * DAY);
  assert.equal(room.expiresAt, NOW + KEEP_MS);
  room.hostAct("host", { do: "weekly", on: true }, NOW + 10 * DAY);
  assert.equal(room.expiresAt, NOW + 10 * DAY + KEEP_MS);
  // written down once a day at most, and no phone is told
  const { v } = room.state()!;
  room.stay(NOW + 10 * DAY + 60_000);
  assert.equal(store.meta!.expiresAt, NOW + 10 * DAY + KEEP_MS);
  room.stay(NOW + 50 * DAY);
  assert.equal(store.meta!.expiresAt, NOW + 50 * DAY + KEEP_MS);
  assert.equal(room.state()!.v, v);
  // turned off, it is a gathering like any other: deleted then
  room.hostAct("host", { do: "weekly", on: false }, NOW + 51 * DAY);
  room.stay(NOW + 90 * DAY);
  assert.equal(room.expiresAt, NOW + 50 * DAY + KEEP_MS);
});

test("the provinces that stopped changing their clocks are steady too", () => {
  for (const id of ["vancouver", "calgary", "winnipeg"]) if (CITY_BY_ID[id]) {
    const { tz } = CITY_BY_ID[id];
    assert.equal(new Set(Array.from({ length: 13 }, (_, i) => aheadAt(tz, instant(SAT) + i * 28 * 86_400_000))).size, 1, id);
    assert.doesNotMatch(toIcs(entry(call([id, "china"]))), /TZID/);
  }
});
