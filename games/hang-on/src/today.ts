/**
 * 追今天的第一名（12-24，Steve：「做吧」）：每日一关里，今天最快那个人的影子陪着后来的人一起跑，超过他，影子就换成你的。
 * 还没有人上榜的时候由陪练带路（src/guides.ts）。这里是主机、手机、结算页都用的那一块数，和几个小算法；不碰 DOM、不联网
 * （联网和记账在 src/host/today.ts，写给人看的话在 src/ui/today.ts，榜存在 src/server/board.ts）。
 */
import type { Runner } from './chase';
import type { BoardEntry } from './daily';
import { DEFAULT_LOOK, type Look } from './look';

/** 榜上的一个人；第一名戴着皇冠。 */
export interface TodayRow extends Runner {
  rank: number;
  me?: true;
}
/** 大厅的卡片、结算页照着画的那一块（Menu.daily.today）。 */
export interface TodayView {
  /** 今天单人榜的第一名；还没人上榜是 null；榜还没问到、断网了就不写。 */
  top?: TodayRow | null;
  /** 今天几个人上榜。 */
  of: number;
  /** 这台设备今天第几（没进榜是 null）、最快几秒。 */
  mine?: { rank: number | null; t: number };
  /** 刚跑完的这一次（结算时才有）。 */
  run?: TodayRun;
}
export interface TodayRun {
  t: number;
  /** refused：服务器没收（快得不可能、影子不是爬上去的）。 */
  state: 'sending' | 'done' | 'failed' | 'refused';
  /** 交完以后第几名、今天自己最快几秒。 */
  rank: number | null;
  best: number;
  /** 开跑的时候第一名是谁：还没有人、自己、别人；问不到榜算没有人。 */
  had: 'none' | 'me' | 'other';
  /** 陪着跑的是别人：他是谁、几秒。 */
  him?: { name: string; t: number };
  /** 自己以前就是第一名：那时候几秒。 */
  was?: number;
  /** 榜上的前几名（交完才有）。 */
  rows?: TodayRow[];
}

/** 榜上的人画成一行一行；以前交的没有样子，给一个平常的。 */
export const rowsOf = (list: readonly BoardEntry[]): TodayRow[] =>
  list.map((e, i) => ({ rank: i + 1, name: e.names[0] ?? 'P1', look: e.look ?? DEFAULT_LOOK, t: e.seconds, ...(e.assist ? { assist: true as const } : {}), ...(e.me ? { me: true as const } : {}) }));

/** 今天的第一名是不是这台设备。 */
export const isFirst = (v: Pick<TodayView, 'top'>): boolean => v.top?.me === true;

/** 第一名戴皇冠；别的人自己戴着皇冠的先摘下来，免得认错。 */
export const crowned = (look: Look): Look => ({ ...look, hat: 'crown' });
export const bare = (look: Look): Look => (look.hat === 'crown' ? { ...look, hat: 'none' } : look);

/**
 * 结算页那张榜：前几名，自己排在后面的补在最后一行（rank 是真的名次）。keep：最多几行（横着的手机上底下还有一句话，
 * 三行正好；整张榜点奖杯看）。
 * 成绩没交上去的时候没有榜（rows 是空的），就画第一名和自己。
 */
export function todayLines(v: TodayView, me: Omit<Runner, 't'>, keep = 3): (TodayRow & { fresh?: true })[] {
  const r = v.run;
  if (!r) return [];
  const mine = (rank: number, t: number): TodayRow => ({ ...me, rank, t, me: true });
  const list = r.rows ?? (v.top && !v.top.me ? [v.top] : []);
  if (r.state !== 'done') {
    // 还没交上去：先照快慢排一排，名次等榜回来再写
    const t = Math.min(r.t, v.mine?.t ?? Infinity);
    return [...list.filter((x) => !x.me), mine(0, t)].sort((a, b) => a.t - b.t).slice(0, keep).map((x, i) => ({ ...x, rank: i + 1 }));
  }
  const at = list.findIndex((x) => x.me);
  const own = at >= 0 ? { ...(list[at] as TodayRow), ...me } : mine(r.rank ?? v.of, r.best);
  if (at >= 0 && at < keep) return [...list.slice(0, at), own, ...list.slice(at + 1)].slice(0, keep);
  return [...list.slice(0, keep - 1), own];
}
