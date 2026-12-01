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
