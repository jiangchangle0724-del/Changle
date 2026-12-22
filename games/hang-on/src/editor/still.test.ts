import { describe, expect, it } from 'vitest';
import { cleanCustom } from '../custom';
import type { Level } from '../physics/level';
import { createSim } from '../physics/world';
import { Still } from './still';

const everything = cleanCustom(
  {
    name: '样样都有',
    world: 'kitchen',
    w: 2560,
    h: 720,
    spawn: { x: 120, y: 560 },
    goal: { x: 2380, y: 440, w: 120, h: 160 },
    checkpoints: [{ x: 1300, y: 560 }],
    rects: [{ x: 0, y: 620, w: 2560, h: 100, material: 'wood' }],
    ropes: [{ anchor: { x: 700, y: 100 }, segments: 8, segLen: 22 }],
    springs: [{ x: 500, y: 500, w: 90, h: 120 }],
    fading: [{ x: 900, y: 420, w: 140, h: 24 }],
    hazards: [{ x: 1000, y: 596, w: 120, h: 24, kind: 'hot' }],
    crates: [{ x: 1200, y: 540, w: 80, h: 80 }],
    boulders: [{ x: 1500, y: 560, r: 56 }],
  },
  'custom-test',
) as Level;

describe('编辑时的画面', () => {
  it('每一串和真的一局一样长、一样的种类、停在一样的地方', async () => {
    const real = await createSim(everything, 1, { mode: 'climb' });
    const still = new Still(everything);
    const near = (a: number, b: number): void => expect(Math.abs(a - b)).toBeLessThanOrEqual(1);
    expect(still.props.map((p) => p.kind)).toEqual(real.props.map((p) => p.kind));
    still.props.forEach((p, i) => {
      const q = real.props[i]!;
      near(p.x, q.x);
      near(p.y, q.y);
      near(p.w, q.w);
      near(p.h, q.h);
    });
    expect(still.ropes.length).toBe(real.ropes.length);
    near(still.ropes[0]!.anchor.x, real.ropes[0]!.anchor.x);
    near(still.ropes[0]!.pts.length, real.ropes[0]!.pts.length);
    expect(still.fadings.length).toBe(real.fadings.length);
    expect(still.springs.length).toBe(real.springs.length);
    expect(still.players.length).toBe(1);
    real.destroy();
  });
});
