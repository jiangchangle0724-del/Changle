// The radar's geometry (Steve, 2026-12-02): where round 2's places are drawn around the start.
import assert from "node:assert/strict";
import { test } from "node:test";
import { bearingDegrees } from "../src/engine";
import { EDGE, radarEdge, radarLayout, radarPoint } from "../src/client/radar";

const card = (id: string, meters: number, bearing: number, rank: number) => ({ place: { id } as never, meters, bearing, rank });

test("directions: clockwise from north", () => {
  const o = { lat: 49.2273, lng: -123.0 };
  assert.ok(Math.abs(bearingDegrees(o, { lat: 49.24, lng: -123.0 }) - 0) < 1);
  assert.ok(Math.abs(bearingDegrees(o, { lat: 49.2273, lng: -122.98 }) - 90) < 1);
  assert.ok(Math.abs(bearingDegrees(o, { lat: 49.21, lng: -123.0 }) - 180) < 1);
  assert.ok(Math.abs(bearingDegrees(o, { lat: 49.2273, lng: -123.02 }) - 270) < 1);
});

test("the drawing reaches just past the farthest place, never past the range, in a figure a person would say", () => {
  assert.equal(radarEdge([], 1600), 1600, "searching: the range itself");
  assert.equal(radarEdge([{ meters: 1000 }, { meters: 400 }], 1600), 1200);
  assert.equal(radarEdge([{ meters: 1500 }], 1600), 1600, "never past the range");
  assert.equal(radarEdge([{ meters: 50 }], 1600), 200, "never smaller than a short walk");
  assert.equal(radarEdge([{ meters: 9000 }], 50000), 10500);
});

test("north is up, east is right; a place past the edge sits just outside it", () => {
  const n = radarPoint({ meters: 800, bearing: 0 }, 1600);
  assert.ok(Math.abs(n.x) < 0.01 && Math.abs(n.y + EDGE / 2) < 0.01);
  const e = radarPoint({ meters: 1600, bearing: 90 }, 1600);
  assert.ok(Math.abs(e.x - EDGE) < 0.01 && Math.abs(e.y) < 0.01);
  const far = radarPoint({ meters: 5000, bearing: 180 }, 1600);
  assert.ok(far.out && far.y > EDGE && far.y < EDGE * 1.2);
});

test("numbered dots on top of each other are nudged apart so each can be tapped; small ones stay put", () => {
  const at = radarLayout([card("a", 500, 40, 1), card("b", 500, 40, 2), card("c", 520, 42, 3), card("z", 500, 40, 9)], 1600, 6);
  const [a, b, c] = ["a", "b", "c"].map((id) => at.get(id)!);
  for (const [p, q] of [[a, b], [a, c], [b, c]]) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= 20, "apart enough to tap");
  const z = at.get("z")!;
  const home = radarPoint({ meters: 500, bearing: 40 }, 1600);
  assert.ok(Math.abs(z.x - home.x) < 0.1 && Math.abs(z.y - home.y) < 0.1);
});
