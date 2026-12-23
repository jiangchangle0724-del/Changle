/*
 * The big screen's room (src/tv/Room.tsx, sky.ts). Run with `npx tsx tests/tv-room.test.ts`
 *  1. The window: the hour over Vancouver in every season, the sky's colours, and the weather out of the forecast;
 *     the nights with fireworks, past midnight too, and snow at Christmas.
 *  2. Every picture the room, the lanterns and the winners' steps ask for is there, and no hour of it is heavy.
 *  3. A game's stage reaches every edge of the screen, whatever its shape; the lobby's never changes.
 *  4. 叫人 on a phone holds the code up here: for how long, whose call it is, and who has come (coming.ts).
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { heard, LEAST_MS, LONGEST_MS, lookAgain, NOBODY, shown, WELCOME_MS, type Coming } from "../src/tv/coming";
import { HOURS, hourAt, morningAt, nearest, skyColours, sunOver } from "../src/tv/daylight";
import { roomArt } from "../src/tv/roomArt";
import { stageOf } from "../src/tv/stageOf";
import { FAIR, readWeather, treat, weatherOf } from "../src/tv/weather";
import { sunAltitude, watchAt } from "../src/tools/clock/sky";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

// (by Vancouver's clock, seven hours behind UTC all year)
const van = (y: number, m: number, d: number, h: number, min = 0) => Date.UTC(y, m - 1, d, h + 7, min);
const VANCOUVER = [49.28, -123.12] as const;
{
  const off = Array.from({ length: 400 }, (_, i) => van(2026, 12, 1, 0) + i * 23.7 * 3_600_000).map((ms) => Math.abs(sunOver(ms) - sunAltitude(VANCOUVER, ms)));
  ok(Math.max(...off) < 0.02, `the sun stands where the world clock has it, all year (off by ${Math.max(...off).toFixed(4)} degrees at most)`);
  const hours: [string, number, string][] = [
    ["noon in December", van(2026, 12, 22, 12), "day"],
    ["three o'clock in December", van(2026, 12, 22, 15), "day"],
    ["the sun just down in December", van(2026, 12, 22, 17, 25), "dusk"],
    ["six in the evening in December", van(2026, 12, 22, 18, 20), "night"],
    ["breakfast in December", van(2026, 12, 22, 8, 50), "dusk"],
    ["nine in the evening in June", van(2027, 6, 21, 21, 10), "dusk"],
    ["eight in the evening in June", van(2027, 6, 21, 20), "day"],
    ["midnight in June", van(2027, 6, 21, 0), "night"],
    ["an evening in October", van(2026, 10, 10, 21), "night"],
  ];
  for (const [when, ms, want] of hours) ok(nearest(hourAt(sunOver(ms))) === want, `${when}: ${want} (the sun at ${sunOver(ms).toFixed(1)})`);
  ok(morningAt(van(2026, 12, 22, 9)) && !morningAt(van(2026, 12, 22, 16)), "up in the morning, down in the afternoon");
  const sunset = watchAt(VANCOUVER, van(2026, 12, 22, 14)).to;
  ok(Math.abs(hourAt(sunOver(sunset)) - 1) < 0.05, "as the sun touches the horizon it is dusk, wholly");
  const steps = Array.from({ length: 1440 }, (_, i) => hourAt(sunOver(van(2027, 3, 20, 0) + i * 60_000)));
  ok(steps.every((h, i) => !i || Math.abs(h - steps[i - 1]) < 0.05) && Math.min(...steps) === 0 && Math.max(...steps) === 2, "a whole day goes by without a jump");
  // white words stand on the sky's upper half: the wordmark, on a screen as tall as the stage
  const light = (c: number[]) => c.map((v) => ((v / 255) <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
  const least = Math.min(...[false, true].flatMap((m) => [0, 0.5, 1].flatMap((cloud) => Array.from({ length: 80 }, (_, i) => 1.05 / (light(skyColours(i - 20, m, cloud)[1]) + 0.05)))));
  ok(least > 3.6, `white on the sky, at any hour and in any weather: ${least.toFixed(1)} to 1 at least`);
}

// (in the screen's own time, whatever that is)
const at = (y: number, m: number, d: number, h: number) => treat(new Date(y, m - 1, d, h, 30));
const nights: [string, ReturnType<typeof treat>, ReturnType<typeof treat>][] = [
  ["an evening in December", at(2026, 12, 20, 20), null],
  ["Christmas Eve", at(2026, 12, 24, 21), "snow"],
  ["Christmas Day", at(2026, 12, 25, 12), "snow"],
  ["the last afternoon of the year", at(2026, 12, 31, 15), null],
  ["New Year's Eve", at(2026, 12, 31, 22), "fireworks"],
  ["half past midnight on New Year's Day", at(2027, 1, 1, 0), "fireworks"],
  ["New Year's Day, noon", at(2027, 1, 1, 12), null],
  ["Lunar New Year's Eve", at(2027, 2, 5, 20), "fireworks"],
  ["and past its midnight", at(2027, 2, 6, 1), "fireworks"],
  ["the Lantern Festival", at(2027, 2, 20, 20), "fireworks"],
  ["that date a year later", at(2028, 2, 5, 20), null],
  ["Canada Day", at(2027, 7, 1, 21), "fireworks"],
];
for (const [when, got, want] of nights) ok(got === want, `${when}: ${want ?? "the sky as it is"}${got === want ? "" : ` (${got})`}`);

{
  const now = van(2026, 12, 22, 15, 10);
  const HOUR = 3_600_000;
  const first = van(2026, 12, 22, 16);
  // the shape 约时间's address answers in (tools/when, weather.ts)
  const forecast = { at: now - 5 * HOUR, periods: [], hours: [3, 13, 15].map((icon, i) => ({ at: first + i * HOUR, icon, chance: [0, 80, 30][i], temp: 4 - i })) };
  ok(readWeather(forecast, now)?.say.en === "mostly cloudy" && readWeather(forecast, now)?.temp === 4, "the forecast begins with the next hour: that is the one");
  ok(readWeather(forecast, now + 2 * HOUR)?.out.rain === 1, "two hours on: rain");
  const wet = readWeather(forecast, now + 3 * HOUR)?.out;
  ok(wet?.rain === 0 && wet.snow === 0 && wet.cloud === 1, "a chance of 30 percent is only a grey sky");
  ok(readWeather(forecast, now + 30 * HOUR) === null, "yesterday's forecast says nothing about today");
  ok([null, {}, { hours: "x" }, { hours: [{ at: "soon" }] }, { hours: [{ at: first, icon: 29 }] }].every((j) => readWeather(j, now) === null), "an answer that makes no sense: none");
  // Environment Canada's icon codes that tools/when knows, 29 ("not available") left out
  const codes = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 22, 23, 24, 27, 28, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 43, 44];
  ok(codes.every((c) => weatherOf(c, null, null)), "every kind of weather Environment Canada has is one here");
  ok(codes.map((c) => weatherOf(c, null, null)!).every((w) => Object.values(w.out).every((v) => v >= 0 && v <= 1) && w.say.zh && w.say.en) && FAIR.rain === 0, "...each with its sky and its words");
}

const root = fileURLToPath(new URL("..", import.meta.url));
const dir = join(root, "public/art/v1/tv");
const asked = new Set<string>();
const css = ["src/tv/room.css", "src/styles/tv-show.css"];
for (const f of css) for (const m of readFileSync(join(root, f), "utf8").matchAll(/\/art\/v1\/tv\/([\w-]+)\.webp/g)) asked.add(m[1]);
for (const f of ["src/tv/Room.tsx", "src/tv/Outside.tsx", "scripts/openings.ts"]) for (const m of readFileSync(join(root, f), "utf8").matchAll(/roomArt\("([\w-]+)"\)/g)) if (m[1] !== "room-night") asked.add(m[1]);
const file = (n: "city" | "room" | "clouds" | "bank", h: (typeof HOURS)[number]) => roomArt(`${n}-${h}`).split("/").pop()!.replace(".webp", "");
for (const h of HOURS) for (const n of ["city", "room", "clouds", "bank"] as const) asked.add(file(n, h));
for (const n of ["soft", "soft-dusk", "soft-day", "city"]) asked.add(n);
ok(asked.size >= 26, `${asked.size} pictures asked for`);
for (const name of asked) ok(existsSync(join(dir, `${name}.webp`)), `tv/${name}.webp is there`);
const kb = (names: string[]) => Math.round(names.reduce((n, f) => n + statSync(join(dir, `${f}.webp`)).size, 0) / 1024);
for (const h of HOURS) {
  const first = kb([file("city", h), file("room", h), h === "night" ? "soft" : `soft-${h}`, "lantern", "lantern-glow", "gel", "stars", "grain"]);
  const grey = kb([`clouds-${h}`, `bank-${h}`, "front", "mist"]);
  ok(first < 620, `${h}: the room is ${first} KB`);
  ok(grey < 160, `...and the worst of the weather ${grey} KB more`);
}

const screens: [string, number, number, number, number][] = [
  ["a TV", 1920, 1080, 1600, 900],
  ["a MacBook", 1440, 900, 1600, 1000],
  ["an iPad", 1024, 768, 1600, 1200],
  ["a phone on its side", 844, 390, 1948, 900],
  ["a very wide screen", 2560, 1080, 2133, 900],
  ["a square one: as far as the room goes", 1000, 990, 1600, 1220],
  ["a phone held upright", 390, 844, 1600, 900],
];
for (const [what, w, h, wide, tall] of screens) {
  const game = stageOf(w, h, true);
  const lobby = stageOf(w, h, false);
  ok(game.width === wide && game.height === tall, `${what}: a game's stage is ${wide} by ${tall}${game.width === wide && game.height === tall ? "" : ` (${game.width} by ${game.height})`}`);
  ok(lobby.width === 1600 && lobby.height === 900 && lobby.transform === game.transform, `${what}: the lobby is 1600 by 900, at the same size`);
}

// (what is up `ms` after noon: "?" somebody is asked for, "!" somebody has come)
const call = (pid: string, on: boolean) => ({ k: "call" as const, pid, on });
const up = (s: Coming, ms: number) => {
  const now = shown(s, ms);
  return !now ? "" : "by" in now ? `?${now.by}` : `!${now.came}`;
};
{
  let s = heard(NOBODY, call("ann", true), 0);
  ok(up(s, 1) === "?ann" && up(s, 60_000) === "?ann", "叫人 is open: the code is up, for as long as it is");
  s = heard(s, call("ann", false), 2000);
  ok(up(s, 2001) === "?ann" && up(s, LEAST_MS - 1) === "?ann" && up(s, LEAST_MS + 1) === "", "opened and closed at once: still up for whoever is getting their phone out, then gone");
  s = heard(heard(NOBODY, call("ann", true), 0), call("ben", true), 1000);
  ok(up(s, 1001) === "?ben" && up(heard(s, call("ben", false), 30_000), 30_001) === "?ann", "two phones: the last to ask, then the one still asking");
  s = heard(heard(NOBODY, call("ann", true), 0), { k: "join", pid: "mia" }, 9000);
  ok(up(s, 9001) === "!mia" && up(s, 9001 + WELCOME_MS) === "?ann", "somebody sits down: they are shown, and then the code again, for the next");
  s = heard(heard(heard(NOBODY, call("ann", true), 0), call("ann", false), 3000), { k: "join", pid: "mia" }, 4000);
  ok(up(s, 4001) === "!mia" && up(s, 4001 + WELCOME_MS) === "", "nobody is asking any more: they are shown, and it goes");
  ok(up(heard(NOBODY, { k: "join", pid: "mia" }, 0), 1) === "", "somebody sits down whom nobody called: nothing comes up");
  s = heard(NOBODY, call("ann", true), 0);
  ok(up(s, LONGEST_MS + 1) === "" && up(heard(s, { k: "left", pid: "ann" }, 20_000), 20_001) === "", "a phone that went away with it open doesn't leave it up for ever");
  ok(lookAgain(s, 0) === LEAST_MS && lookAgain(s, LEAST_MS) === LONGEST_MS - LEAST_MS && lookAgain(NOBODY, 0) === null, "it looks again when something is due, and not before");
}

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log("\ntv room: all fine");
