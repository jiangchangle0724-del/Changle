/** 陪练怎么走（12-24）：到一处等你、等久了再做一遍、你跟上来他往前、你摔回去他也回来；机关照钟走的关照时间一路跑。 */
import { describe, expect, test } from 'vitest';
import type { GuideRun } from '../guides';
import guide01 from '../guides/table-01.json';
import guide26 from '../guides/kitchen-26.json';
import { LEVELS } from '../levels';
import { forPlayers, type Level } from '../physics/level';
import { alongOf } from '../ui/hud';
import { Guide } from './guide';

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
  test('机关照钟走的关：不等人，第几秒就在第几秒的地方，到顶了站着等', () => {
    const r = guide26 as unknown as GuideRun;
    const l = forPlayers(LEVELS.find((x) => x.id === 'kitchen-26') as Level, 1);
    expect(r.stops).toEqual([]);
    const g = new Guide(r, l);
    const go = (t: number): void => g.step(DT, t, l.spawn, 0);
    go(30);
    const a = { ...g.look().p.body };
    go(30);
    expect(g.look().p.body).toMatchObject({ x: a.x, y: a.y });
    expect(g.look().stand).toBe(false);
    go(r.t + 1);
    for (let i = 0; i < 60; i++) go(r.t + 1);
    expect(g.look().stand).toBe(true);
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
