// The merchant's sheets, counted from the orders themselves: what to get ready (every item, added
// up) and what goes where (the same, one pickup point or delivery area at a time). Orders that were
// cancelled count for nothing.
import { taxesOf, type Taxes } from "./tax";
import { caseFill, type CaseFill } from "./cases";
import { mealTotals, type MealLine, type MealTotal } from "./meal";
import { lineAmount } from "./money";
import { weighed, type How, type OfferBook, type Order, type OrderLine, type Unit } from "./types";

export interface ItemTotal {
  itemId: string;
  name: string;
  unit: Unit;
  /** how much was ordered, in thousandths of the unit */
  qty: number;
  /** weighed items: what the scale said, once every order's share is weighed; else null */
  actual: number | null;
  /** how many orders have it */
  orders: number;
  /** cents, as ordered */
  amount: number;
  /** an item that comes only by the case: how far the orders fill it (on the list of what to get ready only) */
  case: CaseFill | null;
  /** 套餐: what's in one, as the orders have it */
  meal?: MealLine[];
}

export interface PlaceTotal {
  how: How;
  /** the pickup point's or the delivery area's id */
  id: string;
  /** as the merchant wrote it */
  name: string;
  orders: number;
  /** cents: goods as ordered, and delivery */
  goods: number;
  fee: number;
  items: ItemTotal[];
}

export interface Summary {
  /** orders that stand */
  orders: number;
  cancelled: number;
  pieces: number;
  /** cents, as ordered: goods, delivery, what deals took off, and what was given back for problems (退款入账) */
  goods: number;
  fee: number;
  off: number;
  refunded: number;
  /** cents due across standing orders, using the estimate only until weighed */
  total: number;
  /** orders marked paid, and what those come to (the weighed amount where there is one) */
  paid: number;
  paidTotal: number;
  /** orders handed over */
  picked: number;
  /** orders with something still to weigh */
  unweighed: number;
  items: ItemTotal[];
  places: PlaceTotal[];
  /** 套餐拆开: each 套餐 line's total across them, with the same-named good bought alone */
  meals: MealTotal[];
}

type OrderAmount = Pick<Order, "goods" | "fee" | "final" | "off"> & Partial<Pick<Order, "gst" | "pst" | "tip">> & { lines?: readonly OrderLine[] };

/** Keep goods as ordered and final unset until every weight is known. Then its taxes and its tip (T73), as kept with it. */
export function grossOf(order: OrderAmount): number {
  const extra = (order.gst ?? 0) + (order.pst ?? 0) + (order.tip ?? 0);
  if (order.final !== null) return Math.max(0, order.final - order.off) + extra;
  const estimate = order.lines?.reduce((sum, line) => sum + lineAmount(line.price, line.actual ?? line.qty), 0) ?? order.goods;
  return Math.max(0, estimate + order.fee - order.off) + extra;
}

/** 税 (T73): an order's GST and PST on its lines as they stand (weighed or as ordered), at the rates it was charged. */
export function taxesNow(order: Pick<Order, "off" | "fee" | "rates" | "lines">): Taxes {
  if (!order.rates) return { gst: 0, pst: 0 };
  return taxesOf(order.lines.map((line) => ({ amount: lineAmount(line.price, line.actual ?? line.qty), taxed: line.taxed ?? 0 })), order.off, order.fee, order.rates);
}

/** What an order comes to: that, less what its shop gave back for a problem with it (退款入账, src/engine/issue.ts). */
export const dueOf = (order: OrderAmount & { refunded?: number }): number => Math.max(0, grossOf(order) - (order.refunded ?? 0));

/** Compare the original checkout estimate with the current scale entries, even on a re-weigh. */
export function weighPreview(order: Pick<Order, "goods" | "fee" | "off" | "refunded" | "lines" | "gst" | "pst" | "tip" | "rates">, weights: readonly Pick<OrderLine, "itemId" | "actual">[]) {
  const asOrdered = order.lines.map((line) => ({ ...line, actual: null }));
  const checkout = dueOf({ goods: order.goods, fee: order.fee, off: order.off, final: null, tip: order.tip, ...taxesNow({ ...order, lines: asOrdered }) });
  const readings = new Map(weights.map(({ itemId, actual }) => [itemId, actual]));
  const lines = order.lines.map(line => readings.has(line.itemId) ? { ...line, actual: readings.get(line.itemId) ?? null } : line);
  // (税: on what the scale says, T73)
  const due = dueOf({ ...order, lines, final: null, ...(order.rates ? taxesNow({ ...order, lines }) : {}) });
  return { checkout, due, delta: due - checkout, estimate: lines.some(line => weighed(line.unit) && line.actual === null) };
}

/** Lines added up item by item, listed in the group buy's own order (anything no longer listed comes last, as ordered). */
function totals(lines: readonly { line: OrderLine }[], book: OfferBook): ItemTotal[] {
  const byItem = new Map<string, ItemTotal & { waiting: boolean }>();
  for (const { line } of lines) {
    // The id survives edits. The line keeps the name and variant sold at the time.
    const key = `${line.itemId}:${line.name}`;
    let sum = byItem.get(key);
    if (!sum) byItem.set(key, (sum = { itemId: line.itemId, name: line.name, unit: line.unit, qty: 0, actual: weighed(line.unit) ? 0 : null, orders: 0, amount: 0, case: null, waiting: false, ...(line.meal?.length ? { meal: line.meal } : {}) }));
    sum.qty += line.qty;
    sum.orders += 1;
    sum.amount += lineAmount(line.price, line.qty);
    if (weighed(line.unit)) {
      if (line.actual === null) sum.waiting = true;
      else sum.actual! += line.actual;
    }
  }
  const place = new Map(book.items.map((item, at) => [item.id, at]));
  return [...byItem.values()]
    .map(({ waiting, ...sum }) => ({ ...sum, actual: waiting ? null : sum.actual }))
    .sort((a, b) => (place.get(a.itemId) ?? Infinity) - (place.get(b.itemId) ?? Infinity));
}

export function summarize(book: OfferBook, orders: readonly Order[]): Summary {
  const standing = orders.filter((order) => order.status !== "cancelled");
  const linesOf = (some: readonly Order[]) => some.flatMap((order) => order.lines.map((line) => ({ line })));

  const places: PlaceTotal[] = [];
  const add = (how: How, id: string, name: string) => {
    const there = standing.filter((order) => order.how === how && (how === "pickup" ? order.pickupId : order.ruleId) === id);
    if (!there.length) return;
    places.push({ how, id, name, orders: there.length, goods: there.reduce((sum, o) => sum + o.goods, 0), fee: there.reduce((sum, o) => sum + o.fee, 0), items: totals(linesOf(there), book) });
  };
  for (const point of book.points) add("pickup", point.id, point.name);
  for (const rule of book.rules) add("delivery", rule.id, rule.label);

  const paid = standing.filter((order) => order.paidAt !== null);
  const goods = standing.reduce((sum, order) => sum + order.goods, 0);
  const fee = standing.reduce((sum, order) => sum + order.fee, 0);
  const off = standing.reduce((sum, order) => sum + order.off, 0);
  // 退款入账: what was given back for problems with them
  const refunded = standing.reduce((sum, order) => sum + order.refunded, 0);
  return {
    orders: standing.length,
    cancelled: orders.length - standing.length,
    pieces: standing.reduce((sum, order) => sum + order.pieces, 0),
    goods,
    fee,
    off,
    refunded,
    total: standing.reduce((sum, order) => sum + dueOf(order), 0),
    paid: paid.length,
    paidTotal: paid.reduce((sum, order) => sum + dueOf(order), 0),
    picked: standing.filter((order) => order.pickedAt !== null).length,
    unweighed: standing.filter((order) => order.final === null).length,
    items: totals(linesOf(standing), book).map((sum) => {
      const size = book.items.find((item) => item.id === sum.itemId)?.case ?? null;
      return size === null ? sum : { ...sum, case: caseFill(size, sum.qty) };
    }),
    places,
    meals: mealTotals(linesOf(standing).map(({ line }) => line)),
  };
}

/** 有一样没货了 (T198, src/engine/short.ts): cents a shop still has to give back on an order that was paid for, and then some of it wasn't there, or it was called off. */
export const owesBack = ({ short }: Pick<Order, "short">): number => (short?.back && !short.backAt ? short.back : 0);

/** Set by the store when weighing invalidated the merchant's paid mark. */
export const amountChanged = (order: Order & { amountChanged?: boolean }): boolean => order.amountChanged === true;
/** …and by how much (T204): cents still to come from its buyer, or (less than nothing) to go back to them; null where it isn't known what they paid. */
export const stillToCome = (order: OrderAmount & Partial<Pick<Order, "had">> & { refunded?: number }): number | null => (order.had ? dueOf(order) - order.had.cents : null);

/** A short packing total per unit. Individual goods and options stay separate in place.items. */
export function stopQuantities(place: PlaceTotal): [Unit, number][] {
  const quantities = new Map<Unit, number>();
  for (const { unit, qty } of place.items) quantities.set(unit, (quantities.get(unit) ?? 0) + qty);
  return [...quantities];
}
