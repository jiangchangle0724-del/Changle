/**
 * 开局能不能动（C24，Steve 11-28「有些关卡进去之后会动不了」）：每关、每种人数，用真玩家的操作往左、往右各爬 2 秒
 * （手往地上伸、抓住、拖，松开再来，不瞬移、不走路），看每个人是不是被困在出生的地方。
 * 测试（stuck-scan.test.ts）和 `node scripts/stuck-scan.mjs` 都用它；扫描最早是 Codex 写的（codex/ho-c24-stuck）。
 */
import { CFG } from './config';
import { type Level } from './level';
import { createSim, type Rules } from './world';

export type SimFactory = typeof createSim;

/** 和游戏里一样的玩法：抢元宝要有元宝和各自的出生点，坐不住、大团队、手酸照关卡来。 */
export function scanRules(level: Level): Rules {
  const mode = level.ingot ? 'gold' : level.arena ? 'last' : level.id.startsWith('team-') ? 'team' : 'climb';
  const number = Number(/(\d+)$/.exec(level.id)?.[1] ?? Infinity);
  const tier = level.tier ?? (number <= 6 ? 0 : number <= 12 ? 1 : 2);
  const stamina = level.stamina && mode === 'climb' && tier >= 1 ? (tier === 2 ? 'hard' : 'medium') : undefined;
  return stamina ? { mode, stamina } : { mode };
}

/** 这关能玩几个人：v2 的关照 players；solo: false 的关一个人不玩。 */
export function supportedCounts(level: Level): number[] {
  const [min, max] = level.v2 && level.players ? level.players : [level.solo === false ? 2 : 1, 6];
  return Array.from({ length: Math.min(6, max) - Math.max(1, min) + 1 }, (_, i) => i + Math.max(1, min));
}

/** 真玩家的爬法：手往前下方伸（0.3 秒），抓住往前拖（0.7 秒），松开再来。 */
export function crawlInput(direction: number, frame: number): { ax: number; ay: number; gl: boolean; gr: boolean } {
  return frame % 120 < 36
    ? { ax: direction * 0.6, ay: 0.8, gl: false, gr: false }
    : { ax: direction, ay: 0, gl: direction < 0, gr: direction > 0 };
}

/** 被困住的人：往左、往右各从开局爬 2 秒，两边都挪不出 trapped px（死了、复活不算挪）。贴着墙一边走不了不算。 */
export interface Trapped { level: string; players: number; player: number; left: number; right: number }

export async function scanStartup(level: Level, players: number, factory: SimFactory = createSim, trapped = 40): Promise<Trapped[]> {
  const moved = [-1, 1].map(() => Array.from({ length: players }, () => 0));
  for (const [d, direction] of [-1, 1].entries()) {
    const sim = await factory(level, players, scanRules(level));
    try {
      const start = sim.players.map((p) => p.body.x);
      for (let f = 0; f < 240; f++) {
        for (let i = 0; i < players; i++) sim.setInput(i, crawlInput(direction, f));
        sim.step(CFG.step);
        sim.players.forEach((p, i) => {
          if (!p.dead && p.deaths === 0) moved[d]![i] = Math.max(moved[d]![i]!, direction * (p.body.x - start[i]!));
        });
      }
    } finally {
      sim.destroy();
    }
  }
  const [left, right] = moved as [number[], number[]];
  return left.flatMap((l, i) => (Math.max(l, right[i]!) > trapped ? [] : [{ level: level.id, players, player: i, left: +l.toFixed(1), right: +right[i]!.toFixed(1) }]));
}
