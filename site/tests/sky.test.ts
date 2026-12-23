/*
 * The weather outside the world clock's windows. Run with `npx tsx tests/sky.test.ts`
 *  1. MET Norway's answer, a real one, cut down to what a window shows.
 *  2. Any moment of it: between two steps, at its two ends, and past them.
 *  3. The rooms server's keeping of it (worker/sky.ts), by MET's rules: never again before it runs
 *     out, then "has it changed?", a rest after a failure, and the last forecast while there's no other.
 *  4. The table of cities: every one can be asked about, and none twice.
 */
import { readFileSync } from "node:fs";
import { CITIES, CITY_BY_ID } from "../src/shared/cities";
import { fallOf, isSky, skyAt, slim, type Sky } from "../src/shared/sky";
import { COORDS } from "../../games/been-there/src/client/art/coords";
import { cityList, skies, type Ways } from "../worker/sky";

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
const raw = JSON.parse(readFileSync(new URL("./fixtures/met-2026-12-22.json", import.meta.url), "utf8")) as Record<string, unknown>;

// 1. cut down
const van = slim(raw.vancouver)!;
const harbin = slim(raw.harbin)!;
const sing = slim(raw.singapore)!;
eq(new Date(van.from * HOUR).toISOString(), "2026-12-22T21:00:00.000Z", "it starts with the hour it was asked in");
eq(`${van.h.length} ${van.t.length} ${van.c.length} ${van.w.length}`, "90 90 90 90", "ninety steps, each with everything");
eq(van.h[89] - van.h[88], 6, "the far days come six hours at a time");
ok(JSON.stringify(van).length < 1100, `a city weighs ${JSON.stringify(van).length} bytes, not forty thousand`);
ok(isSky(JSON.parse(JSON.stringify(van))) && ![null, {}, [], "x", { ...van, t: [] }, { ...van, c: "1" }, { ...van, h: ["0"] }].some(isSky), "what doesn't hold together isn't believed");
eq([slim(null), slim({}), slim({ properties: { timeseries: [] } }), slim({ properties: { timeseries: [{ time: "soon", data: {} }] } })].join("|"), "|||", "an answer that isn't one");
eq(
  ["clearsky_day", "fair_night", "partlycloudy_day", "cloudy", "fog", "lightrain", "lightrainshowers_day", "rain", "rainshowers_night", "heavyrain", "sleet", "heavysleetshowers_day", "lightsnow", "snowshowers_day", "heavysnow", "lightssnowshowersandthunder_day", "rainandthunder", undefined].map(fallOf).join(),
  ",,,,fog,drizzle,drizzle,rain,rain,pour,sleet,sleet,flurry,snow,blizzard,storm,storm,",
  "MET's names, in ours",
);

// 2. at any moment
{
  const at = (iso: string, s: Sky = van) => skyAt(s, Date.parse(iso));
  const now = at("2026-12-22T22:03:00Z")!;
  eq(`${now.temp} ${now.cover.toFixed(2)} "${now.fall}" ${now.sure}`, '2 1.00 "" 1', "Vancouver at two in the afternoon: two degrees, all cloud, dry");
  eq(at("2026-12-25T10:30:00Z")!.fall, "rain", "rain there on Christmas morning");
  eq(at("2026-12-23T00:10:00Z", harbin)!.fall, "fog", "fog in Harbin");
  eq(at("2026-12-25T11:00:00Z", harbin)!.temp, -24, "and twenty-four below on Christmas night");
  eq(at("2026-12-23T00:30:00Z", sing)!.fall, "rain", "rain in Singapore");
  // between two steps the numbers slide, what falls doesn't
  const s: Sky = { from: 1000, h: [0, 1, 7, 13], t: [0, 10, 4, 4], c: "0a50", w: "-rs-" };
  const m = (h: number) => skyAt(s, (1000 + h) * HOUR);
  eq(`${m(0.5)!.temp} ${m(0.5)!.cover} "${m(0.5)!.fall}"`, '5 0.5 ""', "half way there");
  eq(`${m(4)!.temp} ${m(4)!.cover.toFixed(2)} ${m(4)!.fall}`, "7 0.95 rain", "over six hours too, and never out of a blue sky");
  eq([0, 0.25, 0.5, 1, 4, 7, 10, 13].map((h) => m(h)!.wet).join(), "0,0.25,0.5,1,1,1,0.5,0", "rain comes on and goes off by degrees");
  eq([1, 7, 10, 13].map((h) => m(h)!.lying.toFixed(2)).join(), "0.00,0.00,0.48,0.96", "snow lies the deeper the longer it falls");
  const day = (t: number, w: string): Sky => ({ from: 1000, h: [0, 1, 2, 3], t: [t, t, t, t], c: "aaaa", w });
  const lies = (t: number, w: string) => [0, 1, 2, 3].map((h) => skyAt(day(t, w), (1000 + h) * HOUR)!.lying.toFixed(2)).join();
  eq([lies(-2, "ssss"), lies(-20, "----"), lies(-5, "----"), lies(3, "srrr")].join(" "), "0.80,1.00,1.00,1.00 0.70,0.70,0.70,0.70 0.00,0.00,0.00,0.00 0.80,0.99,0.68,0.37", "already there when it's snowing now, or in deep cold; and the rain takes it away");
  eq([0, 0.5, 1].map((h) => skyAt(day(5, "-f--"), (1000 + h) * HOUR)!.mist).join(), "0,0.5,1", "fog thickens");
  eq(m(15)!.fall + m(15)!.temp + m(15)!.sure, "41", "the last step speaks for the hours after it");
  eq([m(-1)!.sure.toFixed(2), m(-2.9)!.sure > 0, m(-3), m(19)!.sure, m(20.5)!.sure, m(22), m(500)].join(), "0.67,true,,1,0.5,,", "before and after it, it eases out, then there's none");
  ok(at("2026-12-31T16:00:00Z")?.sure === 1, "nine days on, the New Year reaching China still has weather in Vancouver");
}

// 3. kept by MET's rules, with the edge and the network made up
await (async () => {
  let now = Date.parse("2026-12-22T22:03:00Z");
  const box = new Map<string, Response>();
  const asked: { url: string; since?: string }[] = [];
  let answer: (url: string) => Response = () => new Response("", { status: 500 });
  const waits: Promise<unknown>[] = [];
  const ways = (): Ways => ({
    cache: { match: async (k) => box.get(String(k))?.clone(), put: async (k, r) => void box.set(String(k), r) },
    ask: async (url, headers) => (asked.push({ url, since: headers["If-Modified-Since"] }), answer(url)),
    now,
    later: (p) => void waits.push(p),
  });
  const get = async (c: string) => {
    const r = await skies(c, ways());
    await Promise.all(waits);
    return r;
  };
  const good = () => new Response(JSON.stringify(raw.vancouver), { headers: { Expires: new Date(now + 25 * 60_000).toUTCString(), "Last-Modified": "Tue, 22 Dec 2026 21:57:38 GMT" } });
  answer = good;
  const a = await get("vancouver,china,nowhere,constructor,vancouver,toronto");
  eq(Object.keys(a.cities).join(), "vancouver,toronto", "each city once; not a whole country, not one there isn't");
  eq(asked.map((q) => q.url.split("?")[1]).join("|"), "lat=49.28&lon=-123.12|lat=43.65&lon=-79.38", "asked by where they are, two decimals");
  now += 20 * 60_000;
  await get("vancouver");
  eq(asked.length, 2, "not again before it runs out");
  now += 10 * 60_000;
  answer = () => new Response(null, { status: 304, headers: { Expires: new Date(now + 30 * 60_000).toUTCString() } });
  const b = await get("vancouver");
  eq(`${asked.length} ${asked[2].since}`, "3 Tue, 22 Dec 2026 21:57:38 GMT", "then only whether it has changed, in MET's own words");
  ok(isSky(b.cities.vancouver), "it hasn't: the same forecast goes on");
  now += 31 * 60_000;
  answer = () => new Response("busy", { status: 429 });
  ok(isSky((await get("vancouver")).cities.vancouver) && asked.length === 4, "turned away: the last one still holds");
  now += 5 * 60_000;
  await get("vancouver");
  eq(asked.length, 4, "and it rests before asking again");
  now += 6 * 60_000;
  answer = () => {
    throw new Error("no network");
  };
  ok(isSky((await get("vancouver")).cities.vancouver) && asked.length === 5, "no network, the same");
  now += 25 * HOUR;
  eq(Object.keys((await get("vancouver")).cities).length, 0, "a day old, it isn't shown any more");
  now += 11 * 60_000;
  answer = () => new Response("<html>not weather</html>");
  eq(Object.keys((await get("vancouver")).cities).length, 0, "nor is something that isn't weather");
  now += 11 * 60_000;
  answer = good;
  ok(isSky((await get("vancouver")).cities.vancouver), "and once it answers again, there it is");
  // 到此一游 asks for its 22 cities here, six of which the clock doesn't have
  const trip = Object.keys(COORDS);
  eq(trip.filter((id) => !cityList(id).length).join(), "", "every city of 到此一游 has weather");
  const own = trip.filter((id) => !CITY_BY_ID[id]);
  const before = asked.length;
  await get(own.join());
  eq(asked.slice(before).map((a) => a.url.replace(/^.*lat=(.*)&lon=(.*)$/, "$1,$2")).join(" "), own.map((id) => COORDS[id].join()).join(" "), `asked where the game has them (${own.join(", ")})`);
  eq(cityList(CITIES.map((c) => c.id).join()).length, 12, "twelve at a time at most");
  eq(cityList(null).length + cityList("").length + cityList(",,").length, 0, "nothing asked, nothing answered");
})();

// 4. the cities
eq(new Set(CITIES.map((c) => c.id)).size, CITIES.length, `${CITIES.length} cities, no id twice`);
eq(new Set(CITIES.map((c) => c.zh)).size + new Set(CITIES.map((c) => c.en)).size, 2 * CITIES.length, "nor a name");
ok(CITIES.every((c) => c.at.every((v) => Number(v.toFixed(4)) === v) && Math.abs(c.at[0]) < 70 && Math.abs(c.at[1]) <= 180), "all of them somewhere, four decimals at most");
eq(CITIES.filter((c) => c.whole).map((c) => c.id).join(), "china", "one of them is a country");
ok(CITY_BY_ID.china.at.join() === CITY_BY_ID.beijing.at.join(), "with Beijing's sun");

console.log(failed ? `\n${failed} failed` : "\nall good");
process.exit(failed ? 1 : 0);
