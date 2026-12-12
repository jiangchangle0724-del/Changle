/** Four playable C22 fixtures; intentionally outside levels/ and the production pool. */
import type { Level } from '../physics/level';

export function mechanicsScene(id: string | null, world?: string): Level | null {
  if (['fog', 'flour', 'grill', 'gull'].includes(id ?? '')) return mechanicsBScene(id!, world ?? (id === 'fog' || id === 'gull' ? 'van' : 'kitchen'));
  if (!['ingot', 'bouncer', 'dart', 'tether'].includes(id ?? '')) return null;
  const level: Level = {
    id: `c22-${id}`, v2: true, world: world ?? 'kitchen', w: 1400, h: 900,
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

/** C30 practice scenes stay out of the production level and replay pools. */
function mechanicsBScene(id: string, world: string): Level {
  const names: Record<string, { zh: string; en: string }> = {
    fog: { zh: '雾里听钟', en: 'Bells in the fog' },
    flour: { zh: '撒面粉找台阶', en: 'Flour reveals the way' },
    grill: { zh: '从烤网上方扔过去', en: 'Throw over the grill' },
    gull: { zh: '海鸥扑翅前松手', en: 'Let go before the gull flaps' },
  };
  const level: Level = {
    id: 'c30-' + id, v2: true, world, w: 1400, h: 900,
    name: names[id], spawn: { x: 230, y: 580 },
    goal: { x: 1190, y: 460, w: 170, h: 160 },
    rects: [
      { x: 0, y: 620, w: 450, h: 280, kind: 'ground' },
      { x: 950, y: 620, w: 450, h: 280, kind: 'ground' },
    ],
    checkpoints: [], deathY: 940,
  };
  if (id === 'fog') {
    level.fog = { every: 6, for: 3.5, phase: 0 };
    level.spinners = [{ pivot: { x: 700, y: 500 }, arms: 3, len: 220, h: 20, spin: 0.8, material: 'metal' }];
    level.bells = [{ spinner: 0, angle: 90 }];
    level.rects.push({ x: 560, y: 730, w: 280, h: 26, kind: 'step' });
  }
  if (id === 'flour') {
    level.flour = [{ x: 310, y: 565 }];
    level.rects.push(
      { x: 440, y: 580, w: 160, h: 25, hidden: true, kind: 'step' },
      { x: 630, y: 510, w: 150, h: 25, hidden: true, kind: 'step' },
      { x: 810, y: 565, w: 150, h: 25, hidden: true, kind: 'step' },
    );
  }
  if (id === 'grill') {
    level.rects = [{ x: 0, y: 620, w: 1400, h: 280, kind: 'ground' }];
    level.grills = [{ x: 660, y: 410, w: 44, h: 210 }];
    level.ingot = { x: 320, y: 575, required: true };
    level.flour = [{ x: 410, y: 575 }];
    level.rects.push({ x: 510, y: 510, w: 90, h: 22, kind: 'step' });
    level.checkpoints = [{ x: 510, y: 585 }];
  }
  if (id === 'gull') {
    level.movers = [{ x: 340, y: 500, w: 150, h: 26, path: [{ x: 900, y: 500 }], speed: 120, kind: 'gull', shake: { every: 3, phase: 0 } }];
  }
  return level;
}
