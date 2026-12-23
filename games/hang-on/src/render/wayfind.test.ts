import { describe, expect, test } from 'vitest';
import { levelById } from '../levels';
import { arenaLevels } from '../physics/arenas';
import { LOST_S, nextStop, Wayfind } from './wayfind';

const dt = 1 / 60;
/** 走 s 秒，每秒离目标近 v px；返回最后的距离。 */
const walk = (w: Wayfind, from: number, v: number, s: number, off = true, key = 'a'): number => {
  let d = from;
  for (let t = 0; t < s; t += dt) w.update(key, (d -= v * dt), off, dt);
  return d;
};

describe('下一盏灯在哪边', () => {
  test('该往哪儿走：下一个检查点，都过了是终点；场地、卷屏不指', () => {
    const l = levelById('kitchen-26')!;
    expect(nextStop(l, -1)).toEqual({ x: 2200, y: 2036, goal: false });
    expect(nextStop(l, l.checkpoints!.length - 1)).toEqual({ x: 3330, y: 260, goal: true });
    expect(nextStop(arenaLevels()[0]!, -1)).toBeNull();
    expect(nextStop(levelById('snow-32')!, -1)).toBeNull();
  });

  test('一直往前走：不出来', () => {
    const w = new Wayfind();
    walk(w, 3000, 120, 20);
    expect(w.alpha).toBe(0);
  });

  test('LOST_S 秒没有更近（站着、走反了）才出来，又往前走就收起来', () => {
    const w = new Wayfind();
    walk(w, 2000, 0, LOST_S - 0.2);
    expect(w.alpha).toBe(0);
    const d = walk(w, 2000, -80, 1);
    expect(w.alpha).toBe(1);
    // 走反了一段再掉头：要比最近的时候还近才算往前
    walk(w, d, 80, 0.5);
    expect(w.alpha).toBe(1);
    walk(w, 1950, 120, 0.6);
    expect(w.alpha).toBe(0);
  });

  test('看得见就不用指；换了下一个从头数；躺着、结算收起来', () => {
    const w = new Wayfind();
    walk(w, 500, 0, LOST_S + 2, false);
    expect(w.alpha).toBe(0);
    walk(w, 500, 0, 0.5);
    expect(w.alpha).toBe(1);
    walk(w, 900, 0, 1, true, 'b');
    expect(w.alpha).toBe(0);
    walk(w, 900, 0, LOST_S, true, 'b');
    expect(w.alpha).toBeGreaterThan(0.5);
    w.rest();
    expect(w.alpha).toBe(0);
  });
});
