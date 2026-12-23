// The live weather: asking the site for it (rooms.changle.ca/api/sky), reading the answer, and naming what the sky looks like.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cityList } from "../../../site/worker/sky";
import { COORDS } from "../src/client/art/coords";
import { parseWeather, weatherKind, weatherUrls } from "../src/room/weather";

test("WMO weather codes name what the sky looks like", () => {
  const cases: [number, string][] = [
    [0, "clear"],
    [1, "clear"],
    [2, "cloudy"],
    [3, "overcast"],
    [45, "fog"],
    [53, "drizzle"],
    [63, "rain"],
    [81, "rain"],
    [75, "snow"],
    [86, "snow"],
    [95, "storm"],
    [99, "storm"],
  ];
  for (const [code, kind] of cases) assert.equal(weatherKind(code), kind, `code ${code}`);
});

test("the site is asked about all 22 cities, and knows every one", () => {
  const urls = weatherUrls(Object.keys(COORDS)).map((u) => new URL(u));
  assert.deepEqual(new Set(urls.map((u) => u.origin + u.pathname)), new Set(["https://rooms.changle.ca/api/sky"]));
  // (it answers for a dozen at a time, and leaves out a city it doesn't know)
  assert.deepEqual(urls.flatMap((u) => cityList(u.searchParams.get("c"))), Object.keys(COORDS));
});

const HOUR = 3_600_000;
/** The site's answer: a forecast a city, its steps an hour apart for two days and a half, then six. */
const sky = (from: number, w: string, c: string, t: number[], h = t.map((_, i) => i)) => ({ from, h, t, c, w });

test("the forecast is read for the hour it is now", () => {
  const at = 499_441 * HOUR + 25 * 60_000;
  const answers = [
    { at, cities: { london: sky(499_439, "--rf", "9aaa", [5, 5, 6, 7]), tokyo: sky(499_441, "--", "11", [9, 10]) } },
    { at, cities: { cairo: sky(499_441, "-", "6", [14]), seoul: sky(499_440, "us", "aa", [-2, -3]), rio: sky(499_441, "p", "a", [23]) } },
  ];
  assert.deepEqual(parseWeather(answers, at), {
    at,
    cities: { london: { t: 6, code: 61 }, tokyo: { t: 9, code: 0 }, cairo: { t: 14, code: 2 }, seoul: { t: -3, code: 73 }, rio: { t: 23, code: 65 } },
  });
  // every letter the site sends is a kind of weather here
  const kinds = [..."fdrplusbt"].map((w) => weatherKind(parseWeather([{ cities: { x: sky(499_441, w, "a", [1]) } }], at).cities.x.code));
  assert.deepEqual(kinds, ["fog", "drizzle", "rain", "rain", "snow", "snow", "snow", "snow", "storm"]);
  const clouds = [..."0389a"].map((c) => weatherKind(parseWeather([{ cities: { x: sky(499_441, "-", c, [1]) } }], at).cities.x.code));
  assert.deepEqual(clouds, ["clear", "clear", "cloudy", "overcast", "overcast"]);
});

test("a forecast that doesn't reach now, and anything unreadable, is left out", () => {
  const at = 499_441 * HOUR;
  // its last step speaks for the six hours after it; a server's clock may be a little ahead of the forecast
  const old = (from: number) => Object.keys(parseWeather([{ cities: { x: sky(from, "--", "00", [1, 2], [0, 6]) } }], at).cities).length;
  assert.deepEqual([499_429, 499_428, 499_442, 499_444].map(old), [1, 0, 1, 0]);
  for (const junk of [null, undefined, "oops", 42, {}, { cities: null }, { cities: { london: null, paris: { from: "now" }, rome: sky(499_441, "", "", []) } }]) assert.deepEqual(parseWeather([junk], at).cities, {});
});
