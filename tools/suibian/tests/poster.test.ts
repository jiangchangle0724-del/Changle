// The result poster's text (Steve, 2026-12-02): lines that fit, Chinese broken anywhere, other words at spaces.
import assert from "node:assert/strict";
import { test } from "node:test";
import { wrap } from "../src/client/poster";

const width = (s: string) => Array.from(s).length;

test("lines that fit, at most so many, the last one cut with … when text is left", () => {
  assert.deepEqual(wrap(width, "今天就吃这家吧", 4, 2), ["今天就吃", "这家吧"]);
  assert.deepEqual(wrap(width, "The Meat Up BBQ Burnaby", 11, 2), ["The Meat Up", "BBQ Burnaby"]);
  assert.deepEqual(wrap(width, "The Meat Up BBQ Burnaby Kingsway", 11, 2), ["The Meat Up", "BBQ Burnab…"]);
  assert.deepEqual(wrap(width, "Supercalifragilistic", 8, 1), ["Superca…"], "a word too long for a line");
  assert.deepEqual(wrap(width, "示例 · Izakaya Tora", 30, 2), ["示例 · Izakaya Tora"]);
});
