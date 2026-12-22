/*
 * The big screen's room (src/tv/Room.tsx, sky.ts). Run with `npx tsx tests/tv-room.test.ts`
 *  1. The night outside: snow in December, fireworks on the evenings that have them, and past midnight.
 *  2. Every picture the room, the lanterns and the winners' steps ask for is there.
 *  3. A game's stage reaches every edge of the screen, whatever its shape; the lobby's never changes.
 *  4. 叫人 on a phone holds the code up here: for how long, whose call it is, and who has come (coming.ts).
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { heard, LEAST_MS, LONGEST_MS, lookAgain, NOBODY, shown, WELCOME_MS, type Coming } from "../src/tv/coming";
import { weatherOn, type Weather } from "../src/tv/sky";
import { stageOf } from "../src/tv/stageOf";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

// (in the screen's own time, whatever that is)
const at = (y: number, m: number, d: number, h: number) => weatherOn(new Date(y, m - 1, d, h, 30));
const nights: [string, Weather, Weather][] = [
  ["an evening in November", at(2026, 11, 20, 20), "clear"],
  ["the first of December", at(2026, 12, 1, 12), "snow"],
  ["Christmas Eve", at(2026, 12, 24, 21), "snow"],
  ["the last afternoon of the year", at(2026, 12, 31, 15), "snow"],
  ["New Year's Eve", at(2026, 12, 31, 22), "fireworks"],
  ["half past midnight on New Year's Day", at(2027, 1, 1, 0), "fireworks"],
  ["New Year's Day, noon", at(2027, 1, 1, 12), "snow"],
  ["the sixth of January", at(2027, 1, 6, 20), "clear"],
  ["Lunar New Year's Eve", at(2027, 2, 5, 20), "fireworks"],
  ["and past its midnight", at(2027, 2, 6, 1), "fireworks"],
  ["the Lantern Festival", at(2027, 2, 20, 20), "fireworks"],
  ["that date a year later", at(2028, 2, 5, 20), "clear"],
  ["Canada Day", at(2027, 7, 1, 21), "fireworks"],
  ["a summer afternoon", at(2027, 7, 20, 15), "clear"],
];
for (const [when, got, want] of nights) ok(got === want, `${when}: ${want}${got === want ? "" : ` (${got})`}`);

const root = fileURLToPath(new URL("..", import.meta.url));
const dir = join(root, "public/art/v1/tv");
const asked = new Set<string>();
for (const f of ["src/tv/room.css", "src/styles/tv-show.css"]) for (const m of readFileSync(join(root, f), "utf8").matchAll(/\/art\/v1\/tv\/([\w-]+)\.webp/g)) asked.add(m[1]);
for (const f of ["src/tv/Room.tsx", "scripts/openings.ts"]) for (const m of readFileSync(join(root, f), "utf8").matchAll(/roomArt\("([\w-]+)"\)/g)) asked.add(m[1]);
ok(asked.size >= 10, `${asked.size} pictures asked for`);
for (const name of asked) ok(existsSync(join(dir, `${name}.webp`)), `tv/${name}.webp is there`);
const heavy = readdirSync(dir).reduce((n, f) => n + statSync(join(dir, f)).size, 0) / 1024;
ok(heavy < 900, `the whole room is ${Math.round(heavy)} KB`);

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
