// What's in a cart, a line each (T79): its picture, what it is and costs, what so many of it come to,
// and − how many +. The same lines in the cart of a group buy's page (Offer.tsx), over a shop's own (ShopCart.tsx)
// and on the carts' own page (Me.tsx), so what's there can be changed where it's read.
import type { PublicItem } from "../../api";
import { type Multi, multiCents, multiNeed } from "../../engine/multi";
import { fullName } from "../../engine/types";
import { BASE } from "../../base";
import { photoUrl } from "../api";
import { myParties, partyGoing } from "../going";
import { t } from "../i18n";
import { IconNext, IconPeople, initial, MealNote, money, priceText, qtyText, Stepper } from "./common";
import { daysOf } from "./Days";
import { multiText } from "./Deals";
import { tick } from "./haptic";

type Item = Pick<PublicItem, "id" | "name" | "variant" | "meal" | "photo" | "price" | "unit" | "multi" | "step" | "least" | "days">;

/** Under a good with a 多件优惠: what it saves now, or how many more for it. */
function MultiNote({ multi, price, qty }: { multi: Multi; price: number; qty: number }) {
  const cents = multiCents(multi, price, qty);
  return <span class={cents > 0 ? "cart-multi cart-multi-got" : "cart-multi"}>{cents > 0 ? t("multiGot", { deal: multiText(multi), m: money(cents) }) : t("multiMore", { n: multiNeed(multi, qty), deal: multiText(multi) })}</span>;
}

/** 一起点 (T169): under what's in the cart, the way to have friends fill it too (ui/Party.tsx); or back to the one started from here that isn't ordered yet. */
export function TogetherDoor({ offerId }: { offerId: string }) {
  const open = myParties().find((one) => one.offerId === offerId && one.host && one.state === "open" && partyGoing(one));
  return (
    <a class="together" href={open ? `${BASE}/p/${open.token}` : `${BASE}/p/new/${offerId}`}>
      <span class="together-mark" aria-hidden="true">
        <IconPeople />
      </span>
      <span class="together-words">
        <strong>{t(open ? "togOpen" : "togDoor")}</strong>
        <span class="hint">{t(open ? "togOpenLine" : "togDoorLine")}</span>
      </span>
      <IconNext size={16} />
    </a>
  );
}

/** `mostOf`: the most of a good this buyer can take now. */
export function CartLines<T extends Item>({ lines, mostOf, onQty }: { lines: readonly { item: T; qty: number; amount: number }[]; mostOf: (item: T) => number; onQty: (item: T, qty: number) => void }) {
  return (
    <ul class="cart-lines">
      {lines.map(({ item, qty, amount }) => {
        const next = Math.max(item.least, qty + item.step);
        const set = (to: number) => {
          onQty(item, to);
          tick();
        };
        return (
          <li key={item.id} class="cart-line">
            {item.photo ? (
              <img class="cart-pic" src={photoUrl(item.photo, true)} alt="" width={64} height={64} decoding="async" />
            ) : (
              <span class="cart-pic cart-pic-none" aria-hidden="true">
                {initial(item.name)}
              </span>
            )}
            <div class="cart-what">
              <span class="cart-name">{fullName(item)}</span>
              <MealNote meal={item.meal} />
              <span class="hint">{priceText(item.price, item.unit)}</span>
              {item.days && <span class="hint">{daysOf(item)}</span>}
              {item.multi && <MultiNote multi={item.multi} price={item.price} qty={qty} />}
            </div>
            <span class="cart-amount">{money(amount)}</span>
            <Stepper
              text={qtyText(item.unit, qty)}
              lessLabel={t("less", { name: fullName(item) })}
              moreLabel={t("more", { name: fullName(item) })}
              last={qty <= item.least}
              onLess={() => set(qty - item.step)}
              onMore={() => set(next)}
              canMore={next <= mostOf(item)}
            />
          </li>
        );
      })}
    </ul>
  );
}
