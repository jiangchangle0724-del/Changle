import { describe, expect, it } from 'vitest';
import type { Level } from '../physics/level';
import { alongOf, knotsOf } from './hud';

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
});
