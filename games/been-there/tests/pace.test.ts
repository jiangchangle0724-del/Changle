// When the 3D layer draws a frame, and when it draws the shadow map again (world3d/pace.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { CALM, REST_GAP, SHADOW_REST, drawDue, shadowDue } from "../src/client/world3d/pace";

/** Frames drawn in a second at rest, the screen calling `hz` times a second. */
function restRate(hz: number) {
  const tick = 1000 / hz;
  let last = 0;
  let drawn = 0;
  for (let now = tick; now <= 1000 + 1e-6; now += tick) {
    if (drawDue(CALM + 1, now - last)) {
      drawn++;
      last = now;
    }
  }
  return drawn;
}

test("有东西在动每一帧都画；只剩呼吸的时候一秒画三十帧左右，不管屏幕一秒刷多少次", () => {
  for (let calm = 0; calm <= CALM; calm++) assert.equal(drawDue(calm, 1), true);
  assert.equal(restRate(60), 30);
  assert.equal(restRate(120), 30);
  assert.equal(restRate(90), 30);
  // (a phone saving its battery calls 30 times a second: every one drawn, not every other, which was 15)
  assert.equal(restRate(30), 30);
  // (on the other screens there are: never under 24 a second, never over 36)
  for (const hz of [50, 75, 100, 144, 165, 240]) assert.ok(restRate(hz) >= 24 && restRate(hz) <= 36, `${hz}: ${restRate(hz)}`);
  assert.ok(REST_GAP > 1000 / 60 + 4 && REST_GAP < 1000 / 30 - 4);
});

test("有东西在动（或者刚动过）每一帧都重画影子；只剩呼吸的时候四帧画一次", () => {
  for (let calm = 0; calm <= CALM; calm++) for (let age = 0; age < 6; age++) assert.equal(shadowDue(calm, age), true, `calm ${calm}, age ${age}`);
  // at rest: one frame in SHADOW_REST
  let age = 0;
  let drawn = 0;
  const frames = 40;
  for (let i = 0; i < frames; i++) {
    if (shadowDue(CALM + 1 + i, age)) {
      drawn++;
      age = 0;
    } else age++;
  }
  assert.equal(drawn, frames / SHADOW_REST);
  // (never left longer than that)
  assert.equal(shadowDue(CALM + 100, SHADOW_REST - 1), true);
  assert.equal(shadowDue(CALM + 100, SHADOW_REST - 2), false);
});
