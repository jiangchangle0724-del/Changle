// 为你推荐 on home (Steve's "继续", 2026-12-04): goods taking orders now at the shops a phone kept or
// bought from, the likeliest first. Pure rules; the server finds the goods (src/server/store.ts
// forYouGoods) and the phone says what it remembers (its orders, with their last four; the shops and
// goods it kept). Nothing is kept about the phone.

import type { ForYouWhy } from "../api";

/** Goods it's said of, in tiles (a good's options are one), and the most of one shop's. */
export const FOR_YOU_TILES = 12;
export const FOR_YOU_EACH = 4;
/** Goods put up this lately are new. */
export const NEW_FOR = 14 * 24 * 3_600_000;

/** How likely each why is: the lower, the sooner. */
const RANK: Record<ForYouWhy, number> = { again: 0, kept: 1, sale: 2, new: 3, keptShop: 4, boughtShop: 5 };

/** A good's name without the option an order line adds after " · ". */
export const baseName = (line: string): string => line.split(" · ")[0].trim();

/** What the phone remembers, as the server read it: per shop, the names it bought and kept, and whether it kept the shop. */
export interface Remembered {
  bought: Map<string, Set<string>>;
  kept: Map<string, Set<string>>;
  keptGoods: Set<string>;
  keptShops: Set<string>;
}

export interface Candidate {
  offerId: string;
  id: string;
  name: string;
  shopId: string;
  onSale: boolean;
  addedAt: number;
  /** among equals: one with a picture first, then the one most of which went */
  pictured?: boolean;
  sold: number;
}

/** Why this good, for this phone (null: not at a shop it knows). */
export function whyOf(good: Candidate, phone: Remembered, now: number): ForYouWhy | null {
  const name = baseName(good.name);
  if (phone.bought.get(good.shopId)?.has(name)) return "again";
  if (phone.keptGoods.has(`${good.offerId}:${good.id}`) || phone.kept.get(good.shopId)?.has(name)) return "kept";
  const known = phone.keptShops.has(good.shopId) || phone.bought.has(good.shopId) || phone.kept.has(good.shopId);
  if (!known) return null;
  if (good.onSale) return "sale";
  if (now - good.addedAt < NEW_FOR) return "new";
  return phone.keptShops.has(good.shopId) || phone.kept.has(good.shopId) ? "keptShop" : "boughtShop";
}

/**
 * The goods to say, in order: the likeliest why first, then one with a picture, then the most gone; one shop's at most a
 * few, a name once a shop (a good in two of its group buys is one), its options together; so many
 * tiles at most. Each comes back with its why.
 */
export function forYouOrder<T extends Candidate>(goods: readonly T[], phone: Remembered, now: number, tiles = FOR_YOU_TILES, each = FOR_YOU_EACH): (T & { why: ForYouWhy })[] {
  const told = goods.flatMap((good) => {
    const why = whyOf(good, phone, now);
    return why ? [{ ...good, why }] : [];
  });
  // (a good's tile goes as its likeliest option does)
  const best = new Map<string, number>();
  for (const good of told) {
    const tile = `${good.shopId}\n${baseName(good.name)}`;
    best.set(tile, Math.min(best.get(tile) ?? Infinity, RANK[good.why]));
  }
  const ranked = [...told].sort((a, b) => (best.get(`${a.shopId}\n${baseName(a.name)}`) ?? 9) - (best.get(`${b.shopId}\n${baseName(b.name)}`) ?? 9) || Number(!!b.pictured) - Number(!!a.pictured) || b.sold - a.sold);
  const names = new Map<string, Map<string, string>>();
  const out: (T & { why: ForYouWhy })[] = [];
  let count = 0;
  for (const good of ranked) {
    const shop = names.get(good.shopId) ?? new Map<string, string>();
    names.set(good.shopId, shop);
    const name = baseName(good.name);
    const offer = shop.get(name);
    if (offer !== undefined) {
      // (an option of a tile already in: with it; the same good in another group buy: not again)
      if (offer === good.offerId) out.push(good);
      continue;
    }
    if (shop.size >= each || count >= tiles) continue;
    shop.set(name, good.offerId);
    count += 1;
    out.push(good);
  }
  // (options next to their tile's first, as home shows them)
  const order = new Map<string, number>();
  out.forEach((good, at) => {
    const tile = `${good.offerId}\n${good.name}`;
    if (!order.has(tile)) order.set(tile, at);
  });
  return out.sort((a, b) => (order.get(`${a.offerId}\n${a.name}`) ?? 0) - (order.get(`${b.offerId}\n${b.name}`) ?? 0));
}

// ---------- the row on home, for everybody (T113) ----------

interface Shown {
  offerId: string;
  id: string;
  name: string;
  shop: { slug: string };
}
/** (a good's options are one tile; the same good in another of its shop's group buys is said once) */
const tileOf = (good: Shown): string => `${good.offerId}\n${good.name}`;
const goodOf = (good: Shown): string => `${good.shop.slug}\n${good.name}`;

/** However many stand at its front, so many tiles at least follow them. */
export const FOR_YOU_AFTER = 6;
/**
 * 为你推荐 stands first on home, whether a phone remembers anything or not (Steve, 2026-12-22: it's where a shop puts its
 * goods forward). At its `front`, in the order given, what sold best and what merchants put there today (src/engine/top.ts);
 * then what this phone may like (`picks`); then goods of the shops there, in the shops' own order, one of each shop's in
 * turn, 示例店 (`demo`) after the real ones; so many tiles in all, a good's options with it, and some of the phone's own
 * whatever stands before them. What's in 限时特价 (`apart`, "offerId:id") is said there, and at the front, not between.
 */
export function homeRow<F extends Shown, P extends Shown, G extends Shown>(front: readonly F[], picks: readonly P[], goods: readonly G[], demo: ReadonlySet<string>, apart: ReadonlySet<string>, tiles = FOR_YOU_TILES): (F | P | G)[] {
  const out: (F | P | G)[] = [];
  const had = new Set<string>();
  let room = Infinity;
  const put = (list: readonly (F | P | G)[]) => {
    const good = goodOf(list[0]);
    if (had.has(good) || had.size >= room) return;
    had.add(good);
    out.push(...list);
  };
  const tilesIn = <T extends Shown>(list: readonly T[], without: ReadonlySet<string> = apart): T[][] => {
    const by = new Map<string, T[]>();
    for (const good of list) if (!without.has(`${good.offerId}:${good.id}`)) by.set(tileOf(good), [...(by.get(tileOf(good)) ?? []), good]);
    return [...by.values()];
  };
  tilesIn(front, new Set()).forEach(put);
  room = had.size ? Math.max(tiles, had.size + FOR_YOU_AFTER) : tiles;
  tilesIn(picks).forEach(put);
  const shops = new Map<string, G[][]>();
  for (const tile of tilesIn(goods)) shops.set(tile[0].shop.slug, [...(shops.get(tile[0].shop.slug) ?? []), tile]);
  const [real, shown] = [[...shops].filter(([slug]) => !demo.has(slug)), [...shops].filter(([slug]) => demo.has(slug))];
  for (const group of [real, shown]) for (let at = 0; group.some(([, list]) => at < list.length); at++) for (const [, list] of group) if (list[at]) put(list[at]);
  return out;
}

/**
 * Searching (T129): a good that's in its shop's own list and in a group buy of its too is found once, as the shop's own,
 * which can be had any day. The group buy's is told as well where it costs less, comes in another size, or the shop's own
 * is gone.
 */
export function onceAShop<G extends Shown & { store: boolean; left: boolean; price: number; unit: string; pack?: string }>(goods: readonly G[]): G[] {
  const sold = (good: G): string => `${goodOf(good)}\n${good.unit}\n${good.pack ?? ""}`;
  const own = new Map<string, number>();
  for (const good of goods) if (good.store && good.left) own.set(sold(good), Math.min(own.get(sold(good)) ?? Infinity, good.price));
  // (a group buy's options stay together, as one tile)
  const told = new Set(goods.filter((good) => !good.store).filter((good) => !own.has(sold(good)) || (good.left && good.price < own.get(sold(good))!)).map(tileOf));
  return goods.filter((good) => good.store || told.has(tileOf(good)));
}
