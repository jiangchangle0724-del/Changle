// A shop as a poster to send on (the shop's card under 店铺, MyShopTab.tsx; its own goods'
// page, MyOffer.tsx), drawn by poster.ts in the shop's own colour. Only the merchant's pages load this.
import { useEffect, useState } from "preact/hooks";
import type { ShopCard, ShopPage } from "../../api";
import { BASE } from "../../base";
import { getShop } from "../api";
import { labelAt } from "../../engine/label";
import { vancouverClock, vancouverDay } from "../../engine/time";
import { fullName } from "../../engine/types";
import { dayText, t, getLang } from "../i18n";
import { BRAND_TOKENS, kindWord, money } from "./common";
import { tilesOf } from "./Good";
import type { GoodToDraw } from "./goodposter";
import type { PosterParts } from "./poster";
import { type PosterGood, PosterView } from "./PosterView";

/** A shop's address to send on. */
export const shopLink = (slug: string) => `${location.origin}${BASE}/s/${slug}`;

/** Its line, or the first sentence of its story. */
export function shopLine(shop: Pick<ShopCard, "tagline" | "about">): string {
  return shop.tagline || (/^[^。！？!?\n]*[。！？!?]?/.exec(shop.about.trim())?.[0] ?? "").trim();
}

export const posterHeading = (shop: string, now: number) => `${t("posterMade", { day: vancouverDay(now) })} · ${shop}`;

// Keep the date on the two-line name, leaving the single price line for the complete quote.
export function posterItem(name: string, item: Parameters<typeof labelAt>[0] & { photo: string | null }, now: number, from = false) {
  const { price, per, until } = labelAt(item, now, getLang());
  const end = until === null ? "" : t("posterSaleEnd", { end: vancouverClock(until).slice(5) });
  const m = money(price).replace(/\.00$/, "");
  return { name: end ? `${end} · ${name}` : name, price: from ? t("priceFrom", { m, unit: per }) : `${m} / ${per}`, photo: item.photo };
}

export function shopParts(page: ShopPage): PosterParts {
  const now = Date.now();
  const { shop } = page;
  const accent = getComputedStyle(document.documentElement).getPropertyValue(BRAND_TOKENS[shop.look.color] ?? BRAND_TOKENS.amber).trim();
  // (a good with options is one tile: its lowest price, "起" where they differ)
  const goods = tilesOf((page.store?.goods ?? []).filter((good) => good.left))
    .map(({ good, options }) => {
      const all = options ?? [good];
      const prices = all.map((one) => labelAt(one, now, getLang()).price);
      const low = Math.min(...prices);
      const cheapest = all[prices.indexOf(low)];
      return posterItem(good.name, { ...cheapest, photo: all.find((one) => one.photo)?.photo ?? null }, now, prices.some((price) => price !== low));
    })
    .sort((a, b) => Number(b.photo !== null) - Number(a.photo !== null));
  const buys = page.offers.filter((offer) => offer.state === "open");
  const items = goods.length
    ? goods
    : buys.map((offer) => ({ name: offer.title, price: t("posterCloses", { when: dayText(offer.closesAt) }), photo: offer.photo }));
  const line = shopLine(shop);
  return {
    shop: posterHeading(kindWord(shop.kind), now),
    title: shop.name,
    closes: line || (page.store ? t("storeOpen") : ""),
    story: shop.about.trim().slice(shop.tagline ? 0 : line.length).trim(),
    items,
    more: (n) => t("posterMore", { n }),
    link: shopLink(shop.slug),
    scan: t("posterScanShop"),
    brand: t("posterBrand"),
    cover: shop.look.cover,
    logo: shop.look.logo,
    accent,
    tiles: true,
  };
}

/** Each good alone, its options together, as a picture of its own (goodposter.ts): the ones with a photo first. */
export function posterGoods<T extends PosterSold>(goods: T[], of: Omit<GoodToDraw, "good" | "options" | "link" | "from">, offerId: string): PosterGood[] {
  return tilesOf(goods)
    .map(({ good, options }) => {
      const photo = (options ?? [good]).find((one) => one.photo)?.photo ?? null;
      const link = `${location.origin}${BASE}/t/${offerId}/${good.id}`;
      return { id: good.id, name: options ? good.name : fullName(good), photo, draw: async () => (await import("./goodposter")).drawGood({ ...of, good, options, link, from: "poster" }) };
    })
    .sort((a, b) => Number(b.photo !== null) - Number(a.photo !== null));
}
type PosterSold = GoodToDraw["good"] & { id: string; left: boolean };

/** A shop as a poster to send on, in its own colour: its cover and logo, its kind, name and line, a
    few of its own goods (the ones with a picture first) or else its group buys taking orders, and a
    code to scan to its page; or any one of its goods. */
export function ShopPoster({ slug, name, onClose }: { slug: string; name: string; onClose: () => void }) {
  const [asked] = useState(() => getShop(slug));
  const [page, setPage] = useState<ShopPage | null>(null);
  useEffect(() => void asked.then(setPage, () => undefined), [asked]);
  const store = page?.store;
  return (
    <PosterView
      name={name}
      color={page?.shop.look.color}
      onClose={onClose}
      goods={page && store ? posterGoods(store.goods.filter((good) => good.left), { shop: page.shop, stars: page.reviews.stars, closesAt: null, points: store.points, rules: store.rules }, store.id) : []}
      draw={async () => (await import("./poster")).drawPoster(shopParts(await asked))}
    />
  );
}
