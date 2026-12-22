// Where the board stands on a player's own screen (ui/frame.ts), and when a card let go of flies off (ui/drag.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { goes } from "../src/client/ui/drag";
import { NONE, TALL, frameOf, freeOf, hold, reach, soft } from "../src/client/ui/frame";

/** What floats over the table at rest: the teams along the top and the bar at the bottom; or, wider than tall, the bar on the right. */
const SCREENS: [string, number, number, typeof NONE][] = [
  ["iPhone SE in Safari", 375, 548, { top: 78, right: 0, bottom: 96, left: 0 }],
  ["iPhone in Safari", 390, 664, { top: 78, right: 0, bottom: 96, left: 0 }],
  ["a tall phone", 430, 932, { top: 130, right: 0, bottom: 130, left: 0 }],
  ["a phone held sideways", 750, 342, { top: 0, right: 330, bottom: 0, left: 0 }],
  ["a tablet", 820, 1106, { top: 90, right: 0, bottom: 110, left: 0 }],
  ["a laptop", 1366, 768, { top: 0, right: 420, bottom: 0, left: 0 }],
];

test("the board's square: the whole board fits what the teams and the bar leave free, in the middle of it, as big as it can be", () => {
  for (const [name, w, h, taken] of SCREENS) {
    const f = freeOf(w, h, taken);
    const b = frameOf(w, h, taken);
    const cx = b.x + b.size / 2;
    const cy = b.y + b.size / 2;
    assert.ok(Math.abs(cx - f.x) <= 1 && Math.abs(cy - f.y) <= 1, `${name}: in the middle`);
    assert.ok(cx - b.size / 2 >= taken.left - 1 && cx + b.size / 2 <= w - taken.right + 1, `${name}: its width fits`);
    assert.ok(cy - (b.size * TALL) / 2 >= taken.top - 1 && cy + (b.size * TALL) / 2 <= h - taken.bottom + 1, `${name}: its height, leaning back, fits`);
    // (two px bigger and it wouldn't)
    assert.ok(b.size + 3 > Math.min(f.w, f.h / TALL), `${name}: no room wasted`);
    assert.ok(Number.isInteger(b.size) && Number.isInteger(b.x) && Number.isInteger(b.y), `${name}: whole px`);
  }
});

test("a screen all but covered still has a middle to look at", () => {
  const f = freeOf(390, 664, { top: 300, right: 0, bottom: 340, left: 0 });
  assert.ok(f.h >= 100 && f.w === 390);
});

test("with the whole board in sight the view stays on its middle; zoomed in, it reaches every space, and a little past the rim", () => {
  for (const [name, w, h, taken] of SCREENS) {
    const f = freeOf(w, h, taken);
    const b = frameOf(w, h, taken);
    const out = reach(1, b.size, f, TALL);
    assert.ok(out.x < 1 && out.y < 1, `${name}: nowhere to go at rest (${out.x}, ${out.y})`);
    const near = reach(2.4, b.size, f, TALL);
    // (the view's edge at its furthest, in board units from the middle: past the rim at 500)
    const edge = near.x + f.w / 2 / ((2.4 * b.size) / 1000);
    assert.ok(edge >= 500, `${name}: the rim can be brought into sight (${edge})`);
    assert.ok(edge <= 600, `${name}: and not lost sight of (${edge})`);
    assert.deepEqual(hold(9999, -9999, near), [near.x, -near.y]);
    assert.deepEqual(hold(0, 0, near), [0, 0]);
  }
});

test("dragged past its reach the map goes along less and less, never back, never far", () => {
  assert.equal(soft(40, 100), 40);
  let was = 100;
  let step = Infinity;
  for (let c = 120; c <= 2000; c += 20) {
    const s = soft(c, 100);
    assert.ok(s > was && s - was <= step + 1e-9, `at ${c}`);
    assert.ok(s < 100 + 190, `it never gets further than the spring gives (${s})`);
    assert.equal(soft(-c, 100), -s);
    step = s - was;
    was = s;
  }
});

test("a card let go of: a flick down or past two fifths sends it off, a nudge or a flick up brings it back", () => {
  const h = 300;
  assert.equal(goes(20, h, 0), false, "a nudge");
  assert.equal(goes(20, h, 0.8), true, "a flick, however short");
  assert.equal(goes(130, h, 0), true, "pulled past two fifths");
  assert.equal(goes(200, h, -0.6), false, "well down, but thrown back up");
  assert.equal(goes(90, h, 0.3), true, "on its way down fast enough to get there");
});
