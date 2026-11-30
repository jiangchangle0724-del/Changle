// A shop as a poster to send on (the shop's card on the merchant's home, My.tsx; its own goods'
// page, MyOffer.tsx), drawn by poster.ts in the shop's own colour. Only the merchant's pages load this.
import { BASE } from "../../base";
import { getShop } from "../api";
import { dayText, t, unitName } from "../i18n";
import { BRAND_TOKENS, kindWord, money, priceText } from "./common";
import { tilesOf } from "./Good";
import { PosterView } from "./PosterView";

/** A shop's address to send on. */
export const shopLink = (slug: string) => `${location.origin}${BASE}/s/${slug}`;

/** A shop as a poster to send on, in its own colour: its cover and logo, its kind, name and line, a
    few of its own goods (the ones with a picture first) or else its group buys taking orders, and a
    code to scan to its page. */
export function ShopPoster({ slug, name, onClose }: { slug: string; name: string; onClose: () => void }) {
  return (
    <PosterView
      name={name}
      onClose={onClose}
      draw={async () => {
        const [{ drawPoster }, page] = await Promise.all([import("./poster"), getShop(slug)]);
        const { shop } = page;
        const accent = getComputedStyle(document.documentElement).getPropertyValue(BRAND_TOKENS[shop.look.color] ?? BRAND_TOKENS.amber).trim();
        // (a good with options is one tile: its lowest price, "起" where they differ)
        const goods = tilesOf((page.store?.goods ?? []).filter((good) => good.left))
          .map(({ good, options }) => {
            const all = options ?? [good];
            const low = Math.min(...all.map((one) => one.price));
            return { name: good.name, price: all.some((one) => one.price !== low) ? t("priceFrom", { m: money(low), unit: unitName(good.unit) }) : priceText(low, good.unit), photo: all.find((one) => one.photo)?.photo ?? null };
          })
          .sort((a, b) => Number(b.photo !== null) - Number(a.photo !== null));
        const buys = page.offers.filter((offer) => offer.state === "open");
        const items = goods.length
          ? goods
          : buys.map((offer) => ({ name: offer.title, price: t("posterCloses", { when: dayText(offer.closesAt) }), photo: offer.photo }));
        // its line; or the first thing it says about itself, to the end of a sentence (and the rest, where there's room)
        const about = shop.about.trim();
        const first = shop.tagline ? "" : (/^[^。！？!?\n]*[。！？!?]?/.exec(about)?.[0] ?? "").trim();
        return drawPoster({
          shop: kindWord(shop.kind),
          title: shop.name,
          closes: shop.tagline || first || (page.store ? t("storeOpen") : ""),
          story: about.slice(first.length).trim(),
          items,
          more: (n) => t("posterMore", { n }),
          link: shopLink(slug),
          scan: t("posterScanShop"),
          brand: t("posterBrand"),
          cover: shop.look.cover,
          logo: shop.look.logo,
          accent,
          tiles: true,
        });
      }}
    />
  );
}
