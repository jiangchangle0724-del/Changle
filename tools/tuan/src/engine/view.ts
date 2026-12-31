// Who is shown what. A group buy's page is public: the goods, how much is left, and a list of who's
// in (as the merchant chose to show it). A buyer's phone number and address go to the buyer and to
// the merchant, nobody else.
import { goodTaxes } from "./tax";
import { announcedNow } from "./announce";
import { paceOf } from "./answers";
import { awaySaid, type Away } from "./away";
import { healthOf } from "./badges";
import { perDay } from "./days";
import { slotDays, slotOf } from "./slots";
import type { BuyerOrder, OfferPage, OfferState, OrderPage, RosterRow, ShopCard } from "../api";
import { couponsOf, hasCodes, spendSteps } from "./deals";
import { lineAmount } from "./money";
import { isSoon, opensAhead } from "./opens";
import { awayFor, buyerMayChange, isOpen, leftOf } from "./order";
import { tailOf } from "./phone";
import { pricedAt } from "./sale";
import type { OfferBook, Order, Shop } from "./types";

/** A shop as anyone sees it (店铺公告: its notice only while it hangs). */
/** 休息几天 (T112): the days it's away, where everybody's told by now. */
export const awayOf = (shop: Pick<Shop, "away">, now: number): { away?: Away } => {
  const away = awaySaid(shop.away, now);
  return away ? { away } : {};
};
/** 一般多久确认 (T188), where there's enough to say it. */
export const paceIn = (shop: Pick<Shop, "answers">): Pick<ShopCard, "pace"> => {
  const pace = paceOf(shop.answers);
  return pace ? { pace } : {};
};
export const cardOf = (shop: Shop, now: number): ShopCard => ({ demo: shop.demo ?? false, slug: shop.slug, name: shop.name, kind: shop.kind, about: shop.about, contact: shop.contact, pay: shop.pay, pays: shop.pays, permit: shop.permit, permits: shop.permits, tagline: shop.tagline, look: shop.look, stamps: shop.stamps ?? null, invite: shop.invite ?? null, notice: announcedNow(shop.notice, now), ...awayOf(shop, now), ...(healthOf(shop.permits, shop.permit, shop.checkedAt ?? null) === 2 ? { permitChecked: true as const } : {}), ...paceIn(shop) });

/** paused: its shop isn't taking orders; soon: 定时开团, put up and still to open (src/engine/opens.ts). */
export const stateOf = (book: Pick<OfferBook, "shop" | "offer">, now: number): OfferState => (book.shop.status !== "live" ? "paused" : isOpen(book, now) ? "open" : isSoon(book.offer, now) ? "soon" : "closed");

/** One order's line in the public list. */
export type RosterEntry = Pick<Order, "seq" | "name" | "pieces">;
/** The list has the latest of them, however many there are. */
export const ROSTER_SHOWN = 100;

const taxedOf = (taxed: number) => (taxed ? { taxed } : {});

/** The group buy's own page. `standing`: its orders that stand, the latest of them at least (ROSTER_SHOWN), in the order they came; `uses`: how many of them have each code; `orders`: how many stand in all. */
export function offerPage(book: OfferBook, standing: readonly RosterEntry[], now: number, uses: Readonly<Record<string, number>> = {}, slotTaken: ReadonlyMap<number, number> = new Map(), sold: ReadonlyMap<string, number> = new Map(), orders = standing.length, /** how much of each such good its orders hold for a day (T156) */ held: ReadonlyMap<string, ReadonlyMap<string, number>> = new Map()): OfferPage {
  const { shop, offer } = book;
  const shelf = offer.kind === "store";
  const roster: RosterRow[] = offer.roster === "off" ? [] : standing.map((order) => ({ seq: order.seq, name: (offer.roster === "names" && order.name) || null, pieces: order.pieces }));
  return {
    shop: cardOf(shop, now),
    offer: { id: offer.id, kind: offer.kind, title: offer.title, note: offer.note, closesAt: offer.closesAt, opensAt: opensAhead(offer, now), state: stateOf(book, now), roster: offer.roster, arrived: offer.arrived, ...(offer.weekly ? { weekly: true as const } : {}) },
    items: book.items.map((item) => ({
      id: item.id,
      section: item.section,
      name: item.name,
      variant: item.variant,
      detail: item.detail,
      photo: item.photo,
      photos: item.photos,
      // (on sale, its sale's price, its price struck through: src/engine/sale.ts)
      ...pricedAt(item, now),
      multi: item.multi,
      unit: item.unit,
      step: item.step,
      least: item.least,
      left: leftOf(item),
      perBuyer: item.perBuyer,
      // (how much the orders hold: only where it fills a case, which is the point of showing it)
      case: item.case,
      held: item.case === null ? null : item.sold,
      allergens: item.allergens,
      // (套餐: what's in it, src/engine/meal.ts)
      ...(item.meal?.length ? { meal: item.meal } : {}),
      // (税, T73: what it's charged, as the merchant ticked it or as the shop's way has it)
      ...taxedOf(goodTaxes(item.taxed, shop.pays?.tax, shop.kind)),
      // (每天自动补, T126: sold out today, it says when there's more; 每天最多做几份, T156: what's left on the days some is spoken for)
      ...(item.daily && shelf ? { daily: item.daily } : {}),
      ...(shelf && perDay(item) && held.has(item.id) ? { leftOn: Object.fromEntries([...held.get(item.id)!].map(([day, qty]) => [day, Math.max(0, item.daily! - qty)])) } : {}),
      // (哪几天有, T155)
      ...(item.days && shelf ? { days: item.days } : {}),
      // (已售: the orders at its shop that had a good of its name, from any group buy)
      ordered: sold.get(item.name) ?? 0,
    })),
    points: book.points,
    rules: book.rules,
    deals: spendSteps(book.deals),
    codes: hasCodes(book.deals),
    coupons: couponsOf(book.deals, uses),
    roster,
    orders,
    // (预约时间: the times that can be booked now; a plan with none left says so as an empty list)
    slots: offer.slots ? slotDays(offer.slots, now, slotTaken, false, awayFor(book)) : null,
    now,
  };
}

export function buyerOrder(order: Order): BuyerOrder {
  return {
    code: order.code,
    seq: order.seq,
    name: order.name,
    tail: tailOf(order.phone),
    wechat: order.wechat,
    how: order.how,
    // (送礼物, T158: what whoever took it typed is between them and the shop)
    address: order.to?.took ? "" : order.address,
    note: order.note,
    ...(order.to ? { to: { name: order.to.name, words: order.to.words, phone: order.to.took ? "" : order.to.phone, took: order.to.took } } : {}),
    status: order.status,
    paid: order.paidAt !== null,
    paidAt: order.paidAt,
    picked: order.pickedAt !== null,
    pickedAt: order.pickedAt,
    track: order.track,
    goods: order.goods,
    fee: order.fee,
    final: order.final,
    refunded: order.refunded,
    ...(order.had && { had: order.had.cents }),
    off: order.off,
    deals: order.deals,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    // (weighed, it's what the scale says: its lines add up to what's due, T149)
    lines: order.lines.map((line) => ({ ...line, amount: lineAmount(line.price, line.actual ?? line.qty) })),
    slot: slotOf(order),
    // (我到了: when its buyer said they were at the pickup point, or null)
    here: order.hereAt ?? null,
    ...(order.ref ? { ref: order.ref } : {}),
    // (税和小费, T73: only where there are any)
    ...(order.rates ? { gst: order.gst ?? 0, pst: order.pst ?? 0, tip: order.tip ?? 0, rates: order.rates } : {}),
    ...(order.short ? { short: order.short } : {}),
    ...(order.ifOut ? { ifOut: order.ifOut } : {}),
  };
}

/** 预约时间: an order's time, or null. */

/** An order's own page, for whoever holds its code and the phone number's last four digits. */
export function orderPage(book: OfferBook, order: Order, now: number): OrderPage {
  const { shop, offer } = book;
  const { wechat, phone, email, instagram, color, logo } = shop.look;
  const buyers = buyerOrder(order);
  const photos = new Map(book.items.map((item) => [item.id, item.photo]));
  return {
    order: { ...buyers, lines: buyers.lines.map((line) => ({ ...line, photo: photos.get(line.itemId) ?? null })) },
    offer: { id: offer.id, kind: offer.kind, title: offer.title, closesAt: offer.closesAt, state: stateOf(book, now), arrived: offer.arrived },
    shop: {
      slug: shop.slug, name: shop.name, contact: shop.contact, pay: shop.pay, invite: shop.invite ?? null,
      pays: shop.pays, permits: shop.permits, permit: shop.permit || undefined,
      // (示例店, T72: its orders are only a demo)
      ...(shop.demo ? { demo: true } : {}),
      // (一般多久确认, T188: while it waits for the shop's word)
      ...(order.status === "new" ? paceIn(shop) : {}),
      look: wechat || phone || email || instagram ? { wechat, phone, email, instagram } : undefined,
      color,
      logo,
      // (休息几天, T112: with no time of its own, they'd come on a day nobody's there. One with a time stands as it was set)
      ...(offer.kind === "store" && order.slotAt == null && order.pickedAt == null && order.status !== "cancelled" ? awayOf(shop, now) : {}),
    },
    point: book.points.find((p) => p.id === order.pickupId) ?? null,
    rule: book.rules.find((r) => r.id === order.ruleId) ?? null,
    mayChange: buyerMayChange(book, order, now),
    ...(order.short && order.status !== "cancelled" && order.paidAt === null && order.pickedAt === null ? { mayCancel: true as const } : {}),
    now,
  };
}
