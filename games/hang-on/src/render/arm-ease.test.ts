import { describe, expect, test } from 'vitest';
import { ArmEase, EASE_S } from './arm-ease';

const body = { x: 100, y: 100 };
const down = [{ x: 86, y: 92 }, { x: 70, y: 120 }, { x: 60, y: 140 }, { x: 50, y: 160 }];
const up = [{ x: 86, y: 92 }, { x: 100, y: 70 }, { x: 120, y: 50 }, { x: 150, y: 30 }];
const hand = (pts: { x: number; y: number }[]) => pts[pts.length - 1]!;

describe('卡住的手摆回来，画面上缩过去', () => {
  test('记号没变：手挪得再快也照物理画', () => {
    const e = new ArmEase();
    expect(e.at(down, 0, body, 1 / 60)).toBe(down);
    expect(e.at(up, 0, body, 1 / 60)).toBe(up);
  });

  test('记号变了：从原来的样子缩到新的样子，EASE_S 秒到位，每一帧都比上一帧近', () => {
    const e = new ArmEase();
    e.at(down, 0, body, 1 / 60);
    const first = hand(e.at(up, 1, body, 1 / 60));
    expect(first, '头一帧还在原来的地方，不闪').toEqual(hand(down));
    let last = Infinity;
    for (let t = 0; t < EASE_S + 0.02; t += 1 / 60) {
      const h = hand(e.at(up, 1, body, 1 / 60));
      const d = Math.hypot(h.x - 150, h.y - 30);
      expect(d).toBeLessThanOrEqual(last);
      last = d;
    }
    expect(last).toBe(0);
    expect(e.at(up, 1, body, 1 / 60), '缩完就不再碰').toBe(up);
  });

  test('缩的时候身子在动：跟着身子走', () => {
    const e = new ArmEase();
    e.at(down, 0, body, 1 / 60);
    const moved = { x: 110, y: 104 };
    const h = hand(e.at(up.map((q) => ({ x: q.x + 10, y: q.y + 4 })), 1, moved, 1 / 60));
    expect(h).toEqual({ x: hand(down).x + 10, y: hand(down).y + 4 });
  });

  test('复活（身子到了别处）、减弱动效：直接画新的', () => {
    const e = new ArmEase();
    e.at(down, 0, body, 1 / 60);
    const there = up.map((q) => ({ x: q.x + 900, y: q.y }));
    expect(e.at(there, 1, { x: 1000, y: 100 }, 1 / 60)).toBe(there);
    const r = new ArmEase();
    r.at(down, 0, body, 1 / 60, true);
    expect(r.at(up, 1, body, 1 / 60, true)).toBe(up);
  });
});
