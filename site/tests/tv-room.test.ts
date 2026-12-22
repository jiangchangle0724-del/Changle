/*
 * The big screen's room (src/tv/Room.tsx, sky.ts). Run with `npx tsx tests/tv-room.test.ts`
 *  1. The night outside: snow in December, fireworks on the evenings that have them, and past midnight.
 *  2. Every picture the room, the lanterns and the winners' steps ask for is there.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { weatherOn, type Weather } from "../src/tv/sky";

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

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log("\ntv room: all fine");
