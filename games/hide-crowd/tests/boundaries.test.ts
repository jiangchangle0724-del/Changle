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
