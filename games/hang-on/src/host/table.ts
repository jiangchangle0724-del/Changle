/**
 * 大屏听着桌子（联机桌，CONTRACTS「联机桌」）：桌子不在玩抓紧了了，大屏和还在这儿的手机就该跟着回去。
 *
 * 主人平常在自己手机上按「大家一起回桌上」，一下就都回去了（pad/main.ts 发 `{ do: 'table' }`）。这里管的是别的走法：他先一个人
 * 回了桌子（按了手机的返回、把页面关了重开），在桌上按「结束这局」。
 *
 * 谁按的算：桌子原来的主人。他还在这边玩着，桌子临时归了没进来的人（人多坐不下，留在桌上看着），那个人按的不算。
 * 主人已经不在这一局里了（12-26：先走了、手机没电了），桌子现在归谁就听谁的，不然谁也收不了这局。
 */
export interface TableInfo {
  exists?: unknown;
  /** 桌上在玩什么。 */
  game?: unknown;
  /** 桌子现在的主人叫什么。 */
  host?: unknown;
}

/** 照房间服务器收拾名字的办法（server/room.ts 的 cleanName）：桌上的名字长一点，进来以后只留 12 个字。 */
export const nameHere = (name: unknown): string => [...(typeof name === 'string' ? name : '').replace(/\s+/g, ' ').trim()].slice(0, 12).join('');

export class TableWatch {
  /** 桌子原来的主人（这边的叫法）。 */
  private owner: string | null = null;
  private moved = 0;

  /**
   * 桌子说了一次（没问到是 null）。playing：这个名字的人还在这一局里玩。
   * stay：没事；ask：看着像是收了，马上再问一遍；go：大家回去。
   */
  hear(t: TableInfo | null, playing: (name: string) => boolean): 'stay' | 'ask' | 'go' {
    // 没问到、桌子没了：不算
    if (!t || t.exists !== true) return 'stay';
    const host = nameHere(t.host);
    if (t.game === 'hangon') {
      this.owner ??= host;
      this.moved = 0;
      return 'stay';
    }
    if (host !== this.owner && this.owner !== null && playing(this.owner)) return 'stay';
    return ++this.moved >= 2 ? 'go' : 'ask';
  }
}
