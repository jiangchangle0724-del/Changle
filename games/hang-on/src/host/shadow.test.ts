import { beforeEach, describe, expect, it } from 'vitest';
import type { Level } from '../physics/level';
import type { PlayerView } from '../render/view';
import { CFG } from '../physics/config';
import { beckon, bestRun, HZ, keepRun, Recorder, Shadow, stamp, trim, type Run } from './shadow';

const store = new Map<string, string>();
let room = Infinity;
beforeEach(() => {
  store.clear();
  room = Infinity;
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (v.length > room) throw new Error('QuotaExceededError');
      store.set(k, v);
    },
  };
});

const who = (x: number, y: number, o: { l?: [number, number]; r?: [number, number]; grip?: [boolean, boolean]; dead?: boolean } = {}): PlayerView => {
  const [lx, ly] = o.l ?? [-40, 30];
  const [rx, ry] = o.r ?? [40, 30];
  const arm = (side: -1 | 1, hx: number, hy: number, g: boolean) => ({ side, hand: { x: x + hx, y: y + hy }, pts: [], grip: g ? { t: 1 } : null });
  return { id: 0, color: '#fff', body: { x, y, vx: 0, vy: 0 }, arms: [arm(-1, lx, ly, !!o.grip?.[0]), arm(1, rx, ry, !!o.grip?.[1])], aim: { x: 0, y: 0 }, dead: !!o.dead, deadT: 0, deaths: 0, face: 'idle' };
};
const level = { id: 'table-01', w: 1600, h: 900, name: { zh: '甲', en: 'A' } } as unknown as Level;
/** 每秒往右 300、往上 60，跑 t 秒。 */
const ran = (t: number): Run => {
  const r = new Recorder();
  for (let s = 0; s <= t * 120; s++) r.push(s / 120, who(200 + (s / 120) * 300, 800 - (s / 120) * 60, { grip: [true, false] }));
  r.pass(0, t / 2);
  return r.done(t, stamp(level));
};

describe('影子：记下来、放出来', () => {
  it('放出来的位置和那一次差不到两个像素，两张中间匀着走', () => {
    const s = new Shadow(ran(4));
    for (const t of [0, 0.5, 1.234, 2.999, 3.9]) {
      const p = s.at(t)!;
      expect(Math.abs(p.body.x - (200 + t * 300)), `x ${t}`).toBeLessThan(2);
      expect(Math.abs(p.body.y - (800 - t * 60)), `y ${t}`).toBeLessThan(2);
      expect(Math.abs(p.arms[0].hand.x - (p.body.x - 40))).toBeLessThan(2);
      expect(p.arms[0].pts).toHaveLength(4);
      expect([!!p.arms[0].grip, !!p.arms[1].grip]).toEqual([true, false]);
    }
    expect(Math.round(s.at(1)!.body.vx / 10) * 10).toBe(300);
  });

  it('过了终点停在最后一张；什么都没记是 null', () => {
    const s = new Shadow(ran(2));
    expect(s.at(60)!.body.x).toBeCloseTo(800, 0);
    expect(new Shadow({ t: 1, cp: [], d: '', v: 'x' }).at(0)).toBeNull();
  });

  it('摔死、回到检查点是跳过去的，不从坑里飘上来', () => {
    const r = new Recorder();
    for (let s = 0; s <= 240; s++) {
      const t = s / 120;
      r.push(t, t < 1 ? who(500, 900, { dead: t > 0.5 }) : who(300, 400));
    }
    const s = new Shadow(r.done(2, 'x'));
    expect(s.at(0.8)!.dead).toBe(true);
    const mid = s.at(1 - 0.5 / HZ)!;
    expect([mid.body.x, mid.body.y]).toEqual([500, 900]);
    expect(s.at(1.1)!.body.x).toBe(300);
  });

  it('跳过去没踩到的检查点，算和后一个一起到；踩第二遍不算', () => {
    const r = new Recorder();
    r.pass(1, 10.004);
    r.pass(2, 20);
    r.pass(1, 30);
    expect(r.cp).toEqual([10, 10, 20]);
  });

  it('一分钟的一次存下来不到一万个字', () => {
    expect(ran(60).d.length).toBeLessThan(10_000);
  });
});

describe('影子：存在这台设备上', () => {
  it('更快才换', () => {
    expect(keepRun('table-01', ran(9), 1)).toBe(true);
    expect(keepRun('table-01', ran(12), 2)).toBe(false);
    expect(bestRun(level)!.t).toBe(9);
    expect(keepRun('table-01', ran(8), 3)).toBe(true);
    expect(bestRun(level)!.t).toBe(8);
  });

  it('关卡的摆法改了，以前那一次不算；只改名字算', () => {
    keepRun('table-01', ran(9), 1);
    expect(bestRun({ ...level, name: { zh: '乙', en: 'B' } } as Level)).not.toBeNull();
    const moved = { ...level, w: 1700 } as Level;
    expect(bestRun(moved)).toBeNull();
    // 新摆法的头一次，慢也换
    expect(keepRun('table-01', { ...ran(20), v: stamp(moved) }, 2)).toBe(true);
    expect(bestRun(moved)!.t).toBe(20);
  });

  it('存多了先丢最久没玩的，这一关不丢', () => {
    const r = (at: number) => ({ t: 1, cp: [], d: 'x'.repeat(1000), v: 'v', at });
    expect(Object.keys(trim({ a: r(3), b: r(1), c: r(2) }, 'b', 2300)).sort()).toEqual(['a', 'b']);
  });

  it('手机的存储放不下：多丢几个再试；还放不下就算了，不报错', () => {
    keepRun('house-01', ran(30), 1);
    room = ran(30).d.length + 400;
    expect(keepRun('table-01', ran(30), 2)).toBe(true);
    expect(Object.keys(JSON.parse(store.get('hang-on:shadows')!))).toEqual(['table-01']);
    room = 10;
    expect(keepRun('table-01', ran(5), 3)).toBe(false);
  });

  it('存坏了当没有', () => {
    store.set('hang-on:shadows', '{oops');
    expect(bestRun(level)).toBeNull();
    store.set('hang-on:shadows', '[1]');
    expect(keepRun('table-01', ran(5), 1)).toBe(true);
  });
});

describe('来追我：大厅里他的影子站在旁边挥手', () => {
  const at = { x: 300, y: 500 };
  it('歇着的时候站在台面上，手和胳膊都不画到台面底下；跳起来举着手，两张之间不跳', () => {
    let last = beckon(at, 0);
    let raised = 0;
    for (let t = 0; t < 9.2; t += 1 / 60) {
      const p = beckon(at, t);
      for (const a of p.arms) for (const q of a.pts) expect(q.y, `t ${t.toFixed(2)}`).toBeLessThanOrEqual(at.y + CFG.bodyR);
      expect(p.body.y).toBeLessThanOrEqual(at.y);
      expect(Math.hypot(p.arms[0].hand.x - last.arms[0].hand.x, p.arms[0].hand.y - last.arms[0].hand.y)).toBeLessThan(14);
      if (p.arms[0].hand.y < at.y - 50 && p.arms[1].hand.y < at.y - 50) raised++;
      last = p;
    }
    expect(raised).toBeGreaterThan(60);
  });
  it('减弱动效：举着手，一直不动', () => {
    expect(beckon(at, 1, true)).toEqual(beckon(at, 3.3, true));
    expect(beckon(at, 1, true).arms[0].hand.y).toBeLessThan(at.y - 50);
  });
});
