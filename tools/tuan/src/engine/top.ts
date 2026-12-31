// 热门 15 (Steve, 2026-12-21; the free version, 2026-12-22): what stands at the front of 为你推荐, home's first row (one row
// since 2026-12-23, src/engine/foryou.ts homeRow). Three goods by what was really sold: what the most different people
// bought in the last thirty days, the shop's own people not counted. And twelve that merchants put there themselves, a
// day at a time (推上首页), each marked 推广 (promoted) and never given a place: a paid place that said "No. 5" would be a
// lie. Free for now (`COSTS`: what a place is to cost once the site takes money for one).
// Pure rules: the server keeps them (src/server/top.ts), and the merchant's page says them (src/client/ui/MyTop.tsx).
import { dayAfter } from "./time";

/** The best sellers: how many, the fewest buyers one has, and how far back they're counted. */
export const BEST = 3;
export const BEST_LEAST = 3;
export const BEST_DAYS = 30;
/** The promoted: how many places a day has, and how many of those wait for members until the day itself. */
export const SPOTS = 12;
export const KEPT_SPOTS = 3;
/** The days that can be picked: today and the thirteen after it. */
export const AHEAD = 14;
/** One shop's goods on one day, so one shop never fills the row. */
export const EACH_SHOP = 2;
/**
 * Where a merchant puts a good forward: at the front of home's first row, or (Steve, 2026-12-25) under other shops' goods that
 * it's like (类似商品, src/engine/near.ts). Any number of shops may be in the second: theirs take turns. `EACH_DAY`: one
 * shop's goods on one day.
 */
export const PLACES = ["home", "near"] as const;
export type AdPlace = (typeof PLACES)[number];
export const EACH_DAY: Record<AdPlace, number> = { home: EACH_SHOP, near: 3 };
/** What one good's place is to cost, in cents, once the site earns enough to charge (home's: Steve, 2026-12-21; the other's, 2026-12-30). Nobody is charged yet: a merchant is told what's coming (MyTop.tsx), and is to be told again before it starts. */
export const COSTS: Record<AdPlace, { day: number; week: number; month: number }> = {
  home: { day: 499, week: 2899, month: 9900 },
  near: { day: 199, week: 1199, month: 3900 },
};
/** The kept places one member may take in a calendar month. */
export const MEMBER_DAYS = 3;

/** The places of a day that are taken, by kind. */
export interface Taken {
  free: number;
  member: number;
}
export type Spot = "free" | "member";

/** The place somebody gets on a day, or null: there's none for them. On the day itself what's left is anybody's. `memberLeft`: the kept places they may still take this month (0: not a member). */
export function spotOn({ free, member }: Taken, today: boolean, memberLeft: number): Spot | null {
  if (today) return free + member < SPOTS ? "free" : null;
  if (free < SPOTS - KEPT_SPOTS) return "free";
  return member < KEPT_SPOTS && memberLeft > 0 ? "member" : null;
}

/** The days there are to pick from, today first. */
export const topDays = (today: string): string[] => Array.from({ length: AHEAD }, (_, n) => dayAfter(today, n));

/** Whether days picked are days there are, each once. */
export function pickedDays(input: unknown, today: string): string[] | null {
  if (!Array.isArray(input) || !input.length || input.length > AHEAD) return null;
  const days = topDays(today);
  const picked = [...new Set(input)];
  return picked.length === input.length && picked.every((day): day is string => typeof day === "string" && days.includes(day)) ? picked.sort() : null;
}

/**
 * The promoted ones in an order of this phone's own, a new one each day (`seed`: the day and the phone): nobody pays, or
 * waits, for a place in the row, and nobody is always last.
 */
export function shuffled<T>(list: readonly T[], seed: string): T[] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  const next = () => {
    h = (h + 0x6d2b79f5) | 0;
    let x = Math.imul(h ^ (h >>> 15), 1 | h);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 2 ** 32;
  };
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
