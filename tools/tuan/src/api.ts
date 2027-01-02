// What goes between a phone and the server (/tuan/api/…): the shapes both sides agree on.
// A buyer signs in to nothing. A merchant sends their changle.ca session ("Authorization: Bearer …").
import type { ShopTax } from "./engine/tax";
import type { BillRule, Booking, BookingError, BookingPlan, BookingStatus, BookingUnit, Held, MoveError, Past, PlanError } from "./engine/booking";
import type { FloorExtras, FloorNow, FloorReport } from "./engine/floor";
import type { LineError, Waiter } from "./engine/line";
import type { CodesError, MenuItem, TableCodes, TableWant, WantError } from "./engine/table";
import type { ScreenCall } from "./engine/screen";
import type { CustomDay, CustomError, CustomMoveError, CustomNote, CustomPlan, CustomPlanError, CustomRequest } from "./engine/custom";
import type { Badge, BuyerBadgeId, ShopBadgeId } from "./engine/badges";
import type { Permit } from "./engine/permits";
import type { MealLine } from "./engine/meal";
import type { PresentRefusal, PresentState, Wrap } from "./engine/present";
import type { PartyState, Share } from "./engine/party";
import type { CustomerNote } from "./engine/customers";
import type { Announcement } from "./engine/announce";
import type { Pace } from "./engine/answers";
import type { Away } from "./engine/away";
import type { InviteTerms } from "./engine/invite";
import type { Issue } from "./engine/issue";
import type { TalkNote, TalkState } from "./engine/talk";
import type { VisitKind } from "./engine/review";
import type { Step } from "./engine/timeline";
import type { StampState, StampTerms } from "./engine/stamps";
import type { Gift, GiftWho } from "./engine/gifts";
import type { ApplyError } from "./engine/apply";
import type { Helper, HelperError, MemberRole, MerchantOrder, Right } from "./engine/helpers";
import type { OfferError } from "./engine/offer";
import type { Quote, RefusalCode } from "./engine/order";
import type { ShopError } from "./engine/shop";
import type { Summary } from "./engine/summary";
import type { Color, ShopLook } from "./engine/look";
import type { OfferKind } from "./engine/types";
import type { Place } from "./engine/route";
import type { Run } from "./engine/run";
import type { ReportSeen, ReportWhy } from "./engine/reports";
import type { IfOut, Short, ShortAsk } from "./engine/short";
import type { AdPlace, Spot } from "./engine/top";
import type { Give } from "./engine/give";
import type { Growth } from "./engine/growth";
import type { Report, ReportGood } from "./engine/report";
import type { PickupMatch, PickupWindow } from "./engine/areas";
import type { SlotDay } from "./engine/slots";
import type { Weekly } from "./engine/rolls";
import type { DeskOrder } from "./engine/desk";
import type { Pulse } from "./engine/pulse";
import type { SeatWanted } from "./engine/seats";
import type { StockGood } from "./engine/stock";
import type { CostGood } from "./engine/cost";
import type { BareGood } from "./engine/pictures";
import type { FaultSeen } from "./engine/faults";
import type { Applied, Coupon, Deal, SpendDeal } from "./engine/deals";
import type { WordKind } from "./engine/words";
import type { Multi } from "./engine/multi";
import type { Sale } from "./engine/sale";
import type { Arrived, DeliveryRule, How, Item, KeptSource, Offer, OfferBook, OfferStatus, Order, OrderLine, OrderStatus, PickupPoint, Roster, Shop, ShopKind, ShopStatus, Source, Unit } from "./engine/types";

/** The last four digits of the buyer's phone number ride in this header: with the order's code, they open the order. */
export const TAIL_HEADER = "x-tail";
/** 送礼物 (T158): a gift's giver's phone says so with the key it made for it. */
export const KEY_HEADER = "x-key";
/**
 * 下单先登录 (Steve, 2026-12-22): the buyer's changle.ca sign-in rides in this header with an order, and as this phone
 * asks for the orders of its account. (Not in `authorization`: that says a merchant's own page is asking.)
 */
export const ACCOUNT_HEADER = "x-account";
/** 没变就不重读 (T104): a merchant's page asks again with the count of changes its last answer came with (`rev`)... */
export const SINCE_HEADER = "x-since";
/** ...and is told only this while nothing at its shops has changed since: it still has the rest. */
export interface Same {
  same: true;
  rev: string;
  now: number;
}

export type ApiErrorCode =
  | "off" | "ai" | "again"
  | RefusalCode
  | OfferError
  | ShopError
  | ApplyError
  | HelperError
  | BookingError
  | WantError
  | CodesError
  | LineError
  | PlanError
  | MoveError
  | CustomError
  | CustomPlanError
  | CustomMoveError
  | "demo"
  | "notfound"
  | "signin" // not signed in (or the sign-in has run out)
  | "forbidden" // signed in, but this isn't theirs
  | "limit" // too many from this network today
  | "locked" // too many wrong tries at this order today
  | "full" // the group buy has taken as many orders as one may
  | "paid" // paid for or handed over: only the merchant changes it now
  | "cancelled" // the order was cancelled: nothing more is done to it
  | "busy" // it changed while this was on its way: read it again
  | "inuse" // a change to a group buy would drop an item or a place that an order names
  | "sold" // a change to a group buy would set an item's limit below what's already ordered
  | "taken" // a shop's address that another shop has
  | "applied" // this account runs a shop already, or has asked for one before
  | "reply" // sending an application back needs a word on what to change
  | "decided" // the application was answered already
  | "given" // 帮人开店: somebody has taken this shop already
  | "over" // 帮人开店: its link's time is over
  | "stamps" // 集点卡 terms that don't hold (src/engine/stamps.ts)
  | "invite" // 邀请有礼 terms that don't hold (src/engine/invite.ts)
  | "notice" // 店铺公告: a notice that doesn't hold (src/engine/announce.ts)
  | "away" // 休息几天: days that don't hold (src/engine/away.ts)
  | "gift" // 商家发券: a coupon that doesn't hold (src/engine/gifts.ts)
  | "giftnone" // 商家发券: no buyer of the shop is one of those chosen
  | "giftlimit" // 商家发券: the shop has sent as many times as it may today
  | "notyet" // a review waits until the order is in its buyer's hands (handed over or sent)
  | "reviewed" // this order has its review already
  | "late" // 订单有问题: in its buyer's hands too long for a problem to be raised now (src/engine/issue.ts)
  | "issued" // 订单有问题: this order has its problem raised already
  | PresentRefusal // 送礼物: who it's for, or its card, that doesn't hold (src/engine/present.ts)
  | "crowd" // 一起点: as many people in it as one takes (src/engine/party.ts)
  | "photo" // not a picture this keeps: a JPEG or WebP, its two copies no bigger than allowed (src/server/photos.ts)
  | "down" // the accounts can't be reached just now
  | "failed"; // something went wrong on the server

export interface ApiError {
  oldQuote?: Quote | null;
  newQuote?: Quote;
  current?: MyOfferDoc;
  changes?: string[];
  error: ApiErrorCode | "quote";
  /** soldout, perbuyer: the items, and how much of each can still be taken */
  items?: { id: string; left: number }[];
  /** min: the least goods for delivery there, in cents */
  min?: number;
  /** price: the items, and what one unit costs now */
  prices?: { id: string; price: number }[];
  /** item, place, sold: which one, counting from 0 */
  at?: number;
}

// ---------- what a buyer sees ----------

/** A group buy as anyone sees it: open, closed (by the clock or by the merchant), its shop isn't taking orders, or 定时开团: put up and still to open (src/engine/opens.ts). */
export type OfferState = "open" | "closed" | "paused" | "soon";

export interface ShopCard extends Pick<Shop, "pays" | "permits"> {
  demo: boolean;
  slug: string;
  name: string;
  kind: ShopKind;
  about: string;
  contact: string;
  pay: string;
  permit: string;
  /** one line under its name */
  tagline: string;
  /** how its page is dressed (src/engine/look.ts) */
  look: ShopLook;
  /** 集点卡 (src/engine/stamps.ts): its stamp card's terms, or none */
  stamps?: StampTerms | null;
  /** 邀请有礼 (src/engine/invite.ts): its reward for a buyer whose link brings a new customer, or none */
  invite?: InviteTerms | null;
  /** 店铺公告 (src/engine/announce.ts): the notice hanging at its top now, or none */
  notice?: Announcement | null;
  /** 休息几天 (T112, src/engine/away.ts): the days it's away, from two weeks before the first; or none */
  away?: Away | null;
  /** 卫生许可 (src/engine/badges.ts): Van Finds checked its health permit as it stands; every page that shows its permits says so */
  permitChecked?: true;
  /** 一般多久确认 (T188, src/engine/answers.ts): it usually answers within so many waking minutes; absent: too few to say, or slower than a day */
  pace?: Pace;
}

export interface PublicItem {
  id: string;
  section: string;
  name: string;
  /** one of the good's options, or "" (src/engine/types.ts fullName) */
  variant: string;
  pack?: string;
  detail: string;
  photo: string | null;
  /** its other pictures, after `photo`: its details swipe through them all */
  photos: string[];
  /** cents for one unit now: on sale, its sale's price */
  price: number;
  /** its price before, struck through beside it (above the price), or null; on sale, its price */
  compareAt: number | null;
  /** 限时特价 to come or on (src/engine/sale.ts), or null: none, or over */
  sale: Sale | null;
  /** 多件优惠 (src/engine/multi.ts), or null */
  multi: Multi | null;
  unit: Unit;
  step: number;
  /** the least one order may take */
  least: number;
  /** how much is left, or null for no limit */
  left: number | null;
  perBuyer: number | null;
  /** what one case holds, for an item the merchant gets only by the case, and what the orders hold so far; both null for other items */
  case: number | null;
  held: number | null;
  allergens: string;
  /** 套餐: what's in it (src/engine/meal.ts) */
  meal?: MealLine[];
  /** 已售: the orders that stand at its shop that have had it, from any of its group buys (not how much of it went: that's the merchant's) */
  ordered?: number;
  /** 税 (T73): the taxes it's charged, GST 1, PST 2 (src/engine/tax.ts); absent: none */
  taxed?: number;
  /** 哪几天有 (T155): the days of the week it can be had, 0 Sunday to 6 (src/engine/days.ts); absent: every day */
  days?: number[];
  /** 每天自动补 (T126): as much of it again every morning; absent: not */
  daily?: number;
  /** 每天最多做几份 (T156): with no `left`, `daily` is the most of it for each day; what's left on the days some of it is spoken for ("2026-12-26": 2000), the others have it all */
  leftOn?: Record<string, number>;
}

/** One line of the public list of who's in. */
export interface RosterRow {
  seq: number;
  /** null when the merchant keeps the list nameless */
  name: string | null;
  pieces: number;
}

export interface OfferPage {
  shop: ShopCard;
  /** `opensAt`: 定时开团, when it starts taking orders, while that's still ahead (else null) */
  offer: { id: string; kind: OfferKind; title: string; note: string; closesAt: number; opensAt: number | null; state: OfferState; roster: Roster; arrived: Arrived | null; /** 每周都开 (T154): there's one every week */ weekly?: true };
  items: PublicItem[];
  points: PickupPoint[];
  rules: DeliveryRule[];
  /** its 满减, from the least goods up; and whether it has codes (they stay with the merchant: checkout has a place to type one) */
  deals: SpendDeal[];
  codes: boolean;
  /** its codes shown to claim with a tap (公开领券) */
  coupons: Coupon[];
  /** empty when the merchant doesn't show the list */
  roster: RosterRow[];
  /** orders that stand */
  orders: number;
  /** 预约时间: the times that can be booked now, by day (full ones said so); null when there are none to pick */
  slots: SlotDay[] | null;
  /** 下一团 (T154): one that has closed says where to go on: the one of its series that's on, or up and still to open (`opensAt`); `id` null: it comes by itself, about then */
  next?: { id: string | null; closesAt: number; opensAt: number | null };
  /** the server's clock, for the countdown */
  now: number;
}

/** A shop's own page: who they are, and their group buys (not drafts), the one that closes last first. */
/** A group buy open now (or put up and about to open), as the tool's home shows it: enough for a card, and to find it by what's in it. */
export interface HomeOffer {
  pickup?: PickupMatch;
  demo?: boolean;
  id: string;
  title: string;
  closesAt: number;
  /** 定时开团: when it starts taking orders, while that's still ahead (else null) */
  opensAt: number | null;
  shop: { slug: string; name: string; kind: ShopKind };
  /** Orders in so far, where the group buy's page shows its list; null where the merchant keeps it hidden. */
  orders: number | null;
  /** The first picture of its goods there is. */
  photo: string | null;
  /** The names of its first goods. */
  goods: string[];
  /** How many goods it has. */
  items: number;
  /** Whether some of its goods are sold by weight. */
  weighed: boolean;
  pickups: number;
  /** Where it delivers, as the merchant wrote it. */
  areas: string[];
  /** Cents of goods from which delivery is free somewhere; null where it never is. */
  freeFrom: number | null;
  /** its first 满减 (the least goods it needs), or null */
  spend: SpendDeal | null;
}

/** A shop the home shows, dressed as its page is (its cover, logo and color), with how many group buys it has open. */
export interface HomeShop {
  pickup?: PickupMatch;
  demo?: boolean;
  slug: string;
  /** when the shop was created, in milliseconds since 1970 */
  since: number;
  name: string;
  kind: ShopKind;
  about: string;
  tagline: string;
  cover: string | null;
  logo: string | null;
  color: Color;
  open: number;
  /** its stars added up (from STARS_FROM reviews, src/engine/review.ts), or null; and how many reviews it has */
  stars: number | null;
  reviews: number;
  /** while its own goods take orders, how they get to the buyer (its card says it, as a delivery app's says its fee): pickup points, the areas it delivers to, by post or not */
  ways: { pickups: number; areas: string[]; post: boolean } | null;
  /** no cover of its own: its goods' pictures, three at most, as its page wears them (its own goods, those still to be had first, then each group buy's first); none when it has a cover */
  shots: string[];
  /** 卫生许可 (src/engine/badges.ts): 1 registered, 2 checked by the site's owner; none without */
  health?: 1 | 2;
  /** 勋章: how many it has earned (home shows the shops with more first); none: none yet */
  badges?: number;
  /** 休息几天 (T112): it's away today, until the end of this day ("2027-01-03") */
  away?: string;
  /** 在线预约 (T80): it takes bookings on the site */
  books?: { unit: BookingUnit; /** free this minute, or null where it doesn't say, or is closed */ free: number | null };
  /** 定制 (T83): what it makes to order, by name, where it does */
  makes?: string[];
}

/** 勋章 as a buyer sees a shop's: earned, its level of how many; nothing of the numbers behind it. */
export type BadgeMark = Pick<Badge<ShopBadgeId>, "id" | "level" | "top">;

/** 站长 · 卫生许可核实 (T75): a shop's health permits, as the merchant registered and vouched for them, to check. */
export interface PermitCheck {
  slug: string;
  name: string;
  kinds: Permit[];
  /** the permit numbers, as written */
  permit: string;
  /** when the merchant vouched for these details */
  at: number;
  checked: boolean;
}

/** One of the goods at the front of 为你推荐 (热门 15, src/engine/top.ts), an option of it at a time as a shop's goods are. */
export interface TopGood extends ShopGood {
  offerId: string;
  /** the shop's own, or a group buy's */
  store: boolean;
  shop: { slug: string; name: string; kind: ShopKind };
  /** a best seller: how many different people bought it in the last thirty days */
  buyers?: number;
}
export interface HomeTop {
  /** the best sellers, the best first */
  best: TopGood[];
  /** today's promoted ones, in no order that means anything */
  picks: TopGood[];
}
/** 类似商品 · 为你推荐 (GET /tuan/api/offers/<id>/goods/<good>/near), under a good: other shops' goods that can be had now, a good's options together. */
export interface NearPage {
  /** the promoted ones, those really like it first */
  ads: TopGood[];
  /** what nobody promotes, the likest first */
  rest: TopGood[];
  /** some of them really are like it */
  alike: boolean;
  /** an example shop's good: the other examples' goods, the first four as if they were promoted */
  example?: true;
  now: number;
}
/** 推广 (GET /tuan/api/my/shops/<slug>/top?at=): a merchant's side of it, at the top of home (推上首页) or under goods like its own. */
export interface TopPage {
  name: string;
  place: AdPlace;
  /** why this shop can't: closed; or not shown on home */
  why: "closed" | "unlisted" | null;
  /** an example shop's: nothing of it is anywhere, and its numbers are made up */
  sample?: true;
  today: string;
  /** the days there are: the place it would get (null: none), how many are left for anybody, how many of its goods are there already; `away`: one of the shop's days off (休息几天) */
  days: { day: string; spot: Spot | null; left: number; mine: number; away?: true }[];
  /** what it may put there: with a picture, and to be had now (`title`: its group buy's, "" for the shop's own; `rests`: not to be had while the shop's away) */
  goods: (ShopGood & { offerId: string; title: string; rests?: true })[];
  /** what it has put there since thirty days ago: its days, how often it was seen and opened there, and the orders that came of it */
  up: { offerId: string; itemId: string; name: string; photo: string | null; days: { day: string; kind: Spot }[]; seen: number; opened: number; sold: number }[];
  /** a changle.ca member, and the kept places they may still take this month */
  member: boolean;
  memberLeft: number;
  now: number;
}
/** What putting a good there answers: the page as it is now, the days it got, and those that were full. */
export interface TopPut {
  page: TopPage;
  got: string[];
  full: string[];
}

/** 今天's word on 推广 (T183; GET /tuan/api/my/shops/<slug>/promoted): what came of what the shop has there, a day at a time. */
export interface PromoNews {
  /** what was there yesterday, with that whole day's numbers; or what's there since today, with today's so far. `until`: its last day there */
  goods: { place: AdPlace; offerId: string; itemId: string; name: string; photo: string | null; whole: boolean; until: string; seen: number; opened: number; sold: number }[];
  /** nothing there for a while, and something to put there: how many places home has left today */
  left: number | null;
  today: string;
  /** an example shop's: made up */
  sample?: true;
}

/** 站长's 推广 (T179): what every shop has at the top of home or under goods like its own, from today on (its days, the soonest first), and what came of it in thirty days. */
export interface PromosPage {
  today: string;
  goods: { place: AdPlace; shop: { slug: string; name: string }; offerId: string; itemId: string; name: string; photo: string | null; days: string[]; seen: number; opened: number; sold: number }[];
  now: number;
}

/** The tool's home: the group buys open now at the shops that are shown there (soonest to close first), and those shops. */
export interface HomePage {
  /** what stands at the front of 为你推荐 (热门 15), where the whole of home is asked for */
  top?: HomeTop;
  windows?: Record<string, PickupWindow>;
  offers: HomeOffer[];
  shops: HomeShop[];
  /** goods from the shops' own (taking orders, shown on home), each with its shop and its group buy's id */
  goods: (ShopGood & { offerId: string; shop: { slug: string; name: string } })[];
  /** 限时特价: goods on sale now at the shops shown on home (a group buy's, or a shop's own), the soonest to end first; a group buy's sale ends when it closes, if that's sooner */
  sales: (ShopGood & { offerId: string; store: boolean; shop: { slug: string; name: string } })[];
  /** 全部商品 (T129): the first page of every good that can be had now; not where home is read for the week's summary */
  all?: GoodsPage & { /** the kinds of shop that have goods to be had now */ kinds: ShopKind[] };
  now: number;
}

/**
 * 全部商品 on home, a page at a time (GET /tuan/api/goods?kind=&from=, and home's day, area and way): one of each shop's in
 * turn, whole goods (a good's options together).
 */
export interface GoodsPage {
  goods: SearchPage["goods"];
  /** how many there are in all, a good with its options one */
  total: number;
  /** where the next page starts (`from`), while there's more */
  next?: number;
}

/** One of a shop's own goods, as its page and home show it: a tile with its picture and price, the way to its details (and on its page, into the cart). */
export interface ShopGood {
  pickup?: PickupMatch;
  id: string;
  name: string;
  /** one of the good's options, or "": a shop's page and home show a good's options as one tile */
  variant: string;
  pack?: string;
  /** 套餐: what's in it (src/engine/meal.ts) */
  meal?: MealLine[];
  /** the part of the list it's in ("" for none): a shop's page shows its goods by part */
  section: string;
  /** on its shop's page, the start of its words: a row says what it is under its price */
  detail?: string;
  /** on its shop's page, its place among the shop's best sellers (src/engine/hot.ts): 1 for the most orders, 0 for none */
  hot?: number;
  /** cents, per unit, now: on sale, its sale's price */
  price: number;
  /** its price before, struck through beside it (above the price), or null; on sale, its price */
  compareAt: number | null;
  /** 限时特价 to come or on, or null */
  sale: Sale | null;
  /** 多件优惠, or null */
  multi: Multi | null;
  unit: Unit;
  photo: string | null;
  /** 哪几天有 (T155), as PublicItem's; absent: every day */
  days?: number[];
  /** 每天最多做几份 (T156): the most of it there is for one day; and, on its shop's page, the days that can be booked with none left */
  aDay?: number;
  full?: string[];
  /** some left to order */
  left: boolean;
  /** thousandths of its unit: what one tap adds, the least an order takes, and the most one buyer can take now (what's left, the limit for each, 99) */
  step: number;
  least: number;
  most: number;
  /** 已售: the orders that stand at its shop that have had it (src/server/store.ts soldCounts) */
  ordered?: number;
}

export interface ShopGoods {
  goods: ShopGood[];
  /** Last item ID, only when another page follows. */
  next?: string;
}

export interface ShopPage {
  windows?: Record<string, PickupWindow>;
  shop: ShopCard;
  /** its own goods while they're taking orders (src/engine/offer.ts STORE_CLOSES): their group buy's id, and the goods */
  store: (ShopGoods & { id: string; points: PickupPoint[]; rules: DeliveryRule[]; deals: SpendDeal[]; coupons: Coupon[]; /** 休息几天 (T112): to look at; nothing of it can be had till the shop's back */ rests?: true }) | null;
  /** its group buys (no drafts); the ones taking orders (or about to: `opensAt`, 定时开团) with their first picture and the names of their first goods */
  offers: { pickup?: PickupMatch; id: string; title: string; closesAt: number; opensAt: number | null; state: OfferState; photo: string | null; goods: string[] }[];
  /** what buyers say: its stars added up (or null, too few yet), how many reviews (`shots`: with pictures), the latest */
  reviews: { stars: number | null; count: number; shots: number; latest: PublicReview[] };
  /** 回头客: the share of its buyers with two orders or more, in percent, or null (too few buyers yet: src/engine/hot.ts) */
  again: number | null;
  /** 勋章 (src/engine/badges.ts): the ones it has earned */
  badges: BadgeMark[];
  /** 在线预约 (T80): what can be booked there and what's taken, while it takes bookings */
  booking?: BookingNow;
  /** 定制 (T83): what it makes to order, while it does */
  custom?: CustomPlan;
  /** 帮人开店 (T122): got ready for somebody who hasn't taken it yet: shown to whoever has its link, and nothing can be had of it */
  waiting?: true;
  now: number;
}

// ---------- 在线预约 (T80, src/engine/booking.ts) ----------

/** What can be booked at a shop, and the places taken from now to as far ahead as it goes: when, never by whom. */
export interface BookingNow {
  plan: BookingPlan;
  held: Held[];
  /** 排队等位 (T85), where the shop has a line and it's open: how many wait for each kind, about how many minutes that is (null: nobody could say), and whether one's free for whoever walks in now */
  line?: { kind: string; n: number; about: number | null; free: boolean }[];
}
/** The page someone books on (GET /tuan/api/shops/<slug>/booking). */
export interface BookPage extends BookingNow {
  shop: Pick<ShopCard, "slug" | "name" | "kind" | "look" | "contact" | "demo" | "away" | "pace">;
  now: number;
}
/** 店里的大屏 (T87, src/engine/screen.ts; GET /tuan/api/shops/<slug>/screen), for everyone in the room: the page people book on, the numbers called (the last one first) and those that wait. Nobody's name. */
export interface ScreenPage extends BookPage {
  calls: ScreenCall[];
  waiting: number[];
}
/** 一个号 (T85, src/engine/line.ts), as whoever took it sees it (its code and the phone's last four open it, as an order). */
export interface LinePage {
  ticket: Pick<Waiter, "code" | "no" | "kind" | "what" | "people" | "name" | "status" | "calledAt" | "createdAt"> & { unit: BookingUnit; tail: string };
  /** how many are before it; about how many minutes more, or null where nobody could say */
  ahead: number;
  about: number | null;
  /** the place is kept so many minutes once it's called */
  hold: number;
  /** the evening it was taken on is over */
  over: boolean;
  shop: BookingPage["shop"];
  address: string;
  now: number;
}
/** What the shop did with one (POST /tuan/api/my/line/<code>). */
export interface LineMoved {
  waiter: Waiter;
  now: number;
}
/** A booking as the one who made it sees it (its code and the phone's last four open it, as an order). */
export interface MyBooking {
  code: string;
  kind: string;
  what: string;
  unit: BookingUnit;
  at: number;
  end: number;
  /** the day it belongs to there: the evening before, for one after midnight ("2026-12-26") */
  day: string;
  people: number;
  name: string;
  tail: string;
  note: string;
  status: BookingStatus;
  /** a cancelled one: the shop cancelled it */
  byShop: boolean;
  /** what it comes to for its time, in cents, or null: paid at the shop */
  price: number | null;
  createdAt: number;
}
export interface BookingPage extends VisitSaid {
  booking: MyBooking;
  shop: Pick<ShopCard, "slug" | "name" | "contact" | "demo" | "pace"> & { color: Color; logo: string | null; look: Pick<ShopLook, "wechat" | "phone" | "email" | "instagram"> };
  /** where to come, how long the place is kept for someone late (minutes), and what people should know */
  address: string;
  /** 门牌 (T111): where exactly, once it's confirmed and until it's over; "": there's one, told then; absent: none given, or it's over */
  door?: string;
  hold: number;
  words: string;
  /** may still be changed or cancelled by the one who made it: until it starts */
  mayChange: boolean;
  /** 桌码 (T91): they're there now, and their table has a page: its address in the shop's ("x7k2-pool-3") */
  table?: string;
  now: number;
}
/** Once it's over (T100; never at an example shop): its review, and whether its page may send one. */
export interface VisitSaid {
  review?: PublicReview | null;
  mayReview?: boolean;
}
/** 我的 and home: a phone's bookings, each as its ticket shows it (POST /tuan/api/bookings/mine). */
export interface BookingCard extends Pick<MyBooking, "code" | "what" | "unit" | "at" | "end" | "people" | "status" | "byShop"> {
  /** it's over, and nobody has said how it was */
  mayReview?: boolean;
  shop: { slug: string; name: string; color: Color; logo: string | null };
}
export interface MyBookingsPage {
  bookings: BookingCard[];
  now: number;
}

/** 休息几天 (T112; GET, POST /tuan/api/my/shops/<slug>/away): the days the shop is away, on or to come; and what stands for the days asked about (`?from=&until=`; its own, else), null where those aren't days it can be. */
export interface AwayPage {
  name: string;
  away: Away | null;
  /** (`loose`: its own goods' orders with no time of their own, still to be handed over, whatever the days) */
  during: { orders: number; bookings: number; customs: number; loose: number } | null;
  now: number;
}
/** 门牌 (T111), beside a plan among its shop's own settings, and nowhere else: undefined, sent by a page from before it was asked, leaves what's kept. */
export interface Door {
  door?: string;
}
/** The shop's own page of its plan (GET, POST /tuan/api/my/shops/<slug>/booking); null: it never made one. */
export interface BookingSetup {
  name: string;
  kind: ShopKind;
  /** false while the shop waits for the site's owner: it can be set up, and nobody finds it yet */
  live: boolean;
  plan: (BookingPlan & Door) | null;
  /** bookings still to come: said before it's turned off */
  coming: number;
}
/** The shop's board for a day (GET /tuan/api/my/shops/<slug>/bookings?day=, or ?see=<a booking's code> for its day), with every table in use now, and every booking that waits for the shop's word, whatever the day. */
export interface BoardPage {
  name: string;
  look: ShopLook;
  /** 示例店: what's done on its board stays on this phone */
  demo: boolean;
  plan: BookingPlan | null;
  day: string;
  /** (a name and a number only for those who may see the shop's customers) */
  bookings: Booking[];
  /** who's been before (T92), by the code of a booking still to come, or of whoever is here; those who give no number aren't in it */
  past: Record<string, Past>;
  /** 顾客备注和标签 (T101): the shop's word about whoever is still to come or here, by the last ten digits of their number; none for those who may not see its customers */
  notes: Record<string, CustomerNote>;
  /** 排队等位 (T85): who waits this evening, and who has just left the line; none where the shop has no line */
  line: Waiter[];
  /** 桌码 (T91): what its tables ask for that nobody has seen to, and what can be put on a bill; null: it has no codes */
  codes: TableCodes | null;
  wants: TableWant[];
  /** the days that can be looked at, each with how many are booked */
  days: { day: string; n: number }[];
  /** 有位告诉我 (T128): how many phones wait for a place that day, by when (`at` null: any time) and for what, the soonest first */
  seats: SeatCount[];
  /** the newest one made on the site that's still to come, whatever its day: a new code here is a new booking */
  newest: { code: string; day: string; at: number; end: number; what: string; name: string } | null;
  rights: readonly Right[];
  now: number;
}
export interface SeatCount {
  kind: string;
  at: number | null;
  n: number;
}
export interface BoardMoved {
  booking: Booking;
  now: number;
}

// ---------- 桌码 (T91, src/engine/table.ts) ----------

/** A table as whoever plays there sees it, by the code on it (GET, and POST what it asks for, /tuan/api/shops/<slug>/table/<x7k2-pool-3>). Nobody's name is in it. */
export interface TablePage {
  shop: Pick<ShopCard, "slug" | "name" | "demo"> & { color: Color; logo: string | null };
  /** its kind's name ("" where every kind is done at the same places), what the shop calls it, and what one is called */
  what: string;
  label: string;
  unit: BookingUnit;
  /** the shop starts a clock when somebody sits down: `stay` says how it runs */
  live: boolean;
  /** whoever has it now, since when and till when (null: as long as they like), what their time costs and what's on their bill */
  stay: (Pick<Booking, "at" | "price" | "rates" | "whole" | "extras"> & { since: number; until: number | null }) | null;
  /** …or whoever had it till a moment ago: how long, and what it came to; the stars they gave it (T100: null, none yet; left out, they were hardly there) */
  over: { at: number; minutes: number; amount: number | null; stars?: number | null } | null;
  /** how time is charged there */
  rule: BillRule;
  menu: MenuItem[];
  /** what it asked for since they came, the newest first */
  wants: Pick<TableWant, "id" | "what" | "lines" | "status" | "createdAt" | "updatedAt">[];
  /** when somebody else has it booked today, or null */
  next: number | null;
  now: number;
}
/** The shop's own page of its codes (GET, POST /tuan/api/my/shops/<slug>/codes); `codes` null: it never made any. */
export interface CodesSetup {
  name: string;
  look: Pick<ShopLook, "color" | "logo">;
  demo: boolean;
  plan: BookingPlan | null;
  codes: TableCodes | null;
}
/** Something a table wanted, seen to (POST /tuan/api/my/wants/<id>); `booking`: whose bill it went on. */
export interface WantMoved {
  want: TableWant;
  booking: Booking | null;
  now: number;
}

// ---------- 定制 (T83, src/engine/custom.ts) ----------

/** The page someone says what they'd like on (GET /tuan/api/shops/<slug>/custom). */
export interface CustomOffer {
  shop: Pick<ShopCard, "slug" | "name" | "kind" | "look" | "contact" | "demo" | "away">;
  plan: CustomPlan;
  /** from today to as far ahead as it goes */
  days: CustomDay[];
  now: number;
}
/** One as whoever asked for it sees it (its code and the phone's last four open it, as an order). */
export interface MyCustom extends Pick<CustomRequest, "code" | "kind" | "what" | "answers" | "words" | "photos" | "like" | "day" | "askedDay" | "how" | "address" | "name" | "status" | "quote" | "depositAt" | "paidAt" | "got" | "backAt" | "byShop" | "why" | "createdAt"> {
  tail: string;
}
export interface CustomPage extends VisitSaid {
  custom: MyCustom;
  notes: CustomNote[];
  shop: Pick<ShopCard, "slug" | "name" | "contact" | "pay" | "pays" | "demo"> & { color: Color; logo: string | null; look: Pick<ShopLook, "wechat" | "phone" | "email" | "instagram"> };
  /** where to come for it, and what people should know */
  place: string;
  /** 门牌 (T111): where exactly, once it's agreed and until they have it; "": there's one, told then; absent: none given, or it's over */
  door?: string;
  words: string;
  /** 送货路线 (T118): it's on its way: how many doors the driver has been to, and how many are before theirs */
  run?: { gone: number; ahead: number };
  now: number;
}
/** 我的 and home: a phone's, each as its ticket shows it (POST /tuan/api/customs/mine). */
export interface CustomCard extends Pick<CustomRequest, "code" | "what" | "day" | "status"> {
  /** on its way (T118) */
  run?: { gone: number; ahead: number };
  /** they have it, and haven't said how it was */
  mayReview?: boolean;
  /** its price, once the shop has named one (cents) */
  price: number | null;
  /** the shop did or wrote something since it was last looked at */
  fresh: boolean;
  shop: { slug: string; name: string; color: Color; logo: string | null };
}
export interface MyCustomsPage {
  customs: CustomCard[];
  now: number;
}

/** The shop's own page of what it makes to order (GET, POST /tuan/api/my/shops/<slug>/custom); null: it never said. */
export interface CustomSetup {
  name: string;
  kind: ShopKind;
  /** false while the shop waits for the site's owner */
  live: boolean;
  look: Pick<ShopLook, "color" | "logo">;
  demo: boolean;
  plan: (CustomPlan & Door) | null;
  /** pictures the shop has already, to show its work with: its goods', the newest first */
  photos: string[];
  /** how many aren't over yet: said before it's turned off */
  open: number;
}
/** One as the shop sees it. `hidden`: a visitor's at an example shop, whose words and pictures are nobody else's to see. */
export interface ShopCustom extends CustomRequest {
  /** its buyer did or wrote something nobody at the shop has looked at */
  fresh: boolean;
  /** …and the other way round: they haven't looked since the shop last did something */
  unseen?: boolean;
  hidden?: true;
}
/** What a shop has been asked for (GET /tuan/api/my/shops/<slug>/customs): everything that isn't over, and what ended lately. */
export interface CustomsPage {
  name: string;
  look: ShopLook;
  /** 示例店: what's done here stays on this phone */
  demo: boolean;
  plan: CustomPlan | null;
  customs: ShopCustom[];
  /** 送货路线 (T118): how much is to be brought to people's doors, goods and what was made to order; none: absent */
  bring?: { n: number; runs?: RoundSaid[] };
  rights: readonly Right[];
  now: number;
}
/** One of them, with what's been written on it (GET /tuan/api/my/customs/<code>). */
export interface ShopCustomPage {
  custom: ShopCustom;
  notes: CustomNote[];
  shop: { slug: string; name: string; look: ShopLook; demo: boolean };
  plan: CustomPlan | null;
  /** how many it makes for that day already, this one not counted */
  thatDay: number;
  /** 顾客备注和标签 (T101): the shop's word about whoever asked, or null; left out for those who may not see its customers */
  about?: CustomerNote | null;
  rights: readonly Right[];
  now: number;
}

/** One of this phone's orders as its 我的 page shows it (POST /tuan/api/orders/mine, each with its phone's last four): where it stands. */
export interface MineCard {
  code: string;
  offerId: string;
  /** its group buy's title ("" for a shop's own goods) and its shop */
  title: string;
  store: boolean;
  shop: { slug: string; name: string; color: Color; logo: string | null };
  status: OrderStatus;
  picked: boolean;
  how: How | "post";
  /** the place it's picked up at, or the area it's delivered to, as it was agreed */
  place: string;
  /** its group buy's goods are in */
  arrived: boolean;
  /** what it comes to now */
  due: number;
  pieces: number;
  createdAt: number;
  /** its review's stars, or null; whether its buyer may write one now */
  stars: number | null;
  mayReview: boolean;
  /** its group buy still takes orders */
  open: boolean;
  /** 预约时间: the time booked, or null */
  slot?: { at: number; end: number } | null;
  /** 送货路线 (T115): it's on its way: the doors the driver has been to, and those before this one */
  run?: { gone: number; ahead: number };
  /** 订单留言 (T144): its shop wrote on it since its buyer looked */
  told?: true;
  /** 有一样没货了 (T198): its shop changed what's in it, and it's still to come */
  short?: true;
}

/** 我的: the orders this phone holds, and for each number they were placed with: 集点卡, each shop's card; 店铺券, the coupons shops sent it. */
export interface MinePage {
  orders: MineCard[];
  stamps: StampView[];
  gifts: GiftView[];
  /** 我的勋章 (src/engine/badges.ts): what the numbers of these orders have done at real shops (not examples), each badge with how far to its next */
  badges: Badge<BuyerBadgeId>[];
}

/** The orders placed from an account, for a phone signed in to it to keep as its own: newest first. */
export interface AccountOrders {
  orders: { code: string; tail: string; offerId: string; title: string; shop: string; at: number }[];
}

/** 商家发券 (src/engine/gifts.ts): a coupon a shop sent this phone's number, the number's last four, and one of this phone's orders of it at the shop (what an order using it shows). */
export interface GiftView extends Gift {
  shop: { slug: string; name: string };
  /** 邀请有礼's: a thank-you for a friend brought (its line is said in the buyer's language) */
  invite?: boolean;
  tail: string;
  proof: string;
}

/**
 * 商家的话，两种语言 (T82, src/engine/words.ts): what a merchant wrote, said in the other language, by the text
 * as they wrote it. Any answer to a buyer may carry it, beside what it says.
 */
export interface Worded {
  saying?: Record<string, string>;
}
/** One of a shop's texts and what's shown in its place to someone reading the other language. */
export interface ShopWord {
  kind: WordKind;
  text: string;
  /** "" while there's none */
  said: string;
  /** the shop's own wording */
  own: boolean;
  /** not said yet; false with no `said`: no translation could stand in its place */
  waits: boolean;
}
/** The shop's own list of them (GET, POST /tuan/api/my/shops/<slug>/words); `on`: the site can translate. */
export interface WordsPage {
  name: string;
  on: boolean;
  words: ShopWord[];
}

/** 顾客名单: one of a shop's customers (src/server/store.ts customersOf); `key`, their number's last ten digits. */
export interface Customer {
  key: string;
  name: string;
  phone: string;
  wechat: string;
  orders: number;
  /** (T101) times they've come (在线预约), and things made to order for them (定制) */
  visits: number;
  made: number;
  /** they've a time booked and haven't come yet (with nothing had at all and this not so, they've asked for something to be made) */
  coming: boolean;
  /** cents, less what deals took off: orders, visits as they were billed, and what was made */
  spent: number;
  first: number;
  last: number;
  /** 拼单: orders their links brought; 商家发券: the shop's coupons they hold, good and unused */
  brought: number;
  coupons: number;
  /** 顾客备注和标签: the shop's own word about them (src/engine/customers.ts) */
  note: string;
  tags: string[];
}

/** 收款对账: one of a shop's recent orders, as matching a payment needs it (src/engine/reconcile.ts). */
export interface PayOrder {
  rev: number;
  unweighed: boolean;
  amountChanged: boolean;
  code: string;
  offerId: string;
  /** its group buy's title ("" for the shop's own goods) */
  title: string;
  seq: number;
  name: string;
  /** cents it comes to */
  due: number;
  state: "unpaid" | "paid" | "cancelled";
  createdAt: number;
  /** 我付好了 (T150): when its buyer said they've paid, while it isn't marked so */
  claimed?: number;
  /** 称重后金额变了 (T204): cents they had paid before it was weighed again, so what's still to come is the rest */
  had?: number;
}

/** 送货路线 (T115): a round of deliveries that's on, in a line: how many of its doors have been gone to; `mine`: this account drives it. */
export interface RoundSaid {
  who: string;
  gone: number;
  of: number;
  mine: boolean;
}

/** 收款对账, for the shop's people (helpers too): its orders of the last PAY_DAYS days, the newest first. The pasted bank notices never leave the phone. */
/** 商家后台 · 订单 (T81, src/engine/desk.ts): a shop's orders of the last 30 days, from all its group buys on one list. */
export interface DeskPage {
  name: string;
  /** what its group buys are called, by their ids ("" for the shop's own goods) */
  offers: Record<string, string>;
  /** 催付款 (T148): the ones whose list keeps its buyers' names to itself; and how the shop is paid */
  quiet: string[];
  paid: Pick<ShopCard, "pay" | "pays">;
  orders: DeskOrder[];
  /** 送货路线 (T115): the rounds of deliveries on now; `mine`: this account drives it; `made`: how many made to order are to be brought too (T118) */
  runs?: RoundSaid[];
  made?: number;
  /** there are older ones than the list holds: each group buy's own page has them */
  more: boolean;
  rights: readonly Right[];
  now: number;
}

/** 订单留言 (T144, src/engine/talk.ts): what's written on an order, for whichever of the two asks, the oldest first. */
export interface TalkPage {
  notes: TalkNote[];
  /** they may still write */
  open: boolean;
  /** the other of the two has looked since this one last wrote */
  seen: boolean;
  /** (for its shop) a phone of its buyer's is told as the shop writes */
  hears?: boolean;
  now: number;
}

/** 送货路线 (T115): something to bring to somebody's door, as whoever drives needs it. */
export interface RunOrder {
  /** an order's; something made to order goes by customRef (src/engine/custom.ts) */
  code: string;
  /** 定制 (T118): the day it was promised for ("2026-12-24") */
  made?: { day: string };
  offerId: string;
  seq: number;
  rev: number;
  /** "" for someone who may not see it (店员账号): a driver needs the door and the number */
  name: string;
  phone: string;
  address: string;
  /** what its buyer wrote with it, and the shop's word for where it goes */
  note: string;
  area: string;
  slotAt: number | null;
  slotEnd: number | null;
  /** cents due; `weigh`: something in it is still to be weighed */
  due: number;
  weigh: boolean;
  paidAt: number | null;
  pickedAt: number | null;
  gone: boolean;
  /** its group buy's goods are in (the shop's own always are); what was made to order is ready */
  here: boolean;
  lines: { name: string; unit: Unit; qty: number }[];
  /** 送礼物 (T158): it's a gift: `name` and `phone` are whose door it is, and this is who gives it and pays, and the card */
  gift?: { from: string; phone: string; words: string };
}
export interface RunPage {
  name: string;
  /** what's to be brought, the earliest first; and what's in the round this account drives, whatever became of it */
  orders: RunOrder[];
  /** what its group buys are called, by their ids ("" for the shop's own goods) */
  offers: Record<string, string>;
  /** about where a round may start from: where the shop has things picked up, its own goods' first; none it can place: none */
  from: (Place & { name: string })[];
  /** the round this account drives, on now or just over */
  run: Run | null;
  /** the shop's others that are on now */
  others: { who: string; gone: number; of: number; codes: string[] }[];
  /** deliveries nobody has confirmed yet: not among them */
  fresh: number;
  /** 示例店: what its made-up deliveries have in them, and what it makes to order (src/engine/run.ts sampleDrops) */
  goods?: string[];
  kinds?: string[];
  rights: readonly Right[];
  now: number;
}

export interface PaymentsPage {
  name: string;
  orders: PayOrder[];
  now: number;
}

export interface SearchCounts {
  helped: { q: string; devices: number }[];
  missing: { q: string; devices: number }[];
}

export type AiBulkEvent = { event: "used"; item: string } | { event: "shown" | "yes" | "no" | "saved" };
export interface AiBulkPeriod {
  shown: number;
  yes: number;
  no: number;
  used: number;
  saved: number;
  shops: string[];
}

export interface GrowthPage {
  aiBulk: AiBulkPeriod[];
  aiUses: number | null;
  events: {
    funnel: number[] | null;
    directAdds: number | null;
    /** 结算前再看看 (T249): how often that page came up, and how often something of it went along to checkout */
    extra: { seen: number; added: number } | null;
    sources: { source: Source; devices: number; orders: number }[];
    /** Rolling 30 days, included just once on the latest period. */
    searches?: SearchCounts;
    shops: { shop: string; label: string | null; views: number; adds: number; orders: number }[];
  }[];
  growth: Growth;
  sources: ReportSource[];
  now: number;
}

/** 站长's 增长 (T184; GET /tuan/api/owner/coming): the pages for merchants (开店, 台球厅) in thirty days, by phones and computers, and where they came from (the most first). */
export interface NewcomersPage {
  days: number;
  seen: number;
  /** pasted a list to see a shop made of it */
  tried: number;
  /** tapped 免费开店 */
  opened: number;
  /** asked for a shop */
  applied: number;
  sources: { source: Source; seen: number; tried: number; opened: number }[];
}

/** 记一单 (T146, src/engine/write.ts): the lists a shop's own people may write an order into, its own goods first. Their codes stay with those who run the shop. */
export interface WritePage {
  books: OfferBook[];
  now: number;
}
/** …and the order, as the shop's list has it. `again`: it was there already, sent once before (a roster pasted twice, 贴名单). */
export interface Wrote {
  order: DeskOrder;
  again?: true;
}
/** 贴名单 (T147): who's in a list already, each by name and by what's in their order, for a roster pasted again with more people in it. Only for those who may see the shop's customers; empty for the rest. */
export interface WhoIsIn {
  in: { seq: number; name: string; lines: [itemId: string, qty: number][] }[];
}

/** 销售报表, for those who run a shop (not its helpers): what came in a day, a week or a month at a time against the stretch before, and the goods that sold in it (src/engine/report.ts). */
export interface ReportPage {
  name: string;
  report: Report;
  /** the goods sold in the report's periods, the most money first (REPORT_GOODS at most) */
  goods: ReportGood[];
  /** 赚了多少 (T151): the list with the most of those whose cost nobody has said; absent: there's none */
  lackIn?: string;
  /** 订单从哪来: the orders in the report's periods by where they came in from, the most first */
  sources: ReportSource[];
  /** what its tables came to; none where the shop never took bookings */
  floor?: FloorSales;
  /** 示例店: all of it is made up, and the page says so */
  demo?: true;
  now: number;
}

/** What a shop's tables came to in the same periods (T86, src/engine/floor.ts), and how many were opened in each hour of the day (24 numbers, midnight first). */
export interface FloorSales extends FloorReport {
  unit: BookingUnit;
  priced: boolean;
  hours: number[];
  /** 桌码 (T91): what was brought to them, in the sums above too */
  brought: FloorExtras;
}

/** 订单从哪来: how many orders came in one way, and what they came to (null: orders from before where they came from was kept) */
export interface ReportSource {
  handed: number;
  source: KeptSource | null;
  orders: number;
  sales: number;
}

/** 顾客名单, for the shop's people: its customers (the latest first, CUSTOMERS_SHOWN at most), how many in all and how many came back. */
export interface CustomersPage {
  /** the shop's name */
  name: string;
  customers: Customer[];
  total: number;
  again: number;
  /** the shop's tags in use, the most used first */
  tags: { tag: string; n: number }[];
}

/** 商家发券, for the shop's people: how many each choice of who reaches, the latest sendings, and how many more it may make today. */
export interface GiftsPage {
  buyers: Record<GiftWho, number>;
  batches: { at: number; off: number; min: number; until: number; note: string; sent: number; used: number }[];
  left: number;
  /** 邀请有礼: the coupons it gave for friends brought, and how many were used */
  invites?: { sent: number; used: number };
}

/**
 * A buyer's 集点卡 at a shop (src/engine/stamps.ts): its terms, the orders toward the next coupon
 * and the coupons to use; the number's last four, and one of this phone's orders of it at the
 * shop (what an order using a coupon shows: OrderInput.stampProof).
 */
export interface StampView extends StampTerms, StampState {
  shop: { slug: string; name: string };
  tail: string;
  proof: string;
}

/** A review as anyone sees it, on its shop's page (src/engine/review.ts): no order code, the name kept short. */
export interface PublicReview {
  stars: number;
  words: string;
  /** its buyer's name as it shows (王*美); "" for whoever was at a table and left none */
  name: string;
  /** what the order held, as it named it; what was booked, or made */
  goods: string;
  /** it's of a visit (T100): a time booked, or something made to order; without it, of an order */
  of?: VisitKind;
  /** the merchant's answer, or "" */
  reply: string;
  /** its pictures (评价带照片), in order: none, or up to three */
  photos: string[];
  at: number;
  /** 有用: its public name (to say it helped), and how many phones said so */
  ref: string;
  helpful: number;
}

/** 有用: a phone's word on a review, as it now stands. */
export interface HelpfulState {
  on: boolean;
  helpful: number;
}

/** 拼单: a friend's link to a group buy: whose it is, kept short (王*美), and how many have ordered from it. */
export interface InviteCard {
  name: string;
  friends: number;
}

/** More of a shop's reviews, older than the last shown. */
/**
 * What a good's own page shows besides its group buy (GET /offers/<group buy>/goods/<good>): what
 * buyers who had it say, and the shop's stars. A good is known by its name, so
 * every option of it counts, in every one of the shop's group buys.
 */
/** 商品问答 (src/engine/questions.ts): an answer as anyone sees it: the shop's, or a buyer's who got the good (their name kept short). */
export interface PublicAnswer {
  shop: boolean;
  name: string;
  words: string;
  at: number;
}

/** A question about a good, with its answers (the shop's first, then the latest); `mine`: this phone asked it. */
export interface PublicQuestion {
  id: string;
  words: string;
  at: number;
  answers: PublicAnswer[];
  /** how many answers it has */
  count: number;
  mine?: boolean;
}

/** 商品问答, on a buyer's order once it's in their hands: a question about one of its goods they haven't answered. */
export interface AskedQuestion {
  id: string;
  good: string;
  words: string;
  at: number;
  /** answers it has so far */
  count: number;
}

/** 订单批量操作: the moves many orders may take together. */
export type BulkMove = "confirm" | "paid" | "picked";

/** 订单批量操作: how many orders moved, and how many were passed by (as asked already, cancelled, or not the group buy's). */
export interface BulkMoved {
  changed?: AmountChange[];
  done: number;
  passed: number;
}

/** 商品问答, for a shop's people: its questions, the latest first. */
export interface QuestionsPage {
  questions: MyQuestion[];
}

/** 商品问答, for a shop's people: a question with every answer, hidden or not. */
export interface MyQuestion {
  id: string;
  good: string;
  words: string;
  at: number;
  hidden: boolean;
  answers: (PublicAnswer & { id: string; hidden: boolean })[];
}

export interface GoodTalk {
  /** 商品问答: the questions answered (and this phone's own waiting), the latest first; how many are answered */
  questions: PublicQuestion[];
  questionCount: number;
  /** the shop's: from three reviews (null before), and how many it has */
  stars: number | null;
  count: number;
  /** the latest of the reviews of orders that had it, newest first */
  reviews: PublicReview[];
  /** 大家晒的图: the latest of those reviews with pictures, newest first, and how many there are */
  shots: PublicReview[];
  shotCount: number;
}

/**
 * Why a good is 为你推荐 to this phone (src/engine/foryou.ts): bought before at its shop, kept, on sale,
 * new, or simply at a shop it kept or bought from.
 */
export type ForYouWhy = "again" | "kept" | "sale" | "new" | "keptShop" | "boughtShop";

/** 为你推荐 on home (POST /foryou): goods taking orders now at the shops this phone kept or bought from, the likeliest first, each with why. */
export interface ForYouPage {
  goods: (ShopGood & { offerId: string; store: boolean; shop: { slug: string; name: string }; why: ForYouWhy })[];
}

/** Goods found by what's typed on home (GET /search?q=): taking orders now at the shops shown on home, the best matches first. */
export interface SearchPage {
  goods: (ShopGood & { offerId: string; store: boolean; shop: { slug: string; name: string; kind: ShopKind } })[];
  /** more were found than are listed */
  more: boolean;
}

export interface AlsoPage {
  terms: string[];
  goods: SearchPage["goods"];
}

/** What's new at the shops this phone kept (POST /shops/news): the last week's, only shops with some, in the order asked. */
export interface NewsPage {
  shops: ShopNews[];
}
export interface ShopNews {
  slug: string;
  name: string;
  logo: string | null;
  color: Color;
  /** its own goods' group buy (to order any day), where it put new goods up: their tiles' way in; else null */
  store: string | null;
  /** its own goods put up lately, newest first */
  goods: ShopGood[];
  /** its group buys put up lately and taking orders (or about to: `opensAt`, 定时开团), newest first */
  offers: { id: string; title: string; closesAt: number; opensAt: number | null }[];
}

/** The coupons this phone claimed, as they stand now (POST /coupons/look, by group buy): each group buy still there with the claimed codes still among its coupons, in the order asked. */
export interface CouponsPage {
  offers: {
    offerId: string;
    /** its title ("" for a shop's own goods) */
    title: string;
    store: boolean;
    shop: { slug: string; name: string };
    /** taking orders now: its coupons can be used */
    open: boolean;
    /** when a group buy closes (a shop's own: far off) */
    closesAt: number;
    /** the codes asked that are still its coupons, as its page shows them (used up or not) */
    coupons: Coupon[];
  }[];
}

/** Goods this phone kept, as they stand now (POST /goods/look): in the order asked, null for one that isn't there any more (or isn't public). */
export interface LookPage {
  goods: (LookedGood | null)[];
}
export interface LookedGood {
  offerId: string;
  itemId: string;
  name: string;
  variant: string;
  photo: string | null;
  /** now: on sale, its sale's price, its price as `compareAt` */
  price: number;
  compareAt: number | null;
  sale: Sale | null;
  unit: Unit;
  /** can be had now: its group buy (or shop) takes orders and some of it is left */
  left: boolean;
  /** (`demo`: an example shop, and its goods say so) */
  shop: { slug: string; name: string; demo?: true };
}

/** A code a buyer typed at checkout, as the group buy has it (POST /offers/<id>/code): what it takes off, from how much goods. */
export interface CodeCheck {
  code: string;
  off: number;
  percent: number;
  min: number;
}

export interface ReviewsPage {
  reviews: PublicReview[];
  more: boolean;
}

/** A review as its shop's people see it, to answer it; the site's owner also takes one down. */
export interface MyReview extends PublicReview {
  /** what it's answered by: its order's code, or its own name where it's of a visit */
  code: string;
  hidden: boolean;
}

/** A shop as its own people see it to change what it says about itself. */
export interface MyShopPage extends Partial<HelpersPage> {
  shop: ShopCard;
  status: ShopStatus;
  /** Shown on the tool's home. */
  listed: boolean;
  /** Its people get yesterday's business by mail each morning (每日小结; off unless they turn it on). */
  summary: boolean;
  /** 集点卡: its stamp card's terms, or none */
  stamps: StampTerms | null;
  /** 邀请有礼: its reward for a buyer whose link brings a new customer, or none */
  invite?: InviteTerms | null;
  /** 店铺公告: the notice it hung, with its last day (one whose day has passed too, to hang again), or none */
  notice?: Announcement | null;
  /** 帮人开店 (T122): its link, while it waits to be taken (the site's owner alone) */
  give?: Give;
  /** for a helper: how the shop is paid isn't theirs to change (T171) */
  helps?: true;
}

/** 店员账号: a shop's helpers, in the order they were added (src/engine/helpers.ts); so too after one was added, changed or taken out. */
export interface HelpersPage {
  helpers: Helper[];
  /** for a helper who manages them: which one they are, and the rights they have, the only ones they can give (T173). Whoever runs the shop gives any. */
  me?: Pick<Helper, "email" | "rights">;
}

/** Placing an order, and changing one (the phone number of an order can't be changed). */
export interface OrderInput {
  quote: Quote;
  /** made by the phone, one per order: sending it twice makes one order */
  key: string;
  name: string;
  phone: string;
  wechat?: string;
  how: How;
  pickupId?: string;
  ruleId?: string;
  address?: string;
  note?: string;
  /** `price`: what the phone showed for one unit; one that has moved since is refused ("price") rather than charged */
  /** `price` and `multi` (src/engine/multi.ts multiKey): what this phone showed for each, so a change since is said, not charged */
  lines: { itemId: string; qty: number; price?: number; multi?: string }[];
  /** a code (src/engine/deals.ts): "" or none for none; changing an order, "" takes its code out */
  code?: string;
  /** 预约时间: the start of the time picked, where the group buy has times to book (not for what's mailed) */
  slot?: number;
  /** 小费 (T73): cents, where the shop takes tips */
  tip?: number;
  /** 集点卡 and 店铺券: with their code, the code of an earlier order of this number at the shop that this phone holds (`stampProof`: as pages before 店铺券 sent it) */
  proof?: string;
  stampProof?: string;
  /** 店铺券: with its code, the coupon's id */
  gift?: string;
  /** 拼单: the public name of the order whose link this came from (a friend's), if any */
  from?: string;
  /** 订单从哪来 (src/engine/types.ts SOURCES): where this phone came in from on the visit that led to it; kept with a new order only */
  source?: Source;
  /** 热门 15: the goods in it that this phone opened from the front of 为你推荐 within the day (their ids), for its merchant's numbers */
  top?: string[];
  /** …and those it opened under a good like them (类似商品, T175) */
  near?: string[];
  /** 送礼物 (T158): it's for somebody else, and the card that goes with it */
  to?: ToInput;
  /** 万一没货 (T199): what they'd like then; none for being asked */
  ifOut?: IfOut;
  /** 一起点 (T169): everybody's goods are ordered, as that one has them now, by the phone that started it (`key`); `lines` are what this page showed of them */
  party?: { token: string; key: string };
}

/**
 * 送礼物 (T158, src/engine/present.ts): one to wrap (POST /tuan/api/offers/<id>/presents): an order without when and where, and who
 * it's for. `door`: it may be brought or posted too, the giver paying for that. (One whose giver says when and where is an order
 * with `to` in it.)
 */
export interface PresentInput extends Pick<OrderInput, "key" | "name" | "phone" | "wechat" | "note" | "lines" | "code" | "tip" | "proof" | "gift" | "source" | "top"> {
  to: ToInput;
  door: boolean;
}
export interface ToInput {
  name: string;
  words: string;
  wrap?: Wrap;
  phone?: string;
}
/** Taking one (POST /tuan/api/presents/<token>): when, where, and how the shop reaches them. */
export interface PresentTake extends Pick<OrderInput, "phone" | "how" | "pickupId" | "ruleId" | "address" | "note" | "slot"> {
  name: string;
}
/** A gift by its link: what's in it, never what it cost. */
export interface PresentPage {
  token: string;
  state: PresentState;
  from: string;
  to: string;
  words: string;
  wrap: Wrap;
  /** until when it can be taken */
  until: number;
  goods: { name: string; unit: Unit; qty: number; photo: string | null }[];
  shop: Pick<ShopCard, "slug" | "name" | "demo"> & { color: Color; logo: string | null; look?: Pick<ShopLook, "wechat" | "phone" | "email" | "instagram"> };
  offer: { id: string; kind: OfferKind };
  /** while it can be taken: how, and when (null: no times are booked there); not what any of it costs */
  take?: { points: PickupPoint[]; rules: Pick<DeliveryRule, "id" | "kind" | "label" | "hours">[]; slots: SlotDay[] | null };
  /** …and why it can't just now: something in it has run out, or it isn't taking orders */
  trouble?: "soldout" | "closed";
  /** taken, for whoever did (x-tail: their number's last four): their ticket */
  ticket?: PresentTicket;
  /** for its giver (x-key): when it was opened and taken, its order, and cents its goods come to with what's off them */
  mine?: { openedAt: number | null; takenAt: number | null; goods: number; order: { code: string; tail: string } | null };
  now: number;
}
export interface PresentTicket extends Pick<BuyerOrder, "code" | "seq" | "status" | "how" | "address" | "slot" | "track" | "picked"> {
  /** sent by post */
  post: boolean;
  name: string;
  point: PickupPoint | null;
  rule: { label: string; hours: string } | null;
  /** a group buy's goods are in */
  arrived: Arrived | null;
  door?: string;
  run?: OrderPage["run"];
}

/**
 * 一起点 (T169, src/engine/party.ts): one order several people fill. POST /tuan/api/offers/<id>/parties starts one, with the part of
 * whoever does; POST /tuan/api/parties/<token> puts one's part in (none of anything: takes it out). The key each phone made for it
 * (x-key) says whose it is.
 */
export interface PartInput {
  name: string;
  lines: { itemId: string; qty: number }[];
}
/** What whoever started it does (POST /tuan/api/parties/<token>/<move>): calls it off, takes somebody's part out, or says they've had somebody's money (or not after all). */
export type PartyMove = "end" | "out" | "paid";
/** One by its link, as anybody who has it may see it. */
export interface PartyPage {
  token: string;
  /** which state of it this is: asked with it (x-since), there's nothing to read while it hasn't changed */
  rev: string;
  state: PartyState;
  /** until when parts can be put in */
  until: number;
  shop: Pick<ShopCard, "slug" | "name" | "demo"> & { color: Color; logo: string | null };
  offer: { id: string; kind: OfferKind; title: string; photo: string | null };
  /** whose phone this is: which part is theirs, and whether they started it; `missed`: it was ordered a moment before theirs came. null: nobody's in it */
  me: { id: string; host: boolean; missed?: true } | null;
  /** the first is whoever started it */
  parts: PartView[];
  /** everybody's goods, in cents, what comes off them, and how many things that is; an estimate where something is weighed */
  goods: number;
  off: number;
  pieces: number;
  estimate: boolean;
  /** while it's being filled: what a little more would take off, from what's counted for that now */
  more?: { deals: SpendDeal[]; left: number };
  /** …and why it can't be ordered as it is: something in it has run out, no day has all of it (哪几天有, T155), or nothing is ordered there just now */
  trouble?: "soldout" | "days" | "closed";
  order?: PartyOrder;
  now: number;
}
export interface PartView {
  id: string;
  name: string;
  /** `short`: not so much of it is left as everybody wants */
  goods: { itemId: string; name: string; unit: Unit; qty: number; amount: number; photo: string | null; short?: true }[];
  /** cents: their goods, before what comes off */
  sum: number;
  /** once it's an order: what their part of it comes to; and whether they've paid whoever paid (said to those two) */
  share?: Share;
  paid?: boolean;
}
/** …and the order it became: how it stands, and nothing of its buyer's but to them (`mine`). */
export interface PartyOrder extends Pick<BuyerOrder, "seq" | "status" | "how" | "slot" | "track" | "picked"> {
  post: boolean;
  /** where it's picked up (or the area it's brought to), its address for a pickup, and the shop's hours */
  place: string;
  address: string;
  hours: string;
  arrived: Arrived | null;
  /** cents, what it all comes to */
  total: number;
  mine?: { code: string; tail: string };
}

/** An order as its buyer sees it. */
export interface BuyerOrder {
  receivedAt?: number | null;
  hereSeen?: boolean;
  code: string;
  seq: number;
  name: string;
  /** the phone number's last four digits */
  tail: string;
  wechat: string;
  how: How;
  address: string;
  note: string;
  status: OrderStatus;
  paid: boolean;
  /** when the shop marked it paid: its receipt's date (T149); absent in a copy a phone kept from before */
  paidAt?: number | null;
  picked: boolean;
  /** when it was handed over (or sent), or null */
  pickedAt?: number | null;
  /** its tracking number (and carrier) once it's sent, or "" */
  track: string;
  goods: number;
  fee: number;
  final: number | null;
  /** 退款入账: cents its shop gave back for a problem with it; 0 for none */
  refunded: number;
  /** cents the deals took off, and what they were (src/engine/deals.ts) */
  off: number;
  deals: Applied[];
  createdAt: number;
  updatedAt: number;
  /** (its good's first picture as it is now, on the order's own page) */
  lines: (OrderLine & { amount: number; photo?: string | null })[];
  /** 预约时间: the time booked, or null */
  slot: { at: number; end: number; words?: { zh: string; en: string } } | null;
  /** 税和小费 (T73, src/engine/tax.ts): cents of GST, PST and tip, and the rates charged; absent where there are none */
  gst?: number;
  pst?: number;
  tip?: number;
  rates?: { gst: number; pst: number };
  /** 我到了 (src/engine/here.ts): when its buyer said they were at the pickup point, or null */
  here: number | null;
  /** 拼单: its public name, for the link that invites friends */
  ref?: string;
  /** 送礼物 (T158): who it's for, and the card; `took`: they chose when and where themselves, and what they typed is between them and the shop */
  to?: { name: string; words: string; phone: string; took: boolean };
  /** 有一样没货了 (T198): what its shop took off it since they last changed it, and what was too much on one that's paid for */
  short?: Short;
  /** 称重后金额变了 (T204): cents they had paid, while its shop is looking at the difference */
  had?: number;
  /** 万一没货 (T199): what they said they'd like then */
  ifOut?: IfOut;
}

export interface OrderPage {
  amountChanged?: boolean;
  order: BuyerOrder;
  offer: { id: string; kind: OfferKind; title: string; closesAt: number; state: OfferState; arrived: Arrived | null };
  shop: Pick<ShopCard, "slug" | "name" | "contact" | "pay" | "pays" | "permits" | "invite" | "pace"> & {
    permit?: string;
    /** 示例店 (T72): the order is only a demo */
    demo?: boolean;
    look?: Pick<ShopLook, "wechat" | "phone" | "email" | "instagram">;
    /** its color and logo, for the ticket (T78; a copy a phone kept from before has neither) */
    color?: Color;
    logo?: string | null;
    /** 休息几天 (T112): the days it's away, on or coming, while this is still to be had from it at no set time */
    away?: Away | null;
  };
  point: PickupPoint | null;
  /** 送货路线 (T115): it's on its way: how many doors the driver has been to, and how many are still before this one */
  run?: { gone: number; ahead: number };
  /** 门牌 (T111): where exactly it's picked up, once the shop has confirmed it and until it's in their hands; "": there's one, told then; absent: none given, or it's over */
  door?: string;
  rule: DeliveryRule | null;
  /** the buyer may still change or cancel it themselves; `mayCancel`: its shop changed it (T198), so they may call it off, its list closed or not */
  mayChange: boolean;
  mayCancel?: true;
  /**
   * 你的单，只认你的账号 (T174): it was placed from an account this phone isn't signed in to, so the page says where it is and what's
   * in it, not whose it is. Nobody's signed in (`out`), somebody else is (`other`), or it can't be told just now (`busy`)
   */
  hidden?: "out" | "other" | "busy";
  /** (on the buyer's own page) their review of it, or null; and whether they may write one now: it's in their hands and has none */
  review?: { stars: number; words: string; reply: string; photos: string[]; at: number; ref?: string; helpful?: number } | null;
  mayReview?: boolean;
  /** 拼单 (on the buyer's own page): the orders that stand placed from its link, and the latest of their names, kept short (王*美); and whose link it came from, kept short, or null */
  invited?: { count: number; names: string[]; rewarded?: number };
  /** 商品问答 (once in their hands): questions about its goods for its buyer to answer */
  asked?: AskedQuestion[];
  /** 订单留言 (T144, on the buyer's own page): whether they and the shop may still write on it, and where that stands (null: nothing's been written) */
  talk?: { open: boolean; state: TalkState | null };
  /** 下一团 (T154): its group buy has closed, and the one of the same series that takes orders now (its id), to order from again */
  next?: string;
  /** 订单有问题 (on the buyer's own page): the problem they raised with what the shop answered, or null; and whether they may raise one now */
  issue?: Issue | null;
  mayIssue?: boolean;
  joined?: string | null;
  /** 一起点 (T169): several people filled it: its link, and how many they were */
  party?: { token: string; people: number };
  now: number;
}

// ---------- what a merchant sees ----------

export interface Me {
  name: string;
  email: string;
  /** the site's owner: sets shops up, and may look after any of them */
  owner: boolean;
  /** the owner, on a phone his key hasn't opened: /admin opens it */
  locked?: true;
}

export interface MyOffer {
  id: string;
  kind: OfferKind;
  title: string;
  status: OfferStatus;
  closesAt: number;
  /** 定时开团: when it starts taking orders (as kept: it may have come), or null */
  opensAt: number | null;
  /** 每周都开 (T154); and it put itself up in the last three days */
  weekly?: true;
  rolled?: true;
  /** orders that stand, and how many of them nobody has confirmed yet */
  orders: number;
  fresh: number;
  /** 订单有问题: its orders with a problem not settled yet */
  issues: number;
  /** Net cents due across standing orders, estimated while weights are missing. */
  total: number;
  unweighed: number;
  /** Has a priced item in stock and a way to receive it. Check opening times separately. */
  orderable: boolean;
  /** the first of its goods with a picture (T81), and how many goods it has */
  photo: string | null;
  goods: number;
}

/** How a shop's floor stands this minute (在线预约, T80; T86), on its merchant's home. */
export interface ShopFloor {
  on: boolean;
  /** how many are still to come today, wait for its word (whatever their day), and wait in line now (排队等位, T85) */
  today: number;
  fresh: number;
  waiting: number;
  /** 桌码 (T91): what its tables ask for that nobody has seen to */
  wants: number;
  /** somebody has booked with it on the site, ever */
  first: boolean;
  unit: BookingUnit;
  /** it says what one costs (or did): what its tables came to is worth saying in money */
  priced: boolean;
  /** open now, and until when; or when it opens next */
  open: boolean;
  turns: number | null;
  /** places free for half an hour or more (what its page says), and how every one of them stands */
  spare: number;
  now: FloorNow;
  /** the next few to come, today's first; a name only for those who may see its customers */
  coming: Pick<Booking, "code" | "at" | "what" | "people" | "name" | "status">[];
  /** what its tables came to on each of the last seven days, today the last; for those who see its numbers */
  days: { day: string; n: number; amount: number }[] | null;
}

export interface MyShop {
  /** 税和小费 (T73): what it charges, where it charges anything */
  tax?: ShopTax;
  /** when the shop came (ms), for its first 30 days marked 新店 */
  since: number;
  /** whether the shop is shown on home */
  listed: boolean;
  /** 休息几天 (T112): the days it's away, on or to come; none: none */
  away?: Away;
  slug: string;
  name: string;
  kind: ShopKind;
  status: ShopStatus;
  /** 店员账号: this account's part in it. A helper gets its group buys and what waits to be done, and nothing of how it's doing (its numbers, reviews and questions come empty). */
  role: MemberRole;
  rights: readonly Right[];
  /** its page has a cover or a logo: the first of a new shop's steps (Today.tsx) */
  dressed: boolean;
  /** (T109) it says how it's paid, and how it's reached: what a buyer asks first, and another of those steps (absent: what this phone kept from before it was told) */
  tells?: { pay: boolean; reach: boolean };
  /** 商家后台 (T81): its face, over its own pages */
  look: Pick<ShopLook, "color" | "logo" | "cover">;
  /** A merchant-uploaded cover that this shop can reuse on its goods. */
  cover?: string;
  /** 卖出第一单: when its first order came in (null: none yet, a helper's view, or before this was kept) */
  firstAt: number | null;
  offers: MyOffer[];
  /** how it's doing: today, the last seven days, what's waiting, what sells best (src/engine/pulse.ts) */
  pulse: Pulse;
  /** what buyers say: its stars added up (or null), how many reviews, how many still unanswered */
  reviews: { stars: number | null; count: number; waiting: number };
  /** 商品问答: questions asked (not hidden), and how many the shop hasn't answered */
  questions: { count: number; waiting: number };
  /** 订单留言 (T144): the orders whose buyer wrote something nobody at the shop has looked at, for whoever works its orders; absent: none */
  talks?: number;
  /** …of them, the ones that only say they've paid (我付好了, T150); absent: none */
  claims?: number;
  /** the asking, when the shop came from an application not yet let in (or turned down) */
  application?: Application;
  /** 帮人开店 (T122): got ready for somebody who hasn't taken it yet: its link (the site's owner alone) */
  give?: Give;
  /** 勋章 (src/engine/badges.ts): every badge, with how far to its next; for those who see its numbers, once it's live */
  badges?: Badge<ShopBadgeId>[];
  /** 在线预约 (T80): how its floor stands, for whoever works it; absent: it never set bookings up */
  booking?: ShopFloor;
  /** 一次加好照片 (T132): how many of its goods have no picture, for whoever may change what it sells; absent: none */
  bare?: number;
  /** 定制 (T83): whether it makes things to order, how many wait for its word, how many are to be made or handed over by tomorrow, and how many aren't over; absent: it never set it up */
  /** 送货路线 (T115): what's agreed to and to be brought to people's doors, for whoever may handle orders, and the rounds of it on now; absent: nothing */
  bring?: { n: number; runs?: RoundSaid[] };
  custom?: { on: boolean; fresh: number; due: number; open: number; /** anybody has asked it for something, ever */ asked: boolean };
}

/** 帮人开店 (T122): the shop as whoever has its link looks it over before taking it. */
export interface TakePage {
  shop: ShopCard;
}

/** Waiting for the site's owner; sent back to be changed; let in; turned down. */
export type ApplicationState = "waiting" | "returned" | "accepted" | "declined";

/** A merchant asking to open a shop, as they and the site's owner see it. */
export interface Application {
  /** the shop as it asks to be: everything it will say about itself */
  shop: ShopCard;
  /** the account that asked */
  email: string;
  /** for the site's owner alone */
  note: string;
  state: ApplicationState;
  /** the owner's word on sending it back, or on saying no */
  reply: string;
  sentAt: number;
}

export const contactHint = (text: string) => /@|https?:|www\.|微信|wechat|(?:\d[\s()+.\p{Pd}]*){7}/iu.test(text.normalize("NFKC"));

export interface AiItem {
  name: string;
  detail: string;
  section: string;
}

export interface AiXhs {
  title: string;
  body: string;
}

export interface OwnerTask {
  kind: "application" | "issue" | "question" | "empty" | "confirmation";
  slug: string;
  name: string;
  code: string | null;
  good: string | null;
  href: string;
  since: number;
  ageMs: number;
}

/** 出错的地方 (T135), for the site's owner: what broke, the latest first. */
export interface FaultsPage {
  faults: FaultSeen[];
}

/** 告诉温村好物 (T201): what a buyer tells the site of a shop; of a good of it, `good`: the list it's on and its id there, with a dot between. */
export interface ReportSent {
  why: ReportWhy;
  words: string;
  reach: string;
  good?: string;
}
/** …and those the site's owner still has to look at, the latest first. */
export interface ReportsPage {
  reports: ReportSeen[];
}
/** What's done about one: looked into and done with; its shop stopped, or put back. */
export type ReportMove = { do: "close" | "stop" | "open" };

export interface OwnerTasks {
  counts: Record<OwnerTask["kind"], number>;
  oldest: OwnerTask[];
  items: OwnerTask[];
  next: string | null;
}

export interface MyHome {
  ai: boolean;
  me: Me;
  shops: MyShop[];
  /** the site's owner alone: the applications waiting for an answer, then those sent back */
  applications?: Application[];
  now: number;
}

/** 手机推送 (src/server/push.ts): the public half of the Worker's key, which a phone subscribes with (base64url). */
export interface PushKey {
  key: string;
}
/** A phone asks to be told, or not any more: of a merchant's new orders (POST /tuan/api/my/push), of an order's moves (POST /tuan/api/orders/<code>/push). */
export interface PushInput {
  do: "on" | "off";
  /** 早上一条 (T119), for a merchant's phone: whether it hears each morning what's due too; left out: as it was */
  morning?: boolean;
  /** as the browser gives it (PushSubscription.toJSON()) */
  sub: { endpoint: string; keys: { p256dh: string; auth: string } };
  lang: "zh" | "en";
}
export interface PushState {
  on: boolean;
  /** all of a phone's orders at once (POST /tuan/api/orders/push): how many held */
  orders?: number;
  /** a phone's kept goods (POST /tuan/api/goods/push): how many it's told of (the public ones) */
  goods?: number;
  /** a phone's kept shops (POST /tuan/api/shops/push): how many it's told of (the live ones) */
  shops?: number;
}
/** 到货告诉我 (T126): a phone asks to hear when a sold-out good is back (POST /tuan/api/offers/<id>/goods/<good>/wait), takes it back, or asks whether it still waits. `sub`: where it can be told; one that can't be still counts. */
export interface WaitInput {
  do: "on" | "off" | "check";
  /** what it was given when it asked */
  token?: string;
  sub?: PushInput["sub"];
  lang?: "zh" | "en";
}
export interface WaitState {
  on: boolean;
  token?: string;
  /** it can be had now: nothing to wait for */
  here?: boolean;
  /** an example shop's: nothing is kept, and nobody's told */
  demo?: boolean;
}
/** 有位告诉我 (T128): a phone waits for a time that's full at a shop that takes bookings, or any time that day (`at` null), or no more (POST /tuan/api/shops/<slug>/booking/wait). The answer is a WaitState: `here`, it's free now. */
export type SeatAsk = ({ do: "on"; sub?: PushInput["sub"]; lang?: "zh" | "en" } & (SeatWanted | { token: string })) | { do: "off"; tokens: string[] };
/** How the times a phone waits for stand, in the order it asked ({ tokens }, POST /tuan/api/seats): null where there's nothing to wait for any more. */
export interface SeatsPage {
  seats: ("full" | "free" | null)[];
}
/** 一次加好照片 (T132): the goods of a shop that have no picture (GET /tuan/api/my/shops/<slug>/pictures), and what's left of them once some are put in ({ pictures: Pictured[] }). */
export interface PicturesPage {
  goods: BareGood[];
}
/** 现在有多少 (T126): a list's goods and what there is of each now (GET /tuan/api/my/offers/<id>/stock), the same answer once it's changed ({ changes: StockChange[] }). */
export interface StockPage {
  offer: { id: string; kind: OfferKind; title: string; /** a shop's own goods whose buyers book a time: so much a day is by the day they're for (T156) */ times?: true };
  goods: StockGood[];
  /** just changed: how many phones that waited are told, and whether at once or in the morning */
  told?: { phones: number; now: boolean };
}
/** 成本 (T151): what a list's goods cost its shop (GET /tuan/api/my/offers/<id>/costs), for those who see its numbers; the same answer once it's changed ({ changes: CostChange[], past }). */
export interface CostPage {
  offer: { id: string; kind: OfferKind; title: string };
  goods: CostGood[];
  /** a group buy's: cents its deals took off and that were given back */
  less: number;
}
/** What a merchant's notification says once its button was pressed (POST /tuan/api/push/act). */
export interface PushActed {
  t: string;
  b: string;
}

/** One group buy with every order in it, cancelled ones too, and the sheets. Only for those who run the shop. */
export interface MyOfferPage<T extends MerchantOrder = MerchantOrder> {
  shop: Shop;
  offer: Offer;
  items: Item[];
  points: PickupPoint[];
  rules: DeliveryRule[];
  /** 满减 and codes */
  deals: Deal[];
  orders: T[];
  /** by order code, how many orders its buyer (by phone) had placed at this shop before it, still standing: a buyer coming back (only those with one) */
  repeats: Record<string, number>;
  /** 顾客备注和标签: the shop's word about the numbers in it, by their last ten digits */
  notes: Record<string, CustomerNote>;
  /** 订单有问题: the problems its buyers raised, by order code */
  issues: Record<string, Issue>;
  /** 订单留言 (T144): where the writing on its orders stands, by order code, for those with any */
  talks?: Record<string, TalkState>;
  /** 成本 (T151): what a price unit of its goods costs, by their ids, for those who see the shop's numbers; absent for the rest, and for a shop's own goods */
  costs?: Record<string, number>;
  /** 每周都开 (T154, src/engine/rolls.ts): what the next one will be, for one that comes every week and whose next isn't up (why it waits, once this one has closed: heldOf) */
  coming?: { title: string; closesAt: number; opensAt: number | null };
  /** the one that came after it, by itself or by hand */
  next?: { id: string; title: string; closesAt: number; opensAt: number | null };
  /** 开团提醒: the phones that asked to be told when it opens, while it's still to open (else 0) */
  reminders: number;
  /** 店员账号: this account's part in its shop (a helper confirms, marks paid and handed over, weighs and gives tracking numbers; the rest isn't theirs) */
  role: MemberRole;
  rights: readonly Right[];
  summary: Summary;
  now: number;
}

/**
 * A group buy as its merchant changes it: what the document it was made from says now, each part
 * under its id. `used`: an order names the part, so it can change but not go.
 */
export interface MyOfferDoc {
  revision: number;
  /** `tax`: 税和小费 (T73), what the shop charges, where it charges anything */
  shop: Pick<Shop, "slug" | "name" | "kind" | "status"> & { tax?: ShopTax };
  offer: Pick<Offer, "id" | "kind" | "status" | "title" | "note" | "closesAt" | "opensAt" | "roster" | "slots"> & { /** 每周都开 (T154) */ weekly?: Weekly | null };
  items: (Item & { used: boolean; pack?: string })[];
  /** `door`: 门牌 (T111), what only the ticket of a confirmed order says */
  points: (PickupPoint & { used: boolean; door: string })[];
  rules: (DeliveryRule & { used: boolean })[];
  /** 满减 and codes, and how many orders that stand have each code */
  deals: Deal[];
  uses: Record<string, number>;
  now: number;
}

// Additional persisted fields carried on the merchant's order.
declare module "./engine/types" {
  interface Order {
    post?: boolean;
    receivedAt?: number | null;
    hereSeen?: boolean;
  }
}

/** What a merchant does to an order. */
export type OrderMove =
  | { do: "received" }
  | { do: "seen"; here: number }
  | { do: "confirm" }
  | { do: "paid"; on: boolean; expectedRev: number; expectedDue: number }
  | { do: "picked"; on: boolean }
  /** its tracking number (and carrier), or "" to take it off: a delivery's only */
  | { do: "track"; track: string }
  | { do: "cancel" }
  /** what the scale said, for the weighed things in it (null: not weighed after all) */
  | { do: "weigh"; lines: { itemId: string; actual: number | null }[] }
  /** 有一样没货了 (T198, src/engine/short.ts): how much of some of its goods there still is, and what goes in their place; and what was too much on a paid one, given back */
  | ({ do: "short" } & ShortAsk)
  | { do: "gaveback" };

/** What a merchant does to a group buy. */
/** What a merchant does to a group buy: open it, close it, say the goods are in (with a line on when and where), or take that back; `opennow`: 定时开团, open one put up ahead without waiting for its time. */
export type OfferMove = { do: "open" } | { do: "close" } | { do: "opennow" } | { do: "arrived"; note: string } | { do: "unarrived" } | { do: "weekly"; weekly: Weekly | null };

/** 订单动态: an order's timeline, the oldest first, for its shop's people (src/engine/timeline.ts). */
export interface StepsPage {
  steps: Step[];
}

/** A new group buy's id, or a shop's address. */
export interface Made {
  id: string;
}

/** An order after a merchant's move, as the merchant sees it. */
export interface Moved {
  changed?: AmountChange;
  order: MerchantOrder;
}

/** Snapshot checked on the phone. Rows sharing a transfer must move together. */
export interface CheckedPayment {
  code: string;
  expectedRev: number;
  expectedDue: number;
  group?: number;
}

export interface AmountChange {
  code: string;
  expectedDue: number;
  due: number;
}
