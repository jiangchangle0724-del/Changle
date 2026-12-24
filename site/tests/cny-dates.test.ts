// Run with npx tsx tests/cny-dates.test.ts. All boundaries are midnight on this device.
import { strict as assert } from "node:assert";
import { GAME_BY_ID } from "../src/games/registry";
import { homeSeason, parse, pathOf } from "../src/router";
import { daysTo } from "../src/season/days";
import { hostHat } from "../src/online/table/season";
import { cnyClock, dinnerGames, LUCK } from "../src/season/cnyText";

const eve = new Date(2027, 1, 5, 23, 59, 50);
const midnight = new Date(2027, 1, 6);
const lantern = new Date(2027, 1, 20);
const before = (d: Date) => new Date(d.getTime() - 1);
const says = (d: Date) => {
  const { year, animal, left, happy, lantern } = cnyClock(d);
  return [year, animal.zh, animal.en, left, happy, lantern];
};
assert.deepEqual(says(eve), [2027, "羊", "Goat", 10, false, false]);
assert.deepEqual(says(before(midnight)), [2027, "羊", "Goat", 1, false, false]);
assert.deepEqual(says(midnight), [2027, "羊", "Goat", 0, true, false]);
// the wish stays up through the Lantern Festival, which has words of its own; the day after, it counts to the next one
assert.deepEqual(says(before(lantern)).slice(4), [true, false]);
assert.deepEqual(says(lantern).slice(4), [true, true]);
assert.deepEqual(says(before(new Date(2027, 1, 21))).slice(4), [true, true]);
assert.deepEqual(says(new Date(2027, 1, 21)), [2028, "猴", "Monkey", (new Date(2028, 0, 26).getTime() - new Date(2027, 1, 21).getTime()) / 1000, false, false]);
console.log("ok   local countdown to Feb 6, the wish through the Lantern Festival, then the Year of the Monkey");

// the envelopes: four words each, no two the same, and something to do in both languages
assert.equal(new Set(LUCK.map((l) => l.wish)).size, LUCK.length);
assert(LUCK.every((l) => [...l.wish].length === 4 && l.en && l.task.zh && l.task.en && l.task.en.length < 60));
console.log("ok   what is in the envelopes");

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
// the home page's invitation counts whole days, whatever the hour: 1 is tonight, 0 and less that it has come
assert.deepEqual([new Date(2026, 11, 20, 9), new Date(2026, 11, 22, 23, 59), new Date(2026, 11, 30, 0, 1), new Date(2026, 11, 31, 0, 1), new Date(2026, 11, 31, 23, 59), new Date(2027, 0, 1, 12)].map((d) => daysTo("nye", d)), [12, 10, 2, 1, 1, 0]);
assert.deepEqual([start, new Date(2027, 1, 4, 23, 59), new Date(2027, 1, 5, 0, 1), eve, midnight, before(end)].map((d) => daysTo("cny", d)), [17, 2, 1, 1, 0, -14]);
console.log("ok   home invitation Jan 20 through Feb 20, 2027 inclusive");

// what the host of the home page's table has on (the first two for as long as the site wears their skins: shared/season.ts)
const wears = (y: number, m: number, d: number) => hostHat(new Date(y, m - 1, d, 12));
assert.deepEqual([wears(2026, 12, 16), wears(2026, 12, 17), wears(2026, 12, 29)], [null, "santa", "santa"]);
assert.deepEqual([wears(2026, 12, 30), wears(2026, 12, 31), wears(2027, 1, 1), wears(2027, 1, 20), wears(2027, 1, 21)], ["party", "party", "party", "party", null]);
assert.deepEqual([wears(2027, 1, 24), wears(2027, 1, 25), wears(2027, 2, 6), wears(2027, 3, 7), wears(2027, 3, 8)], [null, "ram", "ram", "ram", null]);
assert.deepEqual([wears(2027, 7, 1), wears(2028, 2, 6)], [null, null]);
console.log("ok   the host's hat: Christmas, New Year, the Year of the Goat, and none in between");

const games = dinnerGames();
assert.deepEqual(games.map((g) => g.id), ["draw", "undercover", "prompts", "postit", "tune", "freeze"]);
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
