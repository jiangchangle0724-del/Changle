// 购物车, over a group buy's page or a shop's own: what's in it, more or less of each; what a little more would take off, and
// the goods that fill it (凑单), or, where nothing's short, what goes with it (再加点什么, T242); friends to fill it with (一起点);
// all of it out. A script of its own, fetched once there's something in the cart.
import type { ComponentChildren } from "preact";
import { worthAdding } from "../../engine/also";
import type { OnDays } from "../../engine/days";
import { fillGoal, type Coupon, type SpendDeal } from "../../engine/deals";
import { fullName, type Item } from "../../engine/types";
import { claimedCoupons, photoUrl } from "../api";
import { t } from "../i18n";
import { CartLines, TogetherDoor } from "./CartLines";
import { IconPlus, initial, money, priceText, Sheet } from "./common";
import { daysOf } from "./Days";
import { SpendNudge } from "./Deals";

/** The most goods shown to add. */
const MORE_MAX = 8;

type InCart = Parameters<typeof CartLines>[0]["lines"][number]["item"] & Pick<Item, "section" | "price" | "unit" | "step" | "least"> & OnDays & { ordered?: number };

export function CartSheet<T extends InCart>({ offerId, lines, left, estimate, deals, coupons, shelf, mostOf, shut = false, alone = false, empty, footer, onQty, onClear, onClose }: {
  offerId: string;
  lines: readonly { item: T; qty: number; amount: number }[];
  /** the goods, their 多件优惠 off: what a 满减 counts */
  left: number;
  estimate: boolean;
  deals: readonly SpendDeal[];
  coupons: readonly Coupon[];
  /** all there is on the page */
  shelf: readonly T[];
  mostOf: (item: T) => number;
  /** nothing can be ordered now: nothing more to add */
  shut?: boolean;
  /** an order being changed, or one that several fill: 一起点 isn't for it */
  alone?: boolean;
  /** what's said once it's empty */
  empty: ComponentChildren;
  /** the way to checkout, while there's something in it */
  footer: ComponentChildren;
  onQty: (item: T, qty: number) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const goal = shut || !lines.length ? null : fillGoal(deals, coupons, claimedCoupons(offerId), left);
  const first = (item: T) => Math.max(item.least, item.step);
  const held = new Set(lines.map(({ item }) => item.id));
  const more = shut ? [] : shelf.filter((item) => !held.has(item.id) && item.price > 0 && mostOf(item) >= first(item));
  const goods = worthAdding(lines.map(({ item }) => item), more, goal?.need ?? null, MORE_MAX);
  return (
    <Sheet title={t("cart")} onClose={onClose} footer={lines.length > 0 && footer}>
      {lines.length === 0 ? (
        empty
      ) : (
        <>
          <CartLines lines={lines} mostOf={mostOf} onQty={onQty} />
          <SpendNudge deals={deals} goods={left} />
          {goods.length > 0 && (
            <section class="fill" aria-labelledby="fill-title">
              {/* (a claimed coupon's says so here; the 满减's is the line above) */}
              {goal?.coupon && <p class="save-nudge">{t("couponMore", { m: money(goal.need), off: money(goal.off) })}</p>}
              <h3 class="fill-title" id="fill-title">
                {t(goal ? "fillTitle" : "alsoTitle")}
              </h3>
              <ul class="fill-row">
                {goods.map((item) => (
                  <li key={item.id} class="fill-good">
                    <span class="fill-pic">
                      {item.photo ? <img src={photoUrl(item.photo, true)} alt="" decoding="async" loading="lazy" /> : <span class="good-initial">{initial(item.name)}</span>}
                      <button type="button" class="fill-add" aria-label={t("fillAdd", { name: fullName(item) })} onClick={() => onQty(item, first(item))}>
                        <IconPlus size={16} />
                      </button>
                    </span>
                    <span class="fill-name">{fullName(item)}</span>
                    <span class="fill-price">{priceText(item.price, item.unit)}</span>
                    {item.days && <span class="hint good-when">{daysOf(item)}</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {estimate && <p class="hint">{t("weighNote")}</p>}
          {!shut && !alone && <TogetherDoor offerId={offerId} />}
          <button type="button" class="link-btn danger" onClick={onClear}>
            {t("clear")}
          </button>
        </>
      )}
    </Sheet>
  );
}
