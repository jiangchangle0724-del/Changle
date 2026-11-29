/**
 * 手卡住（11-23）：Steve 在大屏上看到手嵌在台子里出不来。动台、转杆、门这些会动的硬东西能把手压进去，
 * 手心一过薄台子的一半，台子把它往外推的方向和胳膊使劲的方向顶着，就一直卡在里头。
 * 修法：没抓东西的手，手心嵌进硬东西 handStuckDepth px 以上、连着 handStuckT 秒，这条胳膊摆回肩膀旁边一个空地方
 * （world.ts unstickHands）。
 * 胳膊绕住（C24，Steve 11-28）：手绕到脚下台子边的下面、手心没嵌进去，胳膊挂在台子边上拉不回来。玩家在使劲的时候
 * （按着这只手的键却抓不到东西 1 秒，或者摇杆推到头、手停着 2 秒）把胳膊摆回来；光挂着、摇杆轻推着等人的不管。
 */
import { afterEach, describe, expect, test, vi } from 'vitest';
import { CFG } from './config';
import type { Level } from './level';
import { createSim, type Sim } from './world';

const dt = 1 / 60;
const base: Level = {
  id: 'stuck-test',
  world: 'table',
  w: 1600,
  h: 900,
  spawn: { x: 100, y: 500 },
  goal: { x: 1400, y: 100, w: 150, h: 150 },
  rects: [{ x: 0, y: 540, w: 1600, h: 200, kind: 'ground', material: 'wood' }],
  deathY: 1000,
};
/** 手心嵌进硬东西多深（和 world.ts 用同一个查询）。 */
const depth = (sim: Sim, pt: { x: number; y: number }): number => (sim as unknown as { embedDepth(p: { x: number; y: number }): number }).embedDepth(pt);

describe('手卡在硬东西里', () => {
  test('站在薄台子上，手嵌进脚下的台子、还往下按着：一秒后胳膊摆出来', async () => {
    // Steve 11-23 的照片：人站在台子上，胳膊搭过台子边，手嵌在台子里靠下的地方出不来
    const plat = { x: 100, y: 440, w: 600, h: 22, material: 'wood' };
    const sim = await createSim({ ...base, spawn: { x: 300, y: 400 }, rects: [{ x: 0, y: 800, w: 1600, h: 100, kind: 'ground', material: 'wood' }, plat] }, 1);
    sim.teleport(0, 300, 410);
    for (let i = 0; i < 40; i++) sim.step(dt);
    const p = sim.players[0]!;
    // 把右手塞进台子里：手心在台子上沿下面 13 px（台子 22 px 厚，过了一半）
    const seg = p.arms[1].segs[CFG.armSegs - 1]!;
    seg.setRotation(Math.PI / 2, true);
    seg.setTranslation({ x: p.body.x + 45, y: plat.y + 13 - CFG.segLen / 2 }, true);
    let longest = 0;
    let run = 0;
    for (let i = 0; i < 300; i++) {
      sim.setInput(0, { ax: 0.3, ay: 1, gl: false, gr: false });
      sim.step(dt);
      run = depth(sim, p.arms[1].hand) >= CFG.handStuckDepth ? run + 1 : 0;
      longest = Math.max(longest, run);
    }
    // 没修的时候整整 5 秒都嵌在里头
    expect(longest * dt, '真的卡住过（这个测试还在测东西）').toBeGreaterThan(CFG.handStuckT - 0.05);
    expect(longest * dt, '卡了 handStuckT 秒就摆出来了').toBeLessThanOrEqual(CFG.handStuckT + 0.05);
    expect(depth(sim, p.arms[1].hand)).toBeLessThan(CFG.handStuckDepth);
    expect(p.arms[1].hand.y, '手在台子上面').toBeLessThan(plat.y);
    sim.destroy();
  });

  test('平时站着、抓台子底、挂着、松手，手都不算卡住', async () => {
    const block = { x: 160, y: 380, w: 300, h: 40, material: 'wood' };
    const sim = await createSim({ ...base, rects: [...base.rects, block] }, 1);
    sim.teleport(0, block.x + block.w / 2, 500);
    const freeArm = vi.spyOn(sim as unknown as { freeArm(p: unknown, k: number): void }, 'freeArm');
    let gripped = false;
    let stuck = 0;
    for (let i = 0; i < 360; i++) {
      // 两秒往上够着抓台子底，再挂两秒，然后松手站着
      const reach = i < 240;
      sim.setInput(0, { ax: 0, ay: reach ? -1 : 1, gl: reach, gr: reach });
      sim.step(dt);
      const p = sim.players[0]!;
      if (p.arms.some((a) => a.grip)) gripped = true;
      stuck = Math.max(stuck, ...p.arms.map((a) => a.stuckT));
    }
    expect(gripped, '手够得着台子底、抓上了').toBe(true);
    expect(stuck).toBe(0);
    expect(freeArm, '也不算胳膊绕住（C24）').not.toHaveBeenCalled();
    sim.destroy();
  });
});

describe('胳膊绕在脚下台子边的下面（C24）', () => {
  const plat = { x: 100, y: 440, w: 600, h: 22, material: 'wood' };
  const floor = { x: 0, y: 800, w: 1600, h: 100, kind: 'ground' as const, material: 'wood' };
  /** 站在台子左头上，左手绕过台子左边挂到台子底下（Steve 11-28 截图 3、5 那样），按 input 推 seconds 秒。 */
  async function dangle(input: { ax: number; ay: number; gl: boolean; gr: boolean }, seconds: number, slippery = false) {
    const sim = await createSim({ ...base, spawn: { x: 130, y: 416 }, rects: [{ ...plat, ...(slippery ? { grab: false } : {}) }, floor] }, 1);
    sim.teleport(0, 130, 416, { hands: [{ x: 99, y: 485 }, { x: 175, y: 440 }] });
    const freeArm = vi.spyOn(sim as unknown as { freeArm(p: unknown, k: number, want?: unknown): void }, 'freeArm');
    const p = sim.players[0]!;
    let freedAt = -1;
    for (let i = 0; i < Math.round(seconds / CFG.step); i++) {
      sim.setInput(0, input);
      sim.step(CFG.step);
      if (freedAt < 0 && freeArm.mock.calls.length) freedAt = sim.time;
    }
    const out = { x: p.body.x, hand: { ...p.arms[0].hand }, freedAt, calls: freeArm.mock.calls.length };
    sim.destroy();
    return out;
  }
  const saved = { t: CFG.handHookT, grab: CFG.handHookGrabT };
  afterEach(() => {
    CFG.handHookT = saved.t;
    CFG.handHookGrabT = saved.grab;
  });

  test('摇杆推到头往右爬、右手抓着台子：左胳膊挂在下面拖住人，两秒后摆回来，人爬得动', async () => {
    const pull = { ax: 1, ay: 0, gl: false, gr: true };
    CFG.handHookT = CFG.handHookGrabT = Infinity;
    const before = await dangle(pull, 4);
    expect(before.calls, '负对照：不摆的话').toBe(0);
    expect(before.hand.y, '负对照：左手一直挂在台子底下').toBeGreaterThan(plat.y + plat.h);
    expect(before.x, '负对照：人被挂住的胳膊拖在台子头上').toBeLessThan(140);
    CFG.handHookT = saved.t;
    CFG.handHookGrabT = saved.grab;
    const after = await dangle(pull, 4);
    expect(after.freedAt).toBeGreaterThan(CFG.handHookT - 0.1);
    expect(after.freedAt).toBeLessThan(CFG.handHookT + 0.5);
    expect(after.hand.y, '左手回到台子上面').toBeLessThan(plat.y);
    expect(after.x - 130, '胳膊摆回来以后人往右爬得动').toBeGreaterThan(70);
  });

  test('抓不住的台子底下，按着左手的键往上够：一秒后摆回来', async () => {
    const reach = { ax: 0, ay: -1, gl: true, gr: false };
    CFG.handHookT = CFG.handHookGrabT = Infinity;
    const before = await dangle(reach, 3, true);
    expect(before.hand.y, '负对照：左手一直挂在台子底下').toBeGreaterThan(plat.y + plat.h);
    CFG.handHookT = saved.t;
    CFG.handHookGrabT = saved.grab;
    const after = await dangle(reach, 3, true);
    expect(after.freedAt).toBeGreaterThan(CFG.handHookGrabT - 0.1);
    expect(after.freedAt).toBeLessThan(CFG.handHookGrabT + 0.5);
    expect(after.hand.y, '左手回到台子上面').toBeLessThan(plat.y);
  });

  test('光挂着、摇杆轻轻推着等人：不动它（回放里这样挂着的有好几秒）', async () => {
    const idle = await dangle({ ax: 0.3, ay: 0.5, gl: false, gr: false }, 5);
    expect(idle.calls).toBe(0);
  });
});

