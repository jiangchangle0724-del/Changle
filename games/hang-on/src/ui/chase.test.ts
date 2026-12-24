/** 来追我（12-24）写给人看的几句：几个人追过、追完的标题、和他差几秒。 */
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { ChaseView } from '../chase';
import { DEFAULT_LOOK } from '../look';

let lang = 'zh';
vi.mock('../i18n', () => ({ tr: (zh: string, en: string) => (lang === 'zh' ? zh : en), getLang: () => lang, onLang: () => () => {} }));
const { chaseCount, chaseHead, chaseTitle, chaseVersus } = await import('./chase');
afterEach(() => (lang = 'zh'));
const view = (t: number, more: Partial<ChaseView> = {}): ChaseView => ({ name: '小明', look: DEFAULT_LOOK, t: 30, rows: [], of: 0, won: 0, run: { t, state: 'done', rank: 1, best: t }, ...more });

describe('来追我：写给人看的话', () => {
  test('几个人追过', () => {
    expect(chaseCount({ of: 0, won: 0 })).toBe('');
    expect(chaseCount({ of: 3, won: 0 })).toBe('3 个人追过，还没人追上');
    expect(chaseCount({ of: 3, won: 1 })).toBe('3 个人追过，1 个追上了');
    expect(chaseCount({ of: 2, won: 2 })).toBe('2 个人追过，都追上了');
  });
  test('追上了、一样快、就差一点、差得多', () => {
    expect([chaseTitle(view(27.4)), chaseVersus(view(27.4))]).toEqual(['追上了！', '比小明快 2.6 秒！']);
    expect([chaseTitle(view(30.02)), chaseVersus(view(30.02))]).toEqual(['一样快！', '小明 30.0 秒']);
    expect([chaseTitle(view(31.2)), chaseVersus(view(31.2))]).toEqual(['就差 1.2 秒！', '小明 30.0 秒']);
    expect(chaseTitle(view(75))).toBe('差 45.0 秒');
    // 差不到 0.1 秒写两位，不写「差 0.1」也不写「0.0」
    expect(chaseTitle(view(30.07))).toBe('就差 0.07 秒！');
    expect(chaseVersus(view(29.93))).toBe('比小明快 0.07 秒！');
  });
  test('自己发出去的、英文的', () => {
    expect(chaseHead(view(27, { own: true }))).toBe('你发出去的影子');
    expect([chaseTitle(view(27, { own: true })), chaseVersus(view(27, { own: true }))]).toEqual(['比自己又快了！', '上次 30.0 秒']);
    lang = 'en';
    expect([chaseTitle(view(27.4)), chaseVersus(view(27.4))]).toEqual(['Caught them!', '2.6 s faster than 小明!']);
    expect(chaseTitle(view(31.2))).toBe('So close: 1.2 s!');
  });
});
