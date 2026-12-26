import { describe, expect, it } from 'vitest';
import { CFG } from '../physics/config';
import { Presses } from './press';

/** 一台每秒 fps 帧的手机，按一下以后每一帧发了什么。 */
function run(fps: number, acts: readonly ('back' | 'item' | 'summon')[], seconds = 5): { t: number; act: string }[] {
  const p = new Presses();
  for (const a of acts) p.press(a, 0);
  const out: { t: number; act: string }[] = [];
  for (let i = 1; i <= seconds * fps; i++) {
    const t = (i * 1000) / fps;
    const act = p.next(t);
    if (act) out.push({ t, act });
  }
  return out;
}

describe('按一下的键', () => {
  it('60 帧的手机连发 0.2 秒，丢几条也送得到', () => {
    const sent = run(60, ['back']);
    expect(sent.length).toBeGreaterThanOrEqual(12);
    expect((sent.at(-1)?.t ?? 0) - (sent[0]?.t ?? 0)).toBeLessThanOrEqual(220);
  });

  it('再慢的手机，头一条到末一条也不到主机的一秒：按一下只算一次', () => {
    for (const fps of [2, 3, 5, 8, 12, 24, 30, 60, 120]) {
      const sent = run(fps, ['back']);
      expect(sent.length, `${fps} 帧`).toBeGreaterThanOrEqual(1);
      expect((sent.at(-1)?.t ?? 0) - (sent[0]?.t ?? 0), `${fps} 帧`).toBeLessThan(CFG.actCooldown * 1000);
    }
  });

  it('5 帧的手机也发够三条', () => {
    expect(run(5, ['back']).length).toBeGreaterThanOrEqual(3);
  });

  it('同时按：回检查点最先，道具，再叫无人机，每个都发够', () => {
    const sent = run(60, ['summon', 'item', 'back']);
    expect([...new Set(sent.map((s) => s.act))]).toEqual(['back', 'item', 'summon']);
    for (const act of ['back', 'item', 'summon']) expect(sent.filter((s) => s.act === act).length).toBeGreaterThanOrEqual(12);
  });

  it('这一局完了就清掉，不带到下一局', () => {
    const p = new Presses();
    p.press('back', 0);
    expect(p.next(16)).toBe('back');
    p.clear();
    expect(p.next(32)).toBeUndefined();
  });

  it('按完切出去了，过一阵回来不再发', () => {
    const p = new Presses();
    p.press('back', 0);
    expect(p.next(60_000)).toBeUndefined();
  });

  it('发完了再按，又是一次', () => {
    const p = new Presses();
    p.press('item', 0);
    for (let t = 16; t < 1000; t += 16) p.next(t);
    expect(p.next(1000)).toBeUndefined();
    p.press('item', 2000);
    expect(p.next(2016)).toBe('item');
  });
});
