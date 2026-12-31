// What a group buy is made of. Plain data: no browser and no Cloudflare in src/engine.
// Money is whole cents (CAD). Amounts are whole thousandths of the item's price unit
// (1500 = 1.5 lb, 2500 = 250 g, 2000 = 2 bags). Times are milliseconds since 1970.
import type { MealLine } from "./meal";
import type { Announcement } from "./announce";
import type { Away } from "./away";
import type { InviteTerms } from "./invite";
import type { StampTerms } from "./stamps";
import type { SlotPlan } from "./slots";
import type { KeptWeekly } from "./rolls";
import type { Applied, Deal } from "./deals";
import type { ShopLook } from "./look";
import type { PayWays } from "./pay";
import type { PresentTo } from "./present";
import type { PartyOf } from "./party";
import type { IfOut, Short } from "./short";
import type { Permits } from "./permits";
import type { Multi } from "./multi";
import type { Sale } from "./sale";

/** How a thing is sold. Weighed amounts are estimates until the merchant weighs them. */
export const UNITS = ["each", "box", "bag", "pack", "portion", "lb", "kg", "g", "oz"] as const;
export type Unit = (typeof UNITS)[number];
export const isUnit = (value: unknown): value is Unit => (UNITS as readonly unknown[]).includes(value);
/** Stored thousandths per displayed unit. A gram is 1/100 of the price unit. */
export const WEIGHTS = {
  lb: { scale: 1000, per: "lb", zh: "磅" },
  kg: { scale: 1000, per: "kg", zh: "公斤" },
  g: { scale: 10, per: "100 g", zh: "克" },
  oz: { scale: 1000, per: "oz", zh: "盎司" },
} as const;
export type WeightUnit = keyof typeof WEIGHTS;
export const weighed = (unit: Unit): unit is WeightUnit => Object.hasOwn(WEIGHTS, unit);
export const quantity = (unit: Unit, qty: number): string => String(qty / (weighed(unit) ? WEIGHTS[unit].scale : 1000));
export const weightOf = (unit: WeightUnit, value: number): number => Math.round(value * WEIGHTS[unit].scale);
export const priceUnit = (unit: WeightUnit, zh = false): string => (zh ? (unit === "g" ? "100克" : WEIGHTS[unit].zh) : WEIGHTS[unit].per);

/** What kind of shop it is, in the order the forms list them (the first three were the only ones before 2026-11-29). */
export const SHOP_KINDS = ["kitchen", "bakery", "handmade", "care", "farm", "leader", "play", "salon", "other"] as const;
export type ShopKind = (typeof SHOP_KINDS)[number];
/** What the shops table's own kind column holds (its CHECK allows only the first three kinds): the nearest of them. */
export const legacyKind = (kind: ShopKind): "leader" | "kitchen" | "farm" => (kind === "kitchen" || kind === "bakery" ? "kitchen" : kind === "farm" ? "farm" : "leader");
export type ShopStatus = "pending" | "live" | "paused";

export interface Shop {
  /** Owner-marked example. Older books omit it. */
  demo?: boolean;
  id: string;
  slug: string;
  name: string;
  kind: ShopKind;
  about: string;
  /** how a buyer reaches the merchant, as the merchant wrote it */
  contact: string;
  /** how to pay the merchant, as the merchant wrote it */
  pay: string;
  pays?: PayWays;
  permit: string;
  permits?: Permits;
  /** 勋章 (src/engine/badges.ts): the statement on the health permits the site's owner checked (its `at`), or null; read only where a page needs it */
  checkedAt?: number | null;
  /** when it came (ms); read only where a page needs it */
  createdAt?: number;
  status: ShopStatus;
  /** one line under its name */
  tagline: string;
  /** how its page is dressed (src/engine/look.ts) */
  look: ShopLook;
  /** 集点卡 (src/engine/stamps.ts): its stamp card's terms, or none */
  stamps?: StampTerms | null;
  /** 邀请有礼 (src/engine/invite.ts): its reward for a buyer whose link brought a new customer, or none */
  invite?: InviteTerms | null;
  /** 店铺公告 (src/engine/announce.ts): the notice it hung, whenever its last day was, or none */
  notice?: Announcement | null;
  /** 休息几天 (T112, src/engine/away.ts): the days it's away, whenever they were, or none */
  away?: Away | null;
  /** 一般多久确认 (T188, src/engine/answers.ts): how long the latest waited for its word, as its row keeps them; none yet: absent */
  answers?: string;
}

export type OfferStatus = "draft" | "open" | "closed";
/** The public list of who's in: with names, numbered only, or not shown. */
export type Roster = "names" | "anon" | "off";

/** group: a group buy, closing at its time; store: a shop's own goods, to order any day (at most one a shop). */
export type OfferKind = "group" | "store";

export interface Offer {
  id: string;
  shopId: string;
  kind: OfferKind;
  title: string;
  note: string;
  status: OfferStatus;
  closesAt: number;
  /** 定时开团 (src/engine/opens.ts): when it starts taking orders; none: as soon as it's put up */
  opensAt?: number | null;
  roster: Roster;
  /** the merchant's word that the goods are in, or null */
  arrived: Arrived | null;
  /** 预约时间: the times buyers book to pick up or get their order (src/engine/slots.ts), or none */
  slots?: SlotPlan | null;
  /** 每周都开 (T154): how the one after it comes by itself (src/engine/rolls.ts), or null; and the first of those that came one after another ("": it's by itself) */
  weekly?: KeptWeekly | null;
  series?: string;
}

/** The merchant's word that the goods are in, for pickup or on their way: when they said it, and a line on when and where. */
export interface Arrived {
  at: number;
  note: string;
}

export interface Item {
  id: string;
  section: string;
  name: string;
  /** one of the good's options ("45cm", "薰衣草"), or "": goods of one name with options are one good with a choice (fullName) */
  variant: string;
  detail: string;
  photo: string | null;
  /** its other pictures, after `photo` (src/engine/offer.ts PHOTOS_MORE at most): its details swipe through them all */
  photos: string[];
  /** cents for one price unit (100 g for grams) */
  price: number;
  /** its price before (a compare-at price, 划线价), struck through beside the price for buyers: cents, above the price, or null */
  compareAt: number | null;
  /** 限时特价: its price for a while, or null (src/engine/sale.ts) */
  sale: Sale | null;
  /** 多件优惠: every so-many-th one cheaper (第二件半价, 买二送一), or null; whole things only (src/engine/multi.ts) */
  multi: Multi | null;
  unit: Unit;
  /** the smallest change in amount: 1000 for whole things, 500 for half pounds */
  step: number;
  /** the least one order may take: a merchant who weighs by the half pound may still sell no less than a pound */
  least: number;
  /** how much there is, or null for no limit */
  stock: number | null;
  /** the most one buyer may take, or null for no limit */
  perBuyer: number | null;
  /** what one case holds, for an item the merchant gets only by the case, or null (src/engine/cases.ts) */
  case: number | null;
  /** how much is in orders that stand */
  sold: number;
  allergens: string;
  /** 套餐: what's in it, each a name and how many (src/engine/meal.ts); absent for a plain good */
  meal?: MealLine[];
  /** 税 (T73): GST 1, PST 2, as the merchant ticked them; absent: the shop's own way (src/engine/tax.ts goodTaxes) */
  taxed?: number | null;
  /** 每天自动补 (T126): a shop's own good there's as much of again every morning (src/engine/stock.ts); absent: not */
  daily?: number | null;
  /** 哪几天有 (T155): the days of the week a shop's own good can be had (src/engine/days.ts); absent: every day */
  days?: number[];
}

export interface PickupPoint {
  id: string;
  name: string;
  address: string;
  hours: string;
  /** 门牌 (T111): where exactly is told on the ticket, once the shop has confirmed the order */
  exact?: true;
}

/** How a delivery goes: brought to the door in an area, or mailed (a whole address, with its postal code). */
export type RuleKind = "area" | "post";

export interface DeliveryRule {
  id: string;
  kind: RuleKind;
  /** where it applies, as the merchant wrote it */
  label: string;
  /** cents of goods before delivery is offered */
  min: number;
  fee: number;
  /** cents of goods from which delivery is free, or null when the fee always applies */
  freeFrom: number | null;
  hours: string;
}

/** Everything a buyer's page needs to take an order. */
export interface OfferBook {
  shop: Shop;
  offer: Offer;
  items: Item[];
  points: PickupPoint[];
  rules: DeliveryRule[];
  /** 满减 and codes (src/engine/deals.ts) */
  deals: Deal[];
}

export type OrderStatus = "new" | "confirmed" | "cancelled";
export type How = "pickup" | "delivery";

/**
 * 订单从哪来: where a buyer's phone came in from on the visit that led to an order. A poster's code
 * (?from=poster), a friend's 拼单 link (?from=<their order's public name>), the tool's home, opened
 * in WeChat or in Xiaohongshu (their own browsers say so), or another way (a link opened in a
 * phone's browser, typed, kept). The first that holds, in that order.
 */
export const SOURCES = ["poster", "friend", "home", "wechat", "xhs", "other"] as const;
export type Source = (typeof SOURCES)[number];
/** …or none of them: the shop wrote it down itself (记一单, T146). Only the server says so of an order. */
export const WRITTEN = "shop";
export type KeptSource = Source | typeof WRITTEN;
export const keptSource = (value: unknown): KeptSource | null => (value === WRITTEN || (SOURCES as readonly unknown[]).includes(value) ? (value as KeptSource) : null);

export interface OrderLine {
  itemId: string;
  name: string;
  unit: Unit;
  price: number;
  /** how much was ordered */
  qty: number;
  /** how much it turned out to be once weighed, or null */
  actual: number | null;
  /** 套餐: its lines as they were when it was ordered */
  meal?: MealLine[];
  /** 税 (T73): the taxes it was charged, GST 1, PST 2; absent: none */
  taxed?: number;
}

export interface Order {
  code: string;
  offerId: string;
  /** its place in the offer's list */
  seq: number;
  name: string;
  phone: string;
  wechat: string;
  how: How;
  pickupId: string | null;
  ruleId: string | null;
  address: string;
  note: string;
  status: OrderStatus;
  paidAt: number | null;
  pickedAt: number | null;
  /** what the merchant wrote once it was sent: its tracking number (and carrier), or "" */
  track: string;
  /** cents: the goods as ordered (an estimate for anything weighed) */
  goods: number;
  fee: number;
  /** cents: goods and fee once everything weighed has been weighed, or null */
  final: number | null;
  /** 退款入账: cents its shop wrote down as given back for a problem with it (src/engine/issue.ts); 0 for none */
  refunded: number;
  /** cents the deals took off (src/engine/deals.ts), what they were, and the code it had ("" for none) */
  off: number;
  deals: Applied[];
  dealCode: string;
  /** how many things, for the public list (anything weighed counts as one) */
  pieces: number;
  /** goes up with every change */
  rev: number;
  createdAt: number;
  updatedAt: number;
  lines: OrderLine[];
  /** 预约时间: the time booked, when it starts and ends (src/engine/slots.ts), or none */
  slotAt?: number | null;
  slotEnd?: number | null;
  /** 商家发券: the shop's coupon it used, or none */
  giftId?: string | null;
  /** 拼单: its public name, for the link that invites friends (never its code); and the code of the order whose link it was placed from, or none */
  ref?: string;
  invitedBy?: string | null;
  /** 我到了 (src/engine/here.ts): when its buyer said they had come to the pickup point, or none; and the line they added ("" for none) */
  hereAt?: number | null;
  hereNote?: string;
  /** 示例店 (T72): placed there by the shop's own people, to show how orders look */
  sample?: true;
  /** 送礼物 (T158, src/engine/present.ts): who it's for, where that isn't its buyer; absent for most */
  to?: PresentTo;
  /** 一起点 (T169, src/engine/party.ts): who had what of it, where several people filled it; absent for most */
  party?: PartyOf;
  /** 有一样没货了 (T198, src/engine/short.ts): what its shop took off it since its buyer last changed it; absent for most */
  short?: Short;
  /** 称重后金额变了 (T204): what its shop had of its buyer's money (cents), and since when it was paid, while weighing it again has changed what it comes to and the shop hasn't marked it since; absent for most */
  had?: { cents: number; at: number };
  /** 万一没货 (T199): what they'd like then, where they said */
  ifOut?: IfOut;
  /** 税和小费 (T73, src/engine/tax.ts): cents of GST and PST, and the tip; with the rates it was charged at. Absent: none */
  gst?: number;
  pst?: number;
  tip?: number;
  rates?: { gst: number; pst: number };
}

/** What an item is called where it's ordered, listed or counted: its name, and its option where it has one ("淡水珍珠项链 · 45cm"). */
export const fullName = (item: { name: string; variant: string }): string => (item.variant ? `${item.name} · ${item.variant}` : item.name);
