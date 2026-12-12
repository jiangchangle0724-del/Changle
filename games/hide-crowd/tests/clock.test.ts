import assert from "node:assert/strict";
import test from "node:test";
import { LATE_MAX_MS, newFrameClock, placeFrame, resetFrameClock } from "../src/client/clock";
import { freshEvents } from "../src/client/fresh";

// The room's clock runs 10,000 ms ahead of this device's here; frames take 30 ms at best.
const AHEAD = 10_000;
const BEST = 30;

test("a frame is placed by when the room made it: one held up 40 ms is drawn as 40 ms older", () => {
  const clock = newFrameClock();
  // the first frame sets the reading
  assert.equal(placeFrame(clock, 1_000 + AHEAD, 1_000 + BEST), 1_000 + BEST);
  // one made 50 ms later that came 40 ms later than the best
  assert.equal(placeFrame(clock, 1_050 + AHEAD, 1_050 + BEST + 40), 1_050 + BEST);
  // never after it came, never more than LATE_MAX_MS before
  assert.equal(placeFrame(clock, 1_100 + AHEAD, 1_100 + BEST + 900), 1_100 + BEST + 900 - LATE_MAX_MS);
});

test("a quicker frame is believed at once; the quickest dropping out is let go of slowly", () => {
  const clock = newFrameClock();
  let at = 0;
  // two seconds of frames 20 ms over the best, then one at the best
  for (; at < 2_000; at += 50) placeFrame(clock, at + AHEAD, at + BEST + 20);
  placeFrame(clock, at + AHEAD, at + BEST);
  assert.equal(clock.offset, AHEAD - BEST);
  at += 50;
  // the line gets 20 ms slower for good: once the quick frame is out of the window, the reading slips
  // 0.5 ms a frame towards it, where every body used to be put back 20 ms in one go
  const before = clock.offset!;
  for (let frame = 0; frame < 41; frame++, at += 50) placeFrame(clock, at + AHEAD, at + BEST + 20);
  assert.ok(clock.offset! < before && clock.offset! >= before - 1, `${before} then ${clock.offset}`);
  for (let frame = 0; frame < 60; frame++, at += 50) placeFrame(clock, at + AHEAD, at + BEST + 20);
  assert.equal(clock.offset, AHEAD - BEST - 20);
});

test("this device's clock put forward is taken at once, and a new line starts the reading over", () => {
  const clock = newFrameClock();
  let at = 0;
  for (; at < 1_000; at += 50) placeFrame(clock, at + AHEAD, at + BEST);
  // the device's clock jumps 5 s on: the readings fall by 5 s, too far to be a slower line
  for (let frame = 0; frame < 41; frame++, at += 50) placeFrame(clock, at + AHEAD, at + 5_000 + BEST);
  assert.equal(clock.offset, AHEAD - 5_000 - BEST);
  resetFrameClock(clock);
  assert.equal(clock.offset, null);
  assert.equal(placeFrame(clock, at + AHEAD, at + BEST + 70), at + BEST + 70);
});

test("events: only what's new is acted on, an empty list forgets nothing, a list numbered lower is a new round's", () => {
  const seen = { current: 0 };
  assert.deepEqual(freshEvents([{ id: 1 }, { id: 2 }], seen).map((event) => event.id), [1, 2]);
  assert.deepEqual(freshEvents([{ id: 1 }, { id: 2 }], seen), []);
  // (a frame with no events: nothing new, and the two already seen aren't played again after it)
  assert.deepEqual(freshEvents([], seen), []);
  assert.equal(seen.current, 2);
  assert.deepEqual(freshEvents([{ id: 1 }, { id: 2 }, { id: 3 }], seen).map((event) => event.id), [3]);
  // numbered below the last seen: every event in it is new
  assert.deepEqual(freshEvents([{ id: 1 }], seen).map((event) => event.id), [1]);
});
