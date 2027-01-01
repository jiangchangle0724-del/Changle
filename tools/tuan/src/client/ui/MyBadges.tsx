// 店铺勋章 on the merchant's home (T75): its badges as a row of seals to tap, the wall of them all with
// how far each has to go, and the cheer when one is newly earned: once, on a phone that saw the shop
// before (its home is for work: the first look only notes what it has), not while its first order
// is cheered (卖出第一单, Cheer.tsx, says it already), not for the site's owner looking in, nor in an
// example shop's back office.
import { useEffect, useState } from "preact/hooks";
import type { MyShop } from "../../api";
import { STARS_AT, type ShopBadgeId } from "../../engine/badges";
import { t, type Key } from "../i18n";
import { nowish } from "../now";
import { lookingAt } from "../look";
import { BadgeCheer, BadgeWall, badgesSeen, freshBadges, mayCheer, Medal, seeBadges, type BadgeView } from "./Badges";
import { onBody } from "./onbody";
import { cheerDue } from "./Cheer";
import { IconNext, Sheet } from "./common";

/** How a shop earns each badge, in its own people's words. */
const SHOP_HOW: Record<Exclude<ShopBadgeId, "health">, Key> = {
  sales: "shopHowSales",
  orders: "shopHowOrders",
  visits: "shopHowVisits",
  made: "shopHowMade",
  goods: "shopHowGoods",
  photos: "shopHowPhotos",
  stars: "shopHowStars",
  quick: "shopHowQuick",
  regulars: "shopHowRegulars",
  years: "shopHowYears",
};
function shopHow(badge: BadgeView): string {
  if (badge.id === "health") return t(badge.level >= 2 ? "shopHowHealth2" : badge.level === 1 ? "shopHowHealth1" : "shopHowHealth0");
  return t(SHOP_HOW[badge.id as Exclude<ShopBadgeId, "health">], { stars: STARS_AT });
}

/** `row`: the way to them all (店铺); without it, only a new one is cheered (今天, T81). */
export function ShopBadges({ shop, owner, quiet, row = true }: { shop: MyShop; owner: boolean; quiet: boolean; row?: boolean }) {
  const badges = shop.badges;
  const [wall, setWall] = useState(false);
  const [fresh, setFresh] = useState<BadgeView[] | null>(null);
  const levels = badges?.map((badge) => badge.level).join(",") ?? "";
  useEffect(() => {
    if (!badges || owner || lookingAt()) return;
    if (!badgesSeen(shop.slug) || quiet || cheerDue(shop, nowish())) {
      seeBadges(shop.slug, badges);
      return;
    }
    const got = freshBadges(shop.slug, badges);
    if (!got.length || !mayCheer()) return;
    seeBadges(shop.slug, badges);
    setFresh(got);
  }, [shop.slug, levels, quiet]);
  if (!badges) return null;
  const earned = badges.filter((badge) => badge.level > 0);
  return (
    <>
      {row && <button type="button" class="how-chip badge-chip" onClick={() => setWall(true)}>
        <span class="badge-chip-seals" aria-hidden="true">
          {(earned.length ? earned : badges).slice(0, 4).map((badge) => (
            <Medal key={badge.id} kind="shop" badge={badge} size="xs" />
          ))}
        </span>
        <span>{t("badgesShop")}</span>
        <span class="badge-chip-count">{t("badgesCount", { n: earned.length, all: badges.length })}</span>
        <IconNext size={16} />
      </button>}
      {wall &&
        onBody(
          <Sheet title={t("badgesShop")} onClose={() => setWall(false)}>
            <p class="hint">{t("shopBadgesNote")}</p>
            <BadgeWall kind="shop" badges={badges} how={shopHow} />
          </Sheet>,
        )}
      {fresh && (
        <BadgeCheer
          kind="shop"
          fresh={fresh}
          line={t("badgeNewShop", { shop: shop.name })}
          onAll={() => {
            setFresh(null);
            setWall(true);
          }}
          onClose={() => setFresh(null)}
        />
      )}
    </>
  );
}
