// The mail that tells a merchant orders have come in: what it says. One mail covers every order the
// merchant hasn't been told of, in both languages, and carries no phone number and no address: those
// stay on the order page, behind the merchant's sign-in. The rooms server sends it (src/server/notify.ts).
// Also what the mails about new reviews say, and the 每日小结 a shop can ask for each morning.
import { bookingWhen } from "./booking";
import { amountIn } from "./label";
import { dollars, MILLI } from "./money";
import type { Paid, PayWay } from "./pay";
import type { Pulse } from "./pulse";
import type { ReportWhy } from "./reports";
import type { VisitKind } from "./review";
import { slotOf, slotText, dayWords } from "./slots";
import { dueOf } from "./summary";
import { quantity, weighed, WEIGHTS, type OfferBook, type Order } from "./types";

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
const lineText = (line: Order["lines"][number]): string => (weighed(line.unit) ? `${clip(line.name, 20)} ${quantity(line.unit, line.qty)} ${line.unit}` : `${clip(line.name, 20)} ×${line.qty / MILLI}`);

/** One order on one line: who, the first three things, what it comes to, where it goes. The amount and the place are never cut. */
function orderText(book: OfferBook, order: Order, zh: boolean): string {
  const shown = order.lines.slice(0, 3).map(lineText).join(zh ? "、" : ", ");
  const more = order.lines.length - 3;
  const items = more > 0 ? (zh ? `${shown} 等 ${order.lines.length} 样` : `${shown} and ${more} more`) : shown;
  const amount = dollars(dueOf(order));
  const rule = order.how === "delivery" ? book.rules.find((r) => r.id === order.ruleId) : undefined;
  const place = order.how === "pickup" ? (book.points.find((p) => p.id === order.pickupId)?.name ?? "") : (rule?.label ?? "");
  const head = zh ? `第 ${order.seq} 位 ${order.name}：` : `No. ${order.seq} ${order.name}: `;
  // (预约时间: the time booked, after the place)
  const slot = slotOf(order);
  const tail = zh
    ? `，${order.final === null ? "预估 " : ""}${amount}，${order.how === "pickup" ? "自提" : rule?.kind === "post" ? "邮寄" : "送货"} ${place}${slot ? `，约 ${slotText(slot, "zh")}` : ""}`
    : `, ${order.final === null ? "about " : ""}${amount}, ${order.how === "pickup" ? "pickup at" : rule?.kind === "post" ? "by post to" : "delivery to"} ${place}${slot ? `, booked ${slotText(slot, "en")}` : ""}`;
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

/** 在线预约 (T80): someone booked, for the shop's people whose phones aren't told: when, what, how many. No name and no number: those stay on the board. */
export function bookingNotice(shop: string, one: { what: string; at: number; end: number; people: number }, ask: boolean): { subject: string; text: string } {
  const zh = [bookingWhen(one, "zh"), one.what, one.people ? `${one.people} 人` : ""].filter(Boolean).join("，");
  const en = [bookingWhen(one, "en"), one.what, one.people ? `${one.people} ${one.people === 1 ? "person" : "people"}` : ""].filter(Boolean).join(", ");
  return {
    subject: clip(`温村好物 新预约 · New booking · ${shop}`, SUBJECT_MAX),
    text: [
      `「${shop}」有新预约：${zh}。`,
      ask ? "等你确认，点下面的链接打开预约表。" : "已经留好位置，点下面的链接打开预约表。",
      "",
      `New booking at ${shop}: ${en}.`,
      ask ? "It waits for you to confirm: open the board from the link below." : "The place is held for them: open the board from the link below.",
    ].join("\n"),
  };
}

const WAYS: Record<PayWay, readonly [string, string]> = { cash: ["现金", "Cash"], etransfer: ["e-Transfer", "e-Transfer"], wechat: ["微信", "WeChat Pay"], alipay: ["支付宝", "Alipay"], card: ["刷卡", "Card"] };
/**
 * 收款方式改了 (T171): for everyone who runs the shop, whoever changed it. Money sent to somebody else's account doesn't come
 * back, so a change nobody there made has to be seen the same hour. `by`: whose account changed it.
 */
export function paidNotice(shop: string, by: string, { pay, pays }: Paid): { subject: string; text: string } {
  const shown = (n: 0 | 1): string[] => {
    const ways = (pays?.ways ?? []).map((way) => WAYS[way][n] + (way === "etransfer" && pays?.email ? ` ${pays.email}` : ""));
    return [ways.join(n ? ", " : "、"), clip(pay, 300)].filter(Boolean);
  };
  const none = (lines: string[], word: string) => (lines.length ? lines : [word]);
  return {
    subject: clip(`温村好物 收款方式改了 · How you're paid has changed · ${shop}`, SUBJECT_MAX),
    text: [
      `「${shop}」的收款方式刚才改了，是 ${by} 改的。顾客现在看到的是：`,
      ...none(shown(0), "（没写怎么付款）"),
      "",
      "是你们自己改的，就不用管。不是的话，马上点下面的链接改回来，再去 changle.ca「我的」里退出其他手机，换掉邮箱的密码。",
      "",
      `How ${shop} is paid was changed just now, by ${by}. Buyers now see:`,
      ...none(shown(1), "(nothing on how to pay)"),
      "",
      "If it was one of you, there's nothing to do. If not, change it back from the link below right away, then sign out your other phones on changle.ca (Me) and change your mailbox's password.",
    ].join("\n"),
  };
}

/** 定制 (T83): someone asked for something to be made, or said yes to the price, for the shop's people whose phones aren't told. No name, no number, none of their words. */
export function customNotice(shop: string, one: { what: string; day: string }, event: "new" | "agreed"): { subject: string; text: string } {
  const [zh, en] = [`${one.what}，${dayWords(one.day, "zh")}要`, `${one.what}, for ${dayWords(one.day, "en")}`];
  return {
    subject: clip(event === "new" ? `温村好物 新的定制 · New custom request · ${shop}` : `温村好物 客人同意了报价 · They said yes · ${shop}`, SUBJECT_MAX),
    text: [
      event === "new" ? `有人想在「${shop}」定制：${zh}。` : `客人同意了「${shop}」的报价：${zh}。`,
      event === "new" ? "点下面的链接看图和要求，报个价。" : "可以开始准备了，点下面的链接打开这一单。",
      "",
      event === "new" ? `Someone would like something made at ${shop}: ${en}.` : `They said yes to ${shop}'s price: ${en}.`,
      event === "new" ? "Open the link below to see their pictures and name your price." : "You can start on it: open it from the link below.",
    ].join("\n"),
  };
}

/** Reviews written out one by one in their notice; any more are only counted. */
export const REVIEWS_NOTICE_MAX = 5;

/** A review on one line: its stars, who (kept short), its words cut short, what they bought, came for or had made. */
function reviewText(review: { stars: number; name: string; words: string; goods: string; of?: VisitKind }, zh: boolean): string {
  const stars = "★".repeat(review.stars) + "☆".repeat(5 - review.stars);
  const words = review.words ? clip(review.words.replace(/\s+/g, " "), 80) : zh ? "（没写字）" : "(no words)";
  const [did, didEn] = review.of === "booking" ? ["来过", "came for"] : review.of === "custom" ? ["定做的", "made to order"] : ["买了", "bought"];
  const goods = review.goods ? (zh ? `（${did}：${clip(review.goods, 40)}）` : ` (${didEn}: ${clip(review.goods, 40)})`) : "";
  return zh ? `${stars} ${review.name || "现场的客人"}：${words}${goods}` : `${stars} ${review.name || "A guest"}: ${words}${goods}`;
}

/** The notice of a shop's new reviews: `fresh`, the first of those it hasn't been told of, oldest first; `n`, how many in all. */
export function reviewsNotice(shop: string, fresh: readonly Parameters<typeof reviewText>[0][], n: number): { subject: string; text: string } {
  const subject = clip(`温村好物 新评价 ${n} 条 · ${n} new review${n === 1 ? "" : "s"} · ${shop}`, SUBJECT_MAX);
  const listed = Math.min(fresh.length, REVIEWS_NOTICE_MAX);
  const rest = n - listed;
  const zh = [`「${shop}」有 ${n} 条新评价。`, "", ...fresh.slice(0, listed).map((review) => reviewText(review, true)), ...(rest > 0 ? [`还有 ${rest} 条没列出来。`] : []), "", "打开看全部评价，每条都能回复。"];
  const en = [`${n} new review${n === 1 ? "" : "s"} of ${shop}.`, "", ...fresh.slice(0, listed).map((review) => reviewText(review, false)), ...(rest > 0 ? [`${rest} more not listed here.`] : []), "", "Open it to see them all and answer each."];
  return { subject, text: [...zh, "", ...en].join("\n").slice(0, TEXT_MAX) };
}


// ---------- 订单留言 (T144): what buyers wrote on their orders and nobody at the shop has read ----------

/** The most of them a mail names. */
export const TALKS_NOTICE_MAX = 5;
/** The notice of them: whose orders, never what was written. */
export function talksNotice(shop: string, orders: readonly { seq: number; name: string }[]): { subject: string; text: string } {
  const n = orders.length;
  const some = orders.slice(0, TALKS_NOTICE_MAX);
  const rest = n - some.length;
  const subject = clip(`温村好物 有 ${n} 位顾客留言 · ${n} customer${n === 1 ? "" : "s"} wrote to you · ${shop}`, SUBJECT_MAX);
  const zh = [`「${shop}」有 ${n} 位顾客在订单上留言，等你回一句。`, "", ...some.map((one) => `第 ${one.seq} 单：${clip(one.name, 30)}`), ...(rest > 0 ? [`还有 ${rest} 位没列出来。`] : []), "", "打开就能看，常用的回复点一下就发。在手机上打开通知，下次马上就知道。"];
  const en = [`${n} customer${n === 1 ? "" : "s"} wrote to ${shop} on their order${n === 1 ? "" : "s"}, and wait${n === 1 ? "s" : ""} for a word.`, "", ...some.map((one) => `Order ${one.seq}: ${clip(one.name, 30)}`), ...(rest > 0 ? [`${rest} more not listed here.`] : []), "", "Open it to read them; the usual answers are a tap away. Turn on notices on your phone to hear at once next time."];
  return { subject, text: [...zh, "", ...en].join("\n").slice(0, TEXT_MAX) };
}

// ---------- 每日小结: yesterday's business, each morning, for a shop that asked for it ----------

/** What's left of a good: "2 盒", "2 boxes" (by the pound: "1.5 磅", "1.5 lb"). */
const leftText = (good: Pulse["low"][number], zh: boolean): string => {
  // (到货告诉我, T126: and how many wait for it)
  const waits = good.waiting > 0 ? (zh ? `（${good.waiting} 人等到货）` : ` (${good.waiting} waiting for it)`) : "";
  if (good.out) return zh ? `${clip(good.name, 20)} 卖完了${waits}` : `${clip(good.name, 20)} sold out${waits}`;
  if (!zh) return `${clip(good.name, 20)}: ${amountIn(good.unit, good.left, "en")} left`;
  return `${clip(good.name, 20)} 还剩 ${weighed(good.unit) ? `${quantity(good.unit, good.left)} ${WEIGHTS[good.unit].zh}` : amountIn(good.unit, good.left, "zh")}`;
};

/**
 * A shop's 每日小结, for `day` (yesterday, "2026-12-02"), from its pulse worked out this morning
 * (src/engine/pulse.ts: its days end today, so yesterday is the one before): yesterday's orders and
 * what they come to, the week's, what's waiting to be done, what's running low, what sells best.
 * Null on a quiet day: no order yesterday, nothing waiting and nothing low (no mail for nothing).
 */
export function summaryNotice(shop: string, day: string, pulse: Pulse): { subject: string; text: string } | null {
  const yesterday = pulse.days.find((one) => one.day === day) ?? { day, sales: 0, orders: 0 };
  const { todo, low, best, week } = pulse;
  const waiting = todo.confirm + todo.pay + todo.hand > 0;
  if (yesterday.orders === 0 && !waiting && low.length === 0) return null;
  const date = `${Number(day.slice(5, 7))}月${Number(day.slice(8, 10))}日`;
  const dateEn = new Date(`${day}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
  const s = (n: number) => (n === 1 ? "" : "s");
  const subject = clip(`温村好物 每日小结 · Daily summary · ${shop} · ${date} ${yesterday.orders} 单 ${dollars(yesterday.sales)}`, SUBJECT_MAX);
  const zhTodo = [todo.confirm && `待确认 ${todo.confirm} 单`, todo.pay && `未收款 ${todo.pay} 单`, todo.hand && `未交货 ${todo.hand} 单`].filter(Boolean).join("、");
  const enTodo = [todo.confirm && `${todo.confirm} to confirm`, todo.pay && `${todo.pay} unpaid`, todo.hand && `${todo.hand} to hand over`].filter(Boolean).join(", ");
  const zh = [
    yesterday.orders ? `「${shop}」昨天（${date}）${yesterday.orders} 单，收入 ${dollars(yesterday.sales)}。` : `「${shop}」昨天（${date}）没有新订单。`,
    `近 7 天 ${week.orders} 单，${dollars(week.sales)}。`,
    ...(waiting ? [`要处理：${zhTodo}。`] : []),
    ...(low.length ? [`库存不多：${low.map((good) => leftText(good, true)).join("、")}。`] : []),
    ...(best.length ? [`近 30 天卖得最好：${best.map((good) => clip(good.name, 20)).join("、")}。`] : []),
    "",
    "不想再收？打开商家后台的「店铺」，点「装修店铺」，取消「每日小结邮件」。",
  ];
  const en = [
    yesterday.orders ? `${shop} yesterday (${dateEn}): ${yesterday.orders} order${s(yesterday.orders)}, ${dollars(yesterday.sales)}.` : `${shop} yesterday (${dateEn}): no new orders.`,
    `The last 7 days: ${week.orders} order${s(week.orders)}, ${dollars(week.sales)}.`,
    ...(waiting ? [`To do: ${enTodo}.`] : []),
    ...(low.length ? [`Running low: ${low.map((good) => leftText(good, false)).join("; ")}.`] : []),
    ...(best.length ? [`Best sellers, last 30 days: ${best.map((good) => clip(good.name, 20)).join(", ")}.`] : []),
    "",
    "To stop these, open My shop, then Shop, Dress your shop, and untick the daily summary.",
  ];
  return { subject, text: [...zh, "", ...en].join("\n").slice(0, TEXT_MAX) };
}

const REPORT_SAID: Record<ReportWhy, readonly [string, string]> = {
  fake: ["不像真的店，或者冒充别人", "not a real shop, or posing as someone else"],
  scam: ["付了钱，拿不到东西", "took money and sent nothing"],
  photos: ["照片或文字是别人的", "its photos or words are someone else's"],
  unsafe: ["东西不安全，或者不许卖", "unsafe, or not allowed to be sold"],
  rude: ["骚扰人，或者说话难听", "harassment or abuse"],
  silent: ["订单有问题，店家一直不回", "an order went wrong and the shop doesn't answer"],
  other: ["别的问题", "something else"],
};
/** 告诉温村好物 (T201): the site's owner hears that somebody told of a shop: what's wrong, and nothing of who said so. */
export function reportNotice(shop: string, why: ReportWhy, good: string): { subject: string; text: string } {
  const [zh, en] = REPORT_SAID[why];
  return {
    subject: clip(`温村好物 有人反映一家店 · Somebody reported a shop · ${shop}`, SUBJECT_MAX),
    text: [
      `有人反映「${shop}」${good ? `的「${good}」` : ""}：${zh}。`,
      "点下面的链接，在「站长」里看他写了什么，处理好了点一下。",
      "",
      `Somebody reported ${good ? `${good} at ` : ""}${shop}: ${en}.`,
      "Open the link below to read what they wrote, and mark it done once it is.",
    ].join("\n"),
  };
}
