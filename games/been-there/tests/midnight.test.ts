// New Year on the board as the real cities have it (client/midnight.ts), and what it does to the 3D board's
// room and sky (world3d/year.ts, sparks.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { CITIES } from "../src/engine";
import { TIME_ZONE } from "../src/client/art/places";
import { AHEAD, LEAD, WISH, atHome, leftOf, midnightAt, midnightNext, midnights, yearIn, type Midnight } from "../src/client/midnight";
import { Sparks } from "../src/client/world3d/sparks";
import { DAWN, RISE, SHOW, dayDuring, dimDuring, shellsOf } from "../src/client/world3d/year";

const HOUR = 3_600_000;
const away = () => false;
/** Vancouver's clock (UTC-7 all year since March 2026), as "12-31 22:00". */
const inVancouver = (at: number) => new Date(at - 7 * HOUR).toISOString().slice(5, 16).replace("T", " ");

test("every city on the board has its New Year when its own clocks say so, and its own words for it", () => {
  for (const { id } of CITIES) {
    assert.ok(AHEAD[id] !== undefined && WISH[id], id);
    // (Vancouver's isn't asked of the time zone tables: an older one still puts its clocks back in November)
    if (id === "vancouver") continue;
    for (const year of [2027, 2028, 2029]) {
      const at = Date.UTC(year, 0, 1) - AHEAD[id] * 60_000;
      const there = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE[id], dateStyle: "short", timeStyle: "short", hour12: false }).format(at);
      assert.match(there, new RegExp(`^${year}-01-01, (00|24):00$`), `${id}: ${there}`);
    }
  }
  assert.equal(AHEAD.vancouver, -7 * 60);
});

test("the midnights go round from Sydney to Las Vegas, the cities that share one together", () => {
  const all = midnights(2027);
  assert.deepEqual(all.map((m) => `${inVancouver(m.at)} ${m.cities.length}`), [
    "12-31 06:00 1", "12-31 08:00 2", "12-31 09:00 4", "12-31 10:00 1", "12-31 11:30 1", "12-31 13:00 1", "12-31 14:00 1",
    "12-31 15:00 2", "12-31 16:00 2", "12-31 17:00 1", "12-31 20:00 2", "12-31 22:00 1", "12-31 23:00 1", "01-01 00:00 1", "01-01 01:00 1",
  ]);
  assert.equal(all.flatMap((m) => m.cities).length, CITIES.length);
  assert.deepEqual(all[0].cities, ["sydney"]);
  assert.deepEqual(all.at(-1)!.cities, ["lasvegas"]);
});

test("a midnight is on the screens from ten seconds before it till the room is back to its day; none at any other time", () => {
  const ny = midnights(2027).find((m) => m.cities[0] === "newyork")!;
  assert.equal(midnightAt(ny.at - LEAD - 1, away), null);
  assert.deepEqual(midnightAt(ny.at - LEAD, away), ny);
  assert.deepEqual(midnightAt(ny.at + SHOW.away + DAWN - 1, away), ny);
  assert.equal(midnightAt(ny.at + SHOW.away + DAWN, away), null);
  assert.deepEqual(midnightAt(ny.at + SHOW.home + DAWN - 1, () => true), ny);
  // (never two at once)
  const all = midnights(2027);
  for (let i = 1; i < all.length; i++) assert.ok(all[i].at - LEAD > all[i - 1].at + SHOW.home + DAWN);
  for (const day of [Date.UTC(2026, 11, 24), Date.UTC(2027, 0, 3), Date.UTC(2027, 6, 1), Date.UTC(2026, 10, 1)]) {
    assert.equal(midnightAt(day, away), null);
    assert.equal(midnightNext(day), null);
  }
  // Next year too, and the year after.
  for (const y of [2028, 2029]) assert.equal(midnightAt(Date.UTC(y, 0, 1) + 1000, away)?.year, y);
});

test("before a game: the next city to have it, from half a day before Sydney until Las Vegas has had it", () => {
  const all = midnights(2027);
  assert.equal(midnightNext(all[0].at - 12 * HOUR - 1), null);
  assert.deepEqual(midnightNext(all[0].at - 12 * HOUR)?.cities, ["sydney"]);
  assert.deepEqual(midnightNext(all[0].at)?.cities, ["tokyo", "seoul"]);
  assert.deepEqual(midnightNext(all.at(-1)!.at - 1)?.cities, ["lasvegas"]);
  assert.equal(midnightNext(all.at(-1)!.at), null);
});

test("the big one is the midnight the people at the screen have themselves, whatever their phone thinks of British Columbia's clocks", () => {
  const all = midnights(2027);
  const homes = (zone: string, behind: number) => all.filter((m: Midnight) => atHome(m, zone, behind)).flatMap((m) => m.cities);
  assert.deepEqual(homes("America/Vancouver", 420), ["vancouver"]);
  // (a phone with the old tables: an hour behind all winter)
  assert.deepEqual(homes("America/Vancouver", 480), ["vancouver"]);
  assert.deepEqual(homes("America/Los_Angeles", 480), ["lasvegas"]);
  assert.deepEqual(homes("America/Toronto", 300), ["newyork"]);
  assert.deepEqual(homes("Asia/Shanghai", -480).sort(), ["beijing", "hongkong", "shanghai", "singapore"]);
  // (nobody on the board has Halifax's)
  assert.deepEqual(homes("America/Halifax", 240), []);
});

test("a city's card says how long it has to go, or that it has been, within a day of it", () => {
  const at = Date.UTC(2027, 0, 1, 5);
  assert.deepEqual(yearIn("newyork", at - 90 * 60_000), { ms: 90 * 60_000, year: 2027 });
  assert.equal(yearIn("newyork", at + HOUR)!.ms, -HOUR);
  assert.equal(yearIn("newyork", at - 25 * HOUR), null);
  assert.equal(yearIn("newyork", at + 25 * HOUR), null);
  assert.equal(yearIn("atlantis", at), null);
  assert.deepEqual([leftOf(90 * 60_000), leftOf(60 * 60_000), leftOf(61_000), leftOf(1)], [{ h: 1, m: 30 }, { h: 1, m: 0 }, { h: 0, m: 2 }, { h: 0, m: 1 }]);
});

/** How far apart two times of the room's day are (it goes round: 0 is 1). */
const off = (a: number, b: number) => Math.abs(((a - b + 1.5) % 1) - 0.5);

test("the room's day runs on to the night for the fireworks and is right again after them; the lamp goes out and comes up", () => {
  for (const show of [SHOW.away, SHOW.home])
    for (let p = 0; p < 1; p += 0.05) {
      assert.ok(off(dayDuring(p, -LEAD, show), p) < 1e-9, `${p}: as it was when the countdown starts`);
      assert.ok(off(dayDuring(p, show + DAWN, show), p) < 1e-9, `${p}: as it was at the end`);
      for (const t of [0, show / 2, show - 1]) {
        const d = dayDuring(p, t, show);
        assert.ok(d >= 0.55 && d <= 0.82, `${p}: dark at ${t} (${d})`);
      }
      // (it runs, it never jumps)
      let was = dayDuring(p, -LEAD, show);
      for (let t = -LEAD; t <= show + DAWN; t += 1000 / 60) {
        const d = dayDuring(p, t, show);
        assert.ok(off(d, was) < 0.012, `${p}: from ${was} to ${d} at ${t}`);
        was = d;
      }
    }
  for (const show of [SHOW.away, SHOW.home]) {
    assert.equal(dimDuring(-4000, show), 0);
    assert.equal(dimDuring(-500, show), 1);
    assert.equal(dimDuring(show - 1000, show), 1);
    assert.equal(dimDuring(show + DAWN, show), 0);
  }
});

test("the fireworks: the first as the clock strikes, gold ones to end with, over each of the cities, and out by the end", () => {
  for (const home of [false, true])
    for (const n of [1, 2, 4]) {
      const list = shellsOf(n, home);
      const show = (home ? SHOW.home : SHOW.away) / 1000;
      assert.deepEqual(list, shellsOf(n, home), "the same on every screen");
      assert.ok(list[0].t < 0.2);
      for (let i = 1; i < list.length; i++) assert.ok(list[i].t > list[i - 1].t);
      assert.equal(list.at(-1)!.kind, "willow");
      assert.ok(list.at(-1)!.t < show - 1.7, `${list.at(-1)!.t} of ${show}`);
      assert.deepEqual([...new Set(list.map((s) => s.city))].sort(), Array.from({ length: n }, (_, i) => i));
      assert.ok(list.length >= (home ? 18 : 8), `${list.length}`);
    }
});

test("the 3D board's sparks: never more alight at once than there's room for, on the biggest night too", () => {
  for (const by of [1, 1.3]) {
    const sparks = new Sparks();
    const how = sparks.points.geometry.getAttribute("how");
    const inside = sparks as unknown as { put: (...a: unknown[]) => void; next: number; now: number };
    const put = inside.put.bind(sparks);
    let cut = 0;
    let all = 0;
    inside.put = (...a: unknown[]) => {
      // (the one whose place it takes: gone out, or cut short?)
      if (how.getX(inside.next) + how.getY(inside.next) > inside.now) cut++;
      all++;
      put(...a);
    };
    const list = shellsOf(1, true);
    let gone = 0;
    for (let t = -2; t < 18; t += 1 / 60) {
      for (; list[gone] && t >= list[gone].t - RISE; gone++) sparks.rocket(0, 0, list[gone], gone, list[gone].t - t, by);
      sparks.update(t + 100, 1, 1);
    }
    assert.equal(sparks.count.rocket, list.length);
    assert.equal(sparks.count.shell, list.length);
    assert.ok(all > 2000, `${all}`);
    assert.equal(cut, 0, "sparks cut short");
    assert.equal(sparks.busy, false);
  }
});
