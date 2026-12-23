/** 自己回检查点（3.0，暂停那张纸里的「卡住了？回检查点」）：卡住、掉到下面几层又没摔死的时候用。 */
import { afterEach, describe, expect, test } from 'vitest';
import { arenaLevels } from './arenas';
import { CFG } from './config';
import type { Level } from './level';
import { createSim, type Rules, type Sim } from './world';

const level: Level = {
  id: 'back-test',
  world: 'table',
  w: 3000,
  h: 900,
  spawn: { x: 200, y: 560 },
  goal: { x: 2850, y: 400, w: 100, h: 200 },
  rects: [{ x: 0, y: 600, w: 3000, h: 300 }],
  checkpoints: [{ x: 1200, y: 560 }],
  deathY: 1200,
};
let sim: Sim | null = null;
afterEach(() => {
  sim?.destroy();
  sim = null;
});
async function make(players = 1, rules: Rules = { mode: 'climb' }, l: Level = level): Promise<Sim> {
  sim = await createSim(l, players, rules);
  return sim;
}
const run = (s: Sim, seconds: number, act?: 'back'): void => {
  for (let i = 0; i < Math.round(seconds / CFG.step); i++) {
    s.setInput(0, { ax: 0, ay: 0, gl: false, gr: false, ...(act ? { act } : {}) });
    s.step(CFG.step);
  }
};

describe('自己回检查点', () => {
  test('过了检查点：一秒后站在检查点旁边，算摔一次', async () => {
    const s = await make();
    s.teleport(0, 1200, 560);
    run(s, 0.3);
    expect(s.checkpoint).toBe(0);
    s.teleport(0, 2400, 560);
    run(s, 0.2);
    expect(s.back(0)).toBe(true);
    run(s, CFG.step);
    // 在哪儿卡的说一声（主机记一份）
    expect(s.events.find((e) => e.type === 'stuck')).toMatchObject({ player: 0, x: expect.closeTo(2400, -1) });
    run(s, CFG.respawnDelay + 0.3);
    const p = s.players[0]!;
    expect(p.dead).toBe(false);
    expect(Math.abs(p.body.x - 1200)).toBeLessThan(120);
    expect(p.deaths).toBe(1);
  });

  test('还没过检查点：回起点', async () => {
    const s = await make();
    s.teleport(0, 900, 560);
    run(s, 0.2);
    s.back(0);
    run(s, CFG.respawnDelay + 0.3);
    expect(Math.abs(s.players[0]!.body.x - 200)).toBeLessThan(120);
  });

  test('加入的手机连发十几帧也只算一次；正躺着的时候按没用', async () => {
    const s = await make();
    run(s, 0.1);
    run(s, 0.2, 'back');
    expect(s.players[0]!.dead).toBe(true);
    expect(s.back(0)).toBe(false);
    run(s, CFG.respawnDelay + 0.4);
    expect(s.players[0]!.deaths).toBe(1);
  });

  test('是自己要回的：刚被队友松开也不算他背叛', async () => {
    const s = await make(2);
    run(s, 0.1);
    s.players[0]!.heldBy = { by: 1, t: s.time };
    s.back(0);
    run(s, 0.1);
    expect(s.betrayals).toEqual([]);
  });

  test('坐不住、场地类玩法没有这个键', async () => {
    const arena = arenaLevels()[0]!;
    expect((await make(2, { mode: 'last' }, arena)).canBack).toBe(false);
    sim!.destroy();
    expect((await make(2, { mode: 'climb' }, arena)).canBack).toBe(false);
    sim!.destroy();
    expect((await make(2, { mode: 'race' })).canBack).toBe(true);
  });
});
