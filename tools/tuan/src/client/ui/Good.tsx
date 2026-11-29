// One of a shop's own goods as a tile (a shop's page, Shop.tsx; home, Home.tsx): its picture, its name
// and price, and its shop on home; the whole tile opens its details on its shop's goods page.
import type { ShopGood } from "../../api";
import { BASE } from "../../base";
import { photoUrl } from "../api";
import { t } from "../i18n";
import { priceText } from "./common";

export function Good({ good, offerId, shop }: { good: ShopGood; offerId: string; shop?: string }) {
  return (
    <li>
      <a class={good.left ? "good" : "good good-out"} href={`${BASE}/t/${offerId}?item=${good.id}`}>
        <span class="good-pic">
          {good.photo ? <img src={photoUrl(good.photo, true)} alt="" loading="lazy" decoding="async" /> : <span class="good-initial">{[...good.name.trim()][0] ?? ""}</span>}
          {!good.left && <span class="good-tag">{t("goodSoldOut")}</span>}
        </span>
        <span class="good-name">{good.name}</span>
        <span class="good-price">{priceText(good.price, good.unit)}</span>
        {shop && <span class="good-shop">{shop}</span>}
      </a>
    </li>
  );
}
