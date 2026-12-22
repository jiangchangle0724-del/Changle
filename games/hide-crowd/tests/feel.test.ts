// The camera's shake (src/client/ui/shake.ts): a blow adds to it and it always ends on its own; a light
// blow barely moves the camera and a heavy one punches; two blows add up but never past the most;
// with reduced motion there is none. And the hands' side of it: the stick's walking pace, the crowd's
// orders on a phone (how you did), and which of the four spots you're standing at.
import assert from "node:assert/strict";
import test from "node:test";
import { ARENA, DRILL_GO_MS, NPC_SPEED, PLAYER_SPEED, STALLS } from "../src/engine";
import { push, STROLL } from "../src/client/ui/Controls";
import { addStep, verdictOf, type Steps } from "../src/client/ui/Order";
import { besideSpot } from "../src/client/ui/Play";
import { Shake, SHAKE_REACH, SHAKE_ROLL, TRAUMA, TRAUMA_DRAIN } from "../src/client/ui/shake";

const FRAME = 1000 / 60;
/** how far the camera goes over the shake's life, and how long it lasts (ms) */
function life(amount: number) {
  const shake = new Shake();
  shake.add(amount);
  let most = 0;
  let ms = 0;
  while (shake.left > 0 && ms < 5_000) {
    const jolt = shake.step(FRAME, false);
    most = Math.max(most, Math.abs(jolt.x), Math.abs(jolt.y));
    assert.ok(Math.abs(jolt.x) <= SHAKE_REACH && Math.abs(jolt.y) <= SHAKE_REACH && Math.abs(jolt.roll) <= SHAKE_ROLL);
    ms += FRAME;
  }
  return { most, ms, after: shake.step(FRAME, false) };
}

test("a blow shakes the camera, and the shake always ends on its own", () => {
  const tag = life(TRAUMA.tag);
  assert.ok(tag.most > 0.1, `a tag shakes (${tag.most.toFixed(3)})`);
  assert.ok(tag.ms <= (TRAUMA.tag / TRAUMA_DRAIN) * 1000 + FRAME, `over in ${tag.ms.toFixed(0)} ms`);
  assert.deepEqual(tag.after, { x: 0, y: 0, roll: 0 });
});

test("a light blow barely moves the camera, a heavy one punches", () => {
  const swing = life(TRAUMA.swing);
  const tag = life(TRAUMA.tag);
  assert.ok(tag.most > swing.most * 4, `${tag.most.toFixed(3)} against ${swing.most.toFixed(3)}`);
  assert.equal(life(TRAUMA.hide).most, 0, "blending in shakes nothing");
});

test("two blows close together add up, but never past the most there is", () => {
  const shake = new Shake();
  shake.add(TRAUMA.tag);
  shake.step(30, false);
  shake.add(TRAUMA.bang);
  assert.equal(shake.left, 1);
});

test("with reduced motion there is no shake", () => {
  const shake = new Shake();
  shake.add(TRAUMA.tag);
  assert.deepEqual(shake.step(FRAME, true), { x: 0, y: 0, roll: 0 });
  assert.equal(shake.left, 0);
});

test("the stick holds the crowd's pace all through its middle, and runs only at its rim", () => {
  assert.equal(push(0.05), 0, "a thumb at rest");
  for (const out of [0.42, 0.5, 0.6, 0.7, 0.8]) assert.equal(push(out), STROLL, `${out} strolls`);
  assert.ok(Math.abs(STROLL * PLAYER_SPEED - NPC_SPEED) < 0.4, "a stroll is the passers-by's pace");
  assert.equal(push(1), 1);
  let last = 0;
  for (let out = 0; out <= 1; out += 0.01) {
    assert.ok(push(out) >= last - 1e-9, "never slower for pushing further");
    last = push(out);
  }
});

test("after a moment, your phone says how you did", () => {
  const steps = (kind: Steps["kind"]): Steps => ({ kind, frames: 0, out: 0, punched: false, down: false });
  const still = { p: "idle", vx: 0, vy: 0 };
  const walking = { p: "walk", vx: 6, vy: 0 };
  const play = (kind: Steps["kind"], me: (into: number) => { p: string; vx: number; vy: number }, drift = 0, lasts = 3_000) => {
    let now = steps(kind);
    for (let into = 0; into < lasts; into += 50) now = addStep(now, into, me(into), drift);
    return verdictOf(now);
  };
  assert.equal(play("horn", (into) => (into < 900 ? walking : still)), "instep", "a second to stop is no fault");
  assert.equal(play("horn", () => walking), "moved");
  assert.equal(play("blackout", () => ({ p: "idle", vx: 3, vy: 0 }), 3), "instep", "carried by the walkway is standing still");
  assert.equal(play("dance", () => ({ p: "dance", vx: 0, vy: 0 })), "instep");
  assert.equal(play("dance", () => walking), "nodance");
  assert.equal(play("drill", (into) => (into >= DRILL_GO_MS && into < DRILL_GO_MS + 200 ? { p: "punch", vx: 0, vy: 0 } : still), 0, DRILL_GO_MS + 900), "instep");
  assert.equal(play("drill", () => still, 0, DRILL_GO_MS + 900), "nopunch");
  assert.equal(play("horn", (into) => (into > 1_500 ? { p: "stunned", vx: 0, vy: 0 } : still)), null, "knocked down: nothing to say");
  assert.equal(play("bike", () => walking), null, "nobody stands still for the bike");
});

test("the four spots show on a phone only while you're at one of them", () => {
  assert.equal(besideSpot({ x: STALLS[2], y: ARENA.marginY + 1 }), 2);
  assert.equal(besideSpot({ x: STALLS[2], y: ARENA.height - ARENA.marginY }), -1, "at the front of the floor");
  assert.equal(besideSpot({ x: (STALLS[1] + STALLS[2]) / 2, y: ARENA.marginY + 1 }), -1, "between two");
});
