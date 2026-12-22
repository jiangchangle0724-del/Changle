import { describe, expect, it } from 'vitest';
import { CFG } from '../physics/config';
import { cheerArm, holding, HOP, hopAt, lineUp } from './cheer';

const lying = (side: -1 | 1) => [0, 1, 2, 3].map((i) => ({ x: 100 + side * (20 + i * 28), y: 220 + i * 6 }));

describe('到顶举手', () => {
  it('刚赢的那一下还是物理停住的样子，不跳一下', () => {
    expect(cheerArm(lying(1), 1, { x: 100, y: 200 }, 0, 0)).toEqual(lying(1));
  });
  it('举好了：两只手都在头顶上面，左手在左、右手在右，一路都是', () => {
    for (let k = 0; k < 40; k++) {
      const hop = k * 0.3;
      const at = { x: 100, y: 200 - hopAt(hop) };
      const [l, r] = ([-1, 1] as const).map((s) => cheerArm(lying(s), s, at, hop, 1)[3]!);
      expect(l!.y).toBeLessThan(at.y - CFG.bodyR);
      expect(r!.y).toBeLessThan(at.y - CFG.bodyR);
      expect(r!.x - l!.x).toBeGreaterThan(CFG.bodyR * 1.5);
    }
  });
  it('跳得不超过 HOP', () => {
    for (let k = 0; k < 60; k++) expect(hopAt(k * 0.21)).toBeLessThanOrEqual(HOP);
  });
  it('端着托盘的手不举；跷跷板、飞船不算拿着', () => {
    const tray = { kind: 'tray', x: 300, y: 300, w: 90, h: 12, angle: 0.3 };
    expect(holding({ x: 300 + 45 * Math.cos(0.3), y: 300 + 45 * Math.sin(0.3) }, [tray])).toBe(true);
    expect(holding({ x: 300, y: 380 }, [tray])).toBe(false);
    expect(holding({ x: 300, y: 300 }, [{ ...tray, kind: 'seesaw' }])).toBe(false);
  });
  it('挤成一团的站成一排：次序不变，隔开了，都在台子上', () => {
    const out = lineUp([500, 470, 505, 512], () => true);
    const sorted = [out[1]!, out[0]!, out[2]!, out[3]!];
    for (let k = 1; k < 4; k++) expect(sorted[k]! - sorted[k - 1]!).toBeCloseTo(66);
    // 台子右边到 540：整排往左挪
    const near = lineUp([500, 470, 505, 512], (x) => x <= 540 && x >= 100);
    expect(Math.max(...near)).toBeLessThanOrEqual(540);
    expect(near[0]! - near[1]!).toBeCloseTo(66);
    // 台子只有 160 宽：挤一点
    const tight = lineUp([500, 470, 505, 512], (x) => x >= 420 && x <= 580);
    expect(Math.min(...tight)).toBeGreaterThanOrEqual(420);
    expect(Math.max(...tight)).toBeLessThanOrEqual(580);
  });
  it('本来就站得开的、排不下的不动', () => {
    expect(lineUp([100, 200, 320], () => true)).toEqual([100, 200, 320]);
    expect(lineUp([500, 505, 510, 515], (x) => Math.abs(x - 507) < 20)).toEqual([500, 505, 510, 515]);
    expect(lineUp([42], () => false)).toEqual([42]);
  });
});
