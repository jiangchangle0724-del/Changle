/**
 * 陪练怎么走（12-24，src/guides.ts）：他爬的是录好的那一遍，但不自顾自跑到顶：到一处站得住的地方就停下来等你、跳着挥手，
 * 你跟上来了他再往前；等了一会儿你还没上来，他回到你这一段的头上再做一遍；你摔回前面去了，他也回去。
 * 下一段要坐升降台、缆车，要等汽柱、摆锤的，他等到那一样转回录的时候那个样子才动身（src/host/clockwork.ts），
 * 所以他踩上去的时候台子真的在那儿，跟着他上就是。
 * 不碰画面、不碰物理：每帧给它时间和你在哪，拿走他这会儿的样子。
 */
import type { GuideRun } from '../guides';
import type { Level, Pt } from '../physics/level';
import type { PlayerView } from '../render/view';
import { alongOf } from '../ui/hud';
import { beckon, HZ, Shadow } from './shadow';

interface Stop {
  /** 录好的那一遍的第几秒到的、第几秒动身的。 */
  t: number;
  leave: number;
  /** 下一段照的钟几秒一圈；0 是随时能走。 */
  beat: number;
  at: Pt;
  /** 在这一关的几成（顶上那条绳子的算法）。 */
  along: number;
}

/** 人离他这么近、走过了他，就算跟上来了。 */
const NEAR = 125;
/** 退回去这么多（几成）、过了这么久还没回来，算是摔回去了。 */
const BACK = 0.05;
const BACK_S = 0.7;
/** 等几秒就再做一遍；一直没跟上，一次比一次等得久一点，别老在眼前晃。 */
const PATIENCE = 5.5;
const PATIENCE_MAX = 15;
/** 淡掉、换个地方再出来要几秒；站定、起步的时候两个样子匀着换。 */
const AWAY = 0.36;
const BLEND = 0.2;
/** 钟转到了：差这么一点（秒）都算，差的那一点从录好的里面跳过去。 */
const ON_TIME = 0.12;

const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const mixPt = (a: Pt, b: Pt, k: number): Pt => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) });
/** 两个样子匀着换：k 从 0（a）到 1（b）。 */
function mix(a: PlayerView, b: PlayerView, k: number): PlayerView {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const arm = (i: 0 | 1): PlayerView['arms'][0] => {
    const p = a.arms[i];
    const q = b.arms[i];
    return { ...q, hand: mixPt(p.hand, q.hand, k), pts: q.pts.map((pt, j) => mixPt(p.pts[j] ?? pt, pt, k)) };
  };
  return { ...b, body: { ...b.body, ...mixPt(a.body, b.body, k) }, arms: [arm(0), arm(1)] };
}

export class Guide {
  private readonly run: Shadow;
  /** 第一个是起点，最后一个是到顶以后站的地方。 */
  private readonly stops: Stop[];
  private state: 'go' | 'wait' | 'away' = 'go';
  /** 正往第几处去、站在第几处；录好的那一遍放到第几秒。 */
  private seg = 1;
  private pos = 0;
  private since = 0;
  private patience = PATIENCE;
  /** 回到这一段的头上了，要再做一遍给他看（不等人，钟到了就走）。 */
  private again = false;
  /** 玩的人跟到第几处了；从什么时候起退回去了。 */
  private got = 0;
  private lost = 0;
  private from: PlayerView | null = null;

  constructor(
    run: GuideRun,
    level: Level,
    private readonly still = false,
  ) {
    this.run = new Shadow(run);
    const cpAt = (t: number): number => run.cp.reduce((n, at, i) => (at <= t ? i : n), -1);
    this.stops = [
      { t: 0, leave: 0, beat: run.beat ?? 0, at: level.spawn, along: 0 },
      ...run.stops.map(([f, x, y, leave, beat]) => ({ t: f / HZ, leave: leave / HZ, beat, at: { x, y }, along: alongOf(level, { x, y }, cpAt(f / HZ)) })),
      { t: run.t, leave: run.t, beat: 0, at: { x: run.end[0], y: run.end[1] }, along: 1 },
    ];
  }

  /** 走一步：dt 是这一步多久，time 是这一局第几秒，me、along 是玩的人在哪、走到几成。 */
  step(dt: number, time: number, me: Pt, along: number): void {
    this.since += dt;
    this.follow(dt, me, along);
    const end = this.stops.length - 1;
    const next = Math.min(this.got + 1, end);
    if (this.state === 'away') {
      if (this.since < AWAY) return;
      // 在这一段的头上出来，站着，钟到了就走
      this.seg--;
      this.state = 'wait';
      this.since = 0;
      this.from = null;
      this.again = true;
      return;
    }
    if (this.state === 'go') {
      // 人已经跑到他前面去了：快一点跟上（坐着台子的那一段快不了，一快就对不上了）
      this.pos += dt * (next > this.seg && !(this.stops[this.seg - 1] as Stop).beat ? 1.7 : 1);
      if (this.pos >= (this.stops[this.seg] as Stop).t) this.stand();
      return;
    }
    if (next > this.seg + 1 || next < this.seg) this.hop(next);
    else if (this.again || next > this.seg) this.leave(time);
    else if (this.seg < end && this.since > this.limit()) {
      this.patience = Math.min(PATIENCE_MAX, this.patience * 1.5);
      this.hop(this.seg);
    }
  }
  /** 等多久还没人上来，就回去再做一遍：来的那一段越长、越要等台子，等得越久。 */
  private limit(): number {
    const a = this.stops[this.seg - 1] as Stop | undefined;
    return this.patience + (a ? Math.max(0, (this.stops[this.seg] as Stop).t - a.leave - 3) + a.beat : 0);
  }

  /** 正走着：演到录好的那一遍的第几秒；站着等、换地方的时候是 null（测试拿它对机关）。 */
  get playing(): number | null {
    return this.state === 'go' ? this.pos : null;
  }
  /** 他走到几成了（顶上那条绳子上的小点）。 */
  get along(): number {
    const b = this.stops[this.seg] as Stop;
    const a = this.stops[this.seg - 1] as Stop;
    if (this.state === 'wait') return b.along;
    return lerp(a.along, b.along, Math.max(0, Math.min(1, (this.pos - a.leave) / (b.t - a.leave || 1))));
  }

  /** 他这会儿的样子；stand：站着等（看得清楚一点）；fade：0 是正淡掉、换地方。 */
  look(): { p: PlayerView; stand: boolean; fade: number } {
    if (this.state === 'wait') {
      const p = beckon((this.stops[this.seg] as Stop).at, this.since, this.still);
      return { p: this.from ? mix(this.from, p, this.since / BLEND) : p, stand: true, fade: 1 };
    }
    const p = this.run.at(this.pos) as PlayerView;
    if (this.state === 'away') return { p: this.from ?? p, stand: false, fade: 0 };
    return { p: this.from ? mix(this.from, p, this.since / BLEND) : p, stand: false, fade: 1 };
  }

  /** 玩的人跟到第几处了：走过了、走到他旁边了就算；摔回去、绕回去一会儿了才往回算。 */
  private follow(dt: number, me: Pt, along: number): void {
    const was = this.got;
    for (let k = this.got + 1; k < this.stops.length; k++) {
      const s = this.stops[k] as Stop;
      if (along >= s.along - 0.01 || Math.hypot(me.x - s.at.x, me.y - s.at.y) < NEAR) this.got = k;
    }
    if (this.got !== was) this.patience = PATIENCE;
    const here = this.stops[this.got] as Stop;
    const behind = this.got > 0 && along < here.along - BACK && Math.hypot(me.x - here.at.x, me.y - here.at.y) > NEAR * 1.6;
    this.lost = behind ? this.lost + dt : 0;
    if (this.lost < BACK_S) return;
    this.lost = 0;
    while (this.got > 0 && along < (this.stops[this.got] as Stop).along - 0.02) this.got--;
  }
  private stand(): void {
    this.pos = (this.stops[this.seg] as Stop).t;
    this.from = this.run.at(this.pos);
    this.state = 'wait';
    this.since = 0;
  }
  /** 往下一处去；要照钟走的，等它转到录的时候那个样子。 */
  private leave(time: number): void {
    const s = this.stops[this.seg] as Stop;
    const late = s.beat ? (((time - s.leave) % s.beat) + s.beat) % s.beat : 0;
    if (late > ON_TIME) return;
    this.from = beckon(s.at, this.since, this.still);
    this.pos = s.leave + late;
    this.again = false;
    this.seg++;
    this.state = 'go';
    this.since = 0;
  }
  /** 淡掉，从第 seg 段的头上再出来，走给他看。 */
  private hop(seg: number): void {
    this.from = this.state === 'wait' ? beckon((this.stops[this.seg] as Stop).at, this.since, this.still) : this.run.at(this.pos);
    this.seg = Math.max(1, seg);
    this.again = false;
    this.state = 'away';
    this.since = 0;
  }
}
