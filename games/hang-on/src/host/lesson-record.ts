/**
 * 录示范（12-24，`npm run lessons` 和测试用，页面里不带）：把一份单人回放真的在物理里跑一遍，一秒记 20 张整个局面
 * （src/lessons.ts 的格式）。录的时候摔了的那几趟剪掉：每一段路只留最后一次从检查点出发、一口气走到下一个检查点的。
 * 卷屏的关里有靠被甩掉、在前面复活过去的，那一段没有好示范，就空着。
 */
import { digest, FINE, LESSON_HZ, packCol, type LessonFile } from '../lessons';
import { FACES, encodeSnap } from '../net/snap';
import type { Snap } from '../net/protocol';
import { CFG } from '../physics/config';
import { forPlayers, type Level, type Pt, type Rect } from '../physics/level';
import { createSim, type PadInput, type SimEvent } from '../physics/world';
import type { Tier } from '../sides';
import { stamp } from './shadow';

export interface Replay {
  dt: number;
  frames: Partial<PadInput>[][];
}

const R = CFG.bodyR;
/** 摔了、赢了是主机的事，示范里不放；风起风停一直在响，太多，也不记。 */
const DROP = new Set<SimEvent['type']>(['win', 'death', 'respawn', 'wind', 'betrayal', 'stuck']);
/** 快照里不用记的：每张自己算得出来的、只有别的手机才要的。 */
const SKIP = new Set(['n', 'lv', 't', 'cp', 'p', 'np', 'ic', 'ld', 'e', 'ek', 'w']);
/** 有的数要记得细一点（其余的放大一倍，取整）：角度、门开到几成、剩几秒。 */
const TIMES: Record<string, (at: number[]) => number> = {
  o: (at) => (at[1] === 2 ? 100 : 2),
  r: () => 2,
  gt: () => 100,
  f: (at) => ((at[0] as number) % 2 ? 20 : 1),
  s: () => 20,
  cb: () => 20,
  td: () => 2,
};

interface Shot {
  s: Snap;
  x: number;
  y: number;
  v: number;
  vy: number;
  arms: number[];
  face: number;
  bits: number;
  ax: number;
  ay: number;
  power: number;
}

/** 脚下这么近有一块不动的台子，左右都踩得到。 */
function standing(level: Level, s: Shot): boolean {
  if (Math.abs(s.vy) > 70) return false;
  return level.rects.some((r) => !r.hidden && r.kind === 'ground' && r.x <= s.x - R * 0.6 && r.x + r.w >= s.x + R * 0.6 && Math.abs(r.y - (s.y + R)) < 9);
}
const inside = (p: Pt, r: Rect): boolean => p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;

/** 歇得住的一段一段：站着的，挂着不怎么晃的，失重区里飘得慢的；太短的不算。 */
function restsOf(level: Level, shots: readonly Shot[], legs: LessonFile['legs']): LessonFile['rest'] {
  const out: LessonFile['rest'] = [];
  for (const [, from, to] of legs) {
    let start = from;
    const kind = (i: number): number => {
      const s = shots[i];
      if (!s || i >= to) return -1;
      if (standing(level, s)) return 1;
      return s.v < 60 && ((s.bits & 3) !== 0 || (level.zerog ?? []).some((z) => inside(s, z))) ? 0 : -1;
    };
    for (let i = from; i < to; i++) {
      const k = kind(i);
      if (i === from || kind(i - 1) !== k) start = i;
      if (k >= 0 && kind(i + 1) !== k && i - start >= (k ? 1 : 3)) out.push([start, i, k as 0 | 1]);
    }
  }
  return out;
}

/** 一份局面里每个数在哪儿。 */
function* numbers(s: Snap): Generator<[string, number[], number]> {
  const walk = function* (key: string, v: unknown, at: number[]): Generator<[string, number[], number]> {
    if (typeof v === 'number') yield [key, at, v];
    else if (Array.isArray(v)) for (let i = 0; i < v.length; i++) yield* walk(key, v[i], [...at, i]);
  };
  for (const [key, v] of Object.entries(s)) if (!SKIP.has(key)) yield* walk(key, v, []);
}

/** raw 是没按人数摆过的关卡，text 是那份回放的原文。录不到顶就扔错。 */
export async function recordLesson(raw: Level, tier: Tier, text: string): Promise<LessonFile> {
  const replay = JSON.parse(text) as Replay;
  const level = forPlayers(raw, 1);
  const sim = await createSim(level, 1, ...(level.stamina && tier >= 1 ? [{ mode: 'climb' as const, stamina: tier === 2 ? ('hard' as const) : ('medium' as const) }] : []));
  const shots: Shot[] = [];
  const events: [number, SimEvent][] = [];
  /** 每一段路从哪一张开始；中间摔了又复活的，从复活那一张重新算。 */
  const legs: { cp: number; from: number; to: number }[] = [{ cp: -1, from: 0, to: 0 }];
  let bits = 0;
  try {
    for (let i = 0; i < replay.frames.length + 1200 && !sim.won; i++) {
      const input = (replay.frames[i] ?? (replay.frames[replay.frames.length - 1] as Partial<PadInput>[]))[0] as PadInput;
      sim.setInput(0, input);
      sim.step(replay.dt);
      bits |= (input.gl ? 4 : 0) | (input.gr ? 8 : 0);
      const at = shots.length;
      for (const e of sim.events) {
        const leg = legs[legs.length - 1] as { cp: number; from: number; to: number };
        if (e.type === 'respawn') leg.from = at;
        if (e.type === 'checkpoint') {
          leg.to = at;
          legs.push({ cp: e.index, from: at, to: at });
        }
        if (!DROP.has(e.type) && !('phase' in e && e.phase === 'warn')) events.push([at, e]);
      }
      if (sim.time * LESSON_HZ + 1e-6 < at && !sim.won) continue;
      const p = sim.players[0]!;
      shots.push({
        s: encodeSnap(sim, at),
        x: p.body.x,
        y: p.body.y,
        v: Math.hypot(p.body.vx, p.body.vy),
        vy: p.body.vy,
        arms: p.arms.flatMap((a) => a.pts.slice(1).flatMap((q) => [q.x - p.body.x, q.y - p.body.y])),
        face: Math.max(0, FACES.indexOf(p.face)),
        bits: bits | (p.arms[0].grip ? 1 : 0) | (p.arms[1].grip ? 2 : 0),
        ax: input.ax ?? 0,
        ay: input.ay ?? 0,
        power: p.stamina ?? 1,
      });
      bits = 0;
    }
    if (!sim.won) throw new Error(`${raw.id}: the recorded climb does not reach the top`);
  } finally {
    sim.destroy();
  }
  (legs[legs.length - 1] as { to: number }).to = shots.length;

  // 只留走得通的：太短的（一复活就到了下一个检查点，是被卷屏甩过去的）整段不要
  const kept: Shot[] = [];
  const out: LessonFile['legs'] = [];
  const ev: LessonFile['ev'] = [];
  for (const l of legs) {
    const from = kept.length;
    const good = l.to - l.from >= LESSON_HZ / 2;
    if (good) {
      kept.push(...shots.slice(l.from, l.to));
      for (const [at, e] of events) if (at >= l.from && at < l.to) ev.push([at - l.from + from, slim(e)]);
    }
    out.push([l.cp, from, kept.length, Math.round((good ? l.from : 0) * (1000 / LESSON_HZ)) / 1000]);
  }
  const first = kept[0] as Shot;
  const me = [
    (s: Shot) => s.x * FINE,
    (s: Shot) => s.y * FINE,
    (s: Shot) => s.face,
    (s: Shot) => s.bits,
    (s: Shot) => s.ax * 20,
    (s: Shot) => s.ay * 20,
    (s: Shot) => s.power * 50,
    ...Array.from({ length: 12 }, (_, k) => (s: Shot) => (s.arms[k] as number) * FINE),
  ].map((get) => packCol(kept.map((s) => Math.round(get(s)))));
  const rows = kept.map((s) => new Map([...numbers(s.s)].map(([key, at, v]) => [`${key}.${at.join('.')}`, v])));
  const vary: LessonFile['vary'] = [];
  for (const [key, at] of numbers(first.s)) {
    const times = TIMES[key]?.(at) ?? 1;
    const col = rows.map((r) => Math.round((r.get(`${key}.${at.join('.')}`) ?? 0) * times));
    if (col.some((v) => v !== col[0])) vary.push([key, at, times, packCol(col)]);
  }
  const { n: _n, t: _t, p: _p, ic: _ic, ...rest } = first.s;
  return { v: stamp(level), r: digest(text), n: kept.length, legs: out, rest: restsOf(level, kept, out), snap: { ...rest, n: 0, t: 0, p: [] }, me, vary, ev };
}

/** 坐标、速度只要整数。 */
function slim(e: SimEvent): SimEvent {
  const o = { ...e } as Record<string, unknown>;
  for (const k of ['x', 'y', 'w', 'h', 'speed']) if (typeof o[k] === 'number') o[k] = Math.round(o[k] as number);
  return o as unknown as SimEvent;
}
