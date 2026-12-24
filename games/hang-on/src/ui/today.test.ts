/** 追今天的第一名（12-24）写给人看的几句：标题、和谁差几秒、榜底下那一句、最大的键是哪个。 */
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { TodayRow, TodayRun, TodayView } from '../today';
import { DEFAULT_LOOK } from '../look';

let lang = 'zh';
vi.mock('../i18n', () => ({ tr: (zh: string, en: string) => (lang === 'zh' ? zh : en), getLang: () => lang, onLang: () => () => {}, pickLang: (x: { zh: string; en: string }) => (lang === 'zh' ? x.zh : x.en) }));
const { dailyLead, todayCount, todayNote, todaySend, todayTitle, todayVersus } = await import('./today');
afterEach(() => (lang = 'zh'));

const row = (rank: number, name: string, t: number, me?: true): TodayRow => ({ rank, name, look: DEFAULT_LOOK, t, ...(me ? { me } : {}) });
const view = (run: Partial<TodayRun>, more: Partial<TodayView> = {}): TodayView => ({ top: row(1, '阿花', 40), of: 5, run: { t: 41.3, state: 'done', rank: 2, best: 41.3, had: 'other', him: { name: '阿花', t: 40 }, rows: [row(1, '阿花', 40), row(2, '我', 41.3, true)], ...run }, ...more });
const all = (v: TodayView) => ({ title: todayTitle(v).text, crown: todayTitle(v).crown, versus: todayVersus(v).text, good: todayVersus(v).good, note: todayNote(v)?.text, send: todaySend(v) });

describe('今天的第一名：写给人看的话', () => {
  test('没追上：差几秒、第几名，最大的键是再追一次', () => {
    expect(all(view({}))).toEqual({ title: '就差 1.3 秒！', crown: false, versus: '今天第 2 名，一共 5 个人', good: false, note: undefined, send: false });
    expect(todayTitle(view({ t: 75, best: 60 })).text).toBe('差 35.0 秒');
    expect(todayNote(view({ t: 75, best: 60 }))?.text).toBe('你今天最快的是 1:00.0');
    // 名次还没回来：先写他几秒
    expect(todayVersus(view({ state: 'sending', rank: null })).text).toBe('阿花 40.0 秒');
  });
  test('超过他：皇冠，叫朋友来抢', () => {
    const rows = [row(1, '我', 38.8, true), row(2, '阿花', 40)];
    expect(all(view({ t: 38.8, best: 38.8, rank: 1, rows }))).toEqual({ title: '今天你第一！', crown: true, versus: '比阿花快 1.2 秒！', good: true, note: '守到半夜 12 点，就是今天的冠军', send: true });
  });
  test('今天第一个到顶的', () => {
    const v = view({ rank: 1, had: 'none', rows: [row(1, '我', 41.3, true)] }, { of: 1, top: row(1, '我', 41.3, true) });
    delete v.run!.him;
    expect(all(v)).toMatchObject({ title: '今天你第一！', crown: true, versus: '今天第一个到顶的', send: true });
  });
  test('本来就是第一名：又快了叫朋友来抢；没快就再快一点', () => {
    const mine = (t: number, best: number): TodayView => {
      const v = view({ t, best, rank: 1, had: 'me', was: 40, rows: [row(1, '我', best, true)] });
      delete v.run!.him;
      return v;
    };
    expect(all(mine(38, 38))).toMatchObject({ title: '又快了！', crown: true, versus: '比刚才快 2.0 秒！', good: true, send: true });
    expect(all(mine(44, 40))).toMatchObject({ title: '还是你第一', crown: true, versus: '你最快 40.0 秒', good: false, send: false });
  });
  test('追上了他，可是刚刚又有人更快：不给皇冠，说是谁', () => {
    const v = view({ t: 38, best: 38, rank: 2, rows: [row(1, '阿香', 35), row(2, '我', 38, true)] });
    expect(all(v)).toMatchObject({ title: '追上了！', crown: false, note: '可是阿香刚刚跑出 35.0 秒', send: false });
  });
  test('正在交、没交上去、没收、榜满了', () => {
    expect(todayNote(view({ state: 'sending', rank: null }))).toEqual({ text: '正在交成绩…' });
    expect(todayNote(view({ state: 'failed', rank: null }))).toEqual({ text: '网不好，成绩没交上去。点一下再交', retry: true });
    expect(todayNote(view({ state: 'refused', rank: null }))).toEqual({ text: '这一次榜上没收' });
    expect(todayNote(view({ rank: null }))?.text).toBe('今天的榜满了，这一次没排进去');
    // 还没交完就先不说是第一名
    expect(todayTitle(view({ t: 38, state: 'sending', rank: null }))).toEqual({ text: '追上了！', crown: false });
  });
  test('大厅卡片、地图上那几句；英文', () => {
    expect(todayCount({ of: 5, mine: { rank: 3, t: 50 } })).toBe('你第 3，一共 5 个人');
    expect(todayCount({ of: 5, mine: { rank: 1, t: 50 } })).toBe('5 个人上榜');
    expect(todayCount({ of: 0 })).toBe('');
    expect([dailyLead(undefined), dailyLead(null), dailyLead({ name: '阿花', t: 40 }), dailyLead({ name: '我', t: 40, me: true })]).toEqual(['每日一关 · 有排行', '每日一关 · 第一名还空着', '每日一关 · 阿花 40.0 秒', '每日一关 · 你第一 40.0 秒']);
    lang = 'en';
    expect(all(view({}))).toMatchObject({ title: 'So close: 1.3 s!', versus: '#2 of 5 today', note: undefined });
    expect(todayTitle(view({ rank: 1, t: 38 })).text).toBe("You're #1!");
  });
});
