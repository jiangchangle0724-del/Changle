// 购物车, over a shop's own page (T141). The bar at its foot used to go to another page of the same goods, whose own bar
// had to be tapped again to see what was picked. What's in it opens here now, as on a group buy's page (CartSheet.tsx).
import { useRef, useState } from "preact/hooks";
import type { ShopGood, ShopPage } from "../../api";
import { BASE } from "../../base";
import { priceCart } from "../../engine/order";
import type { Cart } from "../api";
import { t } from "../i18n";
import { CartSheet } from "./CartSheet";
import { money } from "./common";

/** `goods`: the ones in the cart; `shelf`: the ones on the page, to add from. */
export function ShopCart({ store, goods, shelf, cart, onQty, onCart, onClose }: { store: NonNullable<ShopPage["store"]>; goods: readonly ShopGood[]; shelf: readonly ShopGood[]; cart: Cart; onQty: (good: ShopGood, qty: number) => void; onCart: (cart: Cart) => void; onClose: () => void }) {
  /** what was in it, once it's emptied here */
  const [was, setWas] = useState<Cart | null>(null);
  // (each one it has had, so what's put back is here at once)
  const known = useRef(new Map<string, ShopGood>()).current;
  for (const good of goods) known.set(good.id, good);
  const { lines, left, total, estimate } = priceCart([...known.values()], cart, store.deals);
  return (
    <CartSheet
      offerId={store.id}
      lines={lines}
      left={left}
      estimate={estimate}
      deals={store.deals}
      coupons={store.coupons}
      shelf={shelf.filter((good) => good.left)}
      mostOf={(good) => good.most}
      onQty={onQty}
      onClear={() => {
        setWas(cart);
        onCart({});
      }}
      onClose={onClose}
      empty={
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
      }
      footer={
        <a class="btn btn-primary btn-block btn-lg" href={`${BASE}/t/${store.id}?go=checkout`}>
          {`${t("checkout")} · ${estimate ? `${t("estimate")} ` : ""}${money(total)}`}
        </a>
      }
    />
  );
}
