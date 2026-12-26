// What only 我的 asks and keeps: the cards and coupons of its shops, the goods kept, an account's orders.
import { type CouponsPage, type LookPage, type NewsPage, type MineCard, type AccountOrders } from "../api";
import { CODE_RE } from "../engine/deals";
import { OFFER_RE } from "../engine/ids";
import { type KeptGood, ask, buyerRead, claimedAll, keptGoods, myOrders, write } from "./api";

/** Every coupon this phone claimed (我的券), by group buy: the last 40 group buys with any. */
export const claimedEvery = (): { offerId: string; codes: string[] }[] =>
  Object.entries(claimedAll())
    .map(([offerId, codes]) => ({ offerId, codes: codes.filter((code) => CODE_RE.test(code)) }))
    .filter((one) => OFFER_RE.test(one.offerId) && one.codes.length)
    .slice(-40);
/** The coupons this phone claimed, as they stand now. */
export const lookCoupons = buyerRead((offers: { offerId: string; codes: string[] }[]): Promise<CouponsPage> => ask("/coupons/look", { method: "POST", body: { offers } }));
/** Let claimed coupons go (they can't be used any more): what's claimed then. */
export function dropClaimed(gone: { offerId: string; code: string }[]): { offerId: string; codes: string[] }[] {
  const all = claimedAll();
  for (const { offerId, code } of gone) {
    all[offerId] = (all[offerId] ?? []).filter((one) => one !== code);
    if (!all[offerId].length) delete all[offerId];
  }
  write("tuan.coupons", JSON.stringify(all));
  return claimedEvery();
}
/** Goods this phone kept or looked at, as they stand now: as many as one look may ask for (src/server/worker.ts). */
export const LOOK_MAX = 60;
export const lookGoods = buyerRead((goods: { offerId: string; itemId: string }[]): Promise<LookPage> => ask("/goods/look", { method: "POST", body: { goods } }));
/** How long a good back in stock says 到货了: three days from when it was seen back. */
export const BACK_MS = 3 * 86_400_000;
/**
 * The kept goods once looked at (`looked`: as lookGoods gave them, in the same order): one that was
 * out and can be had now came back (noted when, for 到货了); one that can't be had now is out.
 */
export function markLooked(looked: LookPage["goods"], now = Date.now()): KeptGood[] {
  const goods = keptGoods();
  const marked = goods.map((good, at) => {
    const seen = looked[at];
    if (!seen) return good;
    if (!seen.left) return { ...good, out: true, back: undefined };
    return good.out ? { ...good, out: false, back: now } : good.back && now - good.back > BACK_MS ? { ...good, back: undefined } : good;
  });
  write("tuan.goods", JSON.stringify(marked));
  return marked;
}
/** What's new at the shops this phone kept. */
export const shopNews = buyerRead((slugs: string[]): Promise<NewsPage> => ask("/shops/news", { method: "POST", body: { slugs } }));
/** Where this phone's orders stand, as just asked, kept with each. */
export function keepStands(cards: readonly MineCard[]): void {
  const now = new Map(cards.map((card) => [card.code, card]));
  write("tuan.orders", JSON.stringify(myOrders().map((order) => ({ ...order, card: now.get(order.code) ?? order.card }))));
}
/** The orders of the account signed in on this phone, placed from any phone; the ones placed here before signing in join them. */
export const accountOrders = (): Promise<AccountOrders> => ask("/orders/account", { method: "POST", body: { orders: myOrders().map(({ code, tail }) => ({ code, tail })) }, account: true });
