// The result poster's text (Steve, 2026-12-02): lines that fit, Chinese broken anywhere, other words at spaces.
import assert from "node:assert/strict";
import { test } from "node:test";
import { solid, wrap } from "../src/client/poster";

const width = (s: string) => Array.from(s).length;

test("lines that fit, at most so many, the last one cut with … when text is left", () => {
  assert.deepEqual(wrap(width, "今天就吃这家吧", 4, 2), ["今天就吃", "这家吧"]);
  assert.deepEqual(wrap(width, "The Meat Up BBQ Burnaby", 11, 2), ["The Meat Up", "BBQ Burnaby"]);
  assert.deepEqual(wrap(width, "The Meat Up BBQ Burnaby Kingsway", 11, 2), ["The Meat Up", "BBQ Burnab…"]);
  assert.deepEqual(wrap(width, "Supercalifragilistic", 8, 1), ["Superca…"], "a word too long for a line");
  assert.deepEqual(wrap(width, "示例 · Izakaya Tora", 30, 2), ["示例 · Izakaya Tora"]);
});

// The bright page's colors are color-mix in oklab; the canvas gets them worked out (2026-12-02).
test("a color-mix of the bright page becomes a color every canvas can paint", () => {
  assert.equal(solid("#ffb82e", "x"), "#ffb82e", "anything else goes as it is");
  assert.equal(solid("", "white"), "white");
  assert.equal(solid("color-mix(in oklab, #0e0c22 0%, #ffffff)", "x"), "rgb(255, 255, 255)");
  assert.equal(solid("color-mix(in oklab, #0e0c22 100%, #ffffff)", "x"), "rgb(14, 12, 34)");
  const page = solid("color-mix(in oklab, #0e0c22 5%, #ffffff)", "x").match(/^rgb\((\d+), (\d+), (\d+)\)$/)!.slice(1).map(Number);
  for (const c of page) assert.ok(c > 235 && c < 252, `a light grey page: ${page}`);
  const words = solid("color-mix(in oklab, #0e0c22 64%, #ffffff)", "x").match(/\d+/g)!.map(Number);
  for (const c of words) assert.ok(c > 60 && c < 130, `a mid grey for second lines: ${words}`);
  assert.match(solid("color-mix(in oklab, #0e0c22 44%, transparent)", "x"), /^rgba\(14, 12, 34, 0\.44\)$/, "a mix with transparent keeps the color, less of it");
  assert.equal(solid("color-mix(in oklab, nonsense 5%, #ffffff)", "black"), "black", "what can't be read falls back");
});
