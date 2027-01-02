// 结算前再看看 (T249; Steve, 2027-01-02: 「结算前再推销一页 这个可以有」), as Uber Eats' "Complete your order": between the cart and
// checkout, what goes with what's in it (or fills it up to what comes off next), each a tap away, and the way on. Once a cart,
// and never on the way back: back from checkout is where 去结算 was tapped. None where the shop has nothing with a picture to
// show. A part of checkout's script (Checkout.tsx), so it's here whenever that is.
import { useEffect, useState } from "preact/hooks";
import type { OfferPage, PublicItem } from "../../api";
import { extrasFor } from "../../engine/also";
import { timesFor } from "../../engine/days";
import { fillGoal } from "../../engine/deals";
import { SOLD_SHOWN } from "../../engine/hot";
import { LINES_MAX, priceCart } from "../../engine/order";
import { fullName } from "../../engine/types";
import { type Cart, claimedCoupons, most, photoUrl } from "../api";
import { said, soldWords, t } from "../i18n";
import { IconPlus, money, Price, priceSuffix, qtyText, SmallPicture, useDrawn, Was } from "./common";
import { dayAsked, daysOf } from "./Days";
import { multiText, SpendNudge } from "./Deals";
import { tick } from "./haptic";
import { CheckoutHeader } from "./Offer";
import { PicStepper } from "./PicStepper";
import { SaleTag } from "./Sale";

/** How long a screen's way on leaves a tap to the button that stood in its place a moment ago (ms). */
const TWICE = 600;
/**
 * Two quick taps are one (T249): the second falls where the next screen's button has just come, and isn't for it. "" for that
 * moment, then nothing: `data-fresh` on this page's dock and checkout's (styles.css). A turn between pages lies over them for
 * part of it; a phone that has none, or wants less motion, shows the next screen at once.
 */
export function useFresh(): "" | undefined {
  const [fresh, setFresh] = useState<"" | undefined>("");
  useEffect(() => {
    const timer = setTimeout(() => setFresh(undefined), TWICE);
    return () => clearTimeout(timer);
  }, []);
  return fresh;
}

/** What to show beside this cart, settled as checkout opens: what's added there stays in its place. */
export function extrasOf(page: OfferPage, cart: Cart): string[] {
  const { lines, left } = priceCart(page.items, cart, page.deals);
  if (!lines.length || lines.length >= LINES_MAX) return [];
  // (what comes off next counts where it's near: short of it by no more than there is in the cart)
  const goal = fillGoal(page.deals, page.coupons, claimedCoupons(page.offer.id), left);
  const need = goal && goal.need <= left ? goal.need : null;
  // (where a time is booked: had on a day the cart can be, or on the one that was picked over the shop's goods)
  const cartDays = page.slots && timesFor(page.slots, lines.map(({ item, qty }) => ({ ...item, want: qty })));
  const asked = cartDays?.filter(({ day }) => day === dayAsked(page.shop.slug));
  const days = asked?.length ? asked : cartDays;
  const shelf = page.items.filter((item) => {
    const want = Math.max(item.least, item.step);
    return !cart[item.id] && item.price > 0 && most(item, 0) >= want && (!days || timesFor(days, [{ ...item, want }]).length > 0);
  });
  return extrasFor(lines.map(({ item }) => item), shelf, need).map(({ id }) => id);
}

export function Extra({ page, goods, qtyOf, canMore, left, total, estimate, onLess, onMore, onLook, onBack, onGo }: {
  page: OfferPage;
  goods: readonly PublicItem[];
  qtyOf: (item: PublicItem) => number;
  canMore: (item: PublicItem) => boolean;
  /** the goods, their 多件优惠 off: what a 满减 counts */
  left: number;
  total: number;
  estimate: boolean;
  onLess: (item: PublicItem) => void;
  onMore: (item: PublicItem) => void;
  onLook: (item: PublicItem, from: HTMLElement | null) => void;
  onBack: () => void;
  onGo: () => void;
}) {
  const drawn = useDrawn();
  const fresh = useFresh();
  const some = goods.some((item) => qtyOf(item) > 0);
  const goal = fillGoal(page.deals, page.coupons, claimedCoupons(page.offer.id), left);
  return (
    <div class="page page-with-dock page-room page-mid">
      <CheckoutHeader title={page.shop.name} onBack={onBack} />
      <div class="extra-head">
        <h1>{t("alsoTitle")}</h1>
        {/* (what's true of any of it: it comes the same way, and no fee is the more for it) */}
        <p class="hint">{t(page.rules.length ? "extraTrip" : "extraPickup")}</p>
        {/* (满减, and a claimed coupon, as the cart says them) */}
        <SpendNudge deals={page.deals} goods={left} />
        {goal?.coupon && <p class="save-nudge">{t("couponMore", { m: money(goal.need), off: money(goal.off) })}</p>}
      </div>
      <ul class="goods extra-goods">
        {goods.map((item) => {
          const qty = qtyOf(item);
          const name = fullName(item);
          // (sold out while it's looked at)
          const out = !qty && !canMore(item);
          // (an option chosen in its details may have no picture of its own)
          const photo = (item.photo ?? page.items.find((one) => one.name === item.name && one.photo)?.photo)!;
          return (
            <li key={item.name} class="good-cell">
              <button type="button" class={out ? "good good-out" : "good"} onClick={(event) => onLook(item, event.currentTarget.querySelector<HTMLElement>("img:last-of-type"))}>
                <span class="good-pic">
                  <SmallPicture id={photo} under="m" />
                  <img src={photoUrl(photo, "m")} alt="" decoding="async" />
                  {out ? <span class="good-tag">{t("goodSoldOut")}</span> : <SaleTag sale={item.sale} price={item.price} compareAt={item.compareAt} tile />}
                </span>
                <span class="good-name">{said(name)}</span>
                <span class="good-price">
                  <strong class="good-amount">
                    <Price cents={item.price} />
                  </strong>
                  <span class="good-unit">{priceSuffix(item.unit).replace("/ ", "/\u00a0")}</span>
                  <Was price={item.price} compareAt={item.compareAt} />
                </span>
                {(item.ordered ?? 0) >= SOLD_SHOWN && <span class="good-sold">{t("soldTile", { n: soldWords(item.ordered ?? 0) })}</span>}
                {/* (哪几天有: with it, the order is for one of those) */}
                {item.days && <span class="hint good-when">{daysOf(item)}</span>}
                {item.multi && !out && <span class="item-tag item-tag-deal good-note">{multiText(item.multi)}</span>}
              </button>
              {!out && (
                <div class="good-buy">
                  {qty ? (
                    <PicStepper
                      stays
                      text={qtyText(item.unit, qty)}
                      name={name}
                      last={qty <= item.least}
                      canMore={canMore(item)}
                      arrives={drawn.current}
                      onLess={() => {
                        onLess(item);
                        tick();
                      }}
                      onMore={() => {
                        onMore(item);
                        tick();
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      class="add"
                      aria-label={t("add", { name })}
                      onClick={() => {
                        onMore(item);
                        tick();
                      }}
                    >
                      <IconPlus />
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div class="dock" data-fresh={fresh}>
        <button type="button" class="btn btn-primary btn-block btn-lg" onClick={onGo}>
          {some ? `${t("checkout")} · ${estimate ? `${t("estimate")} ` : ""}${money(total)}` : t("extraNo")}
        </button>
      </div>
    </div>
  );
}
