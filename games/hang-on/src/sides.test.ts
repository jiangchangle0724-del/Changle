/**
 * 单人、多人和三档难度（11-13）：哪关在哪档、几个人能开、大厅里写什么。
 */
import { describe, expect, test } from 'vitest';
import { LEVELS, levelForPlayers, levelsFor, MULTI_LEVELS, SOLO_LEVELS, teachText, tierOfLevel } from './levels';
import type { Level } from './physics/level';
import { notReadyText } from './mode-text';
import { maxPlayers, minPlayers, SIDE_MODES, sideFor, tiered } from './sides';

describe('难度', () => {
  test('简单保留，老中等和老困难合为中等，单人困难只有五个 v2 关；三档加起来就是全部', () => {
    // 后厨、雪山、老宅、太空站的旧关显式 tier: 0/1 保留，tier: 2 归中等。
    const scenes: readonly string[] = ['kitchen', 'snow', 'house', 'space'];
    const isScene = (l: Level): boolean => scenes.includes(l.world ?? 'table');
    const ids = (t: 0 | 1 | 2) => levelsFor('climb', t).filter((l) => !isScene(l)).map((l) => l.id);
    expect(ids(0)).toEqual(['table-01', 'table-02', 'table-03', 'table-04', 'table-05', 'bonus-01']);
    expect(ids(1)).toEqual(['van-07', 'van-08', 'van-09', 'van-11', 'van-12', 'table-14', 'table-15', 'table-16', 'table-17', 'table-18', 'van-19', 'van-20', 'van-21', 'van-22', 'van-23', 'van-24']);
    expect(levelsFor('climb', 2).map((l) => l.id)).toEqual(['table-204', 'van-208', 'kitchen-212', 'snow-216', 'house-220']);
    expect([0, 1, 2].map((t) => levelsFor('climb', t as 0 | 1 | 2).length)).toEqual([14, 30, 5]);
    expect(levelsFor('climb', 0).length + levelsFor('climb', 1).length + levelsFor('climb', 2).length).toBe(SOLO_LEVELS.length);
    for (const l of SOLO_LEVELS) expect(levelsFor('climb', tierOfLevel(l))).toContain(l);
    for (const l of LEVELS.filter(isScene)) expect(tierOfLevel(l)).toBe(l.v2 ? l.tier : Math.min(l.tier!, 1));
  });

  test('多人的一起闯关：这一档有多人的关（levels/multi/）就用多人的，没有就和单人一样', () => {
    for (const t of [0, 1, 2] as const) {
      // 默认两个人：只给两个人玩得了的（v2 关写了 players 范围，三四人关等人够了才出）
      const multi = MULTI_LEVELS.filter((l) => tierOfLevel(l) === t && levelForPlayers(l, 2));
      expect(levelsFor('climb', t, 'multi')).toEqual(multi.length ? multi : levelsFor('climb', t, 'solo'));
      // 比谁先还是单人那一串（一个人过得去的关）
      expect(levelsFor('race', t, 'multi')).toEqual(levelsFor('climb', t, 'solo'));
    }
    expect(tierOfLevel({ ...LEVELS[0]!, tier: 2 })).toBe(1);
    // 四个人进困难：三四人的九宫涮肉锅、四人的狮门大甩鞭都在，两人的红绳双星旋不在
    const four = levelsFor('climb', 2, 'multi', null, undefined, 4).map((l) => l.id);
    expect(four).toEqual(expect.arrayContaining(['table-201', 'table-202', 'van-205', 'van-206', 'kitchen-209', 'kitchen-210', 'kitchen-211', 'snow-213', 'snow-214', 'house-217', 'house-218', 'space-221', 'space-222', 'space-223', 'space-224']));
    expect(four).not.toContain('house-219');
    expect(four).not.toContain('van-207');
    expect(four).not.toContain('table-203');
    expect(four).not.toContain('snow-215');
  });

  test('闯关、比谁先分难度，坐不住、大团队不分（给了难度也是整串）', () => {
    expect(tiered('climb') && tiered('race')).toBe(true);
    expect(tiered('last') || tiered('team')).toBe(false);
    expect(levelsFor('last', 2)).toBe(levelsFor('last'));
    expect(levelsFor('race', 1)).toEqual(levelsFor('climb', 1));
  });
});

describe('单人和多人', () => {
  test('单人只有闯关、只能一个人；多人至少两个，大团队至少四个', () => {
    expect(SIDE_MODES.solo).toEqual(['climb']);
    expect(SIDE_MODES.multi).toEqual(expect.arrayContaining(['climb', 'race', 'last', 'team']));
    expect([minPlayers('solo', 'climb'), maxPlayers('solo')]).toEqual([1, 1]);
    expect([minPlayers('multi', 'climb'), minPlayers('multi', 'race'), minPlayers('multi', 'last'), minPlayers('multi', 'team')]).toEqual([2, 2, 2, 4]);
    expect(maxPlayers('multi')).toBe(6);
  });

  test('没人点过：一个人是单人，两个人以上是多人', () => {
    expect([0, 1, 2, 6].map(sideFor)).toEqual(['solo', 'solo', 'multi', 'multi']);
  });

  test('开不了的时候大厅里说为什么，中英都有；能开是 null', () => {
    expect(notReadyText(1, 'solo', 'climb')).toBeNull();
    expect(notReadyText(3, 'multi', 'race')).toBeNull();
    expect(notReadyText(2, 'solo', 'climb')?.zh).toContain('单人只能一个人玩');
    expect(notReadyText(1, 'multi', 'climb')).toEqual({ zh: '1 个人。多人至少要 2 个人。', en: '1 player. Multiplayer needs at least 2.' });
    expect(notReadyText(3, 'multi', 'team')?.zh).toContain('至少要 4 个人');
    for (const t of [notReadyText(2, 'solo', 'climb'), notReadyText(1, 'multi', 'last')]) expect(t?.en).toMatch(/[A-Za-z]/);
  });

  test('长关（A13）的「这关教」前面写长关，中英都有；新机关的四个词都有中英', () => {
    const base = LEVELS.find((l) => l.id === 'kitchen-29') as Level;
    const plain = teachText({ ...base, long: undefined });
    const long = teachText({ ...base, long: true });
    expect(long.zh).toBe(`长关 · ${plain.zh}`);
    expect(long.en).toBe(`Long level · ${plain.en}`);
    for (const word of ['tide', 'crumble', 'pendulum', 'wind']) {
      const t = teachText({ ...base, teaches: word });
      expect(t.zh).not.toContain(word);
      expect(t.en).not.toContain(`: ${word}`);
    }
  });
});
