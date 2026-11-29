import { expect, test, vi } from 'vitest';
import { CFG } from './config';
import type { Level } from './level';
import { createSim, type Sim } from './world';

const step = 1 / 120;
const level = (v2: boolean): Level => ({
  id: 'chain-guards', v2, w: 2400, h: 1800,
  spawn: { x: 600, y: 385 }, goal: { x: 2200, y: 0, w: 100, h: 100 },
  rects: [{ x: 450, y: 300, w: 300, h: 20 }], deathY: 1700,
});

/** 所有抓握均由输入建立；这里只摆初始手掌位置。 */
async function reverseChain(v2: boolean, reciprocal = false, tired = false): Promise<Sim> {
  const sim = await createSim(level(v2), reciprocal ? 2 : 3, { mode: 'climb', ...(tired ? { stamina: 'hard' as const } : {}) });
  for (let i = 0; i < sim.players.length; i++) {
    const y = 385 + i * 170;
    sim.teleport(i, 600, y, { hands: [
      { x: i === 0 ? 580 : 600, y: i === 0 ? 310 : y - 85 },
      { x: 600, y: y + 85 },
    ] });
    sim.setInput(i, { ax: 0, ay: 0, gl: i === 0 || (reciprocal && i === 1), gr: i < sim.players.length - 1 });
  }
  sim.step(step * 2);
  expect(sim.players[0]!.arms[0].grip?.kind).toBe('terrain');
  expect(sim.players[0]!.arms[1].grip?.player).toBe(1);
  if (reciprocal) expect(sim.players[1]!.arms[0].grip?.player).toBe(0);
  else expect(sim.players[1]!.arms[1].grip?.player).toBe(2);
  return sim;
}

test('只有 v2 沿反向抓握的真实关节传播支点；旧关仍保留原先的悬空拉力限制', async () => {
  for (const v2 of [false, true]) {
    const sim = await reverseChain(v2);
    try {
      sim.setInput(1, { ax: 0.2, ay: 0, gl: false, gr: true });
      for (let i = 0; i < (CFG.airPullTime + 0.3) / step; i++) sim.step(step);
      const middle = sim.players[1]!;
      expect(middle.dead || middle.ground).toBe(false);
      expect(sim.players[0]!.arms[0].grip?.kind).toBe('terrain');
      expect(sim.players[0]!.arms[1].grip?.player).toBe(1);
      expect(middle.arms[1].grip?.player).toBe(2);
      if (v2) expect(Math.abs(middle.rb.userForce().x)).toBeGreaterThan(1);
      else expect(middle.rb.userForce().x).toBe(0);
    } finally { sim.destroy(); }
  }
});

test('反向握着的手仍连支点，反复抓放自己的手不会获得甩力；最终离开支点正常加力', async () => {
  const sim = await reverseChain(true, true);
  try {
    const tip = sim.players[1]!;
    for (let i = 0; i < 30; i++) {
      sim.setInput(1, { ax: 1, ay: -0.3, gl: true, gr: false });
      sim.step(step);
    }
    const initial = tip.rb.linvel();
    expect(Math.hypot(initial.x, initial.y)).toBeGreaterThan(50);
    const velocity = vi.spyOn(tip.rb, 'setLinvel');
    for (let i = 0; i < 3; i++) {
      sim.setInput(1, { ax: 1, ay: -0.3, gl: false, gr: false });
      sim.step(step);
      expect(tip.arms[0].grip).toBeNull();
      expect(sim.players[0]!.arms[1].grip?.player).toBe(1);
      expect(velocity).not.toHaveBeenCalled();
      sim.setInput(1, { ax: 1, ay: -0.3, gl: true, gr: false });
      sim.step(step);
      expect(tip.arms[0].grip?.player).toBe(0);
    }
    velocity.mockRestore();
    // 先去掉反向边，再松末端自己的最后一只手，才是真正离开支点。
    sim.setInput(0, { ax: 0, ay: 0, gl: true, gr: false });
    sim.step(step);
    for (let i = 0; i < 30; i++) sim.step(step);
    const boost = vi.spyOn(tip.rb, 'setLinvel');
    const before = tip.rb.linvel();
    sim.setInput(1, { ax: 1, ay: -0.3, gl: false, gr: false });
    sim.step(step);
    expect(boost).toHaveBeenCalledOnce();
    const requested = boost.mock.calls[0]![0];
    expect(Math.hypot(requested.x - before.x, requested.y - before.y)).toBeGreaterThan(50);
    expect(tip.arms[0].grip).toBeNull();
  } finally { sim.destroy(); }
});

test('v2 上方主动抓下方空手也承重，只有一只手抓墙仍约 3.75 秒累脱', async () => {
  const sim = await reverseChain(true, false, true);
  try {
    expect(sim.players[0]!.arms.map((a) => a.grip?.kind)).toEqual(['terrain', 'player']);
    let at = Infinity;
    for (let i = 0; i < 6 / step; i++) {
      sim.step(step);
      if (sim.events.some((e) => e.type === 'tired' && e.player === 0)) { at = sim.time; break; }
    }
    expect(at).toBeCloseTo(6 / 1.6, 1);
    expect(sim.players.slice(1).every((p) => p.stamina === 1)).toBe(true);
  } finally { sim.destroy(); }
});
