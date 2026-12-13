import { expect, test } from 'vitest';
import type { LightDef } from '../physics/level';
import { lightAt } from '../physics/motion';

test('moving light uses a shared time clock and returns to its start after a full loop', () => {
  const light: LightDef = { path: [{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 400 }], speed: 100, r: 180, loop: true };
  // 300 + 400 + 500 px at 100 px/s, including the closing leg.
  expect(lightAt(light, 12)).toEqual(lightAt(light, 0));
  expect(lightAt(light, 1.5)).toEqual({ x: 150, y: 0 });
  expect(lightAt(structuredClone(light), 4)).toEqual(lightAt(light, 4));
  expect(lightAt({ ...light, phase: 1.5 }, 0)).toEqual(lightAt(light, 1.5));
  expect(lightAt(light, -12)).toEqual(lightAt(light, 0));
  expect(lightAt({ ...light, path: [] }, 4)).toEqual({ x: 0, y: 0 });
});
