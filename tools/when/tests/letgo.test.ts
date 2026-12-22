// The speed a sheet or the table goes on at when the finger lifts.
import assert from "node:assert/strict";
import test from "node:test";
import { letGo, traced, type Trace } from "../src/client/letgo";

/** A finger that moves `per` a frame for `frames` frames of 16 ms, from 0. */
const moving = (per: number, frames: number): Trace => Array.from({ length: frames }).reduce<Trace>((at, _, i) => traced(at, (i + 1) * 16, (i + 1) * per), [[0, 0]]);

test("a flick goes on at the speed it had", () => {
  assert.equal(letGo(moving(16, 5), 5 * 16 + 4), 1);
  assert.equal(letGo(moving(-8, 5), 5 * 16), -0.5);
});

test("only the last moment counts: slow at first, then a flick", () => {
  let at = moving(1, 40);
  for (let i = 1; i <= 6; i++) at = traced(at, 640 + i * 16, 40 + i * 32);
  assert.ok(letGo(at, 640 + 96) > 1.5);
  assert.ok(at.length < 8, "and what's old is let go of");
});

test("held still before it's let go: no speed at all, however fast it came", () => {
  assert.equal(letGo(moving(40, 10), 10 * 16 + 120), 0);
  // or nearly still: a last twitch alone doesn't count as a flick
  assert.equal(letGo(traced(moving(40, 10), 400, 401), 402), 0);
});

test("a tap, or two reports at once, has no speed", () => {
  assert.equal(letGo([[0, 0]], 3), 0);
  assert.equal(letGo([[0, 0], [2, 30]], 4), 0);
});
