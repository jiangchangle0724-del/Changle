// Money on the 3D board (world3d/coins.ts): a payment crosses the table as coins, from the payer's
// chest to the receiver's, one after another, each on its own arc.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { AIR_S, Coins, GAP_S, MOST, SPREAD, coinAt, coinsFor, lasts, type End } from "../src/client/world3d/coins";

const at = (x: number, y: number, z: number): End => (out) => out.set(x, y, z);
/** A while passes (seconds), in frames. */
const pass = (coins: Coins, s: number) => {
  for (let t = 0; t < s - 1e-9; t += 1 / 60) coins.update(1 / 60);
};

test("four coins for a small payment, two more for every $150, twelve at most", () => {
  assert.equal(coinsFor(0), 4);
  assert.equal(coinsFor(50), 4);
  assert.equal(coinsFor(149), 4);
  assert.equal(coinsFor(150), 6);
  assert.equal(coinsFor(450), 10);
  assert.equal(coinsFor(600), 12);
  assert.equal(coinsFor(5000), 12);
  for (let a = 0; a < 2000; a += 50) assert.equal(coinsFor(a) % 2, 0);
});

test("a coin leaves the payer's chest, is highest half way and lands at the receiver's; each bows to its own side, within bounds", () => {
  const from = new Vector3(-200, 80, 100);
  const to = new Vector3(240, 90, -60);
  const out = new Vector3();
  const top = 70;
  assert.equal(coinAt(2, 2 * GAP_S - 0.01, from, to, top, 7, out), null, "not before its turn");
  assert.ok(coinAt(2, 2 * GAP_S, from, to, top, 7, out)!.distanceTo(from) < 1e-6, "it starts at the payer");
  assert.ok(coinAt(2, 2 * GAP_S + AIR_S - 1e-6, from, to, top, 7, out)!.distanceTo(to) < 0.01, "it ends at the receiver");
  assert.equal(coinAt(2, 2 * GAP_S + AIR_S, from, to, top, 7, out), null, "and is gone once it lands");
  // The highest point is half way: the higher end's height and `top` over it.
  let peak = -Infinity;
  let when = 0;
  for (let u = 0; u < 1; u += 0.01) {
    const y = coinAt(0, u * AIR_S, from, to, top, 7, out)!.y;
    if (y > peak) [peak, when] = [y, u];
  }
  assert.ok(Math.abs(when - 0.5) < 0.03, `highest at ${when}`);
  assert.ok(Math.abs(peak - (90 + top)) < 0.5, `as high as ${peak}`);
  // To a side of the straight line by no more than the spread, and not all the same.
  const line = to.clone().sub(from).setY(0).normalize();
  const sides = Array.from({ length: 12 }, (_, k) => {
    const p = coinAt(k, k * GAP_S + AIR_S / 2, from, to, top, 7, out)!.clone().sub(from).setY(0);
    return p.x * -line.z + p.z * line.x;
  });
  for (const s of sides) assert.ok(Math.abs(s) <= SPREAD + 1e-6, `side ${s}`);
  assert.ok(Math.max(...sides) - Math.min(...sides) > SPREAD * 0.8, "they don't fly in a file");
});

test("a payment: coins in the air one after another, all landed when its time is up, the last one said so; nothing is sent while none flies", () => {
  const coins = new Coins();
  assert.equal(coins.mesh.count, 0);
  pass(coins, 1);
  assert.equal(coins.sent, 0, "none flying: nothing sent");
  const lands: boolean[] = [];
  assert.equal(coins.pay(at(0, 80, 0), at(300, 80, 0), 6, 60, 1, (last) => lands.push(last)), 6);
  coins.update(0.01);
  assert.equal(coins.flying, 1, "the first has left");
  coins.update(GAP_S * 2.5);
  assert.equal(coins.flying, 3, "one after another");
  pass(coins, lasts(6));
  assert.equal(coins.flying, 0);
  assert.deepEqual(lands, [false, false, false, false, false, true]);
  assert.equal(coins.landed, 6);
  const sent = coins.sent;
  pass(coins, 2);
  assert.equal(coins.sent, sent, "all landed: nothing sent again");
  assert.equal(coins.mesh.castShadow, false);
});

test("two payments one after another each have their own coins; more than the pool holds are never thrown", () => {
  const coins = new Coins();
  const a: boolean[] = [];
  const b: boolean[] = [];
  coins.pay(at(0, 80, 0), at(300, 80, 0), 4, 60, 1, (last) => a.push(last));
  coins.update(0.2);
  coins.pay(at(300, 80, 0), at(0, 80, 300), 6, 60, 2, (last) => b.push(last));
  coins.update(0.2);
  assert.equal(coins.out, 10);
  pass(coins, 2);
  assert.deepEqual([a.length, b.length], [4, 6]);
  assert.deepEqual([a[3], b[5]], [true, true]);
  // The pool: forty-eight in all, however many are asked for.
  let got = 0;
  for (let i = 0; i < 6; i++) got += coins.pay(at(0, 80, 0), at(300, 80, 0), 12, 60, i);
  assert.equal(got, MOST);
  assert.equal(coins.pay(at(0, 80, 0), at(300, 80, 0), 12, 60, 9), 0, "none left: none thrown");
  pass(coins, 0.5);
  assert.ok(coins.flying <= MOST);
  assert.equal(coins.mesh.instanceMatrix.count, MOST, "the pool never grows");
  pass(coins, 3);
  assert.equal(coins.out, 0);
  assert.equal(coins.pay(at(0, 80, 0), at(300, 80, 0), 12, 60, 10), 12, "landed coins are free again");
});
