import { describe, expect, test } from 'vitest';
import { constants, runInThisContext } from 'node:vm';
import { LEVELS, soloLevel } from '../src/levels';
import { createSim } from '../src/physics/world';
import { runReplay } from '../src/physics/replay';

// Native ESM keeps the CLI's shebang out of Vitest's Windows VM wrapper.
const { assertSoloReplayFile, assertSoloReplayShape, checkSoloReplay } = await runInThisContext(
  `import(${JSON.stringify(new URL('./run-levels.mjs', import.meta.url).href)})`,
  { importModuleDynamically: constants.USE_MAIN_CONTEXT_DEFAULT_LOADER },
);

describe('C36 solo replay coverage', () => {
  test('a four-player main or a replay for another level cannot cover a solo-list level', () => {
    for (const id of ['table-01', 'kitchen-30', 'snow-35', 'house-42', 'bonus-01']) {
      const level = LEVELS.find((l) => l.id === id);
      expect(level, id).toBeDefined();
      expect(soloLevel(level), id).toBe(true);
      expect(() => assertSoloReplayFile(level, [`${id}.json`, 'other.p1.json'], soloLevel))
        .toThrow(`${id}: solo-list level needs a one-player replay (replays/${id}.p1.json)`);
      expect(assertSoloReplayFile(level, [`${id}.json`, `${id}.p1.json`], soloLevel)).toBe(true);
    }
  });

  test('the real lobby predicate exempts explicit multiplayer levels and distant simultaneous levers', () => {
    for (const id of ['table-06', 'table-13', 'van-10', 'space-47', 'space-48']) {
      const level = LEVELS.find((l) => l.id === id);
      expect(soloLevel(level), id).toBe(false);
      expect(assertSoloReplayFile(level, [], soloLevel), id).toBe(false);
      if (id.startsWith('space-')) {
        const { solo, ...simultaneousLevers } = level;
        expect(soloLevel(simultaneousLevers), `${id}: lever geometry without explicit solo flag`).toBe(false);
        expect(assertSoloReplayFile(simultaneousLevers, [], soloLevel), id).toBe(false);
      }
    }
    const base = LEVELS.find((l) => l.id === 'table-01');
    expect(assertSoloReplayFile({ ...base, v2: true, players: [2, 4] }, [], soloLevel)).toBe(false);
  });

  test('naming a four-player recording p1 does not make it solo proof', () => {
    const level = LEVELS.find((l) => l.id === 'table-01');
    const input = { ax: 1, ay: -1, gl: false, gr: true, seq: 0, t: 0 };
    const replay = { level: level.id, players: 1, dt: 1 / 60, frames: [[input]] };
    expect(() => assertSoloReplayShape(level, replay)).not.toThrow();
    expect(() => assertSoloReplayShape(level, { ...replay, players: 4, frames: [[input, input, input, input]] }))
      .toThrow('this replay must have 1 players');
    expect(() => assertSoloReplayShape(level, { ...replay, frames: [[input, input]] })).toThrow('missing controller');
    expect(() => assertSoloReplayShape(level, { ...replay, frames: [[{ ...input, act: 'summon' }]] }))
      .toThrow('only ordinary controller inputs are allowed');
    expect(() => assertSoloReplayShape(level, { ...replay, dt: 1 / 30 })).toThrow();
  });

  test('new solo proof uses original hard stamina and requires a real win, including when the goal comes before an optional checkpoint', async () => {
    const level = {
      id: 'solo-proof-fixture', tier: 2, stamina: true, w: 900, h: 600, deathY: 700,
      spawn: { x: 100, y: 376 }, goal: { x: 50, y: 300, w: 150, h: 100 },
      checkpoints: [{ x: 700, y: 376 }], rects: [{ x: 0, y: 400, w: 900, h: 200, kind: 'ground' }],
      par: { seconds: 30, deathsPerPlayer: 1 },
    };
    const replay = { level: level.id, players: 1, dt: 1 / 60, frames: [[{ ax: 0, ay: 0, gl: false, gr: false, seq: 0, t: 0 }]] };
    let actualRules;
    const physics = { runReplay, createSim: async (l, n, rules) => {
      actualRules = rules;
      return createSim(l, n, rules);
    } };
    expect((await checkSoloReplay(physics, level, replay)).won).toBe(true);
    expect(actualRules).toEqual({ mode: 'climb', stamina: 'hard' });
    const medium = { ...level, id: 'van-07', tier: undefined };
    await checkSoloReplay(physics, medium, { ...replay, level: medium.id });
    expect(actualRules).toEqual({ mode: 'climb', stamina: 'medium' });
    await expect(checkSoloReplay(physics, { ...level, goal: { ...level.goal, x: 500 } }, replay))
      .rejects.toThrow('solo replay did not reach the goal');
  });
});
