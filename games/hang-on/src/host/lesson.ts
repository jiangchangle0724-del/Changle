/**
 * 卡住了就叫陪练（12-24）：一个人玩，在一个地方摔了三次、二十来秒没往前走，底下冒一个键；点了，这一局停着等，陪练从你这一段
 * 前面最近的一个歇脚点出发，把你过不去的那一下做一遍，到下一个歇得住的地方停。
 *   Reach  你跟到录好的那一趟的第几张了（决定放哪一段）
 *   Stuck  是不是卡住了（决定什么时候问你）
 *   clipAt 从第几张放到第几张
 *   Lesson 放：给它时间，拿走这会儿的局面、出的事、他手底下按着什么
 * 都不碰画面和物理，数据在 src/lessons.ts。
 */
import { LESSON_HZ, type Fingers, type Leg, type Tape } from '../lessons';
import { RemoteSim } from '../net/snap';
import type { Level, Pt } from '../physics/level';
import type { SimEvent } from '../physics/world';

const HZ = LESSON_HZ;
/** 离录好的那一张这么近，就算到过那儿。 */
const NEAR = 95;
/** 顺着路往前最多看多远（像素）：再远的，走到了再说，不然绕一圈回来的地方会当成到过了。 */
const AHEAD = 760;

/** 自己这一局里门开了没有、钥匙拿到用掉没有：他做过、你还没做的那一步，不能当你已经走过去了。 */
export interface World {
  keys?: readonly { found: boolean; used: boolean }[] | undefined;
  gates?: readonly { open: number }[] | undefined;
}

export class Reach {
  /** 跟到第几张；这一段没有好示范是 -1。 */
  at = -1;
  private leg: Leg | null | undefined;

  constructor(private readonly tape: Tape) {}

  /** 隔一会儿叫一次：你在哪、过了第几个检查点。 */
  step(me: Pt, cp: number, world: World = {}): void {
    const leg = this.tape.legAfter(cp);
    if (leg !== this.leg) {
      this.leg = leg;
      // 录的时候跳过去的检查点：从离它最近的那一张算起
      this.at = leg ? (leg.cp === cp ? leg.from : this.nearest(leg, me)) : -1;
    }
    if (!leg) return;
    const { x, y } = this.tape;
    let gone = 0;
    for (let j = this.at + 1; j < leg.to && !this.shut(j, world); j++) {
      gone += Math.hypot((x[j] as number) - (x[j - 1] as number), (y[j] as number) - (y[j - 1] as number));
      if (gone > AHEAD) break;
      if (Math.hypot((x[j] as number) - me.x, (y[j] as number) - me.y) < NEAR) this.at = j;
    }
  }

  /** 要放了：你现在离跟到的那一张老远、又在他走过的后面那一截旁边（抄了别的路），就从那儿算。 */
  settle(me: Pt, world: World = {}): number {
    const { x, y } = this.tape;
    const far = (j: number): number => Math.hypot((x[j] as number) - me.x, (y[j] as number) - me.y);
    if (!this.leg || this.at < 0 || far(this.at) < 300) return this.at;
    for (let j = this.at + 1; j < this.leg.to && !this.shut(j, world); j++) if (far(j) < NEAR * 1.5) return (this.at = j);
    return this.at;
  }

  private nearest(leg: Leg, me: Pt): number {
    let best = leg.from;
    const far = (j: number): number => Math.hypot((this.tape.x[j] as number) - me.x, (this.tape.y[j] as number) - me.y);
    for (let j = leg.from; j < leg.to; j++) if (far(j) < far(best) - 4) best = j;
    return best;
  }
  /** 录到第 j 张的时候，有你还没做的事已经做完了（钥匙、门）。 */
  private shut(j: number, w: World): boolean {
    const d = this.tape.done(j);
    return d.keys.some((k, i) => (k & 1 && !w.keys?.[i]?.found) || (k & 2 && !w.keys?.[i]?.used)) || d.gates.some((o, i) => o > 0.6 && (w.gates?.[i]?.open ?? 1) < 0.35);
  }
}

/** 在一个地方摔了几次、几秒没往前，才问他要不要看。等台子的地方按录的时候等了多久再宽一点。 */
export const FALLS = 3;
export const IDLE_S = 18;
/** 顺着路往前走了这么多（像素）才算过了这一处。 */
const PAST = 130;

export class Stuck {
  /** 该问了。往前走了一截、过了检查点就收回去。 */
  on = false;
  falls = 0;
  private idle = 0;
  /** 上一次算「往前走了」的时候跟到第几张。 */
  private mark = -1;

  constructor(
    private readonly tape: Tape,
    private readonly reach: Reach,
  ) {}

  /** 摔了一次。 */
  fell(): void {
    this.falls++;
  }
  /** 每一步（这一局真在走的时候）；返回这一下是不是刚过了卡住的地方。 */
  step(dt: number): boolean {
    const { at } = this.reach;
    if (at < 0) {
      this.on = false;
      this.idle = this.falls = 0;
      this.mark = -1;
      return false;
    }
    if (this.mark < 0 || at < this.mark || this.tape.road(this.mark, at) > PAST) {
      const was = this.on;
      this.mark = at;
      this.idle = this.falls = 0;
      this.on = false;
      return was;
    }
    this.idle += dt;
    if (this.falls >= FALLS || this.idle > IDLE_S + Math.min(15, this.wait(at))) this.on = true;
    return false;
  }
  /** 看完了一遍：再给他一会儿自己试，别马上又催。 */
  watched(): void {
    this.idle = 0;
    this.falls = 0;
  }
  /** 录的时候在这儿站着等了几秒。 */
  private wait(at: number): number {
    const r = this.tape.rest.find(([a, b, stand]) => stand && at >= a - HZ && at <= b);
    return r ? (r[1] - r[0]) / HZ : 0;
  }
}

/** 开头让他先站半秒多，结尾站稳了停大半秒。 */
const LEAD = 12;
const TAIL = 14;
/** 太长了看着累、记不住：前面最多从几秒前开始，后面最多放到几秒后。 */
const BEFORE = 7 * HZ;
const AFTER = 9 * HZ;
const LEAST = 3.2 * HZ;

/** 你跟到第 at 张：放哪一段。没有好示范是 null。 */
export function clipAt(tape: Tape, at: number): [from: number, to: number] | null {
  if (at < 0 || at >= tape.n) return null;
  const leg = tape.legOf(at);
  if (at < leg.from || at >= leg.to) return null;
  const mine = tape.rest.filter(([a]) => a >= leg.from && a < leg.to);
  const last = <T>(l: T[]): T | undefined => l[l.length - 1];
  // 他正在这儿站着等台子：从要动身的那一刻算
  const here = mine.find(([a, b, stand]) => stand && at >= a && at <= b && tape.road(at, b) < 60);
  if (here) at = here[1];

  // 从哪儿出发：身后最近的一个站得住的地方；太远了就挑一处挂得稳的，再没有就往回几秒
  const stood = last(mine.filter(([a, , stand]) => stand && a <= at));
  let from = stood ? Math.min(at, Math.max(stood[0], stood[1] - LEAD)) : leg.from;
  if (at - from > BEFORE) {
    const hung = last(mine.filter(([a, b]) => b <= at - 2 * HZ && a >= at - BEFORE));
    from = hung ? Math.max(hung[0], hung[1] - LEAD / 2) : at - 6 * HZ;
  }

  // 放到哪儿：前头第一个站得住、又真的过去了的地方；太远了一样挑一处挂得稳的
  const past = (i: number): boolean => i > at + HZ / 2 && tape.road(at, i) > PAST;
  const next = mine.filter(([a, , stand]) => stand && past(a));
  const land = next.find(([a]) => a - from >= LEAST) ?? last(next);
  // 这一段走完了还没有站的地方：过了检查点那一下
  let to = land ? Math.min(land[1], land[0] + TAIL) : Math.min(leg.to + (tape.joined(leg.to) ? TAIL : 0), tape.n) - 1;
  const most = Math.max(at, from) + AFTER;
  if (to > most) {
    const hang = mine.find(([a]) => a >= Math.max(at + 4 * HZ, from + LEAST) && a < most - TAIL / 2 && past(a));
    to = hang ? Math.min(hang[1], hang[0] + TAIL / 2) : most;
  }
  // 快到检查点了：剩下的太短，看不出怎么走的，从再前面一处演起（前面那一段接着的话，过了检查点以前也行）
  if (to - from < LEAST) {
    let start = leg.from;
    while (start > 0 && tape.joined(start) && to - start < LEAST) start = tape.legOf(start - 1).from;
    const early = last(tape.rest.filter(([a, b, stand]) => stand && a >= start && a <= from && b - LEAD <= Math.min(from, to - LEAST) && b >= to - AFTER));
    from = Math.max(start, early ? Math.max(early[0], early[1] - LEAD) : Math.min(from, to - LEAST));
    to = Math.max(to, Math.min(leg.to - 1, from + LEAST));
  }
  return [from, to];
}

/** 一动不动站着等台子的那几秒：快进着放。 */
const FAST = 5;
/** 开头：镜头飞过去要一会儿，他站着等；结尾：站稳了让人看清楚。 */
const HOLD_IN = 0.75;
const HOLD_OUT = 0.55;

export class Lesson {
  readonly view: RemoteSim;
  private at: number;
  private shown: number;
  private lead = HOLD_IN;
  private tail = HOLD_OUT;
  private readonly idle: [number, number][];

  /** rate：放多快（再看一遍放慢一点）；level 就是正在玩的这一局摆好的那一份，画面不用重摆。 */
  constructor(
    private readonly tape: Tape,
    level: Level,
    readonly clip: readonly [from: number, to: number],
    readonly rate = 1,
  ) {
    const [from, to] = clip;
    this.view = new RemoteSim(() => level, level);
    this.view.layoutFor = 1;
    this.at = this.shown = from;
    this.idle = tape.rest.filter(([a, b]) => a > from && b < to && b - a > 2 * HZ && Math.hypot((tape.x[a] as number) - (tape.x[b] as number), (tape.y[a] as number) - (tape.y[b] as number)) < 50).map(([a, b]) => [a + 10, b - 14]);
    this.view.apply(tape.snap(from), this.clock(from));
  }

  /** 正在快进。 */
  get fast(): boolean {
    return this.lead <= 0 && this.idle.some(([a, b]) => this.at >= a && this.at < b);
  }
  get done(): boolean {
    return this.at >= this.clip[1] && this.tail <= 0;
  }
  /** 放到几成了。 */
  get progress(): number {
    const [from, to] = this.clip;
    return Math.max(0, Math.min(1, (this.at - from) / Math.max(1, to - from)));
  }
  /** 他手底下按着什么；还没开始、放完了，手是空的。 */
  get fingers(): Fingers {
    return this.lead > 0 || this.at >= this.clip[1] ? { ax: 0, ay: 0, l: false, r: false } : this.tape.fingers(Math.floor(this.at));
  }

  /** 走 dt 秒，返回这会儿出的事（声音和火花）。 */
  step(dt: number): SimEvent[] {
    if (this.lead > 0) {
      this.lead -= dt;
      return [];
    }
    if (this.at >= this.clip[1]) {
      this.tail -= dt;
      return [];
    }
    this.at = Math.min(this.clip[1], this.at + dt * HZ * (this.fast ? FAST : this.rate));
    const out = this.tape.events(this.shown, Math.floor(this.at));
    while (this.shown < Math.floor(this.at)) {
      this.shown++;
      this.view.apply(this.tape.snap(this.shown), this.clock(this.shown));
    }
    // 画的比录的晚一张，在这一张和上一张中间匀着走
    this.view.advance(this.clock(this.at));
    return out;
  }

  /** 录的第几张 → 毫秒（RemoteSim 自己的钟）。 */
  private clock(i: number): number {
    return 1000 + (i - this.clip[0]) * (1000 / HZ);
  }
}
