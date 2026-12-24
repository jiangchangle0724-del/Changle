/** 追今天的第一名（12-24）：榜上的人画成一行一行，自己排在后面的补在最后一行，没交上去的先照快慢排。 */
import { describe, expect, test } from 'vitest';
import type { BoardEntry } from './daily';
import { DEFAULT_LOOK } from './look';
import { bare, crowned, isFirst, rowsOf, todayLines, type TodayView } from './today';

const e = (name: string, seconds: number, me?: true): BoardEntry => ({ names: [name], players: 1, seconds, falls: 0, at: seconds, ...(me ? { me } : {}) });
const me = { name: '我', look: DEFAULT_LOOK };
const view = (list: BoardEntry[], run: Partial<NonNullable<TodayView['run']>>, of = list.length): TodayView => ({
  top: rowsOf(list)[0] ?? null,
  of,
  run: { t: 50, state: 'done', rank: null, best: 50, had: 'other', rows: rowsOf(list), ...run },
});
const said = (v: TodayView, keep?: number) => todayLines(v, me, keep).map((l) => `${l.rank} ${l.name} ${l.t}${l.me ? ' *' : ''}`);

describe('今天的榜', () => {
  test('以前交的没有样子，给一个平常的；小苗、自己都带着', () => {
    expect(rowsOf([e('a', 40), { ...e('b', 50, true), assist: true, look: { ...DEFAULT_LOOK, hat: 'bow' } }])).toEqual([
      { rank: 1, name: 'a', look: DEFAULT_LOOK, t: 40 },
      { rank: 2, name: 'b', look: { ...DEFAULT_LOOK, hat: 'bow' }, t: 50, assist: true, me: true },
    ]);
  });
  test('自己在前三名里：照榜写前三名，名字用现在的', () => {
    expect(said(view([e('a', 40), e('旧名', 50, true), e('c', 60), e('d', 70)], { rank: 2 }))).toEqual(['1 a 40', '2 我 50 *', '3 c 60']);
  });
  test('自己排在后面：前两名，再是自己的真名次', () => {
    const list = [e('a', 10), e('b', 20), e('c', 30), e('d', 40), e('x', 50, true)];
    expect(said(view(list, { rank: 5 }))).toEqual(['1 a 10', '2 b 20', '5 我 50 *']);
    // 榜上只给前十名，自己第 23
    expect(said(view(list.slice(0, 4), { rank: 23, best: 48 }, 30))).toEqual(['1 a 10', '2 b 20', '23 我 48 *']);
  });
  test('正在交、没交上去：先照快慢排，自己以前更快就按以前的', () => {
    const v = view([e('a', 40)], { state: 'failed', t: 55 });
    delete v.run!.rows;
    expect(said(v)).toEqual(['1 a 40', '2 我 55 *']);
    v.run!.t = 30;
    expect(said(v)).toEqual(['1 我 30 *', '2 a 40']);
    expect(said({ of: 0, top: null, run: { t: 30, state: 'failed', rank: null, best: 30, had: 'none' } })).toEqual(['1 我 30 *']);
  });
  test('第一名是不是自己；皇冠戴上、摘下', () => {
    expect(isFirst({ top: rowsOf([e('a', 1, true)])[0]! })).toBe(true);
    expect(isFirst({ top: null })).toBe(false);
    expect(crowned({ ...DEFAULT_LOOK, hat: 'bow' }).hat).toBe('crown');
    expect(bare({ ...DEFAULT_LOOK, hat: 'crown' }).hat).toBe('none');
    expect(bare({ ...DEFAULT_LOOK, hat: 'bow' }).hat).toBe('bow');
  });
});
