import assert from "node:assert/strict";
import { test } from "node:test";
import { PLANT_MS, TURN_W, bank, dip, patch, pitch, settle, swell, turn } from "../src/client/world3d/gait";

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

/** A standing traveler turns `off` radians from rest, in frames of `dt` seconds for `s` seconds: how far
 * it has turned after each frame, and how fast it was turning at its quickest. */
function turned(off: number, s: number, dt: number) {
  let left = off;
  let spin = 0;
  let peak = 0;
  const done: number[] = [];
  for (let t = 0; t < s - 1e-9; t += dt) {
    const r = turn(left, spin, dt);
    left -= r.by;
    spin = r.spin;
    peak = Math.max(peak, Math.abs(r.by) / dt);
    done.push(off - left);
  }
  return { done, peak, spin, left };
}

test("come to its space with its back to the table, a traveler turns round as a person does: off slowly, in about half a second, never past where it should face", () => {
  const half = Math.PI * 0.97;
  const { done, peak, left, spin } = turned(half, 1.5, 1 / 60);
  // Off slowly: a twentieth of the way in the first 50 ms (it used to be half way round by then).
  assert.ok(done[2] < half * 0.06, `after 50 ms: ${degrees(done[2])} degrees`);
  // Round in about half a second: half way at a quarter of a second, nine-tenths by 0.57 s.
  const at = (ms: number) => done[Math.round(ms / (1000 / 60)) - 1] / half;
  assert.ok(at(250) > 0.45 && at(250) < 0.6, `at 250 ms: ${at(250)}`);
  assert.ok(at(570) > 0.9, `at 570 ms: ${at(570)}`);
  assert.ok(at(1000) > 0.99);
  // Never faster than a person turns on the spot (it spun at over 2,000 degrees a second before).
  assert.ok(degrees(peak) < 480, `${degrees(peak)} degrees a second at its quickest`);
  assert.ok(degrees(peak) > 380);
  // Always on toward where it should face, never past it, and at rest there.
  for (let i = 1; i < done.length; i++) assert.ok(done[i] >= done[i - 1] - 1e-12 && done[i] <= half + 1e-12);
  assert.ok(Math.abs(left) < 0.001 && Math.abs(spin) < 0.01);
  // The other way round is the same turn mirrored.
  const other = turned(-half, 1.5, 1 / 60);
  other.done.forEach((d, i) => close(d, -done[i]));
});

test("the turn is the same on a slow screen: one long frame lands where sixty short ones do, and can't overshoot", () => {
  const off = 2;
  const fine = turned(off, 0.3, 1 / 600);
  const one = turn(off, 0, 0.3);
  close(fine.done[fine.done.length - 1], one.by);
  close(fine.spin, one.spin);
  // (a frame of two seconds: there, at rest, not beyond)
  const long = turn(off, 0, 2);
  assert.ok(long.by <= off && off - long.by < 1e-4);
  // No time, no turn.
  assert.deepEqual(turn(off, 0.5, 0), { by: 0, spin: 0.5 });
});

test("a turn it was already in is let go of smoothly: it coasts a little and stops, and a new turn starts from that speed", () => {
  // Planting its weight (nothing to turn to yet), still turning at one radian a second from its walk.
  let spin = 1;
  let drift = 0;
  for (let t = 0; t < PLANT_MS / 1000 - 1e-9; t += 1 / 60) {
    const r = turn(0, spin, 1 / 60);
    assert.ok(r.by > 0 && Math.abs(r.spin) < Math.abs(spin), "slower each frame, never a jump back");
    drift += r.by;
    spin = r.spin;
  }
  assert.ok(degrees(drift) < 4, `${degrees(drift)} degrees while it plants`);
  // (how fast the spring is: the turn's own measure, shared with the frame loop)
  assert.equal(TURN_W, 7);
  assert.equal(PLANT_MS, 90);
});
