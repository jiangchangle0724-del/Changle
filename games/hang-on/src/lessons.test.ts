/**
 * 示范（12-24，`npm run lessons` 做的）：一个人能玩的每一关都有一份，是照现在这一版关卡、现在这一份回放录的；
 * 解开来的局面和物理里真跑一遍的一样。改了关卡、换了回放没重跑，这里会红。
 */
import { describe, expect, test } from 'vitest';
import { recordLesson, type Replay } from './host/lesson-record';
import { stamp } from './host/shadow';
import { digest, hasLesson, LESSON_HZ, loadLesson, packCol, Tape, unpackCol, type LessonFile } from './lessons';
import { FEST_LEVELS, ruleTierOfLevel, SOLO_LEVELS } from './levels';
import { encodeSnap, RemoteSim } from './net/snap';
import { forPlayers, type Level } from './physics/level';
import { createSim } from './physics/world';

const texts = import.meta.glob(['../levels/replays/*.json', '../levels/fest/replays/*.json'], { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;
const replayText = async (id: string): Promise<string> => {
  const get = [`../levels/replays/${id}.p1.json`, `../levels/replays/${id}.json`, `../levels/fest/replays/${id}.p1.json`].map((p) => texts[p]).find(Boolean);
  if (!get) throw new Error(`${id} 没有单人回放`);
  return get();
};
const ALONE = [...SOLO_LEVELS, ...FEST_LEVELS];
const byId = (id: string): Level => ALONE.find((l) => l.id === id) as Level;

describe('一列数写成一串字', () => {
  test('写进去什么，读出来还是什么', () => {
    const cols = [[], [0], [7], [0, 0, 0, 0, 0], [5, 5, 5, 6, 6, 40, -40, -40], [-3000, 12000, 12000, 12001, 0], Array.from({ length: 700 }, () => 9), Array.from({ length: 500 }, (_, i) => Math.round(Math.sin(i / 7) * 300) | 0)];
    for (const c of cols) expect([...unpackCol(packCol(c), c.length)]).toEqual(c);
  });
  test('放进 JSON 里不用转义，好多个没变的只占几个字', () => {
    const s = packCol([...Array.from({ length: 87 }, (_, i) => (i % 2 ? i - 43 : 0)), ...Array.from({ length: 400 }, () => 3)]);
    expect(JSON.stringify(s)).toHaveLength(s.length + 2);
    expect(packCol(Array.from({ length: 800 }, () => 4)).length).toBeLessThan(25);
  });
});

describe('示范', () => {
  test.each(ALONE.map((l) => [l.id, l] as const))('%s：有一份，照的是现在这一版关卡和回放，每一段路接得上', async (id, raw) => {
    expect(hasLesson(id)).toBe(true);
    const f = (await loadLesson(id)) as LessonFile;
    const level = forPlayers(raw, 1);
    expect(f.v, '关卡改过了，跑一下 npm run lessons').toBe(stamp(level));
    expect(f.r, '回放换过了，跑一下 npm run lessons').toBe(digest(await replayText(id)));
    const tape = new Tape(f);
    expect(tape.legs[0]).toMatchObject({ cp: -1, from: 0 });
    expect(tape.legs[tape.legs.length - 1]!.to).toBe(f.n);
    tape.legs.forEach((l, k) => {
      if (k) expect(l.from).toBe(tape.legs[k - 1]!.to);
      if (l.to === l.from) return;
      // 每一段从起点、检查点旁边出发，走到下一个检查点、终点旁边，中间没有凭空跳过去的
      const at = (i: number): { x: number; y: number } => ({ x: tape.x[i]!, y: tape.y[i]! });
      const near = (i: number, p: { x: number; y: number }): number => Math.hypot(at(i).x - p.x, at(i).y - p.y);
      if (l.cp < 0) expect(near(l.from, level.spawn)).toBeLessThan(60);
      else expect(near(l.from, level.checkpoints![l.cp]!)).toBeLessThan(200);
      for (let i = l.from + 1; i < l.to; i++) expect(near(i, at(i - 1)), `${id} 第 ${i} 张`).toBeLessThan(id === 'snow-31' ? 150 : 90);
    });
    // 最后一张在终点里
    const g = level.goal;
    const end = { x: tape.x[f.n - 1]!, y: tape.y[f.n - 1]! };
    expect(end.x > g.x - 60 && end.x < g.x + g.w + 60 && end.y > g.y - 60 && end.y < g.y + g.h + 60).toBe(true);
    expect(JSON.stringify(f).length).toBeLessThan(120_000);
  });

  test('没有好示范的只有绣球镇影塔前面那几段（录的那一趟是被卷屏甩过去的）', async () => {
    const none: string[] = [];
    for (const l of ALONE) for (const leg of new Tape((await loadLesson(l.id)) as LessonFile).legs) if (leg.to === leg.from) none.push(`${l.id} ${leg.cp}`);
    expect(none.filter((x) => !x.startsWith('house-41 '))).toEqual(['table-18 2']);
    const t = new Tape((await loadLesson('house-41')) as LessonFile);
    expect(t.legAfter(2)).toBeNull();
    expect(t.legAfter(5)).not.toBeNull();
  });

  test.each(['table-02', 'van-08', 'kitchen-212', 'house-42'])('%s：现在再录一遍，和存着的一个字不差', async (id) => {
    const l = byId(id);
    expect(JSON.parse(JSON.stringify(await recordLesson(l, ruleTierOfLevel(l), await replayText(id))))).toEqual(JSON.parse(JSON.stringify(await loadLesson(id))));
  });

  // 绳子、跷跷板、饼干、蜡烛；钥匙、门、灯；浮着的箱子；冰溜子和手酸
  test.each(['bonus-01', 'house-42', 'van-12', 'table-05', 'snow-33'])('%s：解开来的局面和物理里真跑的一样', async (id) => {
    const l = byId(id);
    const tier = ruleTierOfLevel(l);
    const level = forPlayers(l, 1);
    const replay = JSON.parse(await replayText(id)) as Replay;
    const tape = new Tape((await loadLesson(id)) as LessonFile);
    const view = new RemoteSim(() => level, level);
    const sim = await createSim(level, 1, ...(level.stamina && tier >= 1 ? [{ mode: 'climb' as const, stamina: tier === 2 ? ('hard' as const) : ('medium' as const) }] : []));
    let checked = 0;
    try {
      for (const frame of replay.frames) {
        sim.setInput(0, frame[0] as Parameters<typeof sim.setInput>[1]);
        sim.step(replay.dt);
        if (sim.won) break;
        // 正好是记了一张的那一步
        const n = Math.round(sim.time * LESSON_HZ);
        if (Math.abs(sim.time * LESSON_HZ - n) > 1e-3) continue;
        const leg = tape.legs.find((x) => n > Math.round(x.t * LESSON_HZ) && n - Math.round(x.t * LESSON_HZ) < x.to - x.from);
        if (!leg) continue;
        checked++;
        const i = leg.from + n - Math.round(leg.t * LESSON_HZ);
        const s = tape.snap(i);
        view.seq = -1;
        view.apply(s, i * 50);
        view.advance(i * 50 + 1000);
        const real = encodeSnap(sim, i);
        const [a, b] = [view.players[0]!, sim.players[0]!];
        expect(Math.hypot(a.body.x - b.body.x, a.body.y - b.body.y)).toBeLessThan(0.5);
        a.arms.forEach((arm, k) => {
          const other = b.arms[k]!;
          arm.pts.forEach((p, j) => expect(Math.hypot(p.x - other.pts[j]!.x, p.y - other.pts[j]!.y), `第 ${i} 张 胳膊 ${k} 第 ${j} 个点`).toBeLessThan(1.1));
          expect(!!arm.grip).toBe(!!other.grip);
        });
        expect(s.t).toBeCloseTo(real.t, 2);
        expect(view.checkpoint).toBe(sim.checkpoint);
        view.props.forEach((o, k) => {
          expect(Math.hypot(o.x - sim.props[k]!.x, o.y - sim.props[k]!.y)).toBeLessThan(0.6);
          expect(Math.abs(o.angle - sim.props[k]!.angle)).toBeLessThan(0.01);
        });
        view.ropes.forEach((r, k) => expect(Math.hypot(r.handle.x - sim.ropes[k]!.handle.x, r.handle.y - sim.ropes[k]!.handle.y)).toBeLessThan(0.6));
        expect(view.fadings.map((f) => f.on)).toEqual(sim.fadings.map((f) => f.on));
        view.gates.forEach((g, k) => expect(Math.abs(g.open - sim.gates[k]!.open)).toBeLessThan(0.02));
        expect(view.keys.map((k) => [k.found, k.used])).toEqual(sim.keys.map((k) => [k.found, k.used]));
        expect(Math.abs((a.stamina ?? 1) - (b.stamina ?? 1))).toBeLessThan(0.03);
      }
    } finally {
      sim.destroy();
    }
    expect(checked).toBeGreaterThan(60);
  });
});
