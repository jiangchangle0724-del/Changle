import assert from "node:assert/strict";
import test from "node:test";
import { countAt } from "../web/app/ui/gestures";
import { columnAt } from "../web/app/ui/line";
import { swipeBack } from "../web/app/ui/motion";

test("an edge swipe needs travel past a third or a recent outward flick", () => {
  assert.equal(swipeBack(130, 390, 0), false);
  assert.equal(swipeBack(131, 390, 0), true);
  assert.equal(swipeBack(131, 428, 0), false);
  assert.equal(swipeBack(40, 390, 0.6), true);
  assert.equal(swipeBack(40, 390, -0.6), false);
  assert.equal(swipeBack(5, 390, 1), false);
});

test("a finger run along the months is over the column it touches, and stays on the first or the last past the ends", () => {
  assert.equal(columnAt(0, 300, 6), 0);
  assert.equal(columnAt(49.9, 300, 6), 0);
  assert.equal(columnAt(50, 300, 6), 1);
  assert.equal(columnAt(299, 300, 6), 5);
  assert.equal(columnAt(-20, 300, 6), 0);
  assert.equal(columnAt(340, 300, 6), 5);
  assert.equal(columnAt(10, 0, 6), 5);
});

test("counts in minor units, eases toward the target and stops exactly there", () => {
  assert.equal(countAt(100, 900, 0), 100);
  assert.equal(countAt(100, 900, 0.5), 800);
  assert.equal(countAt(100, 900, 1.2), 900);
  assert.equal(countAt(0, 800, 0.5), 700);
  assert.equal(countAt(-100, 100, 0.5), 75);
  const frames = Array.from({ length: 25 }, (_, i) => countAt(1221, -355, i / 24));
  assert.ok(frames.every((n, i) => Number.isInteger(n) && (!i || n <= frames[i - 1]!)));
  assert.equal(frames.at(-1), -355);
});

test("first paint, reduced motion and changes below one percent show the final amount immediately", () => {
  assert.equal(countAt(null, 1250, 0), 1250);
  assert.equal(countAt(1000, 2000, 0.2, true), 2000);
  assert.equal(countAt(1000, 1009, 0), 1009);
  assert.equal(countAt(-1000, -991, 0), -991);
  assert.equal(countAt(1000, 1010, 0), 1000);
});
