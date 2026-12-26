/** 追今天的第一名（12-24）主机页记的账：谁是第一名、该追谁、交成绩、改名、被抢走了、昨天守住了没有。 */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Board, BoardEntry, DailyAnswer, DailyRun } from '../daily';
import { DEFAULT_LOOK } from '../look';
import type { Run } from './shadow';
import { dayBefore, Today } from './today';

const e = (name: string, seconds: number, me?: true): BoardEntry => ({ names: [name], players: 1, seconds, falls: 0, at: seconds * 10, ...(me ? { me } : {}) });
const board = (solo: BoardEntry[], more: Partial<Board> = {}): Board => {
  const i = solo.findIndex((x) => x.me);
  return { day: '2026-12-24', level: 'table-02', solo, multi: [], count: { solo: solo.length, multi: 0 }, mine: { solo: i < 0 ? null : i + 1, multi: null }, ...(i < 0 ? {} : { best: solo[i]!.seconds }), ...more };
};
const climbOf = (x: BoardEntry) => ({ at: x.at, v: 'v1', cp: [3], d: 'AAAA' });
const run: Run = { t: 30, cp: [2], d: 'BBBB', v: 'v1' };

let kept: Map<string, string>;
let gets: Board | null;
let posts: DailyRun[];
let answer: (b: DailyRun) => Response | Promise<Response>;
let asked: URL[];
beforeEach(() => {
  kept = new Map();
  gets = board([]);
  posts = [];
  asked = [];
  answer = (b) => {
    const mine = e(b.names[0]!, b.seconds, true);
    const solo = [...(gets?.solo.filter((x) => !x.me) ?? []), mine].sort((p, q) => p.seconds - q.seconds);
    return Response.json({ side: 'solo', rank: solo.indexOf(mine) + 1, of: solo.length, best: true, solo, fastest: b.seconds } satisfies DailyAnswer);
  };
  vi.stubGlobal('location', { origin: 'https://changle.ca' });
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  vi.stubGlobal('fetch', async (url: URL, init?: RequestInit) => {
    if (init?.method !== 'POST') {
      asked.push(url);
      if (!gets) throw new Error('offline');
      return Response.json(gets);
    }
    const b = JSON.parse(init.body as string) as DailyRun;
    posts.push(b);
    return answer(b);
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function make(on = true) {
  const s = { on, name: '阿乐', now: 1_000_000, changed: 0 };
  const t = new Today({ day: '2026-12-24', level: 'table-02', who: 'abcdefgh12345678', on: () => s.on, me: () => ({ name: s.name, look: DEFAULT_LOOK, assist: false }), changed: () => void s.changed++, now: () => s.now });
  return { t, s };
}
const mine = (seconds: number) => ({ players: 1, seconds, falls: 1, names: ['阿乐'], look: DEFAULT_LOOK });

describe('该追谁', () => {
  test('还没问到榜：先等着，不急着出陪练；问到了没有人：陪练带路', async () => {
    const { t } = make();
    expect([t.waiting, t.guiding, t.rival]).toEqual([true, false, null]);
    await t.load();
    expect([t.waiting, t.guiding, t.rival]).toEqual([false, true, null]);
    expect(asked[0]!.search).toContain('first=1');
    expect(t.strip).toEqual({ kind: 'empty' });
  });
  test('问不到榜（断网）：不干等，陪练照样带路，榜上写不出人', async () => {
    gets = null;
    const { t } = make();
    await t.load();
    expect([t.waiting, t.known, t.guiding]).toEqual([false, false, true]);
    expect(t.view()).toEqual({ of: 0 });
    expect(t.strip).toEqual({ kind: 'plain' });
  });
  test('有第一名：追他，带着他的影子；影子和榜上那一条对不上（换了人）就只比时间', async () => {
    const a = e('阿花', 42);
    gets = board([a, e('小明', 50)], { first: climbOf(a) });
    const { t, s } = make();
    await t.load();
    expect(t.rival).toMatchObject({ name: '阿花', t: 42, v: 'v1', d: 'AAAA', cp: [3] });
    expect(t.guiding).toBe(false);
    expect(t.view()).toMatchObject({ top: { name: '阿花', rank: 1 }, of: 2 });
    expect(t.strip).toMatchObject({ kind: 'first', top: { name: '阿花' } });
    s.on = false;
    expect([t.rival, t.view()]).toEqual([null, null]);
    s.on = true;
    s.now += 60_000;
    gets = board([e('阿香', 40), a]);
    await t.load();
    expect(t.rival).toMatchObject({ name: '阿香', v: '', d: '' });
  });
  test('自己就是第一名：没有要追的，也不用陪练', async () => {
    gets = board([e('阿乐', 42, true), e('小明', 50)]);
    const { t } = make();
    await t.load();
    expect([t.first, t.rival, t.guiding]).toEqual([true, null, false]);
    expect(t.view()).toMatchObject({ mine: { rank: 1, t: 42 } });
    expect(t.strip.kind).toBe('mine');
  });
  test('十五秒里不重复问；一起问的只问一次', async () => {
    const { t, s } = make();
    await Promise.all([t.load(), t.load()]);
    await t.load();
    expect(asked).toHaveLength(1);
    s.now += 16_000;
    await t.load();
    expect(asked).toHaveLength(2);
  });
});

describe('到顶了', () => {
  test('今天还没有人：带着影子交上去，马上就是第一名', async () => {
    const { t } = make();
    await t.load();
    const key = {};
    const p = t.finish(key, mine(30), run);
    expect(t.view(key)?.run).toMatchObject({ t: 30, state: 'sending', had: 'none' });
    await p;
    expect(posts[0]).toMatchObject({ day: '2026-12-24', level: 'table-02', seconds: 30, climb: { v: 'v1', d: 'BBBB', cp: [2] } });
    expect(t.view(key)?.run).toMatchObject({ state: 'done', rank: 1, best: 30, rows: [{ name: '阿乐', me: true }] });
    expect(t.first).toBe(true);
    expect(JSON.parse(kept.get('hang-on:king')!)).toEqual({ day: '2026-12-24', level: 'table-02', t: 30 });
    // 换了一局就不算
    expect(t.view({})?.run).toBeUndefined();
  });
  test('比第一名慢：影子不用传；记着追的是谁、差几秒', async () => {
    const a = e('阿花', 20);
    gets = board([a], { first: climbOf(a) });
    const { t } = make();
    await t.load();
    const key = {};
    await t.finish(key, mine(30), run);
    expect(posts[0]).not.toHaveProperty('climb');
    expect(t.view(key)?.run).toMatchObject({ state: 'done', rank: 2, had: 'other', him: { name: '阿花', t: 20 } });
    expect(t.first).toBe(false);
    expect(t.rival?.d).toBe('AAAA');
  });
  test('自己是第一名又快了：影子也要新的；慢了不传', async () => {
    gets = board([e('阿乐', 42, true)]);
    const { t } = make();
    await t.load();
    await t.finish({}, mine(50), run);
    expect(posts[0]).not.toHaveProperty('climb');
    const key = {};
    await t.finish(key, mine(30), run);
    expect(posts[1]).toHaveProperty('climb');
    expect(t.view(key)?.run).toMatchObject({ had: 'me', was: 50 });
  });
  test('网断了：过一秒半自己再试一次，还不行才说没交上去；点一下再交就好', async () => {
    vi.useFakeTimers();
    const { t } = make();
    await t.load();
    const good = answer;
    answer = () => Promise.reject(new TypeError('Failed to fetch'));
    const key = {};
    const p = t.finish(key, mine(30), run);
    await vi.advanceTimersByTimeAsync(2000);
    await p;
    expect(posts).toHaveLength(2);
    expect(t.view(key)?.run?.state).toBe('failed');
    answer = good;
    await t.retry();
    expect(t.view(key)?.run).toMatchObject({ state: 'done', rank: 1 });
    expect(posts[2]).toEqual(posts[0]);
  });
  test('服务器没收（422）：说没收，不让一直点再交', async () => {
    const { t } = make();
    await t.load();
    answer = () => Response.json({ error: 'jump' }, { status: 422 });
    const key = {};
    await t.finish(key, mine(30), run);
    expect(t.view(key)?.run?.state).toBe('refused');
    await t.retry();
    expect(posts).toHaveLength(1);
  });
  test('改名字：榜上那一条换名字，成绩不算新的、不再传影子', async () => {
    const { t, s } = make();
    await t.load();
    const key = {};
    await t.finish(key, mine(30), run);
    s.name = '大力';
    answer = (b) => Response.json({ side: 'solo', rank: 1, of: 1, best: false, solo: [e(b.names[0]!, 30, true)], fastest: 30 });
    await t.rename();
    expect(posts[1]).toMatchObject({ names: ['大力'], rename: true });
    expect(posts[1]).not.toHaveProperty('climb');
    expect(t.view(key)?.run).toMatchObject({ state: 'done', rank: 1, rows: [{ name: '大力' }] });
  });
  test('跑的时候别人更快了：名次照实写，再去拿新的第一名的影子', async () => {
    const a = e('阿花', 40);
    gets = board([a], { first: climbOf(a) });
    const { t } = make();
    await t.load();
    const x = e('阿香', 25);
    answer = () => {
      gets = board([x, e('阿乐', 30, true), a], { first: climbOf(x) });
      return Response.json({ side: 'solo', rank: 2, of: 3, best: true, solo: gets.solo, fastest: 30 });
    };
    const key = {};
    await t.finish(key, mine(30), run);
    expect(t.view(key)?.run).toMatchObject({ rank: 2, him: { name: '阿花' } });
    await vi.waitFor(() => expect(t.rival).toMatchObject({ name: '阿香', d: 'AAAA' }));
  });
  test('几个人一起的：只有名次那一句，不算单人的', async () => {
    const { t, s } = make();
    await t.load();
    s.on = false;
    answer = () => Response.json({ side: 'multi', rank: 1, of: 4, best: true });
    const key = {};
    await t.finish(key, { players: 3, seconds: 80, falls: 2, names: ['一', '二', '三'] }, null);
    expect(t.result(key)).toMatchObject({ state: 'done', answer: { side: 'multi', rank: 1, of: 4 } });
    expect(t.result({})).toBeNull();
    expect(t.first).toBe(false);
  });
});

describe('下回打开', () => {
  test('第一名被抢走了：说是谁、快几秒；看过了就说平常的', async () => {
    kept.set('hang-on:king', JSON.stringify({ day: '2026-12-24', level: 'table-02', t: 42 }));
    gets = board([e('阿花', 40.5), e('阿乐', 42, true)]);
    const { t } = make(false);
    await t.load();
    expect(t.strip).toMatchObject({ kind: 'taken', by: 1.5, top: { name: '阿花' } });
    t.seen();
    expect(t.strip.kind).toBe('first');
    expect(kept.has('hang-on:king')).toBe(false);
  });
  test('昨天守到了最后：说一次；昨天没守住、隔了好几天的不说', async () => {
    kept.set('hang-on:king', JSON.stringify({ day: '2026-12-23', level: 'house-37', t: 42 }));
    gets = board([e('阿乐', 42, true), e('小明', 50)]);
    const a = make(false);
    await a.t.yesterday();
    expect(asked[0]!.searchParams.get('day')).toBe('2026-12-23');
    expect(asked[0]!.searchParams.get('level')).toBe('house-37');
    expect(a.t.strip).toEqual({ kind: 'won', of: 2 });
    expect(kept.has('hang-on:king')).toBe(false);

    kept.set('hang-on:king', JSON.stringify({ day: '2026-12-23', level: 'house-37', t: 42 }));
    gets = board([e('阿花', 40), e('阿乐', 42, true)]);
    const b = make(false);
    await b.t.yesterday();
    expect(b.t.strip.kind).toBe('plain');

    kept.set('hang-on:king', JSON.stringify({ day: '2026-12-20', level: 'house-37', t: 42 }));
    const n = asked.length;
    await make(false).t.yesterday();
    expect(asked).toHaveLength(n);
  });
  test('存的东西坏了当没有；前一天算得对（跨月、跨年）', async () => {
    kept.set('hang-on:king', '{"day":3}');
    gets = board([e('阿花', 40)]);
    const { t } = make(false);
    await t.load();
    expect(t.strip.kind).toBe('first');
    expect(dayBefore('2027-01-01')).toBe('2026-12-31');
    expect(dayBefore('2028-03-01')).toBe('2028-02-29');
  });
});
