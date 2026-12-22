import { describe, expect, test } from 'vitest';
import { CoachSteps, SWAPS } from './coach-steps';

const DT = 1 / 60;
const run = (c: CoachSteps, secs: number, i: { ax?: number; ay?: number; l?: boolean; r?: boolean }): number => {
  let n = 0;
  for (let t = 0; t < secs; t += DT) if (c.feed({ ax: i.ax ?? 0, ay: i.ay ?? 0, hold: [!!i.l, !!i.r] }, DT)) n++;
  return n;
};

describe('教学看手上做到了没有', () => {
  test('一步一步：推住、抓住、换着手抓四下', () => {
    const c = new CoachSteps();
    run(c, 2, {});
    expect(c.step).toBe('reach');
    expect(c.stuck).toBeGreaterThan(1.9);
    run(c, 0.2, { ax: 1 });
    expect(c.step, '碰一下不算').toBe('reach');
    run(c, 0.5, { ax: 1 });
    expect(c.step).toBe('grab');
    expect(c.stuck).toBeLessThan(0.5);
    run(c, 0.4, { ax: 1, r: true });
    expect(c.step).toBe('swap');
    for (let k = 0; k < SWAPS; k++) {
      expect(c.step).toBe('swap');
      run(c, 0.15, { ax: 1 });
      run(c, 0.3, { ax: 1, l: k % 2 === 0, r: k % 2 === 1 });
    }
    expect(c.step).toBe('done');
  });
  test('推错了边不算会推；学到后面方向松了就提醒，推回去就收起来', () => {
    const c = new CoachSteps();
    run(c, 1, { ay: -1 });
    run(c, 1, { ax: -1 });
    expect(c.step, '往上推、往左推都抓不到前面').toBe('reach');
    run(c, 0.5, { ax: 0.8, ay: 0.5 });
    expect(c.step, '斜着往右下推也行').toBe('grab');
    run(c, 0.6, {});
    expect(c.slack, '松一下手不唠叨').toBe(false);
    expect(run(c, 0.6, {}), '该提醒的那一下要重画').toBe(1);
    expect(c.slack).toBe(true);
    expect(run(c, 0.1, { ax: 1 })).toBe(1);
    expect(c.slack).toBe(false);
    expect(c.step).toBe('grab');
    const left = new CoachSteps(-1);
    run(left, 0.5, { ax: -1 });
    expect(left.step, '往左走的关反过来').toBe('grab');
  });
  test('老用同一只手不算换手', () => {
    const c = new CoachSteps();
    run(c, 0.5, { ax: 1 });
    run(c, 0.4, { ax: 1, l: true });
    for (let k = 0; k < 6; k++) {
      run(c, 0.2, { ax: 1 });
      run(c, 0.3, { ax: 1, l: true });
    }
    expect(c.swaps).toBe(0);
    expect(c.step).toBe('swap');
  });
  test('两只手一直有一只抓着、滚着换也算；会玩的人一上手几秒就过了', () => {
    const c = new CoachSteps();
    run(c, 0.1, { ax: 1, l: true });
    expect(c.step, '已经在抓，不再教推').toBe('grab');
    run(c, 0.3, { ax: 1, l: true });
    for (let k = 0; k < SWAPS; k++) {
      run(c, 0.1, { ax: 1, l: true, r: true });
      run(c, 0.2, { ax: 1, l: k % 2 === 1, r: k % 2 === 0 });
    }
    expect(c.step).toBe('done');
  });
});
