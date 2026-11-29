/**
 * 手卡住（11-23）：Steve 在大屏上看到手嵌在台子里出不来。动台、转杆、门这些会动的硬东西能把手压进去，
 * 手心一过薄台子的一半，台子把它往外推的方向和胳膊使劲的方向顶着，就一直卡在里头。
 * C24：每个物理子步修正手心穿透，抓着东西也检查；出生、复活的整条胳膊避开地形。
 */
import { describe, expect, test } from 'vitest';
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
  test.each([-1, 1])('手心在台子外面，空胳膊绕到薄台子下面：往 %i 抓拉会收回它', async (direction) => {
    const platform = { x: 100, y: 440, w: 600, h: 22 };
    const sim = await createSim({ ...base, spawn: { x: 130, y: 416 }, rects: [platform, { x: 0, y: 800, w: 1600, h: 100 }] }, 1);
    try {
      const x = direction === 1 ? 130 : 670;
      const free = direction === 1 ? 0 : 1;
      sim.teleport(0, x, 416, { hands: direction === 1
        ? [{ x: 99, y: 485 }, { x: 175, y: 440 }]
        : [{ x: 625, y: 440 }, { x: 701, y: 485 }] });
      const p = sim.players[0]!;
      let initiallyPinned = 0;
      for (let f = 0; f < 480; f++) {
        sim.setInput(0, { ax: direction, ay: 0, gl: direction === -1, gr: direction === 1 });
        sim.step(CFG.step);
        expect(depth(sim, p.arms[free].hand), '绕在下面的手没有嵌入').toBeLessThanOrEqual(0.5);
        if (f === 59) initiallyPinned = p.body.x;
      }
      if (direction === 1) expect(initiallyPinned, '负对照：开头确实被胳膊牵在原地').toBeLessThan(140);
      expect(p.arms[1 - free]!.grip, '操作的手一直真实抓着台子').not.toBeNull();
      expect(direction * (p.body.x - x), '空胳膊收回后身体能前进').toBeGreaterThan(70);
      expect(p.arms[free].hand.y).toBeLessThan(platform.y);
    } finally { sim.destroy(); }
  });
  test('手被塞进薄台子后，每个物理子步都回到表面外', async () => {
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
    sim.world.propagateModifiedBodyPositionsToColliders();
    const hand = seg.collider(1).translation();
    expect(depth(sim, hand), '负对照：确实把手塞进了台子').toBeGreaterThan(5);
    for (let i = 0; i < 300; i++) {
      sim.setInput(0, { ax: 0.3, ay: 1, gl: false, gr: false });
      sim.step(CFG.step);
      expect(depth(sim, p.arms[1].hand)).toBeLessThanOrEqual(0.5);
    }
    sim.destroy();
  });

  test('绕在台子下面的手被队友握住时，不复位这条人链胳膊', async () => {
    const sim = await createSim({ ...base, v2: true, rects: [{ x: 100, y: 440, w: 600, h: 22 }, { x: 0, y: 800, w: 1600, h: 100 }] }, 2);
    try {
      sim.teleport(0, 130, 416, { hands: [{ x: 99, y: 485 }, { x: 175, y: 440 }] });
      sim.teleport(1, 90, 570, { hands: [{ x: 99, y: 485 }, { x: 100, y: 650 }] });
      sim.setInput(0, { ax: 1, ay: 0, gl: false, gr: true });
      sim.setInput(1, { ax: 0, ay: 0, gl: true, gr: false });
      sim.step(1 / 60);
      for (let f = 0; f < 240; f++) {
        sim.setInput(0, { ax: 1, ay: 0, gl: false, gr: true });
        sim.setInput(1, { ax: 0, ay: 0, gl: true, gr: false });
        sim.step(CFG.step);
        const hand = sim.players[0]!.arms[0];
        const grip = sim.players[1]!.arms[0].grip;
        expect(grip).toMatchObject({ kind: 'player', player: 0, hand: 0 });
        expect(hand.stuckT, '被握住的空手属于人链，不能收走').toBe(0);
        expect(Math.hypot(grip!.x - hand.hand.x, grip!.y - hand.hand.y)).toBeLessThan(0.1);
      }
    } finally { sim.destroy(); }
  });

  test('抓住动台，动台把手拖进另一块台子时松开受压的手', async () => {
    const sim = await createSim({ ...base, spawn: { x: 400, y: 660 }, rects: [
      { x: 0, y: 800, w: 1600, h: 100 }, { x: 360, y: 360, w: 120, h: 24 },
    ], movers: [{ x: 360, y: 540, w: 120, h: 18, path: [{ x: 360, y: 540 }, { x: 360, y: 320 }], speed: 80, wait: 0.5 }] }, 1);
    sim.teleport(0, 420, 640, { hands: [{ x: 405, y: 558 }, { x: 435, y: 558 }] });
    let grabbed = false;
    let released = false;
    for (let f = 0; f < 600; f++) {
      sim.setInput(0, { ax: 0, ay: -1, gl: true, gr: true });
      sim.step(CFG.step);
      const p = sim.players[0]!;
      grabbed ||= p.arms.some((a) => !!a.grip);
      released ||= grabbed && p.arms.some((a) => a.slipCd > 0);
      if (!p.dead) for (const a of p.arms) expect(depth(sim, a.hand)).toBeLessThanOrEqual(0.5);
    }
    expect(grabbed, '真实输入抓到了运动台').toBe(true);
    expect(released, '受压握点不能继续把手钉在另一块实体里').toBe(true);
    sim.destroy();
  });

  test('平时站着、抓台子底、挂着、松手，手都不算卡住', async () => {
    const block = { x: 160, y: 380, w: 300, h: 40, material: 'wood' };
    const sim = await createSim({ ...base, rects: [...base.rects, block] }, 1);
    sim.teleport(0, block.x + block.w / 2, 500);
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
    sim.destroy();
  });
});
