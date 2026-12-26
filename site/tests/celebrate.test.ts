/* 庆祝: every place and everything that can be thrown has its files. Run with `npx tsx tests/celebrate.test.ts` */
import { existsSync, readFileSync, statSync } from "node:fs";
import { placeCard, placePic, PLACES, SAYS, THINGS, tonight } from "../src/online/fire/says";
import { picOf } from "../src/online/fire/things";
import { skinOf } from "../src/shared/season";
import { FIRE_SAYS, THROWS } from "../src/shared/protocol";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const here = (path: string) => new URL(`../public${path}`, import.meta.url);
const has = (path: string) => existsSync(here(path));

for (const say of FIRE_SAYS) {
  const p = PLACES[say];
  ok(!!SAYS[say] && has(placeCard(say)) && (!p.drawn || (has(placePic(say, true)) && has(placePic(say, false)))), `${say}: its pictures are here`);
  ok(p.first.length === 4 && new Set(p.first).size === 4 && p.first.every((t) => THROWS.includes(t)), `${say}: four things of its own come first`);
  // (it comes over a phone's own line, while everyone counts to three)
  if (p.drawn) ok([true, false].every((tall) => statSync(here(placePic(say, tall))).size < 190_000), `${say}: they are small enough to be there in time`);
}
ok(THROWS.every((t) => THINGS[t].zh && THINGS[t].en && has(picOf(t))), "everything there is to throw has a name in both languages and a picture");
const music = readFileSync(new URL("../src/online/fire/music.ts", import.meta.url), "utf8");
const songs = [...music.matchAll(/"(\/sounds\/[^"]+)"/g)].map((m) => m[1]);
ok(songs.length >= FIRE_SAYS.length && new Set(songs).size === songs.length && songs.every(has), "each has a song of its own, and the files are here");
// 圣诞快乐 is there for as long as the site is dressed for it, the new year from the day after
const day = (m: number, d: number) => new Date(2026, m - 1, d, 21);
const dressed = (m: number, d: number) => skinOf(Date.UTC(2026, m - 1, d, 21 + 7)) === "xmas";
ok(Array.from({ length: 31 }, (_, i) => i + 1).every((d) => tonight(false, day(12, d)).includes("xmas") === dressed(12, d)), "圣诞快乐 on the very days of the Christmas skin");
ok(tonight(false, day(12, 31)).includes("newyear") && !tonight(false, day(7, 1)).some((s) => s === "xmas" || s === "newyear"), "the new year around the new year, neither in July");

console.log(failed ? `${failed} FAILED` : "all passed");
process.exit(failed ? 1 : 0);
