/** 编辑器里的字，中英两套（工具、材料、世界、每样东西叫什么）。 */
import type { CustomWorld } from '../custom';
import type { ArtName } from './tool-art';
import type { HazardKind, Material, Ref, Tool } from './model';

/** 工具栏上的一格：要命的三种各占一格，点了直接画，不用再挑种类。 */
export interface Pick {
  id: ArtName;
  tool: Tool;
  hazard?: HazardKind;
  zh: string;
  en: string;
  hintZh: string;
  hintEn: string;
}
const one = (id: ArtName, tool: Tool, zh: string, en: string, hintZh: string, hintEn: string, hazard?: HazardKind): Pick => ({ id, tool, zh, en, hintZh, hintEn, ...(hazard ? { hazard } : {}) });

export const GROUPS: readonly { zh: string; en: string; picks: readonly Pick[] }[] = [
  {
    zh: '',
    en: '',
    picks: [
      one('select', 'select', '选', 'Select', '点一样东西拖着挪，拉圆点改大小；拖空的地方挪画面', 'Drag a piece to move it, pull a dot to resize; drag empty space to look around'),
      one('erase', 'erase', '擦掉', 'Erase', '点哪样擦哪样', 'Tap a piece to erase it'),
      one('rect', 'rect', '台子', 'Platform', '按住拖出一块台子；底下挑材料，冰是滑的', 'Drag to draw a platform; pick what it is made of below'),
    ],
  },
  {
    zh: '抓着荡的',
    en: 'To hang on to',
    picks: [
      one('peg', 'peg', '把手', 'Handle', '点一下放一根把手，抓着能荡', 'Tap to place a handle to swing from'),
      one('rope', 'rope', '绳子', 'Rope', '点一下挂一根绳子；拉底下的圆点改长短', 'Tap to hang a rope; pull the dot at its end to change the length'),
      one('cookie', 'cookie', '饼干', 'Cookie', '拖出一块饼干：一会儿在，一会儿不见', 'Drag to draw a cookie: it comes and goes'),
    ],
  },
  {
    zh: '从哪到哪',
    en: 'The way',
    picks: [
      one('spawn', 'spawn', '出生点', 'Start', '点一下，大家从这里出发', 'Tap where everyone starts'),
      one('checkpoint', 'checkpoint', '检查点', 'Flag', '点一下插一面小旗：摔下去从最近的旗子回来', 'Tap to plant a flag: whoever falls comes back at the last one'),
      one('goal', 'goal', '终点', 'Goal', '点一下插大旗：到这里就过关', 'Tap to plant the big flag: reach it to win'),
    ],
  },
  {
    zh: '好玩的',
    en: 'Toys',
    picks: [
      one('spring', 'spring', '弹簧', 'Spring', '拖出一个弹簧：站上去弹得老高', 'Drag to draw a spring: step on it and up you go'),
      one('crate', 'crate', '箱子', 'Crate', '点一下放一个箱子：能推、能抓、能垫脚', 'Tap to place a crate: push it, grab it, stand on it'),
      one('boulder', 'boulder', '大石头', 'Boulder', '点一下放一块大石头：又圆又重，几个人一起推', 'Tap to place a boulder: round and heavy, push it together'),
    ],
  },
  {
    zh: '碰到就摔',
    en: 'Ouch',
    picks: [
      one('spike', 'spike', '尖刺', 'Spikes', '拖出一排尖刺：碰到就摔', 'Drag to draw spikes: touch them and you fall', 'spike'),
      one('hot', 'spike', '烫的', 'Hot', '拖出一片滚烫的：碰到就摔', 'Drag to draw something scalding: touch it and you fall', 'hot'),
      one('zap', 'spike', '漏电', 'Electric', '拖出一片漏电的：碰到就摔', 'Drag to draw something electric: touch it and you fall', 'zap'),
    ],
  },
];
export const PICKS: readonly Pick[] = GROUPS.flatMap((g) => g.picks);

export const MAT_TEXT: Record<Material, { zh: string; en: string }> = {
  wood: { zh: '木头', en: 'Wood' },
  cloth: { zh: '桌布', en: 'Cloth' },
  ceramic: { zh: '青花瓷', en: 'China' },
  metal: { zh: '钢板', en: 'Steel' },
  bamboo: { zh: '蒸笼', en: 'Bamboo' },
  brick: { zh: '青砖', en: 'Brick' },
  snow: { zh: '雪', en: 'Snow' },
  ice: { zh: '冰（滑）', en: 'Ice' },
  hull: { zh: '舱壁', en: 'Hull' },
  noodle: { zh: '面条', en: 'Noodle' },
};
export const WORLD_TEXT: Record<CustomWorld, { zh: string; en: string }> = {
  table: { zh: '年夜饭桌', en: 'Dinner table' },
  van: { zh: '温哥华', en: 'Vancouver' },
  kitchen: { zh: '后厨', en: 'Kitchen' },
  snow: { zh: '雪山', en: 'Snowy peak' },
  house: { zh: '老宅', en: 'Old house' },
  space: { zh: '太空站', en: 'Space station' },
};
export const LIST_TEXT: Record<Ref['list'], { zh: string; en: string }> = {
  rects: { zh: '台子', en: 'Platform' },
  springs: { zh: '弹簧', en: 'Spring' },
  fading: { zh: '饼干', en: 'Cookie' },
  hazards: { zh: '碰到就摔', en: 'Ouch' },
  crates: { zh: '箱子', en: 'Crate' },
  boulders: { zh: '大石头', en: 'Boulder' },
  ropes: { zh: '绳子', en: 'Rope' },
  checkpoints: { zh: '检查点', en: 'Checkpoint' },
  spawn: { zh: '出生点', en: 'Start' },
  goal: { zh: '终点', en: 'Goal' },
};
