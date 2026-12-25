/** 来追我（12-24）存在服务器上的那一半：一条链接一个盒子，发上来就不变；一台设备留最快的一次；给出去的没有 who。 */
import { describe, expect, test } from 'vitest';
import { FRAME_BYTES, FRAME_HZ } from '../climb';
import type { ChaseIn, ChaseRun } from '../chase';
import { DEFAULT_LOOK } from '../look';
import type { BoardStore } from './board';
import { addRun, KEEP_RUNS, makeChase, readChase, SHOW_RUNS } from './chase';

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
const NOW = Date.UTC(2026, 11, 24, 20);
const who = (n: string) => n.padEnd(12, 'x');
const sent: ChaseIn = { level: 'table-03', v: 'abc', t: 30, cp: [9], d: btoa('\x01'.repeat(30 * FRAME_HZ * FRAME_BYTES)), who: who('host'), name: '小明', look: DEFAULT_LOOK, lang: 'zh' };
const run = (n: string, t: number, more: Partial<ChaseRun> = {}): ChaseRun => ({ name: n, look: DEFAULT_LOOK, t, who: who(n), ...more });

describe('来追我：服务器', () => {
  test('放上去、打开：影子原样，没有发的人的 who；同一个编号不能再放', async () => {
    const s = memory();
    expect(await readChase(s)).toBeNull();
    expect(await makeChase(s, 'ABCD2345', sent, NOW)).toBe(true);
    expect(await makeChase(s, 'ABCD2345', { ...sent, name: '别人' }, NOW)).toBe(false);
    const c = await readChase(s);
    expect(c).toMatchObject({ id: 'ABCD2345', at: NOW, name: '小明', t: 30, d: sent.d, rows: [], of: 0, won: 0 });
    expect(JSON.stringify(c)).not.toContain(sent.who);
  });
  test('追完交一份：快的在前，告诉排第几、几个人追上了；一台设备只留最快的', async () => {
    const s = memory();
    await makeChase(s, 'A', sent, NOW);
    expect(await addRun(s, run('a', 40), NOW + 1)).toMatchObject({ rank: 1, best: 40, of: 1, won: 0, rows: [{ name: 'a', t: 40, me: true }] });
    expect(await addRun(s, run('b', 25), NOW + 2)).toMatchObject({ rank: 1, of: 2, won: 1 });
    // 慢了不换，回的还是它最快的那次
    expect(await addRun(s, run('a', 50), NOW + 3)).toMatchObject({ rank: 2, best: 40, of: 2, won: 1 });
    expect(await addRun(s, run('a', 20, { name: '改名了' }), NOW + 4)).toMatchObject({ rank: 1, best: 20, of: 2, won: 2 });
    // 只改了名字（同一份成绩再交一次）：成绩、名次、时间不动，名字换新的
    expect(await addRun(s, run('b', 25, { name: '小花' }), NOW + 9)).toMatchObject({ rank: 2, best: 25, rows: [{}, { name: '小花', t: 25, at: NOW + 2 }] });
    await addRun(s, run('b', 99), NOW + 10);
    const c = await readChase(s);
    expect(c?.rows.map((r) => [r.name, r.t, 'me' in r, 'who' in r])).toEqual([['改名了', 20, false, false], ['b', 25, false, false]]);
  });
  test('发的人自己再跑一遍不进榜', async () => {
    const s = memory();
    await makeChase(s, 'A', sent, NOW);
    expect(await addRun(s, run('host', 10), NOW)).toEqual({ rows: [], of: 0, won: 0, rank: null, best: 10 });
  });
  test(`最多记 ${KEEP_RUNS} 个人，给出去前 ${SHOW_RUNS} 名；没有这条链接就是没有`, async () => {
    const s = memory();
    expect(await addRun(s, run('a', 40), NOW)).toBeNull();
    await makeChase(s, 'A', sent, NOW);
    for (let i = 0; i < KEEP_RUNS; i++) await addRun(s, run(`p${i}`, 31 + i), NOW + i);
    expect(await addRun(s, run('slow', 400), NOW + 999)).toMatchObject({ rank: null, best: 400, of: KEEP_RUNS });
    expect(await addRun(s, run('fast', 5), NOW + 1000)).toMatchObject({ rank: 1, of: KEEP_RUNS, won: 1 });
    expect((await readChase(s))?.rows).toHaveLength(SHOW_RUNS);
  });
});
