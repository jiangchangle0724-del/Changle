/**
 * 菜单开着的时候，抓着的手不松（12-22）。以前一开菜单手套就当松开了：一个人玩，吊在半空按暂停、或者切出去回条微信，
 * 回来一按「接着玩」就掉下去；和别人一起玩，菜单一开就掉。现在那只手接着抓，菜单关上以后再多抓 GRACE 毫秒，
 * 手套上一圈在闪，好把拇指放回去；关上以后自己按了那只手套，就交还给他。手滑了、被扯开了、摔了，也就不抓了。
 */
export const GRACE = 3000;

export type Pair = [boolean, boolean];

export class Keep {
  /** 正替他抓着的是哪只手。 */
  readonly hands: Pair = [false, false];
  /** 抓到什么时候；菜单还开着是 Infinity。 */
  private until = 0;

  /** 菜单打开了：这时候抓着的是哪几只。 */
  start(grips: readonly boolean[]): void {
    this.hands[0] = !!grips[0];
    this.hands[1] = !!grips[1];
    this.until = Infinity;
  }

  /** 菜单关上了。 */
  end(now: number): void {
    this.until = now + GRACE;
  }

  /** 每帧：手套按没按、这只手现在抓着没有 → 当他按没按。 */
  apply(l: boolean, r: boolean, grips: readonly boolean[], now: number): Pair {
    const one = (k: 0 | 1, down: boolean): boolean => {
      if (!grips[k] || now >= this.until || (down && this.until !== Infinity)) this.hands[k] = false;
      return down || this.hands[k];
    };
    return [one(0, l), one(1, r)];
  }
}
