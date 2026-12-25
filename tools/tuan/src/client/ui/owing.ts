// Who owes what in a group buy, as the text its group chat is sent: what everybody in it comes to once a roster's been written
// down (贴名单, ChainSheet.tsx), and who still has to pay (催付款, OwedSheet.tsx).
import type { ShopCard } from "../../api";
import { maskName } from "../../engine/helpers";
import type { Unit } from "../../engine/types";
import { t } from "../i18n";
import { money, payLabels, qtyText } from "./common";

export interface Owes {
  /** the number they go by: their place in the list */
  n: number;
  name: string;
  /** their number's last four, or "": never written out, only to know the same person's orders by */
  tail?: string;
  due: number;
  /** something in it is still to be weighed: what it comes to isn't known */
  weigh: boolean;
  paid: boolean;
  /** they say they've paid, and the shop is still to find it (T150): nobody asks them again */
  claimed?: boolean;
  lines: readonly { name: string; unit: Unit; qty: number }[];
}
export interface OweList extends Pick<ShopCard, "pay" | "pays"> {
  shop: string;
  /** "" for a shop's own goods */
  title: string;
}

/** How a shop is paid, on one line: "e-Transfer pay@example.com、现金", and what it has written about it under that. */
export function payWords({ pay, pays }: Pick<ShopCard, "pay" | "pays">): string {
  const ways = (pays?.ways ?? []).map((way) => (way === "etransfer" && pays!.email ? `${t(payLabels[way])} ${pays!.email}` : way === "card" && pays!.cardFee ? t("payCardFee", { fee: pays!.cardFee / 100 }) : t(payLabels[way])));
  return [ways.join(t("homeAnd")), pay.trim()].filter(Boolean).join("\n");
}

/** Somebody's several orders on one line, with what they come to together: they'll pay once. */
function together(its: readonly Owes[]): (Omit<Owes, "n"> & { n: string })[] {
  const by = new Map<string, Owes[]>();
  for (const one of its) {
    const key = one.tail && one.name ? `${one.name.trim()} ${one.tail}` : `#${one.n}`;
    by.set(key, [...(by.get(key) ?? []), one]);
  }
  return [...by.values()].map((theirs) => ({ ...theirs[0], n: theirs.map((one) => one.n).join(t("homeAnd")), due: theirs.reduce((sum, one) => sum + one.due, 0), weigh: theirs.some((one) => one.weigh) }));
}

/** How many people that is. */
export const unpaidIn = (its: readonly Owes[]): number => together(its.filter((one) => !one.paid && !one.claimed)).length;

/** `unpaid`: only those who still have to pay, who and how much. Else everybody, with what they want and who has paid. `full`: names as they were given; or the first character of each. */
export function oweText(list: OweList, its: readonly Owes[], { unpaid, full = true }: { unpaid: boolean; full?: boolean }): string {
  const some = unpaid ? together(its.filter((one) => !one.paid && !one.claimed)) : its.map((one) => ({ ...one, n: String(one.n) }));
  const claims = unpaid ? together(its.filter((one) => !one.paid && one.claimed)) : [];
  const pay = payWords(list);
  const head = list.title ? t(unpaid ? "owHead" : "owHeadAll", { shop: list.shop, title: list.title, n: some.length }) : t(unpaid ? "owHeadShop" : "owHeadShopAll", { shop: list.shop, n: some.length });
  return [
    head,
    ...some.map(({ n, name, due, weigh, paid, lines }) => {
      const who = { n, name: full ? name.trim() : maskName(name), m: weigh ? t("owWeigh") : money(due), goods: lines.map((line) => `${line.name} ×${qtyText(line.unit, line.qty)}`).join(t("homeAnd")) };
      return t(unpaid ? "owLine" : paid ? "owLinePaid" : "owLineGoods", who).replace(/ {2,}/g, " ");
    }),
    ...(claims.length ? [t("owClaims", { who: claims.map(({ n, name }) => `${n}. ${full ? name.trim() : maskName(name)}`).join(t("homeAnd")) })] : []),
    ...(pay ? [t("owPay", { pay })] : []),
    ...(unpaid ? [t("owNote")] : []),
  ].join("\n");
}
