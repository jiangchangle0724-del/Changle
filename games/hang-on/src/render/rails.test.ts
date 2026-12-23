import { describe, expect, it } from 'vitest';
import { FEST_LEVELS, LEVELS, TEAM_LEVELS } from '../levels';
import type { MoverDef } from '../physics/level';
import { moverAt } from '../physics/motion';
import { dotsOf, outward, stopState, timetable } from './rails';

const all = [...new Set([...LEVELS, ...TEAM_LEVELS, ...FEST_LEVELS])].flatMap((level) => (level.movers ?? []).filter((m) => !m.deadly).map((m, i) => ({ name: `${level.id} ${i}`, m })));

describe('会动的台子的牌子（rails.ts）', () => {
  it('每一关每个来回走的台子：牌子说到了，台子真在那儿；没到的时候越等越满', () => {
    let n = 0;
    for (const { name, m } of all) {
      const w = timetable(m);
      if (!w) continue;
      n++;
      for (const k of [0, 1] as const) {
        let last = 1;
        for (let t = 0; t < w.cycle * 2; t += w.cycle / 240) {
          const at = moverAt(m, t);
          const s = stopState(m, w, k, t);
          const off = Math.hypot(at.x - w.stops[k].x, at.y - w.stops[k].y);
          if (s.here) expect(off, `${name} 第 ${t} 秒`).toBeLessThan(0.5);
          else {
            if (last < 1) expect(s.k, `${name} 第 ${t} 秒`).toBeGreaterThanOrEqual(last - 1e-9);
            expect(s.k).toBeLessThanOrEqual(1);
          }
          last = s.here ? 0 : s.k;
        }
      }
    }
    expect(n).toBeGreaterThan(30);
  });

  it('箭头是它真的在走的那边', () => {
    for (const { name, m } of all) {
      const w = timetable(m);
      if (!w) continue;
      const end = w.stops[1];
      const start = w.stops[0];
      for (let t = 0; t < w.cycle; t += w.cycle / 97) {
        const a = moverAt(m, t);
        const b = moverAt(m, t + 0.02);
        const near = (p: { x: number; y: number }): number => Math.hypot(p.x - end.x, p.y - end.y) - Math.hypot(p.x - start.x, p.y - start.y);
        const go = near(b) - near(a);
        if (Math.abs(go) > 1 && m.path.length === 1) expect(outward(m, w, t), `${name} 第 ${t} 秒`).toBe(go < 0);
      }
    }
  });

  it('圆点从一头钉到另一头，隔得匀', () => {
    const m: MoverDef = { x: 100, y: 900, w: 200, h: 24, path: [{ x: 100, y: 300 }], speed: 90, wait: 8 };
    const d = dotsOf(m);
    expect(d[0]).toEqual({ x: 200, y: 912 });
    expect(d.at(-1)).toEqual({ x: 200, y: 312 });
    for (let i = 1; i < d.length; i++) expect((d[i - 1] as { y: number }).y - (d[i] as { y: number }).y).toBeCloseTo(30, 5);
  });

  it('绕圈走的、不动的没有时刻表', () => {
    const m: MoverDef = { x: 0, y: 0, w: 100, h: 20, path: [{ x: 100, y: 0 }, { x: 100, y: 100 }], speed: 60 };
    expect(timetable({ ...m, loop: true })).toBeNull();
    expect(timetable({ ...m, speed: 0 })).toBeNull();
    expect(timetable({ ...m, path: [] })).toBeNull();
    // 中间那一站也停一会儿
    const w = timetable({ ...m, wait: 1 });
    expect(w?.stops[1].at).toBeCloseTo(200 / 60 + 1, 5);
    expect(w?.cycle).toBeCloseTo(2 * (200 / 60 + 1) + 2, 5);
  });
});
