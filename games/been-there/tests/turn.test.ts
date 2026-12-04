// The turn toward an angle that the table and a move's camera make (src/client/art/turn.ts): it comes
// to rest on its goal however far apart the frames come, in the same time, and never goes past it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { turnStep } from "../src/client/art/turn";

const MAX = 60;
const ACCEL = 300;

/** A turn of `delta` degrees with frames `frame` seconds apart: how long it took (null: never, in a
 * minute), the furthest it went past its goal, and the fastest it turned. */
function turn(delta: number, frame: number) {
  const s = { at: 0, vel: 0 };
  let past = 0;
  let fastest = 0;
  for (let t = frame; t < 60; t += frame) {
    const done = turnStep(s, delta, frame, MAX, ACCEL);
    past = Math.max(past, Math.sign(delta) * (s.at - delta));
    fastest = Math.max(fastest, Math.abs(s.vel));
    if (done) return { took: t, past, fastest, at: s.at, vel: s.vel };
  }
  return { took: null, past, fastest, at: s.at, vel: s.vel };
}

test("the turn comes to rest on its goal, however far apart the frames come", () => {
  // (60 and 120 frames a second, a phone saving power at 30, a slow one at 20, 10 and 4)
  for (const frame of [1 / 120, 1 / 60, 1 / 30, 0.04, 0.05, 0.1, 0.25])
    for (const delta of [0.3, 5, 20, 47, 60, -0.3, -5, -33, -60]) {
      const r = turn(delta, frame);
      assert.notEqual(r.took, null, `a turn of ${delta} with a frame every ${frame.toFixed(3)} s comes to rest`);
      assert.equal(r.at, delta, "on its goal");
      assert.equal(r.vel, 0, "and still");
    }
});

test("it never goes past its goal by more than an eighth of a degree, nor faster than it may", () => {
  for (const frame of [1 / 120, 1 / 60, 1 / 30, 0.05, 0.1, 0.25])
    for (const delta of [5, 20, 60, -47]) {
      const r = turn(delta, frame);
      assert.ok(r.past < 0.13, `past its goal by ${r.past.toFixed(3)} (${delta}, ${frame.toFixed(3)} s)`);
      assert.ok(r.fastest <= MAX + 1e-9, `as fast as ${r.fastest.toFixed(1)} degrees a second`);
    }
});

test("a slow screen turns in the same time as a quick one, within a frame", () => {
  for (const delta of [20, 60]) {
    const quick = turn(delta, 1 / 60).took!;
    for (const frame of [1 / 30, 0.05, 0.1, 0.25]) {
      const slow = turn(delta, frame).took!;
      assert.ok(Math.abs(slow - quick) <= frame + 1e-9, `${delta} degrees: ${slow.toFixed(2)} s with a frame every ${frame.toFixed(2)} s, ${quick.toFixed(2)} s at sixty a second`);
    }
  }
});

test("a goal that moves on is followed: no step, no time", () => {
  const s = { at: 10, vel: 0 };
  assert.equal(turnStep(s, 12, 0, MAX, ACCEL), false);
  assert.deepEqual(s, { at: 10, vel: 0 });
  // (as a move's camera follows its token: the goal a little further on each frame)
  let goal = 10;
  for (let i = 0; i < 200; i++) {
    goal += 0.5;
    turnStep(s, goal, 0.05, MAX, ACCEL);
    assert.ok(s.at <= goal + 0.05, "never ahead of it");
  }
  assert.ok(goal - s.at < 2, `close behind it (${(goal - s.at).toFixed(2)} degrees)`);
});
