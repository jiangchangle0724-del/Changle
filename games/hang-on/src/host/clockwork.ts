/**
 * 照钟走的机关（12-24）：陪练在哪一段路上碰着哪几样、它们多久一圈（`npm run guide` 用）。他停下来等人以后，要等机关转回
 * 录的时候那个样子再走（src/host/guide.ts），不然就踩在空气上了。只照关卡数据和时间算，不碰物理。
 */
import { CFG } from '../physics/config';
import type { Level, LiftDef, MoverDef, Pt, Rect } from '../physics/level';
import { circleHitsRect, liftChairs, liftParts, moverAt, pendulumAt, ventColumn, ventState, windState } from '../physics/motion';

/** 录好的一张：身子在哪、抓着东西的手在哪。 */
export interface Pose extends Pt {
  hands: readonly Pt[];
}
export interface Machine {
  kind: 'mover' | 'lift' | 'vent' | 'pendulum' | 'wind';
  i: number;
  /** 几秒转一圈，转完和刚才一样。 */
  period: number;
  /** 第 t 秒它碰着这个人没有（站着、抓着、被托着、差一点被砸到、吹着）。 */
  near(t: number, p: Pose): boolean;
  /** 第 a 秒和第 b 秒，它离这个人最近的那一块差多远（像素）；不动的（汽、风）只看开着没有，不一样算 Infinity。 */
  drift(a: number, b: number, p: Pose): number;
}

const R = CFG.bodyR;
const inside = (q: Pt, r: Rect, m: number): boolean => q.x > r.x - m && q.x < r.x + r.w + m && q.y > r.y - m && q.y < r.y + r.h + m;
const touch = (p: Pose, r: Rect, m: number): boolean => circleHitsRect(p, R + m, r) || p.hands.some((h) => inside(h, r, 14));

/** 会动的台子来回一趟几秒（和 motion.ts 的 moverAt 一个算法）。 */
export function moverCycle(m: MoverDef): number {
  const pts = [{ x: m.x, y: m.y }, ...m.path];
  const route = m.loop ? [...pts, pts[0] as Pt] : [...pts, ...pts.slice(0, -1).reverse()];
  return route.slice(1).reduce((n, q, i) => n + Math.hypot(q.x - (route[i] as Pt).x, q.y - (route[i] as Pt).y) / m.speed + Math.max(0, m.wait ?? 0), 0);
}
/** 这时候缆绳上的每一块（座板、横杆）。 */
const chairs = (l: LiftDef, t: number): Rect[] => liftChairs(l, t).flatMap((c) => (c.on ? Object.values(liftParts(l)).map((b) => ({ x: c.x + b.x, y: c.y + b.y, w: b.w, h: b.h })) : []));

export function machinesOf(level: Level): Machine[] {
  const same = (a: boolean, b: boolean): number => (a === b ? 0 : Infinity);
  return [
    ...(level.movers ?? []).map((m, i): Machine => {
      const at = (t: number): Rect => ({ ...moverAt(m, t), w: m.w, h: m.h });
      return { kind: 'mover', i, period: moverCycle(m), near: (t, p) => touch(p, at(t), 12), drift: (a, b) => Math.hypot(at(a).x - at(b).x, at(a).y - at(b).y) };
    }),
    ...(level.lifts ?? []).map((l, i): Machine => {
      // 每把椅子走到前一把的位置，就和刚才一样了
      const closest = (t: number, p: Pose): Rect | undefined => chairs(l, t).sort((a, b) => Math.hypot(a.x + a.w / 2 - p.x, a.y - p.y) - Math.hypot(b.x + b.w / 2 - p.x, b.y - p.y))[0];
      return {
        kind: 'lift',
        i,
        period: Math.max(40, l.gap) / l.speed,
        near: (t, p) => chairs(l, t).some((r) => touch(p, r, 8)),
        drift: (a, b, p) => {
          const [u, v] = [closest(a, p), closest(b, p)];
          return u && v ? Math.hypot(u.x - v.x, u.y - v.y) : Infinity;
        },
      };
    }),
    ...(level.vents ?? []).map((v, i): Machine => ({
      kind: 'vent',
      i,
      period: Math.max(0.2, v.on ?? CFG.ventOn) + Math.max(0.2, v.off ?? CFG.ventOff),
      near: (t, p) => ventState(v, t).on && circleHitsRect(p, R, ventColumn(v)),
      drift: (a, b) => same(ventState(v, a).on, ventState(v, b).on),
    })),
    ...(level.pendulums ?? []).map((d, i): Machine => ({
      kind: 'pendulum',
      i,
      period: Math.max(0.2, d.period),
      near: (t, p) => {
        const b = pendulumAt(d, t);
        return Math.hypot(b.x - p.x, b.y - p.y) < (d.r ?? 34) + R + 60;
      },
      drift: (a, b) => Math.hypot(pendulumAt(d, a).x - pendulumAt(d, b).x, pendulumAt(d, a).y - pendulumAt(d, b).y),
    })),
    ...(level.winds ?? []).map((w, i): Machine => ({
      kind: 'wind',
      i,
      period: Math.max(0.3, w.on ?? CFG.windOn) + Math.max(0.3, w.off ?? CFG.windOff),
      near: (t, p) => windState(w, t).on && inside(p, w, 0),
      drift: (a, b) => same(windState(w, a).on, windState(w, b).on),
    })),
  ];
}

/** 要紧的先对：踩着、坐着的对不上最难看，汽柱托上去的其次，差一点砸到的、吹着的再其次。 */
const RANK: Record<Machine['kind'], number> = { mover: 3, lift: 3, vent: 2, pendulum: 1, wind: 0 };

/**
 * 这一段路该照哪一样的钟：poses 是录好的一张一张（一秒 hz 张），from 到 to。什么都不碰是 null；碰着好几样的，照最要紧的、
 * 碰得最久的那一样。
 */
export function clockOf(machines: readonly Machine[], poses: readonly (Pose | null)[], from: number, to: number, hz: number): Machine | null {
  let best: { m: Machine; score: number } | null = null;
  for (const m of machines) {
    let n = 0;
    for (let i = from; i <= to; i++) {
      const p = poses[i];
      if (p && m.near(i / hz, p)) n++;
    }
    const score = n ? RANK[m.kind] * 1e6 + n : 0;
    if (score > (best?.score ?? 0)) best = { m, score };
    else if (n && !best) best = { m, score: 1 };
  }
  return best?.m ?? null;
}
