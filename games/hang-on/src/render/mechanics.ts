/** C22 art: all geometry is original and uses the world's existing palette. */
import type { Graphics } from 'pixi.js';
import { bouncerFrame, dartClock, MECHANICS } from '../physics/mechanics';
import type { Pt } from '../physics/level';
import { OUTLINE, worldOf, type WorldId } from './art';
import type { SimView } from './view';

const STYLE: Record<WorldId, { board: number; rim: number; dart: number }> = {
  table: { board: 0x383343, rim: 0xc98a4b, dart: 0xd8b780 },
  van: { board: 0x738798, rim: 0xc2d6df, dart: 0xeff5ff },
  kitchen: { board: 0xc9a467, rim: 0x74502b, dart: 0xe5c78e },
  snow: { board: 0xb7e5f8, rim: 0xf2fbff, dart: 0xf2fbff },
  house: { board: 0x9974aa, rim: 0x5a3859, dart: 0xe993bd },
  space: { board: 0x53687e, rim: 0x80d9ff, dart: 0x80d9ff },
};

export function drawMechanics(g: Graphics, sim: SimView, reduced: boolean): void {
  g.clear();
  const world = worldOf(sim.level.world);
  const style = STYLE[world];
  for (const b of sim.level.bouncers ?? []) {
    const { angle, normal } = bouncerFrame(b);
    const c = Math.cos(angle), s = Math.sin(angle);
    const at = (x: number, y: number): Pt => ({ x: b.x + c * x - s * y, y: b.y + s * x + c * y });
    const line = (points: Pt[], color: number, width: number): void => {
      const first = points[0]!;
      g.moveTo(first.x, first.y);
      for (const p of points.slice(1)) g.lineTo(p.x, p.y);
      g.stroke({ color, width, cap: 'round', join: 'round' });
    };
    // Bowl rim / steamer lid / ice slab / upholstered sofa / station spring plate.
    const corners = [at(-b.w / 2, -7), at(b.w / 2, -7), at(b.w / 2, 7), at(-b.w / 2, 7)];
    g.poly(corners.flatMap((p) => [p.x, p.y])).fill(style.board).stroke({ color: OUTLINE, width: 7, join: 'round' });
    g.poly(corners.flatMap((p) => [p.x, p.y])).fill(style.board).stroke({ color: style.rim, width: 3, join: 'round' });
    line([at(-b.w / 2 + 6, -4), at(b.w / 2 - 6, -4)], 0xffffff, 2);
    if (world === 'table' || world === 'kitchen') {
      const a = at(-b.w / 2, 5), z = at(b.w / 2, 5), bottom = at(0, 32);
      g.moveTo(a.x, a.y).quadraticCurveTo(bottom.x, bottom.y, z.x, z.y).stroke({ color: style.rim, width: 8 });
      if (world === 'table') line([at(b.w / 2, 0), at(b.w / 2 + 32, 0)], style.rim, 10);
      else for (let x = -b.w / 2 + 15; x < b.w / 2; x += 18) line([at(x, -4), at(x, 5)], style.rim, 2);
    } else if (world === 'house') {
      for (const x of [-b.w / 3, 0, b.w / 3]) line([at(x, 8), at(x, 25), at(x + 8, 31)], style.rim, 5);
    } else if (world === 'snow') {
      line([at(-b.w / 2 + 10, -2), at(-10, -2), at(4, 4), at(20, -2)], 0xffffff, 2);
    } else {
      for (const x of [-b.w / 3, b.w / 3]) line([at(x, 8), at(x - 8, 16), at(x + 8, 24), at(x, 30)], style.rim, 3);
    }
    // Normal arrow makes the launch direction readable before contact.
    const arrow = at(0, -48), tail = at(0, -12);
    line([tail, arrow], 0xffd166, 5);
    line([at(-9, -35), arrow, at(9, -35)], 0xffd166, 4);
    g.circle(b.x + normal.x * 6, b.y + normal.y * 6, 3).fill(0xfff6e9);
  }
  for (const d of sim.level.darts ?? []) {
    const warn = dartClock(d, sim.time).warn;
    const speed = Math.hypot(d.vx, d.vy) || 1;
    const x = d.vx / speed, y = d.vy / speed;
    const pulse = reduced ? 1 : 0.65 + 0.35 * Math.sin(sim.time * 32) ** 2;
    // A little cannon on a riveted plate: barrel, highlight, muzzle ring; it glows before it fires.
    const at = (f: number, s: number): [number, number] => [d.x + x * f - y * s, d.y + y * f + x * s];
    const bar = (f0: number, s0: number, f1: number, s1: number, color: number | string, width: number, alpha = 1): void => {
      g.moveTo(...at(f0, s0)).lineTo(...at(f1, s1)).stroke({ color, width, alpha, cap: 'round' });
    };
    if (warn) g.circle(...at(12, 0), 38).fill({ color: 0xffd166, alpha: pulse * 0.32 });
    g.circle(d.x, d.y, 19).fill(style.board).stroke({ color: OUTLINE, width: 4 });
    g.circle(d.x, d.y, 14).stroke({ color: style.rim, width: 3 });
    for (let k = 0; k < 4; k++) g.circle(d.x + Math.cos(k * 1.571 + 0.785) * 14, d.y + Math.sin(k * 1.571 + 0.785) * 14, 2.4).fill(OUTLINE);
    bar(-3, 0, 26, 0, OUTLINE, 24);
    bar(-3, 0, 26, 0, style.rim, 16);
    bar(-2, -4, 22, -4, 0xffffff, 3, 0.6);
    bar(-2, 5, 22, 5, OUTLINE, 3, 0.25);
    bar(29, -11, 29, 11, OUTLINE, 12);
    bar(29, -10, 29, 10, warn ? 0xffd166 : style.board, 5);
  }
  for (const d of sim.darts ?? []) {
    const speed = Math.hypot(d.vx, d.vy) || 1, x = d.vx / speed, y = d.vy / speed;
    if (world === 'snow') {
      g.circle(d.x, d.y, 8).fill(style.dart).stroke({ color: OUTLINE, width: 3 });
      g.circle(d.x - 2, d.y - 2.5, 2.2).fill(0xffffff);
    } else {
      g.moveTo(d.x - x * 25, d.y - y * 25).lineTo(d.x, d.y).stroke({ color: OUTLINE, width: 8.5, cap: 'round' });
      g.moveTo(d.x - x * 25, d.y - y * 25).lineTo(d.x, d.y).stroke({ color: style.dart, width: 4, cap: 'round' });
      g.moveTo(d.x - x * 14 - y * 4, d.y - y * 14 + x * 4).lineTo(d.x - x * 24 - y * 4, d.y - y * 24 + x * 4)
        .stroke({ color: world === 'house' ? style.dart : style.rim, width: 2 });
    }
  }
  for (const [ai, bi] of sim.level.tethers ?? []) {
    const a = sim.players[ai], b = sim.players[bi];
    if (!a || !b || a === b || a.dead || b.dead || a.done || b.done) continue;
    const gap = Math.hypot(a.body.x - b.body.x, a.body.y - b.body.y);
    const sag = Math.max(0, MECHANICS.tetherLength - gap) * 0.28;
    g.moveTo(a.body.x, a.body.y + 16).quadraticCurveTo((a.body.x + b.body.x) / 2, (a.body.y + b.body.y) / 2 + 16 + sag, b.body.x, b.body.y + 16)
      .stroke({ color: 0xe8413c, width: 4, cap: 'round' });
    for (const p of [a, b]) g.circle(p.body.x, p.body.y + 16, 5).fill(0xff8b7e);
  }
  if (sim.level.ingot?.required) for (const p of sim.props.filter((p) => p.kind === 'ingot')) {
    g.circle(p.x, p.y, p.w * 0.75).stroke({ color: 0xffd166, width: 2, alpha: 0.6 });
  }
}
