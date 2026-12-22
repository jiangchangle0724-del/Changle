// What's in a cart, a line each (T79): its picture, what it is and costs, what so many of it come to,
// and − how many +. The same lines in the cart of a group buy's page (Offer.tsx) and on the carts' own
// page (Me.tsx), so what's there can be changed where it's read.
import type { OfferPage } from "../../api";
import { type Multi, multiCents, multiNeed } from "../../engine/multi";
import { fullName } from "../../engine/types";
import { most, photoUrl } from "../api";
import { t } from "../i18n";
import { MealNote, money, priceText, qtyText, Stepper } from "./common";
import { multiText } from "./Deals";
import { tick } from "./haptic";

type Item = OfferPage["items"][number];

/** Under a good with a 多件优惠: what it saves now, or how many more for it. */
function MultiNote({ multi, price, qty }: { multi: Multi; price: number; qty: number }) {
  const cents = multiCents(multi, price, qty);
  return <span class={cents > 0 ? "cart-multi cart-multi-got" : "cart-multi"}>{cents > 0 ? t("multiGot", { deal: multiText(multi), m: money(cents) }) : t("multiMore", { n: multiNeed(multi, qty), deal: multiText(multi) })}</span>;
}

/** `held`: how much of a good the order being changed already has (it can be kept, whatever's left). */
export function CartLines({ lines, held = () => 0, onQty }: { lines: readonly { item: Item; qty: number; amount: number }[]; held?: (item: Item) => number; onQty: (item: Item, qty: number) => void }) {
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
                {Array.from(item.name.trim())[0]}
              </span>
            )}
            <div class="cart-what">
              <span class="cart-name">{fullName(item)}</span>
              <MealNote meal={item.meal} />
              <span class="hint">{priceText(item.price, item.unit)}</span>
              {item.multi && <MultiNote multi={item.multi} price={item.price} qty={qty} />}
            </div>
            <span class="cart-amount">{money(amount)}</span>
            <Stepper
              text={qtyText(item.unit, qty)}
              lessLabel={t("less", { name: fullName(item) })}
              moreLabel={t("more", { name: fullName(item) })}
              onLess={() => set(qty - item.step)}
              onMore={() => set(next)}
              canMore={next <= most(item, held(item))}
            />
          </li>
        );
      })}
    </ul>
  );
}
