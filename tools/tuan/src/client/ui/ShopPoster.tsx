// A shop as a poster to send on (the shop's card under 店铺, MyShopTab.tsx; its own goods'
// page, MyOffer.tsx), drawn by flyer.ts in the shop's own colour. Only the merchant's pages load this.
import { useEffect, useState } from "preact/hooks";
import type { ShopPage } from "../../api";
import { BASE } from "../../base";
import { getShop } from "../api";
import { vancouverDay } from "../../engine/time";
import { fullName } from "../../engine/types";
import { t, whenText } from "../i18n";
import { bookable } from "./BookCard";
import { makes } from "./CustomCard";
import type { FlyerParts } from "./flyer";
import { goodFlyer, shopFlyer, type Sold, type Whose } from "./flyers";
import { tilesOf } from "./Good";
import { flyerOf, type PosterGood, PosterView } from "./PosterView";

/** A shop's address to send on. */
export const shopLink = (slug: string) => `${location.origin}${BASE}/s/${slug}`;

/** "截单 11月21日 周五 20:00", or when one that's to open does */
export const closesWords = ({ closesAt, opensAt }: { closesAt: number; opensAt?: number | null }, now: number): string =>
  opensAt != null && now < opensAt ? t("posterOpens", { when: whenText(opensAt) }) : t("posterCloses", { when: whenText(closesAt) });

/** When a cover or a post was made. */
export const posterHeading = (shop: string, now: number) => `${t("posterMade", { day: vancouverDay(now) })} · ${shop}`;

/** A shop's picture: its goods, its group buys, or what it makes to order and what can be booked there. */
export const shopParts = (page: ShopPage): FlyerParts =>
  shopFlyer(page, shopLink(page.shop.slug), "poster", [...(page.custom ? makes(page.custom) : []), ...(page.booking ? bookable(page.booking.plan) : [])]);

/** Each good alone, its options together, as a picture of its own: the ones with a photo first. */
export function posterGoods(goods: (Sold & { id: string; left: boolean })[], whose: Omit<Whose, "link" | "from">, closesAt: number | null, offerId: string): PosterGood[] {
  return tilesOf(goods)
    .map(({ good, options }) => {
      const photo = (options ?? [good]).find((one) => one.photo)?.photo ?? null;
      const link = `${location.origin}${BASE}/t/${offerId}/${good.id}`;
      return { id: good.id, name: options ? good.name : fullName(good), photo, parts: () => goodFlyer({ ...whose, good, options, closesAt, link, from: "poster" }) };
    })
    .sort((a, b) => Number(b.photo !== null) - Number(a.photo !== null));
}

/** A shop as a picture to send on (flyers.ts), or any one of its goods. */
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
      goods={page && store ? posterGoods(store.goods.filter((good) => good.left), { shop: page.shop, stars: page.reviews.stars, points: store.points, rules: store.rules }, null, store.id) : []}
      draw={async () => flyerOf(shopParts(await asked))}
    />
  );
}
