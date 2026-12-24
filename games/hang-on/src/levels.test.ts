import { describe, expect, test } from 'vitest';
import { DAILY_LEVELS, dailyLevel, festLevel, LEVELS, levelForPlayers, levelsFor, MULTI_LEVELS, PARTY_CLIMB, PARTY_FEST, PARTY_RACE, partyPools, ruleTierOfLevel, soloLevel, SOLO_LEVELS, TEAM_LEVELS, tierOfLevel } from './levels';
import { planParty } from './party';
import { dailyIndex } from './daily';
import type { Level } from './physics/level';

const fixture = (id: string, players: [number, number]): Level => ({ ...LEVELS[0]!, id, tier: 2, v2: true, players });

describe('C35 大厅难度重排', () => {
  test('旧困难都进中等，所有 v2 关留在困难；原规则档不变', () => {
    const all = [...LEVELS, ...MULTI_LEVELS];
    expect(all.filter((l) => l.v2)).toHaveLength(24);
    for (const l of all) {
      const n = Number(/(\d+)$/.exec(l.id)?.[1] ?? Infinity);
      const before = l.tier ?? (n <= 6 ? 0 : n <= 12 ? 1 : 2);
      expect(ruleTierOfLevel(l), l.id).toBe(before);
      expect(tierOfLevel(l), l.id).toBe(l.v2 ? 2 : Math.min(before, 1));
    }
    expect(levelsFor('climb', 1).map((l) => l.id)).toEqual(expect.arrayContaining(['table-14', 'van-24', 'kitchen-29', 'snow-36', 'house-42']));
    expect(levelsFor('climb', 1, 'multi').map((l) => l.id)).toEqual(['multi-04', 'multi-05', 'multi-06', 'multi-07', 'multi-08', 'multi-09']);
    for (const t of [0, 1] as const) expect(tierOfLevel({ ...LEVELS[0]!, id: 'old-99', tier: t })).toBe(t);
  });

  test('多人每档的关数和困难清单随 2、3、4 人筛选；5、6 人困难仍为空', () => {
    const expected = [
      [2, ['table-202', 'table-203', 'van-206', 'van-207', 'kitchen-210', 'snow-214', 'snow-215', 'house-219', 'space-223']],
      [3, ['table-201', 'table-202', 'van-206', 'van-207', 'kitchen-209', 'kitchen-210', 'kitchen-211', 'snow-213', 'snow-214', 'house-217', 'house-218', 'house-219', 'space-221', 'space-222', 'space-223']],
      [4, ['table-201', 'table-202', 'van-205', 'van-206', 'kitchen-209', 'kitchen-210', 'kitchen-211', 'snow-213', 'snow-214', 'house-217', 'house-218', 'space-221', 'space-222', 'space-223', 'space-224']],
      [5, []], [6, []],
    ] as const;
    for (const [n, hard] of expected) {
      const list = (t: 0 | 1 | 2) => levelsFor('climb', t, 'multi', null, undefined, n);
      expect([list(0).length, list(1).length, list(2).length]).toEqual([3, 6, hard.length]);
      expect(list(2).map((l) => l.id)).toEqual(hard);
    }
  });

  test('每日一关保持重排前的 26 关、顺序和连续三年每一天的选关', () => {
    // 从 C35 前 origin/main 保存的池；不能改成从新大厅档推导。
    const before = ['table-01', 'table-02', 'table-03', 'table-04', 'table-05', 'van-07', 'van-08', 'van-09', 'van-11', 'van-12', 'kitchen-25', 'kitchen-26', 'kitchen-27', 'kitchen-28', 'snow-31', 'snow-32', 'snow-33', 'snow-34', 'house-37', 'house-38', 'house-39', 'house-40', 'space-43', 'space-44', 'space-45', 'space-46'];
    expect(DAILY_LEVELS.map((l) => l.id)).toEqual(before);
    for (let i = 0; i < 1096; i++) {
      const day = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
      expect(dailyLevel(day).id, day).toBe(before[dailyIndex(day, before.length)]);
    }
  });
});

describe('v2 按人数选关', () => {
  test('单人池剔除必须同时拉远处双拉杆的两关、一个人在出生的地方挪不动的三关（C24，solo: false），其余旧关保留', () => {
    expect(LEVELS.filter((l) => !soloLevel(l)).map((l) => l.id).sort()).toEqual(['space-47', 'space-48', 'table-06', 'table-13', 'van-10']);
    expect(SOLO_LEVELS).toHaveLength(LEVELS.length - 5);
    expect(levelsFor('climb')).toEqual(SOLO_LEVELS);
    for (const id of ['space-47', 'space-48']) expect(levelsFor('race', 2, 'multi').some((l) => l.id === id)).toBe(false);
    expect(DAILY_LEVELS.every(soloLevel)).toBe(true);
    const close = { ...fixture('nearby', [1, 1]), gates: [{ id: 'a', x: 0, y: 0, w: 10, h: 10, all: true, move: { x: 0, y: -20 } }], levers: [{ x: 0, y: 0, opens: 'a' }, { x: 100, y: 0, opens: 'a' }] };
    expect(soloLevel(close)).toBe(true);
    expect(soloLevel({ ...close, levers: [{ x: 0, y: 0, opens: 'a' }, { x: 400, y: 0, opens: 'a' }] })).toBe(false);
    expect(soloLevel({ ...close, levers: [{ x: 0, y: 0, opens: 'a' }, { x: 400, y: 0, opens: 'a', players: [2, 4] }] })).toBe(true);
  });

  test('v2 精确两人、三到四人、精确四人都按范围两端筛；旧关人数布局不变', () => {
    for (const range of [[2, 2], [3, 4], [4, 4]] as [number, number][]) {
      const level = fixture('counted', range);
      expect([1, 2, 3, 4, 5, 6].filter((n) => levelForPlayers(level, n))).toEqual(Array.from({ length: range[1] - range[0] + 1 }, (_, i) => range[0] + i));
      expect(levelForPlayers({ ...level, v2: undefined }, 6)).toBe(true);
    }
  });

  test('整档只有人数不匹配的多人关时返回空池，不回退单人关；大团队也按人数筛', () => {
    const previous = MULTI_LEVELS.splice(0);
    const previousTeams = TEAM_LEVELS.splice(0);
    try {
      const two = fixture('v2-two', [2, 2]);
      const threeFour = fixture('v2-three-four', [3, 4]);
      const four = fixture('v2-four', [4, 4]);
      MULTI_LEVELS.push(two, threeFour, four);
      TEAM_LEVELS.push(four);
      const forCount = (n: number) => levelsFor('climb', 2, 'multi', null, [], n);
      expect(forCount(2)).toEqual([two]);
      expect(forCount(3)).toEqual([threeFour]);
      expect(forCount(4)).toEqual([threeFour, four]);
      expect(forCount(1)).toEqual([]);
      expect(forCount(6)).toEqual([]);
      expect(levelsFor('team', undefined, 'multi', null, [], 4)).toEqual([four]);
      expect(levelsFor('team', undefined, 'multi', null, [], 6)).toEqual([]);
      expect(levelsFor('climb', 2, 'solo')).not.toContain(two);
    } finally {
      MULTI_LEVELS.splice(0, MULTI_LEVELS.length, ...previous);
      TEAM_LEVELS.splice(0, TEAM_LEVELS.length, ...previousTeams);
    }
  });
});

describe('派对夜用的关', () => {
  test('都在关卡表里、不是长关、一个人也过得去；一起闯关的每关三个红包', () => {
    for (const id of new Set([...PARTY_CLIMB, ...PARTY_RACE])) {
      const l = LEVELS.find((x) => x.id === id);
      expect(l, id).toBeDefined();
      expect(l!.long, id).toBeFalsy();
      expect(l!.scroll, id).toBeUndefined();
      expect(tierOfLevel(l!), id).toBeLessThanOrEqual(1);
      expect(soloLevel(l!), id).toBe(true);
    }
    for (const id of PARTY_CLIMB) expect(LEVELS.find((x) => x.id === id)!.envelopes, id).toHaveLength(3);
    for (const f of PARTY_FEST) expect(soloLevel(festLevel(f)!), f).toBe(true);
  });
  test('排得出一晚：平时压轴从平常的关里挑；圣诞那几天压轴是圣诞那关，打过了下一晚换别的', () => {
    for (let i = 0; i < 20; i++) {
      const r = planParty(partyPools(null));
      expect(r.map((x) => x.kind).filter((k) => k === 'race')).toHaveLength(1);
      expect(PARTY_RACE).toContain(r[4]!.id);
      expect(new Set(r.map((x) => x.id)).size).toBe(5);
    }
    expect(planParty(partyPools('xmas'))[4]!.id).toBe('fest-xmas');
    expect(planParty(partyPools('xmas', ['fest-xmas']))[4]!.id).not.toBe('fest-xmas');
    expect(PARTY_RACE, '中秋那关太长，压轴不用').toContain(planParty(partyPools('midautumn'))[4]!.id);
  });
});
