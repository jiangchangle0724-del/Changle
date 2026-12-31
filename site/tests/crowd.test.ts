/* Tonight's people on one phone: how many, who, where they sit, what they look like. Run with `npx tsx tests/crowd.test.ts`. */
import assert from "node:assert/strict";
import { angleAt, placeOf, round, RX, RY, sizeFor, spot } from "../src/components/ring";
import { dressed, freshHat, MOST, numbered, toCount, type Person } from "../src/lib/crowd";
import { initialOf, keepHues, personColor, personHue, seatNumber } from "../src/lib/people";
import { joined, moved, namesIn, renamed, welcomed, without, written } from "../src/lib/roster";
import { SEAT_COLORS } from "../src/shared/looks";

const names = (list: Person[]) => list.map((p) => p.name);
/** everyone somebody, no two alike */
const proper = (list: Person[], what: string) => {
  assert.equal(new Set(list.map((p) => p.id)).size, list.length, `${what}: one seat each`);
  assert.equal(new Set(list.map((p) => p.c)).size, list.length, `${what}: a color each`);
  assert.equal(new Set(list.map((p) => p.name.toLowerCase())).size, list.length, `${what}: a name each`);
  if (list.length <= 14) assert.equal(new Set(list.map((p) => p.h)).size, list.length, `${what}: a hat each`);
  assert.deepEqual(list.map((p) => p.h).filter((h) => !h), [], `${what}: nobody bare-headed`);
};

// ---------- counted ----------
for (let n = 1; n <= MOST; n++) proper(toCount([], n, "zh"), `${n} people`);
const four = toCount([], 4, "zh");
assert.deepEqual(names(four), ["1号", "2号", "3号", "4号"]);
assert.deepEqual(toCount(four, 5, "zh").slice(0, 4), four, "one more: the others stay as they are");
assert.equal(toCount(four, 99, "zh").length, MOST);
assert.equal(toCount(four, 0, "zh").length, 1);
assert.deepEqual(toCount(four, 4, "zh"), four);
const mixed = written(four, "小明、阿美", "zh");
assert.deepEqual(names(mixed), ["小明", "阿美", "3号", "4号"]);
assert.deepEqual(names(toCount(mixed, 2, "zh")), ["小明", "阿美"], "seats without a name go first");
assert.deepEqual(names(toCount(moved(mixed, mixed[1].id, 3, "zh"), 2, "zh")), ["小明", "阿美"], "wherever they sit");
console.log("ok  Counting: 1 to 20, everyone a color and a hat of their own, names stay longest");

// ---------- numbers are places, in the language on now ----------
assert.deepEqual(["Seat 1", "3号", "Kelly 2", "7", "Seat", "号", "小明"].map(seatNumber), ["1", "3", undefined, undefined, undefined, undefined, undefined]);
assert.deepEqual(["Seat 12", "小明", "kelly", ""].map(initialOf), ["12", "小", "K", "?"]);
const old = [{ id: "a", name: "Seat 1" }, { id: "b", name: "小明" }, { id: "c", name: "4号" }];
assert.deepEqual(names(numbered(old, "zh")), ["1号", "小明", "3号"]);
assert.deepEqual(names(numbered(old, "en")), ["Seat 1", "小明", "Seat 3"]);
const said = numbered(old, "zh");
assert.equal(numbered(said, "zh"), said, "nothing to say again: the same list");
const kept = dressed(old);
proper(kept, "a list from before anyone had a look");
assert.equal(dressed(kept), kept, "nothing to add: the same list");
proper(dressed([{ id: "a", name: "A", c: 3 }, { id: "b", name: "B", c: 3 }, { id: "c", name: "C", c: 99 }]), "two of one color");
assert.deepEqual(names(without(mixed, mixed[0].id, "zh")), ["阿美", "2号", "3号"]);
console.log("ok  Numbered seats: a number is a place, in either language");

// ---------- written down ----------
assert.deepEqual(namesIn(" 小明，阿美、Leo;Mia\n大刘 / Zoe "), ["小明", "阿美", "Leo", "Mia", "大刘", "Zoe"]);
assert.deepEqual(names(written(four, "Leo", "zh", four[2].id)), ["1号", "2号", "Leo", "4号"], "for the one chosen");
assert.deepEqual(names(written(four, "Mary Ann", "zh", four[0].id)), ["Mary Ann", "2号", "3号", "4号"], "a first name and a last one");
assert.deepEqual(names(written(four, "Leo, Mia", "zh", four[1].id)), ["1号", "Leo", "Mia", "4号"], "a list: the chosen one, then on round the table");
assert.deepEqual(names(written(four, "Leo Mia Ken Zoe", "zh", four[1].id)), ["Zoe", "Leo", "Mia", "Ken"], "and round to the front again");
assert.deepEqual(names(written(four, "a b c d e f", "zh")), ["a", "b", "c", "d", "e", "f"], "more names than seats: more seats");
proper(written(four, "a b c d e f", "zh"), "six names on four seats");
assert.deepEqual(names(written(mixed, "", "zh", mixed[0].id)), ["1号", "阿美", "3号", "4号"], "a name wiped out: a number again");
assert.deepEqual(names(written(mixed, "3号", "zh", mixed[0].id)), ["1号", "阿美", "3号", "4号"], "a place isn't a name");
assert.deepEqual(names(written(four, "Seat 3", "en", four[0].id)), ["Seat 1", "Seat 2", "Seat 3", "Seat 4"]);
assert.deepEqual(names(written(mixed, "小明", "zh")), ["小明", "阿美", "小明 2", "4号"], "two of one name aren't one to a game");
assert.deepEqual(names(written(mixed, "小明", "zh", mixed[0].id)), names(mixed), "their own name isn't somebody else's");
assert.equal(written(four, Array.from({ length: 30 }, (_, i) => `n${i}`).join(" "), "zh").length, MOST);
assert(written(four, "一二三四五六七八九十一二三四五六七八", "zh")[0].name.length <= 14);
console.log("ok  Names: for one, for several at once, never two alike");

// ---------- changing places ----------
const [a, b, c, d] = written(four, "A B C D", "zh");
assert.deepEqual(names(moved([a, b, c, d], a.id, 2, "zh")), ["B", "C", "A", "D"]);
assert.deepEqual(names(moved([a, b, c, d], d.id, 0, "zh")), ["D", "A", "B", "C"]);
assert.equal(moved([a, b, c, d].slice(), "nobody", 2, "zh").length, 4);
assert.deepEqual(names(moved(mixed, mixed[0].id, 3, "zh")), ["阿美", "2号", "3号", "小明"], "the numbers stay where they are");
const seated = moved([a, b, c, d], a.id, 2, "zh");
keepHues(seated.map((p) => p.c!));
assert.equal(personColor(2), SEAT_COLORS[a.c!], "a color goes with its person");
assert.equal(personHue(2), a.c);
keepHues([]);
assert.equal(personHue(21), 1, "nobody kept: by place, round and round");
let hat = a.h!;
const tried = new Set([hat]);
for (let i = 0; i < 5; i++) {
  hat = freshHat(seated, a.id, hat);
  assert(!tried.has(hat) && !seated.some((p) => p.h === hat), "another hat is one nobody has on, and not one they just took off");
  tried.add(hat);
}
assert.equal(freshHat([], "p1"), freshHat([], "p1"), "nobody's first hat is left to chance");
console.log("ok  Changing places: everyone keeps their color and their hat");

// ---------- back again ----------
const again = welcomed(four, { name: "老王", c: 9, h: "crown" as never }, "zh");
assert.deepEqual([again[0].name, again[0].c], ["老王", 9], "the first seat without a name, in the color they had");
assert.deepEqual(names(welcomed(four, { name: "老王" }, "zh", four[2].id)), ["1号", "2号", "老王", "4号"], "or the seat that was chosen");
assert.equal(welcomed([a, b], { name: "E", c: a.c }, "zh")[2].c === a.c, false, "a color someone has isn't taken from them");
const full = written([], Array.from({ length: 20 }, (_, i) => `n${i}`).join(" "), "zh");
assert.equal(welcomed(full, { name: "E" }, "zh"), full, "no room");
console.log("ok  Someone who has been here before");

// ---------- while a game is on, nobody else's name changes ----------
const later = joined(four.filter((p) => p !== four[1]), " Eve ", "zh");
assert.deepEqual(names(later), ["1号", "3号", "4号", "Eve"]);
assert.deepEqual(later.slice(0, 3).map((p) => p.c), [four[0], four[2], four[3]].map((p) => p.c), "one left, and nobody else's color changed");
proper(later, "someone new");
assert.equal(joined(four, "  ", "zh"), four);
assert.equal(joined(full, "one more", "zh"), full);
assert.deepEqual(names(joined(later, "eve", "zh")).pop(), "eve 2");
assert.deepEqual(names(renamed(later, later[1].id, "Leo Ma")), ["1号", "Leo Ma", "4号", "Eve"]);
assert.deepEqual(names(renamed(later, later[0].id, "Eve")), ["Eve 2", "3号", "4号", "Eve"]);
console.log("ok  In the middle of a game: someone comes, someone is called something else");

// ---------- the little table ----------
for (const n of [1, 2, 3, 4, 7, 11, 15, 20]) {
  const at = Array.from({ length: n }, (_, i) => spot(i / n));
  assert(Math.abs(at[0].x) < 0.01 && Math.abs(at[0].y - RY) < 0.01, "the first is nearest to us");
  if (n > 2) assert(at[1].x < 0, "the next to their left");
  for (let i = 0; i < n; i++) {
    const next = at[(i + 1) % n];
    const gap = Math.hypot(at[i].x - next.x, at[i].y - next.y);
    if (n >= 7) assert(gap > (0.8 * 2 * Math.PI * Math.sqrt((RX ** 2 + RY ** 2) / 2)) / n, `${n} people stand evenly (${gap.toFixed(0)})`);
    assert(Math.abs(round(placeOf(at[i].x, at[i].y), i / n)) < 1e-6, "a point is nearest to the place it is at");
  }
}
assert(Math.abs(round(0.95, 0.05) - 0.1) < 1e-9 && Math.abs(round(0.05, 0.95) + 0.1) < 1e-9, "the short way round");
assert(Math.abs(angleAt(0.5) - Math.PI) < 1e-6);
for (let n = 2; n <= 20; n++) assert(sizeFor(n) <= sizeFor(n - 1));
console.log("ok  Round the table: even places, the first at the front, the short way to the next");
