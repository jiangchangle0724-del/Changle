import { describe, expect, test } from 'vitest';
import { arenaLevels, goldArenas } from './arenas';
import { type Level } from './level';
import { crawlInput, scanStartup, supportedCounts } from './stuck-scan';

const files = import.meta.glob(['../../levels/*.json', '../../levels/multi/*.json', '../../levels/team/*.json', '../../levels/fest/*.json'], { eager: true, import: 'default' }) as Record<string, Level>;
const levels = [...Object.values(files), ...arenaLevels(), ...goldArenas()];

/**
 * C24（Steve 11-28「有些关卡进去之后会动不了」）：每关、每种人数，开局用真玩家的爬法往左、往右各爬 2 秒，
 * 没有人两边都挪不出 40 px。改之前困住人的：一个人玩「一串汤圆过大锅」「竹签窄渡」「狮门抛接力」（出生在抓不住的布、铁上，
 * 手又够不着别的），这三关是教队友互相拉、扔的，标了 solo: false，单人、比谁先不出。
 */
describe('C24：开局没有人被困在出生的地方', () => {
  for (const level of levels) {
    test(level.id, async () => {
      const trapped = [];
      for (const n of supportedCounts(level)) trapped.push(...(await scanStartup(level, n)));
      expect(trapped).toEqual([]);
    }, 60_000);
  }
});

test('爬法是真操作：先伸手不抓，再抓住拖', () => {
  expect(crawlInput(1, 0)).toEqual({ ax: 0.6, ay: 0.8, gl: false, gr: false });
  expect(crawlInput(1, 40)).toEqual({ ax: 1, ay: 0, gl: false, gr: true });
  expect(crawlInput(-1, 40)).toEqual({ ax: -1, ay: 0, gl: true, gr: false });
});

test('负对照：去掉 solo: false，一个人在「一串汤圆过大锅」出生的地方确实挪不动', async () => {
  const level = levels.find((l) => l.id === 'table-06')!;
  expect(level.solo).toBe(false);
  expect(supportedCounts(level)).toEqual([2, 3, 4, 5, 6]);
  const trapped = await scanStartup({ ...level, solo: undefined }, 1);
  expect(trapped.map((t) => t.player)).toEqual([0]);
}, 60_000);
