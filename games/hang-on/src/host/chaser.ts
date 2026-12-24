/**
 * 来追我（12-24，src/chase.ts）主机页记的账：链接带来的是谁的影子、现在是不是正在追他、追完把成绩交上去、
 * 把自己最快的一次放上去换一条链接、自己发出去的有没有人来追过。联网和存储在 chase-net.ts，画面和按键在 main.ts。
 */
import type { Chase, ChaseIn, ChaseRow, ChaseView } from '../chase';
import { gapOf } from '../chase';
import { tr } from '../i18n';
import type { Look } from '../look';
import * as net from './chase-net';
import type { Run } from './shadow';

/** 这台设备上玩的人：名字、样子、开没开长辈小孩模式。 */
export interface Me {
  name: string;
  look: Look;
  assist: boolean;
}
export interface ChaserOptions {
  /** 现在大厅里选着、正在闯的是不是这一关，而且就一个人。 */
  solo: (level: string) => boolean;
  /** 现在这一版的指纹（shadow.ts 的 stamp）：和影子的对不上，就是发出来以后改过。 */
  version: (level: string) => string;
  me: () => Me;
  /** 这台设备的随机号（和每日一关的榜同一个），不给别人看。 */
  who: string;
  lang: () => 'zh' | 'en';
  /** 有东西变了（成绩交上去了、有人来追过）：大厅、结算页重画。 */
  changed: () => void;
  now?: () => number;
}

/** 大厅里那一条「有人来追过你」。 */
export interface News {
  id: string;
  level: string;
  text: string;
  look: Look;
  view: ChaseView;
}

const viewOf = (c: Chase, own: boolean): ChaseView => ({ name: c.name, look: c.look, t: c.t, ...(c.assist ? { assist: true as const } : {}), rows: c.rows, of: c.of, won: c.won, ...(own ? { own: true as const } : {}) });

/** 一条链接的两个地址：发给朋友的、图上码里的。 */
export const linksOf = (id: string): { friend: string; qr: string } => ({ friend: net.chaseLink(id, 'friend'), qr: net.chaseLink(id, 'qr') });

/** 新来的人怎么说：一个人就说是谁、快慢几秒，几个人就说几个。 */
export function newsText(fresh: readonly ChaseRow[], mine: number): string {
  const [a] = fresh;
  if (!a) return '';
  if (fresh.length > 1) {
    const won = fresh.filter((r) => r.t < mine).length;
    return won ? tr(`${fresh.length} 个人来追过你，${won} 个追上了`, `${fresh.length} chased you, ${won} caught you`) : tr(`${fresh.length} 个人来追过你，都没追上`, `${fresh.length} chased you, nobody caught you`);
  }
  const d = gapOf(a.t, mine);
  const s = Math.abs(d).toFixed(1);
  return d < 0 ? tr(`${a.name} 追上你了！快 ${s} 秒`, `${a.name} caught you by ${s} s!`) : d > 0 ? tr(`${a.name} 来追过你，差 ${s} 秒`, `${a.name} chased you: ${s} s behind`) : tr(`${a.name} 和你一样快！`, `${a.name} tied with you!`);
}

export class Chaser {
  private c: Chase | null;
  private readonly own: boolean;
  private readonly stale: boolean;
  /** 刚追完的那一次：key 是哪一局（换了局就不算）。 */
  private res: { key: object; id: string; t: number; state: 'sending' | 'done' | 'failed'; rank: number | null; best: number } | null = null;
  /** 放上去过的：同一次、同一个名字和样子，再按一下还是那条链接。 */
  private sent: { key: string; id: Promise<string> } | null = null;
  private fresh: News | null = null;
  private asked = -Infinity;

  constructor(
    came: Chase | null,
    private readonly o: ChaserOptions,
  ) {
    this.c = came;
    this.own = !!came && net.sentList().some((s) => s.id === came.id);
    this.stale = !!came && o.version(came.level) !== came.v;
  }

  /** 追的是别人的影子（不是自己发出去的那条）。 */
  get rival(): boolean {
    return !!this.active && !this.own;
  }
  /** 正在追谁；没在追是 null。 */
  get active(): Chase | null {
    return this.c && this.o.solo(this.c.level) ? this.c : null;
  }
  /** 不追了，自己玩。 */
  leave(): void {
    this.c = null;
    this.o.changed();
  }

  /** 大厅、结算页照着画的那一块；key：结算的是哪一局。 */
  view(key: object | null = null): ChaseView | null {
    const c = this.active;
    if (!c) return null;
    const r = key && this.res?.key === key && this.res.id === c.id ? this.res : null;
    return { ...viewOf(c, this.own), ...(this.stale ? { old: true as const } : {}), ...(r ? { run: { t: r.t, state: r.state, rank: r.rank, best: r.best } } : {}) };
  }

  /** 到顶了：正在追就把成绩交上去（自己发出去的不交：榜上是来追他的人）。 */
  async finish(key: object, t: number): Promise<void> {
    const c = this.active;
    if (!c) return;
    const res = { key, id: c.id, t, state: this.own ? ('done' as const) : ('sending' as const), rank: null, best: t };
    this.res = res;
    this.o.changed();
    if (!this.own) await this.hand(c.id, res);
  }
  /** 同一份成绩再交一次：改了名字，或者刚才没交上去。 */
  async again(): Promise<void> {
    const { c, res } = this;
    if (!c || !res || this.own || res.id !== c.id) return;
    if (res.state === 'failed') {
      this.res = { ...res, state: 'sending' };
      this.o.changed();
    }
    await this.hand(c.id, res);
  }
  private async hand(id: string, res: NonNullable<Chaser['res']>): Promise<void> {
    const me = this.o.me();
    try {
      const a = await net.sendRun(id, { name: me.name, look: me.look, t: res.t, ...(me.assist ? { assist: true } : {}), who: this.o.who });
      if (this.c?.id === id) this.c = { ...this.c, rows: a.rows, of: a.of, won: a.won };
      if (this.res?.key === res.key) this.res = { ...res, state: 'done', rank: a.rank, best: a.best };
    } catch {
      if (this.res?.key === res.key) this.res = { ...res, state: 'failed' };
    }
    this.o.changed();
  }

  /** 把一次成绩的影子放上去，换两条地址：发给朋友的、图上码里的。放不上去就抛。 */
  async link(level: string, run: Run, beat?: string): Promise<{ friend: string; qr: string }> {
    const me = this.o.me();
    const c: ChaseIn = { level, v: run.v, t: run.t, cp: run.cp, d: run.d, name: me.name, look: me.look, ...(run.easy ? { assist: true } : {}), who: this.o.who, lang: this.o.lang(), ...(beat ? { beat } : {}) };
    const key = JSON.stringify([level, run.v, run.t, me.name, me.look, beat, c.lang]);
    if (this.sent?.key !== key) this.sent = { key, id: net.sendChase(c) };
    let id: string;
    try {
      id = await this.sent.id;
    } catch (e) {
      // 下次按了重新来
      this.sent = null;
      throw e;
    }
    const now = (this.o.now ?? Date.now)();
    if (!net.sentList().some((s) => s.id === id)) net.noteSent({ id, level, t: run.t, at: now, seen: 0 });
    return linksOf(id);
  }

  // ---------------------------------------------------------------- 自己发出去的，有没有人来追过

  get news(): News | null {
    return this.fresh;
  }
  /** 看过了。 */
  read(): void {
    const n = this.fresh;
    if (!n) return;
    net.noteSeen(n.id, Math.max(0, ...n.view.rows.map((r) => r.at)));
    this.fresh = null;
    this.o.changed();
  }
  /** 回到大厅的时候问一问，一分钟最多一次；从最近发的三条里找第一条有新成绩的。 */
  async check(): Promise<void> {
    const now = (this.o.now ?? Date.now)();
    if (this.fresh || now - this.asked < 60_000) return;
    this.asked = now;
    for (const s of net.sentList().slice(0, 3)) {
      try {
        const c = await net.readChase(s.id);
        const rows = c.rows.filter((r) => r.at > s.seen).sort((a, b) => b.at - a.at);
        if (!rows.length) continue;
        this.fresh = { id: s.id, level: c.level, text: newsText(rows, c.t), look: (rows[0] as ChaseRow).look, view: viewOf(c, true) };
        this.o.changed();
        return;
      } catch (e) {
        if (e instanceof Error && e.message === 'chase 404') net.forgetSent(s.id);
        else return;
      }
    }
  }
}
