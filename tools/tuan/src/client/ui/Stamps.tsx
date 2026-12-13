// 集点卡 (src/engine/stamps.ts), as buyers see it: a shop's terms as a tag on its pages, and a card
// on 我的 with a dot for each order of the card, the ones that count filled in, and what's next (so
// many more, or a coupon to use, with the way to the shop). The merchant's settings show the same
// card as a preview (ShopEdit.tsx).
import type { InviteTerms } from "../../engine/invite";
import type { StampTerms } from "../../engine/stamps";
import { t } from "../i18n";
import { IconCheck, money, svg } from "./common";

/** A shop's card in a line: 每满 5 单送 $5.00 券, and from how much where it says (an order counting from so much, the coupon usable from so much). */
export function stampTermsText(terms: StampTerms): string {
  const words = { need: terms.need, off: money(terms.off), min: money(terms.min), each: money(terms.each ?? 0) };
  if (terms.each) return t(terms.min ? "stampEveryEachMin" : "stampEveryEach", words);
  return t(terms.min ? "stampEveryMin" : "stampEvery", words);
}

/** A little card with a tick, for the tag. */
const IconStamp = ({ size = 14 }: { size?: number }) =>
  svg(
    size,
    <>
      <rect x="3" y="6" width="18" height="13" rx="3" />
      <path d="M8.5 12.5l2.3 2.3 4.7-4.8" />
    </>,
  );

/** 邀请有礼 in a line: 邀来新朋友送 $5.00 券, and from how much where it says. */
export const inviteTermsText = (terms: InviteTerms): string => (terms.min ? t("inviteEveryMin", { off: money(terms.off), min: money(terms.min) }) : t("inviteEvery", { off: money(terms.off) }));

/** A present, for 邀请有礼. */
export const IconPresent = ({ size = 14 }: { size?: number }) =>
  svg(
    size,
    <>
      <rect x="4" y="10" width="16" height="10" rx="2" />
      <path d="M3 7h18v3H3zM12 7v13" />
      <path d="M12 7c-1.6-3-5.5-3.4-5.5-1.2S10.4 7 12 7zM12 7c1.6-3 5.5-3.4 5.5-1.2S13.6 7 12 7z" />
    </>,
  );

/** 邀请有礼 as a tag, under the 集点卡's (a group buy's page, a shop's page). */
export function InviteTag({ terms }: { terms: InviteTerms | null | undefined }) {
  if (!terms) return null;
  return (
    <p class="save-tags">
      <span class="item-tag item-tag-stamp">
        <IconPresent />
        {t("inviteTag")} · {inviteTermsText(terms)}
      </span>
    </p>
  );
}

/** The shop's card as a tag beside its 满减 (a group buy's page, a shop's page). */
export function StampTag({ terms }: { terms: StampTerms | null | undefined }) {
  if (!terms) return null;
  return (
    <p class="save-tags">
      <span class="item-tag item-tag-stamp">
        <IconStamp />
        {t("stampTag")} · {stampTermsText(terms)}
      </span>
    </p>
  );
}

/**
 * A buyer's card at a shop: its name and terms, a dot for each order the card takes (those that
 * count filled), then the coupons to use with the way to the shop, or how many more it takes.
 */
export function StampCard({ name, terms, have, rewards, href }: { name: string; terms: StampTerms; have: number; rewards: number; href: string | null }) {
  // (a card just filled shows full, its coupon beside it, until the next order counts)
  const filled = have === 0 && rewards > 0 ? terms.need : have;
  return (
    <div class={`stamp-card${rewards > 0 ? " stamp-card-ready" : ""}`}>
      <div class="stamp-head">
        <strong>{name}</strong>
        <span class="hint">{stampTermsText(terms)}</span>
      </div>
      <ol class="stamp-dots" aria-label={t("stampHave", { have: filled, need: terms.need })}>
        {Array.from({ length: terms.need }, (_, at) => (
          <li key={at} class={`stamp-dot${at < filled ? " stamp-dot-on" : ""}`} style={{ "--at": at }} aria-hidden="true">
            {at < filled && <IconCheck size={14} />}
          </li>
        ))}
      </ol>
      {rewards > 0 ? (
        <div class="stamp-ready">
          <p>{t("stampReady", { n: rewards, off: money(terms.off) })}</p>
          {href && (
            <a class="btn btn-primary btn-sm" href={href}>
              {t("stampUse")}
            </a>
          )}
        </div>
      ) : (
        <p class="hint">{t("stampLeft", { n: terms.need - have, off: money(terms.off) })}</p>
      )}
    </div>
  );
}
