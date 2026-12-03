// The mail that tells a merchant orders have come in: what it says. One mail covers every order the
// merchant hasn't been told of, in both languages, and carries no phone number and no address: those
// stay on the order page, behind the merchant's sign-in. The rooms server sends it (src/server/notify.ts).
import { amountText, dollars, MILLI } from "./money";
import { dueOf } from "./summary";
import { weighed, type OfferBook, type Order } from "./types";

/** At most one mail for a group buy in this long. */
export const NOTICE_GAP_MS = 30 * 60_000;
/** Orders written out one by one; any more are only counted. */
export const NOTICE_ORDERS_MAX = 8;
/** What the rooms server's door takes (site/worker/notice.ts). */
export const SUBJECT_MAX = 120;
export const TEXT_MAX = 2000;

/** At most `max` characters, with "…" where it was cut. */
export const clip = (text: string, max: number): string => (Array.from(text).length <= max ? text : `${Array.from(text).slice(0, max - 1).join("")}…`);

/** "五常大米 10kg ×2", "手切羊肉片 1.5 lb" (a long name is cut short) */
const lineText = (line: Order["lines"][number]): string => (weighed(line.unit) ? `${clip(line.name, 20)} ${amountText(line.qty)} lb` : `${clip(line.name, 20)} ×${line.qty / MILLI}`);

/** One order on one line: who, the first three things, what it comes to, where it goes. The amount and the place are never cut. */
function orderText(book: OfferBook, order: Order, zh: boolean): string {
  const shown = order.lines.slice(0, 3).map(lineText).join(zh ? "、" : ", ");
  const more = order.lines.length - 3;
  const items = more > 0 ? (zh ? `${shown} 等 ${order.lines.length} 样` : `${shown} and ${more} more`) : shown;
  const amount = dollars(dueOf(order));
  const rule = order.how === "delivery" ? book.rules.find((r) => r.id === order.ruleId) : undefined;
  const place = order.how === "pickup" ? (book.points.find((p) => p.id === order.pickupId)?.name ?? "") : (rule?.label ?? "");
  const head = zh ? `第 ${order.seq} 位 ${order.name}：` : `No. ${order.seq} ${order.name}: `;
  const tail = zh
    ? `，${order.final === null ? "预估 " : ""}${amount}，${order.how === "pickup" ? "自提" : rule?.kind === "post" ? "邮寄" : "送货"} ${place}`
    : `, ${order.final === null ? "about " : ""}${amount}, ${order.how === "pickup" ? "pickup at" : rule?.kind === "post" ? "by post to" : "delivery to"} ${place}`;
  return `${head}${clip(items, Math.max(20, 200 - Array.from(head).length - Array.from(tail).length))}${tail}`;
}

/**
 * The notice for a group buy. `fresh`: the first of the orders the merchant hasn't been told of,
 * oldest first; `n`: how many of those there are in all; `standing`: how many orders stand.
 */
export function ordersNotice(book: OfferBook, fresh: readonly Order[], n: number, standing: number): { subject: string; text: string } {
  const title = book.offer.title;
  const subject = clip(`温村好物 新订单 ${n} 张 · ${n} new order${n === 1 ? "" : "s"} · ${title}`, SUBJECT_MAX);
  // as many written out as fit the door's limit, the rest counted
  for (let listed = Math.min(fresh.length, NOTICE_ORDERS_MAX); ; listed--) {
    const rest = n - listed;
    const zh = [
      `「${title}」新来了 ${n} 张订单，现在一共 ${standing} 张。`,
      "",
      ...fresh.slice(0, listed).map((order) => orderText(book, order, true)),
      ...(rest > 0 ? [listed > 0 ? `还有 ${rest} 张没列出来。` : "订单都在订单页里。"] : []),
      "",
      "买家的电话和地址在订单页里，这封信里不写。",
    ];
    const en = [
      `${n} new order${n === 1 ? "" : "s"} for "${title}", ${standing} in all.`,
      "",
      ...fresh.slice(0, listed).map((order) => orderText(book, order, false)),
      ...(rest > 0 ? [listed > 0 ? `${rest} more not listed here.` : "They are all on the order page."] : []),
      "",
      "Buyers' phone numbers and addresses are on the order page, not in this mail.",
    ];
    const text = [...zh, "", ...en].join("\n");
    if (text.length <= TEXT_MAX || listed === 0) return { subject, text: text.slice(0, TEXT_MAX) };
  }
}

/** Reviews written out one by one in their notice; any more are only counted. */
export const REVIEWS_NOTICE_MAX = 5;

/** A review on one line: its stars, who (kept short), its words cut short, what they bought. */
function reviewText(review: { stars: number; name: string; words: string; goods: string }, zh: boolean): string {
  const stars = "★".repeat(review.stars) + "☆".repeat(5 - review.stars);
  const words = review.words ? clip(review.words.replace(/\s+/g, " "), 80) : zh ? "（没写字）" : "(no words)";
  const goods = review.goods ? (zh ? `（买了：${clip(review.goods, 40)}）` : ` (bought: ${clip(review.goods, 40)})`) : "";
  return zh ? `${stars} ${review.name}：${words}${goods}` : `${stars} ${review.name}: ${words}${goods}`;
}

/** The notice of a shop's new reviews: `fresh`, the first of those it hasn't been told of, oldest first; `n`, how many in all. */
export function reviewsNotice(shop: string, fresh: readonly { stars: number; name: string; words: string; goods: string }[], n: number): { subject: string; text: string } {
  const subject = clip(`温村好物 新评价 ${n} 条 · ${n} new review${n === 1 ? "" : "s"} · ${shop}`, SUBJECT_MAX);
  const listed = Math.min(fresh.length, REVIEWS_NOTICE_MAX);
  const rest = n - listed;
  const zh = [`「${shop}」有 ${n} 条新评价。`, "", ...fresh.slice(0, listed).map((review) => reviewText(review, true)), ...(rest > 0 ? [`还有 ${rest} 条没列出来。`] : []), "", "到「我的团」看全部评价，每条都能回复。"];
  const en = [`${n} new review${n === 1 ? "" : "s"} of ${shop}.`, "", ...fresh.slice(0, listed).map((review) => reviewText(review, false)), ...(rest > 0 ? [`${rest} more not listed here.`] : []), "", "See them all, and answer each, under My group buys."];
  return { subject, text: [...zh, "", ...en].join("\n").slice(0, TEXT_MAX) };
}

