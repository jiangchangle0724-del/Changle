// The board at night (world3d/night.ts): forty street lamps on the lines between the spaces, unlit by
// day, lit one after another round the ring as the room's lamp comes on, and put out the same way.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Scene, type BufferAttribute } from "three";
import { LAMPS, LAMP_R, Lamps, OFF, ON, WAVE_S, Wave, lampAt, litAt } from "../src/client/world3d/night";
import { angleOf, xy } from "../src/client/art/RoundBoard";

/** A while passes (seconds), in frames; what the lamps were sent meanwhile. */
const pass = (w: Wave, lamp: number, s: number) => {
  const before = w.sent;
  for (let t = 0; t < s - 1e-9; t += 1 / 60) w.step(lamp, 1 / 60);
  return w.sent - before;
};
/** Which lamps are on at all, in order. */
const on = (w: Wave) => Array.from({ length: LAMPS }, (_, i) => i).filter((i) => litAt(i, w.on, w.out) > 0);

test("forty lamps stand on the lines between the spaces, inside the spaces' inner edge and outside the travelers' ring", () => {
  assert.equal(LAMPS, 40);
  for (let i = 0; i < LAMPS; i++) {
    const { x, y } = lampAt(i);
    const [bx, by] = xy((angleOf(i) + angleOf(i + 1)) / 2, LAMP_R);
    assert.ok(Math.hypot(x - bx, y - by) < 1e-6, `lamp ${i} is half way between spaces ${i} and ${i + 1}`);
    assert.ok(Math.abs(Math.hypot(x, y) - LAMP_R) < 1e-6);
  }
  assert.ok(LAMP_R < 342 && LAMP_R > 294 + 30, "clear of the spaces and of the travelers");
});

test("by day none is lit and nothing is sent; at dusk they light in order round the ring, all of them within two seconds; then nothing is sent again", () => {
  const w = new Wave();
  w.step(0, 0);
  assert.equal(w.count, 0);
  assert.equal(pass(w, 0, 5), 0, "a day: nothing sent");
  assert.equal(pass(w, ON - 0.01, 1), 0, "the room's lamp barely on: not yet");
  // The wave: always the first so many lamps, never one ahead of its turn.
  let most = 0;
  for (let t = 0; t < WAVE_S; t += 1 / 60) {
    w.step(ON, 1 / 60);
    const lit = on(w);
    assert.deepEqual(lit, lit.map((_, k) => k), "lit from the Departure space onward, none skipped");
    assert.ok(lit.length >= most, "none goes out again");
    most = lit.length;
    if (t < WAVE_S / 2 - 0.1) assert.ok(w.count < LAMPS / 2, "half way through, less than half are fully on");
  }
  assert.equal(w.count, LAMPS, "the whole ring in two seconds");
  assert.equal(pass(w, 1, 10), 0, "a night: nothing sent");
});

test("in the morning they go out the same way, the Departure space's first; a dusk that wavers doesn't flicker them", () => {
  const w = new Wave();
  w.step(1, 0);
  assert.equal(w.count, LAMPS, "a game joined at night finds them on");
  assert.equal(pass(w, (ON + OFF) / 2, 3), 0, "between the two marks nothing changes");
  assert.equal(w.count, LAMPS);
  w.step(OFF, 0.5);
  const left = on(w);
  assert.ok(left.length < LAMPS && left.length > 0);
  assert.equal(left[left.length - 1], LAMPS - 1, "the last ones round are still on");
  assert.equal(left[0], LAMPS - left.length, "and the first ones have gone out");
  pass(w, 0, WAVE_S);
  assert.equal(w.count, 0);
  assert.deepEqual(on(w), []);
  assert.equal(pass(w, 0, 5), 0);
  // Back on before the last has gone out: from the dark again, in order.
  pass(w, 1, WAVE_S);
  w.step(0, 0.3);
  w.step(1, 0.1);
  assert.deepEqual(on(w), on(w).map((_, k) => k));
  pass(w, 1, WAVE_S);
  assert.equal(w.count, LAMPS);
});

test("the lamps are two draws of forty; by day the pools aren't drawn; nothing is uploaded after they are made", () => {
  const scene = new Scene();
  const lamps = new Lamps(scene);
  assert.equal(scene.children.length, 2);
  assert.equal(lamps.posts.count, LAMPS);
  assert.equal(lamps.pools.count, LAMPS);
  assert.equal(lamps.posts.castShadow, false);
  lamps.update(0, 0);
  const versions = () => [lamps.posts.instanceMatrix, lamps.pools.instanceMatrix, lamps.posts.geometry.attributes.order as BufferAttribute, lamps.pools.geometry.attributes.order as BufferAttribute].map((a) => a.version);
  const made = versions();
  assert.equal(lamps.pools.visible, false);
  for (let t = 0; t < 3; t += 1 / 30) lamps.update(1, 1 / 30);
  assert.equal(lamps.pools.visible, true);
  assert.equal(lamps.wave.count, LAMPS);
  const sent = lamps.sent;
  for (let t = 0; t < 3; t += 1 / 30) lamps.update(1, 1 / 30);
  assert.equal(lamps.sent, sent, "a night at rest sends nothing");
  for (let t = 0; t < 3; t += 1 / 30) lamps.update(0, 1 / 30);
  assert.equal(lamps.pools.visible, false);
  assert.deepEqual(versions(), made, "no buffer was written again: the waves are two numbers");
});
