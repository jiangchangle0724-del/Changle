/**
 * 每日一关的排行榜（11-26）：交的成绩怎么收拾、怎么排、一台主机一天一榜留最好的、榜不会越来越大、给出去的没有 who。
 */
import { describe, expect, test } from 'vitest';
import { FRAME_BYTES, FRAME_HZ, type Course } from '../climb';
import { cleanRun, doubt, type DailyRun } from '../daily';
import { DEFAULT_LOOK } from '../look';
import { boardOf, KEEP, KEEP_DAYS, keepRun, SHOW, type BoardStore } from './board';

/** Durable Object 的存储，放在内存里。 */
function memory(): BoardStore & { map: Map<string, unknown> } {
  const map = new Map<string, unknown>();
  return {
    map,
    get: async <T>(key: string) => map.get(key) as T | undefined,
    put: async <T>(key: string, value: T) => void map.set(key, structuredClone(value)),
    delete: async (key: string) => map.delete(key),
    list: async <T>({ prefix }: { prefix: string }) => new Map([...map].filter(([k]) => k.startsWith(prefix))) as Map<string, T>,
  };
}

const NOW = Date.UTC(2026, 10, 26, 20); // 温哥华 11-26 中午
const run = (who: string, seconds: number, more: Partial<DailyRun> = {}): DailyRun => ({ day: '2026-11-26', level: 'table-03', players: 1, seconds, falls: 0, names: [who], who: `${who}${'x'.repeat(8)}`, ...more });

describe('每日一关的排行榜', () => {
  test('快的排前面，一样快摔得少的在前；单人、多人分两个榜', async () => {
    const s = memory();
    expect(await keepRun(s, run('a', 90), NOW)).toMatchObject({ side: 'solo', rank: 1, of: 1, best: true });
    expect(await keepRun(s, run('b', 80), NOW + 1)).toMatchObject({ side: 'solo', rank: 1, of: 2, best: true });
    expect((await keepRun(s, run('c', 80, { falls: 3 }), NOW + 2)).rank).toBe(2);
    expect(await keepRun(s, run('d', 120, { players: 3, names: ['阿一', '阿二', '阿三'] }), NOW + 3)).toEqual({ side: 'multi', rank: 1, of: 1, best: true });
    const b = await boardOf(s, '2026-11-26', 'table-03');
    expect(b.solo.map((e) => e.names[0])).toEqual(['b', 'c', 'a']);
    expect(b.multi[0]?.names).toEqual(['阿一', '阿二', '阿三']);
    expect(b.count).toEqual({ solo: 3, multi: 1 });
  });

  test('一台主机一天一榜只留最好的一次：慢了不换（回它原来的名次），快了换掉', async () => {
    const s = memory();
    await keepRun(s, run('a', 90), NOW);
    await keepRun(s, run('b', 100), NOW);
    expect(await keepRun(s, run('b', 120), NOW + 1)).toMatchObject({ side: 'solo', rank: 2, of: 2, best: false, fastest: 100 });
    expect(await keepRun(s, run('b', 70), NOW + 2)).toMatchObject({ side: 'solo', rank: 1, of: 2, best: true, fastest: 70 });
    expect((await boardOf(s, '2026-11-26', 'table-03')).solo.map((e) => e.seconds)).toEqual([70, 90]);
  });

  test(`一榜最多留 ${KEEP} 队，慢的挤出去回 rank null；给出去前 ${SHOW} 名，不带 who，问的那台标上 me、告诉它排第几`, async () => {
    const s = memory();
    for (let i = 0; i < KEEP; i++) await keepRun(s, run(`p${String(i).padStart(2, '0')}`, 60 + i), NOW + i);
    const slow = await keepRun(s, run('slow', 999), NOW + 99);
    expect(slow).toMatchObject({ side: 'solo', rank: null, of: KEEP, best: true });
    expect(slow).not.toHaveProperty('fastest');
    const b = await boardOf(s, '2026-11-26', 'table-03', `p30${'x'.repeat(8)}`);
    expect(b.solo).toHaveLength(SHOW);
    expect(b.solo.some((e) => 'who' in e)).toBe(false);
    expect(b.solo.some((e) => e.me)).toBe(false);
    expect(b.mine).toEqual({ solo: 31, multi: null });
    const top = await boardOf(s, '2026-11-26', 'table-03', `p00${'x'.repeat(8)}`);
    expect(top.solo[0]?.me).toBe(true);
    expect(top.solo.filter((e) => e.me)).toHaveLength(1);
  });

  test(`只留最近 ${KEEP_DAYS} 天：新的一天第一份成绩扫掉更早的榜`, async () => {
    const s = memory();
    s.map.set('b:2026-11-01:van-07:solo', []);
    s.map.set('b:2026-11-20:van-07:solo', []);
    s.map.set('s:2026-11-01:van-07', { at: 1 });
    s.map.set('s:2026-11-20:van-07', { at: 1 });
    s.map.set('sweep', '2026-11-25');
    await keepRun(s, run('a', 90), NOW);
    expect(s.map.has('b:2026-11-01:van-07:solo')).toBe(false);
    expect(s.map.has('b:2026-11-20:van-07:solo')).toBe(true);
    expect([s.map.has('s:2026-11-01:van-07'), s.map.has('s:2026-11-20:van-07')], '第一名的影子一起扫').toEqual([false, true]);
    expect(s.map.get('sweep')).toBe('2026-11-26');
  });

  test('交来的成绩先收拾：只收温哥华的今天和昨天，人数、用时、摔的次数在范围里，名字截到 12 个字，没名字补 P2', () => {
    const ok = { day: '2026-11-26', level: 'table-03', players: 2, seconds: 83.456, falls: 2, names: ['  阿一\n', ''], who: 'abcdEFGH1234' };
    expect(cleanRun(ok, NOW)).toEqual({ day: '2026-11-26', level: 'table-03', players: 2, seconds: 83.46, falls: 2, names: ['阿一', 'P2'], who: 'abcdEFGH1234' });
    expect(cleanRun({ ...ok, day: '2026-11-25' }, NOW)?.day).toBe('2026-11-25');
    expect(cleanRun({ ...ok, day: '2026-11-24' }, NOW), '前天的').toBeNull();
    expect(cleanRun({ ...ok, day: '2026-11-27' }, NOW), '明天的').toBeNull();
    expect(cleanRun({ ...ok, players: 7 }, NOW)).toBeNull();
    expect(cleanRun({ ...ok, players: 1.5 }, NOW)).toBeNull();
    expect(cleanRun({ ...ok, seconds: 2 }, NOW), '快得不像话').toBeNull();
    expect(cleanRun({ ...ok, seconds: 'fast' }, NOW)).toBeNull();
    expect(cleanRun({ ...ok, falls: -1 }, NOW)).toBeNull();
    expect(cleanRun({ ...ok, level: '../x' }, NOW)).toBeNull();
    expect(cleanRun({ ...ok, who: 'short' }, NOW)).toBeNull();
    expect(cleanRun({ ...ok, names: ['一二三四五六七八九十十一十二十三'], players: 1 }, NOW)?.names).toEqual(['一二三四五六七八九十十一']);
    expect(cleanRun({ ...ok, assist: true }, NOW)?.assist).toBe(true);
    expect(cleanRun({ ...ok, assist: 'yes' }, NOW)).not.toHaveProperty('assist');
    expect(cleanRun(null, NOW)).toBeNull();
  });
});

/** 一份 t 秒的影子：从 (100, 536) 匀着走到 (x, y)。 */
function climb(t: number, x = 2450, y = 400, v = 'abc') {
  const n = Math.round(t * FRAME_HZ);
  const b = new DataView(new ArrayBuffer(n * FRAME_BYTES));
  for (let i = 0; i < n; i++) {
    b.setInt16(i * FRAME_BYTES, 100 + ((x - 100) * i) / (n - 1));
    b.setInt16(i * FRAME_BYTES + 2, 536 + ((y - 536) * i) / (n - 1));
  }
  return { v, cp: [], d: btoa(String.fromCharCode(...new Uint8Array(b.buffer))) };
}
const ghost = async (s: BoardStore, who = 'someoneelse1') => (await boardOf(s, '2026-11-26', 'table-03', who, true)).first;

describe('追今天的第一名：他那一次的影子', () => {
  test('谁第一，留的就是谁的影子；后来的没超过他，影子不换', async () => {
    const s = memory();
    const a = climb(90);
    await keepRun(s, run('a', 90, { climb: a }), NOW);
    expect(await ghost(s)).toEqual({ ...a, at: NOW });
    await keepRun(s, run('b', 95, { climb: climb(95) }), NOW + 1);
    expect((await ghost(s))?.at).toBe(NOW);
    const c = climb(80);
    await keepRun(s, run('c', 80, { climb: c }), NOW + 2);
    expect(await ghost(s)).toEqual({ ...c, at: NOW + 2 });
    // 自己又快了：影子也换成新的
    const c2 = climb(70);
    await keepRun(s, run('c', 70, { climb: c2 }), NOW + 3);
    expect((await ghost(s))?.d).toBe(c2.d);
  });

  test('没问影子就不带；问的人自己就是第一名也不带（他和自己最快的那次跑，手机里就有）', async () => {
    const s = memory();
    await keepRun(s, run('a', 90, { climb: climb(90) }), NOW);
    expect(await boardOf(s, '2026-11-26', 'table-03', 'someoneelse1')).not.toHaveProperty('first');
    expect(await ghost(s, `a${'x'.repeat(8)}`)).toBeUndefined();
    expect((await boardOf(s, '2026-11-26', 'table-03', `a${'x'.repeat(8)}`)).best).toBe(90);
  });

  test('老页面交的没带影子也能当第一名：那就先没有影子，不会拿前一个人的充数', async () => {
    const s = memory();
    await keepRun(s, run('a', 90, { climb: climb(90) }), NOW);
    await keepRun(s, run('old', 60), NOW + 1);
    expect(await ghost(s)).toBeUndefined();
    expect((await boardOf(s, '2026-11-26', 'table-03')).solo[0]?.names).toEqual(['old']);
  });

  test('几个人一起的不动单人榜的影子', async () => {
    const s = memory();
    await keepRun(s, run('a', 90, { climb: climb(90) }), NOW);
    expect(await keepRun(s, run('t', 40, { players: 2, names: ['一', '二'] }), NOW + 1)).not.toHaveProperty('solo');
    expect((await ghost(s))?.at).toBe(NOW);
  });

  test('交完就回榜：前几名、自己标着 me、不带别人的 who', async () => {
    const s = memory();
    await keepRun(s, run('a', 90, { look: { ...DEFAULT_LOOK, hat: 'bow' } }), NOW);
    const r = await keepRun(s, run('b', 100), NOW + 1);
    expect(r.solo?.map((e) => [e.names[0], e.me ?? false])).toEqual([['a', false], ['b', true]]);
    expect(r.solo?.[0]?.look?.hat).toBe('bow');
    expect(JSON.stringify(r)).not.toContain('xxxxxxxx');
  });

  test('改名字：榜上那一条换个名字、样子，成绩、名次、影子都不动；没上榜的改了也不会冒出一条', async () => {
    const s = memory();
    await keepRun(s, run('a', 90, { climb: climb(90) }), NOW);
    await keepRun(s, run('b', 95), NOW + 1);
    const r = await keepRun(s, run('a', 200, { names: ['阿花'], look: { ...DEFAULT_LOOK, hat: 'chef' }, rename: true }), NOW + 2);
    expect(r).toMatchObject({ rank: 1, of: 2, best: false, fastest: 90 });
    expect(r.solo?.[0]).toMatchObject({ names: ['阿花'], seconds: 90, me: true, look: { hat: 'chef' } });
    expect((await ghost(s))?.at).toBe(NOW);
    expect(await keepRun(s, run('z', 10, { rename: true }), NOW + 3)).toMatchObject({ rank: null, of: 2 });
  });

  test('收拾：样子、影子只有一个人的才收；影子坏了当没带，成绩照收', () => {
    const ok = { day: '2026-11-26', level: 'table-03', players: 1, seconds: 30, falls: 0, names: ['阿一'], who: 'abcdEFGH1234', look: { hat: 'bow', glasses: '什么' }, climb: climb(30) };
    expect(cleanRun(ok, NOW)).toMatchObject({ look: { hat: 'bow', glasses: 'none' }, climb: { v: 'abc' } });
    expect(cleanRun({ ...ok, climb: climb(12) }, NOW)).not.toHaveProperty('climb');
    expect(cleanRun({ ...ok, climb: 'x' }, NOW)?.seconds).toBe(30);
    const two = cleanRun({ ...ok, players: 2, rename: true }, NOW);
    expect([two?.look, two?.climb, two?.rename]).toEqual([undefined, undefined, undefined]);
    expect(cleanRun({ ...ok, rename: true }, NOW)?.rename).toBe(true);
  });

  test('信不信得过：快得不可能的、影子是跳过去的不收；关卡刚改过的影子不要、成绩照收；没登记的关、几个人的不查', () => {
    const courses: Record<string, Course> = { 'table-03': { v: 'abc', from: [100, 536], to: [2400, 300, 120, 160], least: 6 } };
    expect(doubt(run('a', 30, { climb: climb(30) }), courses)).toBeNull();
    expect(doubt(run('a', 5.5), courses)).toBe('fast');
    expect(doubt(run('a', 30, { climb: climb(30, 900) }), courses), '没到终点').toBe('jump');
    const old = run('a', 30, { climb: climb(30, 900, 400, 'older') });
    expect(doubt(old, courses)).toBeNull();
    expect(old).not.toHaveProperty('climb');
    expect(doubt(run('a', 30), courses), '没带影子的老页面').toBeNull();
    expect(doubt(run('a', 5.5, { level: 'van-99' }), courses)).toBeNull();
    expect(doubt(run('a', 5.5, { players: 2 }), courses)).toBeNull();
    expect(doubt(run('a', 5.5, { rename: true }), courses)).toBeNull();
  });
});
