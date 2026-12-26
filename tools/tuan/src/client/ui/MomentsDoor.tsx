// 发朋友圈 (T181): the way to it, on a group buy's page, in 开团了's sheet and on the shop's card. The sheet itself
// (Moments.tsx) and what draws its pictures come once the page has nothing else to do.
import { useState } from "preact/hooks";
import type { MyOfferPage } from "../../api";
import { getShop } from "../api";
import { said, t } from "../i18n";
import type { FlyerParts } from "./flyer";
import { IconNine } from "./icons-my";
import type { Posted } from "./Moments";
import { shopLink, shopParts } from "./ShopPoster";
import { useSoon } from "./soon";
import { closesWords } from "./XhsSheet";

/** A group buy's. */
export const buyPost = (page: MyOfferPage, parts: FlyerParts, link: string): Posted => ({ parts, by: said(page.shop.name), when: closesWords(page.offer, page.now), link, color: page.shop.look.color });
/** A shop's: its own goods, or else its group buys, or what it makes and what can be booked there. */
export async function shopPost(slug: string): Promise<Posted> {
  const page = await getShop(slug);
  const parts = shopParts(page);
  const books = !!page.booking && !page.store && !page.custom && !page.offers.some((offer) => offer.state === "open");
  const { cover, gallery } = page.shop.look;
  // (where no good has a photo, its cover is something to look at)
  const photos = gallery.length || !cover || parts.items.some((one) => one.photo) ? gallery : [cover];
  return { parts, by: parts.detail.split("\n")[0], when: page.store ? t("xhsAnyDay") : "", link: shopLink(slug), color: page.shop.look.color, books, photos };
}

/** `may`: its button is on the page. */
export function useMoments(get: () => Promise<Posted> | Posted, may: boolean, say: (text: string) => void) {
  const [part, setPart] = useState<typeof import("./Moments") | null>(null);
  const { coming, get: fetched } = useSoon(() => import("./Moments"), may);
  return {
    coming,
    show: () => fetched(setPart, () => say(t("netDown"))),
    sheet: part && <part.MomentsSheet get={get} onClose={() => setPart(null)} />,
  };
}

export function MomentsButton({ onClick, busy }: { onClick: () => void; busy: boolean }) {
  return (
    <button type="button" class="act" aria-busy={busy ? "true" : undefined} onClick={onClick}>
      <IconNine />
      <span>{t("momentsButton")}</span>
    </button>
  );
}
