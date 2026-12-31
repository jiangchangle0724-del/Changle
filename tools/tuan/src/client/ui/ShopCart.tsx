// 购物车, over a shop's own page (T141). The bar at its foot used to go to another page of the same goods, whose own bar
// had to be tapped again to see what was picked. What's in it opens here now, as on a group buy's page: more or less of
// each, what a little more would take off and the goods that fill it, all of it out (and back in), and checkout.
import { useRef, useState } from "preact/hooks";
import type { ShopGood, ShopPage } from "../../api";
import { BASE } from "../../base";
import { fillGoal, fillOrder } from "../../engine/deals";
import { lineAmount } from "../../engine/money";
import { priceCart } from "../../engine/order";
import { fullName } from "../../engine/types";
import { type Cart, claimedCoupons } from "../api";
import { t } from "../i18n";
import { CartLines, TogetherDoor } from "./CartLines";
import { money, priceText, Sheet } from "./common";
import { FillUp, SpendNudge } from "./Deals";

/** The most goods shown to fill a cart up with. */
const FILL_MAX = 8;

/** `goods`: the ones in the cart; `shelf`: the ones on the page, to fill it up with. */
export function ShopCart({ store, goods, shelf, cart, onQty, onCart, onClose }: { store: NonNullable<ShopPage["store"]>; goods: readonly ShopGood[]; shelf: readonly ShopGood[]; cart: Cart; onQty: (good: ShopGood, qty: number) => void; onCart: (cart: Cart) => void; onClose: () => void }) {
  /** what was in it, once it's emptied here */
  const [was, setWas] = useState<Cart | null>(null);
  // (each one it has had, so what's put back is here at once)
  const known = useRef(new Map<string, ShopGood>()).current;
  for (const good of goods) known.set(good.id, good);
  const { lines, left, total, estimate } = priceCart([...known.values()], cart, store.deals);
  const goal = lines.length ? fillGoal(store.deals, store.coupons, claimedCoupons(store.id), left) : null;
  const fills = goal
    ? fillOrder(
        shelf.filter((good) => !cart[good.id] && good.price > 0 && good.left && good.most >= good.least).map((good) => ({ item: good, adds: lineAmount(good.price, Math.max(good.least, good.step)) })),
        goal.need,
        FILL_MAX,
      )
    : [];
  return (
    <Sheet
      title={t("cart")}
      onClose={onClose}
      footer={
        lines.length > 0 && (
          <a class="btn btn-primary btn-block btn-lg" href={`${BASE}/t/${store.id}?go=checkout`}>
            {`${t("checkout")} · ${estimate ? `${t("estimate")} ` : ""}${money(total)}`}
          </a>
        )
      }
    >
      {lines.length === 0 ? (
        <>
          <p class="hint">{t(was ? "cleared" : "cartEmpty")}</p>
          {was && (
            <button
              type="button"
              class="btn btn-quiet"
              onClick={() => {
                onCart(was);
                setWas(null);
              }}
            >
              {t("undo")}
            </button>
          )}
        </>
      ) : (
        <>
          <CartLines lines={lines} mostOf={(good) => good.most} onQty={onQty} />
          <SpendNudge deals={store.deals} goods={left} />
          {goal && (
            <FillUp
              goal={goal}
              goods={fills.map((good) => ({ id: good.id, name: fullName(good), price: priceText(good.price, good.unit), photo: good.photo }))}
              onAdd={(id) => {
                const good = fills.find((one) => one.id === id);
                if (good) onQty(good, Math.max(good.least, good.step));
              }}
            />
          )}
          {estimate && <p class="hint">{t("weighNote")}</p>}
          <TogetherDoor offerId={store.id} />
          <button
            type="button"
            class="link-btn danger"
            onClick={() => {
              setWas(cart);
              onCart({});
            }}
          >
            {t("clear")}
          </button>
        </>
      )}
    </Sheet>
  );
}
