// Run with npx tsx tests/cny-dates.test.ts. All boundaries are midnight on this device.
import { strict as assert } from "node:assert";
import { GAME_BY_ID } from "../src/games/registry";
import { daysToEve, homeSeason, parse, pathOf } from "../src/router";
import { hostHat } from "../src/online/table/season";
import { cnyClock, dinnerGames } from "../src/season/cnyText";

const eve = new Date(2027, 1, 5, 23, 59, 50);
const midnight = new Date(2027, 1, 6);
const lantern = new Date(2027, 1, 20);
const before = (d: Date) => new Date(d.getTime() - 1);
assert.deepEqual(cnyClock(eve), { left: 10, phase: "until" });
assert.deepEqual(cnyClock(before(midnight)), { left: 1, phase: "until" });
assert.deepEqual(cnyClock(midnight), { left: 0, phase: "happy" });
assert.equal(cnyClock(before(lantern)).phase, "happy");
assert.equal(cnyClock(lantern).phase, "next");
console.log("ok   local countdown to Feb 6, greeting until Feb 20 00:00");

const start = new Date(2027, 0, 20);
const end = new Date(2027, 1, 21);
assert.equal(homeSeason(before(start)), undefined);
assert.equal(homeSeason(start), "cny");
assert.equal(homeSeason(midnight), "cny");
assert.equal(homeSeason(before(end)), "cny");
assert.equal(homeSeason(end), undefined);
assert.equal(homeSeason(new Date(2028, 1, 6)), undefined);
assert.equal(homeSeason(new Date(2026, 11, 20)), "nye");
assert.equal(homeSeason(new Date(2027, 0, 1)), "nye");
assert.equal(homeSeason(new Date(2027, 0, 2)), undefined);
// the home page's 跨年夜 counts to the night itself, whatever the hour
assert.deepEqual([new Date(2026, 11, 20, 9), new Date(2026, 11, 22, 23, 59), new Date(2026, 11, 30, 0, 1), new Date(2026, 11, 31, 0, 1), new Date(2026, 11, 31, 23, 59)].map(daysToEve), [11, 9, 1, 0, 0]);
console.log("ok   home invitation Jan 20 through Feb 20, 2027 inclusive");

// what the host of the home page's table has on (and in the week of the Santa hat it snows: home/Hero.tsx)
const wears = (y: number, m: number, d: number) => hostHat(new Date(y, m - 1, d, 12));
assert.deepEqual([wears(2026, 12, 19), wears(2026, 12, 20), wears(2026, 12, 26)], [null, "santa", "santa"]);
assert.deepEqual([wears(2026, 12, 27), wears(2026, 12, 31), wears(2027, 1, 1), wears(2027, 1, 2)], ["party", "party", "party", null]);
assert.deepEqual([wears(2027, 1, 24), wears(2027, 1, 25), wears(2027, 2, 6), wears(2027, 3, 7), wears(2027, 3, 8)], [null, "ram", "ram", "ram", null]);
assert.deepEqual([wears(2027, 7, 1), wears(2028, 2, 6)], [null, null]);
console.log("ok   the host's hat: Christmas, New Year, the Year of the Goat, and none in between");

const games = dinnerGames();
assert.deepEqual(games.map((g) => g.id), ["draw", "undercover", "postit", "straightface", "tune", "freeze"]);
assert(games.every((g) => g.family && g.ready && !g.hidden));
// Check each exclusion even while all six games in the registry are eligible.
const game = GAME_BY_ID.draw;
for (const change of [{ family: undefined }, { ready: false }, { hidden: true }]) {
  const menu = dinnerGames({ ...GAME_BY_ID, draw: { ...game, ...change } });
  assert(!menu.some((g) => g.id === "draw"));
}
console.log("ok   dinner picks are family, ready and visible");

for (const kind of ["cny", "nye"] as const) {
  for (const tv of [true, false]) {
    const path = "/" + kind + (tv ? "/tv" : "");
    assert.deepEqual(parse(path + "/", "?from=tv"), { kind, tv });
    assert.equal(pathOf({ kind, tv }), path);
  }
}
console.log("ok   seasonal phone and TV routes round-trip");
