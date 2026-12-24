import { describe, expect, it } from 'vitest';
import { DEFAULT_LOOK } from './look';
import { addRecent, bestOf, heightOf, leaders, Party, planParty, pointsOf, reached, remembered, standings, STATS, totalOf, went, type PartyKind, type PartyPools, type PartyRound } from './party';
import { awardName, awardNote, kindHow, kindName, kindRules, roundTitle } from './party-text';

const lv = (id: string, world: string): { id: string; world: string; name: { zh: string; en: string } } => ({ id, world, name: { zh: id, en: id } });
const pools = (more: Partial<PartyPools> = {}): PartyPools => ({
  levels: {
    rain: [lv('g1', 'table'), lv('g2', 'van')],
    gold: [lv('g1', 'table'), lv('g2', 'van')],
    last: [lv('a1', 'table'), lv('a2', 'van')],
    climb: [lv('t1', 'table'), lv('t2', 'table'), lv('k1', 'kitchen'), lv('v1', 'van')],
    race: [lv('t1', 'table'), lv('t2', 'table'), lv('k1', 'kitchen'), lv('v1', 'van')],
  },
  ...more,
});
/** 固定的随机数：同一个种子每次一样。 */
const dice = (seed: number) => (): number => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const person = (key: string): { key: string; name: string; color: string; look: typeof DEFAULT_LOOK } => ({ key, name: key.toUpperCase(), color: '#fff', look: DEFAULT_LOOK });
const five: PartyRound[] = (['rain', 'last', 'climb', 'gold', 'race'] as PartyKind[]).map((kind) => ({ kind, id: kind, world: 'table', name: { zh: kind, en: kind } }));

describe('排一晚', () => {
  it('先热身，中间两样随机先后、夹一局一起闯关，压轴比谁先', () => {
    const seen = new Set<string>();
    for (let s = 1; s < 60; s++) {
      const kinds = planParty(pools(), dice(s)).map((r) => r.kind);
      expect(kinds).toHaveLength(5);
      expect([kinds[0], kinds[2], kinds[4]]).toEqual(['rain', 'climb', 'race']);
      expect([kinds[1], kinds[3]].sort()).toEqual(['gold', 'last']);
      seen.add(kinds.join());
    }
    expect(seen.size, '坐不住和抢元宝两种先后都出现过').toBe(2);
  });
  it('一晚里一关只去一次；一起闯关和比谁先不在同一个世界', () => {
    for (let s = 1; s < 80; s++) {
      const r = planParty(pools(), dice(s));
      expect(new Set(r.map((x) => x.id)).size).toBe(5);
      expect(r[2]?.world).not.toBe(r[4]?.world);
    }
  });
  it('最近打过的先不排；都打过了也照样排得出来', () => {
    for (let s = 1; s < 40; s++) {
      const r = planParty(pools({ recent: ['t1', 'k1'] }), dice(s));
      expect([r[2]?.id, r[4]?.id].sort()).toEqual(['t2', 'v1']);
    }
    for (let s = 1; s < 40; s++) expect(planParty(pools({ recent: ['t1', 't2', 'k1', 'v1'] }), dice(s))).toHaveLength(5);
  });
  it('这几天有节日关：压轴先用它，用过了下一晚就轮别的', () => {
    const p = pools({ finale: 'xmas' });
    p.levels.race = [lv('xmas', 'snow'), ...p.levels.race];
    for (let s = 1; s < 30; s++) {
      expect(planParty(p, dice(s))[4]?.id).toBe('xmas');
      expect(planParty({ ...p, recent: ['xmas'] }, dice(s))[4]?.id).not.toBe('xmas');
    }
  });
  it('记住最近打过的：只记爬的那两关，最多十二个；存坏了当没有', () => {
    expect(addRecent(['race', 'x'], five)).toEqual(['x', 'climb', 'race']);
    expect(addRecent(Array.from({ length: 12 }, (_, i) => `l${i}`), five)).toHaveLength(12);
    expect(remembered('{oops')).toEqual([]);
    expect(remembered('["a",3,"b"]')).toEqual(['a', 'b']);
    expect(remembered(null)).toEqual([]);
  });
});

describe('一局得几分：上场 1 分，每赢一个人再加 1 分', () => {
  it('接红包按个数，一样多的打平', () => {
    expect(pointsOf('rain', 4, { caught: [5, 9, 5, 0] })).toEqual([2, 4, 2, 1]);
    expect(bestOf('rain', 4, { caught: [5, 9, 5, 0] })).toEqual([1]);
    expect(bestOf('rain', 2, { caught: [0, 0] }), '一个都没接到：没有人赢').toEqual([]);
  });
  it('坐不住：还挂着的最好，掉得晚的比掉得早的好；一起掉的打平', () => {
    expect(pointsOf('last', 4, { outAt: [12.5, null, 30, 12.5] })).toEqual([1, 4, 3, 1]);
    expect(pointsOf('last', 2, { outAt: [20, 20] })).toEqual([1, 1]);
  });
  it('抢元宝：抱满的赢，别的按抱了几秒', () => {
    expect(pointsOf('gold', 3, { held: [4.02, 10, 3.98], winner: 1 }), '差不到 0.1 秒算打平').toEqual([1, 3, 1]);
    expect(pointsOf('gold', 3, { held: [4, 6, 0] }), '到点了没人抱满：抱得久的好').toEqual([2, 3, 1]);
  });
  it('比谁先：到了的按先后，没到的按爬到几成；压轴翻倍', () => {
    const f = { finish: [2, 0], along: [0.2, 0.7, 0.1, 0.4] };
    expect(pointsOf('race', 4, f)).toEqual([3, 2, 4, 1]);
    expect(pointsOf('race', 4, f, true)).toEqual([6, 4, 8, 2]);
    expect(bestOf('race', 4, f)).toEqual([2]);
  });
  it('一起闯关：到顶每人加 2 分，红包归捡到的人；没到顶红包照算', () => {
    expect(pointsOf('climb', 3, { made: true, envelopes: [2, 0, 1] })).toEqual([5, 3, 4]);
    expect(pointsOf('climb', 3, { made: false, envelopes: [2, 0, 1] })).toEqual([3, 1, 2]);
    expect(bestOf('climb', 3, { made: true })).toEqual([0, 1, 2]);
    expect(bestOf('climb', 3, { made: false })).toEqual([]);
  });
});

describe('比谁先时间到了，没到顶的爬到了几成', () => {
  // 下面一层往右 1000，上去 200，上面一层往左 1000 到终点（就在起点头顶上）
  const two = { spawn: { x: 0, y: 600 }, checkpoints: [{ x: 1000, y: 600 }, { x: 1000, y: 400 }], goal: { x: -50, y: 350, w: 100, h: 100 } };
  it('在自己这一段上量；终点就在头顶上也不算快到了', () => {
    expect(reached(two, { x: 0, y: 600 }, -1)).toBe(0);
    expect(reached(two, { x: 500, y: 600 }, -1)).toBeCloseTo(500 / 2200);
    expect(reached(two, { x: 0, y: 420 }, -1), '跳起来碰到上面那层').toBe(0);
    expect(reached(two, { x: 500, y: 400 }, 1)).toBeCloseTo(1700 / 2200);
  });
  it('过了灯就不往回算；没有灯的关直着量到终点', () => {
    expect(reached(two, { x: 900, y: 600 }, 0)).toBeCloseTo(1000 / 2200);
    expect(reached({ spawn: { x: 0, y: 0 }, goal: { x: 950, y: -50, w: 100, h: 100 } }, { x: 250, y: 0 }, -1)).toBeCloseTo(0.25);
  });
  it('都没离开起点的打平：出生的地方一个比一个靠前，不能白捡一分', () => {
    // 三个人隔 44 像素站着，都没动；第四个人往前走了一截
    const at = [0, 44, 88, 132].map((x) => reached(two, { x, y: 600 }, -1));
    const along = [...at.slice(0, 3).map((a) => went(a, a + 0.003)), went(at[3]!, at[3]! + 0.05)];
    expect(along.slice(0, 3)).toEqual([0, 0, 0]);
    expect(pointsOf('race', 4, { along })).toEqual([1, 1, 1, 4]);
    expect(went(0.06, 0.5), '走开了就照走到哪儿算').toBe(0.5);
  });
});

describe('给人看的话', () => {
  it('每种玩法、每个名头中英文都有；压轴局写翻倍', () => {
    for (const k of ['rain', 'last', 'climb', 'gold', 'race'] as PartyKind[]) {
      for (const w of [kindName(k), kindHow(k), ...kindRules(k, false), ...kindRules(k, true)]) for (const t of [w.zh, w.en]) expect(t.length, k).toBeGreaterThan(0);
      expect(kindRules(k, true)[0]!.zh).toContain('×2');
    }
    for (const id of [...STATS, 'steady', 'near', 'soup', 'won', 'crew', 'late', 'left'] as const) for (const w of [awardName({ id, n: 1 }), awardNote({ id, n: 1 })]) for (const t of [w.zh, w.en]) expect(t.length, id).toBeGreaterThan(0);
    expect(roundTitle(five, 1)).toEqual({ zh: '第 2 局 · 坐不住', en: 'Round 2 · Last one hanging' });
    expect(roundTitle(five, 4).zh).toBe('压轴局 · 比谁先');
  });
});

describe('账', () => {
  const night = (): Party => {
    const p = new Party(five);
    p.seat([person('a'), person('b'), person('c')]);
    return p;
  };
  it('一局局往上加；领先的戴皇冠，大家一样多就没人戴', () => {
    const p = night();
    expect(p.round?.kind).toBe('rain');
    expect(leaders(p)).toEqual([]);
    p.score(['a', 'b', 'c'], [1, 1, 1]);
    expect(leaders(p), '都是 1 分').toEqual([]);
    p.score(['a', 'b', 'c'], [3, 2, 1]);
    expect(leaders(p)).toEqual(['a']);
    expect(leaders(p, 1), '上一局打完的时候').toEqual([]);
    expect(standings(p).map((s) => [s.row.key, s.before, s.got, s.total, s.place])).toEqual([
      ['a', 1, 3, 4, 1],
      ['b', 1, 2, 3, 2],
      ['c', 1, 1, 2, 3],
    ]);
    expect(p.round?.kind).toBe('climb');
    expect(p.finale).toBe(false);
  });
  it('打完五局同分：压轴那局得的多的赢；还一样就并列', () => {
    const p = night();
    for (let i = 0; i < 4; i++) p.score(['a', 'b', 'c'], [3, 2, 1]);
    expect(p.finale).toBe(true);
    p.score(['a', 'b', 'c'], [2, 6, 4]);
    expect(p.done).toBe(true);
    expect(standings(p).map((s) => [s.row.key, s.total, s.place])).toEqual([
      ['b', 14, 1],
      ['a', 14, 2],
      ['c', 8, 3],
    ]);
    expect(leaders(p)).toEqual(['b']);
    const q = night();
    for (let i = 0; i < 5; i++) q.score(['a', 'b', 'c'], [2, 2, 1]);
    expect(leaders(q)).toEqual(['a', 'b']);
    p.score(['a'], [99]);
    expect(totalOf(p.rows[0]!), '打完了不再记').toBe(14);
  });
  it('半路来的从最低的分起步；走了的留着账，回来接着算；没开打就走的不留', () => {
    const p = night();
    p.seat([person('a'), person('b')]);
    expect(p.rows.map((r) => r.key), '还没开打').toEqual(['a', 'b']);
    p.score(['a', 'b'], [2, 1]);
    p.score(['a', 'b'], [2, 1]);
    p.seat([person('a'), person('b'), person('d')]);
    const d = p.rows.find((r) => r.key === 'd')!;
    expect([d.head, d.got, totalOf(d)]).toEqual([2, [null, null], 2]);
    p.seat([person('a'), person('d')]);
    expect(p.rows.find((r) => r.key === 'b')?.off).toBe(true);
    p.score(['a', 'd'], [1, 2]);
    expect(p.rows.find((r) => r.key === 'b')?.got).toEqual([1, 1, null]);
    p.seat([person('a'), person('b'), person('d')]);
    expect(p.rows.find((r) => r.key === 'b')?.off).toBeUndefined();
    expect(standings(p).map((s) => [s.row.key, s.total])).toEqual([['a', 5], ['d', 4], ['b', 2]]);
  });
  it('没有哪样是第一的：第二名就差一点，最后一名离汤最近，中间赢过的写赢了几局，都没有是全勤', () => {
    const p = new Party(five);
    p.seat(['a', 'b', 'c', 'd', 'e'].map(person));
    for (const pts of [[5, 4, 3, 2, 1], [5, 4, 2, 3, 1], [3, 5, 3, 3, 3], [4, 3, 5, 2, 1], [10, 8, 4, 6, 2]]) p.score(['a', 'b', 'c', 'd', 'e'], pts);
    expect(p.rows.map((r) => r.award)).toEqual([undefined, { id: 'near', n: 3 }, { id: 'won', n: 1 }, { id: 'crew', n: 0 }, { id: 'soup', n: 0 }]);
  });
  it('颁奖：冠军以外一人一个名头，只给真是第一的；没轮上的是全勤、半路来的', () => {
    const p = new Party(five);
    p.seat(['a', 'b', 'c', 'd'].map(person));
    p.tally('b', 'falls', 9);
    p.tally('c', 'falls', 4);
    p.tally('d', 'falls', 4);
    p.tally('a', 'grabs', 200);
    p.tally('b', 'grabs', 150);
    p.tally('c', 'drops', 1);
    p.tally('c', 'drops', 2);
    p.score(['a', 'b', 'c'], [3, 2, 1]);
    for (let i = 1; i < 5; i++) p.score(['a', 'b', 'c', 'd'], [4, 3, 2, 1]);
    const got = Object.fromEntries(p.rows.map((r) => [r.key, r.award]));
    expect(got.a, '冠军有皇冠就够了').toBeUndefined();
    expect(got.b).toEqual({ id: 'falls', n: 9 });
    expect(got.c).toEqual({ id: 'drops', n: 3 });
    expect(got.d, '抓得最多的是冠军，不能说成他').toEqual({ id: 'late', n: 0 });
  });
  it('打到一半走了的人：不写五局都在，摔得少也不算最稳；赢过的照样写赢过', () => {
    const p = new Party(five);
    const all = ['a', 'b', 'c', 'd'];
    p.seat(all.map(person));
    p.tally('a', 'falls', 3);
    p.tally('b', 'falls', 2);
    p.tally('d', 'falls', 2);
    p.score(all, [3, 2, 1, 4]);
    for (let i = 1; i < 4; i++) p.score(all, [4, 3, 1, 2]);
    // 最后一局 c、d 关了页面
    p.seat([person('a'), person('b')]);
    p.score(all, [8, 6, 2, 2]);
    const got = Object.fromEntries(p.rows.map((r) => [r.key, r.award]));
    expect(got).toEqual({ a: undefined, b: { id: 'steady', n: 2 }, c: { id: 'left', n: 0 }, d: { id: 'won', n: 1 } });
  });
  it('爬多高：同一把尺子，分多了只会往上；最多也不超过顶', () => {
    for (const n of [2, 3, 6]) {
      expect(heightOf(0, n)).toBe(0);
      for (let t = 1; t < 40; t++) expect(heightOf(t, n)).toBeGreaterThanOrEqual(heightOf(t - 1, n));
      expect(heightOf(99, n)).toBe(1);
    }
  });
  it('发给手机的是一份拷贝：主机接着记账，发出去的不变', () => {
    const p = night();
    const v = p.view();
    p.score(['a', 'b', 'c'], [3, 2, 1]);
    expect(v.rows[0]?.got).toEqual([]);
    expect(v.at).toBe(0);
  });
});
