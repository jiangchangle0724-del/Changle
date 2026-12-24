/**
 * 按一下的键（回检查点、道具、叫无人机）：连发一小会儿，不可靠通道丢一两条也送得到；主机一秒里只算一次。
 * 照时间算，不照帧算（12-24）：以前连发 12 帧，慢的手机 12 帧要两秒多，按一下「回检查点」摔两三次；
 * 刚按完这一局就完了，剩下的几帧还会带到下一局，一开局先摔一次。
 */
export type Act = 'back' | 'item' | 'summon';

/** 同时按了几个：回检查点最先，再是道具，叫无人机跟在后面。 */
const ORDER: readonly Act[] = ['back', 'item', 'summon'];
/** 从发第一条起连发多久；再慢的手机也发够 LEAST 条。 */
const FOR = 200;
const LEAST = 3;
/** 按下去过了这么久就不发了：短过主机「一秒算一次」的那一秒，怎么都不会算成两次。 */
const STALE = 900;

export class Presses {
  private readonly on = new Map<Act, { at: number; from: number | null; sent: number }>();

  press(act: Act, now: number): void {
    this.on.set(act, { at: now, from: null, sent: 0 });
  }

  /** 这一帧带哪个。 */
  next(now: number): Act | undefined {
    for (const act of ORDER) {
      const p = this.on.get(act);
      if (!p) continue;
      p.from ??= now;
      if (now - p.at > STALE || (p.sent >= LEAST && now - p.from >= FOR)) {
        this.on.delete(act);
        continue;
      }
      p.sent++;
      return act;
    }
    return undefined;
  }

  /** 不在玩了：没发完的不留到下一局。 */
  clear(): void {
    this.on.clear();
  }
}
