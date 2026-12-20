import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CATEGORIES } from "../src/core/classify";
import { categoryClass } from "../web/app/ui/category";

const css = readFileSync(new URL("../web/app/styles.css", import.meta.url), "utf8");
const palette = new Map([...css.matchAll(/\.(category-[\w-]+)\s*\{\s*color:\s*([^;]+);/g)]
  .map(([, name, colour]) => [name!, colour!]));

test("every built-in category has its own named ink, including Pay and Housing", () => {
  const names = CATEGORIES.map(({ id }) => categoryClass(id));
  assert.notEqual(categoryClass("pay"), categoryClass("housing"));
  assert.equal(new Set(names).size, CATEGORIES.length);
  const colours = names.map(name => {
    const ink = palette.get(name);
    assert.ok(ink, `missing colour for ${name}`);
    assert.doesNotMatch(ink, /--(?:stop|warn|danger-ink|gel-ink|color-danger|color-warning|gel-amber|gel-coral|gel-vermilion)\b/, name);
    return ink;
  });
  assert.equal(new Set(colours).size, CATEGORIES.length);
  assert.match(palette.get(categoryClass("pay"))!, /--gel-mint/);
  assert.match(palette.get(categoryClass("housing"))!, /--gel-blue/);
});

test("unknown ids consistently borrow a built-in colour and never become CSS", () => {
  const builtIn = new Set(CATEGORIES.map(({ id }) => categoryClass(id)));
  const custom = ["music lessons", "花园", "__proto__", "constructor", "unknown"];
  const names = custom.map(categoryClass);
  assert.ok(names.every(name => builtIn.has(name)));
  assert.ok(new Set(names).size > 1);
  assert.deepEqual(custom.map(categoryClass), names);
  assert.equal(categoryClass(null), "category-unsorted");
});
