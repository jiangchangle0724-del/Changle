import { describe, expect, test, vi } from 'vitest';
import type { Menu } from '../net/protocol';
import { DEFAULT_LOOK } from '../look';

vi.mock('../render/plates', () => ({ PLATES: {} }));
vi.mock('./shots', () => ({ shotUrl: () => undefined }));
vi.mock('./home', () => ({ whatText: () => '一起闯关 · 简单' }));
vi.mock('../i18n', () => ({ tr: (zh: string) => zh, pickLang: (s: { zh: string }) => s.zh, getLang: () => 'zh', onLang: () => () => undefined }));
vi.mock('../audio/sfx', () => ({ sfx: {} }));
vi.mock('./sheet', () => ({ openSheet: () => undefined }));
vi.mock('./results', () => ({ time: (s: number) => (s >= 60 ? `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}` : s.toFixed(1)) }));
const { cardOf } = await import('./share-card');

const menu = (id: string): Menu => ({ level: { id, n: 1, of: 3, name: { zh: '筷子桥', en: 'Chopstick Bridge' }, title: { zh: '3. 筷子桥', en: '3. Chopstick Bridge' }, teach: { zh: '', en: '' } } }) as unknown as Menu;
const people = ['小美', '阿强', '糖糖'].map((name) => ({ name, color: '#fff', look: DEFAULT_LOOK }));
const base = { time: 83.4, deaths: [2, 0, 1], grabs: [40, 91, 12], betrayals: [], winners: [] };

describe('晒一下的图上写什么', () => {
  test('一起闯关：关名、用时、几颗星，抓得最多的是抓王', () => {
    const c = cardOf({ r: { ...base, mode: 'climb', goals: [{ key: 'time', ok: true, target: 90 }, { key: 'falls', ok: false, target: 2 }] } as never, people, level: '', hasNext: true }, { photo: null, menu: menu('table-03') });
    expect(c).toMatchObject({ level: '3. 筷子桥', what: '一起闯关 · 简单', time: '1:23.4', stars: [true, false], world: 'table' });
    expect(c.people.map((p) => p.note)).toEqual(['摔了 2 次', '抓王 91 下', '摔了 1 次']);
  });
  test('一分钟以内写「秒」；一个人玩不评抓王', () => {
    const c = cardOf({ r: { ...base, time: 41.2, deaths: [0], grabs: [30], mode: 'climb' } as never, people: people.slice(0, 1), level: '', hasNext: true }, { photo: null, menu: menu('van-08') });
    expect(c.time).toBe('41.2 秒');
    expect(c.world).toBe('van');
    expect(c.people[0]?.note).toBe('一次没摔');
  });
  test('比谁先：按名次站', () => {
    const c = cardOf({ r: { ...base, mode: 'race', order: [[2, 30.1], [0, 33], [1, null]] } as never, people, level: '', hasNext: true }, { photo: null, menu: menu('multi-02'), world: 'van' });
    expect(c.people.map((p) => [p.name, p.note])).toEqual([['糖糖', '第 1 名'], ['小美', '第 2 名'], ['阿强', '第 3 名']]);
    expect(c.stars).toEqual([]);
  });
});
