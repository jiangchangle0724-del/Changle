// How sharp a flower is drawn while it moves (web/app/ui/stagecraft.ts, `Able`): by what a picture costs the device.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Able } from "../web/app/ui/stagecraft";

const told = (able: Able, ...took: number[]): string[] => took.map((ms) => able.told(ms));

test("a computer that takes 3 ms a picture draws it as fine as its screen, whatever holds one up now and then", () => {
  const able = new Able();
  for (let i = 0; i < 40; i++) assert.deepEqual(told(able, 140, 3, 70, 41, 160), ["more", "more", "more", "more", "well"]);
  assert.deepEqual([able.fine, able.calm, able.took], [1, false, 3]);
});

test("one that takes 60 ms draws it coarser, a step at a time, and goes on moving once that is enough", () => {
  const able = new Able();
  assert.equal(told(able, 60, 62, 61, 75, 60).pop(), "coarser");
  assert.equal(able.fine, 0.72);
  assert.equal(told(able, 40, 41, 40, 39, 52).pop(), "coarser");
  assert.ok(able.fine < 0.6 && !able.calm);
  // no coarser than that; what it then takes is its best, and past that it stops moving by itself
  assert.equal(told(able, 30, 31, 30, 33, 30).pop(), "well");
  assert.equal(able.calm, false);
  assert.equal(told(able, 50, 51, 50, 53, 50).pop(), "well");
  assert.equal(able.calm, true);
});

test("one that takes a fifth of a second is found out in three, and does only what the finger asks for", () => {
  const able = new Able();
  assert.deepEqual(told(able, 400, 210, 220), ["more", "more", "coarser"]);
  assert.deepEqual([able.fine, able.calm, able.took], [0.6, true, 210]);
  // (three slow ones and then a quick one: it was something else)
  const other = new Able();
  assert.deepEqual(told(other, 400, 210, 20, 25, 20), ["more", "more", "more", "more", "well"]);
  assert.deepEqual([other.fine, other.calm], [1, false]);
});
