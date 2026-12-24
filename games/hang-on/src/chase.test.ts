/** 来追我（12-24）：发上来的影子怎么收拾、时间怎么写、差几秒怎么算、聊天里的标题。 */
import { describe, expect, test } from 'vitest';
import { chaseBoot, chaseId, chaseLines, chaseTime, chaseWords, CHASE_MAX_BODY, CHASE_MAX_S, CHASE_PATH, CHASE_RE, cleanChase, cleanChaseRun, faster, gapOf, outcomeOf, type ChaseRow, type ChaseView } from './chase';
import { FRAME_BYTES, FRAME_HZ } from './climb';
import { DEFAULT_LOOK } from './look';

const frames = (seconds: number): string => btoa('\x01'.repeat(Math.round(seconds * FRAME_HZ) * FRAME_BYTES));
const good = (more: Record<string, unknown> = {}) => ({ level: 'table-03', v: 'abc123', t: 20, cp: [5, 12.345], d: frames(20), who: 'x'.repeat(12), name: ' 小明 ', look: { hat: 'crown', eyes: '不认识的' }, lang: 'zh', ...more });

describe('收拾发上来的影子', () => {
  test('好的收下：名字收拾过、不认识的样子回默认、秒数两位小数', () => {
    const c = cleanChase(good());
    expect(c).toMatchObject({ level: 'table-03', v: 'abc123', t: 20, cp: [5, 12.35], name: '小明', lang: 'zh' });
    expect(c?.look).toEqual({ ...DEFAULT_LOOK, hat: 'crown' });
    expect(c && 'assist' in c).toBe(false);
    expect(cleanChase(good({ assist: true }))?.assist).toBe(true);
    expect(cleanChase(good({ lang: 'fr' }))?.lang).toBe('zh');
    expect(cleanChase(good({ name: '  ' }))?.name).toBe('糯米团');
    expect(cleanChase(good({ beat: ' 小红 ' }))?.beat).toBe('小红');
    expect('beat' in (cleanChase(good({ beat: 7 })) ?? {})).toBe(false);
  });
  test('难一点的关也认：第二难的编号三位数、节日的带字', () => {
    for (const level of ['kitchen-212', 'fest-xmas', 'house-42', 'team-01']) expect(cleanChase(good({ level }))?.level).toBe(level);
  });
  test('不对的整个不要', () => {
    const bad: Record<string, unknown>[] = [
      { level: '../x' }, { level: 'table' }, { level: 7 }, { v: '' }, { v: 'x'.repeat(9) }, { who: '短' }, { who: undefined },
      { t: 1 }, { t: CHASE_MAX_S + 1 }, { t: NaN }, { t: '20' },
      { cp: [9, 5] }, { cp: [5, 99] }, { cp: 'x' }, { cp: Array(25).fill(1) },
      { d: '' }, { d: '<script>' }, { d: frames(20).slice(0, -1) }, { d: frames(10) }, { d: btoa('\x01'.repeat(20 * FRAME_HZ * FRAME_BYTES + 1)) },
    ];
    for (const b of bad) expect(cleanChase(good(b)), JSON.stringify(b).slice(0, 60)).toBeNull();
    for (const b of [null, 'x', [], 7]) expect(cleanChase(b)).toBeNull();
  });
  test('最长的一次也放得下', () => {
    expect(JSON.stringify(good({ t: CHASE_MAX_S, d: frames(CHASE_MAX_S) })).length).toBeLessThan(CHASE_MAX_BODY);
    expect(cleanChase(good({ t: CHASE_MAX_S, d: frames(CHASE_MAX_S) }))).not.toBeNull();
  });
  test('追完交的那份：不带影子，别的一样收拾', () => {
    expect(cleanChaseRun(good({ d: 'x', cp: 'x' }))).toEqual({ name: '小明', look: cleanChase(good())?.look, t: 20, who: 'x'.repeat(12) });
    expect(cleanChaseRun(good({ t: 0 }))).toBeNull();
    expect(cleanChaseRun(null)).toBeNull();
  });
});

describe('怎么写、怎么比', () => {
  test('时间', () => {
    expect(chaseTime(42.34, 'zh')).toBe('42.3 秒');
    expect(chaseTime(42.34, 'en')).toBe('42.3 s');
    expect(chaseTime(83.4, 'zh')).toBe('1:23.4');
    expect(chaseTime(65, 'en')).toBe('1:05.0');
    expect(chaseTime(59.97, 'zh')).toBe('1:00.0');
    expect(chaseTime(119.96, 'zh')).toBe('2:00.0');
  });
  test('差几秒：负的是更快；差不到一点点算一样', () => {
    expect(gapOf(40, 42.5)).toBe(-2.5);
    expect(gapOf(42.5, 40)).toBe(2.5);
    expect(gapOf(40.02, 40)).toBe(0);
    expect([outcomeOf(40, 42), outcomeOf(42, 40), outcomeOf(40.02, 40)]).toEqual(['won', 'lost', 'tie']);
  });
  test('排榜：快的在前，一样快的先来的在前', () => {
    const rows = [{ t: 9, at: 3 }, { t: 8, at: 5 }, { t: 8, at: 4 }];
    expect(rows.sort(faster).map((r) => r.at)).toEqual([4, 5, 3]);
  });
  test('聊天里的标题照发的人用的话写；开场那句中英文都有', () => {
    expect(chaseWords({ name: '小明', t: 42.34, lang: 'zh' }).title).toBe('小明 42.3 秒到顶，来追我！');
    expect(chaseWords({ name: '小明', t: 83.4, lang: 'zh' }).title).toBe('小明 1:23.4 到顶，来追我！');
    expect(chaseWords({ name: 'Sam', t: 42.34, lang: 'en' }).title).toBe('Sam made it to the top in 42.3 s. Catch me!');
    // 回敬的：写他追上了谁
    expect(chaseWords({ name: '小红', t: 40, lang: 'zh', beat: '小明' }).title).toBe('小红 追上了 小明：40.0 秒到顶，轮到你了！');
    expect(chaseWords({ name: 'Ann', t: 40, lang: 'en', beat: 'Sam' }).title).toBe('Ann caught Sam: 40.0 s to the top. Your turn!');
    expect(chaseBoot({ name: '小明', t: 42.34 })).toEqual({ zh: '小明 42.3 秒到顶，等你来追…', en: '小明, 42.3 s. Catch them if you can…' });
  });
});

describe('链接', () => {
  test('编号八个字，没有容易看错的字母；地址大小写都认', () => {
    let i = 0;
    const id = chaseId((n) => i++ % n);
    expect(id).toMatch(CHASE_RE);
    expect(id).not.toMatch(/[IO01]/);
    expect(CHASE_PATH.exec(`/hang-on/c/${id.toLowerCase()}`)?.[1]?.toUpperCase()).toBe(id);
    expect(CHASE_PATH.exec(`/hang-on/c/${id}/`)?.[1]).toBe(id);
    expect(CHASE_PATH.exec('/hang-on/c/ABC')).toBeNull();
  });
});

describe('结算页那张榜', () => {
  const look = DEFAULT_LOOK;
  const view = (more: Partial<ChaseView> = {}): ChaseView => ({ name: '小明', look, t: 30, rows: [], of: 0, won: 0, ...more });
  const row = (name: string, t: number, me = false): ChaseRow => ({ name, look, t, at: 1, ...(me ? { me: true } : {}) });
  const names = (v: ChaseView): string[] => chaseLines(v, { name: '我', look }).map((l) => `${l.name}${l.ghost ? '*' : ''}${l.me ? '!' : ''} ${l.t}`);
  test('还没交上去：先自己和影子两个排', () => {
    expect(names(view({ run: { t: 28, state: 'sending', rank: null, best: 28 } }))).toEqual(['我! 28', '小明* 30']);
    expect(names(view({ run: { t: 33, state: 'failed', rank: null, best: 33 } }))).toEqual(['小明* 30', '我! 33']);
  });
  test('交上去了：照服务器的榜，影子插在中间；一样快的算追上了，排在影子前面', () => {
    const v = view({ rows: [row('甲', 25), row('旧名字', 29, true), row('乙', 30)], of: 3, won: 2, run: { t: 35, state: 'done', rank: 2, best: 29 } });
    expect(names(v)).toEqual(['甲 25', '我! 29', '乙 30', '小明* 30']);
  });
  test('排在前几名以外：补在最后一行，名次照服务器说的', () => {
    const rows = Array.from({ length: 8 }, (_, i) => row(`p${i}`, 10 + i));
    const l = chaseLines(view({ rows, of: 20, won: 8, run: { t: 50, state: 'done', rank: 15, best: 50 } }), { name: '我', look });
    expect(l[l.length - 1]).toMatchObject({ name: '我', me: true, rank: 15 });
    expect(l).toHaveLength(10);
  });
  test('再追一次更快了，还在交的时候先写新的；更慢就还是以前最快的那次', () => {
    const rows = [row('我', 29, true)];
    expect(names(view({ rows, run: { t: 27, state: 'sending', rank: null, best: 27 } }))[0]).toBe('我! 27');
    expect(names(view({ rows, run: { t: 35, state: 'sending', rank: null, best: 35 } }))[0]).toBe('我! 29');
  });
  test('自己发出去的、只是看看：没有「我」这一行', () => {
    expect(names(view({ own: true, rows: [row('甲', 40)], run: { t: 20, state: 'done', rank: null, best: 20 } }))).toEqual(['小明* 30', '甲 40']);
    expect(chaseLines(view({ rows: [row('甲', 40)] }), null)).toHaveLength(2);
  });
});
