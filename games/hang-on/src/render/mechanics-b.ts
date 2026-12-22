/** C30 art uses the shared simulation clock, including on viewing phones. */
import type { Graphics } from 'pixi.js';
import { bellCrossings, fogState } from '../physics/mechanics-b';
import type { Pt } from '../physics/level';
import { OUTLINE } from './art';
import type { SimView } from './view';

export function drawGull(g: Graphics, w: number, h: number, dir: number, time: number, reduced: boolean, warn: boolean): void {
  g.clear();
  const x = w / 2, y = h / 2;
  const at = (dx: number, dy: number): Pt => ({ x: x + dir * dx, y: y + dy });
  const wing = reduced ? (warn ? -44 : -22) : -20 + Math.sin(time * (warn ? 36 : 5)) * (warn ? 42 : 13);
  for (const back of [true, false]) {
    const sign = back ? -1 : 1;
    const a = at(-w * 0.2, 0), b = at(-w * 0.08, wing * sign), c = at(w * 0.25, -4);
    g.moveTo(a.x, a.y).quadraticCurveTo(b.x - dir * w * 0.38, b.y, b.x, b.y)
      .lineTo(c.x, c.y).closePath().fill(back ? 0xb7c6d3 : 0xe6edf2).stroke({ color: OUTLINE, width: 3, join: 'round' });
  }
  const deep = Math.max(10, h / 2);
  g.ellipse(x, y, w / 2, deep).fill(0xf8fbfc);
  // Grey belly, grey wing tip: reads as a round bird instead of a paper cut-out.
  g.ellipse(x, y + deep * 0.42, w * 0.44, deep * 0.52).fill({ color: 0xa9bccb, alpha: 0.55 });
  g.ellipse(x, y, w / 2, deep).stroke({ color: OUTLINE, width: 3 });
  const tail = [at(-w / 2, -6), at(-w / 2 - 20, -12), at(-w / 2 - 14, 9)];
  g.poly(tail.flatMap(p => [p.x, p.y])).fill(0x99aabb).stroke({ color: OUTLINE, width: 2 });
  const head = at(w * 0.38, -10);
  g.circle(head.x, head.y, 15).fill(0xf8fbfc).stroke({ color: OUTLINE, width: 2.5 });
  const beak = [at(w * 0.38 + 12, -13), at(w * 0.38 + 31, -7), at(w * 0.38 + 12, -3)];
  g.poly(beak.flatMap(p => [p.x, p.y])).fill(0xffcb5c).stroke({ color: 0x88512a, width: 2 });
  g.circle(head.x + dir * 5, head.y - 3, 2.8).fill(OUTLINE);
  if (warn) {
    g.ellipse(x, y, w / 2 + 7, Math.max(17, h / 2 + 7)).stroke({ color: 0xffd166, width: 3 });
    for (const side of [-1, 1]) g.moveTo(x + side * (w / 2 + 14), y - 15).lineTo(x + side * (w / 2 + 21), y - 24).stroke({ color: 0xffd166, width: 3, cap: 'round' });
  }
}

/** Grills have no solid-looking back panel: the gaps explain that people pass through. */
export function drawGrillsAndBells(g: Graphics, sim: SimView, reduced: boolean): void {
  for (const r of sim.level.grills ?? []) {
    g.rect(r.x, r.y, r.w, r.h).fill({ color: 0xe77c35, alpha: 0.08 }).stroke({ color: 0x706677, width: 6 });
    for (let y = r.y + 13; y < r.y + r.h; y += 22) g.moveTo(r.x, y).lineTo(r.x + r.w, y).stroke({ color: 0xf1a857, width: 2, alpha: 0.8 });
    for (let x = r.x + 12; x < r.x + r.w; x += 18) g.moveTo(x, r.y).lineTo(x, r.y + r.h).stroke({ color: 0xf1a857, width: 2, alpha: 0.8 });
    for (const y of [r.y, r.y + r.h]) {
      g.circle(r.x + r.w / 2, y, 7).fill(0xffd166);
      const pulse = reduced ? 0.45 : 0.3 + Math.sin(sim.time * 12) ** 2 * 0.35;
      g.circle(r.x + r.w / 2, y, 14).fill({ color: 0xffd166, alpha: pulse });
    }
  }
  for (const b of sim.level.bells ?? []) {
    const sp = sim.level.spinners?.[b.spinner];
    if (!sp || (sp.until !== undefined && sim.time >= sp.until)) continue;
    const { x, y } = sp.pivot;
    g.moveTo(x - 14, y + 11).quadraticCurveTo(x - 9, y - 15, x, y - 16).quadraticCurveTo(x + 9, y - 15, x + 14, y + 11)
      .closePath().fill(0xd9a94e).stroke({ color: 0x78512b, width: 3 });
    g.ellipse(x, y + 11, 16, 4).fill(0xffdc7c).stroke({ color: 0x78512b, width: 2 });
    g.circle(x, y + 16, 4).fill(0x78512b);
  }
}

/** Screen-space fog covers every world layer; bell rings are deliberately drawn above it. */
export function drawFogAndRings(g: Graphics, sim: SimView, w: number, h: number, project: (p: Pt) => Pt, zoom: number, reduced: boolean): void {
  g.clear();
  if (sim.level.fog) {
    const fog = fogState(sim.level.fog, sim.time);
    if (fog.warn) {
      // Seven silhouettes cross during the one-second warning; reduced motion keeps them still.
      const cycle = ((sim.time + (sim.level.fog.phase ?? 0)) % sim.level.fog.every + sim.level.fog.every) % sim.level.fog.every;
      const progress = reduced ? 0.5 : Math.max(0, Math.min(1, cycle - (sim.level.fog.every - 1)));
      for (let i = 0; i < 7; i++) {
        const x = -100 + progress * (w + 200) + (i - 3) * 48;
        const y = h * 0.2 + Math.abs(i - 3) * 14;
        g.moveTo(x - 14, y - 5).quadraticCurveTo(x - 7, y - 12, x, y).quadraticCurveTo(x + 7, y - 12, x + 14, y - 5).stroke({ color: 0xe7f1fa, width: 3, cap: 'round' });
      }
    }
    if (fog.alpha > 0) {
      g.rect(0, 0, w, h).fill({ color: 0xeef4f9, alpha: fog.alpha });
      // Banks of fog drifting past, so a white-out still looks like weather and not a blank screen.
      for (let k = 0; k < 20; k++) {
        const v = Math.abs((Math.sin(k * 12.9898) * 43758.5453) % 1);
        const r = h * (0.15 + 0.17 * v);
        const span = w + r * 4;
        const x = (((k * 0.7549) % 1) * span + (reduced ? 0 : sim.time * (16 + 26 * v))) % span - r * 2;
        g.circle(x, h * ((k * 0.5698 + 0.08) % 1), r).fill({ color: k % 3 ? 0xd3dfea : 0xffffff, alpha: fog.alpha * 0.42 });
      }
    }
  }
  for (const b of sim.level.bells ?? []) {
    const sp = sim.level.spinners?.[b.spinner];
    if (!sp || (sp.until !== undefined && sim.time >= sp.until)) continue;
    let lo = Math.max(0, sim.time - 0.8), hi = sim.time;
    if (!bellCrossings(sp, b.angle, lo, hi)) continue;
    // Locate the latest crossing, independent of render frame rate and event delivery.
    for (let i = 0; i < 13; i++) {
      const mid = (lo + hi) / 2;
      if (bellCrossings(sp, b.angle, mid, sim.time)) lo = mid;
      else hi = mid;
    }
    const age = sim.time - (lo + hi) / 2;
    const p = project(sp.pivot);
    const radius = (reduced ? 46 : 20 + age * 110) * zoom;
    g.circle(p.x, p.y, radius).stroke({ color: 0xffc54f, width: 7 * zoom, alpha: 1 - age / 0.8 });
    g.circle(p.x, p.y, radius + 4 * zoom).stroke({ color: 0xffffff, width: 2 * zoom, alpha: 1 - age / 0.8 });
  }
}
