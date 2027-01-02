// Two bits of fortune, each a switch in the lobby's 更多规则 that is on unless the host turns it off.
//
// 休息室奖池 · The lounge's pot: what the teams pay the bank in taxes, fines and cards isn't the bank's for good.
// It lies at the Transit Lounge, with $100 of the bank's own, and whoever comes there takes the lot.
//
// 拿错行李 · The wrong suitcase: every team that comes to an airport (a route space) ends up at the baggage
// claim, where twelve suitcases go round that all belong to the rival with the most cash. It opens one after
// another till three of a kind are out: three pairs of socks, three cameras or three diamonds, and the rival
// pays what those are worth. (The mix is such that it's the socks a little more than half the time and the
// diamonds one time in nine: 57, 31 and 12 in a hundred.) Which case holds what is settled as the cases come
// out, and never leaves the server till a case is opened.
import type { Text } from "./data";
import { random } from "./rng";
import { activePlayers } from "./rules";
import type { GameState } from "./state";

const t = (zh: string, en: string): Text => ({ zh, en });

/** The bank's own share of the pot: there from the start, and again each time it's been taken. */
export const POT_SEED = 100;
/** With that money coming back there's more of it about: a game to the target goes so much further, and is then
 * as long as it was without (1,200 games of computers a table: 20 rounds for four teams, 30 for two). */
export const POT_TARGET = 500;

/** What lies at the Transit Lounge now ($0 with the rule off). */
export const potOf = (s: GameState): number => (s.cfg.pot ? POT_SEED + (s.pot ?? 0) : 0);

export type BagId = "socks" | "camera" | "gem";
export interface BagKind {
  id: BagId;
  name: Text;
  /** Three of them, as they're called out. */
  three: Text;
  /** How many of the twelve hold one. */
  n: number;
  /** What three of them take from the rival. */
  take: number;
}
/** Smallest first. A case's `kind` is its place in this list. */
export const BAG_KINDS: readonly BagKind[] = [
  { id: "socks", name: t("袜子", "socks"), three: t("三双袜子", "Three pairs of socks"), n: 5, take: 40 },
  { id: "camera", name: t("相机", "cameras"), three: t("三台相机", "Three cameras"), n: 4, take: 100 },
  { id: "gem", name: t("钻石", "diamonds"), three: t("三颗钻石", "Three diamonds"), n: 3, take: 250 },
];
/** So many alike and it's over. */
export const BAG_MATCH = 3;
export const BAGS = BAG_KINDS.reduce((n, k) => n + k.n, 0);

/** Twelve cases, shuffled: what each holds. */
export function packBags(s: GameState): number[] {
  const bags = BAG_KINDS.flatMap((k, kind) => Array.from({ length: k.n }, () => kind));
  for (let i = bags.length - 1; i > 0; i--) {
    const j = Math.floor(random(s) * (i + 1));
    [bags[i], bags[j]] = [bags[j], bags[i]];
  }
  return bags;
}

/** Whose suitcases they are when `p` comes to an airport: the rival with the most cash (the next round the
 * table, when two have as much), or null when nobody has enough to lose. */
export function bagsOf(s: GameState, p: number): number | null {
  const n = s.ps.length;
  let best: number | null = null;
  for (let i = 1; i < n; i++) {
    const q = (p + i) % n;
    if (s.ps[q].out || s.ps[q].cash < BAG_KINDS[0].take) continue;
    if (best === null || s.ps[q].cash > s.ps[best].cash) best = q;
  }
  return activePlayers(s).length > 1 ? best : null;
}

/** How many of each kind are out. */
export const bagsOut = (bags: readonly number[], open: readonly number[]): number[] => BAG_KINDS.map((_, k) => open.filter((i) => bags[i] === k).length);
