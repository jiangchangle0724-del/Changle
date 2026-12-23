// 商家后台 on a computer (T96): on every page of it the places stand at the side, where they stand on the places' own
// (Desk.tsx), with whose shop it is over them. A phone never fetches this: there the way back is at the page's top.
import type { MerchantRoute } from "../../engine/routes";
import { BASE } from "../../base";
import { can } from "../../engine/helpers";
import { getMy, savedPlaces, shopShown } from "../api";
import { useLang } from "./common";
import { Face, Places, placesOf, PLACES, type Place } from "./Desk";
import { useMerchant } from "./My";

/** Which of the places each page is part of. (The board is the front desk's own screen: it keeps all of it. 店里的大屏 is for the wall.) */
export const PART_OF: Partial<Record<MerchantRoute, Place>> = {
  orders: "orders",
  customs: "orders",
  custom: "orders",
  edit: "goods",
  create: "goods",
  top: "goods",
  shop: "shop",
  customers: "shop",
  report: "shop",
  payments: "shop",
  booking: "shop",
  codes: "shop",
  makes: "shop",
  words: "shop",
  growth: "site",
  weekly: "site",
};

/** `id`: the shop's address in the page's, or the group buy's. */
export function Rail({ at, id }: { at: Place; id: string }) {
  useLang();
  const { page: home, trouble } = useMerchant("/my", getMy);
  const shop = home && (home.shops.find((one) => one.slug === id || one.offers.some((offer) => offer.id === id)) ?? shopShown(home.shops, ""));
  const places = home ? placesOf(home.me.owner, shop ?? undefined) : savedPlaces().filter((place): place is Place => (PLACES as readonly string[]).includes(place));
  return (
    <div class="my-rail">
      {shop ? (
        <a class="wb-shop" href={`${BASE}/my?shop=${shop.slug}`}>
          <Face shop={shop} />
          <span class="wb-name">{shop.name}</span>
        </a>
      ) : (
        <span class="wb-shop" />
      )}
      {!trouble && <Places at={at} places={places} fresh={shop && can(shop.rights, "handle") ? shop.pulse.todo.confirm : 0} asking={home?.applications?.length ?? 0} />}
    </div>
  );
}
