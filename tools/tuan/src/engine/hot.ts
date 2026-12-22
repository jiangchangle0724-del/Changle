// A shop's best sellers, for the top of its page (Shop.tsx, as a delivery app's store opens on what's
// popular): its own goods in the most orders that stand, a good's options counted as one good.
// Pure rules; the server counts the orders (src/server/store.ts storeWays).

/** How many best sellers at most, and the orders a good needs to be one. */
export const HOT_MAX = 4;
export const HOT_LEAST = 2;

/** Each good among the best sellers with its place (1 for the most orders; a tie goes to the one first on the list), every option of a good in its place; the others aren't in it. `goods` in their order on the list; `orders`: the orders that stand with each good in them. */
export function hotRanks(goods: readonly { id: string; name: string; variant: string }[], orders: ReadonlyMap<string, number>): Map<string, number> {
  const tiles = new Map<string, { ids: string[]; orders: number; at: number }>();
  goods.forEach((good, at) => {
    // (goods of one name with options are one good: Good.tsx tilesOf)
    const key = good.variant ? `name:${good.name}` : `id:${good.id}`;
    const tile = tiles.get(key) ?? { ids: [], orders: 0, at };
    tile.ids.push(good.id);
    tile.orders += orders.get(good.id) ?? 0;
    tiles.set(key, tile);
  });
  const best = [...tiles.values()]
    .filter((tile) => tile.orders >= HOT_LEAST)
    .sort((a, b) => b.orders - a.orders || a.at - b.at)
    .slice(0, HOT_MAX);
  return new Map(best.flatMap((tile, at) => tile.ids.map((id) => [id, at + 1] as const)));
}

// 已售 and 回头客 (Steve's "继续", 2026-12-04), as a shop window shows them (淘宝's 已售 1000+): how
// many orders that stand have had a good, on its tile and its row once there are SOLD_SHOWN (its own
// page says it from fewer); and a shop's share of buyers that came back, once it has REPEAT_BUYERS.

/** The orders a good is in before its tile and its row say so. */
export const SOLD_SHOWN = 10;
/** The buyers (phone numbers) a shop has before its page says how many came back; and the least share worth saying ("0% came back" says nothing good about a new shop). */
export const REPEAT_BUYERS = 10;
export const REPEAT_SHOWN = 10;

/** A count as a shop window rounds it: 87, 300+, 2000+, then 1万+ (in English 10k+). */
export function roundedCount(n: number, lang: "zh" | "en"): string {
  if (n < 100) return String(n);
  if (n < 1000) return `${Math.floor(n / 100) * 100}+`;
  if (n < 10_000) return `${Math.floor(n / 1000) * 1000}+`;
  return lang === "zh" ? `${Math.floor(n / 10_000)}万+` : `${Math.floor(n / 1000)}k+`;
}

/** 回头客: the share of a shop's buyers with two orders or more that stand, in percent (rounded), once it has enough buyers and enough of them came back; else null. */
export function repeatShare(buyers: number, again: number): number | null {
  const share = buyers >= REPEAT_BUYERS ? Math.round((again * 100) / buyers) : 0;
  return share >= REPEAT_SHOWN ? share : null;
}
