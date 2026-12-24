/*
 * The world clock's sky and its meeting times (src/tools/clock). Run with `npx tsx tests/clock.test.ts`
 *  1. Sunrise and sunset against published almanac times, both hemispheres, summer and winter.
 *  2. The day and the night an instant falls in join up, end to end, for every city, all year.
 *  3. The moon's phase on known full and new moons.
 *  4. The palette: every altitude has a color, and white words stay readable on the sky behind them.
 *  5. A time that suits everyone: who is awake, the slot's ends, the best moment in it.
 *  6. Links: a time and its cities, there and back; nonsense is dropped.
 *  7. The words: which day it is there, how far ahead, whether they're up.
 *  8. The reel: it follows the finger, coasts to a quarter of an hour, can be caught, comes back to now.
 *  9. 跨年 and 除夕: the dates, who gets there first, when it's offered, its words, and the fireworks.
 * 10. Finding a city by its name, its country's or its province's.
 */
import { feastAt, LUNAR, momentText, PARTY, relayOf, stopText, untilText, wishText } from "../src/tools/clock/feast";
import { findCities } from "../src/tools/clock/find";
import { burstsAt, stillBeat } from "../src/tools/clock/fireworks";
import { callLink, clockLink, MAX_CITIES, readLink, readStamp, stamp } from "../src/tools/clock/link";
import { cleanPlaces, clockLink as whenLink } from "../../tools/when/src/engine/call";
import { ease, slots } from "../src/tools/clock/meet";
import { PER_PIXEL, QUARTER, REACH, Reel } from "../src/tools/clock/reel";
import { SCENES } from "../src/tools/clock/scenes";
import { doingAt, dull, litShare, moonPhase, palette, sunAltitude, watchAt, type Rgb } from "../src/tools/clock/sky";
import { aheadText, clockLine, dateText, dayText, doingText, fromNowText, stretchText, wallAt } from "../src/tools/clock/words";
import { CITIES, CITY_BY_ID, offsetMin, partsIn, zonedToUtc } from "../src/tools/tz";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const eq = (got: unknown, want: unknown, msg: string) => ok(got === want, `${msg} → ${JSON.stringify(got)}${got === want ? "" : `, wanted ${JSON.stringify(want)}`}`);
const HOUR = 3_600_000;

// 1. sunrise and sunset, UTC, from published tables (to the minute); ours may be 3 minutes off
const near = (got: number, want: number, msg: string, mins = 3) => ok(Math.abs(got - want) <= mins * 60_000, `${msg} → ${new Date(got).toISOString().slice(0, 16)}`);
const day = (id: string, noonUtc: number) => watchAt(CITY_BY_ID[id].at, noonUtc);
{
  const v = day("vancouver", Date.UTC(2026, 5, 21, 20));
  near(v.from, Date.UTC(2026, 5, 21, 12, 7), "Vancouver's sun is up at 5:07 on midsummer's day");
  near(v.to, Date.UTC(2026, 5, 22, 4, 21), "and down at 21:21");
  const w = day("vancouver", Date.UTC(2026, 11, 21, 20));
  near(w.from, Date.UTC(2026, 11, 21, 16, 5), "up at 9:05 in midwinter (the clocks stay on summer time)");
  near(w.to, Date.UTC(2026, 11, 22, 0, 16), "and down at 17:16");
  const l = day("london", Date.UTC(2026, 11, 21, 12));
  near(l.from, Date.UTC(2026, 11, 21, 8, 4), "London's is up at 8:04 in midwinter");
  near(l.to, Date.UTC(2026, 11, 21, 15, 53), "and down at 15:53");
  const s = day("sydney", Date.UTC(2026, 11, 22, 2));
  near(s.from, Date.UTC(2026, 11, 21, 18, 42), "Sydney's is up at 5:42 the same week");
  near(s.to, Date.UTC(2026, 11, 22, 9, 5), "and down at 20:05");
  const q = day("singapore", Date.UTC(2026, 2, 20, 5));
  ok(Math.abs(q.to - q.from - 12.1 * HOUR) < 0.1 * HOUR, `Singapore's day at the equinox is about twelve hours → ${((q.to - q.from) / HOUR).toFixed(2)}`);
}
ok(sunAltitude([0, 0], Date.UTC(2026, 2, 20, 12, 7)) > 89, "at the equinox the sun stands over the equator at noon");
ok(sunAltitude(CITY_BY_ID.vancouver.at, Date.UTC(2026, 11, 22, 8)) < -50, "Vancouver's midwinter midnight is as dark as it gets");

// 2. one day's end is the next night's start
{
  let bad = 0;
  let spans = 0;
  for (const c of CITIES) {
    for (let d = 0; d < 366; d += 7) {
      const t = Date.UTC(2026, 0, 1 + d, d % 24);
      const a = watchAt(c.at, t);
      const b = watchAt(c.at, a.to + 60_000);
      spans++;
      if (!(a.from <= t && t < a.to) || a.up === b.up || Math.abs(b.from - a.to) > 90_000) bad++;
      const high = sunAltitude(c.at, (a.from + a.to) / 2);
      if (a.up ? high < 5 : high > -1) bad++;
      if (Math.abs(sunAltitude(c.at, a.from) + 0.833) > 0.35) bad++;
    }
  }
  eq(bad, 0, `${spans} days and nights in ${CITIES.length} cities join up, and the sun is on the horizon where they meet`);
}

// 3. the moon
const phaseNear = (ms: number, want: number, msg: string) => {
  const d = Math.abs(moonPhase(ms) - want);
  ok(Math.min(d, 1 - d) < 0.025, `${msg} → ${moonPhase(ms).toFixed(3)}`);
};
phaseNear(Date.UTC(2026, 11, 24, 1, 28), 0.5, "full on 2026-12-24");
phaseNear(Date.UTC(2026, 7, 12, 17, 37), 0, "new on 2026-08-12 (the solar eclipse)");
phaseNear(Date.UTC(2026, 2, 3, 11, 38), 0.5, "full on 2026-03-03 (the lunar eclipse)");

// 4. the colors
{
  const lum = (c: Rgb) => {
    const f = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2];
  };
  let worst = 99;
  let where = "";
  for (let alt = -60; alt <= 90; alt += 0.5)
    for (const morning of [true, false])
      for (const grey of [0, 0.25, 0.5, 0.75, 0.94]) {
        const p = dull(palette(alt, morning), grey);
        if (Object.values(p).some((c) => c.some((v) => !(v >= 0 && v <= 255)))) failed++;
        for (const k of ["top", "middle"] as const) {
          const r = 1.05 / (lum(p[k]) + 0.05);
          if (r < worst) [worst, where] = [r, `${k} at ${alt}° ${morning ? "going up" : "going down"}, ${grey} grey`];
        }
      }
  ok(worst >= 4.3, `white words on the sky never fall under 4.3:1, clear or clouded → ${worst.toFixed(2)} (${where})`);
  eq(CITIES.filter((c) => !SCENES[c.scene ?? c.id]).map((c) => c.id).join(), "", "every city has its own picture");
  ok(Object.values(SCENES).every((s) => [...s.parts, ...(s.front ?? [])].every(([color, d]) => /^#[0-9a-f]{6}$/.test(color) && d.length > 0 && !/NaN|undefined|Infinity/.test(d))), "and every line of it is drawn");
}
ok(litShare(20) > 0.8 && litShare(3) < 0.1 && Math.abs(litShare(23.999) - litShare(0)) < 0.02 && Math.abs(litShare(21.499) - litShare(21.5)) < 0.01, "windows are lit in the evening, dark in the small hours, and never jump");
eq([2, 6.5, 8, 14, 22.5, 23].map(doingAt).join(), "asleep,up,day,day,late,asleep", "what people are doing");

// 5. a time that suits everyone
eq([6.9, 7, 8, 9, 20.9, 21, 22, 23, 0].map(ease).join(), "0,0.5,0.8,1,1,0.8,0.5,0,0", "how well an hour suits a call");
{
  const now = Date.UTC(2026, 11, 22, 16); // 9:00 in Vancouver, midnight in China
  const [a, b] = slots(["America/Vancouver", "Asia/Shanghai"], now);
  eq(a.asleep.length, 0, "Vancouver and China can both be awake");
  // China wakes at 7:00 (16:00 in Vancouver), Vancouver turns in at 23:00 (14:00 there)
  eq(new Date(a.from).toISOString(), "2026-12-22T23:00:00.000Z", "from 16:00 in Vancouver, 7:00 in China");
  eq(new Date(a.to).toISOString(), "2026-12-23T06:00:00.000Z", "to 23:00 in Vancouver");
  eq(new Date(a.best).toISOString(), "2026-12-23T01:00:00.000Z", "the kindest moment is 18:00 and 9:00");
  eq(b.from - a.from, 24 * HOUR, "then the same hours a day later");
  const c = slots(["America/Vancouver", "Asia/Shanghai"], now)[2];
  eq(new Date(c.from).toISOString(), "2026-12-23T14:00:00.000Z", "and last the odd hour at 7:00 in Vancouver, 22:00 in China");
}
{
  const zones = ["America/Vancouver", "America/Toronto", "Europe/Paris", "Asia/Shanghai", "Europe/London", "Asia/Tokyo", "Australia/Sydney"];
  const now = Date.UTC(2026, 11, 22, 16);
  const list = slots(zones, now);
  ok(list.length > 0 && list[0].asleep.length >= 1, `the seven cities never all wake together: ${list[0].asleep.length} asleep at the best of times`);
  ok(list.every((s) => s.asleep.length === list[0].asleep.length && s.best >= s.from && s.best < s.to && s.from >= now), "every slot is as good, still to come, and its moment lies in it");
  ok(list[0].asleep.every((i) => ease(((list[0].best / 60_000 + offsetMin(zones[i], list[0].best)) / 60) % 24) === 0), "and the ones named asleep are");
}
eq(slots([], 0).length, 0, "no cities, no slot");
ok(slots(["Asia/Tokyo"], Date.UTC(2026, 0, 1))[0].asleep.length === 0, "one city: whenever it's awake");

// 6. links
const at = Date.UTC(2026, 11, 23, 1, 30);
eq(stamp(at), "20261223T0130Z", "a time in a link");
eq(readStamp("20261223T0130Z"), at, "and back");
eq([null, "", "20261340T0130Z", "20261223T2560Z", "2026-12-23"].map(readStamp).join("|"), "||||", "what isn't a time is dropped");
eq(clockLink(at, ["vancouver", "china"], "friend"), "https://changle.ca/tools/clock?t=20261223T0130Z&c=vancouver,china&from=friend", "the whole link");
eq(JSON.stringify(readLink("?t=20261223T0130Z&c=vancouver,china,nowhere,vancouver,constructor&from=friend")), JSON.stringify({ at, ids: ["vancouver", "china"], set: false }), "a link read: each city once, only the ones there are");
eq(JSON.stringify(readLink("")), JSON.stringify({ at: null, ids: [], set: false }), "no link, nothing asked");
{
  // on to 约时间, and back from its ticket: each app reads what the other writes
  const cities = CITIES.slice(0, MAX_CITIES + 3).map((c) => c.id);
  const there = callLink(at, cities);
  eq(there, `/when/?c=${cities.slice(0, MAX_CITIES).join(",")}&t=20261223T0130Z`, "the vote: the cities it can take, and the day");
  eq(cleanPlaces(new URLSearchParams(there.slice(there.indexOf("?"))).get("c")!.split(",")).join(), cities.slice(0, MAX_CITIES).join(), "约时间 knows every one of them");
  const back = whenLink(["vancouver", "china"], at);
  eq(JSON.stringify(readLink(back.slice(back.indexOf("?")))), JSON.stringify({ at, ids: ["vancouver", "china"], set: true }), "and the way back opens the clock at that moment, the one that was set");
}

// 7. the words
{
  const now = Date.UTC(2026, 11, 22, 16, 10); // Tuesday 9:10 in Vancouver, Wednesday 0:10 in China
  const here = wallAt("America/Vancouver", now);
  const there = wallAt("Asia/Shanghai", now);
  eq(`${clockLine(here, "zh")} ${clockLine(there, "zh")} ${clockLine(there, "en")}`, "09:10 00:10 12:10 am", "the time on the wall");
  eq(dayText(there, here.date, "zh"), "明天 周三", "it's tomorrow there");
  eq(dayText(there, here.date, "en"), "Tomorrow, Wed", "in English too");
  eq(dayText(wallAt("Asia/Shanghai", now + 86_400_000), here.date, "zh"), "后天 周四", "a day further on");
  eq(dayText(wallAt("Asia/Shanghai", now + 3 * 86_400_000), here.date, "zh"), "12月26日 周六", "and by its date after that");
  eq(dateText(there, "zh") + " " + dateText(there, "en"), "12月23日 周三 Wed, Dec 23", "the date in full");
  eq([900, -180, 330, 0, 345].map((m) => aheadText(m, "zh")).join("|"), "快 15 小时|慢 3 小时|快 5 个半小时|跟你一样|快 5 小时 45 分", "how far ahead");
  eq([900, -180, 330, 0].map((m) => aheadText(m, "en")).join("|"), "15h ahead|3h behind|5½h ahead|same as you", "in English too");
  const day = (h: number, m = 0, d = 22) => ({ year: 2026, month: 12, day: d, hour: h, minute: m, weekday: (d - 20) % 7, date: 20_000 + d });
  eq(stretchText(day(16), day(21), 20_022, "zh"), "你这里 今天 周二 16:00 – 21:00", "from when to when, on your own clock");
  eq([stretchText(day(16), day(21), 20_022, "en"), stretchText(day(10, 30), day(13), 20_022, "en"), stretchText(day(0, 0, 23), day(5, 30, 23), 20_022, "en"), stretchText(day(9, 0, 25), day(12, 0, 25), 20_022, "en")].join("|"), "Today 4 – 9 pm, your time|Today 10:30 am – 1 pm, your time|Tomorrow 12 – 5:30 am, your time|Fri, Dec 25, 9 am – 12 pm, your time", "and in English, no longer than it needs to be");
  eq([195, -120, 4320, 45, 236, 11].map((m) => fromNowText(now + m * 60_000, now, "zh")).join("|"), "3 小时 15 分后|2 小时前|3 天后|45 分后|4 小时后|11 分后", "how far from now, to the quarter past an hour");
  eq([3, 7, 12, 22.5].map((h) => doingText(h, "zh")).join("|"), "睡了|刚起床||快睡了", "and whether they're up");
  let off = 0;
  for (const c of CITIES)
    for (let h = 0; h < 400; h++) {
      const t = Date.UTC(2026, 0, 1) + h * 22 * HOUR + 7 * 60_000;
      const [a, b] = [wallAt(c.tz, t), partsIn(c.tz, t)];
      if (a.year !== b.year || a.month !== b.month || a.day !== b.day || a.hour !== b.hour || a.minute !== b.minute || a.weekday !== b.weekday) off++;
    }
  eq(off, 0, `the wall clock agrees with the browser's own in all ${CITIES.length} cities, all year`);
}

// 8. the reel, on a clock of its own
{
  const NOW = Date.UTC(2026, 11, 22, 16, 10);
  const drive = (calm = false, start: number | null = null) => {
    let t = 0;
    let next: ((t: number) => void) | null = null;
    const seen: number[] = [];
    const rests: (number | null)[] = [];
    const reel = new Reel({ now: () => NOW, show: (ms) => seen.push(ms), rest: (ms) => rests.push(ms), calm: () => calm, frame: (f) => ((next = f), 1), stop: () => (next = null) }, start);
    const play = (frames = 1000) => {
      let n = 0;
      while (next && n < frames) {
        const f: (t: number) => void = next;
        next = null;
        t += 16;
        f(t);
        n++;
      }
      return n;
    };
    return { reel, seen, rests, play };
  };
  const a = drive();
  a.reel.grab();
  a.reel.drag(30);
  eq(a.reel.shown - NOW, HOUR, "thirty pixels to the right is an hour later");
  a.reel.drop(0);
  a.play();
  eq(a.rests.at(-1), Date.UTC(2026, 11, 22, 17, 15), "let go at 17:10 it rests on 17:15");
  a.reel.grab();
  a.reel.drag(-33);
  a.reel.drop(0);
  a.play();
  eq(a.rests.at(-1), null, "brought back near now, it's the live clock again");

  const b = drive();
  b.reel.grab();
  b.reel.drag(100);
  const held = b.reel.shown;
  b.reel.drop(1.2);
  const frames = b.play();
  const end = b.rests.at(-1)!;
  ok(end % QUARTER === 0 && end > held + 6 * HOUR && end < held + 10 * HOUR, `a throw carries on ${((end - held) / HOUR).toFixed(2)} hours and stops on a quarter`);
  ok(frames > 20 && frames < 90, `in ${frames} frames`);
  const run = b.seen.slice(1);
  ok(run.every((v, i) => !i || v >= run[i - 1] - 1), "never backwards on the way");
  ok(Math.abs((run[2] - run[1]) / 16 / PER_PIXEL - 1.2) < 0.25, `leaving at the finger's own speed → ${((run[2] - run[1]) / 16 / PER_PIXEL).toFixed(2)} px/ms`);

  const c = drive();
  c.reel.to(NOW + 10 * HOUR);
  c.play(20);
  const mid = c.reel.shown;
  c.reel.grab();
  ok(!c.reel.moving && mid > NOW && mid < NOW + 10 * HOUR, "on its way somewhere it can be caught, and stays where it was caught");
  c.reel.drag(0);
  eq(c.reel.shown, mid, "with no jump");
  c.reel.to(null);
  c.play();
  eq(c.rests.at(-1), null, "and sent back to now");

  const d = drive();
  d.reel.grab();
  d.reel.drag(9999);
  ok(d.reel.shown > NOW + REACH && d.reel.shown < NOW + REACH * 1.3, "past a week it gives, but little");
  d.reel.drop(5);
  d.play();
  eq(d.rests.at(-1), Math.round((NOW + REACH) / QUARTER) * QUARTER, "and comes back to the end");

  const e = drive(true);
  e.reel.to(NOW + HOUR);
  eq(e.rests.length, 1, "with less motion asked for, it's simply there");

  // a long way: whole days go unseen, or a week of nights and mornings would flash by in a second
  const DAY = 24 * HOUR;
  for (const days of [1.4, 3, 9.2, -6.5]) {
    const f = drive();
    f.reel.to(NOW + days * DAY);
    const seen = f.play();
    const way = f.seen.slice(1);
    const shown = Math.abs(way[way.length - 1] - way[0]) / DAY;
    ok(f.rests.at(-1) === NOW + days * DAY && seen > 30 && shown <= 1.5 && shown > 0.4 && (days > 0 ? way[0] >= NOW : way[0] <= NOW), `${days} days away, ${shown.toFixed(2)} of them are seen going by`);
    ok(Math.abs((((way[0] - NOW) % DAY) + 1.5 * DAY) % DAY - 0.5 * DAY) < 2 * HOUR, "starting from the hour it was");
  }
  // a time further off than a finger reaches: it's taken from there, not pulled back
  const g = drive(false, NOW + 9 * DAY);
  g.reel.grab();
  g.reel.drag(-30);
  eq(g.reel.shown, NOW + 9 * DAY - HOUR, "nine days off, thirty pixels back is an hour back");
  g.reel.drag(30);
  ok(g.reel.shown > NOW + 9 * DAY && g.reel.shown < NOW + 9 * DAY + 0.3 * HOUR, "and further on it only gives a little");
  g.reel.drop(0);
  g.play();
  eq(g.rests.at(-1), NOW + 9 * DAY - (NOW % QUARTER) + (NOW % QUARTER > QUARTER / 2 ? QUARTER : 0), "let go, it rests where it was");
}

// 9. 跨年 and 除夕
{
  const list = (s: string) => s.split(" ").map((id) => CITY_BY_ID[id]);
  const mine = list("vancouver toronto paris china london tokyo sydney");
  const V = "America/Vancouver";
  const now = Date.UTC(2026, 11, 22, 19);
  const r = relayOf(mine, now, V)!;
  eq(r.stops.map((s) => s.ids.join("+")).join(" "), "sydney tokyo china paris london toronto vancouver", "the New Year goes round from Sydney to Vancouver");
  eq(new Date(r.stops[2].at).toISOString(), "2026-12-31T16:00:00.000Z", "China's midnight is nine in the morning in Vancouver");
  eq(new Date(r.stops[6].at).toISOString(), "2027-01-01T07:00:00.000Z", "Vancouver's own, on the time it keeps all year now");
  eq([relayOf(mine, Date.UTC(2026, 11, 16, 19), V), relayOf(mine, Date.UTC(2026, 11, 17, 19), V)?.days].join("|"), "|14", "offered from two weeks before");
  eq(relayOf(mine, Date.UTC(2026, 11, 31, 16, 30), V)!.stops[0].ids[0], "china", "half an hour into China's year it's still China's turn");
  eq(relayOf(mine, Date.UTC(2026, 11, 31, 17), V)!.stops.map((s) => s.ids[0]).join(" "), "paris london toronto vancouver", "an hour in, Paris is next");
  eq(relayOf(mine, Date.UTC(2027, 0, 1, 7, 50), V), null, "and when all of them have had it, it's over");
  eq(relayOf([], now, V), null, "no cities, no New Year");

  const l = relayOf(list("vancouver china hongkong singapore paris seoul"), Date.UTC(2027, 0, 28, 18), V)!;
  eq(`${l.kind} ${l.year} ${l.days} ${l.stops.map((s) => s.ids.join("+")).join(" ")}`, "lunar 2027 8 china+hongkong+singapore vancouver", "then Lunar New Year, where it's kept");
  eq(new Date(l.stops[0].at).toISOString(), "2027-02-05T16:00:00.000Z", "at midnight in Beijing on February 6");
  // the browser's own Chinese calendar agrees, except in the two years when the new moon comes minutes from midnight in Beijing
  const chinese = new Intl.DateTimeFormat("en-u-ca-chinese", { timeZone: "Asia/Shanghai", month: "numeric", day: "numeric" });
  const isFirst = (y: number, m: number, d: number) => {
    const p = Object.fromEntries(chinese.formatToParts(Date.UTC(y, m - 1, d, 4)).map((x) => [x.type, x.value]));
    return p.month === "1" && p.day === "1";
  };
  const out = Object.entries(LUNAR).filter(([y, [m, d]]) => !isFirst(Number(y), m, d)).map(([y]) => y);
  ok(out.every((y) => y === "2027" || y === "2030"), `the dates hold against the browser's calendar, but for 2027 and 2030 → ${out.join() || "none"}`);
  // the moon says so in every one of them: new within the day
  ok(Object.entries(LUNAR).every(([y, [m, d]]) => {
    const p = moonPhase(Date.UTC(Number(y), m - 1, d, 4));
    return Math.min(p, 1 - p) < 0.045;
  }), "and the moon is new on each");

  const cn = CITY_BY_ID.china;
  const mid = Date.UTC(2026, 11, 31, 16);
  eq([-1, 0, PARTY - 1, PARTY].map((m) => feastAt(cn, mid + m * 60_000)?.kind ?? "-").join(), "-,year,year,-", "fireworks from midnight on, for three quarters of an hour");
  eq(CITIES.filter((c) => feastAt(c, zonedToUtc(c.tz, 2027, 2, 6, 0, 0))).map((c) => c.id).filter((id) => ["harbin", "macau", "kaohsiung", "lhasa", "seoul", "seattle", "chicago", "tokyo", "calgary"].includes(id)).join(), "calgary,harbin,lhasa,macau,kaohsiung", "除夕 is kept in every home town, and across Canada");
  eq([feastAt(cn, Date.UTC(2027, 1, 5, 16))?.kind, feastAt(CITY_BY_ID.seoul, Date.UTC(2027, 1, 5, 15))?.kind, feastAt(CITY_BY_ID.paris, Date.UTC(2027, 1, 5, 23))?.kind].join(), "lunar,,", "on 除夕 over China, not over Seoul or Paris");

  eq([9, 0, -1].map((days) => untilText({ kind: "year", days }, "zh")).join("|") + "|" + [5, 0, -1].map((days) => untilText({ kind: "lunar", days }, "zh")).join("|"), "跨年还有 9 天|今天跨年|正在跨年|除夕还有 5 天|今天除夕|正在过年", "the words on the button");
  eq([9, 1, 0, -1].map((days) => untilText({ kind: "year", days }, "en")).join("|") + "|" + untilText({ kind: "lunar", days: 5 }, "en"), "New Year in 10 days|New Year in 2 days|New Year's Eve|Happy New Year|Lunar New Year in 6 days", "in English too");
  eq([stopText(r, 0, ["悉尼"], undefined, "zh"), stopText(r, 2, ["中国"], undefined, "zh"), stopText(r, 6, ["温哥华"], "温哥华", "zh"), stopText(r, 6, ["檀香山"], undefined, "zh"), stopText(l, 0, ["中国", "香港", "新加坡"], undefined, "zh")].join("|"), "悉尼最先跨年|中国跨年了|轮到你了，温哥华|檀香山最后跨年|中国、香港等 3 地过年了", "at each stop");
  eq([stopText(r, 0, ["Sydney"], undefined, "en"), stopText(r, 2, ["China"], undefined, "en"), stopText(r, 6, ["Vancouver"], "Vancouver", "en"), stopText(l, 0, ["China", "Hong Kong", "Singapore"], undefined, "en")].join("|"), "Sydney, first into 2027|It's 2027 in China|Your turn, Vancouver|New Year in China, Hong Kong + 1 more", "in English too");
  eq([wishText({ kind: "year", year: 2027 }, "zh"), wishText({ kind: "lunar", year: 2027 }, "zh"), wishText({ kind: "lunar", year: 2028 }, "zh"), momentText({ kind: "year", year: 2027 }, ["中国"], "zh"), momentText({ kind: "lunar", year: 2027 }, ["China"], "en")].join("|"), "新年快乐|羊年大吉|猴年大吉|中国跨年的那一刻|Lunar New Year arrives in China", "the wish and the picture's title");

  // the fireworks keep to the gap between the words, high enough to be seen and low enough to be whole
  let astray = 0;
  let least = 99;
  for (const c of CITIES)
    for (const w of [300, 340, 470, 1080]) {
      for (let beat = 0; beat < 40; beat += 0.7) for (const b of burstsAt(c.scene ?? c.id, w, "year", beat)) if (b.x < w * 0.36 || b.x > w * 0.58 || b.y - b.size < 0 || b.y + b.size > 60) astray++;
      const still = burstsAt(c.scene ?? c.id, w, "year", stillBeat(c.scene ?? c.id, w, "year"));
      least = Math.min(least, still.filter((b) => b.open > 0.12 && b.open < 0.55).length);
    }
  eq(astray, 0, "every firework opens in the gap between the name and the time");
  ok(least >= 2, `a picture that stands still has at least ${least} in bloom`);
}

{
  console.log("\n10. finding a city");
  const found = (words: string) => findCities(words).map((c) => c.id);
  for (const [words, id] of [["日本", "tokyo"], ["四川", "chengdu"], ["加拿大", "vancouver"], ["Hawaii", "honolulu"], ["york", "newyork"], ["sao paulo", "saopaulo"], ["Xi'an", "xian"], ["三藩市", "sanfrancisco"], ["溫哥華", "vancouver"], ["東京", "tokyo"], ["中国", "china"]] as const) eq(found(words)[0], id, `${words} is ${id}`);
  ok(!found("tai").includes("london"), "a word is found from its start: no London in Bri-tai-n");
  eq(found("火星").length + found("  ").length, 0, "nothing for what isn't there");
  const lost = CITIES.filter((c) => found(c.zh)[0] !== c.id || found(c.en)[0] !== c.id);
  eq(lost.length, 0, "every city comes first by both its own names");
}

console.log(failed ? `\n${failed} failed` : "\nall good");
process.exit(failed ? 1 : 0);
