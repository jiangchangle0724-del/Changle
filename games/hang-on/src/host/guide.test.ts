/** 陪练怎么走（12-24）：到一处等你、等久了再做一遍、你跟上来他往前、你摔回去他也回来；要坐台子的，台子来了才上。 */
import { describe, expect, test } from 'vitest';
import { loadGuide, type GuideRun } from '../guides';
import guide01 from '../guides/table-01.json';
import guide26 from '../guides/kitchen-26.json';
import { DAILY_LEVELS, LEVELS } from '../levels';
import { forPlayers, type Level } from '../physics/level';
import { alongOf } from '../ui/hud';
import { machinesOf, type Pose } from './clockwork';
import { Guide } from './guide';
import { HZ, Shadow } from './shadow';

const level = forPlayers(LEVELS.find((l) => l.id === 'table-01') as Level, 1);
const run = guide01 as unknown as GuideRun;
const DT = 1 / 60;
/** 人站在 at 不动，过 s 秒。 */
function wait(g: Guide, at: { x: number; y: number }, s: number, cp = -1, t0 = 0): void {
  for (let i = 0; i < s / DT; i++) g.step(DT, t0 + i * DT, at, alongOf(level, at, cp));
}
const stop = (k: number): { x: number; y: number } => ({ x: run.stops[k]![1], y: run.stops[k]![2] });
/** 站在第 k 处的时候过了几个检查点。 */
const cpAt = (k: number): number => run.cp.filter((t) => t <= run.stops[k]![0] / 12).length - 1;
const near = (g: Guide, p: { x: number; y: number }): number => Math.hypot(g.look().p.body.x - p.x, g.look().p.body.y - p.y);

describe('陪练怎么走', () => {
  test('走到第一处停下来等：你没动，他不往前跑', () => {
    const g = new Guide(run, level);
    wait(g, level.spawn, 0.5);
    expect(g.look().stand).toBe(false);
    wait(g, level.spawn, 3.5);
    expect(g.look().stand).toBe(true);
    expect(near(g, stop(0))).toBeLessThan(40);
  });
  test('等了几秒你还没上来：淡掉，回到这一段的头上再做一遍，又停在同一处', () => {
    const g = new Guide(run, level);
    wait(g, level.spawn, 2.7);
    let gone = false;
    let back = Infinity;
    let stands = 0;
    let was = true;
    for (let i = 0; i < 14 / DT; i++) {
      wait(g, level.spawn, DT);
      const l = g.look();
      gone ||= l.fade === 0;
      if (gone && !l.stand && l.fade) back = Math.min(back, l.p.body.x);
      if (l.stand && !was) stands++;
      was = l.stand;
    }
    expect(gone).toBe(true);
    expect(back).toBeLessThan(level.spawn.x + 60);
    expect(stands).toBeGreaterThanOrEqual(1);
    wait(g, level.spawn, 3);
    expect(g.look().p.body.x).toBeLessThan(stop(0).x + 40);
  });
  test('你走到他旁边：他往下一处去，在那儿等', () => {
    const g = new Guide(run, level);
    wait(g, level.spawn, 3);
    for (let k = 0; k < 3; k++) {
      wait(g, stop(k), 4, cpAt(k));
      expect(g.look().stand).toBe(true);
      expect(near(g, stop(k + 1))).toBeLessThan(40);
    }
  });
  test('你一下子跑到前面去了：他直接出现在你前面那一段，不在后头追', () => {
    const g = new Guide(run, level);
    wait(g, level.spawn, 3);
    wait(g, stop(4), 4.5, cpAt(4));
    expect(near(g, stop(5))).toBeLessThan(60);
  });
  test('你摔回起点：过一会儿他也回来，从你这一段做起', () => {
    const g = new Guide(run, level);
    for (let k = 0; k < 4; k++) wait(g, k ? stop(k - 1) : level.spawn, 4, k ? cpAt(k - 1) : -1);
    expect(near(g, stop(3))).toBeLessThan(40);
    wait(g, level.spawn, 6);
    expect(g.look().p.body.x).toBeLessThan(stop(0).x + 60);
  });
  test('跟到顶：他站在终点那儿挥手，不会再淡掉', () => {
    const g = new Guide(run, level);
    for (let k = 0; k <= run.stops.length; k++) wait(g, k ? stop(k - 1) : level.spawn, 4, k ? cpAt(k - 1) : -1);
    wait(g, stop(run.stops.length - 1), 20, cpAt(run.stops.length - 1));
    expect(near(g, { x: run.end[0], y: run.end[1] })).toBeLessThan(40);
    expect(g.look()).toMatchObject({ stand: true, fade: 1 });
    expect(g.along).toBe(1);
  });
  test('要坐升降台的那一段：你上来了他也先等着，台子转回录的时候那个样子才动身；你没跟上，他等得也久一点', () => {
    const r = guide26 as unknown as GuideRun;
    const l = forPlayers(LEVELS.find((x) => x.id === 'kitchen-26') as Level, 1);
    const k = r.stops.findIndex((x) => x[4] > 20);
    const [at, x, y, leave, beat] = r.stops[k]!;
    const cp = r.cp.filter((t) => t <= at / HZ).length - 1;
    const g = new Guide(r, l);
    // 一上来就站到那一处：他走完手上这一段，直接在那儿出来
    let t = 0;
    const run = (s: number, p: { x: number; y: number }): void => {
      for (let i = 0; i < s / DT; i++, t += DT) g.step(DT, t, p, alongOf(l, p, cp));
    };
    run(r.stops[0]![0] / HZ + 0.8, { x, y });
    expect(g.look().stand).toBe(true);
    expect(near(g, { x, y })).toBeLessThan(60);
    // 最多等一圈，走的那一下正好对着钟
    let left = -1;
    for (let i = 0; i < (beat + 1) / DT && left < 0; i++) {
      run(DT, { x, y });
      if (g.playing !== null) left = t;
    }
    expect(left).toBeGreaterThan(0);
    const off = ((left - leave / HZ) % beat + beat) % beat;
    expect(Math.min(off, beat - off)).toBeLessThan(0.2);
    // 他上去了，你还站在底下：等的时候比平常长，不会几秒就回来
    const ride = (r.stops[k + 1]![0] - leave) / HZ;
    run(ride + 12, { x, y });
    expect(near(g, { x: r.stops[k + 1]![1], y: r.stops[k + 1]![2] })).toBeLessThan(60);
  });
  test.each(DAILY_LEVELS.map((l) => [l.id, l] as const))('%s：跟着他走到顶，他踩的、坐的、躲的机关那一刻真的在那儿', async (id, raw) => {
    const l = forPlayers(raw, 1);
    const r = (await loadGuide(id)) as GuideRun;
    const shadow = new Shadow(r);
    const pose = (t: number): Pose => {
      const p = shadow.at(t)!;
      return { ...p.body, hands: p.arms.filter((a) => a.grip).map((a) => a.hand) };
    };
    const machines = machinesOf(l);
    const g = new Guide(r, l);
    const spots = [{ x: l.spawn.x, y: l.spawn.y, t: 0 }, ...r.stops.map(([f, x, y]) => ({ x, y, t: f / HZ })), { x: r.end[0], y: r.end[1], t: r.t }];
    const beats = [r.beat ?? 0, ...r.stops.map((s) => s[4])];
    let [me, t, lag, waited] = [0, 0, 0.9, 0];
    let ridden = 0;
    for (; t < 1500 && g.along < 1; t += 1 / 30) {
      const s = spots[me]!;
      g.step(1 / 30, t, s, alongOf(l, s, r.cp.filter((c) => c <= s.t).length - 1));
      // 他站定了，过一会儿跟上去（每次隔的时间不一样，钟才会走乱）
      waited = g.look().stand && Math.hypot(g.look().p.body.x - spots[me + 1]!.x, g.look().p.body.y - spots[me + 1]!.y) < 70 ? waited + 1 / 30 : 0;
      if (waited > lag) [me, lag, waited] = [me + 1, 0.5 + ((lag * 7.31) % 4.3), 0];
      const at = g.playing;
      if (at === null || !beats[me]) continue;
      // 这一段照着钟走的那一样：录的时候碰着它的那一刻，现在它也在那儿
      for (const m of machines) {
        if (Math.abs(m.period - beats[me]!) > 0.01 || !m.near(at, pose(at))) continue;
        if (m.kind === 'vent' || m.kind === 'wind') continue;
        ridden++;
        expect(m.drift(at, t, pose(at)), `${m.kind}${m.i} 录的第 ${at.toFixed(1)} 秒，现在第 ${t.toFixed(1)} 秒`).toBeLessThan(26);
      }
    }
    expect(g.along, `${t.toFixed(0)} 秒还没到顶`).toBe(1);
    if (l.movers?.length || l.lifts?.length) expect(ridden).toBeGreaterThan(30);
  });
  test('减弱动效：站着等的时候不跳', () => {
    const g = new Guide(run, level, true);
    wait(g, level.spawn, 3.2);
    const ys = new Set<number>();
    for (let i = 0; i < 60; i++) {
      wait(g, level.spawn, DT);
      ys.add(Math.round(g.look().p.body.y));
    }
    expect(ys.size).toBe(1);
  });
});
