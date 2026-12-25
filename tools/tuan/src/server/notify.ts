// Telling a merchant that orders have come in, by mail. The rooms server sends it (its `Mail` door,
// src/server/mail.ts), and gives this whole tool 60 mails a day, so they are spent carefully:
//   - one mail covers every order the merchant hasn't been told of yet (src/engine/notice.ts);
//   - a group buy gets at most one mail every half hour: the first order's goes at once, later
//     ones wait for the half hour to pass (the ten-minute timer in wrangler.jsonc looks for them);
//   - opening the group buy's orders counts as being told (the Worker marks them then);
//   - it goes to the first two accounts that run the shop.
// A notice that fails never fails the order: the order is in, and the merchant's page shows it.
// New reviews are told of too (notifyReviews): never urgent, so one mail a shop a day, and at most a
// third of the day's mails, the rest kept for orders. What a buyer wrote on their order (订单留言, notifyTalks)
// is mailed only where no phone of the shop's is told, once it's been unread ten minutes. And each morning from 8 on Vancouver's clock,
// the shops that asked get yesterday's business (每日小结, sendSummaries): none on a quiet day, and
// at most a quarter of the day's mails.
import { BASE } from "../base";
import { NOTICE_GAP_MS, NOTICE_ORDERS_MAX, ordersNotice, REVIEWS_NOTICE_MAX, reviewsNotice, summaryNotice, talksNotice } from "../engine/notice";
import { vancouverDay, vancouverTime } from "../engine/time";
import { bump, used } from "./gate";
import { missed } from "./faults";
import { doorOf, forGood, type Sent } from "./mail";
import { claimNotice, loadBook, mailedAt, markNoticed, markReviewsNoticed, markSummary, membersOf, shopPulse, shopsWithNewReviews, summaryDue, unclaimNotice, unnoticed, unnoticedReviews, waitingOffers } from "./store";
import { shopsUnread } from "./talks";

/** How many of a shop's accounts get the mail. */
const RECIPIENTS_MAX = 2;
/** Group buys looked after in one run of the timer. */
const FLUSH_MAX = 20;

/** At most this many of the day's mails go on reviews; the rest are kept for orders. */
export const REVIEW_MAILS_MAX = 20;
/** The gates that count them: all of today's review mails, and one shop's. */
const REVIEW_MAILS = "reviewmails";
const reviewKey = (shopId: string): string => `reviewmail:${shopId}`;

/** A mail went out; the half hour isn't up; nothing to tell; the day's allowance is used up; it didn't go out. */
export type Told = "sent" | "wait" | "none" | "full" | "failed";

/** Once the door says today's allowance is used up, it isn't asked again until its day (UTC) turns. */
const fullKey = (now: number): string => `mailfull:${new Date(now).toISOString().slice(0, 10)}`;

/** Tell the merchant of a group buy's new orders, if there are any and it is time. */
export async function notify(env: Env, offerId: string, now: number): Promise<Told> {
  const db = env.DB;
  if ((await used(db, fullKey(now), now)) > 0) return "full";
  const seen = await mailedAt(db, offerId);
  if (seen === null) return "none";
  if (now - seen < NOTICE_GAP_MS) return "wait";
  const book = await loadBook(db, offerId);
  if (!book) return "none";
  const fresh = await unnoticed(db, offerId, NOTICE_ORDERS_MAX);
  if (fresh.count === 0) return "none";
  const to = await membersOf(db, book.shop.id, RECIPIENTS_MAX);
  if (!to.length) return "none";
  // (two orders landing together: one of them takes the turn, the other's order is in the same mail or the next)
  if (!(await claimNotice(db, offerId, seen, now))) return "wait";

  const { subject, text } = ordersNotice(book, fresh.orders, fresh.count, fresh.standing);
  const link = `https://changle.ca${BASE}/my/t/${offerId}`;
  let sent = false;
  let full = false;
  let worthAnotherTry = false;
  for (const email of to) {
    let reply: Sent;
    try {
      reply = await doorOf(env).send({ app: "tuan", to: email, subject, text, link, lang: "zh" });
    } catch (e) {
      missed("notice mail", e);
      reply = { status: "failed", why: "down" };
    }
    if (reply.status === "sent") sent = true;
    else if (reply.status === "full") full = true;
    else if (!forGood(reply.why)) worthAnotherTry = true;
    if (full) break;
  }

  // told (or nobody here can ever be told by mail: the shop's accounts aren't ones the door mails)
  if (sent || (!full && !worthAnotherTry)) {
    await markNoticed(db, offerId, fresh.last);
    return sent ? "sent" : "failed";
  }
  // nothing went out and another try may: the half hour isn't spent
  await unclaimNotice(db, offerId, now, seen);
  if (full) await bump(db, fullKey(now), now);
  return full ? "full" : "failed";
}

/**
 * Tell a shop's people of the reviews they haven't been told of: one mail a shop a day at most (a
 * Vancouver day), with every one of them in it; the day's first goes at once, later ones the next
 * day (the timer). Reviews are never urgent, and the day's 60 mails are mostly for orders.
 */
export async function notifyReviews(env: Env, shopId: string, now: number): Promise<Told> {
  const db = env.DB;
  if ((await used(db, fullKey(now), now)) > 0) return "full";
  if ((await used(db, reviewKey(shopId), now)) > 0) return "wait";
  const fresh = await unnoticedReviews(db, shopId, REVIEWS_NOTICE_MAX);
  if (fresh.count === 0) return "none";
  const to = await membersOf(db, shopId, RECIPIENTS_MAX);
  // (nobody here can ever be told by mail)
  if (!to.length) {
    await markReviewsNoticed(db, shopId, fresh.last);
    return "none";
  }
  if ((await used(db, REVIEW_MAILS, now)) + to.length > REVIEW_MAILS_MAX) return "wait";
  // (two reviews landing together: the first to count today's mail sends it)
  if ((await bump(db, reviewKey(shopId), now)) > 1) return "wait";

  const { subject, text } = reviewsNotice(fresh.shop, fresh.reviews, fresh.count);
  let sent = false;
  let full = false;
  let worthAnotherTry = false;
  for (const email of to) {
    let reply: Sent;
    try {
      reply = await doorOf(env).send({ app: "tuan", to: email, subject, text, link: `https://changle.ca${BASE}/my/shop?shop=${fresh.slug}&open=reviews`, lang: "zh" });
    } catch (e) {
      missed("review mail", e);
      reply = { status: "failed", why: "down" };
    }
    if (reply.status === "sent") {
      sent = true;
      await bump(db, REVIEW_MAILS, now);
    } else if (reply.status === "full") full = true;
    else if (!forGood(reply.why)) worthAnotherTry = true;
    if (full) break;
  }
  if (sent || (!full && !worthAnotherTry)) {
    await markReviewsNoticed(db, shopId, fresh.last);
    return sent ? "sent" : "failed";
  }
  // nothing went out and another try may: today's mail isn't spent
  await db.prepare("DELETE FROM gates WHERE key = ? AND day = ?").bind(reviewKey(shopId), vancouverDay(now)).run();
  if (full) await bump(db, fullKey(now), now);
  return full ? "full" : "failed";
}

/** At most this many of the day's mails go on 订单留言; and how long a message waits unread before one does, and how old it may be. */
export const TALK_MAILS_MAX = 12;
export const TALK_WAIT_MS = 10 * 60_000;
const TALK_OLD_MS = 24 * 3_600_000;
const TALK_MAILS = "talkmails";

/**
 * 订单留言 (T144): the shops whose phones are told of nothing, with something a buyer wrote that's been unread ten
 * minutes: one mail a shop a day, with every order it was on. (Reading them in the back office is being told.)
 */
export async function notifyTalks(env: Env, now: number): Promise<Told> {
  const db = env.DB;
  let told: Told = "none";
  for (const shop of await shopsUnread(db, now - TALK_OLD_MS, now - TALK_WAIT_MS, vancouverDay(now))) {
    const to = await membersOf(db, shop.id, RECIPIENTS_MAX);
    if ((await used(db, TALK_MAILS, now)) + to.length > TALK_MAILS_MAX) return "wait";
    const { subject, text } = talksNotice(shop.name, shop.orders);
    let done = !to.length;
    for (const email of to) {
      let reply: Sent;
      try {
        reply = await doorOf(env).send({ app: "tuan", to: email, subject, text, link: `https://changle.ca${BASE}/my/orders?shop=${shop.slug}`, lang: "zh" });
      } catch (e) {
        missed("talk mail", e);
        reply = { status: "failed", why: "down" };
      }
      if (reply.status === "full") {
        await bump(db, fullKey(now), now);
        return "full";
      }
      if (reply.status === "sent") {
        told = "sent";
        await bump(db, TALK_MAILS, now);
      }
      // (one that may go later isn't written off: the next run tries)
      done ||= reply.status === "sent" || forGood(reply.why);
    }
    if (done) await bump(db, `talkmail:${shop.id}`, now);
  }
  return told;
}

/** At most this many of the day's mails go on 每日小结; and from what hour on Vancouver's clock they go. */
export const SUMMARY_MAILS_MAX = 15;
export const SUMMARY_HOUR = 8;
const SUMMARY_MAILS = "summarymails";

/**
 * 每日小结: each shop that asked for it, and hasn't had today's, gets yesterday's business by mail,
 * from 8 in the morning (the timer looks every ten minutes). A quiet day (no order yesterday, nothing
 * waiting, nothing low) sends nothing and counts as done; so does a mail that can never go. One that
 * may go later waits for the next look.
 */
export async function sendSummaries(env: Env, now: number): Promise<Told> {
  const db = env.DB;
  const today = vancouverDay(now);
  if (now < vancouverTime(today, SUMMARY_HOUR)) return "wait";
  if ((await used(db, fullKey(now), now)) > 0) return "full";
  const yesterday = vancouverDay(vancouverTime(today, 12) - 86_400_000);
  let told: Told = "none";
  for (const shop of await summaryDue(db, today, FLUSH_MAX)) {
    const notice = summaryNotice(shop.name, yesterday, await shopPulse(db, shop.id, now));
    const to = notice ? await membersOf(db, shop.id, RECIPIENTS_MAX) : [];
    if (!notice || !to.length) {
      await markSummary(db, shop.id, today);
      continue;
    }
    if ((await used(db, SUMMARY_MAILS, now)) + to.length > SUMMARY_MAILS_MAX) return "wait";
    let sent = false;
    let worthAnotherTry = false;
    for (const email of to) {
      let reply: Sent;
      try {
        reply = await doorOf(env).send({ app: "tuan", to: email, subject: notice.subject, text: notice.text, link: `https://changle.ca${BASE}/my`, lang: "zh" });
      } catch (e) {
        missed("summary mail", e);
        reply = { status: "failed", why: "down" };
      }
      if (reply.status === "full") {
        if (sent) await markSummary(db, shop.id, today);
        await bump(db, fullKey(now), now);
        return "full";
      }
      if (reply.status === "sent") {
        sent = true;
        told = "sent";
        await bump(db, SUMMARY_MAILS, now);
      } else if (!forGood(reply.why)) worthAnotherTry = true;
    }
    if (sent || !worthAnotherTry) await markSummary(db, shop.id, today);
  }
  return told;
}

/** The timer: every group buy with orders waiting to be told of, and no mail in the last half hour; then what buyers wrote that nobody's read; then the shops with reviews not told of; then the mornings' 每日小结. */
export async function flush(env: Env, now: number): Promise<void> {
  if ((await used(env.DB, fullKey(now), now)) > 0) return;
  for (const offerId of await waitingOffers(env.DB, now - NOTICE_GAP_MS, FLUSH_MAX)) {
    if ((await notify(env, offerId, now)) === "full") return;
  }
  if ((await notifyTalks(env, now).catch((e) => (missed("talk notices", e), "failed" as const))) === "full") return;
  if ((await used(env.DB, REVIEW_MAILS, now)) < REVIEW_MAILS_MAX) {
    for (const shopId of await shopsWithNewReviews(env.DB, vancouverDay(now), FLUSH_MAX)) {
      if ((await notifyReviews(env, shopId, now)) === "full") return;
    }
  }
  await sendSummaries(env, now);
}
