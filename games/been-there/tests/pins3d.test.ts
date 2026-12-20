// The 3D board's pins (world3d/pins.ts): one stands in every place a team owns, comes down when the
// place is bought, is pulled when it changes hands, and lies flat while it's mortgaged.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { Pins, headGlow, type OwnerIn } from "../src/client/world3d/pins";
import { Sparks } from "../src/client/world3d/sparks";

const place = (at: number, color: string, down = false): OwnerIn => ({ at, x: 400 * Math.cos(at), y: 400 * Math.sin(at), angle: at, color, down });
/** A while passes (seconds), in frames. */
const pass = (pins: Pins, list: OwnerIn[], s: number) => {
  for (let t = 0; t < s; t += 1 / 30) pins.update(list, 1 / 30);
};

test("a board already owned shows its pins standing at once (a mortgaged place's lying flat); what's bought while watching comes down", () => {
  const pins = new Pins();
  const a = [place(1, "#4a6683"), place(3, "#8a4fc4", true)];
  pins.update(a, 0);
  assert.deepEqual(pins.debug(), [
    { at: 1, color: "#4a6683", standing: true, flat: false },
    { at: 3, color: "#8a4fc4", standing: true, flat: true },
  ]);
  assert.equal(pins.busy, false);
  // A place bought: its pin is on its way down, then stands.
  const b = [...a, place(6, "#178a7a")];
  pins.update(b, 1 / 30);
  assert.deepEqual(pins.debug()[2], { at: 6, color: "#178a7a", standing: false, flat: false });
  assert.equal(pins.busy, true);
  pass(pins, b, 0.6);
  assert.deepEqual(pins.debug()[2], { at: 6, color: "#178a7a", standing: true, flat: false });
  assert.equal(pins.busy, false);
});

test("a place that changes hands has its pin pulled and the new owner's put in; one sold back to the bank just loses its pin", () => {
  const pins = new Pins();
  pins.update([place(1, "#4a6683"), place(3, "#8a4fc4")], 0);
  const traded = [place(1, "#c23a5e"), place(3, "#8a4fc4")];
  pins.update(traded, 1 / 30);
  // (the old one is on its way out, not counted; the new one on its way in)
  assert.deepEqual(pins.debug().find((p) => p.at === 1), { at: 1, color: "#c23a5e", standing: false, flat: false });
  pass(pins, traded, 0.8);
  assert.deepEqual(
    pins.debug().sort((x, y) => x.at - y.at),
    [
      { at: 1, color: "#c23a5e", standing: true, flat: false },
      { at: 3, color: "#8a4fc4", standing: true, flat: false },
    ],
  );
  assert.equal(pins.busy, false);
  pass(pins, [place(3, "#8a4fc4")], 0.5);
  assert.deepEqual(pins.debug(), [{ at: 3, color: "#8a4fc4", standing: true, flat: false }]);
});

test("a mortgaged place's pin lies down, and stands again when the mortgage is lifted", () => {
  const pins = new Pins();
  pins.update([place(8, "#178a7a")], 0);
  pass(pins, [place(8, "#178a7a", true)], 0.2);
  assert.equal(pins.debug()[0].flat, false);
  assert.equal(pins.busy, true);
  pass(pins, [place(8, "#178a7a", true)], 0.4);
  assert.equal(pins.debug()[0].flat, true);
  assert.equal(pins.busy, false);
  pass(pins, [place(8, "#178a7a")], 0.6);
  assert.deepEqual(pins.debug(), [{ at: 8, color: "#178a7a", standing: true, flat: false }]);
});

test("a pin put in while watching strikes the board once, as it gets there (sparks fly off it); pins found standing don't, nor a pin pulled or laid flat", () => {
  const pins = new Pins();
  const a = [place(1, "#4a6683"), place(3, "#8a4fc4", true)];
  pins.update(a, 0);
  pass(pins, a, 1);
  assert.equal(pins.hits.length, 0, "found standing: nothing struck");
  // A place bought: it strikes once, part of the way down its fall, at its own place, in its colour.
  const b = [...a, place(6, "#178a7a")];
  pins.update(b, 1 / 30);
  pass(pins, b, 0.15);
  assert.equal(pins.hits.length, 0, "still in the air");
  pass(pins, b, 1);
  assert.equal(pins.hits.length, 1);
  assert.ok(Math.abs(pins.hits[0].x - 400 * Math.cos(6)) < 1e-9 && Math.abs(pins.hits[0].y - 400 * Math.sin(6)) < 1e-9);
  assert.equal(`#${pins.hits[0].color.getHexString()}`, "#178a7a");
  // Mortgaged, lifted, then handed to another team: only the new owner's pin strikes.
  pins.hits.length = 0;
  const c = [a[0], a[1], place(6, "#178a7a", true)];
  pass(pins, c, 1);
  pass(pins, b, 1);
  assert.equal(pins.hits.length, 0);
  const d = [a[0], a[1], place(6, "#c8102e")];
  pass(pins, d, 1.2);
  assert.equal(pins.hits.length, 1);
  assert.equal(`#${pins.hits[0].color.getHexString()}`, "#c8102e");
  pins.hits.length = 0;
  pass(pins, [a[0], a[1]], 1);
  assert.equal(pins.hits.length, 0, "sold back: pulled, nothing struck");
});

test("pins standing still aren't sent to the graphics card again: only while one moves, and once when who owns what changes", () => {
  const pins = new Pins();
  const a = [place(1, "#4a6683"), place(3, "#8a4fc4", true)];
  pins.update(a, 0);
  assert.equal(pins.sent, 1);
  pass(pins, a, 2);
  assert.equal(pins.sent, 1);
  // bought: sent every frame while its pin comes down, then no more
  const b = [...a, place(6, "#178a7a")];
  pass(pins, b, 1);
  const down = pins.sent;
  assert.ok(down > 5 && down < 30, `${down}`);
  assert.equal(pins.busy, false);
  pass(pins, b, 2);
  assert.equal(pins.sent, down);
  assert.deepEqual(pins.debug()[2], { at: 6, color: "#178a7a", standing: true, flat: false });
  // mortgaged, lifted, sold: each sets them moving again, and they come to rest
  for (const next of [[a[0]!, a[1]!, place(6, "#178a7a", true)], b, a, []]) {
    const before = pins.sent;
    pass(pins, next, 3);
    assert.ok(pins.sent > before, "sent again");
    const rest: number = pins.sent;
    pass(pins, next, 1);
    assert.equal(pins.sent, rest);
    assert.equal(pins.debug().length, next.length);
  }
});

test("a spark is thrown, slows in the air and falls: up at first, never faster, down in the end", () => {
  const from = new Vector3(10, 30, -20);
  const vel = new Vector3(120, 400, -60);
  const p = new Vector3();
  const was = new Vector3().copy(from);
  let top = 0;
  let step = Infinity;
  for (let t = 0.02; t <= 2; t += 0.02) {
    Sparks.at(from, vel, t, p);
    top = Math.max(top, p.y);
    // (across the board it only ever slows)
    const across = Math.hypot(p.x - was.x, p.z - was.z);
    assert.ok(across <= step + 1e-9, `faster across at ${t.toFixed(2)} s`);
    step = across;
    was.copy(p);
  }
  assert.ok(top > 80 && top < 200, `how high: ${top.toFixed(0)}`);
  assert.ok(p.y < 0, "down through the board's level by two seconds");
  // (the air has all but stopped it across: it never gets further than its throw allows)
  assert.ok(Math.hypot(p.x - from.x, p.z - from.z) < Math.hypot(vel.x, vel.z) / 2.4 + 1e-6);
  assert.ok(Sparks.at(from, vel, 0, p).distanceTo(from) < 1e-9);
});

test("at night a pin's head glows with a third of its owner's colour; by day not at all, and a mortgaged pin, lying flat, never", () => {
  const pins = new Pins();
  const list = [place(1, "#4a6683"), place(3, "#8a4fc4", true)];
  pins.update(list, 0);
  assert.deepEqual(pins.glows(), [0, 0], "by day");
  const sent = pins.sent;
  pins.night(1);
  assert.deepEqual(pins.glows(), [1 / 3, 0]);
  pins.night(0.6);
  assert.ok(Math.abs(pins.glows()[0] - 0.2) < 1e-9);
  pass(pins, list, 1);
  assert.equal(pins.sent, sent, "the night is one number: no pin is sent again for it");
  // Paid off at night: the pin stands up again and its glow comes back with it.
  const back = [list[0], place(3, "#8a4fc4")];
  pins.night(1);
  pass(pins, back, 1);
  assert.deepEqual(pins.glows(), [1 / 3, 1 / 3]);
  assert.equal(headGlow(1, 0.5), 1 / 6);
});
