// 手机推送: what a phone is told, and what a phone may give to be told (src/server/push.ts sends it).
// A merchant's phone hears of each new order in their shops; a buyer's, of where their order
// stands (confirmed, paid, the goods in, posted, cancelled), and of the goods it kept: one that
// costs less than it was told of (a sale's price counts), or can be had again. On a lock screen anyone near may read
// it. Leave personal details in the app. Each message is in the language the phone asked for.
import { bookingClock, bookingWhen, labelOf, type Booking, type BookingPlan, type BookingUnit } from "./booking";
import { refCustom, type CustomRequest } from "./custom";
import type { SeatWanted } from "./seats";
import type { Issue } from "./issue";
import { readyWords, type Said, type TalkSide } from "./talk";
import { visitKind } from "./review";
import type { Waiter } from "./line";
import type { TableWant } from "./table";
import { toHand, type Morning } from "./morning";
import { amountChanged, dueOf, owesBack } from "./summary";
import { dollars } from "./money";
import type { Sale } from "./sale";
import { vancouverHour } from "./time";
import { clockOf, dayWords, momentText, slotOf, slotText, spanOf } from "./slots";
import { priceUnit, weighed, type OfferBook, type Order, type Unit } from "./types";

export type PushLang = "zh" | "en";
/**
 * What the service worker shows (src/client/sw.js): title, body, the page a tap opens, and a tag
 * (one per order: a newer word replaces an older one). A merchant's new order has a button too,
 * to confirm it from the notification where the phone shows buttons (Android, computers), with the
 * pass that lets that phone do so (src/server/push.ts actPass).
 */
export interface PushMessage {
  t: string;
  b: string;
  u: string;
  g: string;
  a?: { action: "confirm"; title: string }[];
  k?: string;
  /** something new that waits for a merchant's word: one more on their app's icon (T117, src/client/sw.js) */
  w?: 1;
}
/** A phone's subscription, as its browser gives it: its push service's address for it, and its two keys (base64url). */
export interface PushSub {
  endpoint: string;
  p256dh: string;
  auth: string;
}
/** `soon`: 预约提醒, the time the buyer booked starts within the hour (src/server/push.ts remindSlots). */
export type OrderEvent = "confirmed" | "paid" | "arrived" | "sent" | "cancelled" | "soon" | "short" | "back";
/** A good a phone kept, as it stands now (src/server/store.ts lookGoods). */
export interface KeptNow {
  offerId: string;
  itemId: string;
  name: string;
  variant: string;
  price: number;
  compareAt: number | null;
  sale: Sale | null;
  unit: Unit;
  shop: { name: string };
}

/** Phones told of one order, of one merchant's account; orders one phone is told of. */
export const SUBS_PER_ORDER = 5;
export const SUBS_PER_ACCOUNT = 10;
export const ORDERS_PER_PHONE = 30;
/** Goods one phone is told of: as many as a phone keeps (src/client/api.ts keepGood). */
export const GOODS_PER_PHONE = 60;
/** Shops one phone is told of: as many as a phone keeps (src/client/api.ts keepShop). */
export const SHOPS_PER_PHONE = 30;

/**
 * 收藏提醒 and 上新提醒 are told by day only: from 9 in the morning to 9 at night on Vancouver's
 * clock (what comes in the night waits for the morning). An order's news goes at once.
 */
export const byDay = (now: number): boolean => {
  const hour = vancouverHour(now);
  return hour >= 9 && hour < 21;
};

/** A shop a phone kept, and what's new there since it was last told: group buys opened, goods of its own added (the newest first). */
export interface ShopNewsNow {
  slug: string;
  name: string;
  /** `opensAt`: 定时开团, its opening time while that's still ahead */
  offers: { id: string; title: string; opensAt?: number | null }[];
  goods: { offerId: string; itemId: string; name: string }[];
}
/** Phones told at once: a request may make only so many of its own (the free plan's 50), and a few go to the database and mail. */
export const PUSH_SENDS_MAX = 40;
const ENDPOINT_MAX = 1000;
/** The push services of the browsers there are: Chrome's and Edge's on Android (Google's), Firefox's, Safari's, Edge's on Windows. Only these are written to. */
const PUSH_HOST_RE = /^(fcm\.googleapis\.com|android\.googleapis\.com|[a-z0-9-]+\.push\.services\.mozilla\.com|[a-z0-9.-]*push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/;

const B64U_RE = /^[A-Za-z0-9_-]+$/;
/** How many bytes a base64url string holds (no padding), or -1 when it isn't one. */
function b64uBytes(text: string): number {
  if (!B64U_RE.test(text) || text.length % 4 === 1) return -1;
  return Math.floor((text.length * 3) / 4);
}

/**
 * A subscription a phone sent, checked: an https address at a known push service (or at `testHost`,
 * which only the tests have), a public key of 65 bytes (an uncompressed P-256 point: it starts
 * with 4, "BA"…"BP" in base64url) and a secret of 16. Null when it's anything else.
 */
export function readSub(input: unknown, testHost?: string): PushSub | null {
  if (!input || typeof input !== "object") return null;
  const { endpoint, keys } = input as { endpoint?: unknown; keys?: unknown };
  if (typeof endpoint !== "string" || endpoint.length > ENDPOINT_MAX || !keys || typeof keys !== "object") return null;
  const { p256dh, auth } = keys as { p256dh?: unknown; auth?: unknown };
  if (typeof p256dh !== "string" || typeof auth !== "string") return null;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  if (!PUSH_HOST_RE.test(url.hostname) && url.hostname !== testHost) return null;
  if (b64uBytes(p256dh) !== 65 || !p256dh.startsWith("B") || b64uBytes(auth) !== 16) return null;
  return { endpoint: url.href, p256dh, auth };
}

export const readLang = (input: unknown): PushLang => (input === "en" ? "en" : "zh");

const offerName = (book: OfferBook, zh: boolean): string => (book.offer.kind === "store" ? (zh ? "店里的商品" : "Shop goods") : book.offer.title);
const placeOf = (book: OfferBook, order: Order) => (order.how === "pickup" ? book.points.find((point) => point.id === order.pickupId) : undefined);
const ruleOf = (book: OfferBook, order: Order) => (order.how === "delivery" ? book.rules.find((rule) => rule.id === order.ruleId) : undefined);

/** A tap opens the order itself; on the first sale, the merchant's home, for its celebration. */
export function newOrderMessage(lang: PushLang, book: OfferBook, order: Order, first = false): PushMessage {
  const zh = lang === "zh";
  return {
    t: first ? (zh ? "卖出第一单啦" : "Your first sale") : zh ? "新订单" : "New order",
    b: `#${order.seq}`,
    u: first ? "/tuan/my" : `/tuan/my/t/${book.offer.id}?order=${order.code}`,
    g: `order-${order.code}`,
    w: 1,
  };
}

/** What a merchant's phone shows once its button was pressed: confirmed, or why not (already, or cancelled). */
export function actedMessage(outcome: "confirmed" | "already" | "cancelled", lang: PushLang, _book: OfferBook, order: Order): Pick<PushMessage, "t" | "b"> {
  const zh = lang === "zh";
  const b = `#${order.seq}`;
  if (outcome === "confirmed") return { t: zh ? "已确认" : "Confirmed", b };
  if (outcome === "already") return { t: zh ? "这一单已经确认过了" : "Already confirmed", b };
  return { t: zh ? "这一单已经取消了" : "This order was cancelled", b };
}

/** A buyer's phone: their order moved. The goods in says where and when (the merchant's own line, else the pickup point's hours). */
export function orderMessage(event: OrderEvent, lang: PushLang, book: OfferBook, order: Order): PushMessage {
  const zh = lang === "zh";
  const where = `${book.shop.name} · ${offerName(book, zh)}`;
  const said = book.offer.arrived?.note.trim() ?? "";
  const place = placeOf(book, order);
  const post = ruleOf(book, order)?.kind === "post";
  // 预约时间: the time booked, where there is one (the hours it's ready for say less)
  const slot = slotOf(order);
  const booked = slot ? slotText(slot, lang) : "";
  // (门牌, T111: never on a locked phone, only that the ticket has it now)
  const door = place?.exact ? (zh ? "具体地址在你的取货票上" : "The exact address is on your ticket") : "";
  const joined = (...parts: (string | undefined | false)[]) => parts.filter(Boolean).join(" · ");
  const [t, b] = ((): [string, string] => {
    if (event === "soon") {
      // (an hour before: the hours alone, and where)
      const line = [order.how === "pickup" ? place?.name : ruleOf(book, order)?.label, slot ? spanOf(slot.at, slot.end, lang) : ""].filter(Boolean).join(" · ");
      if (order.how === "pickup") return zh ? ["快到你约的取货时间了", line || where] : ["Your pickup time is coming up", line || where];
      return zh ? ["快到你约的送达时间了", line || where] : ["Your delivery time is coming up", line || where];
    }
    if (event === "confirmed" && (order.final === null || order.paidAt !== null || amountChanged(order))) return [zh ? "商家确认了你的订单" : "Your order is confirmed", joined(where, door)];
    if (event === "confirmed") return zh ? ["商家确认了你的订单", joined(where, `付款时在备注里写订单号 ${order.code}`, door)] : ["Your order is confirmed", joined(where, `Put ${order.code} in the payment note`, door)];
    if (event === "paid") return zh ? ["商家收到了你的付款", where] : ["The merchant got your payment", where];
    if (event === "sent") return zh ? ["已寄出", `${where}${order.track ? ` · 单号 ${order.track}` : ""}`] : ["Posted", `${where}${order.track ? ` · Tracking ${order.track}` : ""}`];
    // (有一样没货了, T198: what isn't there, and what it comes to now; and what was too much, given back)
    if (event === "short") {
      const gone = (order.short?.lines ?? []).map((line) => line.name).slice(-2).join(zh ? "、" : ", ");
      const total = `${order.final === null ? "≈ " : ""}${dollars(dueOf(order))}`;
      return zh ? ["店家改了你的订单", joined(book.shop.name, gone && `${gone} 没货了`, `现在一共 ${total}`)] : ["The shop changed your order", joined(book.shop.name, gone && `Out of ${gone}`, `Now ${total}`)];
    }
    if (event === "back") return zh ? [`店家说退给你 ${dollars(order.short?.back ?? 0)} 了`, `${where} · ${order.code}`] : [`The shop says it gave you back ${dollars(order.short?.back ?? 0)}`, `${where} · ${order.code}`];
    if (event === "cancelled") {
      // (paid for already, T198: what's to come back to them)
      const back = owesBack(order);
      return zh ? ["订单被取消了", joined(where, order.code, back > 0 && `店家会退给你 ${dollars(back)}`)] : ["Your order was cancelled", joined(where, order.code, back > 0 && `The shop will give you back ${dollars(back)}`)];
    }
    // the goods are in
    if (order.how === "pickup") {
      const line = joined(place?.name, booked, said || (booked ? "" : place?.hours), door);
      return zh ? ["到货了，可以去取了", line || where] : ["In: ready to pick up", line || where];
    }
    if (post) return zh ? ["到货了，就要寄出", said || where] : ["In: about to be posted", said || where];
    const line = [booked, said].filter(Boolean).join(" · ");
    return zh ? ["到货了，按约好的时间送", line || where] : ["In: coming as arranged", line || where];
  })();
  return { t, b, u: `/tuan/o/${order.code}`, g: `order-${order.code}` };
}

/** 送货路线 (T115): it's on its way (`ahead`: the doors before theirs); theirs is the next; it's there. */
export function runMessage(event: "out" | "next" | "there", lang: PushLang, one: { code: string; shop: string; ahead: number }): PushMessage {
  const zh = lang === "zh";
  const t = event === "there" ? (zh ? "送到了" : "Delivered") : event === "next" || !one.ahead ? (zh ? "出发了，下一家就是你" : "On its way: you're next") : zh ? "出发送货了" : "Out for delivery";
  const b = event === "out" && one.ahead ? (zh ? `前面还有 ${one.ahead} 家` : one.ahead === 1 ? "1 stop before you" : `${one.ahead} stops before you`) : "";
  // (T118: something made to order has a page and a word of its own)
  const made = refCustom(one.code);
  return { t, b: [one.shop, b].filter(Boolean).join(" · "), u: made ? `/tuan/c/${made}` : `/tuan/o/${one.code}`, g: made ? `custom-${made}` : `order-${one.code}` };
}

/** 评价提醒: an order in their hands a few hours: "这一单怎么样？", the shop and the group buy; a tap opens its review. */
export function reviewAskMessage(lang: PushLang, book: OfferBook, order: Order): PushMessage {
  const zh = lang === "zh";
  const where = `${book.shop.name} · ${offerName(book, zh)}`;
  return { t: zh ? "这一单怎么样？" : "How was your order?", b: zh ? `${where} · 点一下写评价` : `${where} · Tap to review it`, u: `/tuan/o/${order.code}?review=1`, g: `review-${order.code}` };
}

/** …and of a visit (T100): a time booked and over, or something made to order. */
export function visitAskMessage(lang: PushLang, visit: string, one: { code: string; what: string; shop: string }): PushMessage {
  const [zh, booked] = [lang === "zh", visitKind(visit) === "booking"];
  const t = booked ? (zh ? "这次来得怎么样？" : "How was your visit?") : zh ? "做得合心意吗？" : "How did it turn out?";
  return { t, b: `${one.shop} · ${one.what} · ${zh ? "点一下写评价" : "Tap to review it"}`, u: `/tuan/${booked ? "b" : "c"}/${one.code}?review=1`, g: `review-${visit}` };
}

// Leave names, notes and all free text behind the authenticated page.
export function issueMessage(lang: PushLang, book: OfferBook, order: Order, _issue: Pick<Issue, "kind" | "words">): PushMessage {
  return {
    t: lang === "zh" ? "订单有问题" : "A problem with an order",
    b: `#${order.seq}`,
    u: `/tuan/my/t/${book.offer.id}?issue=${order.code}`,
    g: `issue-${order.code}`,
  };
}

/** 在线预约 (T80): its shop's phones hear of a new booking (`ask`: it waits for their word), or of one its customer called off or moved: when and what, nobody's name. */
export function shopBookingMessage(event: "new" | "ask" | "cancelled" | "moved", lang: PushLang, slug: string, booking: Pick<Booking, "code" | "what" | "at" | "end">, day: string): PushMessage {
  const zh = lang === "zh";
  const t = { new: ["新预约", "New booking"], ask: ["新预约，等你确认", "New booking to confirm"], cancelled: ["预约取消了", "A booking was cancelled"], moved: ["预约改了时间", "A booking was moved"] }[event][zh ? 0 : 1];
  return { t, b: `${bookingWhen(booking, lang)} · ${booking.what}`, u: `/tuan/my/s/${slug}/bookings?day=${day}`, g: `booking-${booking.code}`, ...(event === "ask" ? { w: 1 as const } : {}) };
}

/** …and the phone of whoever booked: the shop confirmed it, moved it to another time, called it off, or it's an hour away. */
export function bookingMessage(event: "confirmed" | "moved" | "cancelled" | "soon", lang: PushLang, shop: string, booking: Pick<Booking, "code" | "what" | "at" | "end">): PushMessage {
  const zh = lang === "zh";
  const t = { confirmed: ["预约确认了", "Your booking is confirmed"], moved: ["商家改了你的预约时间", "The shop moved your booking"], cancelled: ["预约被商家取消了", "The shop cancelled your booking"], soon: ["快到你预约的时间了", "Your booking is coming up"] }[event][zh ? 0 : 1];
  return { t, b: `${shop} · ${event === "soon" ? bookingClock(booking.at, booking.end, lang) : bookingWhen(booking, lang)} · ${booking.what}`, u: `/tuan/b/${booking.code}`, g: `booking-${booking.code}` };
}

/** 有位告诉我 (T128): a place freed up for a time this phone waits for. (One word a shop: a newer one takes its place.) */
export function seatMessage(lang: PushLang, shop: { slug: string; name: string }, what: string, wanted: SeatWanted): PushMessage {
  const zh = lang === "zh";
  const { kind, day, at, minutes } = wanted;
  const when = at === null ? dayWords(day, lang) : bookingWhen({ at, end: at + minutes * 60_000 }, lang);
  return { t: zh ? "有位了，先到先得" : "A spot opened up", b: `${shop.name} · ${what} · ${when}`, u: `/tuan/s/${shop.slug}/book?kind=${kind}&day=${day}&long=${minutes}${at === null ? "" : `&at=${at}`}`, g: `seat-${shop.slug}` };
}

/** 排队等位 (T85): a shop's phones hear of a number taken: which, for what, how many people, nobody's name. (One word a shop: a newer one takes its place.) */
export function shopLineMessage(lang: PushLang, slug: string, one: Pick<Waiter, "no" | "what" | "people">): PushMessage {
  const zh = lang === "zh";
  return { t: zh ? `有人取号排队：${one.no} 号` : `In line: no. ${one.no}`, b: [one.what, one.people > 0 && (zh ? `${one.people} 人` : one.people === 1 ? "1 person" : `${one.people} people`)].filter(Boolean).join(" · "), u: `/tuan/my/s/${slug}/bookings`, g: `line-${slug}` };
}

/** A table as the shop calls it: "中式八球 3 号台", "Snooker, table 10". */
const PLACE_WORDS: Record<BookingUnit, [string, string]> = { table: ["号台", "table"], desk: ["号桌", "table"], room: ["号房", "room"], court: ["号场", "court"], seat: ["号位", "seat"] };
const tableSaid = (lang: PushLang, plan: BookingPlan, { kind, place }: Pick<TableWant, "kind" | "place">): string => {
  const [what, label] = [plan.kinds.find((one) => one.id === kind)?.name, labelOf(plan, kind, place)];
  return lang === "zh" ? `${what ? `${what} ` : ""}${label} ${PLACE_WORDS[plan.unit][0]}` : `${what ? `${what}, ` : ""}${PLACE_WORDS[plan.unit][1]} ${label}`;
};
/** 桌码 (T91): a shop's phones hear what a table asks for: which one and what, nobody's name. (One word a table: a newer one takes its place.) */
export function shopTableMessage(lang: PushLang, slug: string, plan: BookingPlan, one: Pick<TableWant, "kind" | "place" | "what" | "lines">): PushMessage {
  const zh = lang === "zh";
  const b = {
    order: () => one.lines.map((line) => `${line.name} ×${line.n}`).join(zh ? "、" : ", "),
    help: () => (zh ? "想请人过去一下" : "They'd like someone to come"),
    more: () => (zh ? "想多玩一会儿" : "They'd like more time"),
    bill: () => (zh ? "想结账" : "They'd like the bill"),
  }[one.what]();
  return { t: tableSaid(lang, plan, one), b, u: `/tuan/my/s/${slug}/bookings`, g: `table-${slug}-${one.kind ?? "all"}-${one.place}` };
}

/** 收款方式改了 (T171): the phones of whoever runs the shop hear at once (the mail says the rest: src/engine/notice.ts). */
export function paidMessage(lang: PushLang, shop: { slug: string; name: string }): PushMessage {
  const zh = lang === "zh";
  return { t: zh ? "收款方式改了" : "How you're paid has changed", b: `${shop.name} · ${zh ? "不是你们改的？马上点开看" : "Not one of you? Look right away"}`, u: `/tuan/my/s/${shop.slug}`, g: `paid-${shop.slug}` };
}

/** 休息几天 (T112): its own people hear, on the last day's afternoon, that it's open again tomorrow: in time to take one more. */
export function backMessage(lang: PushLang, shop: { slug: string; name: string }): PushMessage {
  const zh = lang === "zh";
  return { t: zh ? "明天恢复营业" : "You're open again tomorrow", b: `${shop.name} · ${zh ? "想多休几天，点开改" : "Tap to take more days off"}`, u: `/tuan/my?shop=${shop.slug}`, g: `away-${shop.slug}` };
}

/** 每周都开 (T154): the next one put itself up, and its people send it on. A tap opens it with what there is to send. */
export function nextUpMessage(lang: PushLang, offer: { id: string; title: string; shop: string; closesAt: number; opensAt: number | null }): PushMessage {
  const zh = lang === "zh";
  const when = offer.opensAt ? (zh ? `${momentText(offer.opensAt, lang)} 开` : `Opens ${momentText(offer.opensAt, lang)}`) : zh ? `${momentText(offer.closesAt, lang)} 截单` : `Closes ${momentText(offer.closesAt, lang)}`;
  return { t: zh ? `下一团开好了：${offer.title}` : `The next one is up: ${offer.title}`, b: `${offer.shop} · ${when}${zh ? "，点开发到群里" : ". Tap to send it on"}`, u: `/tuan/my/t/${offer.id}?new`, g: `weekly-${offer.id}` };
}

/** 早上一条 (T119): what's due today, in one line: how much there is to hand over, or what else the day holds, then what it's made of. Nobody's name. */
export function morningMessage(lang: PushLang, day: Morning): PushMessage {
  const zh = lang === "zh";
  const hand = toHand(day);
  const s = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const from = (at: number | null) => (at === null ? "" : zh ? `，${clockOf(at, lang)} 起` : ` from ${clockOf(at, lang)}`);
  const t = hand ? (zh ? `今天要交 ${hand} 单` : `${hand} to hand over today`)
    : day.booked ? (zh ? `今天有 ${day.booked} 个预约` : `${s(day.booked, "booking")} today`)
    : day.closing ? (zh ? `今天有 ${day.closing} 个团截单` : `${s(day.closing, "group buy")} close${day.closing === 1 ? "s" : ""} today`)
    : zh ? `有 ${day.waiting} 单等你确认` : `${day.waiting} waiting for your word`;
  const parts = [
    day.pick > 0 && (zh ? `${day.pick} 单来取${from(day.pickAt)}` : `${s(day.pick, "pickup")}${from(day.pickAt)}`),
    day.bring > 0 && (zh ? `${day.bring} 单要送` : s(day.bring, "delivery", "deliveries")),
    day.made > 0 && (zh ? `${day.made} 个定制` : `${day.made} made to order`),
    day.booked > 0 && (hand ? (zh ? `${day.booked} 个预约${from(day.bookedAt)}` : `${s(day.booked, "booking")}${from(day.bookedAt)}`) : zh ? `第一个 ${clockOf(day.bookedAt ?? 0, lang)}` : `The first at ${clockOf(day.bookedAt ?? 0, lang)}`),
    day.closes && (day.closing > 1 && (hand || day.booked) ? (zh ? `${day.closing} 个团截单` : `${day.closing} group buys close`) : zh ? `${day.closes.title} ${clockOf(day.closes.at, lang)} 截单` : `${day.closes.title} closes at ${clockOf(day.closes.at, lang)}`),
    day.waiting > 0 && (hand || day.booked || day.closing ? (zh ? `${day.waiting} 单等你确认` : `${day.waiting} to confirm`) : zh ? "点开看看" : "Tap to have a look"),
    day.wanted > 0 && (zh ? `${day.wanted} 人等到货` : `${day.wanted} waiting for a restock`),
  ];
  return { t, b: parts.filter(Boolean).join(" · "), u: "/tuan/my", g: "morning" };
}

/** …and whoever took a number hears that they're next, and that it's their turn: said at once, whatever the hour. */
export function lineMessage(event: "called" | "next", lang: PushLang, shop: string, one: Pick<Waiter, "code" | "no" | "what">, hold: number): PushMessage {
  const zh = lang === "zh";
  const t = event === "called" ? (zh ? `到你了：${one.no} 号` : `It's your turn: no. ${one.no}`) : zh ? "下一个就是你" : "You're next";
  return { t, b: `${shop} · ${event === "called" ? (zh ? `位置给你留 ${hold} 分钟` : `They keep it for ${hold} minutes`) : one.what}`, u: `/tuan/q/${one.code}`, g: `line-${one.code}` };
}

/** 定制 (T83): its shop's phones hear of one asked for, of a yes to their price, of one called off, and of a note on it: what and for when, nobody's name nor words. */
export function shopCustomMessage(event: "new" | "agreed" | "cancelled" | "note", lang: PushLang, slug: string, one: Pick<CustomRequest, "code" | "what" | "day">): PushMessage {
  const zh = lang === "zh";
  const t = { new: ["新的定制，等你报价", "Custom request: name your price"], agreed: ["客人同意了你的报价", "They said yes to your price"], cancelled: ["定制取消了", "A custom order was called off"], note: ["客人留言了", "A message on a custom order"] }[event][zh ? 0 : 1];
  return { t, b: `${one.what} · ${dayWords(one.day, lang)}`, u: `/tuan/my/s/${slug}/customs/${one.code}`, g: `custom-${one.code}`, ...(event === "new" ? { w: 1 as const } : {}) };
}

/** …and the phone of whoever asked for it: a price, a no, that it's ready, that it's called off, or a note from the shop. */
export function customMessage(event: "quoted" | "declined" | "ready" | "cancelled" | "back" | "note", lang: PushLang, shop: string, one: Pick<CustomRequest, "code" | "what" | "quote" | "how">): PushMessage {
  const zh = lang === "zh";
  const t = {
    quoted: ["商家报价了", "The shop named its price"],
    declined: ["商家这次做不了", "The shop can't make this one"],
    ready: one.how === "pickup" ? ["做好了，可以来取了", "Ready: come and get it"] : ["做好了，按说好的日子送", "Ready: coming on the day"],
    cancelled: ["商家取消了你的定制", "The shop called it off"],
    back: ["商家说钱退给你了", "The shop says it's given your money back"],
    note: ["商家给你留言了", "The shop wrote to you"],
  }[event][zh ? 0 : 1];
  return { t, b: [shop, one.what, event === "quoted" && one.quote ? dollars(one.quote.price) : ""].filter(Boolean).join(" · "), u: `/tuan/c/${one.code}`, g: `custom-${one.code}` };
}

export function hereMessage(lang: PushLang, book: OfferBook, order: Order): PushMessage {
  return {
    t: lang === "zh" ? "顾客到了" : "A buyer is here",
    b: `#${order.seq}`,
    u: `/tuan/my/t/${book.offer.id}?pick=${order.code}`,
    g: `here-${order.code}`,
  };
}

export function issueAnswerMessage(lang: PushLang, _book: OfferBook, order: Order, issue: Pick<Issue, "reply" | "refund" | "closed">): PushMessage {
  const zh = lang === "zh";
  return {
    t: issue.closed ? (zh ? "商家说问题解决了" : "The shop says it's settled") : zh ? "商家回复了你反馈的问题" : "The shop answered about your order",
    b: `#${order.seq}`,
    u: `/tuan/o/${order.code}`,
    g: `order-${order.code}`,
  };
}

/** 订单留言 (T144): the shop's phones hear that a buyer wrote on an order, and the buyer's that the shop did. A line that was ready is said, each in their own language; words somebody typed never are. */
export function talkMessage(to: TalkSide, lang: PushLang, book: OfferBook, order: Pick<Order, "code" | "seq">, note: Pick<Said, "ready"> & { words?: string; photos?: readonly string[] }): PushMessage {
  const zh = lang === "zh";
  const b = note.ready ? readyWords(note.ready, lang) : note.photos && !note.words ? (zh ? "发来了图片，点开看看" : "Sent a picture: tap to see it") : zh ? "点开看看" : "Tap to read it";
  const g = `talk-${order.code}`;
  // (我付好了, T150: looked for in the bank, then marked on its order)
  if (to === "shop" && note.ready === "paid") return { t: zh ? `第 ${order.seq} 单说付过了` : `Order ${order.seq} says it's paid`, b: zh ? "看看钱到了没有，到了标一下已收" : "Check it's in, then mark it paid", u: `/tuan/my/t/${book.offer.id}?order=${order.code}`, g, w: 1 };
  return to === "shop"
    ? { t: zh ? `第 ${order.seq} 单的顾客留言了` : `A message on order ${order.seq}`, b, u: `/tuan/my/t/${book.offer.id}?order=${order.code}&talk=1`, g, w: 1 }
    : { t: zh ? `${book.shop.name} 给你留言了` : `${book.shop.name} wrote to you`, b, u: `/tuan/o/${order.code}?talk=1`, g };
}

export function questionMessage(lang: PushLang, id: string, shop: string, _good: string, _words: string): PushMessage {
  return { t: lang === "zh" ? "有人提问了" : "New product question", b: "", u: `/tuan/my/shop?shop=${shop}&open=questions`, g: `question-${id}` };
}

/** 拼单: a friend ordered from this order's link ("李* 跟你一起拼了", or a shop's own goods, "李* 从你的链接下单了"; the shop and the group buy under it); a tap opens the order. */
export function joinMessage(lang: PushLang, book: OfferBook, code: string, friend: string): PushMessage {
  const zh = lang === "zh";
  const where = `${book.shop.name} · ${offerName(book, zh)}`;
  const said = book.offer.kind === "store" ? (zh ? `${friend} 从你的链接下单了` : `${friend} ordered from your link`) : zh ? `${friend} 跟你一起拼了` : `${friend} joined your group buy`;
  return { t: said, b: where, u: `/tuan/o/${code}`, g: `join-${code}` };
}

/** 送礼物 (T158): the giver's phone, once whoever it's for has taken it: it's an order now, and theirs to pay. (`name`: kept short, as anyone near may read it.) */
export function presentMessage(lang: PushLang, book: OfferBook, code: string, name: string): PushMessage {
  const zh = lang === "zh";
  return { t: zh ? `${name} 收下了你的礼物` : `${name} accepted your gift`, b: zh ? `${book.shop.name} · 可以付款了` : `${book.shop.name} · Ready for you to pay`, u: `/tuan/o/${code}`, g: `present-${code}` };
}

export function giftMessage(lang: PushLang, gift: { id: string; off: number; min: number; until: number; note: string; name: string; invite?: boolean }): PushMessage {
  return { t: lang === "zh" ? "收到一张优惠券" : "You received a coupon", b: "", u: "/tuan/me", g: `gift-${gift.id}` };
}

/**
 * What's new at a shop a phone kept: a new group buy ("你收藏的店开新团了": its title, or how many),
 * new goods after it if there are some too; or new goods of its own ("上新了": the first two, and how
 * many). A tap opens the group buy or the good, or the shop when there are several.
 */
export function shopNewsMessage(lang: PushLang, news: ShopNewsNow): PushMessage {
  const zh = lang === "zh";
  // (a good's options are one good)
  const names = [...new Set(news.goods.map((good) => good.name))];
  const goods = !names.length ? "" : zh ? `${names.slice(0, 2).join("、")}${names.length > 2 ? ` 等 ${names.length} 样` : ""}` : `${names.slice(0, 2).join(", ")}${names.length > 2 ? ` and ${names.length - 2} more` : ""}`;
  const g = `shop-${news.slug}`;
  const [offer] = news.offers;
  if (offer) {
    const several = news.offers.length > 1;
    const what = zh ? `${offer.title}${several ? ` 等 ${news.offers.length} 个团` : ""}` : `${offer.title}${several ? ` and ${news.offers.length - 1} more` : ""}`;
    const also = goods ? (zh ? ` · 还上新了 ${goods}` : ` · also new: ${goods}`) : "";
    // (定时开团: one put up ahead is said as that, with when it opens)
    if (offer.opensAt != null) return { t: zh ? "你收藏的店有新团预告" : "A shop you kept has a group buy coming", b: `${news.name} · ${what} · ${zh ? `${momentText(offer.opensAt, lang)} 开团` : `opens ${momentText(offer.opensAt, lang)}`}${also}`, u: several ? `/tuan/s/${news.slug}` : `/tuan/t/${offer.id}`, g };
    return { t: zh ? "你收藏的店开新团了" : "A shop you kept started a group buy", b: `${news.name} · ${what}${also}`, u: several ? `/tuan/s/${news.slug}` : `/tuan/t/${offer.id}`, g };
  }
  const [first] = news.goods;
  return { t: zh ? "你收藏的店上新了" : "New at a shop you kept", b: `${news.name} · ${goods}`, u: names.length === 1 && first ? `/tuan/t/${first.offerId}/${first.itemId}` : `/tuan/s/${news.slug}`, g };
}

/**
 * 开团提醒: a group buy a phone asked about is open ("开团了"), or opens within minutes (with its time:
 * the timer's run nearest the opening tells, src/engine/opens.ts). A tap opens its page.
 */
export function opensMessage(lang: PushLang, offer: { id: string; title: string; opensAt: number; closesAt: number }, shop: string, now: number): PushMessage {
  const zh = lang === "zh";
  const t = offer.opensAt > now ? (zh ? `${clockOf(offer.opensAt, lang)} 开团：${offer.title}` : `Opens at ${clockOf(offer.opensAt, lang)}: ${offer.title}`) : zh ? `开团了：${offer.title}` : `Open now: ${offer.title}`;
  return { t, b: zh ? `${shop} · 截单 ${momentText(offer.closesAt, lang)}` : `${shop} · closes ${momentText(offer.closesAt, lang)}`, u: `/tuan/t/${offer.id}`, g: `opens-${offer.id}` };
}

/**
 * A good a phone kept: on sale now ("你收藏的商品在限时特价", its sale's price, the price before and
 * the time left), cheaper than it was told of ("降价了", from what to what), or can be had again
 * ("补货了"). A tap opens the good's page.
 */
export function keptMessage(news: "cheaper" | "back", lang: PushLang, good: KeptNow, was: number, now: number): PushMessage {
  const zh = lang === "zh";
  const name = `${good.name}${good.variant ? ` ${good.variant}` : ""}`;
  const per = (cents: number) => `${dollars(cents)}${weighed(good.unit) ? `/${priceUnit(good.unit, zh)}` : ""}`;
  const onSale = good.sale !== null && good.sale.from <= now && now < good.sale.until;
  const hours = onSale && good.sale ? Math.max(1, Math.ceil((good.sale.until - now) / 3_600_000)) : 0;
  const left = zh ? (hours < 48 ? `${hours} 小时` : `${Math.ceil(hours / 24)} 天`) : hours < 48 ? `${hours} h` : `${Math.ceil(hours / 24)} days`;
  const [t, b] = ((): [string, string] => {
    if (news === "back") return zh ? ["你收藏的商品补货了", `${name} · ${per(good.price)} · ${good.shop.name}`] : ["A good you kept is back", `${name} · ${per(good.price)} · ${good.shop.name}`];
    if (onSale) return zh ? ["你收藏的商品在限时特价", `${name} · ${per(good.price)}（原价 ${per(good.compareAt ?? was)}）· 还剩 ${left} · ${good.shop.name}`] : ["A good you kept is on sale", `${name} · ${per(good.price)} (was ${per(good.compareAt ?? was)}) · ${left} left · ${good.shop.name}`];
    return zh ? ["你收藏的商品降价了", `${name} · ${per(good.price)}（原来 ${per(was)}）· ${good.shop.name}`] : ["A good you kept costs less", `${name} · ${per(good.price)} (was ${per(was)}) · ${good.shop.name}`];
  })();
  return { t, b, u: `/tuan/t/${good.offerId}/${good.itemId}`, g: `good-${good.itemId}` };
}

/** 到货告诉我 (T126): a good this phone waited for is there again. Told once, and a tap opens its page. */
export function stockedMessage(lang: PushLang, good: KeptNow): PushMessage {
  const zh = lang === "zh";
  const name = `${good.name}${good.variant ? ` ${good.variant}` : ""}`;
  const price = `${dollars(good.price)}${weighed(good.unit) ? `/${priceUnit(good.unit, zh)}` : ""}`;
  return { t: zh ? "你等的商品到货了" : "Back in stock", b: `${name} · ${price} · ${good.shop.name}`, u: `/tuan/t/${good.offerId}/${good.itemId}`, g: `good-${good.itemId}` };
}
