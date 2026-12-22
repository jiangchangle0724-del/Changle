/** 国王游戏 on one phone · the hand itself, apart from any screen (tests/king.test.ts). Online it's the rooms server's (shared/engine/games/king.ts). */
import type { Mark } from "./stage/deal";

export type Hand = {
  /** what each one's slip says */
  holds: Record<string, Mark>;
  /** the slip left in the cup: the king's own number, and nobody looks */
  spare: number;
};

/** Slips for these people: one crown, a number each for the rest, one number over. Whoever has worn the crown less is likelier. */
export function dealHand(ids: string[], crowns: Record<string, number>, rand: () => number = Math.random): Hand {
  const least = Math.min(...ids.map((id) => crowns[id] ?? 0));
  const weight = ids.map((id) => 0.45 ** ((crowns[id] ?? 0) - least));
  let at = rand() * weight.reduce((a, b) => a + b, 0);
  let k = weight.findIndex((w) => (at -= w) < 0);
  if (k < 0) k = 0;
  const nums = ids.map((_, i) => i + 1);
  for (let i = nums.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [nums[i], nums[j]] = [nums[j], nums[i]];
  }
  const holds: Record<string, Mark> = {};
  ids.forEach((id, i) => (holds[id] = i === k ? "king" : nums.pop()!));
  return { holds, spare: nums.pop() ?? 1 };
}

export const kingOf = (h: Hand) => Object.keys(h.holds).find((id) => h.holds[id] === "king") ?? null;

/** Who a number belongs to: whoever holds it, or the king for the one left over. */
export function holderOf(h: Hand, n: number): string | null {
  if (n === h.spare) return kingOf(h);
  return Object.keys(h.holds).find((id) => h.holds[id] === n) ?? null;
}

/** Most of something tonight: the names at the top, and how many. */
export function most(counts: Record<string, number>): { ids: string[]; n: number } {
  const n = Math.max(0, ...Object.values(counts));
  return { n, ids: n ? Object.keys(counts).filter((id) => counts[id] === n) : [] };
}
