// The turn's push on a phone's map (ui/mapView.ts): how far in the view is, a step at a time.
import assert from "node:assert/strict";
import { test } from "node:test";
import { TURN_PUSH, pushStep } from "../src/client/ui/mapView";

/** The push run for `secs` at `fps`, toward `to(t)`; how far in it is at the end, and all the way. */
function run(p: { a: number; b: number }, secs: number, fps: number, to: (t: number) => number) {
  const seen: number[] = [];
  for (let t = 0; t < secs; t += 1 / fps) {
    pushStep(p, to(t), 1 / fps);
    seen.push(p.b);
  }
  return seen;
}

test("the turn's push goes in slowly and smoothly: hardly started after a tenth of a second, most of the way by 1.7 s, then all the way", () => {
  const p = { a: 0, b: 0 };
  const seen = run(p, 4, 60, () => 1);
  assert.ok(seen[5] < 0.05, `a tenth of a second in, it has hardly moved (${seen[5]})`);
  assert.ok(seen[Math.round(1.7 * 60)] > 0.9, `most of the way by 1.7 s (${seen[Math.round(1.7 * 60)]})`);
  assert.equal(p.b, 1);
  // (never past, never back)
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] >= seen[i - 1] - 1e-9 && seen[i] <= 1);
  // (no sudden start or stop: its speed changes little from one frame to the next)
  let jump = 0;
  for (let i = 2; i < seen.length; i++) jump = Math.max(jump, Math.abs(seen[i] - 2 * seen[i - 1] + seen[i - 2]));
  assert.ok(jump < 0.004, `the speed changes smoothly (${jump})`);
});

test("it comes back out as smoothly, a little slower", () => {
  const p = { a: 1, b: 1 };
  const seen = run(p, 5, 60, () => 0);
  assert.ok(seen[5] > 0.97);
  assert.ok(seen[Math.round(2.5 * 60)] < 0.07, `nearly out by 2.5 s (${seen[Math.round(2.5 * 60)]})`);
  assert.equal(p.b, 0);
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] <= seen[i - 1] + 1e-9 && seen[i] >= 0);
});

test("a turn passing in the middle of a push only dips it (the wait before the next team's, then in again)", () => {
  const p = { a: 1, b: 1 };
  const wait = TURN_PUSH.wait / 1000;
  const seen = run(p, 3, 60, (t) => (t < wait ? 0 : 1));
  const low = Math.min(...seen);
  assert.ok(low > 0.7, `it stays most of the way in (${low})`);
  assert.ok(low < 0.95, "and does pull back a little, the view going over to the next team");
  assert.ok(seen[seen.length - 1] > 0.99);
});

test("it's the same push where frames come slowly (15 a second, 4 a second): by the clock", () => {
  const at = (fps: number, secs: number) => {
    const p = { a: 0, b: 0 };
    run(p, secs, fps, () => 1);
    return p.b;
  };
  for (const secs of [0.5, 1, 2]) {
    assert.ok(Math.abs(at(60, secs) - at(15, secs)) < 0.06, `60 and 15 frames a second agree at ${secs} s (${at(60, secs)}, ${at(15, secs)})`);
    assert.ok(Math.abs(at(60, secs) - at(4, secs)) < 0.2, `and 4 a second is near (${at(4, secs)})`);
  }
  // (a step is never past where it's going, however long the frame)
  const p = { a: 0, b: 0 };
  pushStep(p, 1, 5);
  assert.ok(p.b <= 1 && p.a <= 1);
});
