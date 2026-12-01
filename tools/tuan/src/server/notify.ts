// Telling a merchant that orders have come in, by mail. The rooms server sends it (its `Mail` door,
// src/server/mail.ts), and gives this whole tool 60 mails a day, so they are spent carefully:
//   - one mail covers every order the merchant hasn't been told of yet (src/engine/notice.ts);
//   - a group buy gets at most one mail every half hour: the first order's goes at once, later
//     ones wait for the half hour to pass (the ten-minute timer in wrangler.jsonc looks for them);
//   - opening the group buy's orders counts as being told (the Worker marks them then);
//   - it goes to the first two accounts that run the shop.
// A notice that fails never fails the order: the order is in, and the merchant's page shows it.
// New reviews are told of too (notifyReviews): never urgent, so one mail a shop a day, and at most a
// third of the day's mails, the rest kept for orders.
import { BASE } from "../base";
import { NOTICE_GAP_MS, NOTICE_ORDERS_MAX, ordersNotice, REVIEWS_NOTICE_MAX, reviewsNotice } from "../engine/notice";
import { vancouverDay } from "../engine/time";
import { bump, used } from "./gate";
import { doorOf, forGood, type Sent } from "./mail";
import { claimNotice, loadBook, mailedAt, markNoticed, markReviewsNoticed, membersOf, shopsWithNewReviews, unclaimNotice, unnoticed, unnoticedReviews, waitingOffers } from "./store";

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
      console.error("tuan notice", e);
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
      reply = await doorOf(env).send({ app: "tuan", to: email, subject, text, link: `https://changle.ca${BASE}/my`, lang: "zh" });
    } catch (e) {
      console.error("tuan review notice", e);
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

/** The timer: every group buy with orders waiting to be told of, and no mail in the last half hour; then the shops with reviews not told of. */
export async function flush(env: Env, now: number): Promise<void> {
  if ((await used(env.DB, fullKey(now), now)) > 0) return;
  for (const offerId of await waitingOffers(env.DB, now - NOTICE_GAP_MS, FLUSH_MAX)) {
    if ((await notify(env, offerId, now)) === "full") return;
  }
  if ((await used(env.DB, REVIEW_MAILS, now)) >= REVIEW_MAILS_MAX) return;
  for (const shopId of await shopsWithNewReviews(env.DB, vancouverDay(now), FLUSH_MAX)) {
    if ((await notifyReviews(env, shopId, now)) === "full") return;
  }
}
