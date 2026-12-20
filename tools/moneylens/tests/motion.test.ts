import assert from "node:assert/strict";
import test from "node:test";
import { countAt, swipe } from "../web/app/ui/gestures";
import { swipeBack } from "../web/app/ui/motion";

test("an edge swipe needs travel past a third or a recent outward flick", () => {
  assert.equal(swipeBack(130, 390, 0), false);
  assert.equal(swipeBack(131, 390, 0), true);
  assert.equal(swipeBack(131, 428, 0), false);
  assert.equal(swipeBack(40, 390, 0.6), true);
  assert.equal(swipeBack(40, 390, -0.6), false);
  assert.equal(swipeBack(5, 390, 1), false);
});

test("a wallet drag picks up at the held offset, and a cancelled or vertical gesture keeps its card", () => {
  const pointer = (type: string, clientX: number, clientY: number, timeStamp: number) =>
    ({ type, clientX, clientY, timeStamp }) as PointerEvent;
  const down = pointer("pointerdown", 270, 100, 0);
  const node = { scrollLeft: 300 } as HTMLElement;
  const drag = swipe(node, down, 300, 4);
  assert.equal(drag(pointer("pointermove", 110, 102, 100)), undefined);
  assert.equal(node.scrollLeft, 460);
  assert.equal(drag(pointer("pointerup", 110, 102, 200)), 2);
  node.scrollLeft = 300;
  const sideways = swipe(node, down, 300, 4);
  sideways(pointer("pointermove", 20, 101, 20));
  assert.equal(sideways(pointer("pointercancel", 20, 101, 30)), 1);
  node.scrollLeft = 300;
  assert.equal(swipe(node, down, 300, 4)(pointer("pointermove", 243, 190, 20)), 1);
  assert.equal(node.scrollLeft, 300);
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
