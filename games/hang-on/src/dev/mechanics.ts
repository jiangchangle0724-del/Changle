/** Four playable C22 fixtures; intentionally outside levels/ and the production pool. */
import type { Level } from '../physics/level';

export function mechanicsScene(id: string | null, world = 'kitchen'): Level | null {
  if (!['ingot', 'bouncer', 'dart', 'tether'].includes(id ?? '')) return null;
  const level: Level = {
    id: `c22-${id}`, v2: true, world, w: 1400, h: 900,
    name: { zh: '新机关练习', en: 'Mechanics practice' },
    spawn: { x: 240, y: 580 }, goal: { x: 1160, y: 470, w: 180, h: 150 },
    rects: [
      { x: 0, y: 620, w: 550, h: 280, kind: 'ground' },
      { x: 820, y: 620, w: 580, h: 280, kind: 'ground' },
      { x: 600, y: 340, w: 100, h: 22, kind: 'peg' },
    ],
    checkpoints: [{ x: 950, y: 585 }], deathY: 940,
  };
  if (id === 'ingot') level.ingot = { x: 320, y: 570, required: true };
  if (id === 'bouncer') level.bouncers = [{ x: 510, y: 590, w: 140, angle: 35, power: 1000 }];
  if (id === 'dart') {
    level.darts = [{ x: 80, y: 490, vx: 650, vy: 0, period: 2, phase: 0 }];
    level.rects.push({ x: 360, y: 440, w: 150, h: 24, kind: 'peg' });
  }
  if (id === 'tether') level.tethers = [[0, 1]];
  return level;
}
