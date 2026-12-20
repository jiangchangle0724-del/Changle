import type { HomeOffer, HomePage, HomeShop } from "../api";
import type { ShopKind } from "./types";
import { citiesOf, XHS_BODY_MAX, XHS_TAGS, XHS_TITLE_MAX, xhsText, type CityId } from "./xhs";

export const WEEKLY_MAX = 8;
export const WEEKLY_PER_SHOP = 2;
export const WEEKLY_DAYS = 7;

export function weeklyPicks(home: HomePage, now: number): { buys: HomeOffer[]; shops: HomeShop[] } {
  const week = WEEKLY_DAYS * 86_400_000;
  const offers = home.offers
    .filter(({ closesAt, opensAt, demo }) => !demo && closesAt > now && (opensAt === null || (opensAt > now && opensAt <= now + week)))
    .sort((a, b) => {
      if (a.opensAt === null) return b.opensAt === null ? a.closesAt - b.closesAt : -1;
      return b.opensAt === null ? 1 : a.opensAt - b.opensAt;
    });

  const buys: HomeOffer[] = [];
  const counts = new Map<string, number>();
  for (const offer of offers) {
    const count = counts.get(offer.shop.slug) ?? 0;
    if (count >= WEEKLY_PER_SHOP) continue;
    counts.set(offer.shop.slug, count + 1);
    buys.push(offer);
    if (buys.length === WEEKLY_MAX) break;
  }
  const shops = home.shops
    .filter(({ slug, since, demo }) => !demo && !counts.has(slug) && since <= now && since >= now - week)
    .sort((a, b) => b.since - a.since)
    .slice(0, WEEKLY_MAX - buys.length);
  return { buys, shops };
}

export interface WeeklyInput {
  from: string;
  to: string;
  buys: { shop: string; title: string; when: string; places: string[] }[];
  shops: string[];
  /** One entry per shop, even when different shops have the same display name. */
  kinds: ShopKind[];
}

export interface WeeklyWords {
  title(shops: number, buys: number): string;
  short: string;
  intro: string;
  buyLine(shop: string, title: string, when: string, places: string): string;
  newShops(list: string): string;
  find: string;
  and: string;
  city: Record<CityId, string>;
  tags: { always: string[]; kind: Record<ShopKind, string[]> };
}

function tagsOf(kinds: ShopKind[], cities: string[], { kind, always }: WeeklyWords["tags"]): string {
  const topics = [...new Set(kinds)].flatMap((k) => kind[k].slice(0, 1));
  const tags = () => [...new Set([...topics, ...cities, ...always].map((s) => s.replace(/\s+/g, "")).filter(Boolean))];
  // Cities and even kinds can overlap the permanent tags. Count only distinct words.
  while (cities.length && tags().length > XHS_TAGS) cities.pop();
  while (topics.length && tags().length > XHS_TAGS) topics.pop();
  return tags().slice(0, XHS_TAGS).map((tag) => "#" + tag).join(" ");
}

export function weeklyPost(input: WeeklyInput, words: WeeklyWords): { title: string; body: string } {
  const title = words.title(input.kinds.length, input.buys.length);

  const cities = new Set<string>();
  const lines = input.buys.map((buy) => {
    const places = citiesOf(buy.places).map((id) => words.city[id]);
    for (const city of places) cities.add(city);
    return words.buyLine(xhsText(buy.shop), xhsText(buy.title), buy.when, places.join(words.and));
  });
  const names = input.shops.map(xhsText).filter(Boolean).map((name) => words.and === "、" ? `「${name}」` : name);
  const news = names.length ? words.newShops(names.join(words.and)) : "";
  const tags = tagsOf(input.kinds, [...cities], words.tags);
  const body = () => [lines.length ? words.intro : "", ...lines, news, words.find, tags].filter(Boolean).join("\n\n");
  while (lines.length && [...body()].length > XHS_BODY_MAX) lines.pop();
  return { title: [...title].length > XHS_TITLE_MAX ? words.short : title, body: body() };
}
