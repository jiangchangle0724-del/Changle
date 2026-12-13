// 手机推送: what a phone is told, and what a phone may give to be told (src/server/push.ts sends it).
// A merchant's phone hears of each new order in their shops; a buyer's, of where their order
// stands (confirmed, paid, the goods in, posted, cancelled), and of the goods it kept: one that
// costs less than it was told of (a sale's price counts), or can be had again. On a lock screen anyone near may read
// it, so a buyer's name, phone and address are never in it: the order's number, what it comes to
// and how it goes. Each in the language the phone asked in.
import type { Issue, IssueKind } from "./issue";
import { dollars } from "./money";
import { dueOf } from "./summary";
import type { Sale } from "./sale";
import { vancouverDay, vancouverHour } from "./time";
import { clockOf, momentText, slotOf, slotText } from "./slots";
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
}
/** A phone's subscription, as its browser gives it: its push service's address for it, and its two keys (base64url). */
export interface PushSub {
  endpoint: string;
  p256dh: string;
  auth: string;
}
/** `soon`: 预约提醒, the time the buyer booked starts within the hour (src/server/push.ts remindSlots). */
export type OrderEvent = "confirmed" | "paid" | "arrived" | "sent" | "cancelled" | "soon";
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

/**
 * A merchant's phone: a new order. "新订单 · 本周大米团", "第 8 单 · $38.00 · 自提 温哥华西区". The
 * shop's very first (卖出第一单) says so, and opens the merchant's home, where it's cheered.
 */
export function newOrderMessage(lang: PushLang, book: OfferBook, order: Order, first = false): PushMessage {
  const zh = lang === "zh";
  const rule = ruleOf(book, order);
  const place = order.how === "pickup" ? (placeOf(book, order)?.name ?? "") : (rule?.label ?? "");
  const way = order.how === "pickup" ? (zh ? "自提" : "pickup") : rule?.kind === "post" ? (zh ? "邮寄" : "by post") : zh ? "送货" : "delivery";
  const amount = `${order.final === null && order.lines.some((line) => weighed(line.unit)) ? (zh ? "约 " : "about ") : ""}${dollars(dueOf(order))}`;
  // (预约时间: the time booked, after the way)
  const slot = slotOf(order);
  return {
    t: `${first ? (zh ? "卖出第一单啦" : "Your first sale") : zh ? "新订单" : "New order"} · ${offerName(book, zh)}`,
    b: (zh ? `第 ${order.seq} 单 · ${amount} · ${way}${place ? ` ${place}` : ""}` : `No. ${order.seq} · ${amount} · ${way}${place ? ` (${place})` : ""}`) + (slot ? ` · ${slotText(slot, lang)}` : ""),
    u: first ? "/tuan/my" : `/tuan/my/t/${book.offer.id}`,
    g: `order-${order.code}`,
    a: [{ action: "confirm", title: zh ? "确认订单" : "Confirm" }],
  };
}

/** What a merchant's phone shows once its button was pressed: confirmed, or why not (already, or cancelled). */
export function actedMessage(outcome: "confirmed" | "already" | "cancelled", lang: PushLang, book: OfferBook, order: Order): Pick<PushMessage, "t" | "b"> {
  const zh = lang === "zh";
  const b = `${offerName(book, zh)} · ${zh ? `第 ${order.seq} 单` : `No. ${order.seq}`}`;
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
  const [t, b] = ((): [string, string] => {
    if (event === "soon") {
      // (an hour before: the hours alone, and where)
      const line = [order.how === "pickup" ? place?.name : ruleOf(book, order)?.label, slot ? `${clockOf(slot.at)}–${clockOf(slot.end)}` : ""].filter(Boolean).join(" · ");
      if (order.how === "pickup") return zh ? ["快到你约的取货时间了", line || where] : ["Your pickup time is coming up", line || where];
      return zh ? ["快到你约的送达时间了", line || where] : ["Your delivery time is coming up", line || where];
    }
    if (event === "confirmed") return zh ? ["商家确认了你的订单", `${where} · 付款时在备注里写订单号 ${order.code}`] : ["Your order is confirmed", `${where} · Put ${order.code} in the payment note`];
    if (event === "paid") return zh ? ["商家收到了你的付款", where] : ["The merchant got your payment", where];
    if (event === "sent") return zh ? ["已寄出", `${where}${order.track ? ` · 单号 ${order.track}` : ""}`] : ["Posted", `${where}${order.track ? ` · Tracking ${order.track}` : ""}`];
    if (event === "cancelled") return zh ? ["订单被取消了", `${where} · ${order.code}`] : ["Your order was cancelled", `${where} · ${order.code}`];
    // the goods are in
    if (order.how === "pickup") {
      const line = [place?.name, booked, said || (booked ? "" : place?.hours)].filter(Boolean).join(" · ");
      return zh ? ["到货了，可以去取了", line || where] : ["In: ready to pick up", line || where];
    }
    if (post) return zh ? ["到货了，就要寄出", said || where] : ["In: about to be posted", said || where];
    const line = [booked, said].filter(Boolean).join(" · ");
    return zh ? ["到货了，按约好的时间送", line || where] : ["In: coming as arranged", line || where];
  })();
  return { t, b, u: `/tuan/o/${order.code}`, g: `order-${order.code}` };
}

/** 评价提醒: an order in their hands a few hours: "这一单怎么样？", the shop and the group buy; a tap opens its review. */
export function reviewAskMessage(lang: PushLang, book: OfferBook, order: Order): PushMessage {
  const zh = lang === "zh";
  const where = `${book.shop.name} · ${offerName(book, zh)}`;
  return { t: zh ? "这一单怎么样？" : "How was your order?", b: zh ? `${where} · 点一下写评价` : `${where} · Tap to review it`, u: `/tuan/o/${order.code}?review=1`, g: `review-${order.code}` };
}

const ISSUE_WORDS: Record<IssueKind, [zh: string, en: string]> = { missing: ["少了东西", "Something's missing"], damaged: ["坏了或不新鲜", "Damaged or not fresh"], wrong: ["给错了", "Wrong item"], other: ["别的问题", "Something else"] };

/** 订单有问题, to a merchant's phone: "订单有问题 · 本周大米团", "第 8 单：少了东西 · 少了一袋米"; a tap opens the group buy's orders at that one. */
export function issueMessage(lang: PushLang, book: OfferBook, order: Order, issue: Pick<Issue, "kind" | "words">): PushMessage {
  const zh = lang === "zh";
  const kind = ISSUE_WORDS[issue.kind][zh ? 0 : 1];
  const said = issue.words.replace(/\s+/g, " ");
  return {
    t: `${zh ? "订单有问题" : "A problem with an order"} · ${offerName(book, zh)}`,
    b: `${zh ? `第 ${order.seq} 单：` : `No. ${order.seq}: `}${kind}${said ? ` · ${said}` : ""}`,
    u: `/tuan/my/t/${book.offer.id}?issue=${order.code}`,
    g: `issue-${order.code}`,
  };
}

/** 我到了, to a merchant's phone: "顾客到了 · 本周大米团", "第 8 单 王小美 · 白色车，停在门口"; a tap opens the group buy's orders with that one ready to hand over. */
export function hereMessage(lang: PushLang, book: OfferBook, order: Order): PushMessage {
  const zh = lang === "zh";
  const note = (order.hereNote ?? "").replace(/\s+/g, " ");
  return {
    t: `${zh ? "顾客到了" : "A buyer is here"} · ${offerName(book, zh)}`,
    b: `${zh ? `第 ${order.seq} 单 ${order.name}` : `No. ${order.seq} ${order.name}`}${note ? ` · ${note}` : ""}`,
    u: `/tuan/my/t/${book.offer.id}?pick=${order.code}`,
    g: `here-${order.code}`,
  };
}

/** 订单有问题, to its buyer's phone: the shop answered ("商家回复了你反馈的问题", its words or what it gave back under it); a tap opens the order. */
export function issueAnswerMessage(lang: PushLang, book: OfferBook, order: Order, issue: Pick<Issue, "reply" | "refund" | "closed">): PushMessage {
  const zh = lang === "zh";
  const back = issue.refund === null ? "" : zh ? `退回 ${dollars(issue.refund)}` : `${dollars(issue.refund)} back`;
  const said = [issue.reply.replace(/\s+/g, " "), back].filter(Boolean).join(" · ");
  return {
    t: issue.closed && !said ? (zh ? "商家说问题解决了" : "The shop says it's settled") : zh ? "商家回复了你反馈的问题" : "The shop answered about your order",
    b: said || `${book.shop.name} · ${offerName(book, zh)}`,
    u: `/tuan/o/${order.code}`,
    g: `order-${order.code}`,
  };
}

/** 商品问答: someone asked about one of a shop's goods ("有人问：五常大米", the question under it); a tap opens the shop's people's home. */
export function questionMessage(lang: PushLang, id: string, good: string, words: string): PushMessage {
  const zh = lang === "zh";
  return { t: zh ? `有人问：${good}` : `A question about ${good}`, b: words, u: "/tuan/my", g: `question-${id}` };
}

/** 拼单: a friend ordered from this order's link ("李* 跟你一起拼了", the shop and the group buy under it); a tap opens the order. */
export function joinMessage(lang: PushLang, book: OfferBook, code: string, friend: string): PushMessage {
  const zh = lang === "zh";
  const where = `${book.shop.name} · ${offerName(book, zh)}`;
  return { t: zh ? `${friend} 跟你一起拼了` : `${friend} joined your group buy`, b: where, u: `/tuan/o/${code}`, g: `join-${code}` };
}

/**
 * 商家发券: a shop sent this phone's number a coupon ("大米团 送你一张券", "减 $5.00 · 满 $30.00 可用 ·
 * 有效期至 12月18日", the shop's line after). A tap opens 我的, where its coupons are.
 */
export function giftMessage(lang: PushLang, gift: { id: string; off: number; min: number; until: number; note: string; name: string; invite?: boolean }): PushMessage {
  const zh = lang === "zh";
  const [, month, date] = vancouverDay(gift.until).split("-").map(Number);
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const terms = zh
    ? [`减 ${dollars(gift.off)}`, gift.min ? `满 ${dollars(gift.min)} 可用` : "", `有效期至 ${month}月${date}日`]
    : [`${dollars(gift.off)} off`, gift.min ? `from ${dollars(gift.min)}` : "", `good through ${MONTHS[month - 1]} ${date}`];
  // (邀请有礼's says why, in the phone's language)
  const note = gift.invite ? (zh ? "谢谢你邀请朋友来下单" : "Thanks for bringing a friend") : gift.note;
  return { t: zh ? `${gift.name} 送你一张券` : `${gift.name} sent you a coupon`, b: [...terms, note].filter(Boolean).join(" · "), u: "/tuan/me", g: `gift-${gift.id}` };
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
  const t = offer.opensAt > now ? (zh ? `${clockOf(offer.opensAt)} 开团：${offer.title}` : `Opens at ${clockOf(offer.opensAt)}: ${offer.title}`) : zh ? `开团了：${offer.title}` : `Open now: ${offer.title}`;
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
