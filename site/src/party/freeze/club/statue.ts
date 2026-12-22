/**
 * 木头人蹦迪 · the twelve freeze poses as a 团子 strikes them (Dec 21). People copy the pictogram
 * (poses.tsx); the toys, with stubby arms and no legs to speak of, do their best. In the order of
 * poses.tsx's POSES. Arms: 0 down, half way out to the side, 1 up.
 */
import type { Pose } from "../../dj/crowd/moves";

export type Statue = Pose & { /** one foot off the floor */ foot: number };

const P = (left: number, right: number, more: Partial<Statue> = {}): Statue => ({ x: 0, y: 0, squash: 0, lean: 0, nod: 0, turn: 0, left, right, open: 0, foot: 0, ...more });

export const STATUES: Statue[] = [
  P(0.52, 0.52, { foot: 1, lean: -0.1 }), // 金鸡独立
  P(0.24, 1, { lean: 0.24, nod: 0.06, turn: 0.3, foot: 0.5 }), // 超人起飞
  P(1, 1, { nod: -0.1, open: 0.7 }), // 举手投降
  P(0.12, 0.94, { lean: -0.2, turn: -0.18 }), // 迪斯科指天
  P(0.46, 0.46, { nod: 0.14 }), // 稻草人
  P(0.16, 0.78, { lean: 0.13, nod: -0.14, turn: 0.32 }), // 自拍
  P(0.74, 0.74, { squash: 0.13 }), // 大力士
  P(0.98, 0.98, { foot: 0.7, lean: 0.07, turn: 0.42 }), // 芭蕾
  P(0.1, 0.92, { lean: 0.05, nod: 0.05 }), // 招财猫
  P(0.5, 0.42, { squash: 0.27, turn: -0.32 }), // 扎马步
  P(0.2, 0.72, { lean: 0.3 }), // 小茶壶
  P(0.6, 0.44, { squash: 0.16, lean: 0.2, turn: 0.72 }), // 冲浪
];

/** Someone's own version of a pose: nobody strikes it quite the same (`seed` 0 to 1). */
export function statueOf(pose: number, seed: number): Statue | null {
  const s = STATUES[pose];
  if (!s) return null;
  const k = (n: number) => ((seed * 97.3 * n) % 1) * 2 - 1;
  return { ...s, lean: s.lean + 0.05 * k(1.3), turn: s.turn + 0.14 * k(2.1), nod: s.nod + 0.04 * k(3.7), left: Math.min(1, Math.max(0.04, s.left + 0.05 * k(4.9))), right: Math.min(1, Math.max(0.04, s.right + 0.05 * k(5.3))) };
}
