/**
 * 追今天的第一名（12-24，src/today.ts）主机页记的账：今天的单人榜、第一名是谁、他的影子、刚跑完的这一次交得怎么样，
 * 自己是不是还坐在第一名上、被谁抢走了、昨天守住了没有。画面和按键在 main.ts，写给人看的话在 ui/today.ts。
 */
import type { Climb } from '../climb';
import { dayNumber, type Board, type DailyAnswer, type DailyRun, type FirstClimb } from '../daily';
import type { Look } from '../look';
import { rowsOf, type TodayRow, type TodayRun, type TodayView } from '../today';
import type { Me } from './chaser';
import type { Run } from './shadow';

export interface TodayOptions {
  /** 温哥华的今天、今天这一关。 */
  day: string;
  level: string;
  /** 正在每日一关上，而且就一个人。 */
  on: () => boolean;
  me: () => Me;
  who: string;
  /** 有东西变了：大厅、结算页重画。 */
  changed: () => void;
  now?: () => number;
}
/** 陪着跑的第一名：影子对不上（老页面交的、关卡改过）的时候 v 是空的，只比时间。 */
export interface Rival extends Climb {
  key: string;
  name: string;
  look: Look;
  t: number;
}
/** 大厅里那一条说什么。 */
export type StripKind = 'plain' | 'empty' | 'first' | 'mine' | 'taken' | 'won';
export interface Strip {
  kind: StripKind;
  top?: TodayRow;
  /** 被抢走：比自己快几秒；昨天守住了：几个人上榜。 */
  by?: number;
  of?: number;
}

const API = '/hang-on/api/daily';
/** 这台设备坐在第一名上（哪天、哪一关、几秒）：下回打开好说「被谁抢走了」「昨天的第一名就是你」。 */
const KEY = 'hang-on:king';
interface King {
  day: string;
  level: string;
  t: number;
}
function king(): King | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as King | null;
    return v && typeof v.day === 'string' && typeof v.level === 'string' && typeof v.t === 'number' ? v : null;
  } catch {
    return null;
  }
}
function setKing(k: King | null): void {
  try {
    if (k) localStorage.setItem(KEY, JSON.stringify(k));
    else localStorage.removeItem(KEY);
  } catch {
    // 记不住就记不住
  }
}
/** 前一天。 */
export const dayBefore = (day: string): string => new Date((dayNumber(day) - 1) * 86_400_000).toISOString().slice(0, 10);

async function read(q: Record<string, string>): Promise<Board> {
  const url = new URL(API, location.origin);
  url.search = new URLSearchParams(q).toString();
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`daily ${r.status}`);
  return (await r.json()) as Board;
}

export class Today {
  private board: Board | null = null;
  private climb: FirstClimb | null = null;
  private loading: Promise<void> | null = null;
  private at = -Infinity;
  private failed = false;
  /** 刚交的那一份：key 是哪一局（换了局就不算）；多人的只有名次那一句。 */
  private res: { key: object; body: DailyRun; run: TodayRun; answer: DailyAnswer | null } | null = null;
  private taken: Strip | null = null;
  private won: Strip | null = null;

  constructor(private readonly o: TodayOptions) {}

  /** 正在每日一关上，就一个人。 */
  get on(): boolean {
    return this.o.on();
  }
  /** 今天的第一名；还没有人、榜没问到是 null。 */
  get top(): TodayRow | null {
    return this.board ? (rowsOf(this.board.solo.slice(0, 1))[0] ?? null) : null;
  }
  /** 今天的第一名就是这台设备。 */
  get first(): boolean {
    return this.top?.me === true;
  }
  /** 榜问到了没有；没问到、问不到的时候也照样玩。 */
  get known(): boolean {
    return !!this.board;
  }
  /** 正在问，还不知道第一名是谁（问不到就不等了）。 */
  get waiting(): boolean {
    return !this.board && !this.failed;
  }

  /** 正在追的第一名（别人）；自己就是、没有人、不在每日一关上是 null。 */
  get rival(): Rival | null {
    const top = this.o.on() ? this.top : null;
    const e = this.board?.solo[0];
    if (!top || top.me || !e) return null;
    const c = this.climb?.at === e.at ? this.climb : null;
    return { key: `${e.at}|${top.name}`, name: top.name, look: top.look, t: top.t, v: c?.v ?? '', cp: c?.cp ?? [], d: c?.d ?? '' };
  }
  /** 今天还没有人上榜（或者问不到榜）：由陪练带路。 */
  get guiding(): boolean {
    return this.o.on() && !this.waiting && !this.top;
  }

  /** 问一问今天的榜；十五秒里不重复问，force 是马上要。 */
  load(force = false): Promise<void> {
    const now = (this.o.now ?? Date.now)();
    if (this.loading) return this.loading;
    if (!force && now - this.at < 15_000) return Promise.resolve();
    this.at = now;
    this.loading = read({ day: this.o.day, level: this.o.level, who: this.o.who, first: '1' })
      .then((b) => {
        this.failed = false;
        this.take(b);
      })
      .catch(() => {
        this.failed = true;
      })
      .finally(() => {
        this.loading = null;
        this.o.changed();
      });
    return this.loading;
  }
  private take(b: Board): void {
    this.board = b;
    if (b.first) this.climb = b.first;
    this.seat();
  }
  /** 对一对：以前坐在第一名上，现在还是不是。 */
  private seat(): void {
    const { day, level } = this.o;
    const top = this.top;
    const was = king();
    if (top?.me) {
      this.taken = null;
      setKing({ day, level, t: top.t });
    } else if (was?.day === day && was.level === level && top) {
      // 坐过又没了：被这个人抢走了（看过这一条才算完，见 seen）
      this.taken = { kind: 'taken', top, by: Math.max(0, Math.round((was.t - top.t) * 100) / 100) };
    }
  }

  /** 昨天坐在第一名上的，看看是不是守到了最后。 */
  async yesterday(): Promise<void> {
    const was = king();
    if (!was || was.day === this.o.day) return;
    // 只说一次；隔了不止一天的不说了
    setKing(null);
    if (was.day !== dayBefore(this.o.day)) return;
    try {
      const b = await read({ day: was.day, level: was.level, who: this.o.who });
      if (!b.solo[0]?.me) return;
      this.won = { kind: 'won', of: b.count.solo };
      this.o.changed();
    } catch {
      // 问不到就不说
    }
  }

  /** 大厅里那一条说什么（不在每日一关上的时候）。 */
  get strip(): Strip {
    if (this.taken) return this.taken;
    if (this.won) return this.won;
    const top = this.top;
    if (!this.board) return { kind: 'plain' };
    return !top ? { kind: 'empty' } : top.me ? { kind: 'mine', top } : { kind: 'first', top };
  }
  /** 点过、看过了：下回说平常的。 */
  seen(): void {
    if (this.taken) setKing(null);
    this.taken = this.won = null;
  }

  /** 大厅、结算页照着画的那一块；key：结算的是哪一局。 */
  view(key: object | null = null): TodayView | null {
    if (!this.o.on()) return null;
    const r = key && this.res?.key === key && this.res.body.players === 1 ? this.res.run : null;
    const b = this.board;
    return {
      ...(b ? { top: this.top } : {}),
      of: b?.count.solo ?? 0,
      ...(b?.best !== undefined ? { mine: { rank: b.mine.solo, t: b.best } } : {}),
      ...(r ? { run: r } : {}),
    };
  }
  /** 这一局交得怎么样（几个人一起的、不在每日一关那一串里到顶的，写一句话用）。 */
  result(key: object): { state: TodayRun['state']; answer: DailyAnswer | null } | null {
    return this.res?.key === key ? { state: this.res.run.state, answer: this.res.answer } : null;
  }

  /** 到顶了：把成绩交上去。可能是第一名的才带上影子（不然白传）。 */
  async finish(key: object, body: Omit<DailyRun, 'day' | 'level' | 'who' | 'climb'>, run: Run | null): Promise<void> {
    const top = this.top;
    const solo = body.players === 1;
    const full: DailyRun = { ...body, day: this.o.day, level: this.o.level, who: this.o.who };
    if (solo && run && (!top || body.seconds < top.t)) full.climb = { v: run.v, cp: run.cp, d: run.d };
    this.res = {
      key,
      body: full,
      answer: null,
      run: {
        t: body.seconds,
        state: 'sending',
        rank: null,
        best: Math.min(body.seconds, this.board?.best ?? Infinity),
        had: !top ? 'none' : top.me ? 'me' : 'other',
        ...(top && !top.me ? { him: { name: top.name, t: top.t } } : {}),
        ...(top?.me ? { was: top.t } : {}),
      },
    };
    this.o.changed();
    await this.hand(this.res.body);
  }
  /** 没交上去的再交一次。 */
  async retry(): Promise<void> {
    const r = this.res;
    if (r?.run.state !== 'failed') return;
    r.run = { ...r.run, state: 'sending' };
    this.o.changed();
    await this.hand(r.body);
  }
  /** 改了名字、换了样子：榜上自己那一条跟着换。 */
  async rename(): Promise<void> {
    const r = this.res;
    if (!r || r.body.players !== 1) return;
    const me = this.o.me();
    const { climb, ...rest } = r.body;
    // 还没交上去的，重交的时候用新名字
    r.body = { ...rest, names: [me.name], look: me.look, ...(climb ? { climb } : {}) };
    if (r.run.state === 'done') await this.hand({ ...rest, names: [me.name], look: me.look, rename: true });
  }

  private async hand(body: DailyRun): Promise<void> {
    const r = this.res;
    if (!r) return;
    const send = (): Promise<Response> => fetch(new URL(API, location.origin), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    try {
      let res: Response | null = null;
      // 网断一下很平常：过一秒半再试一次
      try {
        res = await send();
      } catch {
        await new Promise((done) => setTimeout(done, 1500));
        res = await send();
      }
      if (res.status === 422) r.run = { ...r.run, state: 'refused' };
      else if (!res.ok) throw new Error(`daily ${res.status}`);
      else this.answered(r, (await res.json()) as DailyAnswer);
    } catch {
      if (!body.rename) r.run = { ...r.run, state: 'failed' };
    }
    this.o.changed();
  }
  private answered(r: NonNullable<Today['res']>, a: DailyAnswer): void {
    // 改名那一趟回来的名次、快慢不变
    r.answer = r.answer && a.best === false ? { ...a, best: r.answer.best } : a;
    r.run = { ...r.run, state: 'done', rank: a.rank, best: a.fastest ?? r.run.best, ...(a.solo ? { rows: rowsOf(a.solo) } : {}) };
    const b = this.board;
    if (!a.solo) return;
    this.board = {
      day: this.o.day,
      level: this.o.level,
      multi: b?.multi ?? [],
      solo: a.solo,
      count: { solo: a.of, multi: b?.count.multi ?? 0 },
      mine: { solo: a.rank, multi: b?.mine.multi ?? null },
      ...(a.fastest !== undefined ? { best: a.fastest } : {}),
    };
    this.seat();
    // 刚才有别人更快：他的影子还没有，下一局要用
    const e = a.solo[0];
    if (e && !e.me && this.climb?.at !== e.at) void this.load(true);
  }
}
