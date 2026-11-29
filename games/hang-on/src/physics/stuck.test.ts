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
