// A good's tile with its + (T130): into the cart from where it stands, without opening it, as on Weee! or Taobao. Its picture
// flies to 购物车 among the app's places, which counts it, and − 1 + stands where the + was. Each list (a shop's own goods, a
// group buy) has a cart of its own, as on its page: what's added here is there too. One that needs choosing first (options,
// by the pound) asks in place (choose.tsx).
import { useLayoutEffect, useState } from "preact/hooks";
import type { ShopGood } from "../../api";
import { hearCarts, photoUrl, savedCart, saveCart } from "../api";
import { track } from "../track";
import { CartGood } from "./choose";
import { flyToCart } from "./fly";

type Tile = Parameters<typeof CartGood>[0];
/** `slug`: its shop; `onAdd`: what putting it in does besides (its first one). */
export function QuickGood({ slug, onAdd, ...tile }: Omit<Tile, "qtyOf" | "onSet" | "onMore" | "onLess"> & { slug: string; onAdd?: () => void }) {
  const { good, offerId } = tile;
  const [cart, setCart] = useState(() => savedCart(offerId));
  // (from the moment it's drawn: a quick tap on + comes before an effect would)
  useLayoutEffect(() => hearCarts((whose) => (whose === null || whose === offerId) && setCart(savedCart(offerId))), [offerId]);
  const qtyOf = (one: ShopGood): number => cart[one.id] ?? 0;
  const put = (one: ShopGood, qty: number, from: Element | null) => {
    // (as it stands on this phone, whatever else has changed it since this was drawn)
    const next = savedCart(offerId);
    const had = next[one.id] ?? 0;
    if (qty > 0) next[one.id] = qty;
    else delete next[one.id];
    saveCart(offerId, next);
    if (qty <= had) return;
    track({ kind: "add", page: "home", shop: slug, offer: offerId, item: one.id });
    if (!had) onAdd?.();
    if (from) flyToCart(from, one.photo ? photoUrl(one.photo, true) : null);
  };
  return (
    <CartGood
      {...tile}
      qtyOf={qtyOf}
      onSet={put}
      onMore={(from) => {
        const qty = Math.max(good.least, qtyOf(good) + good.step);
        if (qty <= good.most) put(good, qty, from);
      }}
      onLess={() => {
        const qty = qtyOf(good) - good.step;
        put(good, qty < good.least ? 0 : qty, null);
      }}
    />
  );
}
