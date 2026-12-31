// 主人出去再回来（12-31）：记的那一份认不认得、什么时候算过期、哪些页面不去认它。怎么摆回去在 lobby.test.ts。
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { HOST_GRACE_MS, IDLE_MS } from '../net/protocol';
import { Party } from '../party';
import { carried, dropCarry, mayTake, putCarry, stillOurs, type Carry } from './carry';

class Store {
  private readonly m = new Map<string, string>();
  getItem = (k: string): string | null => this.m.get(k) ?? null;
  setItem = (k: string, v: string): void => void this.m.set(k, v);
  removeItem = (k: string): void => void this.m.delete(k);
}
const T = 1_800_000_000_000;
const carry = (o: Partial<Carry> = {}): Carry => ({
  v: 1,
  code: 'ABCD',
  phone: true,
  search: '',
  at: T,
  others: true,
  day: '2026-12-31',
  pick: { mode: 'climb', teams: false, side: 'multi', auto: true, tier: 1, daily: false, custom: false, holiday: false, escort: false, level: 'multi-03', n: 3 },
  ...o,
});
beforeEach(() => {
  vi.stubGlobal('sessionStorage', new Store());
  vi.stubGlobal('localStorage', new Store());
});
afterEach(() => vi.unstubAllGlobals());

test('同一个标签页记的就是自己的；换了标签页也找得到，只是要再问问房间', () => {
  expect(carried(T)).toBeNull();
  putCarry(carry());
  expect(carried(T + 1000)).toEqual({ c: carry(), mine: true });
  vi.stubGlobal('sessionStorage', new Store());
  expect(carried(T + 1000)).toEqual({ c: carry(), mine: false });
});

test('朋友在等的房间十分钟就没了，一个人的房间等得久；过了就不去问', () => {
  putCarry(carry());
  expect(carried(T + HOST_GRACE_MS - 1)).not.toBeNull();
  expect(carried(T + HOST_GRACE_MS)).toBeNull();
  // 过期的不留在这台设备上（里面有朋友的名字）
  expect(localStorage.getItem('hang-on:carry')).toBeNull();
  putCarry(carry({ others: false }));
  expect(carried(T + HOST_GRACE_MS * 3)).not.toBeNull();
  expect(carried(T + IDLE_MS)).toBeNull();
});

test('记坏了的、存不了的：当没有', () => {
  for (const bad of ['', '{', 'null', '[]', '{"v":2}', JSON.stringify({ ...carry(), code: '../x' }), JSON.stringify({ ...carry(), pick: null })]) {
    localStorage.setItem('hang-on:carry', bad);
    expect(carried(T), bad).toBeNull();
  }
  vi.stubGlobal('sessionStorage', undefined);
  vi.stubGlobal('localStorage', { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); }, removeItem() {} });
  expect(() => putCarry(carry())).not.toThrow();
  expect(() => dropCarry('ABCD')).not.toThrow();
  expect(carried(T)).toBeNull();
});

test('房间关了就擦掉；另一个标签页开着的房间不动', () => {
  putCarry(carry());
  dropCarry('WXYZ');
  expect(carried(T)).not.toBeNull();
  dropCarry('ABCD');
  expect(carried(T)).toBeNull();
});

test('哪些页面回得去：地址没变的、什么都没指名的；换了玩法的地址、手机局换成电视局、联机桌的房间不回', () => {
  const page = { phone: true, search: '' };
  expect(mayTake({ c: carry(), mine: true }, page)).toBe(true);
  expect(mayTake({ c: carry(), mine: false }, { ...page, search: '?from=qr&fest=none' })).toBe(true);
  expect(mayTake({ c: carry({ search: '?daily=1' }), mine: true }, { ...page, search: '?daily=1' })).toBe(true);
  // 别的标签页记的、这里指名要玩每日一关：不去占那个房间
  expect(mayTake({ c: carry({ search: '?daily=1' }), mine: false }, { ...page, search: '?daily=1' })).toBe(false);
  expect(mayTake({ c: carry(), mine: true }, { ...page, search: '?daily=1' })).toBe(false);
  expect(mayTake({ c: carry(), mine: true }, { ...page, phone: false })).toBe(false);
  expect(mayTake({ c: carry({ table: true }), mine: true }, page)).toBe(false);
});

test('房间那边：没了、结束了不回；别的标签页的房间，主机正连着就不去抢', () => {
  expect(stillOurs(null, true)).toBe(false);
  expect(stillOurs({ exists: false, phase: 'over' }, true)).toBe(false);
  expect(stillOurs({ exists: true, phase: 'over' }, true)).toBe(false);
  expect(stillOurs({ exists: true, phase: 'playing' }, true)).toBe(true);
  expect(stillOurs({ exists: true, phase: 'playing' }, false)).toBe(false);
  expect(stillOurs({ exists: true, phase: 'playing', waiting: true }, false)).toBe(true);
});

test('派对夜的账记下来、读回来是同一份：比分、领先、攒的数都在', () => {
  const round = (kind: 'last' | 'gold') => ({ kind, id: kind, world: 'table', name: { zh: kind, en: kind } });
  const p = new Party([round('last'), round('gold')]);
  const who = (key: string) => ({ key, name: key, color: '#fff', look: {} as never });
  p.seat([who('a'), who('b')]);
  p.score(['a', 'b'], [3, 1]);
  p.tally('b', 'falls', 4);
  const back = Party.back(JSON.parse(JSON.stringify(p.keep())));
  expect(back.view()).toEqual(p.view());
  back.score(['a', 'b'], [1, 5]);
  p.score(['a', 'b'], [1, 5]);
  expect(back.view()).toEqual(p.view());
  expect(back.done).toBe(true);
});
