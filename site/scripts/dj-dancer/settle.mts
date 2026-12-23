/** Lets a new skirt fall and come to rest on her as she stands, and writes where each point of it ends up. usage: npx tsx settle.mts <outfit>.json */
import { readFileSync, writeFileSync } from "node:fs";
import { Cloth, type Shape, type SkirtData } from "../../src/party/dj/dancer/cloth";
const f = process.argv[2];
const o = JSON.parse(readFileSync(f, "utf8")) as { skirt?: SkirtData; shapes: Shape[]; rest: Record<string, [number, number, number]> };
if (!o.skirt) process.exit(0);
const c = new Cloth(o.skirt, o.shapes);
for (const s of o.shapes) {
  const [x, y, z] = o.rest[s.bone];
  c.bone(s.bone, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
}
for (let i = 0; i < o.skirt.nu * o.skirt.sewn; i++) c.sew(i, o.skirt.at[i * 3] / 1000, o.skirt.at[i * 3 + 1] / 1000, o.skirt.at[i * 3 + 2] / 1000);
const t0 = performance.now();
const secs = Number(process.argv[3] ?? 5);
for (let i = 0; i < secs * 60; i++) c.step(1 / 60);
const ms = (performance.now() - t0) / (secs * 60);
const { nu, nv } = o.skirt;
let low = Infinity;
let moving = 0;
const was = c.x.slice();
c.step(1 / 60);
for (let i = 0; i < c.n; i++) {
  low = Math.min(low, c.x[i * 3 + 1]);
  moving = Math.max(moving, Math.hypot(c.x[i * 3] - was[i * 3], c.x[i * 3 + 1] - was[i * 3 + 1], c.x[i * 3 + 2] - was[i * 3 + 2]) * 60);
}
o.skirt.at = Array.from(c.x, (v) => Math.round(v * 10000) / 10);
writeFileSync(f, JSON.stringify(o));
const hem = Array.from({ length: nu }, (_, u) => Math.hypot(c.x[((nv - 1) * nu + u) * 3], c.x[((nv - 1) * nu + u) * 3 + 2] - 0.01));
console.log(`${nu}x${nv}: ${ms.toFixed(2)} ms a picture, hem at ${low.toFixed(3)} m, ${Math.min(...hem).toFixed(3)} to ${Math.max(...hem).toFixed(3)} out, still moving ${moving.toFixed(3)} m/s`);
