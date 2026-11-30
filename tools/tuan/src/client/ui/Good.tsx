// One of a shop's own goods as a tile (a shop's page, Shop.tsx; home, Home.tsx): its picture, its name
// and price, and its shop on home; the tile opens its details on its shop's goods page. On the shop's
// page it also goes into the cart from its picture's corner, as on the goods' page: a paper +, then a
// pill of ink with − and + (goods sold by weight: the + opens their details, where the weight is chosen).
import type { ShopGood } from "../../api";
import { BASE } from "../../base";
import { weighed } from "../../engine/types";
import { photoUrl } from "../api";
import { t } from "../i18n";
import { IconPlus, priceText, qtyText, Stepper, useDrawn } from "./common";

export function Good({ good, offerId, shop, qty = 0, onMore, onLess }: { good: ShopGood; offerId: string; shop?: string; qty?: number; onMore?: (from: Element | null) => void; onLess?: () => void }) {
  const drawn = useDrawn();
  const details = `${BASE}/t/${offerId}?item=${good.id}`;
  const canMore = Math.max(good.least, qty + good.step) <= good.most;
  return (
    <li class="good-cell">
      <a class={good.left ? "good" : "good good-out"} href={details}>
        <span class="good-pic">
          {good.photo ? <img src={photoUrl(good.photo, true)} alt="" loading="lazy" decoding="async" /> : <span class="good-initial">{[...good.name.trim()][0] ?? ""}</span>}
          {!good.left && <span class="good-tag">{t("goodSoldOut")}</span>}
        </span>
        <span class="good-name">{good.name}</span>
        <span class="good-price">{priceText(good.price, good.unit)}</span>
        {shop && <span class="good-shop">{shop}</span>}
      </a>
      {onMore && onLess && good.left && good.most >= good.least && (
        <div class="good-buy">
          {weighed(good.unit) ? (
            <a class={qty ? "add add-has" : "add"} href={details} aria-label={t("choose", { name: good.name })}>
              {qty ? qtyText(good.unit, qty) : <IconPlus />}
            </a>
          ) : qty ? (
            // (the number alone: the tile is narrow, and its price says what it's counted in)
            <Stepper text={qtyText(good.unit, qty)} lessLabel={t("less", { name: good.name })} moreLabel={t("more", { name: good.name })} onLess={onLess} onMore={() => onMore(null)} canMore={canMore} arrives={drawn.current} />
          ) : (
            <button type="button" class="add" aria-label={t("add", { name: good.name })} onClick={(event) => onMore(event.currentTarget)}>
              <IconPlus />
            </button>
          )}
        </div>
      )}
    </li>
  );
}
