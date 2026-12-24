// A good's tile with its + (T130): into the cart from where it stands, without opening it, as on Weee! or Taobao. Its picture
// flies to 购物车 among the app's places, which counts it, and − 1 + stands where the + was. Each list (a shop's own goods, a
// group buy) has a cart of its own, as on its page: what's added here is there too. One that needs choosing first (options,
// by the pound) opens its page instead.
import { useEffect, useState } from "preact/hooks";
import { hearCarts, photoUrl, savedCart, saveCart } from "../api";
import { track } from "../track";
import { flyToCart } from "./fly";
import { TimedGood } from "./Ways";

type Tile = Parameters<typeof TimedGood>[0];
/** `slug`: its shop; `onAdd`: what putting it in does besides (its first one). */
export function QuickGood({ slug, onAdd, ...tile }: Omit<Tile, "qty" | "onMore" | "onLess"> & { slug: string; onAdd?: () => void }) {
  const { good, options, offerId } = tile;
  const [cart, setCart] = useState(() => savedCart(offerId));
  useEffect(() => hearCarts((whose) => (whose === null || whose === offerId) && setCart(savedCart(offerId))), [offerId]);
  const had = cart[good.id] ?? 0;
  const put = (qty: number) => {
    // (as it stands on this phone, whatever else has changed it since this was drawn)
    const next = savedCart(offerId);
    if (qty > 0) next[good.id] = qty;
    else delete next[good.id];
    saveCart(offerId, next);
  };
  return (
    <TimedGood
      {...tile}
      qty={(options ?? [good]).reduce((sum, one) => sum + (cart[one.id] ?? 0), 0)}
      onMore={(from) => {
        const qty = Math.max(good.least, had + good.step);
        if (qty > good.most) return;
        put(qty);
        track({ kind: "add", page: "home", shop: slug, offer: offerId, item: good.id });
        if (!had) onAdd?.();
        if (from) flyToCart(from, good.photo ? photoUrl(good.photo, true) : null);
      }}
      onLess={() => put(had - good.step < good.least ? 0 : had - good.step)}
    />
  );
}
