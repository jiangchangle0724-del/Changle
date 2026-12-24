// The flights over the drawn world (a page without the game's files: art/RouteMap.tsx): a route is the great
// circle between its cities and stays on the map, and the token flies it from one to the other.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COORDS, greatCircle, mapRoute, polar } from "../src/client/art/geo";
import { alongRoute, flightPoints, routeLength } from "../src/client/art/RouteMap";
import { WORLD_LAT_MIN } from "../src/client/art/world";

const unit = ([lat, lon]: [number, number]) => {
  const r = Math.PI / 180;
  return [Math.cos(lat * r) * Math.cos(lon * r), Math.cos(lat * r) * Math.sin(lon * r), Math.sin(lat * r)];
};
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const angle = (a: number[], b: number[]) => Math.acos(Math.max(-1, Math.min(1, dot(a, b))));

test("every flight's route is a great circle between its cities, the short way unless that leaves the map", () => {
  const ids = Object.keys(COORDS);
  let long = 0;
  for (const from of ids)
    for (const to of ids) {
      if (from === to) continue;
      const route = mapRoute(from, to);
      const a = unit(COORDS[from]);
      const b = unit(COORDS[to]);
      const n = cross(a, b);
      const len = Math.hypot(...n);
      // It starts and ends on the cities…
      assert.ok(angle(unit(route[0]), a) < 1e-6 && angle(unit(route[route.length - 1]), b) < 1e-6, `${from}-${to}: ends`);
      // …every point is on the circle through them, evenly spaced along it…
      const steps = route.slice(1).map((p, i) => angle(unit(route[i]), unit(p)));
      for (const p of route) assert.ok(Math.abs(dot(unit(p), n)) / len < 1e-6, `${from}-${to}: off the great circle`);
      assert.ok(Math.max(...steps) - Math.min(...steps) < 1e-6, `${from}-${to}: evenly spaced`);
      // …and it stays on the map (south to 58 degrees).
      assert.ok(Math.min(...route.map(([lat]) => lat)) >= WORLD_LAT_MIN, `${from}-${to}: on the map`);
      const total = steps.reduce((s, x) => s + x, 0);
      const short = angle(a, b);
      if (Math.abs(total - short) > 1e-6) {
        // The long way round, only where the short way dips below the map's edge.
        assert.ok(Math.abs(total - (2 * Math.PI - short)) < 1e-6, `${from}-${to}: the other way round`);
        assert.ok(Math.min(...greatCircle(COORDS[from], COORDS[to], 64).map(([lat]) => lat)) < WORLD_LAT_MIN + 2, `${from}-${to}: only when it must`);
        long++;
      }
    }
  // (Sydney to Buenos Aires and its like: a few, both ways)
  assert.ok(long > 0 && long < 20, `routes the long way: ${long}`);
});

test("the token flies the route from one city to the other on the board's map", () => {
  const pts = flightPoints("vancouver", "london", 320);
  const near = (p: [number, number], q: [number, number]) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6;
  assert.ok(near(alongRoute(pts, 0), polar(...COORDS.vancouver, 320)));
  assert.ok(near(alongRoute(pts, 1), polar(...COORDS.london, 320)));
  // (the token is at the head of its trail: half way through, half the route's length as drawn)
  const len = routeLength(pts);
  const mid = alongRoute(pts, 0.5);
  let before = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const on = Math.abs(Math.hypot(mid[0] - a[0], mid[1] - a[1]) + Math.hypot(b[0] - mid[0], b[1] - mid[1]) - len.seg[i]) < 1e-6;
    if (on) {
      before += Math.hypot(mid[0] - a[0], mid[1] - a[1]);
      break;
    }
    before += len.seg[i];
  }
  assert.ok(Math.abs(before - len.total / 2) < 1e-6, `${before} of ${len.total}`);
});
