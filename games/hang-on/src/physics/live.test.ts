/**
 * 真人玩的两条规矩（3.0，world.ts 的 live）：手自己找附近能抓的地方；拎着轻东西不能自己推自己。
 * 关着的时候一字不差（回放、验收都关着跑），所以这里也查关着的时候什么都没多出来。
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { Level } from './level';
import { CFG } from './config';
import { createSim, type Sim } from './world';

const flat = (over: Partial<Level> = {}): Level => ({
  id: 'live-test',
  w: 3000,
  h: 900,
  spawn: { x: 200, y: 560 },
  goal: { x: 2850, y: 400, w: 100, h: 200 },
  rects: [{ x: 0, y: 600, w: 3000, h: 300 }],
  deathY: 880,
  ...over,
});

/** 新手的按法：摇杆一直往右推，左右手半秒换一次。 */
async function pushRight(level: Level, live: boolean, seconds: number): Promise<Sim> {
  const sim = await createSim(level, 1, { mode: 'climb' });
  sim.live = live;
  for (let i = 0; i < seconds * 60; i++) {
    const left = Math.floor(i / 30) % 2 === 0;
    sim.setInput(0, { ax: 1, ay: 0, gl: left, gr: !left });
    sim.step(CFG.step);
    sim.step(CFG.step);
  }
  return sim;
}

describe('live rules for real players', () => {
  let off: Sim;
  let on: Sim;
  beforeAll(async () => {
    off = await pushRight(flat(), false, 10);
    on = await pushRight(flat(), true, 10);
  });

  it('a beginner pushing right and tapping hands gets somewhere', () => {
    expect(on.players[0]!.body.x).toBeGreaterThan(off.players[0]!.body.x + 300);
    expect(on.players[0]!.grabs).toBeGreaterThan(off.players[0]!.grabs + 5);
  });

  it('keeps no grab hints when off, so recorded runs stay as they were', () => {
    expect(off.leads.length).toBe(0);
  });

  it('shows where an empty hand would grab, within reach, in the way the stick points', async () => {
    const sim = await createSim(flat(), 1, { mode: 'climb' });
    sim.live = true;
    for (let i = 0; i < 60; i++) {
      sim.setInput(0, { ax: 1, ay: 0, gl: false, gr: false });
      sim.step(CFG.step);
    }
    const p = sim.players[0]!;
    const lead = sim.leads[0]![1]!;
    expect(lead.y).toBeCloseTo(600, 0);
    expect(lead.x).toBeGreaterThan(p.body.x);
    expect(Math.hypot(lead.x - p.body.x, lead.y - p.body.y)).toBeLessThan(CFG.leadFar + 30);
    // 推进去够不着的地方（天上）就没有
    for (let i = 0; i < 12; i++) {
      sim.setInput(0, { ax: 0, ay: -1, gl: false, gr: false });
      sim.step(CFG.step);
    }
    expect(sim.leads[0]).toEqual([null, null]);
    sim.destroy();
  });

  it('pushing up while standing reaches up: the floor underfoot does not count, a wall beside does', async () => {
    const sim = await createSim(flat({ rects: [{ x: 0, y: 600, w: 3000, h: 300 }, { x: 80, y: 300, w: 80, h: 300 }], spawn: { x: 192, y: 576 } }), 1, { mode: 'climb' });
    sim.live = true;
    const aim = (deg: number) => {
      const a = (deg * Math.PI) / 180;
      // 站稳了再看：悬空时张开的角度小
      for (let i = 0; i < 40; i++) {
        sim.setInput(0, { ax: Math.cos(a), ay: -Math.sin(a), gl: false, gr: false });
        sim.step(CFG.step);
      }
      return sim.leads[0]!;
    };
    // 往右、稍微往上：右手还是够脚前面的地
    expect(aim(0)[1]!.y).toBeCloseTo(600, 0);
    expect(aim(12)[1]!.y).toBeCloseTo(600, 0);
    // 推右上：右手不往地上带；左手够得着左边的墙，照旧
    const [left, right] = aim(50);
    expect(right).toBeNull();
    expect(left!.x).toBeCloseTo(160, 0);
    expect(left!.y).toBeLessThan(sim.players[0]!.body.y);
    sim.destroy();
  });

  it('will not steer a hand into spikes the stick does not point at', async () => {
    const sim = await createSim(flat({ hazards: [{ kind: 'spike', x: 225, y: 586, w: 200, h: 14 }], spawn: { x: 150, y: 560 } }), 1, { mode: 'climb' });
    sim.live = true;
    for (let i = 0; i < 40; i++) {
      sim.setInput(0, { ax: 1, ay: 0, gl: false, gr: false });
      sim.step(CFG.step);
    }
    for (const q of sim.leads[0] ?? []) if (q) expect(q.x < 225 - CFG.handR || q.x > 425).toBe(true);
    sim.destroy();
  });

  it('carrying something light no longer pushes you faster and faster', async () => {
    const run = async (live: boolean): Promise<number> => {
      const sim = await createSim(flat({ keys: [{ x: 262, y: 585 }] as unknown as Level['keys'] }), 1, { mode: 'climb' });
      sim.live = live;
      let top = 0;
      let held = false;
      for (let i = 0; i < 60 * 8; i++) {
        held ||= sim.players[0]!.arms.some((a) => a.grip?.kind === 'prop');
        sim.setInput(0, held ? { ax: 1, ay: -0.15, gl: true, gr: true } : { ax: 1, ay: 0.5, gl: true, gr: true });
        sim.step(CFG.step);
        sim.step(CFG.step);
        if (held) top = Math.max(top, Math.abs(sim.players[0]!.body.vx));
      }
      sim.destroy();
      return held ? top : -1;
    };
    const fast = await run(true);
    // 抓到了才算数
    expect(fast).toBeGreaterThan(0);
    expect(fast).toBeLessThan(700);
  });
});
