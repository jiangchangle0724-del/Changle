/**
 * 手不许卡住（12-22）：Steve 的截图（涨潮集装箱速攀，摔了 17 次）里左手掉在柱子底下、台子外头的夹缝里，摇杆往右上推也拉不出来。
 * 出生点离左墙 30 px，胳膊一律往外摆 55 px，手一上来就在墙里头，被挤到了墙底下，每一条命都这样。
 * 真人玩的局面打开 loosen：摆不下就换个方向摆；手被挡着去不了该去的地方，零点几秒就摆回来（world.ts loosenHands）。
 * 每一关乱玩一阵、看手有没有卡住的检查在 scripts/hand-scan.mjs。
 */
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ARENAS, FEST_LEVELS, GOLD_ARENAS, levelById, LEVELS, MULTI_LEVELS, TEAM_LEVELS } from '../levels';
import { CFG } from './config';
import type { Level, Pt } from './level';
import { createSim, type Arm, type Player, type Sim } from './world';

const dt = CFG.step;
interface Inside {
  freeArm(p: Player, k: number, to?: Pt): void;
  embedDepth(q: Pt): number;
  armHeld(arm: Arm): boolean;
}
const inside = (sim: Sim): Inside => sim as unknown as Inside;
const gap = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);

let sim: Sim | null = null;
afterEach(() => {
  sim?.destroy();
  sim = null;
});
async function real(level: Level, players = 1): Promise<Sim> {
  sim = await createSim(level, players);
  sim.live = true;
  sim.loosen();
  return sim;
}
/** 推 seconds 秒；返回这段时间里谁跑得最快。 */
function push(s: Sim, seconds: number, input: { ax: number; ay: number; gl?: boolean; gr?: boolean }, who = 0): number {
  let top = 0;
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    s.setInput(who, { gl: false, gr: false, ...input });
    s.step(dt);
    for (const p of s.players) top = Math.max(top, Math.hypot(p.body.vx, p.body.vy));
  }
  return top;
}

describe('涨潮集装箱速攀（Steve 12-22 的截图）', () => {
  const level = levelById('van-208')!;
  const aim = { ax: 0.45, ay: -0.89 };
  const reached = (p: Player): number[] => p.arms.map((a) => gap(a.hand, { x: p.body.x + a.side * CFG.shoulderDX + aim.ax * CFG.reach, y: p.body.y + CFG.shoulderDY + aim.ay * CFG.reach }));

  test('负对照：不打开的话，左手在墙底下出不来', async () => {
    sim = await createSim(level, 1);
    push(sim, 0.3, { ax: 0, ay: 0 });
    push(sim, 1.5, aim);
    expect(reached(sim.players[0]!)[0]).toBeGreaterThan(80);
  });

  test('一上来推右上，半秒里两只手都到摇杆指的那边', async () => {
    const s = await real(level);
    const p = s.players[0]!;
    for (const a of p.arms) expect(inside(s).embedDepth(a.hand)).toBe(0);
    push(s, 0.3, { ax: 0, ay: 0 });
    push(s, 0.5, aim);
    for (const d of reached(p)) expect(d).toBeLessThan(40);
  });

  test('摔死再回来也一样，人不会被自己的胳膊弹飞', async () => {
    const s = await real(level);
    const p = s.players[0]!;
    // 在很远的地方摔的：胳膊要照新地方摆（12-22 差点照摔死的地方摆，关节一拉人飞出去一万多 px/s）
    s.teleport(0, 3000, -4000);
    push(s, 0.2, { ax: 0, ay: 0 });
    s.teleport(0, level.spawn.x, level.spawn.y);
    for (const a of p.arms) {
      expect(gap(a.hand, p.body)).toBeLessThan(130);
      expect(inside(s).embedDepth(a.hand)).toBe(0);
    }
    expect(push(s, 0.3, { ax: 0, ay: 0 })).toBeLessThan(700);
    push(s, 0.5, aim);
    for (const d of reached(p)) expect(d).toBeLessThan(40);
  });
});

describe('胳膊穿过台子（Steve 12-22 的第二张截图，后厨那关，摇杆松着）', () => {
  // 25 px 厚的铁台子，右头顶着墙；人站在上面，右胳膊直直穿过台子，手在下面
  const level: Level = {
    id: 'through-test',
    world: 'kitchen',
    w: 1600,
    h: 900,
    spawn: { x: 460, y: 376 },
    goal: { x: 1400, y: 100, w: 100, h: 100 },
    rects: [
      { x: 300, y: 400, w: 240, h: 25, material: 'metal' },
      { x: 540, y: 0, w: 40, h: 900, material: 'metal' },
      { x: 0, y: 800, w: 540, h: 100, kind: 'ground' },
    ],
    deathY: 1000,
  };
  const ways = { 松着: [0, 0], 往上: [0, -1], 往下: [0, 1], 往左: [-1, 0], 往右: [1, 0], 往左上: [-0.7, -0.7] } as const;
  const through = async (loose: boolean, ax: number, ay: number): Promise<number> => {
    const s = await createSim(level, 1);
    s.live = true;
    if (loose) s.loosen();
    s.teleport(0, 460, 376, { hands: [{ x: 415, y: 385 }, { x: 508, y: 440 }] });
    let last = 0;
    for (let i = 0; i < 1.5 / dt; i++) {
      s.setInput(0, { ax, ay, gl: false, gr: false });
      s.step(dt);
      if (s.players[0]!.arms[1].hand.y > 425) last = i * dt;
    }
    s.destroy();
    return last;
  };
  test('负对照：不打开的话，松着、怎么推都穿在里头', async () => {
    for (const [ax, ay] of Object.values(ways)) expect(await through(false, ax, ay)).toBeGreaterThan(1.4);
  });
  test('松着、往哪推，五分之一秒里都出来', async () => {
    const took = Object.fromEntries(await Promise.all(Object.entries(ways).map(async ([name, [ax, ay]]) => [name, await through(true, ax, ay)] as const)));
    for (const [name, t] of Object.entries(took)) expect(t, name).toBeLessThan(0.2);
  });

  test('抓着台子的底、人已经翻到上面（就是这么穿进去的）：抓着不动它，一松手就回到台子上', async () => {
    const s = await real(level);
    s.teleport(0, 460, 376, { hands: [{ x: 415, y: 385 }, { x: 500, y: 436 }] });
    const p = s.players[0]!;
    push(s, 0.6, { ax: 0, ay: 0, gr: true });
    expect(p.arms[1].grip, '抓着台子的底').toBeTruthy();
    expect(p.arms[1].hand.y, '手在台子的下沿').toBeGreaterThan(418);
    push(s, 0.25, { ax: 0, ay: 0 });
    for (const a of p.arms) expect(a.hand.y).toBeLessThan(402);
  });
});

describe('每一关', () => {
  test('出生的时候手都不在墙里，谁也没被弹飞', async () => {
    const all = [...LEVELS, ...MULTI_LEVELS, ...TEAM_LEVELS, ...FEST_LEVELS, ...ARENAS, ...GOLD_ARENAS];
    const bad: string[] = [];
    for (const level of all) {
      const n = Array.isArray(level.players) ? level.players[0]! : (level.players ?? 1);
      const s = await createSim(level, n);
      s.live = true;
      s.loosen();
      const deep = Math.max(...s.players.flatMap((p) => p.arms.map((a) => inside(s).embedDepth(a.hand))));
      const top = push(s, 0.25, { ax: 0, ay: 0 });
      if (deep > 0 || top > 900) bad.push(`${level.id}：手在墙里 ${deep.toFixed(0)} px，最快 ${top.toFixed(0)} px/s`);
      s.destroy();
    }
    expect(all.length).toBeGreaterThan(80);
    expect(bad).toEqual([]);
  });
});

describe('升降台压下来（蒸汽上菜井、汤圆填渠，12-22）', () => {
  // 站在井底等，升降台从头顶慢慢下来，一直降到离地 6 px
  const lift = { x: 200, y: 400, w: 250, h: 24, path: [{ x: 200, y: 770 }], speed: 90, wait: 3, material: 'metal' };
  const level: Level = {
    id: 'lift-test',
    world: 'kitchen',
    w: 1600,
    h: 1000,
    spawn: { x: 325, y: 776 },
    goal: { x: 1400, y: 100, w: 100, h: 100 },
    rects: [{ x: 0, y: 800, w: 1600, h: 200, kind: 'ground' }],
    movers: [lift],
    deathY: 1200,
  };
  const wait = async (loose: boolean, hold = false): Promise<{ inside: number; y: number; top: number; deaths: number }> => {
    const s = await createSim(level, 1);
    s.live = true;
    if (loose) s.loosen();
    const p = s.players[0]!;
    let sunk = 0;
    let top = 0;
    for (let i = 0; i < 8 / dt; i++) {
      s.setInput(0, { ax: 0, ay: hold ? 1 : 0, gl: hold, gr: hold });
      s.step(dt);
      if (inside(s).embedDepth(p.body) > 0) sunk += dt;
      top = Math.max(top, Math.hypot(p.body.vx, p.body.vy));
    }
    const out = { inside: sunk, y: p.body.y, top, deaths: p.deaths };
    s.destroy();
    return out;
  };
  test('负对照：不打开的话，人陷在台子里头好一会儿', async () => {
    expect((await wait(false)).inside).toBeGreaterThan(0.4);
  });
  test('马上站到台子上面，不陷进去，也不会被弹飞', async () => {
    const r = await wait(true);
    expect(r.inside).toBeLessThan(0.12);
    expect(r.y, '在台子上面').toBeLessThan(770 - 20);
    expect(r.top).toBeLessThan(900);
    expect(r.deaths).toBe(0);
  });
  test('手里抓着地的：多等一会儿，还压着就松手上去', async () => {
    const r = await wait(true, true);
    expect(r.inside).toBeLessThan(0.35);
    expect(r.y).toBeLessThan(770 - 20);
    // 一上去两只手又抓住台面，身子被拽一下，一步就停
    expect(r.top).toBeLessThan(CFG.looseJump);
  });
});

describe('玩到一半卡住', () => {
  const base: Level = {
    id: 'loose-test',
    world: 'table',
    w: 1600,
    h: 900,
    spawn: { x: 130, y: 416 },
    goal: { x: 1400, y: 100, w: 150, h: 150 },
    rects: [
      { x: 100, y: 440, w: 600, h: 22, material: 'wood' },
      { x: 0, y: 800, w: 1600, h: 100, kind: 'ground', material: 'wood' },
    ],
    deathY: 1000,
  };

  test('左手绕到脚下台子的底下：推摇杆，三分之一秒里就摆回来（老规矩要两秒）', async () => {
    const s = await real(base);
    s.teleport(0, 130, 416, { hands: [{ x: 99, y: 485 }, { x: 175, y: 440 }] });
    const free = vi.spyOn(inside(s), 'freeArm');
    let at = -1;
    for (let i = 0; i < 1 / dt; i++) {
      s.setInput(0, { ax: 1, ay: 0, gl: false, gr: false });
      s.step(dt);
      if (at < 0 && free.mock.calls.length) at = i * dt;
    }
    expect(at).toBeGreaterThan(0);
    expect(at).toBeLessThan(0.34);
    expect(free.mock.calls.length, '摆一次就好，不来回闪').toBe(1);
    expect(s.players[0]!.arms[0].hand.y, '左手在台子上面').toBeLessThan(440);
  });

  test('手搭在台子上面、摇杆往墙里推、站着往地上按：都不算卡住', async () => {
    const wall = { x: 300, y: 380, w: 200, h: 60, material: 'wood' };
    const s = await real({ ...base, spawn: { x: 200, y: 416 }, rects: [...base.rects, wall] });
    const free = vi.spyOn(inside(s), 'freeArm');
    // 走到墙边，手先举过墙头再压下去搭在上面，然后横着往墙里推
    push(s, 0.8, { ax: 1, ay: 0 });
    push(s, 0.5, { ax: 0.4, ay: -0.9 });
    push(s, 0.6, { ax: 1, ay: -0.25 });
    push(s, 0.8, { ax: 1, ay: 0 });
    push(s, 0.8, { ax: 0, ay: 1 });
    push(s, 0.8, { ax: -0.7, ay: 0.7 });
    expect(free).not.toHaveBeenCalled();
  });

  test('一只手抓着地、一只手抓着开走的缆车：拉得比胳膊长就滑脱一只，人不会被弹飞', async () => {
    const lift = { x: 330, y: 400, w: 90, h: 24, path: [{ x: 330, y: 400 }, { x: 1100, y: 400 }], speed: 160, wait: 0, material: 'metal' };
    const ground = { x: 0, y: 440, w: 280, h: 40, kind: 'ground' as const, material: 'wood' };
    const level: Level = { ...base, spawn: { x: 262, y: 416 }, rects: [ground, base.rects[1]!], movers: [lift] };
    const run = async (loose: boolean): Promise<{ far: number; top: number; both: boolean; x: number }> => {
      const s = await createSim(level, 1);
      s.live = true;
      if (loose) s.loosen();
      s.teleport(0, 262, 416, { hands: [{ x: 200, y: 432 }, { x: 338, y: 392 }] });
      const p = s.players[0]!;
      let far = 0;
      let top = 0;
      let both = false;
      // 先抓牢，再让缆车拉三秒，然后松左手
      for (let i = 0; i < 3.6 / dt; i++) {
        s.setInput(0, { ax: 0, ay: 0, gl: i < 3 / dt, gr: true });
        s.step(dt);
        both ||= p.arms.every((a) => a.grip);
        for (const a of p.arms) if (a.grip) far = Math.max(far, gap(a.grip, { x: p.body.x + a.side * CFG.shoulderDX, y: p.body.y + CFG.shoulderDY }));
        top = Math.max(top, Math.hypot(p.body.vx, p.body.vy));
      }
      const x = p.body.x;
      s.destroy();
      return { far, top, both, x };
    };
    const before = await run(false);
    expect(before.both, '两只手都抓上了（这个测试还在测东西）').toBe(true);
    expect(before.far, '负对照：不打开的话胳膊被拉到两倍长').toBeGreaterThan(200);
    expect(before.top, '负对照：一松手人飞出去').toBeGreaterThan(3500);
    const after = await run(true);
    expect(after.both).toBe(true);
    expect(after.far).toBeLessThan(CFG.looseStretch + 6);
    expect(after.top).toBeLessThan(1500);
  });

  test('队友抓着的胳膊不硬摆：关节拉着它，一摆两个人都飞出去', async () => {
    const s = await real({ ...base, v2: true, spawn: { x: 260, y: 416 } }, 2);
    s.teleport(0, 260, 416);
    s.teleport(1, 390, 416);
    for (let i = 0; i < 0.6 / dt; i++) {
      s.setInput(0, { ax: 1, ay: 0, gl: false, gr: false });
      s.setInput(1, { ax: -1, ay: 0, gl: true, gr: false });
      s.step(dt);
    }
    const p = s.players[0]!;
    expect(s.players[1]!.arms[0].grip?.kind, '二号抓住了一号').toBe('player');
    const held = p.arms.findIndex((a) => inside(s).armHeld(a));
    expect(held, '抓的是胳膊').toBeGreaterThanOrEqual(0);
    const free = vi.spyOn(inside(s), 'freeArm');
    let top = 0;
    for (let i = 0; i < 1.2 / dt; i++) {
      s.setInput(0, { ax: -1, ay: 0.4, gl: false, gr: false });
      s.setInput(1, { ax: 0, ay: 0, gl: true, gr: false });
      s.step(dt);
      top = Math.max(top, Math.hypot(p.body.vx, p.body.vy));
    }
    expect(free.mock.calls.filter(([q, k]) => q === p && k === held)).toEqual([]);
    expect(top).toBeLessThan(900);
  });
});
