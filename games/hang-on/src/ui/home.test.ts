import { afterEach, describe, expect, test, vi } from 'vitest';
import type { Menu } from '../net/protocol';
import { DEFAULT_LOOK } from '../look';
import { startOf, whatText } from './home';

let lang = 'zh';
vi.mock('../i18n', () => ({ tr: (zh: string, en: string) => (lang === 'zh' ? zh : en), pickLang: (n: { zh: string; en: string }) => (lang === 'zh' ? n.zh : n.en), getLang: () => lang, onLang: () => () => {}, setLang() {} }));
afterEach(() => (lang = 'zh'));

const menu = (m: Partial<Menu> = {}): Menu => ({
  phase: 'lobby',
  side: 'solo',
  mode: 'climb',
  modes: ['climb'],
  teams: false,
  tier: 0,
  tiered: true,
  level: { n: 1, of: 6, name: { zh: '茶布起步', en: 'Tea Cloth Crawl' }, teach: { zh: '', en: '' } },
  players: 1,
  min: 1,
  canStart: true,
  hasNext: true,
  ...m,
});

describe('大厅的大键：不会只是灰着，写清楚差什么、一按就去办', () => {
  test('来追我：链接带来的影子在等，大键是「开始追」；自己发出去的还是「开始」', () => {
    const chase = { name: '小明', look: DEFAULT_LOOK, t: 30, rows: [], of: 0, won: 0 };
    expect(startOf(menu({ chase }))).toMatchObject({ text: '开始追', act: 'start', ic: 'run' });
    expect(startOf(menu({ chase: { ...chase, own: true } }))).toMatchObject({ text: '开始', ic: 'play' });
  });
  test('能开就是开始；还在摆场地是灰的「开始」', () => {
    expect(startOf(menu())).toMatchObject({ text: '开始', act: 'start' });
    expect(startOf(menu(), { busy: true })).toMatchObject({ text: '开始', act: null });
    expect(startOf(menu({ canStart: false }))).toMatchObject({ act: null });
  });
  test('人不够：写还差几个，按了去邀请', () => {
    expect(startOf(menu({ side: 'multi', min: 2, canStart: false }))).toMatchObject({ text: '还差 1 个人', act: 'invite' });
    expect(startOf(menu({ side: 'multi', mode: 'team', min: 4, canStart: false }))).toMatchObject({ text: '还差 3 个人', act: 'invite' });
    lang = 'en';
    expect(startOf(menu({ side: 'multi', min: 2, canStart: false })).text).toBe('1 more to start');
  });
  test('选着单人却来了两个人：按一下换成多人', () => {
    expect(startOf(menu({ players: 2, canStart: false }))).toMatchObject({ act: 'multi' });
  });
  test('电视上还没有人：等人扫码；断线了：正在重连', () => {
    expect(startOf(menu({ players: 0, canStart: false }), { tv: true })).toMatchObject({ text: '等人扫码进来', act: null });
    expect(startOf(menu({ players: 0, canStart: false }), { tv: true, keys: true }), '电脑上：不用等人，键盘就能玩').toMatchObject({ text: '用键盘玩', act: 'keys' });
    expect(startOf(menu({ players: 1 }), { tv: true, keys: true })).toMatchObject({ text: '开始', act: 'start' });
    expect(startOf(menu({ players: 0, canStart: false }), { tv: true, here: true }), '平板上：不用等人，就在这台上玩').toMatchObject({ text: '就在这台上玩', act: 'here' });
    expect(startOf(menu({ players: 1 }), { tv: true, here: true })).toMatchObject({ text: '开始', act: 'start' });
    expect(startOf(menu(), { offline: true })).toMatchObject({ text: '正在重连…', act: null });
    expect(startOf(menu(), { offline: 'host' })).toMatchObject({ text: '等房主回来…', act: null });
  });
  test('这个人数一关都没有：说清楚', () => {
    expect(startOf(menu({ side: 'multi', players: 5, min: 2, list: [], canStart: false }))).toMatchObject({ text: '这个人数没有关', act: null });
  });
});

describe('派对夜（12-23）', () => {
  const party = (at: number, on = true) => ({ on, at, rounds: [], rows: [] });
  test('选着它：开始派对；打到一半回来：接着打；人不够照样写差几个', () => {
    expect(startOf(menu({ side: 'multi', players: 3, min: 2, party: party(0) }))).toMatchObject({ text: '开始派对', act: 'start' });
    expect(startOf(menu({ side: 'multi', players: 3, min: 2, party: party(2) }))).toMatchObject({ text: '接着打', act: 'start' });
    expect(startOf(menu({ side: 'multi', players: 3, min: 2, canStart: false, party: party(2) }))).toMatchObject({ act: null });
    expect(startOf(menu({ side: 'multi', players: 1, min: 2, canStart: false, party: party(0) }))).toMatchObject({ text: '还差 1 个人', act: 'invite' });
    expect(whatText(menu({ party: party(0) }))).toBe('派对夜');
  });
  test('没选着的时候和以前一样', () => {
    expect(startOf(menu({ side: 'multi', players: 2, min: 2, party: party(0, false) }))).toMatchObject({ text: '开始', act: 'start' });
    expect(whatText(menu({ party: party(3, false) }))).toBe('单人闯关 · 简单');
  });
});

test('关卡卡片上写的是什么局', () => {
  expect(whatText(menu())).toBe('单人闯关 · 简单');
  expect(whatText(menu({ side: 'multi', mode: 'race', teams: true }))).toContain('甜咸两队');
  expect(whatText(menu({ holiday: true }))).toContain('节日');
  expect(whatText(menu({ daily: { on: true, day: '2026-12-22', id: 'table-03', world: 'table', name: { zh: '', en: '' } } }))).toContain('每日一关');
});
