import assert from "node:assert/strict";
import test from "node:test";
import { Trail, glidePath, reach, rubber, springPath } from "../src/client/physics";

const settle = (p: ReturnType<typeof springPath>) => {
  for (let t = 0; t < 6000; t += 8) if (p(t).rest) return t;
  return Infinity;
};

test("a spring starts where the thing is, at the finger's speed, and ends exactly on its mark", () => {
  for (const damping of [1, 0.8]) {
    const p = springPath({ from: 120, to: 0, v: 1.4, damping });
    assert.equal(Math.round(p(0).x), 120);
    assert.ok(Math.abs(p(0).v - 1.4) < 1e-9);
    // no jump in speed at the start: the first millisecond still moves the finger's way
    assert.ok(p(1).x > 120);
    const end = settle(p);
    assert.ok(end < 1500, `settles in ${end} ms`);
    assert.equal(p(end).x, 0);
  }
});

test("a full spring never overshoots, a thrown one does a little", () => {
  const xs = (d: number) => Array.from({ length: 400 }, (_, i) => springPath({ from: 100, to: 0, damping: d })(i * 4).x);
  assert.ok(Math.min(...xs(1)) >= 0);
  const low = Math.min(...xs(0.8));
  assert.ok(low < 0 && low > -8, `${low}`);
});

test("a spring's speed is the slope of its path", () => {
  for (const damping of [1, 0.75]) {
    const p = springPath({ from: -40, to: 60, v: -0.6, damping });
    for (const t of [10, 60, 140, 260]) assert.ok(Math.abs((p(t + 0.01).x - p(t - 0.01).x) / 0.02 - p(t).v) < 1e-3, `${damping} at ${t}`);
  }
});

test("a throw glides to exactly where it should, leaving at the finger's speed", () => {
  const v = 0.9;
  const to = 30 * Math.round(reach(v) / 30);
  const p = glidePath({ from: 0, to, v });
  assert.ok(Math.abs(p(0).v - v) < 1e-9);
  let last = -1;
  for (let t = 0; t < 4000; t += 16) {
    const x = p(t).x;
    assert.ok(x >= last && x <= to, "only ever forward, never past");
    last = x;
  }
  assert.equal(last, to);
});

test("a throw that doesn't suit its mark (too slow, or the other way) is sprung there", () => {
  for (const o of [{ from: 0, to: 40, v: 0.001 }, { from: 0, to: -40, v: 0.5 }, { from: 0, to: 0, v: 0 }]) {
    const p = glidePath(o);
    assert.equal(p(5000).x, o.to);
  }
});

test("an edge gives less the further it's pulled", () => {
  assert.ok(rubber(50, 400) < 50 && rubber(50, 400) > 20);
  assert.ok(rubber(400, 400) - rubber(300, 400) < rubber(100, 400));
  assert.equal(rubber(-50, 400), -rubber(50, 400));
});

test("a finger's speed is its last moments', and nothing once it rests", () => {
  const f = new Trail();
  for (let t = 0; t <= 200; t += 10) f.add(t < 100 ? 0 : (t - 100) * 2, 0, t);
  assert.ok(Math.abs(f.speed(200).x - 2) < 0.25);
  assert.equal(f.speed(400).x, 0);
});
