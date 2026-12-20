import assert from "node:assert/strict";
import { test } from "node:test";
import { bank, dip, patch, pitch, settle, swell } from "../src/client/world3d/gait";

const degrees = (radians: number) => radians * 180 / Math.PI;
const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} vs ${expected}`);

test("a run tips forward, braking tips back, the turn banks inward in either direction", () => {
  close(pitch(0, 0), 0);
  close(degrees(pitch(0.5, 0)), 3.5);
  close(degrees(pitch(2, 0)), 7);
  assert.ok(pitch(1, 0.5) < pitch(1, 0));
  close(degrees(pitch(0.25, 1)), -4);
  close(degrees(pitch(1, 2)), -4);
  close(bank(0, 1), 0);
  close(degrees(bank(0.5, -1)), -2);
  close(degrees(bank(2, 1)), 4);
});

test("braking crosses upright once and settles in 300 ms even on a slow screen", () => {
  for (const frames of [1, 3, 9, 18, 36]) {
    let angle = pitch(1, 0);
    let crossings = 0;
    for (const target of [pitch(0, 1), 0]) {
      for (let i = 0; i < frames; i++) {
        const next = settle(angle, target, 0.3 / frames);
        if (next * angle < 0) crossings++;
        assert.ok(Math.abs(next - target) <= Math.abs(angle - target));
        angle = next;
      }
      assert.ok(Math.abs(degrees(angle - target)) < 0.1);
    }
    assert.equal(crossings, 1);
  }
});

test("a landing is deepest at 90 ms, lifts a little past rest, then stays still", () => {
  close(dip(90), 0.05);
  close(swell(90), 1.12);
  assert.ok(dip(310) < 0);
  for (let ms = 1; ms <= 390; ms++) {
    const down = dip(ms) - dip(ms - 1);
    assert.ok(ms <= 90 || ms > 310 ? down >= 0 : down <= 0);
    const out = swell(ms) - swell(ms - 1);
    assert.ok(ms <= 90 ? out >= 0 : out <= 0);
  }
  for (const ms of [-1, 0, 390, 1000]) close(dip(ms), 0);
  for (const ms of [-1, 0, 300, 1000]) close(swell(ms), 1);
});

test("a lifted traveler's contact patch shrinks and fades", () => {
  assert.deepEqual(patch(0), { size: 1, strength: 1 });
  let last = patch(0);
  for (const lift of [30, 60, 90, 120]) {
    const p = patch(lift);
    assert.ok(p.size > 0 && p.size < last.size);
    assert.ok(p.strength >= 0 && p.strength < last.strength);
    last = p;
  }
  assert.deepEqual(patch(200), last);
});
