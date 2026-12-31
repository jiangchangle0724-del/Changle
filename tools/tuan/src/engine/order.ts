// Taking an order: what a buyer's phone sent, checked against the group buy as it stands, and
// priced. Pure rules; the server keeps the result (src/server/store.ts).
import { isAway, type Away } from "./away";
import type { MealLine } from "./meal";
import { vancouverDay, vancouverTime } from "./time";
import { hadAt, perDay } from "./days";
import { slotDays, slotFor, slotOf } from "./slots";
import { STAMP_CODE, stampDeal, type StampTerms } from "./stamps";
import { GIFT_CODE, giftDeal, type Gift } from "./gifts";
import { codeDeal, dealsFor, typedCode, type Applied, type CodeDeal, type SpendDeal } from "./deals";
import { finalGoods, goodsOf, lineAmount, piecesOf, QTY_MAX } from "./money";
import { centsOf, multiFor, multiKey } from "./multi";
import { phoneDigits, phoneKey } from "./phone";
import { priceAt } from "./sale";
import { readIfOut, type IfOut } from "./short";
import { asCompared, cleanLine, cleanLines } from "./text";
import { goodTaxes, ratesOf, readTip, taxesOf, type Rates } from "./tax";
import { fullName, weighed, type DeliveryRule, type PickupPoint, type How, type Item, type OfferBook, type OfferKind, type Order, type Unit } from "./types";

export const NAME_MAX = 30;
export const WECHAT_MAX = 40;
export const ADDRESS_MAX = 200;
export const NOTE_MAX = 300;
/** The most different things in one order. */
export const LINES_MAX = 60;
/** Orders one phone number may have standing in one offer. */
export const ORDERS_PER_PHONE = 5;
/** Orders one group buy takes, cancelled ones included. */
export const ORDERS_MAX = 500;

/** Edits keep the original order's day. Only item limits use this window. */
export function orderLimits(kind: OfferKind, createdAt: number) {
  if (kind === "group") return { max: ORDERS_MAX, outstandingOnly: false, day: null };
  const from = vancouverTime(vancouverDay(createdAt), 0);
  return { max: null, outstandingOnly: true, day: { from, until: from + 86_400_000 } };
}
export type OrderLimits = ReturnType<typeof orderLimits>;

/** Made by the buyer's phone, one per order it sends: sending it twice makes one order (the server checks it, not takeOrder). */
export const KEY_RE = /^[A-Za-z0-9_-]{16,64}$/;
/** …and for an order that comes of a link (送礼物, 一起点) the server's own, of that link: everybody it was sent to knows it, so none of their phones may send one like it. */
export const linkKey = (kind: "present" | "party", token: string): string => `${kind}-${token}`;
export const isLinkKey = (key: string): boolean => /^(?:present|party)-/.test(key);

export interface PricedLine {
  itemId: string;
  name: string;
  unit: Unit;
  price: number;
  qty: number;
  /** 套餐: its lines, kept with the order */
  meal?: MealLine[];
  /** 税 (T73): the taxes it's charged, GST 1, PST 2 (src/engine/tax.ts); absent: none */
  taxed?: number;
}

/** The displayed cart uses current unit prices. Only checkout can add a code and a delivery fee. */
export function priceCart<T extends Pick<Item, "id" | "name" | "variant" | "unit" | "price" | "multi">>(
  items: readonly T[], cart: Readonly<Record<string, number>>, deals: readonly SpendDeal[],
) {
  const lines = items.filter(item => cart[item.id] > 0).map(item => ({
    item, qty: cart[item.id], amount: lineAmount(item.price, cart[item.id]),
  }));
  const goods = lines.reduce((sum, line) => sum + line.amount, 0);
  const multi = multiFor(lines.map(({ item }) => ({ ...item, name: fullName(item) })), id => cart[id]);
  const left = goods - centsOf(multi);
  const discounts = (code: CodeDeal | null) => [...multi, ...dealsFor(deals, left, code).applied];
  const total = goods - centsOf(discounts(null));
  const pieces = piecesOf(lines.map(({ item, qty }) => ({ unit: item.unit, qty })));
  const estimate = lines.some(({ item }) => weighed(item.unit));
  return { lines, goods, left, total, pieces, estimate, discounts };
}

/** An order ready to keep. */
export interface Taken {
  point: PickupPoint | null;
  rule: DeliveryRule | null;
  /** Same booking, including an order that originally booked no time. */
  kept: boolean;
  ok: true;
  name: string;
  phone: string;
  phoneKey: string;
  wechat: string;
  how: How;
  pickupId: string | null;
  ruleId: string | null;
  address: string;
  note: string;
  lines: PricedLine[];
  /** cents: the goods as ordered */
  goods: number;
  /** cents: delivery */
  fee: number;
  /** cents: goods and fee, when nothing in it waits for the scale; else null */
  final: number | null;
  /** cents the deals take off, what they are, and the code it has ("" for none) */
  off: number;
  deals: Applied[];
  dealCode: string;
  pieces: number;
  /** 预约时间: the time booked, or none (no plan, or mailed) */
  slot: { at: number; end: number } | null;
  /** 税和小费 (T73, src/engine/tax.ts): cents of GST and PST on it, the tip, and the rates charged */
  gst: number;
  pst: number;
  tip: number;
  rates: Rates;
  /** 万一没货 (T199): what they'd like then */
  ifOut: IfOut;
}

type Breakdown = Pick<Taken, "lines" | "deals" | "goods" | "fee" | "point" | "rule" | "slot"> & Partial<Pick<Taken, "gst" | "pst" | "tip">>;
export interface Quote extends Breakdown {
  version: 1;
  total: number;
}

/**
 * Construct from the displayed amounts on the phone, independently from repriced lines on the server.
 * (税和小费, T73: in it only where there are any, so a shop that charges none quotes as before.)
 */
export function quoteOf({ lines, deals, goods, fee, point, rule, slot, gst = 0, pst = 0, tip = 0 }: Breakdown): Quote {
  return {
    version: 1, lines, deals, goods, fee, point, rule, slot,
    ...(gst || pst ? { gst, pst } : {}),
    ...(tip ? { tip } : {}),
    total: goods + fee - centsOf(deals) + gst + pst + tip,
  };
}

/** Compare JSON by the server's shape. Object key order is immaterial and untrusted nesting is bounded by that shape. */
function matches(sent: unknown, expected: unknown): boolean {
  if (sent === expected) return true;
  if (!expected || typeof expected !== "object" || !sent || typeof sent !== "object") return false;
  if (Array.isArray(sent) !== Array.isArray(expected) || Object.keys(sent).length !== Object.keys(expected).length) return false;
  return Object.entries(expected).every(([key, value]) => Object.hasOwn(sent, key) && matches((sent as Record<string, unknown>)[key], value));
}

export const sameQuote = (sent: unknown, expected: Quote): boolean => matches(sent, expected);

export type RefusalCode =
  | "bad" // not an order at all
  | "closed" // the group buy isn't taking orders
  | "name"
  | "phone"
  | "lines" // too many lines in the submitted order
  | "empty" // nothing in it
  | "item" // something that isn't in this group buy
  | "qty" // an amount that can't be ordered
  | "soldout" // more than is left (items: which, and how much is left of each)
  | "perbuyer" // more than one buyer may take (items: which, and how much this buyer may still take)
  | "many" // this phone number already has as many orders here as one number may
  | "how" // a pickup point or a delivery area this group buy doesn't have
  | "address" // delivery with nowhere to deliver to
  | "postcode" // by post, to an address with no postal code
  | "min" // goods under the delivery area's minimum (min: that minimum)
  | "code" // a code this group buy doesn't have
  | "codemin" // goods under the code's minimum (min: that minimum)
  | "codeused" // the code has been given as many times as it may
  | "codeonce" // the code goes once a phone number, and this one has had it
  | "price" // a price that isn't what the phone showed: a sale started or over, or the merchant changed it (prices: what they are now)
  | "slot" // 预约时间: no time picked, or one the group buy doesn't have now
  | "slotfull" // 预约时间: a time that took as many orders as it takes
  | "dayfull" // 每天最多做几份: more of something than is left for that day (items: which, and how much is left of each)
  | "less"; // 记一单 (write.ts): more taken off than its goods come to

/** A tracking number and its carrier, as a merchant writes it on a sent order: "加拿大邮政 7012 3456 7890 1234". */
export const TRACK_MAX = 60;

/** What a merchant typed to find an order is in its name or its code, or, with no letters and three
 * digits or more, in its phone: a code's digits never find someone else's phone. `plain`: how texts are compared
 * (陈 finds 陳: src/client/alike.ts). */
export function orderFound(typed: string, order: { name: string; code: string; phone: string; /** 送礼物 (T158): or who it's for */ to?: { name: string; phone: string } }, plain: (text: string) => string = asCompared): boolean {
  const words = plain(typed).trim();
  const [names, phones] = [[order.name, order.to?.name ?? ""], [order.phone, order.to?.phone ?? ""]];
  if (!words || names.some((name) => plain(name).includes(words)) || order.code.toLowerCase().includes(words)) return true;
  const digits = words.replace(/\D/g, "");
  return !/\p{L}/u.test(words) && digits.length >= 3 && phones.some((phone) => phone.replace(/\D/g, "").includes(digits));
}

/** A Canadian postal code, in any case, with or without its space: what a mailing address can't do without. */
export const POSTCODE_RE = /(^|[^A-Za-z0-9])[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d($|[^A-Za-z0-9])/;

export interface Refused {
  ok: false;
  error: RefusalCode;
  /** soldout, perbuyer: the items, and how much of each can still be taken */
  items?: { id: string; left: number }[];
  /** min: the least goods for delivery there, in cents */
  min?: number;
  /** price: the items, and what one unit costs now */
  prices?: { id: string; price: number }[];
}

/** Orders without a snapshot can still use the offer's current place. */
export type BookedOrder = Order & {
  point?: PickupPoint | null;
  rule?: DeliveryRule | null;
  slotWords?: { zh: string; en: string } | null;
};

/** Give distinct versions of a place separate groups in the merchant's sheets.
 * Only these display copies get a different id. The catalogue and saved orders keep their ids. */
export function bookedPlaces(book: Pick<OfferBook, "points" | "rules">, orders: readonly BookedOrder[]) {
  const points = [...book.points];
  const rules = [...book.rules];
  const key = (place: PickupPoint | DeliveryRule) => JSON.stringify("name" in place
    ? [place.id, place.name, place.address, place.hours]
    : [place.id, place.kind, place.label, place.hours]);
  const ids = new Map([...points, ...rules].map(place => [key(place), place.id]));
  const grouped = orders.map(order => {
    const place = order.point ?? order.rule;
    if (!place) return order;
    const version = key(place);
    let id = ids.get(version);
    if (!id) {
      id = place.id + ":" + order.code;
      ids.set(version, id);
      if ("name" in place) points.push({ ...place, id });
      else rules.push({ ...place, id });
    }
    if (id === place.id) return order;
    return order.point ? { ...order, pickupId: id } : { ...order, ruleId: id };
  });
  return { points, rules, orders: grouped };
}

/** Standing orders and quantities in the applicable period for one phone. */
export interface Before {
  orders: number;
  /** how much of each item */
  items: ReadonlyMap<string, number>;
  /** the code being typed: how many orders that stand have it, and how many of them are this number's */
  code?: { used: number; mine: number };
  /** 预约时间: how many orders that stand each time has (by its start), the order being changed aside; and the time that order has */
  slots?: ReadonlyMap<number, number>;
  previous?: BookedOrder;
  /** 每天最多做几份 (T156): how much of each good the orders that stand hold for a day, the order being changed aside (heldFor, src/server/store.ts) */
  held?: ReadonlyMap<string, ReadonlyMap<string, number>>;
  /** 集点卡: the terms of the coupon this number has to use at the shop (the order being changed aside), or none */
  stamp?: StampTerms | null;
  /** 商家发券: the shop's coupon this number was sent and asks to use (not used by another order, not run out), or none */
  gift?: Pick<Gift, "off" | "min"> | null;
}
const NOTHING: Before = { orders: 0, items: new Map() };
const NO_SLOTS: ReadonlyMap<number, number> = new Map();

const refuse = (error: RefusalCode, more: Omit<Refused, "ok" | "error"> = {}): Refused => ({ ok: false, error, ...more });

/** 休息几天 (T112): the days its shop is away, where they count: for what it sells any day. A group buy goes by its own times. */
export const awayFor = ({ shop, offer }: Pick<OfferBook, "shop" | "offer">): Away | null => (offer.kind === "store" ? (shop.away ?? null) : null);
/** A shop's own goods while it's away: none to be had, but where buyers book a time and there's one after it's back. */
export function restsNow(book: Pick<OfferBook, "shop" | "offer">, now: number): boolean {
  const away = awayFor(book);
  return isAway(away, now) && !(book.offer.slots && slotDays(book.offer.slots, now, NO_SLOTS, false, away).length > 0);
}
/** On sale at all: its shop, the list and its times say so. */
export const onSale = ({ shop, offer }: Pick<OfferBook, "shop" | "offer">, now: number): boolean => shop.status === "live" && offer.status === "open" && now < offer.closesAt && !(offer.opensAt != null && now < offer.opensAt);
/** Is the group buy taking orders at this moment? (定时开团: not before its opening time, src/engine/opens.ts; 休息几天: not while its shop is away.) */
export const isOpen = (book: Pick<OfferBook, "shop" | "offer">, now: number): boolean => onSale(book, now) && !restsNow(book, now);

/**
 * What delivery costs for so much goods: the area's fee, or nothing from its free-delivery mark up.
 * Settled when the order is placed (or changed), on the goods as ordered: weighing doesn't move it.
 */
export const deliveryFee = (rule: Pick<DeliveryRule, "fee" | "freeFrom">, goods: number): number => (rule.freeFrom !== null && goods >= rule.freeFrom ? 0 : rule.fee);

/** How much of an item is left to order, or null when it has no limit. */
export const leftOf = (item: Pick<Item, "stock" | "sold">): number | null => (item.stock === null ? null : Math.max(0, item.stock - item.sold));

/**
 * The first half of taking an order: who's ordering, what, and what it comes to before how it gets there. Enough for a gift
 * (送礼物, T158) as it's wrapped, whose when and where are still to be said.
 */
export function takeGoods(input: unknown, book: OfferBook, now: number, had: Before = NOTHING) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return refuse("bad");
  const raw = input as Record<string, unknown>;
  if (!isOpen(book, now)) return refuse("closed");

  const name = cleanLine(raw.name, NAME_MAX);
  if (!name) return refuse("name");
  const phone = phoneDigits(raw.phone);
  if (!phone) return refuse("phone");
  const wechat = cleanLine(raw.wechat, WECHAT_MAX) ?? "";
  const note = cleanLines(raw.note, NOTE_MAX);

  // ---- what was ordered ----
  if (!Array.isArray(raw.lines)) return refuse("bad");
  if (raw.lines.length === 0) return refuse("empty");
  if (raw.lines.length > LINES_MAX) return refuse("bad");
  const byId = new Map(book.items.map((item) => [item.id, item]));
  const wanted = new Map<string, number>();
  // (each line may say what the phone showed for one unit: a price that has moved since is said, not charged)
  const moved = new Set<Item>();
  for (const line of raw.lines as unknown[]) {
    if (!line || typeof line !== "object") return refuse("bad");
    const { itemId, qty, price, multi } = line as Record<string, unknown>;
    if (typeof itemId !== "string") return refuse("bad");
    const item = byId.get(itemId);
    if (!item) return refuse("item");
    // (and the 多件优惠 it showed: one the merchant has changed since is said the same way)
    if ((price !== undefined && price !== priceAt(item, now)) || (typeof multi === "string" && multi !== multiKey(item.multi))) moved.add(item);
    if (typeof qty !== "number" || !Number.isInteger(qty) || qty <= 0 || qty % item.step !== 0) return refuse("qty");
    const sum = (wanted.get(itemId) ?? 0) + qty;
    if (sum > QTY_MAX) return refuse("qty");
    wanted.set(itemId, sum);
  }
  for (const [itemId, sum] of wanted) if (sum < byId.get(itemId)!.least) return refuse("qty");
  if (raw.quote === undefined && moved.size) return refuse("price", { prices: [...moved].map((item) => ({ id: item.id, price: priceAt(item, now) })) });
  const want = (item: Item) => wanted.get(item.id) ?? 0;
  const ordered = book.items.filter((item) => wanted.has(item.id));

  const gone = ordered.filter((item) => item.stock !== null && item.sold + want(item) > item.stock);
  if (gone.length) return refuse("soldout", { items: gone.map((item) => ({ id: item.id, left: leftOf(item)! })) });

  if (had.orders >= ORDERS_PER_PHONE) return refuse("many");
  const got = (item: Item) => had.items.get(item.id) ?? 0;
  const over = ordered.filter((item) => item.perBuyer !== null && got(item) + want(item) > item.perBuyer);
  if (over.length) return refuse("perbuyer", { items: over.map((item) => ({ id: item.id, left: Math.max(0, item.perBuyer! - got(item)) })) });

  // listed in the group buy's own order, whatever order the phone sent them in
  // (an option is ordered by its whole name: the merchant's sheets and the buyer's order say which)
  // (税, T73: each good's taxes, as the merchant ticked them or as the shop's way has it)
  const tax = book.shop.pays?.tax;
  const lines: PricedLine[] = ordered.map((item) => {
    const taxed = goodTaxes(item.taxed, tax, book.shop.kind);
    return { itemId: item.id, name: fullName(item), unit: item.unit, price: priceAt(item, now), qty: want(item), ...(item.meal?.length ? { meal: item.meal } : {}), ...(taxed ? { taxed } : {}) };
  });
  const goods = goodsOf(lines);
  const weighedGoods = finalGoods(lines.map((line) => ({ ...line, actual: null })));

  // ---- what comes off: each good's 多件优惠 (src/engine/multi.ts), then on what's left the best 满减 it reaches and a code (src/engine/deals.ts) ----
  const multi = multiFor(
    ordered.map((item) => ({ id: item.id, name: fullName(item), price: priceAt(item, now), multi: item.multi })),
    (id) => wanted.get(id) ?? 0,
  );
  const left = goods - centsOf(multi);
  const typed = typedCode(raw.code);
  let code: CodeDeal | null = null;
  if (typed !== null) {
    // (集点卡: the shop's card's coupon, where this number has one to use; 店铺券: the one the shop sent it)
    code = typed === STAMP_CODE ? (had.stamp ? stampDeal(had.stamp) : null) : typed === GIFT_CODE ? (had.gift ? giftDeal(had.gift) : null) : codeDeal(book.deals, typed);
    if (!code) return refuse("code");
    if (left < code.min) return refuse("codemin", { min: code.min });
    const uses = had.code ?? { used: 0, mine: 0 };
    if (code.uses !== null && uses.used >= code.uses) return refuse("codeused");
    if (code.once && uses.mine > 0) return refuse("codeonce");
  }
  const { off, applied } = dealsFor(book.deals, left, code);
  const basics = { name, phone, phoneKey: phoneKey(phone), wechat, note, lines, goods, off: goods - left + off, deals: [...multi, ...applied], dealCode: code?.code ?? "", pieces: piecesOf(lines), ifOut: readIfOut(raw.ifOut) };
  return { ok: true as const, raw, basics, ordered, want, weighedGoods, tax };
}

/** 税 (T73): what's charged on goods like these, brought for `fee`, and the rates it's charged at. */
export function taxesOn({ lines, off }: Pick<Taken, "lines" | "off">, tax: Parameters<typeof ratesOf>[0], fee: number) {
  const rates = ratesOf(tax);
  return { ...taxesOf(lines.map((line) => ({ amount: lineAmount(line.price, line.qty), taxed: line.taxed ?? 0 })), off, fee, rates), rates };
}

/**
 * Check and price what a phone sent. `had`: what this buyer (by phone number) already has in
 * orders that stand, for the limits on one buyer (the server looks it up: src/server/store.ts).
 */
export function takeOrder(input: unknown, book: OfferBook, now: number, had: Before = NOTHING): Taken | Refused {
  const read = takeGoods(input, book, now, had);
  if (!read.ok) return read;
  const { raw, basics, ordered, want, weighedGoods, tax } = read;
  const { goods, lines } = basics;

  // ---- how it gets to the buyer, and when (预约时间: none for what's mailed) ----
  const previous = had.previous;
  const kept = !!previous && raw.how === previous.how
    && (raw.how === "pickup" ? raw.pickupId === previous.pickupId : raw.ruleId === previous.ruleId)
    && (raw.slot === undefined || raw.slot === (previous.slotAt ?? null));
  const taken = { kept, ok: true as const, ...basics };
  // 小费 (T73): whole cents, at a shop that takes them, no more than the goods after what comes off
  const tip = readTip(raw.tip, tax, goods - taken.off);
  if (tip === "bad") return refuse("bad");
  const charged = (fee: number) => ({ ...taxesOn(basics, tax, fee), tip });
  const when = (mailed: boolean): { at: number; end: number } | null | Refused => {
    // 哪几天有 (T155): a day all of it can be had; an order that keeps its time keeps what it has, and takes more of what's had then
    const items = new Map(book.items.map((item) => [item.id, item]));
    const fits = (at: number) => lines.every((line) => (kept && previous.lines.some((one) => one.itemId === line.itemId)) || hadAt(items.get(line.itemId) ?? {}, at));
    // 每天最多做几份 (T156): by the day it's for; one that's posted, which has no time, by the day it's placed
    const room = (slot: { at: number; end: number } | null) => {
      const day = vancouverDay(slot?.at ?? now);
      const short = ordered.flatMap((item) => {
        const left = perDay(item) ? Math.max(0, item.daily! - (had.held?.get(item.id)?.get(day) ?? 0)) : Infinity;
        return want(item) > left ? [{ id: item.id, left }] : [];
      });
      return short.length ? refuse("dayfull", { items: short }) : slot;
    };
    if (kept) {
      const slot = slotOf(previous);
      return slot && !fits(slot.at) ? refuse("slot") : room(slot);
    }
    const plan = book.offer.slots;
    if (!plan || mailed) return room(null);
    const got = slotFor(plan, raw.slot, now, had.slots ?? NO_SLOTS, null, awayFor(book));
    return typeof got === "string" ? refuse(got) : fits(got.at) ? room(got) : refuse("slot");
  };
  if (raw.how === "pickup") {
    const point = (kept && previous.point) || book.points.find((p) => p.id === raw.pickupId);
    if (!point) return refuse("how");
    const slot = when(false);
    if (slot && "error" in slot) return slot;
    return { ...taken, point, rule: null, how: "pickup", pickupId: point.id, ruleId: null, address: "", fee: 0, final: weighedGoods, slot, ...charged(0) };
  }
  if (raw.how === "delivery") {
    const current = book.rules.find((r) => r.id === raw.ruleId);
    // Keep the promised area and hours. Reprice delivery on the edited basket.
    const rule = kept && previous.rule && current
      ? { ...current, kind: previous.rule.kind, label: previous.rule.label, hours: previous.rule.hours }
      : current;
    if (!rule) return refuse("how");
    const address = cleanLines(raw.address, ADDRESS_MAX);
    if (!address) return refuse("address");
    // (what's mailed needs the whole address: a postal code at least)
    if (rule.kind === "post" && !POSTCODE_RE.test(address)) return refuse("postcode");
    if (goods < rule.min) return refuse("min", { min: rule.min });
    const slot = when(rule.kind === "post");
    if (slot && "error" in slot) return slot;
    const fee = deliveryFee(rule, goods);
    return { ...taken, rule, point: null, how: "delivery", pickupId: null, ruleId: rule.id, address, fee, final: weighedGoods === null ? null : weighedGoods + fee, slot, ...charged(fee) };
  }
  return refuse("how");
}

/**
 * The group buy as it would stand without one of its orders: what that order holds is back on the
 * shelf. Changing an order is taking it again against this.
 */
export function without(book: OfferBook, order: Pick<Order, "status" | "lines">): OfferBook {
  if (order.status === "cancelled") return book;
  const held = new Map(order.lines.map((line) => [line.itemId, line.qty]));
  return { ...book, items: book.items.map((item) => (held.has(item.id) ? { ...item, sold: Math.max(0, item.sold - held.get(item.id)!) } : item)) };
}

/** May the buyer still change or cancel this order themselves? Until the group buy closes, and until it's paid for or handed over. (Its shop being away is no reason to keep it. One the shop wrote down at a price of its own is the shop's to change: 记一单, T146.) */
export const buyerMayChange = (book: Pick<OfferBook, "shop" | "offer">, order: Pick<Order, "status" | "paidAt" | "pickedAt"> & Partial<Pick<Order, "deals">>, now: number): boolean =>
  onSale(book, now) && order.status !== "cancelled" && order.paidAt === null && order.pickedAt === null && !order.deals?.some((deal) => deal.kind === "shop");

/** The line amounts of an order, for showing: each line's cents as ordered. */
export const amountOf = (line: Pick<PricedLine, "price" | "qty">): number => lineAmount(line.price, line.qty);
