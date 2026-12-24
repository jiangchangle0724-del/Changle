// Every week at the same time (每周都这个时间, src/engine/weekly.ts), for a call and for people who meet:
// which one is next, by whose clock it stays the same time, what one of them has of its own (who comes,
// where it is, that it is off, its bill), what the calendars are told and what the group reads, and what
// the room keeps.
// Run with `npx tsx --test tests/weekly.test.ts`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, aheadAt, atTime, awakeHours, awayOnce, awaySaid, billedAt, CITY_BY_ID, counted, googleCalendarUrl, homeZone, instant, linkCard, momentAt, offAfter, putOff, putSpot, putWho, readerOf, resultText, resultWords, setDay, spotOnce, tally, tallyOnce, tidyOnce, toIcs, turnBefore, turnOf, turnout, turnsToCome, wallAt, type CalendarEntry, type Day, type EventState, type Person, type SlotKey } from "../src/engine";
import { EventRoom, KEEP_MS, memoryStore, type HostAction } from "../src/room/event";

const WEEK = 7 * 86_400_000;
/** The Saturday after Christmas 2026; nine o'clock in the evening here is noon or one on Sunday in China. */
const SAT: Day = "2026-12-26";
const days = [SAT, addDays(SAT, 1), addDays(SAT, 2)];
const call = (places: string[], settled: Partial<NonNullable<EventState["settled"]>> = { from: 1140, to: 1200 }, more: Partial<EventState> = { weekly: true }): EventState => ({
  code: "abcdefgh", title: "跟爸妈聊天", days, grain: "periods", createdAt: 0, expiresAt: 0, deadline: null, invited: [], seats: 0, auto: false, minPeople: 1, starts: [], spot: null, ledger: null, people: [],
  places, hours: awakeHours(places, days), settled: { day: SAT, part: "eve", at: 0, ...settled }, v: 7, ...more,
});
const person = (id: string, name: string, answers: Person["answers"]): Person => ({ id, name, must: false, proxy: false, answers, at: 0 });
const EVE: SlotKey = `${SAT}:eve`;
/** Badminton on Saturdays from seven to nine: three who come, one who tries to, and one who had said no. */
const meet = (more: Partial<EventState> = {}): EventState => ({
  code: "abcdefgh", title: "羽毛球", days, grain: "periods", createdAt: 0, expiresAt: 0, deadline: null, invited: [], seats: 0, auto: false, minPeople: 1, starts: [], spot: { name: "Richmond Oval" }, ledger: null,
  people: [person("a", "小乐", { [EVE]: 2 }), person("b", "阿杰", { [EVE]: 2 }), person("c", "Kevin", { [EVE]: 2 }), person("d", "玲玲", { [EVE]: 1 }), person("e", "老王", {})],
  settled: { day: SAT, part: "eve", at: 0, from: 1140, to: 1260 }, weekly: true, v: 7, ...more,
});
/** Who comes every week. */
const usualOf = (state: EventState) => atTime(tally({ days: state.days, grain: state.grain, people: state.people, minPeople: 1 }).find((x) => x.slot === EVE)!, state.people, state.grain, state.settled!.from, state.settled!.to);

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
  // the next one has its date, in every place
  assert.deepEqual(words("en", "next", instant(addDays(SAT, 8), 0)).slice(1), ["The next one: Sat, Jan 9, 7–8 pm (Vancouver time). All 2 can come. If you can't make it, please say so at the link.", "China: Sun, Jan 10, 10–11 am", "Toronto: Sat, Jan 9, 9–10 pm", "https://changle.ca/when/abcdefgh"]);
  assert.equal(words("zh", "next", instant(addDays(SAT, 8), 0))[1], "下一次：1月9日 周六 19–20 点（温哥华时间）。2 个人都能来。来不了的，请点链接说一声。");
});

test("people who meet: the first is told as what it is every week, and the next by its date, with who can't come and what is skipped", () => {
  const state = meet({ once: { 1: { off: true }, 2: { who: { b: false, e: true } } } });
  const words = (lang: "zh" | "en", now: number, more: Partial<Parameters<typeof resultWords>[0]> = {}) => {
    const { n, set } = turnOf(state, now)!;
    const usual = usualOf(state);
    const said = resultWords({ title: state.title, ...set, tally: tallyOnce(usual, state.people, state.once?.[n]), people: state.people, url: "https://changle.ca/when/abcdefgh", weekly: n > 0 ? "next" : "first", away: awayOnce(usual, state.once?.[n]), where: "Richmond Oval", ...more });
    return resultText(said, "plain", lang, 0).split("\n");
  };
  assert.deepEqual(words("zh", 0), ["「羽毛球」", "定了：每周六 晚上 19:00–21:00。3 个人来，玲玲 尽量来。详情见链接。", "去哪儿：Richmond Oval", "从 12月26日 周六 开始", "https://changle.ca/when/abcdefgh"]);
  assert.deepEqual(words("en", 0).slice(1), ["The time is set: every Saturday, 7–9 pm. 3 coming, 玲玲 will try. See the link for details.", "Where: Richmond Oval", "Starting Sat, Dec 26", "https://changle.ca/when/abcdefgh"]);
  const skipped = [addDays(SAT, 7)];
  assert.deepEqual(words("zh", instant(addDays(SAT, 1), 9), { skipped }), ["「羽毛球」", "下一次：1月9日 周六 晚上 19:00–21:00。3 个人来，玲玲 尽量来，阿杰来不了。来不了的，请点链接说一声。", "1月2日停一次。", "去哪儿：Richmond Oval", "https://changle.ca/when/abcdefgh"]);
  assert.deepEqual(words("en", instant(addDays(SAT, 1), 9), { skipped }).slice(1, 3), ["The next one: Sat, Jan 9, 7–9 pm. 3 coming, 玲玲 will try, 阿杰 can't make it. If you can't make it, please say so at the link.", "Skipping Jan 2."]);
  // two of them, and three
  assert.match(words("zh", instant(addDays(SAT, 1), 9), { skipped: [SAT, addDays(SAT, 7)] }).join("|"), /12月26日、1月2日都停。/);
  assert.match(words("en", instant(addDays(SAT, 1), 9), { skipped: [SAT, addDays(SAT, 7), addDays(SAT, 14)] }).join("|"), /Skipping Dec 26, Jan 2 and Jan 9\./);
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

test("a link to one where people meet has no date either, and its bill is news for a few days", () => {
  const at = (day: number, hour: number) => instant(addDays(SAT, day), hour);
  const card = (state: EventState, now: number, lang: "zh" | "en" = "zh") => linkCard(state, lang, now);
  for (const now of [0, at(100, 9)]) assert.deepEqual(card(meet(), now), { title: "羽毛球 · 每周六 晚上 19:00–21:00", line: "点开看这次谁来。来不了的，点一下就行。", picture: "ball" });
  assert.deepEqual(card(meet({ title: "Badminton" }), 0, "en"), { title: "Badminton · Every Saturday, 7–9 pm", line: "Open it to see who's coming, or to say you can't this time.", picture: "ball" });
  const ledger = (n?: number) => ({ id: "ledger1", by: "a", people: ["a", "b"], at: at(0, 21), ...(n ? { n } : {}) });
  assert.match(card(meet({ ledger: ledger() }), at(0, 21)).title, /账单出来了/, "while it is on");
  assert.match(card(meet({ ledger: ledger() }), at(2, 21)).title, /账单出来了/, "and for the days after it");
  assert.match(card(meet({ ledger: ledger() }), at(4, 9)).title, /每周六/, "then it is the next one that there is to say");
  assert.match(card(meet({ ledger: ledger(1) }), at(7, 21)).title, /账单出来了/);
  assert.match(card(meet({ ledger: ledger() }), at(7, 21)).title, /每周六/, "an older one's is not this one's");
});

test("one that is off is passed over; the ones to come and the one before are known", () => {
  const at = (day: number, hour: number) => instant(addDays(SAT, day), hour);
  const state = meet({ once: { 1: { off: true } } });
  assert.deepEqual([turnOf(state, at(0, 8))!.n, turnOf(state, at(1, 8))!.n, turnOf(state, at(15, 8))!.n], [0, 2, 3]);
  // a month of them, with the one that is off in its place
  assert.deepEqual(turnsToCome(state, at(0, 8)).map(({ n, set }) => [n, set.day]), [[0, SAT], [1, addDays(SAT, 7)], [2, addDays(SAT, 14)], [3, addDays(SAT, 21)]]);
  assert.deepEqual(turnsToCome(state, at(0, 20)).map(({ n }) => n), [1, 2, 3, 4], "one that has begun isn't to come");
  assert.deepEqual(turnsToCome(meet({ weekly: undefined }), 0), []);
  // off for longer than that: as far as the one the ticket is for
  const long = meet({ once: Object.fromEntries([1, 2, 3, 4, 5].map((n) => [n, { off: true }])) });
  assert.deepEqual(turnsToCome(long, at(1, 8)).map(({ n }) => n), [1, 2, 3, 4, 5, 6]);
  // the one before: for a week, past those that are off, and until the next begins
  assert.equal(turnBefore(state, at(0, 8)), null, "the first has none");
  assert.equal(turnBefore(state, at(1, 0))!.n, 0);
  assert.equal(turnBefore(state, at(7, 23))!.n, 0, "the one between them was off");
  assert.equal(turnBefore(state, at(8, 1)), null);
  assert.equal(turnBefore(meet(), at(7, 18))!.n, 0);
  assert.equal(turnBefore(meet(), at(7, 19)), null, "the next is on");
  // whose bill it is that comes in now
  assert.deepEqual([at(0, 20), at(1, 9), at(7, 18), at(7, 19), at(8, 1), at(15, 9)].map((now) => billedAt(meet(), now)), [0, 0, 0, 1, 1, 2]);
  assert.equal(billedAt(state, at(7, 20)), 0);
});

test("who comes to one of them: those who always do, but for whoever has said otherwise", () => {
  const state = meet();
  const usual = usualOf(state);
  const who = (once: Parameters<typeof tallyOnce>[2]) => {
    const t = tallyOnce(usual, state.people, once);
    return [counted(t).yes.join(""), counted(t).maybe.join(""), turnout(t, state.people, "zh"), awaySaid(awayOnce(usual, once).map((id) => state.people.find((p) => p.id === id)!.name), "zh")];
  };
  assert.deepEqual(who(undefined), ["abc", "d", "3 个人来，玲玲 尽量来", ""]);
  assert.deepEqual(who({ who: { b: false } }), ["ac", "d", "2 个人来，玲玲 尽量来", "阿杰来不了"]);
  assert.deepEqual(who({ who: { c: false, d: false, e: true } }), ["abe", "", "3 个人来", "Kevin、玲玲来不了"]);
  assert.deepEqual(who({ who: { a: false, b: false, c: false, d: false } }), ["", "", "还没有人来", "4 个人来不了"]);
  assert.deepEqual(who({ who: { d: true, e: true } }), ["abcde", "", "5 个人都能来", ""], "someone who only tries to has said yes to this one");
  assert.equal(awaySaid(["May", "Sam"], "en"), "May, Sam can't make it");
});

test("what is kept of one of them: only what it has of its own", () => {
  let once: EventState["once"] = putWho(undefined, 2, "b", false);
  once = putOff(once, 3, true);
  assert.deepEqual(once, { 2: { who: { b: false } }, 3: { off: true } });
  assert.deepEqual(putOff(once, 3, false), { 2: { who: { b: false } } });
  // where it is: for every week, for one of them, and back
  const oval = { name: "Richmond Oval" }, clear = { name: "Clear One" }, eats = { table: "4821", born: 1 };
  let at = putSpot({ spot: oval, once }, 2, clear, true);
  assert.deepEqual([at.spot, spotOnce(at, 2), spotOnce(at, 3)], [oval, clear, oval]);
  at = putSpot(at, 2, null);
  assert.deepEqual([at.spot, spotOnce(at, 2)], [oval, oval], "taken off that one, they are where they always are");
  assert.deepEqual(putSpot(at, 2, null).spot, null, "and then nowhere");
  at = putSpot(putSpot(at, 2, clear, true), 2, clear);
  assert.deepEqual([at.spot, at.once], [clear, once], "from now on: that one has nothing of its own then");
  assert.deepEqual(spotOnce(putSpot(at, 2, eats), 3), clear, "a table in 随便 is where that one eats");
  // someone leaves; and what is weeks ago is let go of
  assert.deepEqual(tidyOnce({ 1: { who: { b: false } }, 2: { who: { b: false, c: false } }, 3: { off: true } }, 2, "b"), { 2: { who: { c: false } }, 3: { off: true } });
  assert.equal(tidyOnce({ 1: { who: { b: false } } }, 0, "b"), undefined);
});

test("the calendar file leaves out those that are off; whoever comes to one of them alone has that one alone", () => {
  const from = instant(addDays(SAT, 1), 9);
  const state = meet({ once: { 2: { off: true }, 4: { off: true } } });
  const { n, set } = turnOf(state, from)!;
  const at: CalendarEntry = { code: state.code, title: state.title, day: set.day, part: set.part, setAt: set.at, from: set.from, to: set.to, weekly: homeZone(state.places), off: offAfter(state, n), changes: 7 };
  const ics = toIcs(at);
  assert.equal(value(ics, "DTSTART"), ":20270103T020000Z");
  assert.equal(value(ics, "EXDATE"), ":20270110T020000Z|:20270124T020000Z");
  assert.equal(value(ics, "UID"), ":abcdefgh@when.changle.ca");
  // by a clock that changes: that zone's own time, on either side of the change (Toronto's, 14 March 2027)
  const far = toIcs({ ...entry(call(["toronto", "vancouver"], { from: 1020, to: 1080 })), off: [11, 12] });
  assert.equal(value(far, "DTSTART"), ";TZID=America/Toronto:20261226T190000");
  assert.equal(value(far, "EXDATE"), ";TZID=America/Toronto:20270313T190000|;TZID=America/Toronto:20270320T190000");
  // whole days
  assert.equal(value(toIcs({ ...at, part: "day", from: undefined, to: undefined }), "EXDATE"), ";VALUE=DATE:20270109|;VALUE=DATE:20270123");
  const one = toIcs({ ...at, weekly: undefined, alone: true });
  assert.deepEqual([value(one, "RRULE"), value(one, "EXDATE"), value(one, "UID")], ["", "", ":abcdefgh-20270102@when.changle.ca"]);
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
});

const KEY = "k".repeat(43);
/** A room for badminton, set for seven to nine on that Saturday; 小乐's phone is the host's. */
function court({ grain = "periods", weekly = true, now = instant("2026-12-24", 20) }: { grain?: string; weekly?: boolean; now?: number } = {}) {
  const store = memoryStore();
  const room = new EventRoom(store);
  room.create({ code: "abcdefgh", title: "羽毛球", days, grain, hostHash: "host", adminHash: "a", adminSalt: "s", now, today: "2026-12-24" });
  const slot = grain === "day" ? `${SAT}:day` : EVE;
  let n = 0;
  for (const [key, name, answer] of [["host", "小乐", 2], ["jie", "阿杰", 2], ["kevin", "Kevin", 2], ["wang", "老王", 0]] as const) room.saveMine({ keyHash: key, name, answers: answer ? { [slot]: answer } : {}, now: now + n, newId: () => `p${++n}` });
  const act = (action: HostAction, at = now) => room.hostAct("host", action, at, () => `p${++n}`);
  assert.deepEqual(act({ do: "settle", slot: slot as SlotKey, ...(grain === "day" ? {} : { from: 1140, to: 1260 }) }), { ok: true });
  if (weekly) assert.deepEqual(act({ do: "weekly", on: true }), { ok: true });
  return { store, room, act, now, state: () => room.state()!, come: (key: string, turn: unknown, comes: unknown, at = now) => room.come(key, { n: turn, comes }, at) };
}
const bad = { ok: false, error: "bad" };

test("the room: people who meet have it too, and each of them says for one of them whether they come", () => {
  const { store, room, act, state, come } = court();
  assert.equal(state().weekly, true);
  assert.deepEqual(come("jie", 1, false), { ok: true });
  assert.deepEqual(come("wang", 0, true), { ok: true });
  assert.deepEqual(state().once, { 0: { who: { p4: true } }, 1: { who: { p2: false } } });
  assert.deepEqual(new EventRoom(store).state(), state(), "it's there after a restart");
  assert.deepEqual(come("stranger", 0, true), { ok: false, error: "name" });
  for (const [n, comes] of [[-1, true], [0.5, true], ["1", true], [9, true], [1, "no"], [undefined, true]] as const) assert.deepEqual(come("jie", n, comes), bad, `${n} ${comes}`);
  assert.deepEqual(come("jie", 8, false), { ok: true });
  // the host, for somebody who said so in the chat
  assert.deepEqual(act({ do: "who", n: 0, id: "p3", comes: false }), { ok: true });
  assert.deepEqual(act({ do: "who", n: 0, id: "nobody", comes: false }), bad);
  assert.deepEqual(room.hostAct("jie", { do: "who", n: 0, id: "p3", comes: true }, 0), { ok: false, error: "forbidden" });
  // someone who leaves is in none of them any more
  act({ do: "remove", id: "p4" });
  assert.deepEqual(state().once, { 0: { who: { p3: false } }, 1: { who: { p2: false } }, 8: { who: { p2: false } } });
  // another day, and it starts anew
  act({ do: "settle", slot: `${days[1]}:eve` });
  assert.equal(state().once, undefined);
  assert.equal(state().weekly, true);
});

test("the room: one of them is off, and on again; also when the one after it is off too", () => {
  const { act, state, now } = court();
  assert.deepEqual(act({ do: "off", n: 0, off: true }), { ok: true });
  assert.equal(turnOf(state(), now)!.n, 1);
  act({ do: "off", n: 1, off: true });
  assert.equal(turnOf(state(), now)!.n, 2);
  for (const n of [0, 1]) assert.deepEqual(act({ do: "off", n, off: false }), { ok: true }, `${n} is on again`);
  assert.equal(state().once, undefined);
  assert.deepEqual(act({ do: "off", n: 0, off: "yes" }), bad);
  assert.deepEqual(court({ weekly: false }).act({ do: "off", n: 0, off: true }), bad, "one that isn't every week is chosen again instead");
  // three weeks on: what was said of the first is let go of with the next thing that is
  act({ do: "off", n: 0, off: true });
  const later = instant(addDays(SAT, 20), 9);
  assert.deepEqual(act({ do: "off", n: 0, off: false }, later), bad);
  act({ do: "off", n: 4, off: true }, later);
  assert.deepEqual(state().once, { 4: { off: true } });
});

test("the room: where they are every week, and where one of them is", () => {
  const { act, state } = court({ weekly: false });
  const where = () => [state().spot, state().once];
  // a table in 随便, chosen for the one that was set, is that one's alone once it is every week
  act({ do: "edit", spot: { table: "4821", born: 1 } });
  act({ do: "weekly", on: true });
  assert.deepEqual(where(), [null, { 0: { spot: { table: "4821", born: 1 } } }]);
  act({ do: "edit", spot: { name: "Richmond Oval" } });
  assert.deepEqual(where(), [{ name: "Richmond Oval" }, undefined]);
  act({ do: "edit", spot: { name: "Clear One" }, only: true });
  assert.deepEqual(where(), [{ name: "Richmond Oval" }, { 0: { spot: { name: "Clear One" } } }]);
  act({ do: "edit", spot: null });
  assert.deepEqual(where(), [{ name: "Richmond Oval" }, undefined]);
  // the name alone changes nothing about it
  act({ do: "edit", title: "打球" });
  assert.deepEqual(where(), [{ name: "Richmond Oval" }, undefined]);
  // turned off, the one there is has the one place
  act({ do: "edit", spot: { name: "Clear One" }, only: true });
  act({ do: "weekly", on: false });
  act({ do: "edit", spot: { name: "Oval" } });
  assert.deepEqual(where(), [{ name: "Oval" }, undefined]);
});

test("the room: each of them has a bill of its own", () => {
  const { room, state } = court();
  const at = (day: number, hour: number) => instant(addDays(SAT, day), hour);
  const put = (id: string, now: number, more: object = {}) => room.putLedger("jie", { id, key: KEY, people: ["p1", "p2"], ...more }, now);
  assert.deepEqual(put("ledger1", at(1, 0)), { ok: true });
  assert.equal(state().ledger!.n, undefined, "the first's");
  assert.deepEqual(put("ledger2", at(3, 0)), { ok: false, error: "exists" });
  assert.deepEqual(put("ledger2", at(3, 0), { instead: true }), { ok: true });
  // a week on
  assert.deepEqual(put("ledger3", at(7, 20)), { ok: true });
  assert.deepEqual([state().ledger!.id, state().ledger!.n], ["ledger3", 1]);
  assert.deepEqual(put("ledger4", at(9, 9)), { ok: false, error: "exists" });
  // once isn't, whenever it comes
  const once = court({ weekly: false });
  assert.deepEqual(once.room.putLedger("jie", { id: "ledger1", key: KEY, people: ["p1"] }, at(0, 21)), { ok: true });
  assert.deepEqual(once.room.putLedger("jie", { id: "ledger2", key: KEY, people: ["p1"] }, at(20, 21)), { ok: false, error: "exists" });
});

test("the room: a whole day every week", () => {
  const { state } = court({ grain: "day" });
  assert.deepEqual([turnOf(state(), instant(addDays(SAT, 1), 1))!.set.day, linkCard(state(), "zh", 0).title], [addDays(SAT, 7), "羽毛球 · 每周六"]);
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
