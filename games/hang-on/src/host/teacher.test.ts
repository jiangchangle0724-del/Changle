/** 叫陪练的总管（12-24）：在哪儿摔的就把哪儿做一遍，看完留手印，过去了收回去。 */
import { describe, expect, test } from 'vitest';
import { loadLesson, Tape, type LessonFile } from '../lessons';
import { FEST_LEVELS, LEVELS, SOLO_LEVELS } from '../levels';
import { forPlayers, type Level, type Pt } from '../physics/level';
import { Teacher } from './teacher';
import type { World } from './lesson';

const ALONE = [...SOLO_LEVELS, ...FEST_LEVELS];
const levelOf = (id: string): Level => forPlayers([...ALONE, ...LEVELS].find((l) => l.id === id) as Level, 1);
const at = (t: Tape, i: number): Pt => ({ x: t.x[i]!, y: t.y[i]! });
const world = (t: Tape, i: number): World => {
  const d = t.done(i);
  return { keys: d.keys.map((k) => ({ found: !!(k & 1), used: !!(k & 2) })), gates: d.gates.map((open) => ({ open })) };
};
async function ready(level: Level): Promise<Teacher> {
  const t = new Teacher();
  t.arm(level);
  for (let i = 0; i < 200 && !t['tape']; i++) await new Promise((r) => setTimeout(r, 5));
  return t;
}
/** 照着录的走到第 to 张（十分之一秒看一次）。 */
function walk(t: Teacher, tape: Tape, from: number, to: number, cp: number): boolean {
  let past = false;
  for (let i = from; i <= to; i += 2) past = t.step(0.1, at(tape, i), cp, world(tape, i)) || past;
  return past;
}

describe('叫陪练', () => {
  test('这一局叫不了他、这一关没有示范、关卡改过了：不出来', async () => {
    const t = new Teacher();
    t.arm(null);
    expect([t.can, t.asking]).toEqual([false, null]);
    expect(t.call({ x: 0, y: 0 }, -1, {})).toBeNull();
    // 要两个人才过得去的关没有
    const two = await ready(levelOf('table-06'));
    two.step(0.1, { x: 0, y: 0 }, -1, {});
    expect(two.can).toBe(false);
    const level = levelOf('table-01');
    const old = await ready({ ...level, deathY: level.deathY + 1 });
    old.step(0.1, level.spawn, -1, {});
    expect(old.can).toBe(false);
  });
  test('等着下的时候换了一关：晚到的不算数', async () => {
    const files = new Map<string, (f: LessonFile | null) => void>();
    const t = new Teacher((id) => new Promise((r) => files.set(id, r)));
    const [a, b] = [levelOf('table-01'), levelOf('table-02')];
    t.arm(a);
    t.arm(b);
    files.get('table-02')!(await loadLesson('table-02'));
    files.get('table-01')!(await loadLesson('table-01'));
    await new Promise((r) => setTimeout(r, 5));
    t.step(0.1, b.spawn, -1, {});
    expect(t.can).toBe(true);
    expect(t.call(b.spawn, -1, {})!.view.level).toBe(b);
  });

  test.each(ALONE.map((l) => [l.id, l] as const))('%s：在哪儿摔了三次，就把哪儿做一遍', async (id) => {
    const level = levelOf(id);
    const tape = new Tape((await loadLesson(id)) as LessonFile);
    for (const leg of tape.legs) {
      const n = leg.to - leg.from;
      for (const k of [0.15, 0.5, 0.85]) {
        const x = leg.from + Math.floor(n * k);
        if (n < 20) continue;
        const t = await ready(level);
        for (let fall = 0; fall < 3; fall++) {
          // 录的时候自己也站着等了二三十秒台子的那几关，等着的时候问一句不算冤枉
          if (!['van-21', 'snow-31', 'house-37', 'house-41'].includes(id)) expect(t.asking).toBeNull();
          walk(t, tape, leg.from, x, leg.cp);
          t.fell();
          // 回到检查点
          t.step(0.1, at(tape, leg.from), leg.cp, world(tape, leg.from));
        }
        t.step(0.1, at(tape, leg.from), leg.cp, world(tape, leg.from));
        expect(t.asking, `第 ${x} 张`).toBe('first');
        const l = t.call(at(tape, leg.from), leg.cp, world(tape, x))!;
        const [a, b] = l.clip;
        // 摔的那一下在里面（或者就从那儿旁边出发），后面还看得到他怎么过去
        const near = Math.hypot(tape.x[a]! - tape.x[x]!, tape.y[a]! - tape.y[x]!);
        expect(a <= x || near < 160, `${x}: ${a}-${b} ${near}`).toBe(true);
        expect(b, `${x}: ${a}-${b}`).toBeGreaterThan(Math.min(x + 6, leg.to - 2));
        expect([t.asking, t.can]).toEqual([null, false]);
      }
    }
  });

  test('看完：墙上留着手印，键变成再看一遍，第二遍放慢；走过去了说一声，手印一个个收掉', async () => {
    const level = levelOf('table-04');
    const tape = new Tape((await loadLesson('table-04')) as LessonFile);
    const t = await ready(level);
    walk(t, tape, 0, 125, -1);
    walk(t, tape, 126, 140, 0);
    const l = t.call(at(tape, 140), 0, {})!;
    expect(l.rate).toBe(1);
    expect(t.called).toBe(true);
    // 他做着：抓一处印一处，不会还没抓就先印上
    let most = 0;
    while (!l.done) {
      l.step(1 / 60);
      t.stamp();
      expect(t.prints.every((p) => p.at <= l.frame)).toBe(true);
      expect(t.prints.length).toBeGreaterThanOrEqual(most);
      most = t.prints.length;
    }
    t.end();
    expect(t.lesson).toBeNull();
    const left = t.prints.length;
    expect(left).toBeGreaterThanOrEqual(2);
    for (const p of t.prints) expect(level.rects.some((r) => p.x > r.x - 17 && p.x < r.x + r.w + 17 && p.y > r.y - 17 && p.y < r.y + r.h + 17)).toBe(true);
    // 刚回来，一步没走，不说「过去了」
    expect(t.step(0.1, at(tape, 140), 0, {})).toBe(false);
    expect(t.asking).toBe('again');
    const twice = t.call(at(tape, 140), 0, {})!;
    expect(twice.clip).toEqual(l.clip);
    expect(twice.rate).toBeLessThan(1);
    t.end();
    expect(walk(t, tape, 140, l.clip[1], 0)).toBe(true);
    expect(t.asking).toBeNull();
    expect(t.prints.length).toBeLessThan(left);
    // 换个地方再叫：又从平常的快慢放
    walk(t, tape, l.clip[1], l.clip[1] + 20, 0);
    expect(t.call(at(tape, l.clip[1] + 20), 0, {})!.rate).toBe(1);
    t.end();
    // 正摔着：身子在底下，照最远到过的地方放
    const again = t.call(null, 0, {})!;
    t.end();
    expect(again.clip[0]).toBeGreaterThan(100);
  });
  test('没走过去也不会一直贴着：手印过四十几秒自己收', async () => {
    const tape = new Tape((await loadLesson('table-04')) as LessonFile);
    const t = await ready(levelOf('table-04'));
    walk(t, tape, 0, 100, -1);
    t.call(at(tape, 100), -1, {});
    t.end();
    expect(t.prints.length).toBeGreaterThan(0);
    for (let i = 0; i < 460; i++) t.step(0.1, at(tape, 100), -1, {});
    expect(t.prints).toHaveLength(0);
  });
  test('新的一局：都不要了', async () => {
    const level = levelOf('table-04');
    const t = await ready(level);
    t.step(0.1, level.spawn, -1, {});
    t.call(level.spawn, -1, {});
    t.arm(level);
    expect([t.lesson, t.prints.length, t.called, t.asking]).toEqual([null, 0, false, null]);
  });
});
