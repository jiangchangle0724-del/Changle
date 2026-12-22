import { describe, expect, it } from 'vitest';
import { CFG } from '../physics/config';
import { cheerArm, holding, HOP, hopAt } from './cheer';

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
});
