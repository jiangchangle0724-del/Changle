// The table seen from above (2026-12-21): who sits where, which dishes are laid, and how a tie turns.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";
import { MENU, mealOf } from "../src/engine";
import { laid } from "../src/client/laid";
import { HEAD, MINE, seating } from "../src/client/seats";
import { spinAngle } from "../src/client/spin";
import { DISH_IDS } from "../src/client/art/dishes";
import { PATHS } from "../src/client/paths";

const at = (deg: number) => ((deg % 360) + 360) % 360;

test("everyone has a seat of their own, none on yours or on 骰子团子's, however many come", () => {
  for (let others = 0; others <= 19; others++) {
    const { taken, empty } = seating(others);
    assert.equal(taken.length, others);
    const all = [...taken, ...empty].map(at).map((d) => Math.round(d * 100) / 100);
    assert.equal(new Set(all).size, all.length, `${others} others: ${all}`);
    for (const seat of all) {
      assert.ok(Math.abs(seat - MINE) > 1 && Math.abs(seat - HEAD) > 1, `${others} others: ${seat}`);
    }
  }
});

test("the first friend sits beside you, the next on your other hand; a small table keeps empty seats to fill", () => {
  const { taken, empty } = seating(2);
  assert.deepEqual(taken.map(at), [30, 150]);
  assert.equal(empty.length, 2);
  assert.equal(seating(0).empty.length, 4);
});

test("the home page lays every dish once, this meal's first, the same all day and different tomorrow", () => {
  const noon = Date.parse("2026-12-21T20:00:00Z");
  assert.equal(mealOf(noon), "lunch");
  const today = laid(noon);
  assert.deepEqual([...today].sort(), [...MENU].sort());
  assert.deepEqual(laid(noon + 60_000), today);
  assert.notDeepEqual(laid(noon + 24 * 3600_000), today);
  assert.ok(today.slice(0, 8).includes("ramen") || today.slice(0, 8).includes("noodles") || today.slice(0, 8).includes("japanese"), `lunch: ${today.slice(0, 8)}`);
});

test("a tie's table stops with the winner in front, from three turns away, never going back", () => {
  for (const n of [6, 7, 8]) {
    for (let to = 0; to < n; to++) {
      assert.equal(Math.abs(spinAngle(0, to, n)), 0);
      const end = spinAngle(1, to, n);
      // Plate `to` sits `to` steps round, so turning back by as many brings it to the front.
      assert.ok(Math.abs(at(end + (360 / n) * to)) < 1e-6 || Math.abs(at(end + (360 / n) * to) - 360) < 1e-6, `${to} of ${n}`);
      assert.ok(end <= -3 * 360);
      let last = 0;
      for (let k = 0; k <= 1; k += 0.02) {
        const now = spinAngle(k, to, n);
        assert.ok(now <= last + 1e-9);
        last = now;
      }
    }
  }
  assert.equal(spinAngle(2, 1, 6), spinAngle(1, 1, 6), "a phone that comes in late finds it stopped");
});

test("every dish and group on the menu has a picture", () => {
  for (const c of MENU) assert.ok(DISH_IDS.includes(c), c);
  for (const g of Object.values(PATHS).flat()) {
    assert.ok(DISH_IDS.includes(g.art), g.id);
    for (const l of g.leaves) if (l.art) assert.ok(DISH_IDS.includes(l.art), `${g.id}: ${l.id}`);
  }
});

test("every dish has its two pictures, made from the art as it is now (node scripts/pictures.mjs dishes)", async () => {
  const dir = new URL("../src/client/pictures/dish/", import.meta.url);
  const files = new Set(await readdir(dir));
  for (const id of DISH_IDS) for (const name of [`${id}.webp`, `${id}-big.webp`]) assert.ok(files.has(name), name);
  const art = createHash("sha256").update(await readFile(new URL("../src/client/art/dishes.tsx", import.meta.url))).digest("hex").slice(0, 16);
  assert.equal((await readFile(new URL("drawn-from.txt", dir), "utf8")).trim(), art, "the art has changed: run node scripts/pictures.mjs dishes");
});
