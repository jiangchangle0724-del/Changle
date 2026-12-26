// What a shop's page, a group buy's and a good's have in common.
import { useLayoutEffect, useState } from "preact/hooks";
import type { InviteCard } from "../../api";
import { BASE } from "../../base";
import { ApiFail, fromOf, getInvite, keepFrom, keepSource, photoUrl, REF_RE } from "../api";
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

/**
 * 拼单、邀请有礼: opened from a friend's link (?from=, on a group buy's page, or since T143 a shop's own): kept on this phone
 * for its orders, and whose it is: undefined while that's asked for (its place is on the page from the first, so nothing
 * moves as it comes), null when it's nobody's. Where the order came from is kept with it. `offerId`: null while the page is
 * still coming, when a merchant only looks at it, or an order is being changed.
 */
export function useInvite(offerId: string | null): InviteCard | null | undefined {
  // (as the page was opened: its address may lose it)
  const [from] = useState(() => new URLSearchParams(location.search).get("from"));
  const [invite, setInvite] = useState<InviteCard | null | undefined>(null);
  useLayoutEffect(() => {
    if (!offerId) return;
    if (from && REF_RE.test(from)) keepFrom(offerId, from);
    // (订单从哪来: the way this phone first came to it, kept for its order)
    keepSource(offerId);
    const ref = fromOf(offerId);
    if (!ref) return;
    setInvite(undefined);
    getInvite(offerId, ref).then(setInvite, (e) => {
      if (e instanceof ApiFail && e.code === "notfound") keepFrom(offerId, null);
      setInvite(null);
    });
  }, [offerId]);
  return invite;
}
/** Whose link it was (kept short), and how many ordered from it. */
export function InviteFrom({ invite, shop = false }: { invite: InviteCard | undefined; /** a shop's own page, not one group buy's */ shop?: boolean }) {
  return (
    <p class="invite-from">
      <span class="invite-face invite-me" aria-hidden="true">
        {invite && [...invite.name][0]}
      </span>
      <span key={invite ? "here" : "soon"} class="invite-from-words">
        <strong>{invite ? t(shop ? "inviteFromShop" : "inviteFrom", { name: invite.name }) : "\u00a0"}</strong>
        <span class="hint">{!invite ? "\u00a0" : invite.friends ? t("inviteFriends", { n: invite.friends }) : t("inviteFirst")}</span>
      </span>
    </p>
  );
}
