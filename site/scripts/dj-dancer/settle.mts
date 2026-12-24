/** Lets a new skirt fall and come to rest on her as she stands, and writes where each point of it ends up. usage: npx tsx settle.mts <outfit>.json */
import { readFileSync, writeFileSync } from "node:fs";
import { Cloth, type Shape, type SkirtData } from "../../src/party/dj/dancer/cloth";
const f = process.argv[2];
type Sheet = { cloth: SkirtData; anchor: string; on: string; along: [string, string, number, number, number][] };
const o = JSON.parse(readFileSync(f, "utf8")) as { skirt?: SkirtData; more?: Sheet[]; shapes: Shape[]; rest: Record<string, [number, number, number]> };
const secs = Number(process.argv[3] ?? 5);
const all: Sheet[] = [...(o.skirt ? [{ cloth: o.skirt, anchor: "Hips", on: "Hips|Leg|Foot", along: [] }] : []), ...(o.more ?? [])];
if (!all.length) process.exit(0);
for (const { cloth: d, anchor, on, along } of all) {
  const c = new Cloth(d, o.shapes, anchor, new RegExp(on));
  const still = (b: string) => {
    const [x, y, z] = o.rest[b];
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  };
  c.bone(anchor, still(anchor));
  for (const s of o.shapes) c.bone(s.bone, still(s.bone));
  for (const [a, b, n, r0, r1] of along)
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const [p, q] = [o.rest[a], o.rest[b]];
      c.balls.push({ x: p[0] + (q[0] - p[0]) * t, y: p[1] + (q[1] - p[1]) * t, z: p[2] + (q[2] - p[2]) * t, r: r0 + (r1 - r0) * t });
    }
  const { nu, nv, sewn } = d;
  for (let i = 0; i < nu * sewn; i++) c.sew(i, d.at[i * 3] / 1000, d.at[i * 3 + 1] / 1000, d.at[i * 3 + 2] / 1000);
  const t0 = performance.now();
  for (let i = 0; i < secs * 60; i++) c.step(1 / 60);
  const ms = (performance.now() - t0) / (secs * 60);
  let low = Infinity;
  let moving = 0;
  const was = c.x.slice();
  c.step(1 / 60);
  for (let i = 0; i < c.n; i++) {
    low = Math.min(low, c.x[i * 3 + 1]);
    moving = Math.max(moving, Math.hypot(c.x[i * 3] - was[i * 3], c.x[i * 3 + 1] - was[i * 3 + 1], c.x[i * 3 + 2] - was[i * 3 + 2]) * 60);
  }
  d.at = Array.from(c.x, (v) => Math.round(v * 10000) / 10);
  const hem = Array.from({ length: nu }, (_, u) => Math.hypot(c.x[((nv - 1) * nu + u) * 3], c.x[((nv - 1) * nu + u) * 3 + 2] - 0.01));
  console.log(`${anchor} ${nu}x${nv}: ${ms.toFixed(2)} ms a picture, hem at ${low.toFixed(3)} m, ${Math.min(...hem).toFixed(3)} to ${Math.max(...hem).toFixed(3)} out, still moving ${moving.toFixed(3)} m/s`);
}
writeFileSync(f, JSON.stringify(o));
