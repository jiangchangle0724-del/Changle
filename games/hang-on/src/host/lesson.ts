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
const AHEAD = 380;
/** 离跟到的那一张这么远、过了这么久，是走了别的路：看他后来到过的地方里，你在哪一处旁边。 */
const ASTRAY = 300;
const ASTRAY_S = 2.5;

/** 自己这一局里门开了没有、钥匙拿到用掉没有：他做过、你还没做的那一步，不能当你已经走过去了。 */
export interface World {
  keys?: readonly { found: boolean; used: boolean }[] | undefined;
  gates?: readonly { open: number }[] | undefined;
}

export class Reach {
  /** 最远跟到第几张；这一段没有好示范是 -1。 */
  at = -1;
  /**
   * 这一趟（上次摔了以后）跟到第几张。最远的那一张只从这一趟接着往前推：摔回检查点重新走的时候，不会因为路过一处
   * 他后来还会绕回来的地方，就当成你已经到了那么后头。
   */
  now = -1;
  private leg: Leg | null | undefined;
  private astray = 0;

  constructor(private readonly tape: Tape) {}

  /** 摔了，要从检查点再来。 */
  fell(): void {
    this.now = -1;
  }

  /** 隔一会儿叫一次（dt 是隔了几秒）：你在哪、过了第几个检查点。 */
  step(me: Pt, cp: number, world: World = {}, dt = 0.1): void {
    const leg = this.tape.legAfter(cp);
    if (leg !== this.leg) {
      this.leg = leg;
      this.at = this.now = -1;
    }
    if (!leg) return;
    // 录的时候跳过去的检查点：从离它最近的那一张算起
    if (this.now < 0) this.now = leg.cp === cp ? leg.from : this.nearest(leg, me);
    const { x, y } = this.tape;
    const from = this.now;
    for (let j = from + 1; j < leg.to && this.tape.road(from, j) < AHEAD && !this.shut(j, world); j++) {
      if (this.far(j, me) >= NEAR) continue;
      // 中间他离开你身边、又绕回来了（往前走一截去拿东西、再折回来）：那一截你还没走，不能跳过去；跳起来落到前头的才算
      const skipped = this.tape.road(this.now, j);
      if (j - this.now > 1 && Math.hypot((x[j] as number) - (x[this.now] as number), (y[j] as number) - (y[this.now] as number)) < skipped * 0.4 && skipped > 60) break;
      this.now = j;
    }
    this.astray = this.far(this.now, me) > ASTRAY ? this.astray + dt : 0;
    if (this.astray > ASTRAY_S) {
      this.astray = 0;
      this.now = this.later(this.now, me, NEAR, world);
    }
    this.at = Math.max(this.at, this.now);
  }

  /**
   * 要放了：你现在离最远跟到的那一张、这一趟跟到的那一张都老远，又在他走过的后面那一截旁边（抄了别的路），就从那儿算。
   * 摔回检查点站着的，就在这一趟的头上，不算抄了别的路。
   */
  settle(me: Pt, world: World = {}): number {
    if (this.leg && this.at >= 0 && this.far(this.at, me) > ASTRAY && this.far(this.now, me) > NEAR * 1.5) this.at = this.later(this.at, me, NEAR * 1.5, world);
    return this.at;
  }

  private far(j: number, me: Pt): number {
    return Math.hypot((this.tape.x[j] as number) - me.x, (this.tape.y[j] as number) - me.y);
  }
  /** 从第 from 张往后，头一处离你这么近的；没有就还是 from。 */
  private later(from: number, me: Pt, near: number, world: World): number {
    for (let j = from + 1; this.leg && j < this.leg.to && !this.shut(j, world); j++) if (this.far(j, me) < near) return j;
    return from;
  }
  private nearest(leg: Leg, me: Pt): number {
    let best = leg.from;
    for (let j = leg.from; j < leg.to; j++) if (this.far(j, me) < this.far(best, me) - 4) best = j;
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
  /** 键一直在、又在这儿摔了三次：话再说一遍（数变了就说）。 */
  nudge = 0;
  private idle = 0;
  /** 上一次算「往前走了」的时候最远跟到第几张、这一趟跟到第几张。 */
  private mark = -1;
  private trip = -1;

  constructor(
    private readonly tape: Tape,
    private readonly reach: Reach,
  ) {}

  /** 摔了一次。 */
  fell(): void {
    this.falls++;
    if (this.on && this.falls % FALLS === 0) this.nudge++;
    this.trip = -1;
  }
  /** 每一步（这一局真在走的时候），reach 走过以后叫。返回这一下是不是刚过了卡住的地方。 */
  step(dt: number): boolean {
    const { at, now } = this.reach;
    if (at < 0) {
      this.on = false;
      this.idle = this.falls = 0;
      this.mark = this.trip = -1;
      return false;
    }
    if (this.mark < 0 || at < this.mark || this.tape.road(this.mark, at) > PAST) {
      const was = this.on;
      this.mark = this.trip = at;
      this.idle = this.falls = 0;
      this.on = false;
      return was;
    }
    // 摔回检查点、老老实实再走一遍的，不算停着没动
    if (this.trip < 0 || now < this.trip || this.tape.road(this.trip, now) > PAST) {
      this.trip = now;
      this.idle = 0;
    }
    this.idle += dt;
    if (this.falls >= FALLS || this.idle > IDLE_S + Math.min(15, this.wait(now))) this.on = true;
    return false;
  }
  /** 看完了一遍：键留着（从暂停里叫的也冒出来），过了这一处才收；重新数。 */
  watched(): void {
    this.idle = 0;
    this.falls = 0;
    this.on = true;
    // 叫他的时候跟到的地方可能刚往前挪过：从这儿算，别一回来就说「过去了」
    this.mark = this.reach.at;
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

/** 站着的几段连成一片一片：在一块台子上爬，脚一下一下离地不算走了；离地半秒以上，或者高低差了一截，才是到了下一片。 */
function decks(tape: Tape, leg: Leg): [from: number, to: number][] {
  const out: [number, number][] = [];
  for (const [a, b, stand] of tape.rest) {
    if (!stand || a < leg.from || a >= leg.to) continue;
    const last = out[out.length - 1];
    if (last && a - last[1] < HZ / 2 && Math.abs((tape.y[a] as number) - (tape.y[last[1]] as number)) < 30) last[1] = b;
    else out.push([a, b]);
  }
  return out;
}

/** 你跟到第 at 张：放哪一段。没有好示范是 null。 */
export function clipAt(tape: Tape, at: number): [from: number, to: number] | null {
  if (at < 0 || at >= tape.n) return null;
  const leg = tape.legOf(at);
  if (at < leg.from || at >= leg.to) return null;
  const last = <T>(l: T[]): T | undefined => l[l.length - 1];
  const stands = decks(tape, leg);
  const hangs = tape.rest.filter(([a, , stand]) => !stand && a >= leg.from && a < leg.to);
  // 他正在这儿站着等台子：从要动身的那一刻算
  const here = tape.rest.find(([a, b, stand]) => stand && at >= a && at <= b && tape.road(at, b) < 60);
  if (here) at = here[1];

  // 从哪儿出发：身后最近的一块站得住的台子；太远了就挑一处挂得稳的，再没有就往回几秒
  const stood = last(stands.filter(([a]) => a <= at));
  let from = stood ? Math.min(at, Math.max(stood[0], stood[1] - LEAD)) : leg.from;
  if (at - from > BEFORE) {
    const hung = last(hangs.filter(([a, b]) => b <= at - 2 * HZ && a >= at - BEFORE));
    from = hung ? Math.max(hung[0], hung[1] - LEAD / 2) : at - 6 * HZ;
  }

  // 放到哪儿：前头第一块站得住、又真的过去了的台子；太远了一样挑一处挂得稳的
  const past = (i: number): boolean => i > at + HZ / 2 && tape.road(at, i) > PAST;
  const next = stands.filter(([a]) => past(a));
  const land = next.find(([a]) => a - from >= LEAST) ?? last(next);
  // 这一段走完了还没有站的地方：过了检查点那一下
  let to = land ? Math.min(land[1], land[0] + TAIL) : Math.min(leg.to + (tape.joined(leg.to) ? TAIL : 0), tape.n) - 1;
  const most = Math.max(at, from) + AFTER;
  if (to > most) {
    const hang = hangs.find(([a]) => a >= Math.max(at + 4 * HZ, from + LEAST) && a < most - TAIL / 2 && past(a));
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

/** 两秒以上手底下一点没变的（站着等台子、挂在缆车上、在太空里飘）：快进着放。站着不动的更快。 */
const FAST = 5;
const FAST_MOVING = 3;
/** 开头：镜头飞过去要一会儿，他站着等；结尾：站稳了让人看清楚。 */
const HOLD_IN = 0.75;
const HOLD_OUT = 0.55;

export class Lesson {
  readonly view: RemoteSim;
  private at: number;
  private shown: number;
  private lead = HOLD_IN;
  private tail = HOLD_OUT;
  private readonly dull: { from: number; to: number; rate: number }[] = [];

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
    const same = (a: number, b: number): boolean => {
      const [p, q] = [tape.fingers(a), tape.fingers(b)];
      return p.l === q.l && p.r === q.r && Math.hypot(p.ax - q.ax, p.ay - q.ay) < 0.25;
    };
    // 头尾各留半秒多照常放，看得出他停下来、动身
    for (let a = from, b = from; b <= to; b++) {
      if (b < to && same(a, b + 1)) continue;
      const moved = Math.hypot((tape.x[a] as number) - (tape.x[b] as number), (tape.y[a] as number) - (tape.y[b] as number));
      if (b - a > 2 * HZ) this.dull.push({ from: a + 12, to: b - 14, rate: moved < 50 ? FAST : FAST_MOVING });
      a = b + 1;
    }
    this.view.apply(tape.snap(from), this.clock(from));
  }

  /** 正在快进。 */
  get fast(): boolean {
    return this.lead <= 0 && !!this.skim;
  }
  private get skim(): number | undefined {
    return this.dull.find((d) => this.at >= d.from && this.at < d.to)?.rate;
  }
  get done(): boolean {
    return this.at >= this.clip[1] && this.tail <= 0;
  }
  /** 放到录的第几张了。 */
  get frame(): number {
    return this.at;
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
    this.at = Math.min(this.clip[1], this.at + dt * HZ * (this.skim ?? this.rate));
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
