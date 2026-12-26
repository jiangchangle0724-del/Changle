// 满减, codes and 多件优惠 as buyers and merchants read them (the rules: src/engine/deals.ts and
// src/engine/multi.ts). What a shop gives stands in one strip of small tickets to swipe (Perks): its
// coupons to claim, its 满减, its 集点卡 and its 邀请有礼; a good's 多件优惠 is a tag on it. The cart says
// what they get now and what a little more would, with goods to fill it (凑单); checkout takes a code,
// which the server checks there and again as the order goes in; an order lists what came off.
import { STAMP_CODE } from "../../engine/stamps";
import { GIFT_CODE } from "../../engine/gifts";
import { useState } from "preact/hooks";
import type { CodeCheck, CouponsPage, GiftView } from "../../api";
import { BASE } from "../../base";
import { bestSpend, nextSpend, type Applied, type CodeDeal, type Coupon, type SpendDeal } from "../../engine/deals";
import type { InviteTerms } from "../../engine/invite";
import { plainDollars } from "../../engine/money";
import type { Multi } from "../../engine/multi";
import type { StampTerms } from "../../engine/stamps";
import { ApiFail, checkCode, claimCoupon, claimedCoupons, photoUrl } from "../api";
import { dayText, inviteRewardText, leftText, t } from "../i18n";
import { IconPlus, initial, money, svg } from "./common";
import { tick } from "./haptic";
import { IconPresent, IconStamp, stampTermsText } from "./Stamps";

/** 满 $50.00 减 $5.00 */
export const spendText = (deal: Pick<SpendDeal, "min" | "off">): string => t("dealSpend", { min: money(deal.min), off: money(deal.off) });

/** What a code takes off: so much, or a share (9 折 / 10% off). */
export const codeTerms = (deal: Pick<CodeDeal, "off" | "percent">): string => (deal.percent ? t("dealPercent", { n: String((100 - deal.percent) / 10), p: String(deal.percent) }) : t("dealCents", { m: money(deal.off) }));

/** The same on a ticket, in whole dollars where it's whole: 减 $5, not 减 $5.00. */
const ticketTerms = (deal: Pick<CodeDeal, "off" | "percent">): string => (deal.percent ? codeTerms(deal) : t("dealCents", { m: plainDollars(deal.off) }));

const ZH = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];
const NTH = ["", "", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th"];

/** A good's 多件优惠: 第二件半价, 买二送一, 第二件 8 折 (Every 2nd half price, Buy 2 get 1 free, Every 2nd 20% off). */
export function multiText(multi: Multi): string {
  if (multi.pct === 100) return t("multiFree", { zh: ZH[multi.n - 1], n: multi.n - 1 });
  if (multi.pct === 50) return t("multiHalf", { zh: ZH[multi.n], nth: NTH[multi.n] });
  return t("multiOff", { zh: ZH[multi.n], nth: NTH[multi.n], zhe: String((100 - multi.pct) / 10), pct: multi.pct });
}

/** What a deal an order got is called among its sums. */
export const dealWords = (deal: Applied): string =>
  deal.kind === "code" && deal.code === GIFT_CODE
    ? t("dealGiftLine", { terms: codeTerms(deal) })
    : deal.kind === "multi"
      ? t("dealMultiLine", { deal: multiText({ n: deal.min, pct: deal.percent }), name: deal.name })
      : deal.kind === "shop"
        ? t("dealShopLine")
        : deal.kind === "spend"
          ? t("dealSpendLine", { deal: spendText(deal) })
          : deal.code === STAMP_CODE
            ? t("dealStampLine", { terms: codeTerms(deal) })
            : t("dealCodeLine", { code: deal.code, terms: codeTerms(deal) });
/** What an order got, a line each, among its sums (inside <dl class="sums">). */
export function DealLines({ deals }: { deals: readonly Applied[] }) {
  return (
    <>
      {deals.map((deal) => (
        <div key={`${deal.kind}:${deal.code}:${deal.name}`} class="sums-saved">
          <dt>{dealWords(deal)}</dt>
          <dd>−{money(deal.cents)}</dd>
        </div>
      ))}
    </>
  );
}

/** Where the goods stand against the 满减: what they get now, and what a little more would. */
export function SpendNudge({ deals, goods }: { deals: readonly SpendDeal[]; goods: number }) {
  const got = bestSpend(deals, goods);
  const next = nextSpend(deals, goods);
  if (!got && !next) return null;
  return (
    <p class="save-nudge">
      {got && <span class="save-got">{t("dealGot", { m: money(got.off) })}</span>}
      {next && <span>{t("dealMore", { m: money(next.need), off: money(next.off) })}</span>}
    </p>
  );
}

/** The same on the cart bar, where the goods are being picked: so much more for the next 满减, with how far along it is; the last one reached, what's off. */
export function DockGoal({ deals, goods }: { deals: readonly SpendDeal[]; goods: number }) {
  const got = bestSpend(deals, goods);
  const next = nextSpend(deals, goods);
  if (!got && !next) return null;
  return (
    <span class={next ? "dock-goal" : "dock-goal dock-goal-got"}>
      {next ? t("dealMore", { m: plainDollars(next.need), off: plainDollars(next.off) }) : t("dealGot", { m: plainDollars(got!.off) })}
      {next && <span class="dock-goal-track" style={{ "--fill": goods / (goods + next.need) }} aria-hidden="true" />}
    </span>
  );
}

/** A good the cart could take to reach what it's short of (凑单): its name, price as the page says it, picture, and what a tap adds. */
export interface FillGood {
  id: string;
  name: string;
  price: string;
  photo: string | null;
}

/**
 * 凑单, under the cart: what it's a little short of (a claimed coupon's says so here; the 满减's is
 * the line above), and a row of goods that fill it, the ones that fill it first, each added in a tap.
 */
export function FillUp({ goal, goods, onAdd }: { goal: { need: number; off: number; coupon: boolean }; goods: readonly FillGood[]; onAdd: (id: string) => void }) {
  if (!goods.length) return null;
  return (
    <section class="fill" aria-labelledby="fill-title">
      {goal.coupon && <p class="save-nudge">{t("couponMore", { m: money(goal.need), off: money(goal.off) })}</p>}
      <h3 class="fill-title" id="fill-title">
        {t("fillTitle")}
      </h3>
      <ul class="fill-row">
        {goods.map((good) => (
          <li key={good.id} class="fill-good">
            <span class="fill-pic">
              {good.photo ? <img src={photoUrl(good.photo, true)} alt="" decoding="async" loading="lazy" /> : <span class="good-initial">{initial(good.name)}</span>}
              <button type="button" class="fill-add" aria-label={t("fillAdd", { name: good.name })} onClick={() => onAdd(good.id)}>
                <IconPlus size={18} />
              </button>
            </span>
            <span class="fill-name">{good.name}</span>
            <span class="fill-price">{good.price}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A price tag, with its hole: 满减. */
const IconTag = ({ size = 18 }: { size?: number }) => svg(size, <path d="M12.200 4H5.500A1.500 1.500 0 0 0 4 5.500v6.700l7.800 7.800 8.200-8.200zM8.400 8.400h.01" />, 2.2);

/**
 * What a shop gives, in one strip of small tickets to swipe (a shop's page, a group buy's, a good's):
 * first its coupons to claim (codes its merchant shows: 公开领券), each with what it takes off, from
 * how much, and a stub to tap; checkout then uses the best one claimed by itself. Then its 满减, its
 * 集点卡 and its 邀请有礼, a name and a line each.
 */
export function Perks({ offerId, coupons = [], deals = [], stamps, invite }: { offerId?: string; coupons?: readonly Coupon[]; deals?: readonly SpendDeal[]; stamps?: StampTerms | null; invite?: InviteTerms | null }) {
  const [claimed, setClaimed] = useState(() => (offerId ? claimedCoupons(offerId) : []));
  const claims = offerId ? coupons : [];
  if (!claims.length && !deals.length && !stamps && !invite) return null;
  return (
    <ul class="coupons" data-scroll-row="perks">
      {claims.map((coupon) => {
        const have = claimed.includes(coupon.code);
        const terms = coupon.min ? t("couponMin", { m: plainDollars(coupon.min) }) : t("couponAny");
        return (
          <li key={coupon.code} class={coupon.gone && !have ? "coupon coupon-gone" : "coupon"}>
            <span class="coupon-off">{coupon.percent ? t("dealPercent", { n: String((100 - coupon.percent) / 10), p: String(coupon.percent) }) : plainDollars(coupon.off)}</span>
            <span class="coupon-terms">{terms}</span>
            <button
              type="button"
              class={have ? "coupon-take coupon-have" : "coupon-take"}
              disabled={have || coupon.gone}
              aria-label={t(have ? "couponHave" : coupon.gone ? "couponGoneLabel" : "couponTakeLabel", { what: `${ticketTerms(coupon)} · ${terms}` })}
              onClick={() => {
                setClaimed(claimCoupon(offerId!, coupon.code));
                tick();
              }}
            >
              {t(have ? "couponTaken" : coupon.gone ? "couponGone" : "couponTake")}
            </button>
          </li>
        );
      })}
      {deals.map((deal) => (
        <li key={deal.min} class="perk perk-deal">
          <IconTag />
          <span class="perk-words">
            <strong>{t("dealSpend", { min: plainDollars(deal.min), off: plainDollars(deal.off) })}</strong>
            <span>{t("perkAuto")}</span>
          </span>
        </li>
      ))}
      {stamps && (
        <li class="perk perk-stamp">
          <IconStamp size={18} />
          <span class="perk-words">
            <strong>{t("stampTag")}</strong>
            <span>{stampTermsText(stamps)}</span>
          </span>
        </li>
      )}
      {invite && (
        <li class="perk perk-stamp">
          <IconPresent size={18} />
          <span class="perk-words">
            <strong>{t("inviteTag")}</strong>
            <span>{inviteRewardText(invite)}</span>
          </span>
        </li>
      )}
    </ul>
  );
}

/**
 * 我的券: a coupon claimed on this phone, as a ticket: what it takes off and from how much, whose it
 * is (the shop, and a group buy's title and time left), and a stub to use it, on its group buy's
 * page or the shop's; one that can't be used any more says why, faded.
 */
export function MyCoupon({ offer, coupon, now }: { offer: CouponsPage["offers"][number]; coupon: Coupon; now: number }) {
  const usable = offer.open && !coupon.gone;
  const terms = coupon.min ? t("couponMin", { m: plainDollars(coupon.min) }) : t("couponAny");
  const where = offer.store ? offer.shop.name : `${offer.shop.name} · ${offer.title}`;
  return (
    <li class={usable ? "coupon coupon-mine" : "coupon coupon-mine coupon-gone"}>
      <span class="coupon-off">{coupon.percent ? t("dealPercent", { n: String((100 - coupon.percent) / 10), p: String(coupon.percent) }) : plainDollars(coupon.off)}</span>
      <span class="coupon-terms">{terms}</span>
      <span class="coupon-where">
        {where}
        {usable && !offer.store && ` · ${t("couponLeft", { left: leftText(offer.closesAt - now) })}`}
      </span>
      {usable ? (
        <a class="coupon-take" href={offer.store ? `${BASE}/s/${offer.shop.slug}` : `${BASE}/t/${offer.offerId}`} aria-label={t("couponUseLabel", { what: `${ticketTerms(coupon)} · ${terms}`, where })}>
          {t("couponUse")}
        </a>
      ) : (
        <span class="coupon-take coupon-have">{t(coupon.gone ? "couponGone" : "couponOver")}</span>
      )}
    </li>
  );
}

/** A code as checkout names it: the ones a phone's number has, by what they are (集点卡券, 店铺券); a typed one as typed. */
const codeName = (code: string): string => (code === STAMP_CODE ? t("stampCoupon") : code === GIFT_CODE ? t("giftCoupon") : code);

/** 店铺券 on 我的券: a coupon a shop sent this phone's number, from how much and through when, the shop's line under it; the way to the shop. */
export function GiftTicket({ gift }: { gift: GiftView }) {
  const terms = gift.min ? t("couponMin", { m: plainDollars(gift.min) }) : t("couponAny");
  // (邀请有礼's says why)
  const note = gift.invite ? t("giftInviteNote") : gift.note;
  return (
    <li class={`coupon coupon-mine coupon-gift${note ? " coupon-noted" : ""}`}>
      <span class="coupon-off">{plainDollars(gift.off)}</span>
      <span class="coupon-terms">{terms}</span>
      <span class="coupon-where">
        {t("giftFrom", { shop: gift.shop.name })} · {t("giftUntil", { date: dayText(gift.until) })}
      </span>
      {note && <span class="coupon-note">{note}</span>}
      <a class="coupon-take" href={`${BASE}/s/${gift.shop.slug}`} aria-label={t("giftUseLabel", { shop: gift.shop.name, what: `${ticketTerms({ off: gift.off, percent: 0 })} · ${terms}` })}>
        {t("couponUse")}
      </a>
    </li>
  );
}

/** What a code the server turned down was. */
export function codeTrouble(code: string): string {
  return t(code === "code" ? "errCode" : code === "codeused" ? "errCodeUsed" : code === "codeonce" ? "errCodeOnce" : code === "limit" ? "limit" : code === "network" ? "netDown" : "failed");
}

/**
 * Checkout's code: typed and checked with the server (it says what the code takes off and from how
 * much), then shown as what it is, to take back. `goods`: the cart's, against the code's minimum.
 */
export function CodeField({ offerId, phone, goods, applied, auto = false, problem, onApplied }: { offerId: string; phone: string; goods: number; applied: CodeCheck | null; auto?: boolean; problem: string | null; onApplied: (check: CodeCheck | null) => void }) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  async function apply() {
    if (busy || !typed.trim()) return;
    setBusy(true);
    setSaid(null);
    try {
      onApplied(await checkCode(offerId, typed, phone));
      setTyped("");
    } catch (e) {
      setSaid(codeTrouble(e instanceof ApiFail ? e.code : "failed"));
    }
    setBusy(false);
  }
  const trouble = said ?? problem;
  if (applied)
    return (
      <div class="field">
        <span class="field-label">{t("dealCodeLabel")}</span>
        <div class="save-code">
          <span class="item-tag item-tag-deal">
            {codeName(applied.code)} · {codeTerms(applied)}
          </span>
          <button type="button" class="link-btn" aria-label={t("dealCodeRemove", { code: codeName(applied.code) })} onClick={() => onApplied(null)}>
            {t("dealCodeOff")}
          </button>
        </div>
        {auto && <p class="hint">{t(applied.code === STAMP_CODE ? "stampAuto" : applied.code === GIFT_CODE ? "giftAuto" : "dealCodeAuto")}</p>}
        {goods < applied.min && <p class="problem">{t("dealCodeMin", { m: money(applied.min) })}</p>}
        {problem && goods >= applied.min && <p class="problem">{problem}</p>}
      </div>
    );
  return (
    <div class="field">
      <label class="field-label" for="deal-code">
        {t("dealCodeLabel")}
      </label>
      <div class="save-code">
        <input
          id="deal-code"
          type="text"
          name="code"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck={false}
          maxLength={24}
          placeholder={t("dealCodePlaceholder")}
          value={typed}
          aria-invalid={trouble ? "true" : undefined}
          onInput={(event) => {
            setTyped(event.currentTarget.value);
            setSaid(null);
          }}
          // (the keyboard's go key uses the code, not sends the order)
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            void apply();
          }}
        />
        <button type="button" class="btn btn-quiet" disabled={busy || !typed.trim()} onClick={() => void apply()}>
          {t("dealCodeApply")}
        </button>
      </div>
      {trouble && <p class="problem">{trouble}</p>}
    </div>
  );
}
