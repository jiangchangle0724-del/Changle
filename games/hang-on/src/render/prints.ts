/**
 * 手印（12-24）：看完陪练做的那一遍，他抓过的地方留着一个个手套印，左手蓝、右手橙，跟着往上抓就是；
 * 下一个该抓的最亮，一圈光慢慢散开。走过了的自己淡掉。压在台子上、人后面。
 */
import type { Graphics } from 'pixi.js';
import type { Pt } from '../physics/level';
import { GLOVES } from '../look';
import { hex, OUTLINE } from './art';

export interface PrintView extends Pt {
  hand: 0 | 1;
  at: number;
}
interface Drawn extends PrintView {
  a: number;
}

export class Prints {
  private list: Drawn[] = [];

  /**
   * want：现在该有哪几个，按先后排好。lead：第一个是下一个该抓的，亮一点、散一圈光（他正做着的时候不用）。
   * t：第几秒（那圈光照它走）；still：减弱动效，不散光。
   */
  draw(g: Graphics, want: readonly PrintView[], lead: boolean, dt: number, t: number, still: boolean): void {
    if (!want.length && !this.list.length) return;
    g.clear();
    for (const p of want) if (!this.list.some((q) => q.at === p.at && q.hand === p.hand)) this.list.push({ ...p, a: 0 });
    const next = lead ? want[0] : undefined;
    for (const p of this.list) {
      const on = want.some((q) => q.at === p.at && q.hand === p.hand);
      const first = on && p.at === next?.at && p.hand === next.hand;
      p.a += ((on ? (first || !lead ? 0.95 : 0.5) : 0) - p.a) * Math.min(1, dt * (on ? 6 : 10));
      if (p.a > 0.02) print(g, p, first && !still ? (t * 0.8) % 1 : null);
    }
    this.list = this.list.filter((p) => p.a > 0.02 || want.some((q) => q.at === p.at && q.hand === p.hand));
  }
  clear(g: Graphics): void {
    this.list = [];
    g.clear();
  }
}

/** 一个手套印：掌心、拇指，粗墨线；ring：那圈光散到几成了。 */
function print(g: Graphics, p: Drawn, ring: number | null): void {
  const color = hex(GLOVES[p.hand]);
  const side = p.hand ? -1 : 1;
  if (ring !== null) g.circle(p.x, p.y, 13 + ring * 17).stroke({ width: 4 * (1 - ring) + 1, color, alpha: (1 - ring) * 0.8 * p.a });
  const thumb = { x: p.x + side * 9.5, y: p.y + 1.5 };
  g.circle(thumb.x, thumb.y, 7).circle(p.x, p.y, 13).fill({ color: OUTLINE, alpha: 0.75 * p.a });
  g.circle(thumb.x, thumb.y, 4.4).fill({ color, alpha: p.a });
  g.circle(p.x, p.y, 10.2).fill({ color, alpha: p.a });
  g.ellipse(p.x - 3, p.y - 4, 4, 2.6).fill({ color: 0xffffff, alpha: 0.42 * p.a });
}
