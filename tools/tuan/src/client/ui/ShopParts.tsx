// What a shop's page, a group buy's and a good's have in common.
import { BASE } from "../../base";
import { photoUrl } from "../api";
import { t } from "../i18n";
import { lookHref } from "../look";
import { seen } from "../pictures";

/** A sharp copy behind the large picture, without a second accessible name. */
export function SmallPicture({ id }: { id: string }) {
  const src = photoUrl(id, true);
  return seen(src) ? <img class="picture-small" src={src} alt="" decoding="sync" /> : null;
}

/**
 * 示例店 (T72), over the page of the shop, its group buys and each good: what it is, in a line, and the
 * way to its back office (only to look: src/client/look.ts) and to a shop of one's own. One strip above
 * the picture, not a card in front of the shop (T76).
 */
export function DemoBanner({ slug, books = false }: { slug: string; /** it takes bookings (T80): its back office is its board first */ books?: boolean }) {
  return (
    <div class="demo-banner">
      <p>{t(books ? "demoBannerBook" : "demoBanner")}</p>
      <a class="demo-link" href={lookHref(slug, books ? `/s/${slug}/bookings` : "")}>
        {t("demoLook")}
      </a>
      <a class="demo-link" href={`${BASE}/sell`}>
        {t("demoOpenYours")}
      </a>
    </div>
  );
}
