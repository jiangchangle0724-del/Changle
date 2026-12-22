// 淘汰挑战赛 · The Gauntlet (Steve, 2026-12-22: "也许可以增加淘汰筛选挑战赛或者更多的玩法"): eight in the crowd, whoever is
// missing played by computers, and five stages, each another way to play in another place. The last few go
// out in each (8, 6, 4, 3, 2), and whoever wins the last is its champion. About ten minutes. Each of the
// people comes back once (`comebacks`): a first evening against computers shouldn't end in its first
// stage. Pure: room.ts runs it.
import { seeded, type Mode } from "../engine";
import type { Level } from "./computers";

/** everyone in it at the start, computers included */
export const GAUNTLET_SEATS = 8;
/** a breath after a stage's results before the next starts by itself (the host can start it sooner) */
export const NEXT_STAGE_MS = 16_000;

/** How many go through from a stage of this many. */
export const gauntletCut = (players: number): number => (players > 6 ? 6 : players > 4 ? 4 : Math.max(1, players - 1));

/** The road from here: how many are in at each stage, down to one. */
export function gauntletPath(players: number): number[] {
  const path = [Math.max(1, players)];
  while (path[path.length - 1] > 1) path.push(gauntletCut(path[path.length - 1]));
  return path;
}

/** 木头人 is a race for many, 抢皇冠 a hunt for one crown among few. */
const suits = (mode: Mode, players: number) => (mode === "statues" ? players >= 5 : mode === "crown" ? players <= 5 : true);

/** How each stage is played, by the dice: every way at least once, never the same twice in a row. */
export function gauntletModes(players: number, seed: number): Mode[] {
  const sizes = gauntletPath(players).slice(0, -1);
  const all: Mode[] = ["statues", "hot", "classic", "crown"];
  const roads: Mode[][] = [];
  const walk = (road: Mode[]) => {
    if (road.length === sizes.length) {
      roads.push(road);
      return;
    }
    for (const mode of all) {
      if (!suits(mode, sizes[road.length]) || mode === road[road.length - 1]) continue;
      // (one walk across is enough)
      if (mode === "statues" && road.includes(mode)) continue;
      walk([...road, mode]);
    }
  };
  walk([]);
  const kinds = (road: Mode[]) => new Set(road).size;
  const most = Math.max(...roads.map(kinds));
  const best = roads.filter((road) => kinds(road) === most);
  return best[Math.floor(seeded(Math.imul(seed, 7_907) + 5)() * best.length)];
}

/**
 * 复活: the first time one of the people doesn't make it through, they stay in, in the place of the last
 * computer that did (once a gauntlet; the best of them first, while there are computers to take from).
 * `order`: the stage's players, best first. Who goes on, and who took whose place.
 */
export function comebacks(order: readonly string[], through: number, computer: (owner: string) => boolean, spent: (owner: string) => boolean): { alive: string[]; back: { who: string; from: string }[] } {
  const alive = order.slice(0, through);
  const back: { who: string; from: string }[] = [];
  // (the final leaves one, whoever that is)
  if (through <= 1) return { alive, back };
  for (const owner of order.slice(through)) {
    if (computer(owner) || spent(owner)) continue;
    let at = alive.length - 1;
    while (at >= 0 && !computer(alive[at])) at--;
    if (at < 0) break;
    back.push({ who: owner, from: alive[at] });
    alive.splice(at, 1);
  }
  return { alive: [...alive, ...back.map((item) => item.who)], back };
}

/** How a stage runs: how long at the most, how many times across, how long with the crown wins (engine createMatch). */
export function stageRules(mode: Mode, players: number): { lastsMs?: number; laps?: number; goalMs?: number | null } {
  const final = gauntletCut(players) === 1;
  if (mode === "classic") return { lastsMs: 90_000 };
  if (mode === "statues") return { laps: 2, lastsMs: 150_000 };
  // (the crown: the least time with it goes out when the time is up; the final is a race to the goal)
  if (mode === "crown") return final ? {} : { goalMs: null, lastsMs: 75_000 };
  return {};
}

/** How sharp each computer is: mostly beginners, so they go out first; alone against them, one is good. */
export function gauntletLevels(people: number, seed: number): Level[] {
  const all: Level[] = people <= 1 ? [2, 1, 0, 1, 0, 1, 0] : [1, 0, 0, 1, 0, 1, 0];
  const levels = all.slice(0, Math.max(0, GAUNTLET_SEATS - people));
  const random = seeded(Math.imul(seed, 3_571) + 11);
  for (let index = levels.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [levels[index], levels[other]] = [levels[other], levels[index]];
  }
  return levels;
}

/** One of the other ways to play by itself: with fewer people than this, computers make up the number (混战 is for people). */
const ENOUGH: Record<Mode, number> = { classic: 0, hot: 5, crown: 4, statues: 6 };
export const fillLevels = (mode: Mode, people: number): Level[] => Array.from({ length: Math.max(0, ENOUGH[mode] - people) }, (_, index) => (index % 2 ? 0 : 1) as Level);
