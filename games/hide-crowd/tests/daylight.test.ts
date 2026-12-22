// The light in each place through a round (src/client/daylight.ts): it never jumps, the sun never swings
// across the sky while it shines, everyone can always be seen, and the lamps are all on by the end.
import assert from "node:assert/strict";
import test from "node:test";
import { hourAt, roundHour, type Hour } from "../src/client/daylight";
import { ARENAS } from "../src/engine";

const numbers = (hour: Hour): number[] => Object.values(hour).flat() as number[];
const luminance = ([r, g, b]: readonly number[]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

test("a round goes from the afternoon to the night; the last one starts at sunset", () => {
  assert.equal(roundHour(180_000, 180_000, {}), 0);
  // (a gauntlet's third stage of five: from two fifths of the day to three)
  assert.equal(roundHour(90_000, 90_000, { part: [0.4, 0.6] }), 0.4);
  assert.ok(Math.abs(roundHour(0, 90_000, { part: [0.4, 0.6] }) - 0.6) < 1e-9);
  assert.equal(roundHour(45_000, 90_000, { part: [0.4, 0.6], over: true }), 1);
  assert.equal(roundHour(0, 180_000, {}), 1);
  assert.ok(roundHour(180_000, 180_000, { last: true }) > 0.3);
  assert.equal(roundHour(0, 180_000, { last: true }), 1);
  assert.equal(roundHour(120_000, 180_000, { over: true }), 1, "overtime and the results are at night");
  assert.ok(roundHour(500_000, 180_000, {}) === 0 && roundHour(-5, 180_000, {}) === 1, "a clock past its ends stays at them");
});

test("the light is all numbers, at any hour, whatever it's asked", () => {
  for (const arena of ARENAS) for (const at of [0, 0.25, 0.5, 0.775, 1, -3, 9, NaN]) assert.ok(numbers(hourAt(arena, at)).every(Number.isFinite), `${arena} at ${at}`);
});

test("nothing jumps, and the sun is down before the moon is up", () => {
  const STEP = 1 / 4_000;
  for (const arena of ARENAS) {
    for (let at = STEP; at <= 1; at += STEP) {
      const before = hourAt(arena, at - STEP);
      const now = hourAt(arena, at);
      const swing = Math.abs(now.round - before.round) + Math.abs(now.up - before.up);
      if (swing > 0.6) assert.ok(now.power < 0.1, `${arena} at ${at.toFixed(3)}: the shadows swing round`);
      for (const key of ["ambient", "power", "backPower", "stars", "lamps", "rim"] as const) assert.ok(Math.abs(now[key] - before[key]) < 0.04, `${arena} at ${at.toFixed(3)}: ${key} jumps`);
      for (const key of ["sky", "sun", "horizon", "zenith"] as const) {
        // (the sun's colour changes while it's out of sight)
        if (key === "sun" && now.power < 0.1) continue;
        assert.ok(Math.abs(luminance(now[key]) - luminance(before[key])) < 0.02, `${arena} at ${at.toFixed(3)}: ${key} jumps`);
      }
    }
  }
});

test("everyone can be seen at any hour, and the lamps are lit by the end", () => {
  for (const arena of ARENAS) {
    let lamps = 0;
    for (let at = 0; at <= 1.0001; at += 0.01) {
      const hour = hourAt(arena, at);
      const light = luminance(hour.sky) * hour.ambient + luminance(hour.sun) * hour.power * 0.5 + luminance(hour.back) * hour.backPower * 0.3;
      assert.ok(light > 0.72, `${arena} at ${at.toFixed(2)}: ${light.toFixed(2)} is too dark to play in`);
      assert.ok(hour.lamps >= lamps - 1e-9, `${arena} at ${at.toFixed(2)}: a lamp goes out`);
      lamps = hour.lamps;
    }
    assert.equal(lamps, 1, `${arena}: every lamp lit`);
  }
});
