/**
 * 下一盏灯在哪边（12-22）：长关里路是来回折的，手机上又只看得见自己这一段，Steve 和朋友在汤圆填渠走过头、掉回了最底下。
 * 下一个检查点（没有了就是终点的旗）在画面外面，又有 LOST_S 秒没有离它更近，画面边上就冒出一个小牌子指着它；走近了就收起来。
 * 认得路的人看不见它。
 */
import type { Graphics } from 'pixi.js';
import type { Level, Pt } from '../physics/level';
import { OUTLINE } from './art';

/** 几秒没有更近才指路。 */
export const LOST_S = 6;
/** 比最近的时候又近了这么多（px）才算在往前走。 */
const CLOSER = 40;

/** 该往哪儿走：下一个检查点，都过了就是终点。场地、卷屏（一直往前赶）不指。 */
export function nextStop(level: Level, checkpoint: number): (Pt & { goal: boolean }) | null {
  if (level.arena || level.scroll) return null;
  const c = level.checkpoints?.[checkpoint + 1];
  if (c) return { x: c.x, y: c.y, goal: false };
  const g = level.goal;
  return { x: g.x + g.w / 2, y: g.y + g.h / 2, goal: true };
}

export class Wayfind {
  private key = '';
  private best = Infinity;
  /** 几秒没有更近了。 */
  idle = 0;
  /** 牌子露出来多少，0 到 1。 */
  alpha = 0;

  /** 每帧：key 是在找哪一个（换了就重新算）；d 是离它多远；off 是它在不在画面外面。 */
  update(key: string, d: number, off: boolean, dt: number): number {
    if (key !== this.key) {
      this.key = key;
      this.best = d;
      this.idle = 0;
    }
    if (d < this.best - CLOSER) {
      this.best = d;
      this.idle = 0;
    } else this.idle += dt;
    this.alpha = off && this.idle > LOST_S ? Math.min(1, this.alpha + dt * 4) : Math.max(0, this.alpha - dt * 5);
    return this.alpha;
  }

  /** 倒数、结算、躺着的时候：收起来，从头数。 */
  rest(): void {
    this.key = '';
    this.idle = 0;
    this.alpha = 0;
  }
}

/** 画那个小牌子：奶白的圆，里头一盏亮着的灯或者终点的红旗，尖角指着那边，轻轻往那边点头。电视上大一号（size）。 */
export function drawStop(g: Graphics, at: { x: number; y: number; angle: number }, goal: boolean, alpha: number, t: number, lamp: number, flag: number, size = 1): void {
  const c = Math.cos(at.angle);
  const s = Math.sin(at.angle);
  const nod = t ? Math.sin(t * 4) * 3 * size : 0;
  const pop = (0.6 + 0.4 * alpha) * size;
  const x = at.x + c * nod;
  const y = at.y + s * nod;
  const tip = (d: number, w: number): number[] => [x + c * d * pop, y + s * d * pop, x + c * 5 - s * w * pop, y + s * 5 + c * w * pop, x + c * 5 + s * w * pop, y + s * 5 - c * w * pop];
  const R = 17 * pop;
  g.poly(tip(33, 15)).fill({ color: OUTLINE, alpha });
  g.circle(x, y, R + 3 * size).fill({ color: OUTLINE, alpha });
  g.poly(tip(27, 10)).fill({ color: 0xffd34d, alpha });
  g.circle(x, y, R).fill({ color: 0xfff6e6, alpha });
  if (goal) {
    g.moveTo(x - 6 * pop, y + 10 * pop).lineTo(x - 6 * pop, y - 10 * pop).stroke({ width: 2.6 * pop, color: OUTLINE, alpha, cap: 'round' });
    g.poly([x - 5 * pop, y - 10 * pop, x + 10 * pop, y - 7 * pop, x + 6 * pop, y - 3.5 * pop, x + 10 * pop, y, x - 5 * pop, y + 1 * pop]).fill({ color: flag, alpha }).stroke({ width: 1.8 * pop, color: OUTLINE, alpha, join: 'round' });
    return;
  }
  // 灯：一圈光、一个灯罩
  g.circle(x, y, 12.5 * pop).fill({ color: lamp, alpha: 0.35 * alpha });
  g.moveTo(x, y + 12 * pop).lineTo(x, y + 6 * pop).stroke({ width: 2.6 * pop, color: OUTLINE, alpha, cap: 'round' });
  g.circle(x, y - 1 * pop, 7 * pop).fill({ color: lamp, alpha }).stroke({ width: 2.2 * pop, color: OUTLINE, alpha });
  g.circle(x - 2.2 * pop, y - 3.4 * pop, 2 * pop).fill({ color: 0xffffff, alpha: 0.85 * alpha });
}
