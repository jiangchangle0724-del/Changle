/**
 * 派对夜（12-24；12-22 提的「一晚五局，闯关、比谁先、抢元宝混着来，每局记分，最后颁冠军」）。
 *
 * 一晚这么排：先接红包热身，中间坐不住和抢元宝谁先谁后随机，夹一局一起闯关，压轴比谁先、分数翻倍。
 * 记分只有一条好记的：上场就有 1 分，每赢一个人再加 1 分；一起闯关是全员到顶每人加 2 分，路上的红包谁捡到归谁，一个 1 分。
 *
 * 这里只放规矩和账：不碰 DOM，不引物理。主机（src/host/main.ts）排、算、记，装进菜单（Menu.party）发给每部手机，
 * 各自照着画（src/ui/party.ts）。
 */
import type { Look } from './look';

export type PartyKind = 'rain' | 'last' | 'climb' | 'gold' | 'race';
/** 一晚几局。 */
export const PARTY_ROUNDS = 5;
/** 几个人才开得起来。 */
export const PARTY_MIN = 2;
/** 每种玩法一局最多几秒（接红包自己有钟，坐不住的场地自己会塌完）；到点就按那一刻算。 */
export const PARTY_LIMIT: Partial<Record<PartyKind, number>> = { climb: 180, gold: 75, race: 150 };
/** 抢元宝一局定胜负：自己一个人抱满几秒（平时是 5 秒一局、先赢 5 局）。 */
export const PARTY_HOLD = 10;
/** 全员到顶每人加几分、一个红包几分。 */
export const TOP_POINTS = 2;
export const ENVELOPE_POINTS = 1;
/** 压轴局翻几倍。 */
export const FINALE = 2;
/** 五局都打完，扭蛋机多几个红包（正好扭一次）。 */
export const NIGHT_GIFT = 6;

export interface PartyRound {
  kind: PartyKind;
  /** 在哪一关打。 */
  id: string;
  world: string;
  name: { zh: string; en: string };
}

/** 一晚上攒的数：颁奖的时候一人一个名头用。 */
export const STATS = ['falls', 'grabs', 'drops', 'envelopes', 'saves', 'hold'] as const;
export type Stat = (typeof STATS)[number];
/**
 * 名头：摔得最多、抓得最多、放手最多、红包最多、救人最多、抱元宝最久、摔得最少；都没轮上的，
 * 第二名离得近是就差一点、最后一名是离汤最近、赢过一局的写赢了几局，再不然是全勤、半路来的、先走的。
 */
export type AwardId = Stat | 'steady' | 'near' | 'soup' | 'won' | 'crew' | 'late' | 'left';
export interface Award {
  id: AwardId;
  n: number;
}

export interface PartyRow {
  /** 谁：座位 id，主机这台设备上玩的人是 local（掉线再回来还是同一个）。 */
  key: string;
  name: string;
  color: string;
  look: Look;
  /** 每一局得了几分（压轴的已经翻倍）；没上场是 null。 */
  got: (number | null)[];
  /** 半路来的先垫上几分（那时候最低的那个人的分）。 */
  head?: number;
  /** 现在不在房间里。 */
  off?: boolean;
  award?: Award;
}

/** 发给每部手机的样子。 */
export interface PartyView {
  /** 大厅里选着派对夜。 */
  on: boolean;
  /** 打完了几局；等于 rounds 的长短就是打完了，该颁奖了。 */
  at: number;
  rounds: PartyRound[];
  rows: PartyRow[];
  /** 打完了：扭蛋机多了几个红包（样样都扭到了就不送）。 */
  gift?: number;
}

// ---------------------------------------------------------------- 排一晚

export interface PartyPools {
  /** 每种玩法能用的关。race 的第一个可以是这几天的节日关：没打过就先用它。 */
  levels: Record<PartyKind, readonly { id: string; world?: string | undefined; name?: { zh: string; en: string } | undefined }[]>;
  /** 最近几晚打过的关，最新的在后。 */
  recent?: readonly string[];
  /** 压轴一定要先试的一关（节日关）。 */
  finale?: string | undefined;
}

/** 排一晚的五局。rnd 给 0 到 1 的数（测试给固定的）。 */
export function planParty(p: PartyPools, rnd: () => number = Math.random): PartyRound[] {
  const middle: PartyKind[] = rnd() < 0.5 ? ['last', 'gold'] : ['gold', 'last'];
  const order: PartyKind[] = ['rain', middle[0] as PartyKind, 'climb', middle[1] as PartyKind, 'race'];
  const recent = p.recent ?? [];
  const used: PartyRound[] = [];
  const chosen = new Map<PartyKind, PartyRound>();
  // 能挑的少的先挑；一起闯关、比谁先最后挑，躲开今晚已经去过的世界
  for (const kind of ['rain', 'gold', 'last', 'race', 'climb'] as const) {
    const pool = p.levels[kind];
    const taken = new Set(used.map((r) => r.id));
    const worlds = kind === 'climb' || kind === 'race' ? new Set(used.filter((r) => r.kind === 'climb' || r.kind === 'race').map((r) => r.world)) : new Set<string>();
    const fresh = (l: { id: string }): boolean => !recent.includes(l.id);
    const finale = kind === 'race' && p.finale !== undefined && !recent.includes(p.finale) ? pool.filter((l) => l.id === p.finale) : [];
    // 一层层放宽：没打过、没重、换个世界 → 只要没重 → 随便一个
    const tries = [finale, pool.filter((l) => !taken.has(l.id) && fresh(l) && !worlds.has(l.world ?? '')), pool.filter((l) => !taken.has(l.id) && !worlds.has(l.world ?? '')), pool.filter((l) => !taken.has(l.id)), pool];
    const from = tries.find((t) => t.length) ?? [];
    // 都打过了：先挑最久没打的那一半
    const old = [...from].sort((a, b) => recent.indexOf(a.id) - recent.indexOf(b.id));
    const list = from.some(fresh) ? from : old.slice(0, Math.max(1, Math.ceil(old.length / 2)));
    const l = list[Math.min(list.length - 1, Math.floor(rnd() * list.length))];
    if (!l) continue;
    const round: PartyRound = { kind, id: l.id, world: l.world ?? 'table', name: l.name ?? { zh: l.id, en: l.id } };
    used.push(round);
    chosen.set(kind, round);
  }
  return order.flatMap((k) => chosen.get(k) ?? []);
}

// ---------------------------------------------------------------- 一局得几分

/** 一局完了的事实，都按这一局的玩家下标。 */
export interface RoundFacts {
  /** 接红包：各接到几个。 */
  caught?: readonly number[];
  /** 坐不住：第几秒掉的，还挂着是 null。 */
  outAt?: readonly (number | null)[];
  /** 抢元宝：各抱了几秒；winner 是抱满的那个。 */
  held?: readonly number[];
  winner?: number | undefined;
  /** 比谁先：到顶的先后；没到的爬到了几成（0 到 1，这一局里最远的那一下）。 */
  finish?: readonly number[];
  along?: readonly number[];
  /** 一起闯关：全员到顶没有，各捡了几个红包。 */
  made?: boolean;
  envelopes?: readonly number[];
}

/** 每个人这一局有多强：大的在前，一样大是打平。 */
export function strengthOf(kind: PartyKind, n: number, f: RoundFacts): number[] {
  const each = (of: (i: number) => number): number[] => Array.from({ length: n }, (_, i) => of(i));
  if (kind === 'rain') return each((i) => f.caught?.[i] ?? 0);
  if (kind === 'last') return each((i) => { const t = f.outAt?.[i]; return t === null || t === undefined ? Infinity : t; });
  if (kind === 'gold') return each((i) => (i === f.winner ? Infinity : Math.round((f.held?.[i] ?? 0) * 10) / 10));
  if (kind === 'race')
    return each((i) => {
      const place = f.finish?.indexOf(i) ?? -1;
      // 到了的都比没到的强；没到的按爬到几成（差不到一成的百分之一算打平）
      return place >= 0 ? 1000 - place : Math.round((f.along?.[i] ?? 0) * 1000) / 1000;
    });
  return each((i) => f.envelopes?.[i] ?? 0);
}

/** 每个人这一局得几分；finale 是压轴局。 */
export function pointsOf(kind: PartyKind, n: number, f: RoundFacts, finale = false): number[] {
  const s = strengthOf(kind, n, f);
  const k = finale ? FINALE : 1;
  if (kind === 'climb') return s.map((env) => (1 + (f.made ? TOP_POINTS : 0) + env * ENVELOPE_POINTS) * k);
  return s.map((mine) => (1 + s.filter((other) => other < mine).length) * k);
}

type At = { x: number; y: number };
/**
 * 比谁先时间到了，没到顶的人爬到了几成（0 到 1）：过了几盏检查点的灯，加上在这一段路上走了多少。
 * 只看自己这一段（自己过的那盏灯到下一盏）：两层叠着的关，不会因为后面的路就在头顶上就算他快到了。
 */
export function reached(level: { spawn: At; checkpoints?: readonly At[] | undefined; goal: At & { w: number; h: number } }, at: At, checkpoint: number): number {
  const g = level.goal;
  const pts: At[] = [level.spawn, ...(level.checkpoints ?? []), { x: g.x + g.w / 2, y: g.y + g.h / 2 }];
  const long = pts.slice(1).map((p, i) => Math.hypot(p.x - (pts[i] as At).x, p.y - (pts[i] as At).y) || 1);
  const total = long.reduce((a, b) => a + b, 0);
  const k = Math.max(0, Math.min(long.length - 1, checkpoint + 1));
  const a = pts[k] as At;
  const b = pts[k + 1] as At;
  const len = long[k] as number;
  const t = Math.max(0, Math.min(1, ((at.x - a.x) * (b.x - a.x) + (at.y - a.y) * (b.y - a.y)) / (len * len)));
  return (long.slice(0, k).reduce((x, y) => x + y, 0) + t * len) / total;
}

/** 从 from 出发、最远到过 far：没怎么动的是 0。出生的地方一个比一个靠前，都没动的人算打平，不按站在哪儿排。 */
export const went = (from: number, far: number): number => (far - from < 0.01 ? 0 : far);

/** 这一局谁最好（可能打平好几个）；一起闯关没有输赢：全员到顶是大家，没到顶没有人。 */
export function bestOf(kind: PartyKind, n: number, f: RoundFacts): number[] {
  if (kind === 'climb') return f.made ? Array.from({ length: n }, (_, i) => i) : [];
  const s = strengthOf(kind, n, f);
  const top = Math.max(...s);
  return top > 0 ? s.flatMap((v, i) => (v === top ? [i] : [])) : [];
}

// ---------------------------------------------------------------- 账

export const totalOf = (r: PartyRow, upTo = Infinity): number => (r.head ?? 0) + r.got.reduce<number>((sum, g, i) => (i < upTo ? sum + (g ?? 0) : sum), 0);

export interface Standing {
  row: PartyRow;
  /** 现在的分、上一局以前的分、刚得的分（没上场是 null）。 */
  total: number;
  before: number;
  got: number | null;
  /** 第几名（并列的同一个数）。 */
  place: number;
}

/** 名次：分高的在前；同分的，打完五局看压轴那一局谁得的多，还一样就是并列。 */
export function standings(v: Pick<PartyView, 'at' | 'rounds' | 'rows'>): Standing[] {
  const last = v.at - 1;
  const done = v.at >= v.rounds.length;
  const list = v.rows.map((row) => ({ row, total: totalOf(row), before: totalOf(row, last), got: last >= 0 ? (row.got[last] ?? null) : null, place: 1 }));
  const beats = (a: Standing, b: Standing): number => b.total - a.total || (done ? (b.got ?? 0) - (a.got ?? 0) : 0);
  list.sort(beats);
  list.forEach((s, i) => {
    const above = list[i - 1];
    s.place = above && beats(above, s) === 0 ? above.place : i + 1;
  });
  return list;
}

/** 现在领先的（戴皇冠的）是谁：还没开打、或者大家都一样，没有人戴。upTo：打完那么多局的时候。 */
export function leaders(v: Pick<PartyView, 'at' | 'rounds' | 'rows'>, upTo = v.at): string[] {
  if (upTo <= 0 || v.rows.length < 2) return [];
  if (upTo >= v.rounds.length) return standings(v).filter((s) => s.place === 1).map((s) => s.row.key);
  const t = v.rows.map((r) => totalOf(r, upTo));
  const top = Math.max(...t);
  const who = v.rows.filter((_, i) => t[i] === top).map((r) => r.key);
  return who.length === v.rows.length ? [] : who;
}

/**
 * 爬到面条的几成：按这么多人一晚上最多能拿几分算，一直是同一把尺子，分多了只会往上。
 * 前几局分还少，底下那一段放大一点，差一分也看得出谁高谁低。
 */
export function heightOf(total: number, people: number): number {
  const n = Math.max(2, people);
  // 三局各最多 n 分，一起闯关最多 1 + 2 + 3 分，压轴 2n 分
  const t = Math.min(1, total / (5 * n + 6));
  return 1 - (1 - t) ** 1.7;
}

type Tally = Partial<Record<Stat, number>>;
/** 一晚的账记下来的样子（主人出去再回来，src/host/carry.ts）。 */
export interface PartyKept {
  at: number;
  rounds: PartyRound[];
  rows: PartyRow[];
  tallies: [string, Tally][];
}

/** 一晚上的账（主机上一份）。 */
export class Party {
  at = 0;
  readonly rows: PartyRow[] = [];
  private readonly tallies = new Map<string, Tally>();

  constructor(readonly rounds: PartyRound[]) {}

  get done(): boolean {
    return this.at >= this.rounds.length;
  }
  /** 该打（正在打）哪一局；打完了是 null。 */
  get round(): PartyRound | null {
    return this.rounds[this.at] ?? null;
  }
  get finale(): boolean {
    return this.at === this.rounds.length - 1;
  }

  /**
   * 对一遍到场的人：名字、样子换了跟着换；开打以后新来的，从那时候最低的分起步（不用从 0 追）；
   * 走了的留着账，标上不在，回来还接着算。还没开打的时候走了就走了。
   */
  seat(people: readonly { key: string; name: string; color: string; look: Look }[]): void {
    for (const p of people) {
      const had = this.rows.find((r) => r.key === p.key);
      if (had) {
        Object.assign(had, { name: p.name, color: p.color, look: p.look });
        delete had.off;
        continue;
      }
      const floor = this.at > 0 && this.rows.length ? Math.min(...this.rows.map((r) => totalOf(r))) : 0;
      this.rows.push({ ...p, got: Array.from({ length: this.at }, () => null), ...(floor ? { head: floor } : {}) });
    }
    for (let i = this.rows.length - 1; i >= 0; i--) {
      const r = this.rows[i] as PartyRow;
      if (people.some((p) => p.key === r.key)) continue;
      if (this.at === 0) this.rows.splice(i, 1);
      else r.off = true;
    }
  }

  /** 一局打完：记分，翻到下一局；没上场的记 null。 */
  score(keys: readonly string[], points: readonly number[]): void {
    if (this.done) return;
    for (const r of this.rows) {
      const i = keys.indexOf(r.key);
      r.got[this.at] = i >= 0 ? (points[i] ?? 0) : null;
    }
    this.at++;
    if (this.done) this.crown();
  }

  /** 攒一个数。 */
  tally(key: string, stat: Stat, n: number): void {
    const t = this.tallies.get(key) ?? {};
    t[stat] = (t[stat] ?? 0) + n;
    this.tallies.set(key, t);
  }

  /** 颁奖：冠军有皇冠，别的人一人一个名头。只说真话：是第一才给，几个人一样多就不给。 */
  private crown(): void {
    const champs = new Set(leaders(this));
    const left = this.rows.filter((r) => !champs.has(r.key));
    const n = (r: PartyRow, s: Stat): number => this.tallies.get(r.key)?.[s] ?? 0;
    const give = (id: AwardId, by: (r: PartyRow) => number, atLeast: number, show: (r: PartyRow) => number): void => {
      const top = Math.max(...this.rows.map(by));
      const who = this.rows.filter((r) => by(r) === top);
      const r = who[0];
      if (who.length !== 1 || !r || champs.has(r.key) || r.award || show(r) < atLeast) return;
      r.award = { id, n: Math.round(show(r) * 10) / 10 };
    };
    if (left.length) {
      // 少见的在前：摔得多、抓得多总有人是，留在后面兜底
      for (const [id, min] of [['drops', 2], ['saves', 2], ['hold', 4], ['envelopes', 5], ['falls', 3], ['grabs', 20]] as const) give(id, (r) => n(r, id), min, (r) => n(r, id));
      // 没从头玩到尾的，摔得少不算稳
      give('steady', (r) => (r.off || r.got.includes(null) ? -Infinity : -n(r, 'falls')), 0, (r) => n(r, 'falls'));
    }
    const list = standings(this);
    const top = list[0]?.total ?? 0;
    for (const s of list) {
      const r = s.row;
      if (r.award || champs.has(r.key)) continue;
      const wins = this.rounds.filter((k, i) => k.kind !== 'climb' && (r.got[i] ?? 0) > 1 && this.rows.every((o) => o === r || (o.got[i] ?? 0) < (r.got[i] ?? 0))).length;
      if (r.off) r.award = wins ? { id: 'won', n: wins } : { id: 'left', n: 0 };
      else if (r.got.includes(null)) r.award = { id: 'late', n: 0 };
      else if (s.place === 2 && top - s.total <= 3) r.award = { id: 'near', n: top - s.total };
      else if (s === list[list.length - 1]) r.award = { id: 'soup', n: 0 };
      else r.award = wins ? { id: 'won', n: wins } : { id: 'crew', n: 0 };
    }
  }

  view(on = true): PartyView {
    return { on, at: this.at, rounds: this.rounds, rows: this.rows.map((r) => ({ ...r, got: [...r.got] })) };
  }

  keep(): PartyKept {
    return { at: this.at, rounds: this.rounds, rows: this.rows, tallies: [...this.tallies] };
  }
  static back(k: PartyKept): Party {
    const p = new Party(k.rounds);
    p.at = k.at;
    p.rows.push(...k.rows);
    for (const [key, t] of k.tallies) p.tallies.set(key, t);
    return p;
  }
}

// ---------------------------------------------------------------- 最近打过的

export const RECENT_KEY = 'hang-on:party-recent';
/** 记住最近几晚打过的关：排新的一晚先挑没打过的。 */
export function remembered(raw: string | null): string[] {
  try {
    const v = JSON.parse(raw ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(-12) : [];
  } catch {
    return [];
  }
}
export const addRecent = (old: readonly string[], rounds: readonly PartyRound[]): string[] => {
  const now = rounds.filter((r) => r.kind === 'climb' || r.kind === 'race').map((r) => r.id);
  return [...old.filter((id) => !now.includes(id)), ...now].slice(-12);
};
