import assert from "node:assert/strict";
import { test } from "node:test";
import { arrival, knock, lead, shotAt } from "../src/client/ui/rideCam";
import { BEAT, timesFor, type Leg } from "../src/client/ui/ridePlan";

const leg = (from: number, to: number, by: Leg["by"] = "dice", cut = false): Leg => ({
  from, to, steps: Math.abs(to - from), dir: to < from ? -1 : 1, salary: 0, by, cut,
});
const plan = (legs: Leg[], pace = 1, jail = false) => ({ legs, t: timesFor(legs, jail, pace) });
const turnMs = 150; // 9 degrees at 60 degrees a second

test("look ahead along the walk, easing in and out over one space each way", () => {
  for (const dir of [1, -1] as const) {
    assert.equal(lead(0, 6, dir), 0);
    assert.equal(lead(6, 6, dir), 0);
    assert.equal(lead(0.5, 1, dir), 0);
    for (const k of [1, 2, 3, 5]) assert.equal(lead(k, 6, dir), dir * 0.6);
    for (let i = 0; i < 100; i++) {
      const a = i / 100, b = (i + 1) / 100;
      assert.ok(dir * lead(a, 6, dir) < dir * lead(b, 6, dir));
      assert.ok(dir * lead(6 - a, 6, dir) < dir * lead(6 - b, 6, dir));
    }
  }
  // The framed point brakes to a stop without looking past the destination.
  assert.ok(Math.abs(5.999 + lead(5.999, 6, 1) - 6) < 1e-6);
});

test("only the last space and a half closes in and lowers the camera, half as much on TV", () => {
  const p = plan([leg(0, 6)]);
  assert.equal(arrival(4.5, 6), 0);
  assert.equal(arrival(5.25, 6), 0.5);
  assert.equal(arrival(0, 1), 0);
  assert.equal(arrival(1, 1), 1);
  for (const tv of [false, true]) {
    const at = (k: number) => shotAt(p, p.t.walk + k * p.t.legs[0].per, k, turnMs, tv);
    assert.equal(at(2).look, tv ? 2.3 : 2.6);
    let prev = at(0);
    for (let i = 1; i <= 60; i++) {
      const c = at(i / 10);
      if (i <= 45) assert.ok(c.zoom === 1 && c.lower === 0);
      else assert.ok(c.zoom > prev.zoom && c.lower > prev.lower);
      prev = c;
    }
    assert.equal(prev.zoom, tv ? 1.03 : 1.06);
    assert.equal(prev.lower, tv ? 1.5 : 3);
    assert.equal(prev.look, 6);
    assert.equal(prev.turn, 6);
    assert.deepEqual(shotAt(p, p.t.ready, 6, turnMs, tv), prev);
  }
});

test("the stamp knocks the picture down once and back in 160 ms", () => {
  const p = plan([leg(0, 6)]);
  for (const ms of [-1, 0, 160, 350]) assert.equal(knock(ms), 0);
  for (let ms = 1; ms <= 160; ms++) {
    assert.ok(knock(ms) >= 0 && knock(ms) <= 3);
    assert.ok(ms <= 80 ? knock(ms) > knock(ms - 1) : knock(ms) < knock(ms - 1));
  }
  assert.equal(shotAt(p, p.t.land + 80, 6, turnMs, false).down, 3);
  assert.equal(shotAt(p, p.t.land + 80, 6, turnMs, true).down, 1.5);
  // (its deepest is the moment the stamp touches the page: the thump and the buzz are booked for it too)
  assert.equal(BEAT.touch, 80);
  assert.ok(BEAT.touch + 120 < BEAT.stamp, "down, held 120 ms, and time left to lift");
});

test("the table stays within 60 degrees a second even when the camera needs to pan ahead", () => {
  for (const pace of [1, 0.85, 0.7]) {
    for (let n = 1; n <= 13; n++) {
      const p = plan([leg(0, n)], pace);
      const per = p.t.legs[0].per;
      let last = 0;
      for (let i = 1; i <= n * 100; i++) {
        const k = i / 100;
        const { turn, look } = shotAt(p, p.t.walk + k * per, k, turnMs, false);
        assert.ok(turn >= last && (turn - last) * 9 <= 60 * per / 100000 + 1e-10);
        assert.ok(turn <= look && look <= n);
        last = turn;
      }
      assert.equal(last, n);
    }
  }
});

test("pause on the card, follow a reverse walk, and hold the stamped space behind the gate", () => {
  const p = plan([leg(0, 7), leg(7, 4, "card")], 1, true);
  const at = p.t.legs[1].at;
  assert.deepEqual(shotAt(p, at - 1, 7, turnMs, false), { look: 7, turn: 7, zoom: 1, lower: 0, down: 0 });
  const back = shotAt(p, at + BEAT.cardStep, 6, turnMs, false);
  assert.equal(back.look, 5.4);
  assert.ok(back.turn < 6 && back.turn > 5.4, "the table turns ahead of it as far as it can in time");
  assert.deepEqual(shotAt(p, p.t.ready, 10, turnMs, false), shotAt(p, p.t.land, 4, turnMs, false));
});

test("a far card changes pose under its fade without leading a walk", () => {
  const p = plan([leg(0, 7), leg(7, 24, "card", true)]);
  const mid = p.t.legs[1].at + p.t.legs[1].cut! / 2;
  assert.deepEqual(shotAt(p, mid - 1, 7, turnMs, false), { look: 7, turn: 7, zoom: 1, lower: 0, down: 0 });
  assert.deepEqual(shotAt(p, mid, 24, turnMs, false), { look: 24, turn: 24, zoom: 1.06, lower: 3, down: 0 });
});
