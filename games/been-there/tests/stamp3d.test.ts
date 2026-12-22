// The stamp that comes down as a token lands (world3d/stamp.ts): when it's where, and where it prints.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BEAT } from "../src/client/ui/ridePlan";
import { INK, STAMP, beside, held } from "../src/client/world3d/stamp";

const BAND = 231;
const TOKENS = 294;
const on = (deg: number, r: number) => ({ x: r * Math.cos((deg * Math.PI) / 180), y: r * Math.sin((deg * Math.PI) / 180) });

test("it drops onto the board at the moment the thump, the buzz and the camera's knock are for, and is gone soon after", () => {
  assert.equal(STAMP.touch, BEAT.touch);
  assert.equal(held(STAMP.from - 1), null);
  assert.equal(held(STAMP.gone), null);
  // (down, quicker and quicker, and never through the board)
  let last = Infinity;
  let step = 0;
  for (let t = STAMP.from; t < STAMP.touch; t += 10) {
    const up = held(t)!.up;
    assert.ok(up > 0 && up < last, `${t} ms: ${up}`);
    assert.ok(last === Infinity || last - up >= step - 1e-9, `${t} ms: it speeds up`);
    if (last !== Infinity) step = last - up;
    last = up;
  }
  // (pressed onto it, upright, for as long as the drawn one was held)
  for (let t = STAMP.touch; t < STAMP.lift; t += 10) {
    const p = held(t)!;
    assert.equal(p.up, 0);
    assert.equal(p.lean, 0);
    assert.ok(p.press <= 1 && p.press > 0.85);
  }
  // (and up again)
  last = -1;
  for (let t = STAMP.lift; t < STAMP.gone; t += 10) {
    const up = held(t)!.up;
    assert.ok(up >= last);
    last = up;
  }
  assert.ok(last > 400, "well out of the way");
});

test("the ink goes beside the token on the inner band, clear of the globe, the other tokens and the dice", () => {
  const me = on(40, TOKENS);
  const free = beside(me.x, me.y, [], []);
  assert.ok(Math.abs(Math.hypot(free.x, free.y) - BAND) < 1e-6);
  assert.ok(Math.hypot(free.x - me.x, free.y - me.y) < 70, "right beside it");
  assert.ok(BAND - INK > 180, "off the globe (its rim: globe.ts HOLE)");
  assert.ok(TOKENS - 23 > BAND + INK, "off the token's own base");
  // (another team standing further in on the space, the dice lying beside it: a little to one side)
  const other = on(40, 242);
  const dice = [on(26, BAND), on(14, BAND)];
  const at = beside(me.x, me.y, [other], dice);
  assert.ok(Math.hypot(at.x - other.x, at.y - other.y) >= 60);
  for (const d of dice) assert.ok(Math.hypot(at.x - d.x, at.y - d.y) >= 76);
  assert.ok(Math.hypot(at.x - me.x, at.y - me.y) < 150, "still by the token");
  // (nowhere clear: the roomiest there is)
  const crowd = Array.from({ length: 72 }, (_, i) => on(i * 5, BAND));
  const best = beside(me.x, me.y, crowd, []);
  assert.ok(Number.isFinite(best.x) && Math.abs(Math.hypot(best.x, best.y) - BAND) < 1e-6);
});
