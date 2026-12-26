// What only the pages one looks around on ask and keep (home, 商家): every good, the search and what was searched for, 热门.
import type { PickupFilter } from "../engine/areas";
import { type ForYouPage, type GoodsPage, type SearchPage, type AlsoPage } from "../api";
import { ask, buyerRead, forget, newKey, read, readJson, topOpened, write } from "./api";

/** 为你推荐: goods this phone may like, from what it remembers (its orders with their last four, the shops and goods it kept). */
export const getForYou = buyerRead((input: { orders: { code: string; tail: string }[]; shops: string[]; goods: { offerId: string; itemId: string }[] }): Promise<ForYouPage> => ask("/foryou", { method: "POST", body: input }));
/** Stable argument order for buyerRead, including prefetch and Back.
 * No filters keeps the same cache key as the embedded home page. */
export function pickupArgs({ day, area, method }: PickupFilter): [] | [string] {
  const params = new URLSearchParams();
  if (day) params.set("day", day);
  if (area) params.set("area", area);
  if (method) params.set("method", method);
  const query = params.toString();
  return query ? [query] : [];
}
/** 全部商品's addresses (T129): one kind of shop's, or every one's; what home's day, area and way leave (`pickupArgs`); from the `from`th on. Written one way, so that a page is kept under one name. */
export const goodsQuery = (kind: string | null, filters = "", from = 0): string => [kind ? `kind=${kind}` : "", filters, from ? `from=${from}` : ""].filter(Boolean).join("&");
const goodsAt = new Map<string, number>();
export const getGoods = buyerRead((query: string): Promise<GoodsPage> =>
  ask<GoodsPage>(query ? `/goods?${query}` : "/goods").then((page) => {
    goodsAt.set(query, Date.now());
    return page;
  }));
/** When a page of them was read (0: not in this document). */
export const goodsRead = (query: string): number => goodsAt.get(query) ?? 0;
/** Goods found by what's typed on home, at the shops shown there. */
export const searchGoods = buyerRead((q: string, filters = ""): Promise<SearchPage> => ask(`/search?q=${encodeURIComponent(q)}${filters ? "&" + filters : ""}`));
export const searchAlso = buyerRead((q: string): Promise<AlsoPage> => ask(`/search/also?q=${encodeURIComponent(q)}`));
/** What this phone searched for on home, newest first, a few. */
const SEARCHES_MAX = 8;
export const recentSearches = (): string[] => readJson<unknown[]>("tuan.searches", []).filter((one): one is string => typeof one === "string" && one.length > 0).slice(0, SEARCHES_MAX);
export function rememberSearch(q: string): string[] {
  const kept = [q, ...recentSearches().filter((one) => one !== q)].slice(0, SEARCHES_MAX);
  write("tuan.searches", JSON.stringify(kept));
  return kept;
}
export const forgetSearches = (): void => forget("tuan.searches");
/** 热门 15 (ui/Top.tsx): this phone's own order of the row, a number made once. */
export function topSeed(): string {
  let seed = read("tuan.top.seed");
  if (!seed) write("tuan.top.seed", (seed = newKey()));
  return seed;
}
export function cameByTop(offerId: string, name: string): void {
  write("tuan.top.opened", JSON.stringify({ ...topOpened(), [`${offerId} ${name}`]: Date.now() }));
}
