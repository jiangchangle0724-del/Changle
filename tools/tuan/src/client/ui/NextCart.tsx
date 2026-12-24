// 一家接一家 (T131): goods of several shops in the cart make an order each, each paid to its shop. So right after one is
// placed its page says who is left, with the way straight to the next one's checkout, where what was typed is there already;
// and which orders were placed just before it, as each of them is to be paid.
import { useEffect, useState } from "preact/hooks";
import type { OfferPage } from "../../api";
import { BASE } from "../../base";
import { priceCart } from "../../engine/order";
import { allCarts, type Cart, getOffer, myOrders, photoUrl } from "../api";
import { orderGoing } from "../going";
import { t } from "../i18n";
import { brandStyle, IconNext, initial, money } from "./common";

/** The carts looked at, at most: nobody buys from more shops at a time. */
const LOOKED = 6;
/** A cart that can be ordered this moment: whose it is, and what it comes to. */
interface Ready {
  offerId: string;
  name: string;
  total: number;
  estimate: boolean;
}
function ready({ offerId, cart }: { offerId: string; cart: Cart }, page: OfferPage | null): Ready[] {
  if (page?.offer.state !== "open") return [];
  const { pieces, total, estimate } = priceCart(page.items, cart, page.deals);
  return pieces ? [{ offerId, name: page.shop.name, total, estimate }] : [];
}

/** What's still in the cart to order, once an order is `placed`. */
export function useLeft(placed: boolean): Ready[] {
  const [carts] = useState(() => (placed ? allCarts().slice(0, LOOKED) : []));
  // (as the cart showed them, at once; then as they are now)
  const [left, setLeft] = useState(() => carts.flatMap((one) => ready(one, getOffer.kept(one.offerId))));
  useEffect(() => {
    if (!carts.length) return;
    let current = true;
    void Promise.all(carts.map((one) => getOffer(one.offerId).then((page) => ready(one, page), () => []))).then((all) => current && setLeft(all.flat()));
    return () => {
      current = false;
    };
  }, []);
  return left;
}

/** The next one, at the foot of the page of an order just placed. */
export function NextCart({ left }: { left: Ready[] }) {
  const [next] = left;
  return (
    <div class="dock dock-ink">
      <a class="dock-cart" href={`${BASE}/cart`}>
        <span class="dock-count">{t("nextLeft", { n: left.length })}</span>
        <span class="next-shop">
          <strong>{next.name}</strong>
          <span>{`${next.estimate ? `${t("estimate")} ` : ""}${money(next.total)}`}</span>
        </span>
      </a>
      <a class="btn btn-primary" href={`${BASE}/t/${next.offerId}?go=checkout`}>
        {t("nextGo")}
      </a>
    </div>
  );
}

/** Orders placed this lately were placed in one go. */
const ONE_GO = 60 * 60_000;
/** The orders placed just before this one, the latest first: to look at again, and pay. */
export function JustBefore({ code, now }: { code: string; now: number }) {
  const [before] = useState(() => myOrders().flatMap(({ code: each, at, card }) => (each !== code && card && orderGoing(card) && now - at < ONE_GO ? [card] : [])));
  if (!before.length) return null;
  return (
    <section class="panel" aria-labelledby="just-before">
      <h2 class="panel-title" id="just-before">
        {t("nextAll", { n: before.length + 1 })}
      </h2>
      <p class="hint">{t("eachPaid")}</p>
      <ul>
        {before.map((card) => (
          <li key={card.code} style={brandStyle(card.shop.color)}>
            <a class="just-one" href={`${BASE}/o/${card.code}`}>
              <span class="store-logo" aria-hidden="true">
                {card.shop.logo ? <img src={photoUrl(card.shop.logo, true)} alt="" decoding="async" /> : initial(card.shop.name)}
              </span>
              <strong>{card.shop.name}</strong>
              <span>{money(card.due)}</span>
              <IconNext size={18} />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
