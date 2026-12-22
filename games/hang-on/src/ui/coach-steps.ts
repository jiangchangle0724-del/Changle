/**
 * 第一次玩的教学走到哪一步了（3.0）。不看懂没看懂，看手上做到了没有：推了、抓住了、两只手换着抓了几下。
 * 只有数，不碰页面（coach.ts 画）；会玩的人一上手就把三步做完了，不用跳过。
 */
export type CoachStep = 'reach' | 'grab' | 'swap' | 'done';
export const STEPS: readonly CoachStep[] = ['reach', 'grab', 'swap', 'done'];
/** 换着手抓几下算会了。 */
export const SWAPS = 4;
/** 推住多久、抓住多久算做到了（秒）。 */
const REACH_S = 0.35;
const GRAB_S = 0.2;
/** 往对的那边推了多少才算；松开、推错多久提醒一次「方向别松」。 */
const PUSH = 0.45;
const AWAY_S = 0.9;

export interface CoachInput {
  ax: number;
  ay: number;
  /** 两只手抓着东西没有。 */
  hold: readonly [boolean, boolean];
}

export class CoachSteps {
  step: CoachStep = 'reach';
  /** 换手换了几下。 */
  swaps = 0;
  /** 这一步站了多久（秒）：太久了晃一晃提醒。 */
  stuck = 0;
  /** 学到抓、换手的时候方向松了（或者推错了边）：手不会往前伸，先提醒接着推。 */
  slack = false;
  private away = 0;
  private held = 0;
  private last: 0 | 1 | null = null;
  private was: [boolean, boolean] = [false, false];

  /** dir：往哪边走是对的（1 右，-1 左）。 */
  constructor(private readonly dir: 1 | -1 = 1) {}

  /** 过了 dt 秒，手上是这样；走到下一步（或者又换了一下手、该提醒了）返回 true。 */
  feed(i: CoachInput, dt: number): boolean {
    const was = this.slack;
    const push = i.ax * this.dir > PUSH;
    this.away = push || this.step === 'reach' || this.step === 'done' ? 0 : this.away + dt;
    this.slack = this.away > AWAY_S;
    return this.walk(i, push, dt) || was !== this.slack;
  }

  private walk(i: CoachInput, push: boolean, dt: number): boolean {
    this.stuck += dt;
    const { hold } = i;
    // 哪只手刚抓住
    const fresh = ([0, 1] as const).filter((k) => hold[k] && !this.was[k]);
    this.was = [hold[0], hold[1]];
    if (this.step === 'reach') {
      this.held = push ? this.held + dt : 0;
      // 已经在抓了：这一步早就会了
      if (this.held >= REACH_S || hold[0] || hold[1]) return this.go('grab');
      return false;
    }
    if (this.step === 'grab') {
      this.held = hold[0] || hold[1] ? this.held + dt : 0;
      if (this.held < GRAB_S) return false;
      this.last = hold[1] ? 1 : 0;
      return this.go('swap');
    }
    if (this.step === 'swap') {
      const next = fresh.find((k) => k !== this.last);
      if (next === undefined) return false;
      this.last = next;
      this.swaps++;
      this.stuck = 0;
      if (this.swaps >= SWAPS) return this.go('done');
      return true;
    }
    return false;
  }

  private go(step: CoachStep): true {
    this.step = step;
    this.held = 0;
    this.stuck = 0;
    return true;
  }
}
