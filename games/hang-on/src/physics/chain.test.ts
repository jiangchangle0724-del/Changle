/** v2 验收：只摆初始姿势，抓链、荡、松手、抓对岸都由真实输入和 Rapier 完成。 */
import { expect, test } from 'vitest';
import { CFG, TETHER_LEN } from './config';
import type { Level } from './level';
import { createSim, type Sim } from './world';

const dt = 1 / 60;
const edge = 600;
const top = 300;
function canyon(gap?: number): Level {
  return {
    id: 'chain-test', v2: true, w: 4000, h: 2500,
    spawn: { x: 450, y: top - CFG.bodyR },
    goal: { x: 3800, y: 0, w: 100, h: 100 }, deathY: 2400,
    // 两岸同高、薄台（不能抓对岸的深墙作弊）；中间没有任何物件。
    rects: [{ x: 0, y: top, w: edge, h: 20 },
      ...(gap === undefined ? [] : [{ x: edge + gap, y: top, w: 1200, h: 20 }])],
  };
}

async function chain(n: number, gap?: number): Promise<Sim> {
  const sim = await createSim(canyon(gap), n, { mode: 'climb', stamina: 'hard' });
  for (let i = 0; i < n; i++) {
    const y = top + 90 + i * 180;
    sim.teleport(i, edge + 10, y, { hands: [
      { x: edge, y: i === 0 ? top + 10 : y - 98 },
      { x: edge, y: y + 82 },
    ] });
    sim.setInput(i, { ax: 0, ay: 0, gl: true, gr: false });
  }
  sim.step(dt);
  expect(sim.players[0]!.arms[0].grip?.kind).toBe('terrain');
  for (let i = 1; i < n; i++) {
    expect(sim.players[i]!.arms[0].grip).toMatchObject({ kind: 'player', player: i - 1, hand: 1 });
  }
  return sim;
}

async function bankTrial(n: number, frame: number, gap: number): Promise<boolean> {
  const sim = await chain(n, gap);
  try {
    const tip = sim.players[n - 1]!;
    for (let k = 0; k < frame + 120; k++) {
      const grabbing = k > frame + 7 && tip.body.x > edge + gap - 140;
      sim.players.forEach((_, i) => sim.setInput(i, {
        ax: k < frame ? (Math.sin(k * dt * 3) > 0 ? 1 : -1) : 1,
        ay: k < frame ? -0.3 : -0.2,
        gl: i !== n - 1 || k < frame || grabbing,
        gr: i === n - 1 && grabbing,
      }));
      sim.step(dt);
      if (k >= frame && (tip.arms.some((a) => a.grip?.rect === sim.level.rects[1]) || (tip.ground && tip.body.x > edge + gap))) return true;
      expect(tip.deaths).toBe(0);
    }
    return false;
  } finally { sim.destroy(); }
}

// 调参时扫描：2P 580..800/20、3P 850..1090/20、4P 1100..1460/40；
// 松手帧 60..210/3，最高成功格为 700/970/1260。保留可重复的实际抓岸输入。
// 1P 300..440/20 的最高成功格为 320；掌心防穿透后重扫松手帧，132/133 帧都能真抓住 320 px 对岸。
// 另有下方 28 种平地蓄力输入的 400 上限检查。
test.each([
  [1, 132, 320], [2, 159, 700], [3, 174, 970], [4, 180, 1260],
])('%i 人真实抓到同高度 %i 帧松手后的 %i px 对岸', async (n, frame, gap) => {
  expect(await bankTrial(n, frame, gap)).toBe(true);
  console.log(`v2 ${n}P: caught opposite bank across ${gap} px (release frame ${frame})`);
});

test('手拉手锚随被抓的那只手移动，每节约增加 200 px，身体系绳不拉长', async () => {
  const sim = await chain(4);
  try {
    for (let k = 0; k < 60; k++) sim.step(dt);
    for (let i = 1; i < 4; i++) {
      const p = sim.players[i]!;
      const previous = sim.players[i - 1]!;
      const g = p.arms[0].grip!;
      expect(g.hand).toBe(1);
      expect(Math.hypot(g.x - previous.arms[1].hand.x, g.y - previous.arms[1].hand.y)).toBeLessThan(0.1);
      expect(Math.hypot(p.body.x - previous.body.x, p.body.y - previous.body.y)).toBeGreaterThan(175);
      expect(Math.hypot(p.body.x - previous.body.x, p.body.y - previous.body.y)).toBeLessThan(230);
      expect(Math.hypot(p.body.x - g.x, p.body.y - g.y)).toBeLessThan(TETHER_LEN + 6);
      expect(p.rb.linearDamping()).toBeCloseTo(CFG.chainHangDamp, 5);
    }
    expect(sim.players[0]!.rb.linearDamping()).toBe(CFG.hangDamp);
  } finally { sim.destroy(); }
});

test('单人平地 28 种蓄力方向/时长，最高可及处不超过 400 px', async () => {
  let best = 0;
  for (const ay of [-1, -0.6, -0.3, 0]) for (const hold of [6, 12, 18, 24, 30, 45, 60]) {
    const sim = await createSim(canyon(), 1);
    try {
      sim.teleport(0, 580, 276, { hands: [{ x: 570, y: 300 }, { x: 590, y: 300 }] });
      sim.setInput(0, { ax: 0, ay: 0, gl: true, gr: true });
      sim.step(dt);
      const p = sim.players[0]!;
      for (let k = 0; k < hold + 90; k++) {
        sim.setInput(0, { ax: 1, ay: k < hold ? ay : -0.2, gl: k < hold, gr: k < hold });
        sim.step(dt);
        // 比真抓岸更宽松：只要手心高于台面下缘+抓取容差就算到得了。
        if (k >= hold) for (const a of p.arms) if (a.hand.y <= top + 37) best = Math.max(best, a.hand.x - edge);
      }
    } finally { sim.destroy(); }
  }
  console.log(`v2 solo lunge upper reach: ${best.toFixed(1)} px`);
  expect(best).toBeGreaterThan(300);
  expect(best).toBeLessThanOrEqual(400);
});

async function loadedAnchor(v2: boolean, hands: 1 | 2): Promise<Sim> {
  const lv = canyon();
  lv.v2 = v2;
  lv.rects = [{ x: 450, y: top, w: 300, h: 20 }];
  const sim = await createSim(lv, 4, { mode: 'climb', stamina: 'hard' });
  sim.teleport(0, 600, 385, { hands: [{ x: 580, y: 310 }, hands === 2 ? { x: 620, y: 310 } : null] });
  sim.setInput(0, { ax: 0, ay: 0, gl: true, gr: hands === 2 });
  // 双手抓前一人的身体，避免旧规则里下方的人先手酸、提前卸载上方。
  for (let i = 1; i < 4; i++) {
    const y = 385 + i * 95;
    sim.teleport(i, 600, y, { hands: [{ x: 585, y: y - 77 }, { x: 615, y: y - 77 }] });
    sim.setInput(i, { ax: 0, ay: 0, gl: true, gr: true });
  }
  sim.step(dt);
  for (let i = 1; i < 4; i++) expect(sim.players[i]!.arms.every((a) => a.grip?.player === i - 1)).toBe(true);
  return sim;
}

test.each([
  [false, 1, 3.75], [false, 2, 6.875], [true, 1, 3.75], [true, 2, 11 / 1.15],
] as const)('四人链 v2=%s、%i 只固定手，约 %f 秒疲劳滑脱', async (v2, hands, expected) => {
  const sim = await loadedAnchor(v2, hands);
  try {
    let at = Infinity;
    for (let k = 0; k < 12 / dt; k++) {
      sim.step(dt);
      if (sim.events.some((e) => e.type === 'tired' && e.player === 0)) { at = sim.time; break; }
    }
    expect(at).toBeCloseTo(expected, 1);
    console.log(`4P anchor v2=${v2}, hands=${hands}: ${at.toFixed(2)} s`);
    if (v2) expect(sim.players.slice(1).every((p) => p.stamina === 1)).toBe(true);
  } finally { sim.destroy(); }
});

test('四人链双固定手能荡三个来回，抓人本身不扣力气', async () => {
  const sim = await loadedAnchor(true, 2);
  try {
    for (let k = 0; k < Math.ceil(3 * 2 * Math.PI / 3 / dt); k++) {
      for (let i = 1; i < 4; i++) sim.setInput(i, { ax: Math.sin(k * dt * 3) > 0 ? 1 : -1, ay: -0.3, gl: true, gr: true });
      sim.step(dt);
      expect(sim.events.some((e) => e.type === 'tired')).toBe(false);
    }
    expect(sim.players[0]!.stamina).toBeGreaterThan(0.3);
    expect(sim.players[0]!.arms.every((a) => a.grip?.kind === 'terrain')).toBe(true);
    expect(sim.players.slice(1).every((p) => p.stamina === 1)).toBe(true);
    expect(sim.players.every((p) => p.deaths === 0)).toBe(true);
  } finally { sim.destroy(); }
});
