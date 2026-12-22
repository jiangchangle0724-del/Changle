// Everything a player reads exists in Chinese and English, and none of it has em dashes or curly
// quotes; the old name is gone everywhere in the game's folder.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { STRINGS } from "../src/client/i18n";

const FORBIDDEN = /[—–“”‘’]/;

test("every string has both languages, without em dashes or curly quotes", () => {
  for (const [key, entry] of Object.entries(STRINGS)) {
    assert.ok(entry.length >= 2 && entry[0].trim() && entry[1].trim(), `${key} has Chinese and English`);
    for (const text of entry) assert.ok(!FORBIDDEN.test(text), `${key}: "${text}"`);
    assert.ok(/[一-鿿]/.test(entry[0]) || /^[\w {}·:：.%×-]+$/.test(entry[0]), `${key}: the first is Chinese`);
    assert.ok(!/[一-鿿]/.test(entry[1]) || key === "language", `${key}: the second is English`);
    const vars = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
    assert.equal(vars(entry[0]), vars(entry[1]), `${key}: both languages fill the same blanks`);
  }
});

test("the page's own words (title, description) follow the same rules", () => {
  const html = readFileSync(new URL("../src/client/index.html", import.meta.url), "utf8");
  assert.ok(!FORBIDDEN.test(html));
  assert.match(html, /藏在人群里 · Hide in the Crowd/);
});

test("nothing in the game's folder uses the commercial game's name", () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const skip = new Set(["node_modules", "dist", ".wrangler", "test-results", "playwright-report"]);
  const old = new RegExp(["un", "spot", "table"].join(""), "i");
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      if (skip.has(name)) return [];
      const path = join(dir, name);
      return statSync(path).isDirectory() ? walk(path) : [path];
    });
  for (const file of walk(root)) {
    assert.ok(!old.test(file), file);
    const data = readFileSync(file);
    assert.ok(!old.test(data.toString("latin1")), `${file} mentions it`);
  }
});

test("a first round's tips come one at a time, each when it's needed, and a learnt one never comes back", async () => {
  const { TIPS, tipFor } = await import("../src/client/ui/Coach");
  const now = { into: 1_000, moved: false, reach: false, punched: false, busy: false, bites: 0 };
  assert.equal(tipFor({ ...now, into: -2_000 }, new Set()), "move", "the stick, while everyone gets ready");
  assert.equal(tipFor({ ...now, moved: true }, new Set()), null, "someone already walking needs no telling");
  assert.equal(tipFor(now, new Set(["move"])), "walk");
  assert.equal(tipFor({ ...now, busy: true }, new Set(["move"])), null, "not over a moment's order, or a word about you");
  const learnt = new Set(["move", "walk"] as const);
  assert.equal(tipFor({ ...now, into: 9_000 }, learnt), null, "nobody in reach: nothing to say about a punch");
  assert.equal(tipFor({ ...now, into: 9_000, reach: true }, learnt), "reach");
  assert.equal(TIPS.reach.side, "punch", "it points at Punch");
  assert.equal(tipFor({ ...now, into: 25_000 }, new Set([...learnt, "reach" as const])), "quest");
  assert.equal(tipFor({ ...now, into: 25_000, bites: 1 }, new Set([...learnt, "reach" as const])), null, "found one by themselves");
  assert.equal(tipFor({ ...now, into: 60_000, reach: true }, new Set(["move", "walk", "reach", "quest"] as const)), null, "and then no more");
  for (const tip of Object.values(TIPS)) assert.ok(STRINGS[tip.text], `${tip.text} has its words`);
});
