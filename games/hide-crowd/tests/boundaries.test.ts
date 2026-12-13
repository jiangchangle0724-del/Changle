import { gamepadReady } from "../src/client/predict";
import { callQueue } from "../src/client/callQueue";
import assert from "node:assert/strict";
import test from "node:test";
import { afterGap, freshEvents } from "../src/client/fresh";

test("a reconnect skips the whole snapshot and only the next new hit plays", () => {
  const visible = afterGap();
  const seen = { current: 1 };
  const hits = [{ id: 2 }, { id: 3 }];
  assert.deepEqual(freshEvents(visible(hits, true), seen), []);
  assert.deepEqual(visible([], false), []);
  assert.deepEqual(freshEvents(visible([...hits, { id: 4 }], false), seen), [{ id: 4 }]);
  assert.deepEqual(freshEvents(visible(hits, false), seen), hits);
  assert.deepEqual(freshEvents(visible([{ id: 1 }], false), seen), [{ id: 1 }]);
});

test("a round change drops waiting calls, clears the banner and frees the next call", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const shown: (string | null)[] = [];
  const queue = callQueue<string>((call) => shown.push(call), 100, 3);
  queue.add(["shutdown", "kill"]);
  t.mock.timers.tick(50);
  queue.reset();
  queue.add(["first"]);
  t.mock.timers.tick(50);
  assert.deepEqual(shown, ["shutdown", null, "first"]);
  t.mock.timers.tick(100);
  assert.deepEqual(shown, ["shutdown", null, "first", null]);
});

test("a held gamepad cannot restart movement or punch until released after a reset", () => {
  let ready = gamepadReady(false, true);
  assert.equal(ready, false);
  ready = gamepadReady(ready, false);
  assert.equal(ready, true);
  assert.equal(gamepadReady(ready, true), true);
});
