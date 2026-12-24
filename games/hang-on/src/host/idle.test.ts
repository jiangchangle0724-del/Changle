import { expect, it } from 'vitest';
import { LEVELS, MULTI_LEVELS, TEAM_LEVELS } from '../levels';
import { CFG } from '../physics/config';
import { besideSpots, clearAbove, idleInput, standSpots, waitSpot } from './idle';

it('大厅里站的地方：每一关、一到六个人，都在起点那块台子上，不在要命的东西上，也不叠在一起', () => {
  let spread = 0;
  for (const l of [...LEVELS, ...MULTI_LEVELS, ...TEAM_LEVELS]) {
    for (let n = 1; n <= 6; n++) {
      const spots = standSpots(l, n);
      expect(spots, l.id).toHaveLength(n);
      for (const p of spots) {
        for (const h of l.hazards ?? []) expect(p.x > h.x - 24 && p.x < h.x + h.w + 24 && p.y > h.y - 40 && p.y < h.y + h.h, `${l.id} ${n}`).toBe(false);
      }
      if (n < 2) continue;
      const gap = spots[1]!.x - spots[0]!.x;
      expect(gap, `${l.id} ${n}`).toBeGreaterThanOrEqual(43.9);
      if (gap > 60) {
        spread++;
        // 排开了的都站在台子上
        for (const p of spots) expect(l.rects.some((r) => r.x <= p.x - 24 && r.x + r.w >= p.x + 24 && r.y >= p.y && r.y - p.y <= 120), `${l.id} ${n} ${p.x}`).toBe(true);
      }
    }
  }
  expect(spread).toBeGreaterThan(100);
});

it('自己动的时候推杆不超过一格，也从来不抓', () => {
  for (let i = 0; i < 6; i++)
    for (let t = 0; t < 60; t += 0.05) {
      const v = idleInput(i, t);
      expect(Math.hypot(v.ax, v.ay)).toBeLessThanOrEqual(1.0001);
      expect(v.gl || v.gr).toBe(false);
    }
});

it('头上有东西就不从上面掉下来', () => {
  const l = { ...LEVELS[0]!, rects: [{ x: 0, y: 400, w: 900, h: 60 }, { x: 100, y: 180, w: 200, h: 40 }] };
  expect(clearAbove(l, { x: 200, y: 370 })).toBe(false);
  expect(clearAbove(l, { x: 600, y: 370 })).toBe(true);
});

it('来追我：他的影子在大厅里站得下的单人关占八成以上：离自己够远，脚踩在台面上，不埋在墙里', () => {
  const solo = LEVELS.filter((l) => l.id);
  let stands = 0;
  for (const l of solo) {
    const two = besideSpots(l);
    if (!two) continue;
    stands++;
    expect(two.ghost.x - two.me.x, l.id).toBeGreaterThanOrEqual(66);
    const under = l.rects.some((r) => !r.hidden && Math.abs(r.y - (two.ghost.y + CFG.bodyR)) < 0.01 && r.x <= two.ghost.x && r.x + r.w >= two.ghost.x);
    expect(under, l.id).toBe(true);
    const inside = l.rects.some((r) => !r.hidden && r.x < two.ghost.x + CFG.bodyR && r.x + r.w > two.ghost.x - CFG.bodyR && r.y < two.ghost.y && r.y + r.h > two.ghost.y - CFG.bodyR);
    expect(inside, l.id).toBe(false);
  }
  expect(stands / solo.length).toBeGreaterThan(0.8);
  // 教新来的人的时候：在起点旁边等着，不和自己叠在一起
  const waits = solo.flatMap((l) => [waitSpot(l, 1) ?? []].flat().map((p) => Math.abs(p.x - l.spawn.x)));
  expect(waits.length / solo.length).toBeGreaterThan(0.8);
  expect(Math.min(...waits)).toBeGreaterThan(80);
});

it('大厅里站着不走开：每日一关的每一关站半分钟，人还在原地（太空站有两关起点就在失重区里，以前一会儿就飘出画面，12-24）', async () => {
  const { DAILY_LEVELS } = await import('../levels');
  const { createSim } = await import('../physics/world');
  const DT = 1 / 120;
  for (const l of DAILY_LEVELS) {
    const sim = await createSim(l, 1, { mode: 'climb' });
    sim.loosen();
    const at = standSpots(l, 1)[0]!;
    sim.teleport(0, at.x, at.y);
    let far = 0;
    for (let i = 0; i < 30 / DT; i++) {
      sim.setInput(0, idleInput(0, i * DT));
      sim.stayNear(0, at.x, DT, at.y - 14);
      sim.step(DT);
      sim.time = 0;
      if (i > 2 / DT) far = Math.max(far, Math.hypot(sim.players[0]!.body.x - at.x, sim.players[0]!.body.y - at.y));
    }
    expect(far, `${l.id} ${l.name?.zh}`).toBeLessThan(90);
    expect(sim.players[0]!.dead, l.id).toBe(false);
    sim.destroy();
  }
}, 60_000);
