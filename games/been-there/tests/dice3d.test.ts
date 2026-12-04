// The 3D board's dice (world3d/dice.ts): thrown from the viewer's side, they come to rest on the roll,
// beside the team that threw, clear of everyone's tokens, and never go through the board.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Matrix4, Quaternion, Vector3 } from "three";
import { DIE, HITS, dieAt, layThrow } from "../src/client/world3d/dice";

const RAD = Math.PI / 180;
const HALF = DIE / 2;
/** Each value's own side of the die (opposite sides add up to 7). */
const FACES: Record<number, [number, number, number]> = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [1, 0, 0], 5: [-1, 0, 0], 3: [0, 0, 1], 4: [0, 0, -1] };
/** Where tokens stand: on a space's ring, a second row inside it, a third. */
const spot = (deg: number, r = 294) => ({ x: Math.cos(deg * RAD) * r, y: Math.sin(deg * RAD) * r });
/** How far the die's lowest corner is under its middle, as it's turned. */
const reach = (q: Quaternion) => {
  const e = new Matrix4().makeRotationFromQuaternion(q).elements;
  return HALF * (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9]));
};
const LONG = 2000;

test("every throw comes to rest flat on the board with its roll up", () => {
  const pos = new Vector3();
  const quat = new Quaternion();
  let key = 1;
  for (let a = 1; a <= 6; a++)
    for (let b = 1; b <= 6; b++) {
      const lay = layThrow(key++, [a, b], spot(90), [spot(90)], 0.3);
      assert.equal(lay.length, 2);
      [a, b].forEach((v, i) => {
        dieAt(lay[i], LONG, pos, quat);
        const up = new Vector3(...FACES[v]).applyQuaternion(quat);
        assert.ok(up.y > 0.999999, `${a}+${b}: die ${i} shows ${v}`);
        assert.ok(Math.abs(pos.y - HALF) < 1e-6, "lying on the board");
        assert.ok(pos.distanceTo(lay[i].to) < 1e-6, "where it was thrown to");
      });
    }
  // (one die: jet lag's)
  const one = layThrow(77, [3], spot(200), [spot(200)], 1);
  assert.equal(one.length, 1);
  dieAt(one[0], LONG, pos, quat);
  assert.ok(new Vector3(...FACES[3]).applyQuaternion(quat).y > 0.999999);
});

test("in the air it never goes through the board, touches it at each hit, and nothing jumps", () => {
  const pos = new Vector3();
  const quat = new Quaternion();
  const was = new Vector3();
  const wasQ = new Quaternion();
  for (let key = 1; key <= 40; key++) {
    const lay = layThrow(key, [1 + (key % 6), 1 + ((key * 5) % 6)], spot(key * 37), [spot(key * 37), spot(key * 37 + 60)], key * 0.7);
    lay.forEach((th) => {
      let highest = 0;
      for (let ms = 0; ms <= 1000; ms += 4) {
        dieAt(th, ms, pos, quat);
        const under = pos.y - reach(quat);
        assert.ok(under > -1e-6, `through the board at ${ms} ms`);
        highest = Math.max(highest, pos.y);
        if (ms) {
          assert.ok(pos.distanceTo(was) < 22, `it jumped at ${ms} ms (${pos.distanceTo(was).toFixed(1)})`);
          assert.ok(quat.angleTo(wasQ) < 0.2, `it flipped at ${ms} ms`);
        }
        was.copy(pos);
        wasQ.copy(quat);
      }
      // (up and over from the hand, not dropped: higher than it was let go; then down on the board)
      assert.ok(highest > th.from.y + 20 && highest < 520, `how high: ${highest.toFixed(0)}`);
      for (const hit of HITS) {
        dieAt(th, hit + th.later, pos, quat);
        assert.ok(Math.abs(pos.y - reach(quat)) < 1e-6, `on the board at its hit (${hit} ms)`);
      }
    });
  }
});

test("the dice come from the viewer's side and lie beside the thrower, on the board's inner band, clear of every token", () => {
  for (let key = 1; key <= 60; key++) {
    const yaw = key * 0.41;
    const at = key * 53;
    // (the thrower, two more on its space in the rows inside it, and others round the board)
    const tokens = [spot(at), spot(at, 236), spot(at, 191), spot(at + 16.4), spot(at + 180), spot(at - 49)];
    const lay = layThrow(key, [2, 5], tokens[0], tokens, yaw);
    const toViewer = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    for (const th of lay) {
      const r = Math.hypot(th.to.x, th.to.z);
      assert.ok(r - HALF > 196 && r + HALF < 268, `on the band: ${r.toFixed(0)}`);
      for (const t of tokens) assert.ok(Math.hypot(th.to.x - t.x, th.to.z - t.y) >= 60, `clear of the tokens (key ${key})`);
      // (beside the thrower: within a quarter of the way round)
      const away = Math.abs(((((Math.atan2(th.to.z, th.to.x) / RAD - at) % 360) + 540) % 360) - 180);
      assert.ok(away < 80, `beside the thrower: ${away.toFixed(0)}°`);
      assert.ok(th.from.clone().sub(th.to).setY(0).normalize().dot(toViewer) > 0.9, "from the viewer's side");
      assert.ok(th.from.y > 150);
    }
    // (the two lie side by side, not on each other)
    assert.ok(lay[0].to.distanceTo(lay[1].to) > DIE + 4);
  }
});

test("a throw is the same on every screen: the same key lays the same throw, another key another", () => {
  const a = layThrow(4242, [6, 6], spot(10), [spot(10)], 0.5);
  const b = layThrow(4242, [6, 6], spot(10), [spot(10)], 0.5);
  const c = layThrow(4243, [6, 6], spot(10), [spot(10)], 0.5);
  a.forEach((th, i) => {
    assert.ok(th.from.equals(b[i].from) && th.to.equals(b[i].to) && th.axis.equals(b[i].axis) && th.rest.equals(b[i].rest));
    assert.ok(!th.axis.equals(c[i].axis));
  });
});
