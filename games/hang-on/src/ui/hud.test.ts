import { describe, expect, it } from 'vitest';
import type { Level } from '../physics/level';
import { levelById } from '../levels';
import { alongOf, fallen, knotsOf } from './hud';

const level = {
  id: 't', w: 2000, h: 800, spawn: { x: 100, y: 500 }, goal: { x: 1050, y: 0, w: 100, h: 100 }, rects: [],
  checkpoints: [{ x: 600, y: 500 }, { x: 600, y: 300 }],
} as unknown as Level;
// 一段 500，一段 200，最后一段从 (600,300) 到 (1100,50) 约 559

describe('how far along the level', () => {
  it('spaces the knots by how long each stretch is', () => {
    const [a, b] = knotsOf(level) as [number, number];
    expect(a).toBeCloseTo(500 / 1259, 2);
    expect(b).toBeCloseTo(700 / 1259, 2);
  });
  it('goes from the start to the flag', () => {
    expect(alongOf(level, { x: 100, y: 500 }, -1)).toBeCloseTo(0);
    expect(alongOf(level, { x: 350, y: 480 }, -1)).toBeCloseTo(250 / 1259, 2);
    expect(alongOf(level, { x: 1100, y: 50 }, 1)).toBeCloseTo(1);
  });
  it('never slides back before the last checkpoint', () => {
    const k = knotsOf(level)[0] as number;
    expect(alongOf(level, { x: 120, y: 500 }, 0)).toBeGreaterThanOrEqual(k - 1e-6);
  });
  it('someone who fell several rows down without dying is at their last checkpoint, not at the top (汤圆填渠, 12-22)', () => {
    const zigzag = levelById('kitchen-26')!;
    const k = knotsOf(zigzag);
    // 右边升降井里：离最后一段的头（终点）最近，可是还差两层
    for (const cp of [3, 4]) expect(alongOf(zigzag, { x: 3404, y: 1800 }, cp)).toBeCloseTo(k[cp] as number, 3);
    // 坐着升降台上去、还没到第二个检查点：在第一段和第二段中间，不往后跳
    expect(alongOf(zigzag, { x: 3404, y: 1700 }, 0)).toBeLessThanOrEqual((k[1] as number) + 1e-6);
    // 抄近路没踩到检查点、人已经在后面一段旁边：照旧往前走
    expect(alongOf(zigzag, { x: 1900, y: 340 }, 3)).toBeGreaterThan(k[4] as number);
  });
});

describe('掉到下面几层、又没摔死', () => {
  const l = levelById('kitchen-26')!;
  it('最底下、好一会儿没往前走：问一句；还在自己这一段、刚掉下来、路本来就往下走一点的不问', () => {
    // 第 4 盏灯过了，人在最底下等升降台（12-22 的截图）
    expect(fallen(l, { x: 3404, y: 2040 }, 3, 7)).toBe(true);
    expect(fallen(l, { x: 3404, y: 2040 }, 3, 0)).toBe(false);
    // 在第 4 盏灯旁边等升降台
    expect(fallen(l, { x: 500, y: 916 }, 3, 60)).toBe(false);
    // 掉了一层：等久一点才问
    expect(fallen(l, { x: 500, y: 1486 }, 3, 7)).toBe(false);
    expect(fallen(l, { x: 500, y: 1486 }, 3, 21)).toBe(true);
    // 还在第一段
    expect(fallen(l, { x: 1000, y: 2056 }, -1, 60)).toBe(false);
  });
  it('场地、卷屏没有检查点可回', () => {
    expect(fallen(levelById('snow-32')!, { x: 700, y: 9000 }, 0, 60)).toBe(false);
  });
});
