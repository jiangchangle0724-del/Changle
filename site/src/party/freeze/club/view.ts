/**
 * 木头人蹦迪 · where people on the floor come out on the screen, without any 3D (Dec 21): the same floor
 * and the same angle as club.ts, worked out with a few lines of arithmetic, for the drawn club
 * (Drawn.tsx) on a phone with no graphics chip.
 */
import type { Insets } from "./insets";
import { benchFor, floorsFor, wingsFor, type Floor, type Spot } from "./layout";

export type Box = Insets & { w: number; h: number };
export type On = { x: number; y: number; head: number; px: number };

const cam = (box: Box, wide: boolean, pitch: number, dist: number) => {
  const f = box.h / 2 / Math.tan(((wide ? 26 : 38) * Math.PI) / 360);
  const [s, c] = [Math.sin(pitch), Math.cos(pitch)];
  /** a point on the floor (x, z) at height y: where it lands, and how big one 团子 is there */
  return (x: number, y: number, z: number) => {
    const ry = y - 0.5 - s * dist;
    const rz = z - c * dist;
    const depth = -(ry * s + rz * c);
    const up = ry * c - rz * s;
    return { x: midOf(box) + (x / depth) * f, y: box.h / 2 - (up / depth) * f, k: f / depth };
  };
};

/** the middle of the part they stand in */
const midOf = (box: Box) => (box.w - box.right) / 2;

/** Everyone's place on the screen (the ones out on the bench too), and the top of the back wall's floor line. */
export function viewOf(n: number, out: number, box: Box, wide: boolean, solo: boolean): { floor: On[]; bench: On[]; line: number; spots: Spot[] } {
  const fit = (f: Floor) => {
    const pitch = wide ? 0.21 : f.rows > 3 ? 0.56 : f.rows > 2 ? 0.5 : f.rows > 1 ? 0.42 : 0.3;
    let near = 3;
    let far = 90;
    const most = (box.h - box.top - box.bottom) * (wide ? 0.58 : 0.6);
    for (let i = 0; i < 22; i++) {
      const d = (near + far) / 2;
      const p = cam(box, wide, pitch, d);
      const half = Math.max(0.9, f.half + 0.68);
      const edge = p(half, 0.4, f.front + 0.55).x - midOf(box);
      const tall = p(0, 0, f.front + 0.55).y - Math.min(p(0, 1.45, f.back - 0.4).y, p(0, 1.45, f.front + 0.55).y);
      if (edge > midOf(box) - box.side || tall > most) near = d;
      else far = d;
    }
    return { f, at: cam(box, wide, pitch, far), one: cam(box, wide, pitch, far)(0, 0.5, 0).k };
  };
  let best = fit(floorsFor(Math.max(1, n), wide, solo)[0]);
  for (const f of floorsFor(Math.max(1, n), wide, solo).slice(1)) {
    const m = fit(f);
    if (m.one > best.one * 1.03) best = m;
  }
  const { f, at } = best;
  const foot = at(0, 0, f.front + 0.55).y;
  const top = Math.min(at(0, 1.45, f.back - 0.4).y, at(0, 1.45, f.front + 0.55).y);
  const slack = box.h - box.top - box.bottom - (foot - top);
  const shift = box.top + slack * (wide ? 0.62 : 0.94) - top;
  const put = (x: number, y: number, z: number, size: number): On => {
    const a = at(x, y, z + 0.52 * size);
    const b = at(x, y + 1.22 * size, z);
    return { x: a.x, y: a.y + shift, head: b.y + shift, px: at(x, y + 0.5, z).k * size };
  };
  const step = wide ? 1.3 : 0.62;
  const benchZ = Math.min(f.back - 1.9, -2.7);
  const unit = at(0, step, benchZ).k;
  const seats = wide ? wingsFor(out, (box.w * 0.11) / unit, (box.w / 2 - 30) / unit) : benchFor(out);
  return {
    floor: n ? f.spots.map((s, i) => put(s.x, 0, s.z, solo && i === 0 && n > 1 ? 1.12 : 1)) : [],
    bench: seats.map((s) => put(s.x, step + s.z * 0.5, benchZ - s.z * 0.72, 0.62)),
    line: at(0, 0, f.back - (out ? 3.6 : 2.5)).y + shift,
    spots: f.spots,
  };
}
