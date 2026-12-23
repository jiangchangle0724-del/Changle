/**
 * 卡住的手被摆回来（physics/world.ts 的 loosen）是一步里的事，照着画就一闪。
 * 画面上让胳膊用 EASE_S 秒从原来的样子缩过去。物理不等它：手当时就已经能抓东西了。
 * 只认物理给的记号（`put` 加了一），平时甩胳膊再快也不碰。
 */
import type { Pt } from '../physics/level';

/** 几秒缩到位。 */
export const EASE_S = 0.12;
/** 身子一下子挪了这么远（复活、换位置）就不缩：那是另一个地方了。 */
const FAR = 120;

export class ArmEase {
  private put: number | null = null;
  private body: Pt = { x: 0, y: 0 };
  /** 上一帧画的几个点，离身子多远。 */
  private drawn: Pt[] = [];
  private from: Pt[] | null = null;
  private left = 0;

  /** 这一帧该画的几个点；没在缩的时候就是 pts 本身。 */
  at(pts: Pt[], put: number, body: Pt, dt: number, still = false): Pt[] {
    const jumped = Math.hypot(body.x - this.body.x, body.y - this.body.y) > FAR;
    if (this.put !== null && put !== this.put && !still && !jumped && this.drawn.length === pts.length) {
      this.from = this.drawn;
      this.left = EASE_S;
    } else if (still || jumped) this.left = 0;
    this.put = put;
    this.body = { x: body.x, y: body.y };
    let out = pts;
    if (this.left > 0 && this.from) {
      // 先快后慢：剩下的那一截按立方收
      const k = (this.left / EASE_S) ** 3;
      out = pts.map((q, i) => {
        const f = this.from![i] as Pt;
        return { x: q.x + (body.x + f.x - q.x) * k, y: q.y + (body.y + f.y - q.y) * k };
      });
      this.left = Math.max(0, this.left - dt);
    }
    this.drawn = out.map((q) => ({ x: q.x - body.x, y: q.y - body.y }));
    return out;
  }
}
