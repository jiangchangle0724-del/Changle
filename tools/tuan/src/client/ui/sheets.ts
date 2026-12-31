// The merchant's two sheets as plain text, for the copy buttons: paste into WeChat, a note, a
// spreadsheet cell. The numbers are the server's own sums (src/engine/summary.ts); this only lays
// them out, in the reader's language.
//   What to get ready: every item, added up.
//   What goes where: one pickup point or delivery area at a time: what to bring there, then who
//   gets what. A pickup line carries the last four digits of the buyer's phone number (such a
//   list is often posted in the group); a delivery line carries the whole number and the address,
//   which the driver needs.
import type { MyOfferPage as OfferResponse } from "../../api";
import type { CaseFill } from "../../engine/cases";
import { dollars } from "../../engine/money";
import { phoneText, tailOf } from "../../engine/phone";
import { bagsOf } from "../../engine/party";
import { askedOf, comesFor } from "../../engine/present";
import { dueOf, type ItemTotal, type PlaceTotal } from "../../engine/summary";
import { weighed, type Order, type OrderLine, type Unit } from "../../engine/types";
import { amountOf, t } from "../i18n";

export type MyOfferPage = OfferResponse<Order>;

export const orderPhone = (order: Order, mask = false): string =>
  order.how === "pickup" || order.phone.length === 4 ? (mask ? "···· " : "") + tailOf(order.phone) : phoneText(order.phone);

// (a phone number as people write one: src/engine/phone.ts, which a buyer's checkout uses too)
export { phoneText };
/** The number as a phone dials it. */
export const phoneLink = (digits: string): string => `tel:+${digits.length === 10 ? `1${digits}` : digits}`;

/** How far an item's orders fill its cases (src/engine/cases.ts): "满 1 箱，第 2 箱还差 6 lb". */
export const caseText = (unit: Unit, fill: CaseFill): string =>
  fill.short === 0 ? t("sheetCaseFull", { n: fill.full }) : fill.full === 0 ? t("sheetCaseFirst", { n: amountOf(unit, fill.short) }) : t("sheetCaseNext", { full: fill.full, next: fill.full + 1, n: amountOf(unit, fill.short) });

const totalLine = (item: ItemTotal): string =>
  `${item.name} × ${amountOf(item.unit, item.qty)}${item.actual !== null && weighed(item.unit) ? `（${t("weighed", { w: amountOf(item.unit, item.actual) })}）` : ""}${item.case ? `（${caseText(item.unit, item.case)}）` : ""}`;
const orderLine = (line: OrderLine): string => `${line.name} × ${amountOf(line.unit, line.qty)}${line.actual !== null ? `（${t("weighed", { w: amountOf(line.unit, line.actual) })}）` : ""}`;

/** What a set of orders comes to: each at its weighed amount once it has one, else as ordered. */
export const dueAll = (orders: readonly Order[]): number => orders.reduce((sum, order) => sum + dueOf(order), 0);

/** How a place's goods go: picked up, delivered to an area, or by post (a delivery whose rule is a way of posting). */
export const wayOf = (page: MyOfferPage, how: Order["how"], id: string | null): "pickup" | "delivery" | "post" => (how === "delivery" && page.rules.find((rule) => rule.id === id)?.kind === "post" ? "post" : how);

/** The orders that stand at one pickup point or in one delivery area, in the order they came. */
export const ordersAt = (page: MyOfferPage, how: Order["how"], id: string): Order[] => page.orders.filter((order) => order.status !== "cancelled" && order.how === how && (how === "pickup" ? order.pickupId : order.ruleId) === id);

/** The sheets' first two lines: what it is, which sheet and how many orders (a shop's own goods: the ones still to hand over). */
const headOf = (page: MyOfferPage, sheet: "tabGoods" | "tabPlaces", n = page.summary.orders): string[] =>
  page.offer.kind === "store" ? [t("shopGoods"), `${t(sheet)} · ${t("sheetPending", { n })}`] : [page.offer.title, `${t(sheet)} · ${t("placeOrders", { n })}`];

export function goodsText(page: MyOfferPage): string {
  const { summary } = page;
  return [
    ...headOf(page, "tabGoods"),
    "",
    ...summary.items.map(totalLine),
    "",
    `${t("goodsAsOrdered")} ${dollars(summary.goods)}`,
    ...(summary.fee ? [`${t("sheetFees")} ${dollars(summary.fee)}`] : []),
    ...(summary.off ? [`${t("sheetOff")} −${dollars(summary.off)}`] : []),
    `${t(summary.unweighed ? "dueEstimate" : "due")} ${dollars(dueAll(page.orders.filter((order) => order.status !== "cancelled")))}`,
  ].join("\n");
}

export function placeText(page: MyOfferPage, place: PlaceTotal): string {
  const out = headOf(page, "tabPlaces", place.orders);
  out.push("", `【${t(wayOf(page, place.how, place.id))} · ${place.name}】${t("placeOrders", { n: place.orders })}`, ...place.items.map(totalLine), "");
  for (const order of ordersAt(page, place.how, place.id)) {
    // (送礼物, T158: whoever comes for it, or is home; and that it's a gift)
    const who = { ...order, ...comesFor(order) };
    const note = askedOf(order);
    out.push(`${order.seq}. ${who.name ? who.name + " " : ""}${orderPhone(who)}：${order.lines.map(orderLine).join("、")}`);
    if (order.to) out.push(`   ${[t("giftBy", { name: order.name || `#${order.seq}` }), order.to.words && t("giftCard", { words: order.to.words.replace(/\s*\n\s*/g, " ") }), t("giftNoPrice")].filter(Boolean).join(" · ")}`);
    if (place.how === "delivery" && order.address) out.push(`   ${t("sheetAddress")}：${order.address.replace(/\s*\n\s*/g, " ")}`);
    // (一起点, T169: whose bag each thing goes in)
    const bags = bagsOf(order);
    if (bags.length > 1) out.push(`   ${t("pyOrder", { n: bags.length })}`, ...bags.map(({ name, lines }, n) => `   · ${t("pyHad", { name: name || t("pyNth", { n: n + 1 }), goods: lines.map((line) => `${line.name} × ${amountOf(line.unit, line.qty)}`).join(t("homeAnd")) })}`));
    if (note) out.push(`   ${t("orderNote", { note: note.replace(/\s*\n\s*/g, " ") })}`);
  }
  return out.join("\n");
}
