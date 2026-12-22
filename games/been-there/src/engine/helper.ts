// What a player can be helped with: which way to raise the money for a debt, and where the next building
// goes. Pure looks at the state (a plan is tried on a copy); the player still decides. (The computer teams
// have ways of their own, bots.ts.)
import { GROUP_SPACES, groupAt } from "./board";
import { GROUPS } from "./data";
import { buildCost, canBuild, canBuildFree, canGive, canMortgage, canSell, houseCostAt, mortgage, ownsSet, priceOf, sell } from "./rules";
import type { GameState } from "./state";

export interface RaiseOp {
  k: "sell" | "mortgage";
  at: number;
}
export interface RaisePlan {
  /** What to do, in order. */
  ops: RaiseOp[];
  /** The team's cash once it's done. */
  cash: number;
  /** Whether that covers what's owed. */
  enough: boolean;
}

/** A deed that belongs to a full set of the team's: the last to go. */
const inSet = (s: GameState, p: number, at: number) => {
  const g = groupAt(at);
  return g !== null && ownsSet(s, p, g);
};

/**
 * The gentlest way for team `p` to have `need` in cash: first it mortgages what isn't part of a full set
 * (cheap to get back: 10% on top), one that covers what's missing by itself if there is one, the smallest
 * such; then it sells buildings, the cheapest first (half their price is lost); its full sets' deeds last.
 */
export function raisePlan(state: GameState, p: number, need: number): RaisePlan {
  const s: GameState = JSON.parse(JSON.stringify(state));
  const ops: RaiseOp[] = [];
  const cash = () => s.ps[p].cash;
  const spaces = s.deeds.map((_, at) => at);
  const pledge = (from: number[]) => {
    while (cash() < need) {
      const can = from.filter((at) => canMortgage(s, p, at)).sort((a, b) => priceOf(s, a) - priceOf(s, b));
      if (!can.length) return;
      const at = can.find((x) => cash() + priceOf(s, x) / 2 >= need) ?? can[can.length - 1];
      mortgage(s, p, at);
      ops.push({ k: "mortgage", at });
    }
  };
  pledge(spaces.filter((at) => s.deeds[at] && !inSet(s, p, at)));
  while (cash() < need) {
    const can = spaces.filter((at) => canSell(s, p, at)).sort((a, b) => houseCostAt(s, a) - houseCostAt(s, b) || s.deeds[b]!.houses - s.deeds[a]!.houses);
    if (!can.length) break;
    sell(s, p, can[0]);
    ops.push({ k: "sell", at: can[0] });
  }
  pledge(spaces);
  return { ops, cash: cash(), enough: cash() >= need };
}

/** Where the next building of a set goes: the city with the fewest, the dearest of those. Null: nowhere. */
export function nextBuild(s: GameState, p: number, group: number): number | null {
  const can = GROUP_SPACES[group].filter((at) => canBuild(s, p, at));
  can.sort((a, b) => s.deeds[a]!.houses - s.deeds[b]!.houses || priceOf(s, b) - priceOf(s, a));
  return can[0] ?? null;
}

/** Why nothing can be built in a full set just now: its cities all have hotels, one of them is mortgaged,
 * the world has closed it, or the team is short of money (by how much). Null: it can be, or it isn't a set. */
export function whyNoBuild(s: GameState, p: number, group: number): { why: "full" | "mort" | "closed" } | { why: "cash"; short: number } | null {
  if (!ownsSet(s, p, group) || nextBuild(s, p, group) !== null) return null;
  const mine = GROUP_SPACES[group].filter((at) => s.deeds[at]!.owner === p);
  if (mine.some((at) => s.deeds[at]!.mort)) return { why: "mort" };
  if (mine.every((at) => s.deeds[at]!.houses >= 5)) return { why: "full" };
  const next = mine.filter((at) => canBuildFree(s, p, at));
  if (!next.length) return { why: "closed" };
  return { why: "cash", short: Math.min(...next.map((at) => buildCost(s, at))) - s.ps[p].cash };
}

/** The cities team `p` is one short of a full set for, that another team has and could hand over (nothing
 * is built in its part of the set): the ones worth asking for, the dearest set first. */
export function oneShort(s: GameState, p: number): { at: number; owner: number; group: number }[] {
  return GROUPS.flatMap(({ id }) => {
    const spaces = GROUP_SPACES[id];
    const missing = spaces.filter((at) => s.deeds[at]!.owner !== p);
    if (missing.length !== 1 || ownsSet(s, p, id)) return [];
    const at = missing[0];
    const owner = s.deeds[at]!.owner;
    return owner >= 0 && !s.ps[owner].out && canGive(s, owner, { cash: 0, deeds: [at], cards: [] }) ? [{ at, owner, group: id }] : [];
  }).reverse();
}
