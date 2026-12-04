// The room the 3D board sits in (world3d/room.ts): its light through a day that goes round, an
// afternoon, a sunset, a night under the lamp, a morning.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DAY_MS, gradeAt, lightAt } from "../src/client/world3d/room";

const RAD = Math.PI / 180;
const STEPS = 4800;
const each = (f: (p: number) => void) => {
  for (let i = 0; i <= STEPS; i++) f(i / STEPS);
};

test("the day goes round: its end is its beginning, and a game's clock past one day starts the next", () => {
  const a = lightAt(0);
  const b = lightAt(1 - 1e-9);
  for (const k of ["sunI", "lamp", "lampKey", "hemiI", "shadeA", "exposure"] as const) assert.ok(Math.abs(a[k] - b[k]) < 1e-4, k);
  assert.ok(a.sun.distanceTo(b.sun) < 1e-4);
  for (const c of ["sun", "sky", "ground", "shade", "wall", "glow"] as const) assert.equal(a.col[c].getHexString(), b.col[c].getHexString(), c);
  const c = lightAt(2.3);
  const d = lightAt(0.3);
  assert.ok(Math.abs(c.sunI - d.sunI) < 1e-6 && c.sun.distanceTo(d.sun) < 1e-6);
  assert.ok(Math.abs(lightAt(-0.3).sunI - lightAt(0.7).sunI) < 1e-6);
  // (a quick game sees the sun go down; none sits in one light for an hour)
  assert.ok(DAY_MS >= 15 * 60_000 && DAY_MS <= 40 * 60_000);
});

test("nothing jumps: from one moment to the next the light changes a little", () => {
  let was = lightAt(0);
  each((p) => {
    const now = lightAt(p);
    const step = 1 / STEPS;
    assert.ok(Math.abs(now.sunI - was.sunI) < 80 * step, `the sun's strength at ${p}`);
    assert.ok(Math.abs(now.lampKey - was.lampKey) < 60 * step, `the lamp's at ${p}`);
    assert.ok(Math.abs(now.shadeA - was.shadeA) < 12 * step, `the shade at ${p}`);
    assert.ok(Math.abs(now.hemiI - was.hemiI) < 12 * step, `the air at ${p}`);
    for (const c of ["sky", "shade", "wall", "glow"] as const) {
      const d = Math.abs(now.col[c].r - was.col[c].r) + Math.abs(now.col[c].g - was.col[c].g) + Math.abs(now.col[c].b - was.col[c].b);
      assert.ok(d < 60 * step, `${c} at ${p}`);
    }
    // (while the sun shines, it moves slowly, and so does its light on the table)
    if (now.sunI > 0.001 && was.sunI > 0.001) {
      assert.ok(now.sun.angleTo(was.sun) < 400 * step, `the sun's way at ${p}`);
      assert.ok(Math.hypot(now.at[0] - was.at[0], now.at[1] - was.at[1]) < 12000 * step, `its light on the table at ${p}`);
    }
    was = { ...now, sun: now.sun.clone(), at: [...now.at] as [number, number], col: Object.fromEntries(Object.entries(now.col).map(([k, v]) => [k, v.clone()])) as typeof now.col };
  });
});

test("something always lights the table: the sun through the window by day, the lamp at night, both at dusk and at dawn", () => {
  let night = 0;
  let day = 0;
  each((p) => {
    const l = lightAt(p);
    assert.ok(l.sunI >= 0 && l.lamp >= 0 && l.lamp <= 1 && l.shadeA >= 0 && l.shadeA < 0.6, `at ${p}`);
    // (the scene's one shadow-casting light is the sun, or the lamp once the sun is gone; between the
    // two, the air and the lamp's pool carry the room)
    assert.ok(l.sunI > 0.3 || l.lampKey > 0.3 || (l.hemiI > 0.55 && l.lamp > 0.2), `dark at ${p}`);
    if (l.sunI === 0 && l.lamp === 1) night++;
    if (l.sunI > 2 && l.lamp === 0) day++;
  });
  assert.ok(night / STEPS > 0.2, "a real night");
  assert.ok(day / STEPS > 0.3, "a real afternoon");
});

test("the sun stays over the window sill, and its light stays on the board where a phone looks", () => {
  each((p) => {
    const l = lightAt(p);
    assert.ok(Math.abs(l.sun.length() - 1) < 1e-6);
    assert.ok(l.sun.y >= Math.sin(9 * RAD) - 1e-6, `the sun at ${p}`);
    // (from behind the viewer's right: its shadows fall away from the viewer, to the left)
    assert.ok(l.sun.x > 0 && l.sun.z > 0, `the sun's side at ${p}`);
    assert.ok(Math.hypot(l.at[0], l.at[1]) < 260, `its light at ${p}`);
    assert.ok(l.low >= 0 && l.low <= 1, `how low at ${p}`);
  });
  // (high in the early afternoon, down at the sill by sunset: its panes reach the far wall then)
  assert.ok(lightAt(0).low < 0.05 && lightAt(0.47).low > 0.95);
});

test("the grade follows the day: the frame's corners a little dark by day and darker at night, never much; the sun leaks in at the side only when it's low and still up", () => {
  let leaked = 0;
  let most = 0;
  let was = gradeAt(lightAt(0));
  each((p) => {
    const l = lightAt(p);
    const g = gradeAt(l);
    assert.ok(g.dark >= 0.1 && g.dark <= 0.32, `corners at ${p}: ${g.dark.toFixed(2)}`);
    assert.ok(g.leak >= 0 && g.leak <= 0.14, `leak at ${p}: ${g.leak.toFixed(2)}`);
    if (l.sunI <= 0.001) assert.equal(g.leak, 0, `no sun, no leak (${p})`);
    if (l.low < 0.3) assert.equal(g.leak, 0, `a high sun doesn't leak (${p})`);
    // (and nothing jumps)
    assert.ok(Math.abs(g.dark - was.dark) < 0.01 && Math.abs(g.leak - was.leak) < 0.01, `a jump at ${p}`);
    was = g;
    if (g.leak > 0.02) leaked++;
    most = Math.max(most, g.leak);
  });
  // The early afternoon: light corners, no leak. Night: the darkest. Some of the day, a sunset and a
  // morning, has the leak.
  const noon = gradeAt(lightAt(0));
  const night = gradeAt(lightAt(0.7));
  assert.ok(noon.dark < 0.16 && noon.leak === 0);
  assert.ok(night.dark > 0.28 && night.leak === 0);
  assert.ok(leaked > STEPS * 0.05 && leaked < STEPS * 0.6, `how much of the day leaks: ${(leaked / STEPS).toFixed(2)}`);
  assert.ok(most > 0.08);
});
