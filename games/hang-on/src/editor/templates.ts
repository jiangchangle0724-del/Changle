/**
 * 新的一关从哪儿开始：一块空地，或者五个搭好的样子（改起来比从头搭容易）。
 * 都过一遍 cleanCustom，和自己搭的一样；`model.test.ts` 查每一个都能开局。
 */
import { cleanCustom } from '../custom';
import type { Level } from '../physics/level';
import { starter } from './model';

export interface Template {
  id: string;
  zh: string;
  en: string;
  make(): Level;
}

const build = (o: Record<string, unknown>): Level => cleanCustom({ name: '', ...o }, 'custom-draft') as Level;
const at = (x: number, y: number, w: number, h: number, material: string, kind = 'ground'): Record<string, unknown> => ({ x, y, w, h, kind, material });
const peg = (x: number, y: number, material: string): Record<string, unknown> => at(x - 20, y - 8, 40, 16, material, 'peg');

export const TEMPLATES: readonly Template[] = [
  { id: 'blank', zh: '空地', en: 'Empty', make: starter },
  {
    id: 'stairs',
    zh: '爬台阶',
    en: 'Steps',
    make: () =>
      build({
        world: 'house',
        w: 2560,
        h: 720,
        spawn: { x: 140, y: 560 },
        goal: { x: 2360, y: 120, w: 120, h: 160 },
        checkpoints: [{ x: 1160, y: 360 }, { x: 1880, y: 180 }],
        rects: [at(0, 620, 520, 100, 'brick'), at(640, 520, 280, 60, 'wood'), at(1020, 420, 280, 60, 'wood'), at(1400, 330, 260, 60, 'brick'), at(1760, 240, 260, 60, 'wood'), at(2160, 280, 400, 440, 'brick'), peg(580, 440, 'metal'), peg(1340, 220, 'metal')],
        crates: [{ x: 760, y: 440, w: 80, h: 80, material: 'wood' }],
        fading: [{ x: 1460, y: 180, w: 140, h: 24, material: 'wood', on: 4, off: 2, phase: 0 }],
      }),
  },
  {
    id: 'tower',
    zh: '高塔',
    en: 'Tower',
    make: () =>
      build({
        world: 'space',
        w: 1280,
        h: 1440,
        spawn: { x: 180, y: 1280 },
        goal: { x: 220, y: 220, w: 120, h: 160 },
        checkpoints: [{ x: 960, y: 1080 }, { x: 960, y: 760 }, { x: 300, y: 600 }],
        rects: [
          at(0, 1340, 1280, 100, 'hull'),
          at(0, 200, 40, 1140, 'metal', 'wall'),
          at(1240, 200, 40, 1140, 'metal', 'wall'),
          at(780, 1140, 360, 40, 'hull'),
          at(140, 980, 360, 40, 'hull'),
          at(780, 820, 360, 40, 'hull'),
          at(140, 660, 360, 40, 'hull'),
          at(780, 500, 360, 40, 'hull'),
          at(120, 380, 440, 40, 'hull'),
          peg(640, 1080, 'metal'),
          peg(640, 760, 'metal'),
          peg(660, 450, 'metal'),
        ],
        fading: [{ x: 570, y: 930, w: 140, h: 24, material: 'metal', on: 4, off: 2, phase: 0 }, { x: 570, y: 610, w: 140, h: 24, material: 'metal', on: 4, off: 2, phase: 3 }],
        hazards: [{ x: 1000, y: 480, w: 120, h: 20, kind: 'zap' }],
      }),
  },
  {
    id: 'ropes',
    zh: '荡绳子',
    en: 'Rope swing',
    make: () =>
      build({
        world: 'van',
        w: 2560,
        h: 720,
        spawn: { x: 140, y: 440 },
        goal: { x: 2360, y: 340, w: 120, h: 160 },
        checkpoints: [{ x: 1260, y: 480 }],
        rects: [at(0, 500, 480, 220, 'metal'), at(1080, 540, 380, 180, 'wood'), at(2060, 500, 500, 220, 'metal')],
        ropes: [{ anchor: { x: 600, y: 100 }, segments: 14, segLen: 22 }, { anchor: { x: 840, y: 100 }, segments: 15, segLen: 22 }, { anchor: { x: 1600, y: 120 }, segments: 14, segLen: 22 }, { anchor: { x: 1860, y: 100 }, segments: 15, segLen: 22 }],
        hazards: [{ x: 500, y: 690, w: 560, h: 30, kind: 'spike' }, { x: 1480, y: 690, w: 560, h: 30, kind: 'spike' }],
      }),
  },
  {
    id: 'boulders',
    zh: '推石头',
    en: 'Boulders',
    make: () =>
      build({
        world: 'snow',
        w: 2560,
        h: 720,
        spawn: { x: 140, y: 540 },
        goal: { x: 2360, y: 260, w: 120, h: 160 },
        checkpoints: [{ x: 1260, y: 540 }, { x: 2000, y: 360 }],
        rects: [at(0, 600, 860, 120, 'snow'), at(860, 690, 240, 30, 'ice'), at(1100, 600, 760, 120, 'snow'), at(1860, 420, 700, 300, 'snow')],
        boulders: [{ x: 620, y: 544, r: 56 }, { x: 1500, y: 536, r: 64 }],
        crates: [{ x: 380, y: 520, w: 80, h: 80, material: 'wood' }],
      }),
  },
  {
    id: 'kitchen',
    zh: '火锅阵',
    en: 'Hot pots',
    make: () =>
      build({
        world: 'kitchen',
        w: 2560,
        h: 720,
        spawn: { x: 120, y: 560 },
        goal: { x: 2360, y: 340, w: 120, h: 160 },
        checkpoints: [{ x: 860, y: 560 }, { x: 1420, y: 560 }],
        rects: [at(0, 620, 520, 100, 'metal'), at(520, 680, 260, 40, 'metal'), at(780, 620, 280, 100, 'bamboo'), at(1060, 680, 260, 40, 'metal'), at(1320, 620, 300, 100, 'bamboo'), at(1960, 500, 600, 220, 'metal'), peg(650, 420, 'metal'), peg(1190, 420, 'metal')],
        springs: [{ x: 400, y: 540, w: 90, h: 80, power: 1 }, { x: 1520, y: 540, w: 90, h: 80, power: 1.2 }],
        fading: [{ x: 1720, y: 480, w: 160, h: 24, material: 'ceramic', on: 4, off: 2, phase: 0 }],
        hazards: [{ x: 540, y: 650, w: 220, h: 30, kind: 'hot' }, { x: 1080, y: 650, w: 220, h: 30, kind: 'hot' }],
      }),
  },
];
