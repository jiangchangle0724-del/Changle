/**
 * 到顶了，举手欢呼（3.0）。赢的那一下物理就停了，胳膊停在最后抓着的样子，身子却在跳：看着像粘在地上。
 * 这里接着画：手从停住的地方甩上去举过头顶，左右挥，比身子慢半拍。只管画，不碰物理。
 * 这里不引 Pixi，测试直接测。
 */
import { CFG } from '../physics/config';
import type { Pt } from '../physics/level';

const R = CFG.bodyR;
/** 跳多高。 */
export const HOP = 26;
/** 手从停住的地方举到头顶要多久（秒）。 */
export const RAISE_S = 0.26;

/** 赢了的人：两只手各拿没拿东西，脚下的台子在哪（下面没有就是 null，留在原地跳）。 */
export interface WinPose {
  full: readonly boolean[];
  floor: number | null;
}

/** 这一刻跳了多高：hop 是一直往前走的相位。 */
export const hopAt = (hop: number): number => Math.abs(Math.sin(hop)) * HOP;

/** 冲过头一点再回来。 */
const back = (t: number): number => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

/**
 * 一只胳膊（肩、两个肘、手）。from 是物理停住的样子，side 是哪边（-1 左、1 右），at 是身子画在哪，
 * hop 是跳的相位，rise 是举了多少（0 刚赢，1 举好了）。
 */
export function cheerArm(from: readonly Pt[], side: -1 | 1, at: Pt, hop: number, rise: number): Pt[] {
  if (rise <= 0 || from.length < 2) return from.map((p) => ({ ...p }));
  // 手比身子慢半拍：身子往上，手还在下面一点
  const lag = hopAt(hop) - hopAt(hop - 0.5);
  const sway = Math.sin(hop + side * 0.7) * 11;
  const s: Pt = { x: at.x + side * R * 0.76, y: at.y + 1 };
  const up: Pt[] = [
    s,
    { x: s.x + side * 21, y: s.y - 9 + lag * 0.3 },
    { x: s.x + side * 27 + sway * 0.4, y: s.y - 39 + lag * 0.7 },
    { x: s.x + side * 17 + sway, y: s.y - 71 + lag },
  ];
  const k = back(Math.min(1, rise));
  return from.map((p, i) => {
    const q = up[Math.round((i * (up.length - 1)) / (from.length - 1))] as Pt;
    return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k };
  });
}

/** 这只手是不是正拿着东西（托盘、大元宝、钥匙……）：拿着的手不举，东西才不会自己浮在半空。 */
export function holding(hand: Pt, props: readonly { kind: string; x: number; y: number; w: number; h: number; angle: number }[]): boolean {
  return props.some((p) => {
    if (p.kind === 'seesaw' || p.kind === 'craft') return false;
    const dx = hand.x - p.x;
    const dy = hand.y - p.y;
    const c = Math.cos(-p.angle);
    const s = Math.sin(-p.angle);
    return Math.abs(dx * c - dy * s) <= p.w / 2 + CFG.handR + 3 && Math.abs(dx * s + dy * c) <= p.h / 2 + CFG.handR + 3;
  });
}
