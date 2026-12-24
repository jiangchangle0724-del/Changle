/**
 * 陪练（12-24）：今天的每日一关还没有人上榜，就由他陪着，在前面带路：到一处站得住的地方就停下来等你、挥手，
 * 你好一会儿没跟上，他回去再做一遍给你看（怎么走在 src/host/guide.ts）。他不计时、不上榜，第一个到顶的人就是第一名。
 * 他是电脑：爬的是每关录好的单人回放，`npm run guide` 做成 src/guides/关.json，用到哪一关才下哪一关。
 */
import type { Climb } from './climb';
import { tr } from './i18n';
import type { Look } from './look';

export interface GuideRun extends Climb {
  t: number;
  /**
   * 等人的地方：走到第几张停下来、站在哪；等到人了从第几张接着走；下一段要坐升降台、缆车，要等汽柱、摆锤的，那一样
   * 几秒一圈（0 是不用等）：要等它转回录的时候那个样子再走，不然就踩在空气上了。
   */
  stops: [frame: number, x: number, y: number, leave: number, beat: number][];
  /** 从起点出发的那一段要照的钟（没有就不写）。 */
  beat?: number;
  /** 到顶以后站哪儿等。 */
  end: [x: number, y: number];
}

const files = import.meta.glob('./guides/*-*.json', { import: 'default' }) as Record<string, () => Promise<GuideRun>>;

/** 这一关的陪练；没有、下不来是 null。 */
export async function loadGuide(level: string): Promise<GuideRun | null> {
  try {
    return (await files[`./guides/${level}.json`]?.()) ?? null;
  } catch {
    return null;
  }
}

/** 他的样子：一顶厨师帽、两撇胡子，一眼看得出是带人的。 */
export const COACH_LOOK: Look = { hat: 'chef', glasses: 'none', eyes: 'happy', face: 'mustache', arms: 'noodle', voice: 'auto' };
export const coachName = (): string => tr('陪练', 'Coach');
