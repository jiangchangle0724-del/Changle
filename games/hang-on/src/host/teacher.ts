/**
 * 叫陪练的总管（12-24）：一个人玩的这一局有没有他、你卡在哪、该不该冒那个键、放哪一段、放完了墙上留哪几个手印。
 * 规矩都在 lesson.ts，这里只管一局里的先后；不碰画面，host/main.ts 每一步喂它、照它说的画。
 */
import { loadLesson, Tape, type LessonFile } from '../lessons';
import type { Level, Pt } from '../physics/level';
import { clipAt, Lesson, Reach, Stuck, type World } from './lesson';
import { stamp } from './shadow';

/** 他抓过的一处：哪只手、在哪。 */
export interface Print extends Pt {
  hand: 0 | 1;
  /** 录的第几张抓上的：你走过了那一张就收掉。 */
  at: number;
}

/** 再看一遍放慢一点；八秒以上的慢太多就拖了，少慢一点。 */
const SLOW = 0.6;
const SLOW_LONG = 0.75;
/** 手印最多留几秒（这一局走着的时候）、最多几个，挨得太近的只留一个。 */
const PRINTS_S = 45;
const PRINTS = 12;
const APART = 34;

/** 这一段里他抓过的不动的地方；会动的（升降台、缆车、绳子、箱子）过一会儿就不在那儿了，不留。 */
export function printsOf(tape: Tape, level: Level, [from, to]: readonly [number, number]): Print[] {
  const out: Print[] = [];
  for (const g of tape.grabs(from, to)) {
    const still = level.rects.some((r) => !r.hidden && g.x > r.x - 16 && g.x < r.x + r.w + 16 && g.y > r.y - 16 && g.y < r.y + r.h + 16);
    if (still && !out.some((p) => Math.hypot(p.x - g.x, p.y - g.y) < APART)) out.push(g);
  }
  return out.slice(0, PRINTS);
}

export class Teacher {
  /** 正在放的那一段；没在放是 null。 */
  lesson: Lesson | null = null;
  /** 这一局叫过他没有（到顶的时候记一笔）。 */
  called = false;
  /** 他抓过的地方：做的时候抓一处印一处，看完了留在墙上，你走过一个少一个。 */
  prints: readonly Print[] = [];
  private marks: readonly Print[] = [];
  private printsT = 0;
  private level: Level | null = null;
  private tape: Tape | null = null;
  private reach: Reach | null = null;
  private stuck: Stuck | null = null;
  private clock = 0;
  /** 这一处看过几遍。 */
  private seen = 0;

  constructor(private readonly load: (id: string) => Promise<LessonFile | null> = loadLesson) {}

  /** 新的一局摆好了；null：这一局叫不了他（几个人一起、别的玩法、自制关）。 */
  arm(level: Level | null): void {
    this.lesson = null;
    this.tape = this.reach = this.stuck = null;
    this.prints = [];
    this.seen = this.clock = 0;
    this.called = false;
    this.level = level;
    if (!level) return;
    void this.load(level.id).then((f) => {
      // 等着下的时候又换了一局；存着的示范是老关卡的（网站刚更新）
      if (this.level !== level || !f || f.v !== stamp(level)) return;
      this.tape = new Tape(f);
      this.reach = new Reach(this.tape);
      this.stuck = new Stuck(this.tape, this.reach);
    });
  }

  /** 现在叫得出来（暂停那张纸里那一行）。 */
  get can(): boolean {
    return !this.lesson && !!this.reach && this.reach.at >= 0;
  }
  /** 底下要不要冒那个键：头一回问，还是看过了再看一遍。 */
  get asking(): 'first' | 'again' | null {
    return this.can && this.stuck?.on ? (this.seen ? 'again' : 'first') : null;
  }

  /** 他等着的时候你又摔了几轮：变了就把话再说一遍。 */
  get nudge(): number {
    return this.stuck?.nudge ?? 0;
  }

  /** 这一局走了 dt 秒。返回 true：刚过了看过示范的那一处。 */
  step(dt: number, me: Pt, cp: number, world: World): boolean {
    this.clock += dt;
    // 十分之一秒看一次就够
    if (this.clock < 0.1 || !this.reach || !this.stuck) return false;
    const gone = this.clock;
    this.clock = 0;
    this.reach.step(me, cp, world, gone);
    if (this.prints.length) {
      this.printsT += gone;
      const { at } = this.reach;
      if (this.printsT > PRINTS_S) this.prints = [];
      else if (this.prints.some((p) => p.at <= at)) this.prints = this.prints.filter((p) => p.at > at);
    }
    if (!this.stuck.step(gone)) return false;
    const watched = this.seen > 0;
    this.seen = 0;
    return watched;
  }
  /** 摔了一次。 */
  fell(): void {
    this.reach?.fell();
    this.stuck?.fell();
  }

  /** 叫他出来：从你跟到的地方放一段；叫不出来是 null。me：你在哪，正摔着的时候不算数，给 null。 */
  call(me: Pt | null, cp: number, world: World): Lesson | null {
    if (!this.can || !this.tape || !this.reach || !this.level) return null;
    if (me) {
      this.reach.step(me, cp, world, 0);
      this.reach.settle(me, world);
    }
    const clip = clipAt(this.tape, this.reach.at);
    if (!clip) return null;
    const slow = clip[1] - clip[0] > 160 ? SLOW_LONG : SLOW;
    this.lesson = new Lesson(this.tape, this.level, clip, this.seen ? slow : 1);
    this.seen++;
    this.called = true;
    this.prints = [];
    this.marks = printsOf(this.tape, this.level, clip);
    return this.lesson;
  }
  /** 你过不去的是哪一处（最远跟到的那一张）；没有示范是 null。 */
  get spot(): Pt | null {
    const i = this.reach?.at ?? -1;
    return this.tape && i >= 0 ? { x: this.tape.x[i] as number, y: this.tape.y[i] as number } : null;
  }
  /** 他正做着：抓到哪一处，哪一处印上（画的比录的晚一张）。 */
  stamp(): void {
    const at = (this.lesson?.frame ?? 0) - 1.5;
    const n = this.marks.filter((p) => p.at <= at).length;
    if (this.lesson && n !== this.prints.length) this.prints = this.marks.slice(0, n);
  }
  /** 放完了、不看了：回到自己这一局，墙上留下他的手印，键变成「再看一遍」。 */
  end(): void {
    if (!this.lesson) return;
    this.prints = this.marks;
    this.printsT = 0;
    this.lesson = null;
    this.stuck?.watched();
  }
}
