/**
 * 陪练怎么走（12-24，src/guides.ts）：他爬的是录好的那一遍，但不自顾自跑到顶：到一处站得住的地方就停下来等你、跳着挥手，
 * 你跟上来了他再往前；等了一会儿你还没上来，他回到你这一段的头上再做一遍；你摔回前面去了，他也回去。
 * 机关照着钟走的关（缆车、蒸笼、卷屏）一停就对不上机关，那种关照着时间一路跑到顶，在上面等。
 * 不碰画面、不碰物理：每帧给它时间和你在哪，拿走他这会儿的样子。
 */
import type { GuideRun } from '../guides';
import type { Level, Pt } from '../physics/level';
import type { PlayerView } from '../render/view';
import { alongOf } from '../ui/hud';
import { beckon, HZ, Shadow } from './shadow';

interface Stop {
  /** 录好的那一遍的第几秒。 */
  t: number;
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
  private readonly waits: boolean;
  private state: 'go' | 'wait' | 'away' = 'go';
  /** 正往第几处去、站在第几处；录好的那一遍放到第几秒。 */
  private seg = 1;
  private pos = 0;
  private since = 0;
  private patience = PATIENCE;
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
    this.waits = run.stops.length > 0;
    this.stops = [
      { t: 0, at: level.spawn, along: 0 },
      ...run.stops.map(([f, x, y]) => ({ t: f / HZ, at: { x, y }, along: alongOf(level, { x, y }, cpAt(f / HZ)) })),
      { t: run.t, at: { x: run.end[0], y: run.end[1] }, along: 1 },
    ];
  }

  /** 走一步：dt 是这一步多久，time 是这一局第几秒，me、along 是玩的人在哪、走到几成。 */
  step(dt: number, time: number, me: Pt, along: number): void {
    this.since += dt;
    if (!this.waits) {
      this.pos = Math.min(time, this.run.t);
      if (time >= this.run.t && this.state !== 'wait') this.stand();
      return;
    }
    this.follow(dt, me, along);
    const next = Math.min(this.got + 1, this.stops.length - 1);
    if (this.state === 'away') {
      if (this.since < AWAY) return;
      this.pos = (this.stops[this.seg - 1] as Stop).t;
      this.state = 'go';
      this.since = 0;
      this.from = null;
      return;
    }
    if (this.state === 'go') {
      // 人已经跑到他前面去了：快一点跟上
      this.pos += dt * (next > this.seg ? 1.7 : 1);
      if (this.pos >= (this.stops[this.seg] as Stop).t) this.stand();
      return;
    }
    if (next > this.seg + 1) this.hop(next);
    else if (next > this.seg) this.leave();
    else if (next < this.seg) this.hop(next);
    else if (this.since > this.patience && this.seg < this.stops.length - 1) {
      this.patience = Math.min(PATIENCE_MAX, this.patience * 1.5);
      this.hop(this.seg);
    }
  }

  /** 他走到几成了（顶上那条绳子上的小点）。 */
  get along(): number {
    const b = this.stops[this.seg] as Stop;
    const a = this.stops[this.seg - 1] as Stop;
    if (this.state === 'wait') return b.along;
    return lerp(a.along, b.along, Math.max(0, Math.min(1, (this.pos - a.t) / (b.t - a.t || 1))));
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
    this.pos = (this.waits ? (this.stops[this.seg] as Stop).t : this.run.t);
    if (!this.waits) this.seg = this.stops.length - 1;
    this.from = this.run.at(this.pos);
    this.state = 'wait';
    this.since = 0;
  }
  /** 往下一处去。 */
  private leave(): void {
    this.from = beckon((this.stops[this.seg] as Stop).at, this.since, this.still);
    this.seg++;
    this.state = 'go';
    this.since = 0;
  }
  /** 淡掉，从第 seg 段的头上再出来，走给他看。 */
  private hop(seg: number): void {
    this.from = this.state === 'wait' ? beckon((this.stops[this.seg] as Stop).at, this.since, this.still) : this.run.at(this.pos);
    this.seg = Math.max(1, seg);
    this.state = 'away';
    this.since = 0;
  }
}
