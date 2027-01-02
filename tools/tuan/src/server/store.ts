import { SUBS_PER_ORDER, type PushSub, type PushLang } from "../engine/push";
import type { NewEvent } from "../engine/events";
import { dueOf, owesBack, taxesNow } from "../engine/summary";
import { ANSWERS_CHARS, ANSWERS_KEPT, keptAs, usualOf } from "../engine/answers";
import { badgeScore, healthOf, shopBadges, type BuyerFacts, type ShopFacts } from "../engine/badges";
import type { Permits } from "../engine/permits";
import type { AiBulkEvent, AiBulkPeriod, CheckedPayment, GiftsPage, GrowthPage, NewcomersPage, OwnerTask, OwnerTasks } from "../api";
import { sha256 } from "./gate";
import { BASE } from "../base";
// Everything kept in D1 (the tables are in migrations/), read and written here and nowhere else.
//
// A change to an order is one transaction (db.batch): the order, its lines and the stock move
// together or not at all. Stock is the `sold` column of each item, with a rule in the table itself
// that it never passes `stock`: an order that would take more than is left fails as a whole.
// Every order carries a `rev` that goes up with each change; a change made from an older reading
// changes nothing and says so, and the caller reads again.
import type { GrowthRows } from "../engine/growth";
import { dayAfter, vancouverDay, vancouverTime } from "../engine/time";
import { appliedIn, codeDeal, couponsOf, dealsIn, spendSteps, type CodeDeal, type Coupon, type SpendDeal } from "../engine/deals";
import type { Application, ApplicationState, AskedQuestion, CouponsPage, Customer, ForYouPage, PayOrder, MyQuestion, PublicAnswer, PublicQuestion, HomeOffer, HomeShop, LookedGood, MineCard, MyOffer, MyReview, MyShop, PublicReview, ReportSource, ShopGood, ShopNews } from "../api";
import type { Decision, NewApplication } from "../engine/apply";
import { periodOf, reportFrom, type ReportCost, type ReportDay, type ReportGood } from "../engine/report";
import type { Edit, Used } from "../engine/edit";
import { PHOTO_RE } from "../engine/ids";
import { LOOK_VERSION, lookOf, type ShopLook } from "../engine/look";
import { MONEY_MAX, type NewOffer, STOCK_MAX, STORE_CLOSES, STORE_TITLE } from "../engine/offer";
import { opensForNew } from "../engine/opens";
import { CLERK, RIGHTS, can, readRights, type Helper, type MemberRole, type Right } from "../engine/helpers";
import { QTY_MAX } from "../engine/money";
import { LOW_STEPS, PULSE_BEST, PULSE_DAYS, pulseOf, pulseSince, type Pulse, type PulseOrder, type StockedGood } from "../engine/pulse";
import { inHandsAt, POST_GRACE_MS } from "../engine/issue";
import type { Said } from "../engine/talk";
import { phoneKey } from "../engine/phone";
import { REVIEW_ASK_AFTER_MS, REVIEW_ASK_WITHIN_MS, reviewPhotosIn, reviewShut, starsOf, visitKind, type NewReview, type VisitKind } from "../engine/review";
import { baseName, forYouOrder, type Remembered } from "../engine/foryou";
import { pickupMatch, type PickupFilter, type PickupMatch, type PickupWindow } from "../engine/areas";
import { daysIn, maskOf, perDay, readDays } from "../engine/days";
import { weeklyIn } from "../engine/rolls";
import { slotDays, REMIND_BOOKED_MS, REMIND_MS, slotOf, slotPlanIn, slotWords, weekdayOf } from "../engine/slots";
import { STAMP_CODE, stampState, stampTermsIn, type StampState, type StampTerms } from "../engine/stamps";
import { GIFT_CODE, GIFT_SENDS_A_DAY, GIFT_RECENT_DAYS, GIFT_TO_MAX, giftUntil, type Gift, type GiftTerms } from "../engine/gifts";
import { tagsIn, tagsInUse, type CustomerNote } from "../engine/customers";
import { ANSWERS_SHOWN } from "../engine/questions";
import { otherNames, plainOf, writings } from "../engine/alike";
import { announcementIn, type Announcement } from "../engine/announce";
import { AWAY_TOLD_FROM, awayIn, awayLeft, isAway, type Away } from "../engine/away";
import { ISSUE_KINDS, ISSUE_PHOTOS_MAX, listIn, type Issue, type IssueAnswer, type NewIssue } from "../engine/issue";
import { STEP_KINDS, STEP_NOTE_MAX, STEPS_MAX, type Step, type StepKind } from "../engine/timeline";
import { INVITE_GIFTS_MAX, INVITE_WINDOW_DAYS, inviteBatch, inviteTermsIn, isInviteBatch, type InviteTerms } from "../engine/invite";
import { multiFrom } from "../engine/multi";
import { pricedAt, type Sale } from "../engine/sale";
import { ORDERS_PER_PHONE, type Before, type BookedOrder, type OrderLimits, type Taken } from "../engine/order";
import { NEXT_HANDS } from "../engine/desk";
import { CUSTOMS_SOLD } from "./customs";
import { NO_PAY, readPayWays } from "../engine/pay";
import { mealFits, mealOf, readMeal, type MealLine } from "../engine/meal";
import { readPermitKinds } from "../engine/permits";
import { toIn, type PresentTo } from "../engine/present";
import { partyIn, type PartyOf } from "../engine/party";
import { calledOff, readIfOut, shortIn, type Shortened } from "../engine/short";
import type { NewShop, ShopPatch, ShopWords } from "../engine/shop";
import { keptSource, legacyKind, WRITTEN, weighed, type Arrived, type DeliveryRule, type How, type Item, type Offer, type OfferBook, type OfferKind, type OfferStatus, type Order, type OrderLine, type OrderStatus, type PickupPoint, type Roster, type RuleKind, type Shop, type ShopKind, type Source, type Unit } from "../engine/types";
import { ROSTER_SHOWN, type RosterEntry } from "../engine/view";

import { bestLately, shopPasts, soldIn, type Best, type ShopPast } from "./past";
import { bareCounts } from "./pictures";
import { COST_THEN } from "./costs";
import { FRESH_TALKS, freshCounts, freshIn } from "./talks";

type Row = Record<string, unknown>;
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number => (typeof v === "number" ? v : 0);
const numOrNull = (v: unknown): number | null => (typeof v === "number" ? v : null);
/** 定时开团 (src/engine/opens.ts), in SQL: the group buy's opening time has come, or it never had one (one more `?`: now). */
const OPENED = "(f.opens_at IS NULL OR f.opens_at <= ?)";
/** …and of a row read with `opens_at`. */
const opened = (row: Row, now: number): boolean => typeof row.opens_at !== "number" || row.opens_at <= now;
const textOrNull = (v: unknown): string | null => (typeof v === "string" ? v : null);

// ---------- a group buy and what's in it ----------

// (a shop's kind is its category, where it has one: the kind column holds only the first three kinds, migrations/0009_look.sql)
const KIND = "COALESCE(NULLIF(category, ''), kind) AS kind";
const S_KIND = "COALESCE(NULLIF(s.category, ''), s.kind) AS kind";
function shopFacts(r: Row): Pick<Shop, "pays" | "permits"> {
  const parse = (value: unknown): unknown => {
    try {
      return JSON.parse(text(value) || "null");
    } catch {
      return null;
    }
  };
  const pays = readPayWays(parse(r.pays));
  const permits = parse(r.permits);
  const kinds = readPermitKinds(permits && typeof permits === "object" && "kinds" in permits ? permits.kinds : null);
  const at = permits && typeof permits === "object" && "at" in permits ? num(permits.at) : 0;
  return {
    pays: typeof pays === "string" ? NO_PAY : pays,
    permits: { kinds: kinds ?? [], at: kinds && Number.isSafeInteger(at) && at > 0 ? at : 0 },
  };
}

const shopOf = (r: Row): Shop => ({
  ...shopFacts(r),
  demo: num(r.demo) === 1,
  id: text(r.id),
  slug: text(r.slug),
  name: text(r.name),
  kind: r.kind as Shop["kind"],
  about: text(r.about),
  contact: text(r.contact),
  pay: text(r.pay),
  permit: text(r.permit),
  status: r.status as Shop["status"],
  tagline: text(r.tagline),
  look: lookOf(text(r.look)),
  stamps: stampTermsIn(r.stamps),
  invite: inviteTermsIn(r.invite_gift),
  notice: announcementIn(r.notice),
  away: awayIn(r.away_from, r.away_until, r.away_say),
  ...(r.created_at !== undefined ? { createdAt: num(r.created_at) } : {}),
  ...(r.permit_checked_at !== undefined ? { checkedAt: numOrNull(r.permit_checked_at) } : {}),
  ...(r.answers ? { answers: text(r.answers) } : {}),
});
/** The merchant's word that the goods are in, as a group buy's row keeps it. */
const arrivedOf = (r: Row): Arrived | null => (r.arrived_at === null || r.arrived_at === undefined ? null : { at: num(r.arrived_at), note: text(r.arrived_note) });
/** A good's other pictures as its row keeps them (a JSON array of names): only names of pictures. */
function photosIn(v: unknown): string[] {
  try {
    const list: unknown = JSON.parse(typeof v === "string" ? v : "[]");
    return Array.isArray(list) ? list.filter((one): one is string => typeof one === "string" && PHOTO_RE.test(one)) : [];
  } catch {
    return [];
  }
}
/** An item's 限时特价 as kept: all three of its columns, or none. */
const saleOf = (r: Row): Sale | null => (r.sale_price === null || r.sale_price === undefined || r.sale_from === null || r.sale_from === undefined || r.sale_until === null || r.sale_until === undefined ? null : { price: num(r.sale_price), from: num(r.sale_from), until: num(r.sale_until) });
/** 哪几天有 (T155): only where it isn't every day. */
const onDays = (mask: unknown): { days?: number[] } => {
  const days = daysIn(mask);
  return days ? { days } : {};
};
const itemOf = (r: Row): Item & { pack?: string } => ({
  ...(r.pack ? { pack: text(r.pack) } : {}),
  ...(r.meal ? { meal: mealOf(r.meal) } : {}),
  ...(r.taxed !== null && r.taxed !== undefined ? { taxed: num(r.taxed) } : {}),
  ...(r.daily !== null && r.daily !== undefined ? { daily: num(r.daily) } : {}),
  ...onDays(r.days),
  id: text(r.id),
  section: text(r.section),
  name: text(r.name),
  variant: text(r.variant),
  detail: text(r.detail),
  photo: textOrNull(r.photo),
  photos: photosIn(r.more_photos),
  price: num(r.price),
  compareAt: numOrNull(r.compare_at),
  sale: saleOf(r),
  multi: multiFrom(r.multi_n, r.multi_pct),
  unit: r.unit as Item["unit"],
  step: num(r.step),
  least: num(r.least),
  stock: numOrNull(r.stock),
  perBuyer: numOrNull(r.per_buyer),
  case: numOrNull(r.case_qty),
  sold: num(r.sold),
  allergens: text(r.allergens),
});

export async function shopBySlug(db: D1Database, slug: string): Promise<Shop | null> {
  const row = await db.prepare(`SELECT id, slug, name, ${KIND}, about, contact, pay, permit, pays, permits, status, tagline, look, stamps, invite_gift, notice, away_from, away_until, away_say, demo, answers, created_at, permit_checked_at FROM shops WHERE slug = ?`).bind(slug).first<Row>();
  return row ? shopOf(row) : null;
}

export async function shopById(db: D1Database, id: string): Promise<Shop | null> {
  const slug = (await db.prepare("SELECT slug FROM shops WHERE id = ?").bind(id).first<Row>())?.slug;
  return typeof slug === "string" ? shopBySlug(db, slug) : null;
}

/** A group buy with its shop, goods, pickup points and delivery areas; null when there's no such group buy. By its own id, or by one of its orders. */
export async function loadBook(db: D1Database, of: string | { order: string }): Promise<OfferBook | null> {
  const [which, id] = typeof of === "string" ? ["?", of] : ["(SELECT offer_id FROM orders WHERE code = ?)", of.order];
  const [offers, items, points, rules] = await db.batch<Row>([
    db
      .prepare(
        `SELECT f.id AS offer_id, f.kind AS offer_kind, f.title, f.note, f.status AS offer_status, f.closes_at, f.opens_at, f.roster, f.arrived_at, f.arrived_note, f.deals, f.slots, f.weekly, f.series, s.id, s.slug, s.name, ${S_KIND}, s.about, s.contact, s.pay, s.permit, s.pays, s.permits, s.status, s.tagline, s.look, s.stamps, s.invite_gift, s.notice, s.away_from, s.away_until, s.away_say, s.demo, s.answers, s.permit_checked_at FROM offers f JOIN shops s ON s.id = f.shop_id WHERE f.id = ${which}`,
      )
      .bind(id),
    db.prepare(`SELECT id, section, name, variant, detail, photo, more_photos, price, compare_at, sale_price, sale_from, sale_until, multi_n, multi_pct, COALESCE(weight_unit, unit) AS unit, step, least, stock, per_buyer, case_qty, sold, allergens, pack, meal, taxed, daily, days FROM items WHERE offer_id = ${which} ORDER BY pos`).bind(id),
    db.prepare(pointsSql(which)).bind(id),
    db.prepare(rulesSql(which)).bind(id),
  ]);
  const row = offers.results[0];
  if (!row) return null;
  const shop = shopOf(row);
  const offer: Offer = { id: text(row.offer_id), shopId: shop.id, kind: row.offer_kind === "store" ? "store" : "group", title: text(row.title), note: text(row.note), status: row.offer_status as Offer["status"], closesAt: num(row.closes_at), opensAt: numOrNull(row.opens_at), roster: row.roster as Offer["roster"], arrived: arrivedOf(row), slots: slotPlanIn(row.slots), weekly: weeklyIn(row.weekly), series: text(row.series) };
  return {
    shop,
    offer,
    items: items.results.map(itemOf),
    points: points.results.map(pointOf),
    rules: rules.results.map(ruleOf),
    deals: dealsIn(row.deals, MONEY_MAX),
  };
}

// 门牌 (T111): where exactly. Read by these alone, and never with a point's or a plan's other parts: nothing that's shown to
// everybody can bring it along.
/** Every point's of a group buy, for its merchant to read and change. */
export async function pointDoors(db: D1Database, offerId: string): Promise<Map<string, string>> {
  const { results } = await db.prepare("SELECT id, door FROM pickup_points WHERE offer_id = ?").bind(offerId).all<Row>();
  return new Map(results.map((row) => [text(row.id), text(row.door)]));
}
/** One point's, for the ticket of an order that's picked up there. */
export async function pointDoorOf(db: D1Database, pickupId: string): Promise<string> {
  return text((await db.prepare("SELECT door FROM pickup_points WHERE id = ?").bind(pickupId).first<Row>())?.door);
}
/** Where exactly a shop hands over what it makes to order, or has people come: its settings', and the ticket's of whoever it said yes to. */
export async function shopDoorOf(db: D1Database, shopId: string, what: "custom" | "booking"): Promise<string> {
  return text((await db.prepare(`SELECT ${what}_door AS door FROM shops WHERE id = ?`).bind(shopId).first<Row>())?.door);
}
/** The address of one of a shop's pickup points ("": none, or not its). */
export async function pointAddress(db: D1Database, shopId: string, point: string): Promise<string> {
  return text((await db.prepare("SELECT p.address FROM pickup_points p JOIN offers f ON f.id = p.offer_id WHERE p.id = ? AND f.shop_id = ?").bind(point, shopId).first<Row>())?.address);
}
// (of its 门牌, only whether there's one)
const pointsSql = (offer: string) => `SELECT id, name, address, hours, area, door != '' AS exact FROM pickup_points WHERE offer_id = ${offer} ORDER BY pos`;
const rulesSql = (offer: string) => `SELECT id, kind, label, min_total, fee, free_from, hours FROM delivery_rules WHERE offer_id = ${offer} ORDER BY pos`;
const pointOf = (r: Row): PickupPoint => ({ ...(r.area ? { area: text(r.area) } : {}), id: text(r.id), name: text(r.name), address: text(r.address), hours: text(r.hours), ...(r.exact ? { exact: true } : {}) });
const ruleOf = (r: Row): DeliveryRule => ({ id: text(r.id), kind: r.kind === "post" ? "post" : "area", label: text(r.label), min: num(r.min_total), fee: num(r.fee), freeFrom: numOrNull(r.free_from), hours: text(r.hours) });

/**
 * For each of a group buy's orders, how many orders its buyer (by the phone's last ten digits) placed at the same shop
 * before it, still standing; only orders with one. (Its own orders are in hand: only the shop's other group buys are
 * looked through, by number.)
 */
export async function repeatsOf(db: D1Database, offerId: string, orders: readonly Order[]): Promise<Record<string, number>> {
  const keys = new Set(orders.map((order) => phoneKey(order.phone)).filter(Boolean));
  if (!keys.size) return {};
  const { results } = await db
    .prepare(
      `SELECT p.phone_key, p.created_at FROM offers g CROSS JOIN orders p INDEXED BY orders_by_phone ON p.offer_id = g.id AND p.phone_key IN (SELECT value FROM json_each(?2))
       WHERE g.shop_id = (SELECT shop_id FROM offers WHERE id = ?1) AND g.id != ?1 AND p.status != 'cancelled'`,
    )
    .bind(offerId, JSON.stringify([...keys]))
    .all<Row>();
  const placed = new Map<string, number[]>();
  const note = (key: string, at: number) => void (placed.get(key)?.push(at) ?? placed.set(key, [at]));
  for (const row of results) note(text(row.phone_key), num(row.created_at));
  for (const order of orders) if (order.status !== "cancelled") note(phoneKey(order.phone), order.createdAt);
  for (const times of placed.values()) times.sort((a, b) => a - b);
  return Object.fromEntries(
    orders.flatMap((order): [string, number][] => {
      const before = placed.get(phoneKey(order.phone))?.filter((at) => at < order.createdAt).length ?? 0;
      return before ? [[order.code, before]] : [];
    }),
  );
}

/** These orders as their buyer's 我的 page shows them, with their phone number to check the last four against (src/api.ts MineCard). */
export async function mineCards(db: D1Database, codes: string[], now: number): Promise<(MineCard & { phone: string })[]> {
  if (!codes.length) return [];
  const { results } = await db
    .prepare(
      `SELECT o.code, o.offer_id, o.phone, o.status, o.picked_at, o.received_at, o.how, o.goods, o.fee, o.final, o.off, o.refunded, o.gst, o.pst, o.tip, o.pieces, o.created_at, o.slot_at, o.slot_end, o.short IS NOT NULL AS changed,
         f.title, f.kind, f.status AS offer_status, f.closes_at, f.opens_at, f.arrived_at, s.slug, s.name, s.look, s.status AS shop_status,
         COALESCE(json_extract(o.agreement, '$.rule.kind'), r.kind) AS rule_kind, json_extract(o.agreement, '$.slotWords') AS slot_words, v.stars,
         CASE o.how WHEN 'pickup' THEN COALESCE(json_extract(o.agreement, '$.point.name'), p.name) ELSE COALESCE(json_extract(o.agreement, '$.rule.label'), r.label) END AS place
       FROM orders o JOIN offers f ON f.id = o.offer_id JOIN shops s ON s.id = f.shop_id
       LEFT JOIN delivery_rules r ON r.id = o.rule_id LEFT JOIN pickup_points p ON p.id = o.pickup_id LEFT JOIN reviews v ON v.order_code = o.code
       WHERE o.code IN (${codes.map(() => "?").join(", ")})`,
    )
    .bind(...codes)
    .all<Row>();
  return results.map((r) => {
    const status = r.status as OrderStatus;
    const picked = r.picked_at !== null && r.picked_at !== undefined;
    const stars = numOrNull(r.stars);
    const start = inHandsAt({ status, pickedAt: numOrNull(r.picked_at), receivedAt: numOrNull(r.received_at), post: r.rule_kind === "post" });
    const { color, logo } = lookOf(text(r.look));
    return {
      code: text(r.code),
      offerId: text(r.offer_id),
      phone: text(r.phone),
      title: r.kind === "store" ? "" : text(r.title),
      store: r.kind === "store",
      shop: { slug: text(r.slug), name: text(r.name), color, logo },
      status,
      picked,
      how: r.how === "delivery" && r.rule_kind === "post" ? "post" : (r.how as How),
      place: text(r.place),
      arrived: r.arrived_at !== null && r.arrived_at !== undefined,
      due: dueOf({ goods: num(r.goods), fee: num(r.fee), final: numOrNull(r.final), off: num(r.off), gst: num(r.gst), pst: num(r.pst), tip: num(r.tip), refunded: num(r.refunded) }),
      pieces: num(r.pieces),
      createdAt: num(r.created_at),
      stars,
      mayReview: stars === null && reviewShut({ status, pickedAt: start !== null && start <= now ? start : null }) === null,
      open: r.offer_status === "open" && num(r.closes_at) > now && opened(r, now) && r.shop_status === "live",
      ...(num(r.changed) && !picked && status !== "cancelled" ? { short: true as const } : {}),
      slot: slotOf({ slotAt: numOrNull(r.slot_at), slotEnd: numOrNull(r.slot_end), slotWords: r.slot_words ? JSON.parse(text(r.slot_words)) : null }),
    };
  });
}

/** A shop's own goods' ways to the buyer (its pickup points and delivery areas), and the orders that stand with each of its goods in them (src/engine/hot.ts), in one trip. */
export async function storeWays(db: D1Database, offerId: string, shopId: string): Promise<{ points: PickupPoint[]; rules: DeliveryRule[]; orders: Map<string, number>; deals: SpendDeal[]; coupons: Coupon[] }> {
  const [[points, rules, deals, uses], pasts] = await Promise.all([db.batch<Row>([
    db.prepare(pointsSql("?")).bind(offerId),
    db.prepare(rulesSql("?")).bind(offerId),
    // (its coupons, and how many orders have each code)
    db.prepare("SELECT deals FROM offers WHERE id = ?").bind(offerId),
    db.prepare("SELECT deal_code, COUNT(*) AS n FROM orders WHERE offer_id = ? AND deal_code != '' AND status != 'cancelled' GROUP BY deal_code").bind(offerId),
  ]), shopPasts(db, [shopId])]);
  const used = Object.fromEntries(uses.results.map((row) => [text(row.deal_code), num(row.n)]));
  const kept = dealsIn(deals.results[0]?.deals, MONEY_MAX);
  const past = pasts.get(shopId);
  return { points: points.results.map(pointOf), rules: rules.results.map(ruleOf), orders: new Map(Object.entries(past?.goods ?? {})), deals: spendSteps(kept), coupons: couponsOf(kept, used) };
}

/** A group buy's name and its shop's, for its page's title; null when there's none the public may see. */
/** A group buy's title and its shop's name, for its page's title: not a draft, and its shop let in. */
export async function offerHead(db: D1Database, offerId: string): Promise<{ title: string; shop: string; store: boolean; demo: boolean; goods: string[]; photo: string | null } | null> {
  const [{ results: [row] }, { results }] = await db.batch<Row>([
    db.prepare("SELECT f.title, f.kind, s.name, s.demo FROM offers f JOIN shops s ON s.id = f.shop_id WHERE f.id = ? AND f.status != 'draft' AND s.status != 'pending'").bind(offerId),
    // (for the card a shared link becomes: the first few goods, each good once whatever its options, and the first picture)
    db.prepare("SELECT name, photo FROM items WHERE offer_id = ? ORDER BY pos LIMIT 40").bind(offerId),
  ]);
  if (!row) return null;
  return { title: text(row.title), shop: text(row.name), store: row.kind === "store", demo: num(row.demo) === 1, goods: [...new Set(results.map((item) => text(item.name)))].slice(0, 7), photo: results.map((item) => item.photo).find((photo): photo is string => typeof photo === "string" && PHOTO_RE.test(photo)) ?? null };
}

// ---------- orders ----------

// The last unpaid step distinguishes a scale correction from an intentional unmark.
// Both are recorded in the same transaction as the mark itself.
const recheck = (code: string) => `(SELECT note FROM order_steps WHERE order_code = ${code} AND kind = 'unpaid' ORDER BY id DESC LIMIT 1) = 'weighed'`;
const ORDER_COLS = `code, offer_id, seq, name, phone, wechat, how, pickup_id, rule_id, address, note, status, paid_at, picked_at, track, goods, fee, final, off, deals, deal_code, pieces, rev, created_at, updated_at, slot_at, slot_end, agreement, gift_id, ref, invited_by, refunded, here_at, here_note, received_at, here_seen_at, sample, gst, pst, tip, gst_rate, pst_rate, present, party, short, if_out, had, had_at, COALESCE(json_extract(agreement, '$.rule.kind') = 'post', EXISTS (SELECT 1 FROM delivery_rules d WHERE d.id = rule_id AND d.kind = 'post')) AS is_post, CASE WHEN paid_at IS NULL THEN ${recheck("code")} END AS recheck`;
const LINE_COLS = "order_code, item_id, name, unit, price, qty, actual, meal, taxed";
/** …read order by order, for many at once: `l`, after the orders they're of, however they come (withLines puts them in their places). */
const LINES_OF = `${LINE_COLS}, pos`.replace(/\w+/g, "l.$&");

const lineOf = (r: Row): OrderLine => ({ itemId: text(r.item_id), name: text(r.name), unit: r.unit as OrderLine["unit"], price: num(r.price), qty: num(r.qty), actual: numOrNull(r.actual), ...(r.meal ? { meal: mealOf(r.meal) } : {}), ...(num(r.taxed ?? 0) ? { taxed: num(r.taxed) } : {}) });
const orderOf = (r: Row, lines: OrderLine[]): Order => ({
  code: text(r.code),
  offerId: text(r.offer_id),
  seq: num(r.seq),
  name: text(r.name),
  phone: text(r.phone),
  wechat: text(r.wechat),
  how: r.how as Order["how"],
  pickupId: textOrNull(r.pickup_id),
  ruleId: textOrNull(r.rule_id),
  address: text(r.address),
  note: text(r.note),
  status: r.status as Order["status"],
  paidAt: numOrNull(r.paid_at),
  ...(r.recheck ? { amountChanged: true } : {}),
  pickedAt: numOrNull(r.picked_at),
  track: text(r.track),
  goods: num(r.goods),
  fee: num(r.fee),
  final: numOrNull(r.final),
  refunded: num(r.refunded ?? 0),
  off: num(r.off ?? 0),
  deals: appliedIn(r.deals),
  dealCode: text(r.deal_code ?? ""),
  pieces: num(r.pieces),
  rev: num(r.rev),
  createdAt: num(r.created_at),
  updatedAt: num(r.updated_at),
  lines,
  slotAt: numOrNull(r.slot_at),
  slotEnd: numOrNull(r.slot_end),
  ...(r.agreement ? JSON.parse(text(r.agreement)) : {}),
  giftId: textOrNull(r.gift_id),
  ref: text(r.ref ?? ""),
  invitedBy: textOrNull(r.invited_by),
  hereAt: numOrNull(r.here_at),
  hereSeen: r.here_seen_at != null,
  receivedAt: numOrNull(r.received_at),
  post: num(r.is_post) === 1,
  ...(num(r.sample ?? 0) === 1 ? { sample: true } : {}),
  ...(r.present ? { to: toIn(r.present) ?? undefined } : {}),
  ...(r.party ? { party: partyIn(r.party) ?? undefined } : {}),
  ...(r.short ? { short: shortIn(r.short) ?? undefined } : {}),
  ...(r.had === null || r.had === undefined ? {} : { had: { cents: num(r.had), at: num(r.had_at) } }),
  ...(r.if_out ? { ifOut: readIfOut(r.if_out) } : {}),
  // (税和小费, T73: only where there are any)
  ...(num(r.gst ?? 0) || num(r.pst ?? 0) || num(r.tip ?? 0) || num(r.gst_rate ?? 0) || num(r.pst_rate ?? 0)
    ? { gst: num(r.gst), pst: num(r.pst), tip: num(r.tip), rates: { gst: num(r.gst_rate), pst: num(r.pst_rate) } }
    : {}),
  hereNote: text(r.here_note ?? ""),
});

function withLines(orders: Row[], lines: Row[]): Order[] {
  const byOrder = new Map<string, OrderLine[]>();
  for (const row of [...lines].sort((a, b) => num(a.pos) - num(b.pos))) {
    const code = text(row.order_code);
    let list = byOrder.get(code);
    if (!list) byOrder.set(code, (list = []));
    list.push(lineOf(row));
  }
  return orders.map((row) => orderOf(row, byOrder.get(text(row.code)) ?? []));
}

/** The lines of these orders. */
const linesOf = async (db: D1Database, codes: readonly string[]): Promise<Row[]> =>
  (await db.prepare(`SELECT ${LINES_OF} FROM json_each(?) c CROSS JOIN order_items l ON l.order_code = c.value`).bind(JSON.stringify(codes)).all<Row>()).results;

/** Every order of a group buy, cancelled ones too, in the order they came. */
export async function ordersOf(db: D1Database, offerId: string): Promise<Order[]> {
  const [orders, lines] = await db.batch<Row>([
    db.prepare(`SELECT ${ORDER_COLS} FROM orders WHERE offer_id = ? ORDER BY seq`).bind(offerId),
    db.prepare(`SELECT ${LINES_OF} FROM orders o CROSS JOIN order_items l ON l.order_code = o.code WHERE o.offer_id = ?`).bind(offerId),
  ]);
  return withLines(orders.results, lines.results);
}

async function oneOrder(db: D1Database, where: string, ...binds: unknown[]): Promise<Order | null> {
  const [orders, lines] = await db.batch<Row>([
    db.prepare(`SELECT ${ORDER_COLS} FROM orders WHERE ${where}`).bind(...binds),
    db.prepare(`SELECT ${LINE_COLS} FROM order_items WHERE order_code IN (SELECT code FROM orders WHERE ${where}) ORDER BY pos`).bind(...binds),
  ]);
  return withLines(orders.results, lines.results)[0] ?? null;
}

export const orderByCode = (db: D1Database, code: string): Promise<Order | null> => oneOrder(db, "code = ?", code);

/**
 * 预约提醒: the orders whose booked time starts within the hour, booked well before it, standing,
 * not handed over and not yet told of it; the soonest first (without their lines: the words need none).
 */
export async function slotsSoon(db: D1Database, now: number, limit: number): Promise<Order[]> {
  const { results } = await db
    .prepare(`SELECT ${ORDER_COLS} FROM orders WHERE slot_at IS NOT NULL AND slot_told IS NULL AND slot_at > ?1 AND slot_at <= ?2 AND status != 'cancelled' AND picked_at IS NULL AND COALESCE(rebooked_at, created_at) <= slot_at - ?3 ORDER BY slot_at, seq LIMIT ?4`)
    .bind(now, now + REMIND_MS, REMIND_BOOKED_MS, limit)
    .all<Row>();
  return results.map((row) => orderOf(row, []));
}

/**
 * 评价提醒: orders in their buyers' hands long enough, not so long ago, with no review and not asked about yet; the longest
 * held first. (A parcel counts from when it came; one that was two months on its way isn't looked for.)
 */
export async function reviewsDue(db: D1Database, now: number, limit: number): Promise<Order[]> {
  const { results } = await db
    .prepare(`SELECT *, CASE WHEN is_post THEN COALESCE(received_at, picked_at + ${POST_GRACE_MS}) ELSE picked_at END AS held_at
      FROM (SELECT ${ORDER_COLS} FROM orders o WHERE o.picked_at IS NOT NULL AND o.review_told IS NULL
        AND o.picked_at <= ?1 AND o.picked_at > ?2 - ${60 * 86_400_000} AND o.status != 'cancelled' AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.order_code = o.code))
      WHERE held_at <= ?1 AND held_at > ?2 ORDER BY held_at LIMIT ?3`)
    .bind(now - REVIEW_ASK_AFTER_MS, now - REVIEW_ASK_WITHIN_MS, limit)
    .all<Row>();
  return results.map((row) => orderOf(row, []));
}

/** 评价提醒: these orders were asked about (or had no phone to ask). */
export async function markReviewsAsked(db: D1Database, codes: readonly string[], now: number): Promise<void> {
  if (!codes.length) return;
  await db.prepare(`UPDATE orders SET review_told = ? WHERE code IN (${codes.map(() => "?").join(", ")})`).bind(now, ...codes).run();
}

/** A visit that's over, whose phones may be asked how it was. */
export interface VisitOver {
  visit: string;
  code: string;
  what: string;
  shop: string;
}
/** 评价提醒 of visits (T100): over as long as an order is held before it's asked about, with a number, no review and not asked about yet; the longest ago first. */
export async function visitsDue(db: D1Database, now: number, limit: number): Promise<VisitOver[]> {
  const due = (prefix: "b:" | "c:", table: "bookings" | "customs", ended: "done_at" | "updated_at") =>
    `SELECT '${prefix}' || v.code AS visit, v.code, v.what, v.${ended} AS over_at, s.name AS shop FROM ${table} v JOIN shops s ON s.id = v.shop_id
       WHERE v.asked_at IS NULL AND v.status = 'done' AND v.phone_key != '' AND v.${ended} <= ?1 AND v.${ended} > ?2 AND s.demo = 0
         AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.visit = '${prefix}' || v.code)`;
  const { results } = await db
    .prepare(`${due("b:", "bookings", "done_at")} UNION ALL ${due("c:", "customs", "updated_at")} ORDER BY over_at LIMIT ?3`)
    .bind(now - REVIEW_ASK_AFTER_MS, now - REVIEW_ASK_WITHIN_MS, limit)
    .all<Row>();
  return results.map((row) => ({ visit: text(row.visit), code: text(row.code), what: text(row.what), shop: text(row.shop) }));
}
/** …and these were asked about (or had no phone to ask). */
export async function markVisitsAsked(db: D1Database, visits: readonly VisitOver[], now: number): Promise<void> {
  const ask = (table: "bookings" | "customs", kind: VisitKind) => {
    const codes = visits.filter((one) => visitKind(one.visit) === kind).map((one) => one.code);
    return codes.length ? [db.prepare(`UPDATE ${table} SET asked_at = ? WHERE code IN (${codes.map(() => "?").join(", ")})`).bind(now, ...codes)] : [];
  };
  const asks = [...ask("bookings", "booking"), ...ask("customs", "custom")];
  if (asks.length) await db.batch(asks);
}

/** 预约提醒: these orders' buyers were told (or had no phone to tell). */
export async function markSlotsTold(db: D1Database, codes: readonly string[], now: number): Promise<void> {
  if (!codes.length) return;
  await db.prepare(`UPDATE orders SET slot_told = ?1 WHERE slot_told IS NULL AND (rebooked_at IS NULL OR rebooked_at < ?1) AND slot_at > ?1 AND slot_at <= ?2 AND code IN (${codes.map(() => "?").join(", ")})`).bind(now, now + REMIND_MS, ...codes).run();
}
/** The order a phone already made with this key, if it did (the same order sent twice). */
export const orderByKey = (db: D1Database, offerId: string, key: string) =>
  db.prepare("SELECT code, client_key FROM orders WHERE offer_id = ? AND substr(client_key, 1, instr(client_key || ':', ':') - 1) = ?")
    .bind(offerId, key)
    .first<{ code: string; client_key: string }>();

/** The public list: the orders that stand, in the order they came. (One the shop wrote down itself, 记一单, has no name in it: whoever orders is told theirs is shown, and they weren't.) */
export async function rosterOf(db: D1Database, offerId: string): Promise<RosterEntry[]> {
  const rows = await db.prepare(`SELECT seq, CASE WHEN source = '${WRITTEN}' THEN '' ELSE name END AS name, pieces FROM orders WHERE offer_id = ? AND status != 'cancelled' ORDER BY seq DESC LIMIT ?`).bind(offerId, ROSTER_SHOWN).all<Row>();
  return rows.results.map((r) => ({ seq: num(r.seq), name: text(r.name), pieces: num(r.pieces) })).reverse();
}

/** …and how many there are, without reading them (offer_tally, 0077_tallies.sql). */
export const ordersIn = async (db: D1Database, offerId: string): Promise<number> => num((await db.prepare("SELECT orders FROM offer_tally WHERE offer_id = ?").bind(offerId).first<Row>())?.orders);

// Keep the preflight and the conditional writes on exactly the same set of orders.
const standing = (limits: OrderLimits) => limits.outstandingOnly ? " AND o.picked_at IS NULL" : "";
/** (送礼物, T158: one somebody took by its link isn't one more of its giver's own) */
const OWN_ORDER = "COALESCE(json_extract(o.present, '$.took'), 0) = 0";
const inPeriod = (from: string, until: string) => `(${from} IS NULL OR (o.created_at >= ${from} AND o.created_at < ${until}))`;

/** Orders that are posted need no time: they count on the day they were placed. (One the shop wrote down without a time counts for no day: nobody said which.) */
const POSTED = (offer: string): string => `o.slot_at IS NULL AND o.rule_id IN (SELECT id FROM delivery_rules WHERE offer_id = ${offer} AND kind = 'post')`;
/**
 * 每天最多做几份 (T156, src/engine/days.ts): how much of each good there's only so much of a day the orders that stand hold (one
 * aside: `except`), by the day they're for, from today on.
 */
const heldRows = (db: D1Database, offerId: string, now: number, except = ""): D1PreparedStatement => {
  const of = (at: string, within: string) => `SELECT oi.item_id, ${at} AS at, SUM(oi.qty) AS qty FROM orders o JOIN order_items oi ON oi.order_code = o.code WHERE o.offer_id = ?1 AND ${within} AND o.status != 'cancelled' AND o.code != ?2 GROUP BY oi.item_id, ${at}`;
  return db
    .prepare(`SELECT h.item_id, h.at, h.qty FROM (${of("o.slot_at", "o.slot_at >= ?3")} UNION ALL ${of("o.created_at", `${POSTED("?1")} AND o.created_at >= ?3`)}) h JOIN items i ON i.id = h.item_id WHERE i.daily IS NOT NULL AND i.stock IS NULL`)
    .bind(offerId, except, vancouverTime(vancouverDay(now), 0));
};
const heldIn = (rows: readonly Row[]): Map<string, Map<string, number>> => {
  const held = new Map<string, Map<string, number>>();
  for (const row of rows) {
    const days = held.get(text(row.item_id)) ?? new Map<string, number>();
    const day = vancouverDay(num(row.at));
    held.set(text(row.item_id), days.set(day, (days.get(day) ?? 0) + num(row.qty)));
  }
  return held;
};
/** …for a page: none asked for where the list has no such good (`any`). */
export async function heldFor(db: D1Database, offerId: string, any: boolean, now: number): Promise<Map<string, Map<string, number>>> {
  return any ? heldIn((await heldRows(db, offerId, now).all<Row>()).results) : new Map();
}

/** Counts for this phone, excluding the order being edited. Coupons and slots span all days. `daily`: some of its goods there's only so much of a day. */
export async function before(db: D1Database, offerId: string, limits: OrderLimits, phoneKey: string | null, except: string | null, dealCode: string | null = null, stampProof: string | null = null, gift: { id: string; now: number } | null = null, daily = false, now = Date.now()): Promise<{ had: Before; ever: number; stamp: StampGuard | null }> {
  const [count, items, last, code, slots, card, sent, held] = await db.batch<Row>([
    db.prepare(`SELECT COUNT(*) AS n FROM orders o WHERE offer_id = ?1 AND phone_key = ?2 AND status != 'cancelled' AND code != ?3 AND ${OWN_ORDER} ${standing(limits)}`).bind(offerId, phoneKey ?? "", except ?? ""),
    db
      .prepare(
        `SELECT oi.item_id, SUM(oi.qty) AS qty FROM order_items oi JOIN orders o ON o.code = oi.order_code WHERE o.offer_id = ?1 AND o.phone_key = ?2 AND o.status != 'cancelled' AND o.code != ?3 AND ${inPeriod("?4", "?5")} GROUP BY oi.item_id`,
      )
      .bind(offerId, phoneKey ?? "", except ?? "", limits.day?.from ?? null, limits.day?.until ?? null),
    db.prepare("SELECT COALESCE(MAX(seq), 0) AS ever FROM orders WHERE offer_id = ?").bind(offerId),
    // (the code being typed: the orders that stand with it, and this number's among them; "none" is said twice, so the index of those with one will do)
    db
      .prepare("SELECT COUNT(*) AS n, COALESCE(SUM(phone_key = ?2), 0) AS mine FROM orders WHERE offer_id = ?1 AND deal_code = ?4 AND deal_code != '' AND status != 'cancelled' AND code != ?3")
      .bind(offerId, phoneKey ?? "", except ?? "", dealCode ?? ""),
    // (预约时间: how many orders that stand each time to come has, excluding the order being changed)
    db.prepare("SELECT slot_at, COUNT(*) AS n FROM orders WHERE offer_id = ?1 AND slot_at > (unixepoch('now') - 86400) * 1000 AND status != 'cancelled' AND code != ?2 GROUP BY slot_at").bind(offerId, except ?? ""),
    // (集点卡, when its code is being used: the shop's card, this number's orders that count and the coupons it has used, the order being changed aside;
    // only for a phone that holds an order of this number at the shop, by its code: knowing someone's number isn't enough to spend their coupon)
    db
      .prepare(
        `SELECT s.stamps AS terms, s.stamps_since AS since, ${STAMPS_OF("s.id", "?2", "?4")}, ${STAMPS_USED("s.id", "?2", "?4", "?3")} FROM offers f JOIN shops s ON s.id = f.shop_id
         WHERE f.id = ?1 AND s.stamps != '' AND ?5 = ?4 AND EXISTS (SELECT 1 FROM orders p JOIN offers q ON q.id = p.offer_id WHERE p.code = ?6 AND p.phone_key = ?2 AND q.shop_id = s.id)`,
      )
      .bind(offerId, phoneKey ?? "", except ?? "", STAMP_CODE, dealCode ?? "", stampProof ?? ""),
    // (店铺券, when its code is being used: the coupon the shop sent this number, not run out, on no other order that stands; for the same kind of phone)
    db
      .prepare(
        `SELECT g.off, g.min FROM gifts g JOIN offers f ON f.shop_id = g.shop_id
         WHERE f.id = ?1 AND g.id = ?3 AND g.phone_key = ?2 AND g.until > ?4 AND ?5 = ?6
           AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.gift_id = g.id AND o.status != 'cancelled' AND o.code != ?7)
           AND EXISTS (SELECT 1 FROM orders p JOIN offers q ON q.id = p.offer_id WHERE p.code = ?8 AND p.phone_key = ?2 AND q.shop_id = g.shop_id)`,
      )
      .bind(offerId, phoneKey ?? "", gift?.id ?? "", gift?.now ?? 0, dealCode ?? "", GIFT_CODE, except ?? "", stampProof ?? ""),
    ...(daily ? [heldRows(db, offerId, now, except ?? "")] : []),
  ]);
  const had: Before = { orders: num(count.results[0]?.n), items: new Map(items.results.map((r) => [text(r.item_id), num(r.qty)])) };
  if (dealCode) had.code = { used: num(code.results[0]?.n), mine: num(code.results[0]?.mine) };
  had.slots = new Map(slots.results.map((r) => [num(r.slot_at), num(r.n)]));
  if (held) had.held = heldIn(held.results);
  const terms = stampTermsIn(card.results[0]?.terms);
  let stamp: StampGuard | null = null;
  if (terms && phoneKey) {
    const stamps = num(card.results[0]?.stamps);
    if (stampState(terms, stamps, num(card.results[0]?.used)).rewards > 0) had.stamp = terms;
    stamp = { since: num(card.results[0]?.since), earned: Math.floor(stamps / terms.need) };
  }
  const given = sent.results[0];
  if (given && phoneKey) had.gift = { off: num(given.off), min: num(given.min) };
  return { had, ever: num(last.results[0]?.ever), stamp };
}

/** 集点卡: what keeps a card's coupons to what was earned as an order goes in (two orders at once can't both have the last). */
export interface StampGuard {
  since: number;
  earned: number;
}
/** A number's orders at a shop that count toward its card: in their hands, from the day the card started, and from the goods it asks of an order (its `each`: what the goods came to, less deals and what was given back, delivery aside). (`shop`, `key`, `stamp`: where the statement binds them; the shop's row is `s`.) */
const STAMPS_OF = (shop: string, key: string, _stamp: string) =>
  `(SELECT COUNT(*) FROM offers g JOIN orders o ON o.offer_id = g.id WHERE g.shop_id = ${shop} AND o.phone_key = ${key} AND o.status != 'cancelled' AND o.picked_at IS NOT NULL AND o.created_at >= s.stamps_since
      AND MAX(0, COALESCE(o.final, o.goods + o.fee) - o.fee - o.off - o.refunded) >= COALESCE(json_extract(s.stamps, '$.each'), 0)) AS stamps`;
/** …and its coupons used, on orders that stand (one aside: `except`). */
const STAMPS_USED = (shop: string, key: string, stamp: string, except = "''") =>
  `(SELECT COUNT(*) FROM offers g JOIN orders o ON o.offer_id = g.id WHERE g.shop_id = ${shop} AND o.phone_key = ${key} AND o.status != 'cancelled' AND o.deal_code = ${stamp} AND o.code != ${except} AND o.created_at >= s.stamps_since) AS used`;

/**
 * 集点卡 on 我的: for each shop a phone's orders are at and the number they were placed with, the
 * shop's card (where it has one, and is open) and where that number stands on it.
 */
export async function stampsOf(db: D1Database, held: readonly { slug: string; phoneKey: string }[]): Promise<{ slug: string; name: string; phoneKey: string; terms: StampTerms; state: StampState }[]> {
  if (!held.length) return [];
  const read = await db.batch<Row>(
    held.map(({ slug, phoneKey }) =>
      db.prepare(`SELECT s.slug, s.name, s.stamps AS terms, ${STAMPS_OF("s.id", "?2", "?3")}, ${STAMPS_USED("s.id", "?2", "?3")} FROM shops s WHERE s.slug = ?1 AND s.stamps != '' AND s.status = 'live'`).bind(slug, phoneKey, STAMP_CODE),
    ),
  );
  return read.flatMap((result, at) => {
    const row = result.results[0];
    const terms = row && stampTermsIn(row.terms);
    return row && terms ? [{ slug: text(row.slug), name: text(row.name), phoneKey: held[at].phoneKey, terms, state: stampState(terms, num(row.stamps), num(row.used)) }] : [];
  });
}

// ---------- 商家发券 (src/engine/gifts.ts) ----------

/** A shop's buyers by number (with an order that stands, the latest last order first), as who a sending reaches: `all`, `again` (two orders or more) or `recent`. (A coupon goes to a phone that holds an order there, and is for goods: whoever only booked, or only had something made, isn't one.) */
const BUYERS_OF = `SELECT o.phone_key, COUNT(*) AS n, MAX(o.created_at) AS last FROM offers f JOIN orders o ON o.offer_id = f.id WHERE f.shop_id = ?1 AND o.status != 'cancelled' AND o.phone_key != '' GROUP BY o.phone_key`;

/**
 * What a shop's customers have had there, a row each, by their number: orders that stand; since T101 times booked that
 * stand too ("visit" once they've come, "coming" till then), and what was asked for to order and not called off ("made"
 * once they've said yes to its price, "asked" till then). `?1`: the shop.
 */
const HAD_OF = `SELECT o.phone_key, o.name, o.phone, o.wechat, 'order' AS had, o.created_at AS at, MAX(0, COALESCE(o.final, o.goods + o.fee) - o.off - o.refunded) AS paid
    FROM offers f JOIN orders o ON o.offer_id = f.id WHERE f.shop_id = ?1 AND o.status != 'cancelled' AND o.phone_key != ''
  UNION ALL SELECT phone_key, name, phone, '', CASE WHEN status IN ('here', 'done') THEN 'visit' ELSE 'coming' END, CASE WHEN status IN ('here', 'done') THEN COALESCE(here_at, at) ELSE created_at END, COALESCE(amount, 0)
    FROM bookings WHERE shop_id = ?1 AND status IN ('new', 'confirmed', 'here', 'done') AND phone_key != ''
  UNION ALL SELECT phone_key, name, phone, '', CASE WHEN agreed_at IS NULL THEN 'asked' ELSE 'made' END, created_at, CASE WHEN agreed_at IS NULL THEN 0 ELSE COALESCE(price, 0) END
    FROM customs WHERE shop_id = ?1 AND status NOT IN ('declined', 'cancelled') AND phone_key != ''`;

/** 收款对账: a shop's orders since `since`, the newest first, `limit` at most, as matching a payment needs them. */
export async function payOrdersOf(db: D1Database, shopId: string, since: number, limit: number): Promise<PayOrder[]> {
  const { results } = await db
    .prepare(
      `SELECT o.code, o.offer_id, f.kind, f.title, o.seq, o.name, o.status, o.paid_at, o.rev, o.final, o.had,
              CASE WHEN o.paid_at IS NULL THEN ${recheck("o.code")} END AS recheck, MAX(0, MAX(0, COALESCE(o.final, o.goods + o.fee) - o.off) + o.gst + o.pst + o.tip - o.refunded) AS due, o.created_at,
              (SELECT said_paid_at FROM order_talks t WHERE o.paid_at IS NULL AND t.code = o.code) AS claimed
       FROM offers f JOIN orders o ON o.offer_id = f.id WHERE f.shop_id = ? AND o.created_at >= ? ORDER BY o.created_at DESC, o.seq DESC LIMIT ?`,
    )
    .bind(shopId, since, limit)
    .all<Row>();
  return results.map((r) => ({
    code: text(r.code),
    offerId: text(r.offer_id),
    title: r.kind === "store" ? "" : text(r.title),
    seq: num(r.seq),
    name: text(r.name),
    due: num(r.due),
    rev: num(r.rev),
    unweighed: r.final === null,
    amountChanged: Boolean(r.recheck),
    state: r.status === "cancelled" ? "cancelled" : r.paid_at === null ? "unpaid" : "paid",
    createdAt: num(r.created_at),
    ...(num(r.claimed) && { claimed: num(r.claimed) }),
    ...(r.had === null ? {} : { had: num(r.had) }),
  }));
}

/**
 * 商家后台 · 订单 (T81, src/engine/desk.ts): a shop's orders since `since`, from all its group buys, the
 * newest first, `limit` at most (`more`: there are more); which have a problem not settled; and where
 * the ones from before a place was kept with its order go, as their group buy has it now.
 */
export async function deskOrdersOf(db: D1Database, shopId: string, since: number, limit: number): Promise<{ orders: Order[]; more: boolean; offers: { id: string; kind: OfferKind; title: string; roster: Roster }[]; issues: Set<string>; said: Map<string, Said>; claimed: Map<string, number>; places: Map<string, { name: string; hours: string; kind?: RuleKind }> }> {
  // (each group buy's newest first, as its index has them, so a store with years of orders reads no more than a page of them)
  const newest = "SELECT o.code FROM offers f CROSS JOIN orders o ON o.code IN (SELECT code FROM orders WHERE offer_id = f.id AND created_at >= ?2 ORDER BY created_at DESC LIMIT ?3) WHERE f.shop_id = ?1";
  const [orders, offers, issues, said] = await db.batch<Row>([
    // (订单留言, T144: and any whose buyer wrote and waits, however old)
    // (我付好了, T150: when the buyer of one that isn't paid said it is)
    db.prepare(`SELECT ${ORDER_COLS}, (SELECT said_paid_at FROM order_talks t WHERE orders.paid_at IS NULL AND t.code = orders.code) AS claimed FROM orders WHERE code IN (${newest} UNION SELECT code FROM order_talks WHERE shop_id = ?1 AND buyer_at > shop_seen) ORDER BY created_at DESC, seq DESC LIMIT ?3`).bind(shopId, since, limit + 1),
    db.prepare("SELECT id, kind, title, roster FROM offers WHERE shop_id = ?").bind(shopId),
    db.prepare("SELECT i.order_code FROM issues i JOIN offers f ON f.id = i.offer_id WHERE f.shop_id = ? AND i.closed_at IS NULL").bind(shopId),
    db.prepare(FRESH_TALKS).bind(shopId),
  ]);
  const lines = orders.results.length ? await linesOf(db, orders.results.map((row) => text(row.code))) : [];
  const got = withLines(orders.results, lines);
  const places = new Map<string, { name: string; hours: string; kind?: RuleKind }>();
  if (got.some((order: BookedOrder) => !order.point && !order.rule)) {
    const [points, rules] = await db.batch<Row>([
      db.prepare("SELECT p.id, p.name, p.hours FROM pickup_points p JOIN offers f ON f.id = p.offer_id WHERE f.shop_id = ?").bind(shopId),
      db.prepare("SELECT d.id, d.label AS name, d.hours, d.kind FROM delivery_rules d JOIN offers f ON f.id = d.offer_id WHERE f.shop_id = ?").bind(shopId),
    ]);
    for (const row of [...points.results, ...rules.results]) places.set(text(row.id), { name: text(row.name), hours: text(row.hours), ...(row.kind ? { kind: row.kind as RuleKind } : {}) });
  }
  return {
    orders: got.slice(0, limit),
    more: got.length > limit,
    offers: offers.results.map((row) => ({ id: text(row.id), kind: row.kind === "store" ? "store" : "group", title: text(row.title), roster: row.roster as Roster })),
    issues: new Set(issues.results.map((row) => text(row.order_code))),
    said: freshIn(said.results),
    claimed: new Map(orders.results.flatMap((row) => (num(row.claimed) ? [[text(row.code), num(row.claimed)] as const] : []))),
    places,
  };
}

/**
 * 送货路线 (T115): what a shop is still to bring to people's doors (agreed, not mailed, not there yet), and these of its
 * orders whatever became of them; the earliest first. With each group buy's name and whether its goods are in; and where the
 * shop has things picked up, as it wrote it, its own goods' first: where a round is likely to start.
 */
export async function toBring(db: D1Database, shopId: string, also: readonly string[], since: number, limit: number): Promise<{ orders: Order[]; offers: Map<string, { title: string; here: boolean }>; from: { name: string; address: string }[]; fresh: number }> {
  const codes = `SELECT o.code FROM offers f JOIN orders o ON o.offer_id = f.id AND o.how = 'delivery' AND o.status = 'confirmed' AND o.picked_at IS NULL LEFT JOIN delivery_rules d ON d.id = o.rule_id
    WHERE f.shop_id = ?1 AND COALESCE(json_extract(o.agreement, '$.rule.kind'), d.kind, 'area') != 'post'`;
  const [orders, offers, points, fresh] = await db.batch<Row>([
    db.prepare(`SELECT ${ORDER_COLS} FROM orders WHERE code IN (${codes} UNION SELECT value FROM json_each(?2)) ORDER BY COALESCE(slot_at, created_at), created_at LIMIT ?3`).bind(shopId, JSON.stringify(also), limit),
    db.prepare("SELECT id, kind, title, arrived_at FROM offers WHERE shop_id = ?").bind(shopId),
    db.prepare("SELECT p.name, p.address, p.door FROM pickup_points p JOIN offers f ON f.id = p.offer_id WHERE f.shop_id = ? ORDER BY f.kind = 'store' DESC, f.created_at DESC, p.pos LIMIT 20").bind(shopId),
    // (those of the last weeks nobody has said yes to: the page leads to them)
    db.prepare("SELECT COUNT(*) AS n FROM offers f JOIN orders o ON o.offer_id = f.id AND o.created_at >= ?2 LEFT JOIN delivery_rules d ON d.id = o.rule_id WHERE f.shop_id = ?1 AND o.how = 'delivery' AND o.status = 'new' AND COALESCE(d.kind, 'area') != 'post'").bind(shopId, since),
  ]);
  return {
    orders: withLines(orders.results, orders.results.length ? await linesOf(db, orders.results.map((row) => text(row.code))) : []),
    offers: new Map(offers.results.map((row) => [text(row.id), { title: row.kind === "store" ? "" : text(row.title), here: row.kind === "store" || typeof row.arrived_at === "number" }])),
    from: points.results.flatMap((row) => [text(row.door), text(row.address), text(row.name)].filter(Boolean).map((address) => ({ name: text(row.name), address }))),
    fresh: num(fresh.results[0]?.n),
  };
}

/** …how many of its orders that is. */
export async function ordersBring(db: D1Database, shopId: string): Promise<number> {
  return num(
    (
      await db
        .prepare(
          `SELECT COUNT(*) AS n FROM offers f CROSS JOIN orders o INDEXED BY orders_to_bring ON o.offer_id = f.id AND o.how = 'delivery' AND o.status = 'confirmed' AND o.picked_at IS NULL LEFT JOIN delivery_rules d ON d.id = o.rule_id
           WHERE f.shop_id = ? AND COALESCE(json_extract(o.agreement, '$.rule.kind'), d.kind, 'area') != 'post'`,
        )
        .bind(shopId)
        .first<Row>()
    )?.n,
  );
}

/** 销售报表: a shop's orders since `since` added up a Vancouver day (UTC-7) and a way of getting them at a time, as src/engine/report.ts takes them. */
export async function reportDaysOf(db: D1Database, shopId: string, since: number): Promise<ReportDay[]> {
  const due = "MAX(0, COALESCE(o.final, o.goods + o.fee) - o.off - o.refunded)";
  const standing = "o.status != 'cancelled'";
  // (all of it given back, the taxes and the tip went with it; of a part, nobody can say how much was tax)
  const kept = `${standing} AND o.refunded < MAX(0, COALESCE(o.final, o.goods + o.fee) - o.off) + o.gst + o.pst + o.tip`;
  const { results } = await db
    .prepare(
      `SELECT date((o.created_at - 25200000) / 1000, 'unixepoch') AS day, o.how,
              SUM(CASE WHEN ${standing} THEN 1 ELSE 0 END) AS orders, SUM(CASE WHEN ${standing} THEN ${due} ELSE 0 END) AS sales,
              SUM(CASE WHEN ${standing} AND o.paid_at IS NOT NULL THEN ${due} ELSE 0 END) AS paid, SUM(CASE WHEN ${standing} THEN o.off ELSE 0 END) AS off,
              SUM(CASE WHEN ${standing} THEN o.refunded ELSE 0 END) AS refunded, SUM(CASE WHEN ${standing} THEN o.fee ELSE 0 END) AS fee,
              SUM(CASE WHEN ${standing} THEN 0 ELSE 1 END) AS cancelled,
              SUM(CASE WHEN ${kept} THEN o.gst ELSE 0 END) AS gst, SUM(CASE WHEN ${kept} THEN o.pst ELSE 0 END) AS pst, SUM(CASE WHEN ${kept} THEN o.tip ELSE 0 END) AS tip
       FROM offers f JOIN orders o ON o.offer_id = f.id WHERE f.shop_id = ? AND o.created_at >= ? GROUP BY day, o.how`,
    )
    .bind(shopId, since)
    .all<Row>();
  return results.map((r) => ({ day: text(r.day), how: r.how === "delivery" ? "delivery" : "pickup", orders: num(r.orders), sales: num(r.sales), paid: num(r.paid), off: num(r.off), refunded: num(r.refunded), fee: num(r.fee), cancelled: num(r.cancelled), ...(num(r.gst) || num(r.pst) || num(r.tip) ? { taxes: { gst: num(r.gst), pst: num(r.pst), tip: num(r.tip) } } : {}) }));
}

const notRefunded = "(o.refunded=0 OR o.refunded < COALESCE(o.final,o.goods+o.fee)-o.off)";
const localOrder = "(o.how='pickup' OR r.kind='area')";
const handedCount = `COUNT(*) FILTER (WHERE o.picked_at IS NOT NULL AND ${localOrder} AND ${notRefunded}) AS handed`;

/** 订单从哪来: a shop's orders that stand since `since` by where they came in from (none: from before it was kept), the most first; what they came to as 销售报表 counts it. */
export async function reportSourcesOf(db: D1Database, shopId: string, since: number): Promise<ReportSource[]> {
  const { results } = await db
    .prepare(
      `SELECT o.source, ${handedCount}, COUNT(*) AS orders, SUM(MAX(0, COALESCE(o.final, o.goods + o.fee) - o.off - o.refunded)) AS sales
       FROM offers f JOIN orders o ON o.offer_id = f.id
       LEFT JOIN delivery_rules r ON r.id=o.rule_id
       WHERE f.shop_id = ? AND o.created_at >= ? AND o.status != 'cancelled' GROUP BY o.source ORDER BY orders DESC, sales DESC`,
    )
    .bind(shopId, since)
    .all<Row>();
  return results.map((r) => ({ source: keptSource(r.source), handed: num(r.handed), orders: num(r.orders), sales: num(r.sales) }));
}

/** 销售报表: the lines of a shop's (?1) orders that stand since then (?2), each with what it came to and what a price unit of it cost when it was ordered (T151; null: not said). */
const LINES_SOLD = `SELECT date((o.created_at - 25200000) / 1000, 'unixepoch') AS day, o.code, o.offer_id, l.name, l.unit, COALESCE(l.actual, l.qty) AS q,
    CAST(ROUND(l.price * COALESCE(l.actual, l.qty) / 1000.0) AS INTEGER) AS amount, ${COST_THEN} AS each
  FROM offers f JOIN orders o ON o.offer_id = f.id JOIN order_items l ON l.order_code = o.code WHERE f.shop_id = ?1 AND o.created_at >= ?2 AND o.status != 'cancelled'`;
const SPENT = "SUM(CASE WHEN each IS NULL THEN 0 ELSE amount END) AS sold, SUM(CAST(ROUND(COALESCE(each, 0) * q / 1000.0) AS INTEGER)) AS cost";

/** …the goods in them, each name and unit once: how much (what the scale said where weighed), in how many orders, and what it came to before deals; the most money first. And 赚了多少: how many goods have no cost said (`lacks`), and the list with the most of those. */
export async function reportGoodsOf(db: D1Database, shopId: string, since: number, limit: number): Promise<{ goods: ReportGood[]; lacks: number; lackIn?: string }> {
  const [sold, lists] = await db.batch<Row>([
    db
      .prepare(`SELECT name, unit, SUM(q) AS qty, COUNT(DISTINCT code) AS orders, SUM(amount) AS amount, COUNT(each) AS known, ${SPENT}, SUM(COUNT(each) < COUNT(*)) OVER () AS lacks FROM (${LINES_SOLD}) GROUP BY name, unit ORDER BY amount DESC, name LIMIT ?3`)
      .bind(shopId, since, limit),
    db
      .prepare(
        `SELECT f.id FROM offers f JOIN items i ON i.offer_id = f.id WHERE f.shop_id = ?1 AND NOT EXISTS (SELECT 1 FROM item_costs c WHERE c.item_id = i.id)
           AND EXISTS (SELECT 1 FROM order_items l JOIN orders o ON o.code = l.order_code WHERE l.item_id = i.id AND o.created_at >= ?2 AND o.status != 'cancelled')
         GROUP BY f.id ORDER BY COUNT(*) DESC, f.created_at DESC LIMIT 1`,
      )
      .bind(shopId, since),
  ]);
  return {
    goods: sold.results.map((r) => ({ name: text(r.name), unit: r.unit as Unit, qty: num(r.qty), orders: num(r.orders), amount: num(r.amount), ...(num(r.known) && { known: { sold: num(r.sold), cost: num(r.cost) } }) })),
    lacks: num(sold.results[0]?.lacks),
    ...(lists.results[0] && { lackIn: text(lists.results[0].id) }),
  };
}
/** …and a day at a time (T151): nothing at all until the shop has said what something costs. */
export async function reportCostsOf(db: D1Database, shopId: string, since: number): Promise<ReportCost[]> {
  const { results } = await db
    .prepare(`SELECT day, ${SPENT}, SUM(CASE WHEN each IS NULL THEN amount ELSE 0 END) AS lack FROM (${LINES_SOLD} AND EXISTS (SELECT 1 FROM item_costs WHERE shop_id = ?1)) GROUP BY day`)
    .bind(shopId, since)
    .all<Row>();
  return results.map((r) => ({ day: text(r.day), sold: num(r.sold), cost: num(r.cost), lackSold: num(r.lack) }));
}

/**
 * 顾客名单: a shop's customers, one for each number that has had something there (HAD_OF) or is on its way, the latest first
 * (`limit` at most): the name they last gave, their number and the latest WeChat; how many orders, visits and things made
 * for them, and what those came to (less what deals took off; weighed goods as weighed, else as ordered); their first and
 * latest; how many orders their links brought (拼单); and the shop's coupons they hold, good and unused. And how many
 * customers there are, and how many came back.
 */
export async function customersOf(db: D1Database, shopId: string, now: number, limit: number): Promise<{ customers: Customer[]; total: number; again: number; tags: { tag: string; n: number }[] }> {
  // (what they gave last: the time in front, all of one length, so the latest is the greatest)
  const latest = (what: "name" | "phone" | "wechat") => `substr(MAX(CASE ${what} WHEN '' THEN '' ELSE printf('%015d', at) || ${what} END), 16) AS ${what}`;
  const [rows, brought, held, kept] = await db.batch<Row>([
    db
      .prepare(
        `SELECT phone_key AS k, ${latest("name")}, ${latest("phone")}, ${latest("wechat")},
           SUM(had = 'order') AS orders, SUM(had = 'visit') AS visits, SUM(had = 'made') AS made, SUM(had = 'coming') AS coming, SUM(paid) AS spent, MIN(at) AS first, MAX(at) AS last,
           COUNT(*) OVER () AS total, SUM(SUM(had IN ('order', 'visit', 'made')) >= 2) OVER () AS again
         FROM (${HAD_OF}) GROUP BY phone_key ORDER BY last DESC LIMIT ?2`,
      )
      .bind(shopId, limit),
    db.prepare("SELECT inv.phone_key AS k, COUNT(*) AS n FROM offers f CROSS JOIN orders o INDEXED BY orders_brought ON o.offer_id = f.id JOIN orders inv ON inv.code = o.invited_by WHERE f.shop_id = ? AND o.invited_by IS NOT NULL AND o.status != 'cancelled' GROUP BY inv.phone_key").bind(shopId),
    db.prepare("SELECT g.phone_key AS k, COUNT(*) AS n FROM gifts g WHERE g.shop_id = ? AND g.until > ? AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.gift_id = g.id AND o.status != 'cancelled') GROUP BY g.phone_key").bind(shopId, now),
    db.prepare("SELECT phone_key AS k, note, tags FROM customer_notes WHERE shop_id = ?").bind(shopId),
  ]);
  const notes = new Map(kept.results.map((r): [string, CustomerNote] => [text(r.k), { note: text(r.note), tags: tagsIn(r.tags) }]));
  const by = (result: D1Result<Row>) => new Map(result.results.map((r) => [text(r.k), num(r.n)]));
  const [friends, coupons] = [by(brought), by(held)];
  return {
    customers: rows.results.map((r) => ({ key: text(r.k), name: text(r.name), phone: text(r.phone), wechat: text(r.wechat), orders: num(r.orders), visits: num(r.visits), made: num(r.made), coming: num(r.coming) > 0, spent: num(r.spent), first: num(r.first), last: num(r.last), brought: friends.get(text(r.k)) ?? 0, coupons: coupons.get(text(r.k)) ?? 0, note: notes.get(text(r.k))?.note ?? "", tags: notes.get(text(r.k))?.tags ?? [] })),
    total: num(rows.results[0]?.total),
    again: num(rows.results[0]?.again),
    tags: tagsInUse([...notes.values()]),
  };
}

/** 顾客备注和标签: a number is a shop's customer when it has an order there, standing or not; has booked, come, or didn't; or had something made. */
export async function isCustomer(db: D1Database, shopId: string, key: string): Promise<boolean> {
  return (
    (await db
      .prepare(
        `SELECT 1 FROM offers f JOIN orders o ON o.offer_id = f.id WHERE f.shop_id = ?1 AND o.phone_key = ?2
         UNION ALL SELECT 1 FROM bookings WHERE shop_id = ?1 AND phone_key = ?2 UNION ALL SELECT 1 FROM customs WHERE shop_id = ?1 AND phone_key = ?2 LIMIT 1`,
      )
      .bind(shopId, key)
      .first()) !== null
  );
}

/** 顾客备注和标签: the shop's word about these numbers, those it has one about. */
export async function notesAbout(db: D1Database, shopId: string, keys: readonly string[]): Promise<Record<string, CustomerNote>> {
  const some = [...new Set(keys)].filter(Boolean);
  if (!some.length) return {};
  const { results } = await db.prepare("SELECT phone_key AS k, note, tags FROM customer_notes WHERE shop_id = ? AND phone_key IN (SELECT value FROM json_each(?))").bind(shopId, JSON.stringify(some)).all<Row>();
  return Object.fromEntries(results.map((r) => [text(r.k), { note: text(r.note), tags: tagsIn(r.tags) }]));
}

/** 顾客备注和标签: a customer's note and tags kept (nothing kept for none). */
export async function setCustomerNote(db: D1Database, shopId: string, key: string, note: CustomerNote, now: number): Promise<void> {
  if (!note.note && !note.tags.length) {
    await db.prepare("DELETE FROM customer_notes WHERE shop_id = ? AND phone_key = ?").bind(shopId, key).run();
    return;
  }
  await db
    .prepare("INSERT INTO customer_notes (shop_id, phone_key, note, tags, updated_at) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (shop_id, phone_key) DO UPDATE SET note = ?3, tags = ?4, updated_at = ?5")
    .bind(shopId, key, note.note, JSON.stringify(note.tags), now)
    .run();
}

// ---------- 订单有问题 (src/engine/issue.ts) ----------

const issueOf = (row: Row): Issue => ({
  kind: ISSUE_KINDS.find((kind) => kind === row.kind) ?? "other",
  items: listIn(row.items, 200),
  words: text(row.words),
  photos: listIn(row.photos, ISSUE_PHOTOS_MAX, (id) => PHOTO_RE.test(id)),
  at: num(row.created_at),
  reply: text(row.reply),
  refund: numOrNull(row.refund),
  repliedAt: numOrNull(row.replied_at),
  closed: row.closed_at !== null && row.closed_at !== undefined,
});

/** A buyer's problem with their order, kept: false when the order has one already. */
export async function addIssue(db: D1Database, order: Order, shopId: string, issue: NewIssue, now: number): Promise<boolean> {
  const done = await db
    .prepare("INSERT INTO issues (order_code, shop_id, offer_id, kind, items, words, photos, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (order_code) DO NOTHING")
    .bind(order.code, shopId, order.offerId, issue.kind, JSON.stringify(issue.items), issue.words, JSON.stringify(issue.photos), now)
    .run();
  return done.meta.changes > 0;
}

export async function noteIssuePhoto(db: D1Database, code: string, id: string, now: number): Promise<void> {
  await db.prepare("INSERT INTO issue_uploads (order_code, photo_id, created_at) VALUES (?, ?, ?)").bind(code, id, now).run();
}

export async function sentForIssue(db: D1Database, code: string, ids: readonly string[]): Promise<boolean> {
  if (!ids.length) return true;
  const count = await db.prepare(`SELECT COUNT(*) AS n FROM issue_uploads WHERE order_code = ? AND photo_id IN (${ids.map(() => "?").join(", ")})`)
    .bind(code, ...ids).first<number>("n");
  return count === ids.length;
}

/** An order's problem with what its shop answered, or null when it has none. */
export async function orderIssue(db: D1Database, code: string): Promise<Issue | null> {
  const row = await db.prepare("SELECT * FROM issues WHERE order_code = ?").bind(code).first<Row>();
  return row ? issueOf(row) : null;
}

/** The problems raised about a group buy's orders, by order code. */
export async function issuesOfOffer(db: D1Database, offerId: string): Promise<Record<string, Issue>> {
  const { results } = await db.prepare("SELECT * FROM issues WHERE offer_id = ?").bind(offerId).all<Row>();
  return Object.fromEntries(results.map((row) => [text(row.order_code), issueOf(row)]));
}

/** The shop's answer to an order's problem, as it stands now: its words, what it gave back, settled or not (when it first was). */
export async function answerIssue(db: D1Database, order: Order, answer: IssueAnswer, now: number): Promise<boolean> {
  // Protect both halves of the refund against a concurrent weigh, answer or payment.
  const done = await db.batch([
    db.prepare(`UPDATE issues SET reply = ?3, refund = ?4, replied_at = ?5,
      closed_at = CASE WHEN ?6 = 0 THEN NULL ELSE COALESCE(closed_at, ?5) END
      WHERE order_code = ?1 AND ${AS_READ}`).bind(order.code, order.rev, answer.reply, answer.refund, now, answer.closed ? 1 : 0),
    db.prepare("UPDATE orders SET had = MAX(0, had - (?3 - refunded)), refunded = ?3, rev = rev + 1, updated_at = ?4 WHERE code = ?1 AND rev = ?2 AND status != 'cancelled' AND changes() = 1")
      .bind(order.code, order.rev, answer.refund ?? 0, now),
  ]);
  return done[1].meta.changes > 0;
}

// ---------- 订单动态 (src/engine/timeline.ts) ----------

/** Something that happened to an order, kept: by its buyer (`name` null) or by one of its shop's people. */
export async function noteStep(db: D1Database, code: string, kind: StepKind, name: string | null, now: number, note = ""): Promise<void> {
  await db
    .prepare("INSERT INTO order_steps (order_code, at, kind, who, name, note) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(code, now, kind, name === null ? "buyer" : "shop", Array.from(name ?? "").slice(0, STEP_NOTE_MAX).join(""), Array.from(note).slice(0, STEP_NOTE_MAX).join(""))
    .run();
}

/** The steps kept for an order, in the order they were kept. */
export async function stepsOf(db: D1Database, code: string): Promise<Step[]> {
  const { results } = await db.prepare("SELECT at, kind, who, name, note FROM order_steps WHERE order_code = ? ORDER BY id LIMIT ?").bind(code, STEPS_MAX).all<Row>();
  return results.flatMap((row) => {
    const kind = STEP_KINDS.find((one) => one === row.kind);
    return kind ? [{ at: num(row.at), kind, who: row.who === "buyer" ? ("buyer" as const) : ("shop" as const), name: text(row.name), note: text(row.note) }] : [];
  });
}

/** How many numbers each choice of who reaches, at most GIFT_TO_MAX each. */
export async function giftBuyers(db: D1Database, shopId: string, now: number): Promise<Record<"all" | "again" | "recent", number>> {
  const row = await db
    .prepare(`SELECT COUNT(*) AS everyone, COALESCE(SUM(n >= 2), 0) AS again, COALESCE(SUM(last >= ?2), 0) AS recent FROM (${BUYERS_OF})`)
    .bind(shopId, now - GIFT_RECENT_DAYS * 86_400_000)
    .first<Row>();
  const cap = (n: unknown) => Math.min(num(n), GIFT_TO_MAX);
  return { all: cap(row?.everyone), again: cap(row?.again), recent: cap(row?.recent) };
}

/** Only the first successful reply wins, even when two requests finish together. */
export async function giftReply(db: D1Database, shopId: string, batch: string, page?: GiftsPage): Promise<GiftsPage | null> {
  if (page) {
    await db.prepare("INSERT OR IGNORE INTO gift_replies (shop_id, batch, reply) VALUES (?, ?, ?)").bind(shopId, batch, JSON.stringify(page)).run();
  }
  const reply = await db.prepare("SELECT reply FROM gift_replies WHERE shop_id = ? AND batch = ?").bind(shopId, batch).first<string>("reply");
  return reply ? JSON.parse(reply) : null;
}

/** A sending: a coupon for each number it reaches (the latest buyers first, GIFT_TO_MAX at most), one `batch`. */
export async function sendGifts(db: D1Database, shopId: string, batch: string, terms: GiftTerms, until: number, now: number): Promise<"sent" | "limit" | "none"> {
  // Both guards belong in the INSERT: two phones can race for the last sending.
  const since = vancouverTime(vancouverDay(now), 0, 0);
  const done = await db
    .prepare(
      `INSERT INTO gifts (id, batch, shop_id, phone_key, off, min, until, note, created_at)
       SELECT lower(hex(randomblob(8))), ?2, ?1, k.phone_key, ?3, ?4, ?5, ?6, ?7 FROM (${BUYERS_OF}) AS k
       WHERE NOT EXISTS (SELECT 1 FROM gifts WHERE shop_id = ?1 AND batch = ?2)
         AND (SELECT COUNT(DISTINCT batch) FROM gifts WHERE shop_id = ?1 AND created_at >= ?12 AND ${NOT_INVITE}) < ?13
         AND (?8 = 'all' OR (?8 = 'again' AND k.n >= 2) OR (?8 = 'recent' AND k.last >= ?9) OR (?8 = 'picked' AND k.phone_key IN (SELECT value FROM json_each(?11))))
       ORDER BY k.last DESC LIMIT ?10`,
    )
    .bind(shopId, batch, terms.off, terms.min, until, terms.note, now, terms.who, now - GIFT_RECENT_DAYS * 86_400_000, GIFT_TO_MAX, JSON.stringify(terms.phones), since, GIFT_SENDS_A_DAY)
    .run();
  if (done.meta.changes) return "sent";
  // A retry can arrive after the insert but before the reply was kept.
  if (await db.prepare("SELECT 1 FROM gifts WHERE shop_id = ? AND batch = ?").bind(shopId, batch).first()) return "sent";
  return (await sendsSince(db, shopId, since)) >= GIFT_SENDS_A_DAY ? "limit" : "none";
}

/** 邀请有礼's coupons are sendings of their own, one for each friend's order (src/engine/invite.ts). */
const NOT_INVITE = "substr(batch, 1, 7) != 'invite:'";

/** 邀请有礼: the coupons a shop gave for friends brought, and how many orders that stand used one. */
export async function inviteGiftsOf(db: D1Database, shopId: string): Promise<{ sent: number; used: number }> {
  const row = await db
    .prepare(`SELECT COUNT(*) AS sent, COALESCE(SUM(EXISTS (SELECT 1 FROM orders o WHERE o.gift_id = g.id AND o.status != 'cancelled')), 0) AS used FROM gifts g WHERE g.shop_id = ? AND substr(g.batch, 1, 7) = 'invite:'`)
    .bind(shopId)
    .first<Row>();
  return { sent: num(row?.sent), used: num(row?.used) };
}

/**
 * 邀请有礼: a friend's order in their hands thanks the number whose link it came from with a coupon,
 * once for each friend's order (the index on its sending), when it's the friend's first order at the
 * shop, not the same number's, and the number had fewer than INVITE_GIFTS_MAX in the last
 * INVITE_WINDOW_DAYS there. True when it gave one.
 */
export async function rewardInvite(db: D1Database, code: string, terms: InviteTerms, now: number): Promise<boolean> {
  try {
    const done = await db
      .prepare(
        `INSERT INTO gifts (id, batch, shop_id, phone_key, off, min, until, note, created_at)
         SELECT lower(hex(randomblob(8))), ?2, f.shop_id, inv.phone_key, ?3, ?4, ?5, '', ?6
         FROM orders o JOIN offers f ON f.id = o.offer_id JOIN orders inv ON inv.code = o.invited_by
         WHERE o.code = ?1 AND o.status != 'cancelled' AND o.picked_at IS NOT NULL AND inv.phone_key != o.phone_key
           AND NOT EXISTS (SELECT 1 FROM gifts WHERE batch = ?2)
           AND NOT EXISTS (SELECT 1 FROM offers g JOIN orders e ON e.offer_id = g.id WHERE g.shop_id = f.shop_id AND e.phone_key = o.phone_key AND e.status != 'cancelled' AND e.created_at < o.created_at)
           AND (SELECT COUNT(*) FROM gifts WHERE shop_id = f.shop_id AND phone_key = inv.phone_key AND substr(batch, 1, 7) = 'invite:' AND created_at >= ?7) < ?8`,
      )
      .bind(code, inviteBatch(code), terms.off, terms.min, giftUntil(now, terms.days), now, now - INVITE_WINDOW_DAYS * 86_400_000, INVITE_GIFTS_MAX)
      .run();
    return (done.meta.changes ?? 0) > 0;
  } catch (e) {
    // (the same order's, given a moment ago)
    return refusedByTable(e);
  }
}

/** 邀请有礼: a shop's reward set (as JSON), or taken away. */
export async function setShopInvite(db: D1Database, shopId: string, terms: InviteTerms | null): Promise<void> {
  await db.prepare("UPDATE shops SET invite_gift = ? WHERE id = ?").bind(terms ? JSON.stringify(terms) : "", shopId).run();
}

/** 休息几天 (T112, src/engine/away.ts): the days a shop is away, or none. */
export async function setShopAway(db: D1Database, shopId: string, away: Away | null): Promise<void> {
  await db.prepare("UPDATE shops SET away_from = ?, away_until = ?, away_say = ? WHERE id = ?").bind(away?.from ?? "", away?.until ?? "", away?.say ?? "", shopId).run();
}
/** The shops whose days off end today, where there were some: open again tomorrow. */
export async function backTomorrow(db: D1Database, now: number, most: number): Promise<{ id: string; slug: string; name: string }[]> {
  const today = vancouverDay(now);
  const { results } = await db.prepare("SELECT id, slug, name FROM shops WHERE away_until = ?1 AND away_from <= ?2 AND status = 'live' AND demo = 0 LIMIT ?3").bind(today, dayAfter(today, 1 - AWAY_TOLD_FROM), most).all<Row>();
  return results.map((row) => ({ id: text(row.id), slug: text(row.slug), name: text(row.name) }));
}
/** What stands at a shop for the days from one to another: its own goods' orders with a time then, bookings, and what's promised made for then. Said before it's away; nothing of it is called off. */
export async function duringAway(db: D1Database, shopId: string, { from, until }: Pick<Away, "from" | "until">): Promise<{ orders: number; bookings: number; customs: number; loose: number }> {
  const [start, end] = [vancouverTime(from, 0), vancouverTime(dayAfter(until, 1), 0)];
  const [orders, bookings, customs, loose] = await db.batch<Row>([
    db.prepare("SELECT COUNT(*) AS n FROM orders o JOIN offers f ON f.id = o.offer_id WHERE f.shop_id = ?1 AND o.slot_at >= ?2 AND o.slot_at < ?3 AND o.status != 'cancelled' AND o.picked_at IS NULL").bind(shopId, start, end),
    db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE shop_id = ?1 AND at >= ?2 AND at < ?3 AND status IN ('new', 'confirmed')").bind(shopId, start, end),
    db.prepare("SELECT COUNT(*) AS n FROM customs WHERE shop_id = ?1 AND day >= ?2 AND day <= ?3 AND status IN ('agreed', 'making', 'ready')").bind(shopId, from, until),
    // (its own goods with no time set: they may come for them any day)
    db.prepare("SELECT COUNT(*) AS n FROM orders o JOIN offers f ON f.id = o.offer_id WHERE f.shop_id = ?1 AND f.kind = 'store' AND o.slot_at IS NULL AND o.status != 'cancelled' AND o.picked_at IS NULL").bind(shopId),
  ]);
  return { orders: num(orders.results[0]?.n), bookings: num(bookings.results[0]?.n), customs: num(customs.results[0]?.n), loose: num(loose.results[0]?.n) };
}
/**
 * …and what it sells any day, while it's away: not among what's to be had now, but where buyers book a time (there may be one
 * after it's back). `f` and `s` are the list and its shop. (The day is worked out here, never anybody's words.)
 */
export const HAD = (now: number, shop = "s"): string => `NOT (f.kind = 'store' AND f.slots = '' AND ${shop}.away_from != '' AND ${shop}.away_from <= '${vancouverDay(now)}' AND ${shop}.away_until >= '${vancouverDay(now)}')`;

/** 店铺公告: the notice a shop hangs (src/engine/announce.ts), or none. */
export async function setShopNotice(db: D1Database, shopId: string, notice: Announcement | null): Promise<void> {
  await db.prepare("UPDATE shops SET notice = ? WHERE id = ?").bind(notice ? JSON.stringify(notice) : "", shopId).run();
}

/** The sendings a shop made since a moment (its day's start). */
export async function sendsSince(db: D1Database, shopId: string, since: number): Promise<number> {
  const row = await db.prepare(`SELECT COUNT(DISTINCT batch) AS n FROM gifts WHERE shop_id = ? AND created_at >= ? AND ${NOT_INVITE}`).bind(shopId, since).first<Row>();
  return num(row?.n);
}

/** A shop's latest sendings: when, the coupon, how many it reached and how many orders that stand used one. */
export async function giftBatches(db: D1Database, shopId: string, limit: number): Promise<{ at: number; off: number; min: number; until: number; note: string; sent: number; used: number }[]> {
  const { results } = await db
    .prepare(
      `SELECT MIN(g.created_at) AS at, MIN(g.off) AS off, MIN(g.min) AS min, MIN(g.until) AS until, MIN(g.note) AS note, COUNT(*) AS sent,
         COALESCE(SUM(EXISTS (SELECT 1 FROM orders o WHERE o.gift_id = g.id AND o.status != 'cancelled')), 0) AS used
       FROM gifts g WHERE g.shop_id = ? AND ${NOT_INVITE} GROUP BY g.batch ORDER BY at DESC LIMIT ?`,
    )
    .bind(shopId, limit)
    .all<Row>();
  return results.map((r) => ({ at: num(r.at), off: num(r.off), min: num(r.min), until: num(r.until), note: text(r.note), sent: num(r.sent), used: num(r.used) }));
}

/**
 * 我的券: for each shop a phone's orders are at and the number they were placed with, the coupons
 * that shop sent the number, still good and not on an order that stands (the soonest to run out first).
 */
export async function giftsOf(db: D1Database, held: readonly { slug: string; phoneKey: string }[], now: number): Promise<(Gift & { invite: boolean; slug: string; name: string; phoneKey: string })[]> {
  if (!held.length) return [];
  const read = await db.batch<Row>(
    held.map(({ slug, phoneKey }) =>
      db
        .prepare(
          `SELECT g.id, g.off, g.min, g.until, g.note, g.batch, s.slug, s.name FROM gifts g JOIN shops s ON s.id = g.shop_id
           WHERE s.slug = ?1 AND g.phone_key = ?2 AND g.until > ?3 AND s.status = 'live' AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.gift_id = g.id AND o.status != 'cancelled')
           ORDER BY g.until LIMIT 10`,
        )
        .bind(slug, phoneKey, now),
    ),
  );
  return read.flatMap((result, at) => result.results.map((r) => ({ id: text(r.id), off: num(r.off), min: num(r.min), until: num(r.until), note: text(r.note), invite: isInviteBatch(text(r.batch)), slug: text(r.slug), name: text(r.name), phoneKey: held[at].phoneKey })));
}

/** Coupons sent since a moment that no phone was told of yet, the oldest first; with their shop. */
export async function untoldGifts(db: D1Database, since: number, limit: number): Promise<(Gift & { invite: boolean; shopId: string; phoneKey: string; slug: string; name: string })[]> {
  const { results } = await db
    .prepare(`SELECT g.id, g.off, g.min, g.until, g.note, g.batch, g.shop_id, g.phone_key, s.slug, s.name FROM gifts g JOIN shops s ON s.id = g.shop_id WHERE g.told IS NULL AND g.created_at >= ? AND s.demo = 0 ORDER BY g.created_at LIMIT ?`)
    .bind(since, limit)
    .all<Row>();
  return results.map((r) => ({ id: text(r.id), off: num(r.off), min: num(r.min), until: num(r.until), note: text(r.note), invite: isInviteBatch(text(r.batch)), shopId: text(r.shop_id), phoneKey: text(r.phone_key), slug: text(r.slug), name: text(r.name) }));
}

/** These coupons' numbers were told (or had no phone to tell). */
export async function markGiftsTold(db: D1Database, ids: readonly string[], now: number): Promise<void> {
  if (!ids.length) return;
  await db.prepare(`UPDATE gifts SET told = ? WHERE id IN (${ids.map(() => "?").join(", ")})`).bind(now, ...ids).run();
}

/** This phone's explicit choice, scoped to the shop and buyer number proved by the order. */
export async function promoChoice(db: D1Database, shop: string, phone: string, sub: PushSub, lang: PushLang, action: "on" | "off" | "check", now: number): Promise<boolean> {
  const active = "shop_id = ? AND phone_key = ? AND endpoint = ? AND withdrawn_at IS NULL";
  if (action === "check") return !!(await db.prepare(`SELECT 1 FROM promo_consent WHERE ${active}`).bind(shop, phone, sub.endpoint).first());
  if (action === "off") {
    await db.prepare(`UPDATE promo_consent SET withdrawn_at = ?, auth = '', p256dh = '' WHERE ${active}`).bind(now, shop, phone, sub.endpoint).run();
    return false;
  }
  await db.prepare(`INSERT INTO promo_consent (shop_id, phone_key, endpoint, p256dh, auth, lang, purpose, version, granted_at)
    VALUES (?, ?, ?, ?, ?, ?, 'shop-offers', 1, ?)
    ON CONFLICT(shop_id, phone_key, endpoint) WHERE withdrawn_at IS NULL DO UPDATE SET p256dh=excluded.p256dh, auth=excluded.auth, lang=excluded.lang`)
    .bind(shop, phone, sub.endpoint, sub.p256dh, sub.auth, lang, now).run();
  return true;
}

export async function promoPhones(db: D1Database, shop: string, phone: string) {
  const { results } = await db.prepare(`SELECT shop_id AS ref, endpoint, p256dh, auth, lang FROM promo_consent
    WHERE shop_id = ? AND phone_key = ? AND withdrawn_at IS NULL AND purpose = 'shop-offers' AND version = 1 ORDER BY granted_at DESC LIMIT ?`)
    .bind(shop, phone, SUBS_PER_ORDER).all<PushSub & { ref: string; lang: PushLang }>();
  return results;
}

/** 拼单: the order a link's public name belongs to, standing, in this group buy; or null. */
export async function inviterOf(db: D1Database, offerId: string, ref: string): Promise<{ code: string; name: string; phoneKey: string } | null> {
  const row = await db.prepare("SELECT code, name, phone_key FROM orders WHERE ref = ? AND offer_id = ? AND status != 'cancelled'").bind(ref, offerId).first<Row>();
  return row ? { code: text(row.code), name: text(row.name), phoneKey: text(row.phone_key) } : null;
}

/** 拼单: the orders that stand placed from an order's link: how many, the names of the latest; and (邀请有礼) the coupons they brought. */
export async function invitesOf(db: D1Database, code: string, shown: number): Promise<{ count: number; names: string[]; rewarded: number }> {
  const [{ results }, rewarded] = await db.batch<Row>([
    db.prepare("SELECT name, COUNT(*) OVER () AS n FROM orders WHERE invited_by = ? AND status != 'cancelled' ORDER BY created_at DESC LIMIT ?").bind(code, shown),
    db.prepare("SELECT COUNT(*) AS n FROM gifts g JOIN orders o ON g.batch = 'invite:' || o.code WHERE o.invited_by = ?").bind(code),
  ]);
  return { count: results.length ? num(results[0].n) : 0, names: results.map((r) => text(r.name)), rewarded: num(rewarded.results[0]?.n) };
}

/** An order's buyer's name, by its code; or null. */
export async function nameOfOrder(db: D1Database, code: string): Promise<string | null> {
  const row = await db.prepare("SELECT name FROM orders WHERE code = ?").bind(code).first<Row>();
  return row ? text(row.name) : null;
}

/** 集点卡: a shop's card set (started now, or kept from when it was), or taken away. */
export async function setShopStamps(db: D1Database, shopId: string, terms: StampTerms | null, now: number): Promise<void> {
  await db
    .prepare("UPDATE shops SET stamps = ?2, stamps_since = CASE WHEN ?2 = '' THEN NULL ELSE COALESCE(stamps_since, ?3) END WHERE id = ?1")
    .bind(shopId, terms ? JSON.stringify(terms) : "", now)
    .run();
}

/** Only server-priced values reach this snapshot, never the phone's copy. */
export const agreementOf = (taken: Taken) => JSON.stringify({
  point: taken.point,
  rule: taken.rule,
  slotWords: taken.slot ? slotWords(taken.slot) : null,
});

// The merchant can edit an offer between loadBook and db.batch. Match the inputs
// to pricing inside the transaction as well. Leave sold out: it moves inside
// this batch, and the stock constraint checks it separately.
// (`day`: the start and end of the day it's for, 每天最多做几份: roomThatDay)
function pricingInputs(book: OfferBook, taken: Taken, now: number) {
  const { offer } = book;
  const day = vancouverTime(vancouverDay(taken.slot?.at ?? now), 0);
  const wanted = new Set(taken.lines.map((line) => line.itemId));
  const p = !taken.kept && book.points.find((one) => one.id === taken.pickupId);
  const r = book.rules.find((one) => one.id === taken.ruleId);
  const code = codeDeal(book.deals, taken.dealCode);
  return JSON.stringify({
    offer: [offer.kind, offer.closesAt, offer.opensAt, JSON.stringify(book.deals), offer.slots ? JSON.stringify(offer.slots) : ""],
    items: book.items.filter((i) => wanted.has(i.id)).map((i) => [
      i.id, i.name, i.variant, i.unit, i.price, i.sale?.price, i.sale?.from, i.sale?.until,
      i.multi?.n, i.multi?.pct, i.step, i.least, i.perBuyer, i.taxed ?? null,
    ]),
    point: p ? [p.id, p.name, p.address, p.hours] : null,
    rule: r ? [r.id, r.kind, r.label, r.hours, r.min, r.fee, r.freeFrom] : null,
    stamps: taken.dealCode === STAMP_CODE ? JSON.stringify(book.shop.stamps) : null,
    code: code?.code, uses: code?.uses, once: code?.once,
    day: [day, day + 86_400_000],
  });
}
/** 每天最多做几份 (T156): two orders at once can't both have the last of a day's. What the other orders (`except` aside) hold of each such good for that day, and what these lines ask, is no more than there is of it. */
const roomThatDay = (offer: string, lines: string, inputs: string, except = "''") => {
  const [from, until] = [`json_extract(${inputs}, '$.day[0]')`, `json_extract(${inputs}, '$.day[1]')`];
  const held = (within: string) => `(SELECT COALESCE(SUM(oi.qty), 0) FROM orders o CROSS JOIN order_items oi WHERE o.offer_id = ${offer} AND ${within} AND o.status != 'cancelled' AND o.code != ${except} AND oi.order_code = o.code AND oi.item_id = i.id)`;
  return `NOT EXISTS (
    SELECT 1 FROM json_each(${lines}) j JOIN items i ON i.id = json_extract(j.value, '$.itemId')
    WHERE i.daily IS NOT NULL AND i.stock IS NULL AND json_extract(j.value, '$.qty')
      + ${held(`o.slot_at >= ${from} AND o.slot_at < ${until}`)}
      + ${held(`${POSTED(offer)} AND o.created_at >= ${from} AND o.created_at < ${until}`)} > i.daily)`;
};

const stillPriced = (offer: string, inputs: string) => `EXISTS (
  SELECT 1 FROM offers f JOIN shops s ON s.id = f.shop_id
  WHERE f.id = ${offer} AND f.status = 'open' AND s.status = 'live'
    AND json_array(f.kind, f.closes_at, f.opens_at, f.deals, f.slots) = json_extract(${inputs}, '$.offer')
    AND (json_extract(${inputs}, '$.stamps') IS NULL OR s.stamps = json_extract(${inputs}, '$.stamps'))
    AND NOT EXISTS (
      SELECT 1 FROM json_each(${inputs}, '$.items') j
      LEFT JOIN items i ON i.id = json_extract(j.value, '$[0]') AND i.offer_id = f.id
      WHERE json_array(i.id, i.name, i.variant, COALESCE(i.weight_unit, i.unit), i.price, i.sale_price, i.sale_from, i.sale_until,
        i.multi_n, i.multi_pct, i.step, i.least, i.per_buyer, i.taxed) != j.value)
    AND (json_extract(${inputs}, '$.point') IS NULL OR EXISTS (
      SELECT 1 FROM pickup_points p WHERE p.offer_id = f.id
        AND json_array(p.id, p.name, p.address, p.hours) = json_extract(${inputs}, '$.point')))
    AND (json_extract(${inputs}, '$.rule') IS NULL OR EXISTS (
      SELECT 1 FROM delivery_rules r WHERE r.offer_id = f.id
        AND json_array(r.id, r.kind, r.label, r.hours, r.min_total, r.fee, r.free_from) = json_extract(${inputs}, '$.rule')))
)`;

/** The lines of an order as one JSON value, for the statements below. */
export const linesJson = (taken: Taken): string => JSON.stringify(taken.lines);
export const INSERT_LINES =
  "INSERT INTO order_items (order_code, item_id, pos, name, unit, price, qty, meal, taxed) SELECT ?1, json_extract(j.value, '$.itemId'), j.key, json_extract(j.value, '$.name'), json_extract(j.value, '$.unit'), json_extract(j.value, '$.price'), json_extract(j.value, '$.qty'), COALESCE(json_extract(j.value, '$.meal'), ''), COALESCE(json_extract(j.value, '$.taxed'), 0) FROM json_each(?2) AS j";
/** Stock follows the order's lines: `+` takes what they hold off the shelf, `-` puts it back. */
export const moveStock = (sign: "+" | "-") =>
  `UPDATE items SET sold = sold ${sign} (SELECT oi.qty FROM order_items oi WHERE oi.order_code = ?1 AND oi.item_id = items.id) WHERE id IN (SELECT item_id FROM order_items WHERE order_code = ?1)`;
/** The order is still as it was read: not changed since, and not cancelled. (`rev`: where the statement binds the reading's rev.) */
const asRead = (rev = "?2") => `EXISTS (SELECT 1 FROM orders WHERE code = ?1 AND rev = ${rev} AND status != 'cancelled')`;
const AS_READ = asRead();
/**
 * 预约时间: the time an order is to have still has room for it (the order itself aside), or the plan
 * takes any number, or it has no time. (`slot`, `cap`: where the statement binds them.)
 */
const roomAt = (slot: string, cap: string) =>
  `(${slot} IS NULL OR ${cap} = 0 OR (SELECT COUNT(*) FROM orders o2 WHERE o2.offer_id = (SELECT offer_id FROM orders WHERE code = ?1) AND o2.slot_at = ${slot} AND o2.status != 'cancelled' AND o2.code != ?1) < ${cap})`;

// Check the new lines against other orders inside the batch, even if two requests
// both passed before(). A replacement's old lines never count against itself.
const withinLimits = (offer: string, phone: string, lines: string, from: string, until: string, limits: OrderLimits, except?: string) => {
  const mine = `o.offer_id = ${offer} AND o.phone_key = ${phone} AND o.status != 'cancelled'${except ? ` AND o.code != ${except}` : ""}`;
  return `(SELECT COUNT(*) FROM orders o WHERE ${mine} AND ${OWN_ORDER}${standing(limits)}) < ${ORDERS_PER_PHONE}
    AND NOT EXISTS (
      SELECT 1 FROM json_each(${lines}) j JOIN items i ON i.id = json_extract(j.value, '$.itemId')
      WHERE i.per_buyer IS NOT NULL AND json_extract(j.value, '$.qty') + (
        SELECT COALESCE(SUM(oi.qty), 0) FROM orders o JOIN order_items oi ON oi.order_code = o.code
        WHERE ${mine} AND oi.item_id = i.id AND ${inPeriod(from, until)}
      ) > i.per_buyer)`;
};

/**
 * A transaction the tables themselves turned down (more than is left, the same order twice, a code
 * already taken): false, and nothing of it is kept. Anything else that goes wrong is an error.
 */
export function refusedByTable(e: unknown): false {
  if (e instanceof Error && /constraint/i.test(e.message)) return false;
  throw e;
}

/**
 * Keep a new order. inserted is false when it didn't go in: something in it ran out a moment ago, the group
 * buy filled up, the same order arrived twice at once, or (once in a great while) its code was
 * taken. Nothing is kept then, and the caller reads again to say which.
 */
export async function insertOrder(db: D1Database, offerId: string, key: string, taken: Taken, code: string, limits: OrderLimits, now: number, deal: Pick<CodeDeal, "uses" | "once"> | null = null, slotCap = 0, stamp: StampGuard | null = null, giftId: string | null = null, invitedBy: string | null = null, source: Source | null = null, book: OfferBook, sample = false, to: PresentTo | null = null, party: (PartyOf & { rev: number }) | null = null): Promise<{ inserted: boolean; first: boolean }> {
  // (asked on its own, it's the last one of an index)
  const last = "(SELECT COALESCE(MAX(seq), 0) FROM orders WHERE offer_id = ?2)";
  try {
    const done = await db.batch([
      db
        .prepare(
          `INSERT INTO orders (code, offer_id, seq, client_key, name, phone, phone_key, wechat, how, pickup_id, rule_id, address, note, status, goods, fee, final, pieces, rev, created_at, updated_at, off, deals, deal_code, slot_at, slot_end, gift_id, ref, invited_by, source, agreement, sample, gst, pst, tip, gst_rate, pst_rate, present, party, if_out)
           SELECT ?1, ?2, ${last} + 1, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, 'new', ?13, ?14, ?15, ?16, 0, ?17, ?17, ?19, ?20, ?21, ?24, ?25, ?29, lower(hex(randomblob(6))), ?30, ?31, ?35, ?37, ?38, ?39, ?40, ?41, ?42, ?43, ?44, ?47
           WHERE (?18 IS NULL OR ${last} < ?18)
             AND ${/* (a gift's was looked at as it was wrapped, T158) */ to?.took ? "1" : withinLimits("?2", "?6", "?32", "?33", "?34", limits)}
             AND ${stillPriced("?2", "?36")}
             AND ${roomThatDay("?2", "?32", "?36")}
             AND (?21 = '' OR ((?22 IS NULL OR (SELECT COUNT(*) FROM orders WHERE offer_id = ?2 AND deal_code = ?21 AND deal_code != '' AND status != 'cancelled') < ?22)
               AND (?23 = 0 OR NOT EXISTS (SELECT 1 FROM orders WHERE offer_id = ?2 AND deal_code = ?21 AND deal_code != '' AND phone_key = ?6 AND status != 'cancelled'))))
             AND (?24 IS NULL OR ?26 = 0 OR (SELECT COUNT(*) FROM orders WHERE offer_id = ?2 AND slot_at = ?24 AND status != 'cancelled') < ?26)
             AND (?27 IS NULL OR (SELECT COUNT(*) FROM offers g JOIN orders o ON o.offer_id = g.id WHERE g.shop_id = (SELECT shop_id FROM offers WHERE id = ?2) AND o.phone_key = ?6 AND o.deal_code = ?21 AND o.status != 'cancelled' AND o.created_at >= ?27) < ?28)
             AND (?45 IS NULL OR EXISTS (SELECT 1 FROM parties WHERE token = ?45 AND rev = ?46 AND order_code IS NULL AND over_at IS NULL))`,
        )
        .bind(code, offerId, key, taken.name, taken.phone, taken.phoneKey, taken.wechat, taken.how, taken.pickupId, taken.ruleId, taken.address, taken.note, taken.goods, taken.fee, taken.final, taken.pieces, now, limits.max, taken.off, JSON.stringify(taken.deals), taken.dealCode, deal?.uses ?? null, deal?.once ? 1 : 0, taken.slot?.at ?? null, taken.slot?.end ?? null, slotCap, stamp?.since ?? null, stamp?.earned ?? 0, giftId, invitedBy, source, linesJson(taken), limits.day?.from ?? null, limits.day?.until ?? null, agreementOf(taken), pricingInputs(book, taken, now), sample ? 1 : 0, taken.gst, taken.pst, taken.tip, taken.rates.gst, taken.rates.pst, to && JSON.stringify(to), party && JSON.stringify({ token: party.token, parts: party.parts } satisfies PartyOf), party?.token ?? null, party?.rev ?? null, taken.ifOut),
      // 卖出第一单: only a successful insert can be the shop's first. Count in this batch,
      // before another order can arrive. Shops with older sales keep their null timestamp.
      // (What a shop wrote down itself, 记一单, isn't its first here.)
      db.prepare(
        `UPDATE shops SET first_order_at = ?2
         WHERE id = (SELECT f.shop_id FROM offers f JOIN orders o ON o.offer_id = f.id WHERE o.code = ?1)
           AND first_order_at IS NULL
           AND (SELECT COUNT(*) FROM (SELECT 1 FROM orders o JOIN offers f ON f.id = o.offer_id WHERE f.shop_id = shops.id AND o.source IS NOT '${WRITTEN}' LIMIT 2)) = 1`,
      ).bind(code, now),
      db.prepare(`${INSERT_LINES} WHERE EXISTS (SELECT 1 FROM orders WHERE code = ?1)`).bind(code, linesJson(taken)),
      db.prepare(moveStock("+")).bind(code),
      // (一起点, T169: from here on nobody puts anything in it any more)
      ...(party ? [db.prepare("UPDATE parties SET order_code = ?1, ordered_at = ?3, rev = rev + 1 WHERE token = ?2 AND EXISTS (SELECT 1 FROM orders WHERE code = ?1)").bind(code, party.token, now)] : []),
    ]);
    return { inserted: done[0].meta.changes > 0, first: done[1].meta.changes > 0 };
  } catch (e) {
    return { inserted: refusedByTable(e), first: false };
  }
}

/** 下单先登录: an order is found again from any phone signed in to the account it was placed from. `own`: one of the shop's own people placed it (热门 15 doesn't count it). */
export async function keepAccount(db: D1Database, code: string, account: string, own: boolean): Promise<void> {
  await db.prepare("UPDATE orders SET account = ?2, own = ?3, sealed = 1 WHERE code = ?1").bind(code, account, own ? 1 : 0).run();
}
/** The account an order was placed from, which it's sealed to (T174): "" where that's been deleted since; null for an order that isn't. */
export async function sealedTo(db: D1Database, code: string): Promise<string | null> {
  return db.prepare("SELECT COALESCE(account, '') AS account FROM orders WHERE code = ? AND sealed = 1").bind(code).first<string>("account");
}
/** Orders a phone held before it signed in, the account's from now on (each one nobody's until then: never one whose account is gone). */
export async function claimOrders(db: D1Database, codes: string[], account: string): Promise<void> {
  await db.prepare("UPDATE orders SET account = ?2 WHERE account IS NULL AND sealed = 0 AND code IN (SELECT value FROM json_each(?1))").bind(JSON.stringify(codes), account).run();
}
/** An account deleted: its orders are no account's. Returns how many there were. */
export async function forgetAccount(db: D1Database, account: string): Promise<number> {
  // (热门 15: what it put up stays its shop's, and says nobody's name)
  // (送货路线: a round stays its shop's, and is nobody's account's)
  const [orders] = await db.batch([
    db.prepare("UPDATE orders SET account = NULL WHERE account = ?1").bind(account),
    db.prepare("UPDATE promos SET account = '' WHERE account = ?1").bind(account),
    db.prepare("UPDATE near_promos SET account = '' WHERE account = ?1").bind(account),
    db.prepare("UPDATE presents SET account = NULL WHERE account = ?1").bind(account),
    db.prepare("UPDATE runs SET account = '', who = '', ended_at = COALESCE(ended_at, ?2) WHERE account = ?1").bind(account, Date.now()),
  ]);
  return orders.meta.changes;
}
/** The orders placed from an account, newest first, with what a phone keeps of each. */
export async function ordersOfAccount(db: D1Database, account: string, max: number): Promise<{ code: string; phone: string; offerId: string; title: string; shop: string; at: number }[]> {
  const found = await db
    .prepare(
      `SELECT o.code, o.phone, o.offer_id AS offerId, f.title, s.name AS shop, o.created_at AS at
       FROM orders o JOIN offers f ON f.id = o.offer_id JOIN shops s ON s.id = f.shop_id
       WHERE o.account = ?1 ORDER BY o.created_at DESC LIMIT ?2`,
    )
    .bind(account, max)
    .all<{ code: string; phone: string; offerId: string; title: string; shop: string; at: number }>();
  return found.results;
}

/** Put a buyer's changes in place of what the order held. False when the order changed in the meantime, or something ran out. */
export async function replaceOrder(db: D1Database, order: Order, taken: Taken, limits: OrderLimits, now: number, slotCap = 0, giftId: string | null = null, book: OfferBook): Promise<boolean> {
  if (taken.kept) slotCap = 0;
  // (预约时间: every statement goes only if the time it's to have has room, so all of it goes or none)
  const slot = taken.slot?.at ?? null;
  const lines = linesJson(taken);
  const args = [order.offerId, taken.phoneKey, lines, limits.day?.from ?? null, limits.day?.until ?? null, pricingInputs(book, taken, now)];
  const guard = (n: number) => {
    const inputs = `?${n + 5}`;
    return `${withinLimits(`?${n}`, `?${n + 1}`, `?${n + 2}`, `?${n + 3}`, `?${n + 4}`, limits, "?1")}
      AND ${stillPriced(`?${n}`, inputs)}
      AND ${roomThatDay(`?${n}`, `?${n + 2}`, inputs, "?1")}
      AND (json_extract(${inputs}, '$.code') IS NULL OR (
        SELECT (json_extract(${inputs}, '$.uses') IS NULL OR COUNT(*) < json_extract(${inputs}, '$.uses'))
          AND (NOT json_extract(${inputs}, '$.once') OR COUNT(*) FILTER (WHERE phone_key = ?${n + 1}) = 0)
        FROM orders WHERE offer_id = ?${n} AND deal_code = json_extract(${inputs}, '$.code') AND deal_code != '' AND status != 'cancelled' AND code != ?1))`;
  };
  try {
    const done = await db.batch([
      db.prepare(`${moveStock("-")} AND ${AS_READ} AND ${roomAt("?3", "?4")} AND ${guard(5)}`).bind(order.code, order.rev, slot, slotCap, ...args),
      db.prepare(`DELETE FROM order_items WHERE order_code = ?1 AND ${AS_READ} AND ${roomAt("?3", "?4")} AND ${guard(5)}`).bind(order.code, order.rev, slot, slotCap, ...args),
      db.prepare(`${INSERT_LINES} WHERE ${asRead("?3")} AND ${roomAt("?4", "?5")} AND ${guard(6)}`).bind(order.code, lines, order.rev, slot, slotCap, ...args),
      db.prepare(`${moveStock("+")} AND ${AS_READ} AND ${roomAt("?3", "?4")} AND ${guard(5)}`).bind(order.code, order.rev, slot, slotCap, ...args),
      // (a changed order waits for the merchant to confirm it again)
      db
        .prepare(
          `UPDATE orders SET name = ?3, wechat = ?4, how = ?5, pickup_id = ?6, rule_id = ?7, address = ?8, note = ?9, status = 'new', goods = ?10, fee = ?11, final = ?12, pieces = ?13, off = ?15, deals = ?16, deal_code = ?17, slot_at = ?18, slot_end = ?19, gift_id = ?21, rev = rev + 1, updated_at = ?14,
             agreement = COALESCE(?28, agreement), gst = ?29, pst = ?30, tip = ?31, gst_rate = ?32, pst_rate = ?33, if_out = ?34, short = NULL,
             rebooked_at = CASE WHEN ?28 IS NULL THEN rebooked_at ELSE ?14 END,
             slot_told = CASE WHEN ?28 IS NULL THEN slot_told END
           WHERE code = ?1 AND rev = ?2 AND status != 'cancelled' AND ${roomAt("?18", "?20")} AND ${guard(22)}`,
        )
        .bind(order.code, order.rev, taken.name, taken.wechat, taken.how, taken.pickupId, taken.ruleId, taken.address, taken.note, taken.goods, taken.fee, taken.final, taken.pieces, now, taken.off, JSON.stringify(taken.deals), taken.dealCode, slot, taken.slot?.end ?? null, slotCap, giftId, ...args, taken.kept ? null : agreementOf(taken), taken.gst, taken.pst, taken.tip, taken.rates.gst, taken.rates.pst, taken.ifOut),
    ]);
    return done[4].meta.changes > 0;
  } catch (e) {
    return refusedByTable(e);
  }
}

/**
 * 有一样没货了 (T198): an order's lines, what it comes to and the shelf, together. `out`: there's no more of what came off it,
 * so nobody else can order it (a good that's so many for each day it's picked up on, 每天最多做几份, stays as it is); otherwise
 * it's back on the shelf. The rest of it goes ahead: one that waited for its shop's word is confirmed by it. False when the
 * order changed meanwhile or was handed over, or there isn't enough of what's put in.
 */
export async function shortOrder(db: D1Database, order: Order, done: Shortened, out: boolean, now: number): Promise<boolean> {
  const lines = JSON.stringify(done.lines);
  const { sums } = done;
  const still = `${AS_READ} AND EXISTS (SELECT 1 FROM orders WHERE code = ?1 AND picked_at IS NULL)`;
  const sold = "items.sold + json_extract(j.value, '$.sold')";
  try {
    const moved = await db.batch([
      db
        .prepare(
          `UPDATE items SET sold = ${sold},
             stock = CASE WHEN ?4 AND json_extract(j.value, '$.sold') < 0 AND (items.stock IS NOT NULL OR items.daily IS NULL) THEN ${sold} ELSE items.stock END
           FROM json_each(?3) AS j WHERE items.id = json_extract(j.value, '$.id') AND ${still}`,
        )
        .bind(order.code, order.rev, JSON.stringify(done.shelf), out ? 1 : 0),
      // (an open editor of this list hears that what there is of its goods has moved, as src/server/stock.ts says it)
      db.prepare(`UPDATE offers SET doc_rev = doc_rev + 1, doc_fields = json_patch(doc_fields, json_object('items.stock', doc_rev + 1)) WHERE id = ?3 AND ?4 AND ${still}`).bind(order.code, order.rev, order.offerId, out ? 1 : 0),
      db.prepare(`DELETE FROM order_items WHERE order_code = ?1 AND item_id NOT IN (SELECT json_extract(value, '$.itemId') FROM json_each(?3)) AND ${still}`).bind(order.code, order.rev, lines),
      db.prepare(`UPDATE order_items SET qty = json_extract(j.value, '$.qty') FROM json_each(?3) AS j WHERE order_code = ?1 AND item_id = json_extract(j.value, '$.itemId') AND ${still}`).bind(order.code, order.rev, lines),
      db
        .prepare(
          `INSERT INTO order_items (order_code, item_id, pos, name, unit, price, qty, meal, taxed)
           SELECT ?1, json_extract(j.value, '$.itemId'), (SELECT COALESCE(MAX(pos), 0) FROM order_items WHERE order_code = ?1) + 1 + j.key, json_extract(j.value, '$.name'), json_extract(j.value, '$.unit'), json_extract(j.value, '$.price'), json_extract(j.value, '$.qty'), COALESCE(json_extract(j.value, '$.meal'), ''), COALESCE(json_extract(j.value, '$.taxed'), 0)
           FROM json_each(?3) AS j WHERE NOT EXISTS (SELECT 1 FROM order_items WHERE order_code = ?1 AND item_id = json_extract(j.value, '$.itemId')) AND ${still}`,
        )
        .bind(order.code, order.rev, lines),
      db
        .prepare(
          `UPDATE orders SET status = 'confirmed', goods = ?3, fee = ?4, final = ?5, off = ?6, deals = ?7, pieces = ?8, gst = ?9, pst = ?10, tip = ?11, short = ?12, rev = rev + 1, updated_at = ?13
           WHERE code = ?1 AND rev = ?2 AND status != 'cancelled' AND picked_at IS NULL`,
        )
        .bind(order.code, order.rev, sums.goods, sums.fee, sums.final, sums.off, JSON.stringify(sums.deals), sums.pieces, sums.gst, sums.pst, sums.tip, JSON.stringify(done.short), now),
    ]);
    return moved[5].meta.changes > 0;
  } catch (e) {
    return refusedByTable(e);
  }
}
/** …and what was too much on one that was paid for, given back: the shop says so. */
export async function gaveBack(db: D1Database, order: Order, now: number): Promise<boolean> {
  return (await db.prepare("UPDATE orders SET short = json_set(short, '$.backAt', ?3), rev = rev + 1, updated_at = ?3 WHERE code = ?1 AND rev = ?2 AND short IS NOT NULL").bind(order.code, order.rev, now).run()).meta.changes > 0;
}

/** Cancel an order and put what it held back on the shelf; one that was paid for keeps what's to be given back (T198). False when the order changed in the meantime. */
export async function cancelOrder(db: D1Database, order: Order, now: number): Promise<boolean> {
  const owed = calledOff(order, now);
  const done = await db.batch([
    db.prepare(`${moveStock("-")} AND ${AS_READ}`).bind(order.code, order.rev),
    db.prepare("UPDATE orders SET status = 'cancelled', short = COALESCE(?4, short), had = NULL, had_at = NULL, rev = rev + 1, updated_at = ?3 WHERE code = ?1 AND rev = ?2 AND status != 'cancelled'").bind(order.code, order.rev, now, owed && JSON.stringify(owed)),
  ]);
  return done[1].meta.changes > 0;
}

/** An ungrouped mark stands alone. A transfer can span offers, never shops.
 * The IN set is computed before any row moves. A missing or stale member
 * disqualifies its whole group, including when it belongs to another shop. */
export async function markPayments(db: D1Database, shopId: string, offerId: string | null, rows: CheckedPayment[], on: boolean, now: number, by: string): Promise<Set<string>> {
  const eligible = `
    WITH wanted AS (
      SELECT json_extract(value, '$.code') AS code, json_extract(value, '$.expectedRev') AS rev,
             json_extract(value, '$.expectedDue') AS due, COALESCE(json_extract(value, '$.group'), -1-key) AS payment
      FROM json_each(?1)
    ), checked AS MATERIALIZED (
      SELECT w.code, w.payment, o.code IS NOT NULL AS ok FROM wanted w
      LEFT JOIN orders o ON o.code = w.code AND o.status != 'cancelled' AND o.rev = w.rev
        AND MAX(0, MAX(0, COALESCE(o.final, o.fee + (
          SELECT SUM((l.price * COALESCE(l.actual, l.qty) + 500) / 1000)
          FROM order_items l WHERE l.order_code = o.code
        )) - o.off) + o.gst + o.pst + o.tip - o.refunded) = w.due
        AND (o.paid_at IS NULL) = ?2
        AND ((?3 IS NULL AND o.final IS NOT NULL) OR o.offer_id = ?3)
        AND o.offer_id IN (SELECT id FROM offers WHERE shop_id = ?4)
    )
    SELECT code FROM checked WHERE payment IN (SELECT payment FROM checked GROUP BY payment HAVING MIN(ok) = 1)`;
  const args = [JSON.stringify(rows), on ? 1 : 0, offerId, shopId] as const;
  const [, moved] = await db.batch<{ code: string }>([
    db.prepare(`INSERT INTO order_steps (order_code, at, kind, who, name)
      SELECT code, ?5, ?6, 'shop', ?7 FROM orders WHERE code IN (${eligible})`)
      .bind(...args, now, on ? "paid" : "unpaid", by),
    // (有一样没货了, T198: marked now, that much was paid and no more; not paid, there's nothing to give back)
    db.prepare(`UPDATE orders SET paid_at = ?5, updated_at = ?6, rev = rev + 1, had = NULL, had_at = NULL,
      short = CASE WHEN json_extract(short, '$.backAt') IS NULL THEN json_remove(short, '$.back') ELSE short END
      WHERE code IN (${eligible}) RETURNING code`).bind(...args, on ? now : null, now),
  ]);
  return new Set(moved.results.map(row => row.code));
}

/** A merchant's mark on an order that stands. False when the order changed in the meantime. */
export async function markOrder(db: D1Database, order: Order, mark: { status?: "confirmed"; pickedAt?: number | null; track?: string; receivedAt?: number }, now: number): Promise<boolean> {
  const done = await db
    .prepare("UPDATE orders SET status = ?3, paid_at = ?4, picked_at = ?5, track = ?7, received_at = ?8, rev = rev + 1, updated_at = ?6 WHERE code = ?1 AND rev = ?2 AND status != 'cancelled'")
    .bind(order.code, order.rev, mark.status ?? order.status, order.paidAt, mark.pickedAt === undefined ? order.pickedAt : mark.pickedAt, now, mark.track ?? order.track, mark.receivedAt ?? order.receivedAt ?? null)
    .run();
  return done.meta.changes > 0;
}

/** 一般多久确认 (T188): how long these waited for the shop's word, put before the ones it's known by already. */
export async function noteAnswers(db: D1Database, shopId: string, waits: readonly number[]): Promise<void> {
  if (waits.length) await db.prepare("UPDATE shops SET answers = substr(?2 || answers, 1, ?3) WHERE id = ?1").bind(shopId, keptAs(waits.slice(0, ANSWERS_KEPT)), ANSWERS_CHARS).run();
}

/** An old notification must not acknowledge a later arrival. */
export async function seeHere(db: D1Database, code: string, here: number, now: number): Promise<void> {
  await db.prepare("UPDATE orders SET here_seen_at = ? WHERE code = ? AND here_at = ? AND here_seen_at IS NULL AND picked_at IS NULL AND status != 'cancelled'").bind(now, code, here).run();
}

/** 我到了: its buyer is at the pickup point, with the line they added. Not a change to the order itself (its rev stays): false when it was cancelled or handed over meanwhile. */
export async function markHere(db: D1Database, code: string, note: string, now: number): Promise<boolean> {
  const done = await db.prepare("UPDATE orders SET here_at = ?, here_note = ?, here_seen_at = NULL WHERE code = ? AND status != 'cancelled' AND picked_at IS NULL AND how = 'pickup'").bind(now, note, code).run();
  return done.meta.changes > 0;
}

/**
 * What the scale said for some of an order's lines, and what the order comes to now (null while something still waits). One that
 * was paid for and comes to something else is to be looked at again, with what they had paid kept (T204: what was still to be
 * given back is in it); weighed back to just that, it's paid for as it was. False when the order changed in the meantime.
 */
export async function weighOrder(db: D1Database, order: Order, weights: { itemId: string; actual: number | null }[], next: Pick<Order, "lines" | "final">, now: number, by: string): Promise<boolean> {
  // (税, T73: on what the scale said)
  const taxes = order.rates ? taxesNow({ ...order, lines: next.lines }) : { gst: 0, pst: 0 };
  const due = dueOf({ ...order, ...next, ...taxes });
  const changed = order.paidAt !== null && dueOf(order) !== due;
  const again = order.paidAt === null && next.final !== null && order.had?.cents === due;
  const done = await db.batch([
    db.prepare(`INSERT INTO order_steps (order_code, at, kind, who, name, note)
      SELECT ?1, ?3, ?5, 'shop', ?4, 'weighed' WHERE ?5 != '' AND ${AS_READ}`)
      .bind(order.code, order.rev, now, by, changed ? "unpaid" : again ? "paid" : ""),
    db
      .prepare(
        `UPDATE order_items SET actual = (SELECT json_extract(j.value, '$.actual') FROM json_each(?3) AS j WHERE json_extract(j.value, '$.itemId') = order_items.item_id)
         WHERE order_code = ?1 AND item_id IN (SELECT json_extract(j.value, '$.itemId') FROM json_each(?3) AS j) AND ${AS_READ}`,
      )
      .bind(order.code, order.rev, JSON.stringify(weights)),
    db
      .prepare(
        `UPDATE orders SET final = ?3, gst = ?6, pst = ?7, rev = rev + 1, updated_at = ?4,
           paid_at = CASE ?5 WHEN 'changed' THEN NULL WHEN 'again' THEN had_at ELSE paid_at END,
           had = CASE ?5 WHEN 'changed' THEN ?8 WHEN 'again' THEN NULL ELSE had END,
           had_at = CASE ?5 WHEN 'changed' THEN paid_at WHEN 'again' THEN NULL ELSE had_at END,
           short = CASE WHEN ?5 = 'changed' AND json_extract(short, '$.backAt') IS NULL THEN json_remove(short, '$.back') ELSE short END
         WHERE code = ?1 AND rev = ?2 AND status != 'cancelled'`,
      )
      .bind(order.code, order.rev, next.final, now, changed ? "changed" : again ? "again" : "", taxes.gst, taxes.pst, dueOf(order) + owesBack(order)),
  ]);
  return done[2].meta.changes > 0;
}

// ---------- telling the merchant (src/server/notify.ts) ----------

/** When a notice last went out for a group buy (0: never), or null when there's no such group buy. */
export async function mailedAt(db: D1Database, offerId: string): Promise<number | null> {
  const row = await db.prepare("SELECT mailed_at FROM offers WHERE id = ?").bind(offerId).first<{ mailed_at: number }>();
  return row ? row.mailed_at : null;
}

/**
 * The standing orders of a group buy its merchant hasn't been told of: the first `limit` of them
 * (oldest first), how many there are, the place in line of the last one, and how many orders stand.
 */
export async function unnoticed(db: D1Database, offerId: string, limit: number): Promise<{ orders: Order[]; count: number; last: number; standing: number }> {
  const fresh = "FROM orders INDEXED BY orders_unnoticed WHERE offer_id = ?1 AND noticed = 0 AND status != 'cancelled'";
  const [orders, lines, counts] = await db.batch<Row>([
    db.prepare(`SELECT ${ORDER_COLS} ${fresh} ORDER BY seq LIMIT ?2`).bind(offerId, limit),
    db.prepare(`SELECT ${LINES_OF} FROM (SELECT code ${fresh} ORDER BY seq LIMIT ?2) o CROSS JOIN order_items l ON l.order_code = o.code`).bind(offerId, limit),
    db.prepare(`SELECT COUNT(*) AS fresh, COALESCE(MAX(seq), 0) AS last, (SELECT orders FROM offer_tally WHERE offer_id = ?1) AS standing ${fresh}`).bind(offerId),
  ]);
  const c = counts.results[0];
  return { orders: withLines(orders.results, lines.results), count: num(c?.fresh), last: num(c?.last), standing: num(c?.standing) };
}

/** The merchant has been told of a group buy's orders: those up to a place in line, or (null) all of them. */
export async function markNoticed(db: D1Database, offerId: string, upTo: number | null): Promise<void> {
  await db.prepare("UPDATE orders INDEXED BY orders_unnoticed SET noticed = 1 WHERE offer_id = ?1 AND noticed = 0 AND (?2 IS NULL OR seq <= ?2)").bind(offerId, upTo).run();
}

/** Take the group buy's turn to send a notice: true for one caller only, when two get here together. */
export async function claimNotice(db: D1Database, offerId: string, seen: number, now: number): Promise<boolean> {
  return (await db.prepare("UPDATE offers SET mailed_at = ?3 WHERE id = ?1 AND mailed_at = ?2").bind(offerId, seen, now).run()).meta.changes > 0;
}

/** Give the turn back: nothing went out. */
export async function unclaimNotice(db: D1Database, offerId: string, now: number, seen: number): Promise<void> {
  await db.prepare("UPDATE offers SET mailed_at = ?3 WHERE id = ?1 AND mailed_at = ?2").bind(offerId, now, seen).run();
}

/** The first accounts that run a shop, by email, in the order the owner listed them; `helpers`: its helpers too, after them (店员账号: src/engine/helpers.ts). */
export async function membersOf(db: D1Database, shopId: string, limit: number, helpers = false): Promise<string[]> {
  // (none put aside, src/server/whose.ts: nobody's email has a space in it)
  return (await db.prepare(`SELECT email FROM shop_members WHERE shop_id = ? AND instr(email, ' ') = 0${helpers ? "" : " AND role = 'full'"} ORDER BY role = 'helper', rowid LIMIT ?`).bind(shopId, limit).all<{ email: string }>()).results.map((r) => r.email);
}

/** Group buys with orders their merchant hasn't been told of, and no notice since `before`. */
export async function waitingOffers(db: D1Database, before: number, limit: number): Promise<string[]> {
  const rows = await db
    .prepare("SELECT f.id FROM offers f WHERE f.mailed_at <= ?1 AND EXISTS (SELECT 1 FROM orders o INDEXED BY orders_unnoticed WHERE o.offer_id = f.id AND o.noticed = 0 AND o.status != 'cancelled') ORDER BY f.mailed_at LIMIT ?2")
    .bind(before, limit)
    .all<{ id: string }>();
  return rows.results.map((r) => r.id);
}

// ---------- shops, and who runs them ----------

/** A slug conflict must not write members to the existing shop. Both writes use the fresh id. */
export async function saveShop(db: D1Database, shop: NewShop, newId: string, now: number): Promise<boolean> {
  const [created] = await db.batch([
    db.prepare(`INSERT INTO shops (id, slug, name, kind, category, about, contact, pay, permit, tagline, status, created_at, demo)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (slug) DO NOTHING`)
      .bind(newId, shop.slug, shop.name, legacyKind(shop.kind), shop.kind, shop.about, shop.contact, shop.pay, shop.permit, shop.tagline, shop.status, now, shop.demo ? 1 : 0),
    db.prepare(`INSERT INTO shop_members (shop_id, email, added_at)
      SELECT shops.id, j.value, ? FROM shops, json_each(?) AS j WHERE shops.id = ?`)
      .bind(now, JSON.stringify(shop.members), newId),
  ]);
  return created.meta.changes > 0;
}

export async function updateShop(db: D1Database, shop: ShopPatch, now: number): Promise<boolean> {
  const fields: string[] = [];
  const values: (string | number)[] = [];
  for (const key of ["name", "about", "contact", "pay", "permit", "tagline", "status"] as const) {
    if (shop[key] !== undefined) {
      fields.push(`${key} = ?`);
      values.push(shop[key]);
    }
  }
  if (shop.kind !== undefined) {
    fields.push("kind = ?", "category = ?");
    values.push(legacyKind(shop.kind), shop.kind);
  }
  if (shop.demo !== undefined) {
    fields.push("demo = ?");
    values.push(Number(shop.demo));
  }
  const writes = [db.prepare(fields.length
    ? `UPDATE shops SET ${fields.join(", ")} WHERE slug = ? RETURNING id`
    : "SELECT id FROM shops WHERE slug = ?").bind(...values, shop.slug)];
  if (shop.members) {
    writes.push(
      db.prepare("DELETE FROM shop_members WHERE shop_id = (SELECT id FROM shops WHERE slug = ?) AND role = 'full'").bind(shop.slug),
      db.prepare(`INSERT INTO shop_members (shop_id, email, added_at)
        SELECT shops.id, j.value, ? FROM shops, json_each(?) AS j WHERE shops.slug = ?
        ON CONFLICT (shop_id, email) DO UPDATE SET role = 'full'`).bind(now, JSON.stringify(shop.members), shop.slug),
    );
  }
  const [changed] = await db.batch(writes);
  return changed.results.length > 0;
}

export const factsOf = (words: ShopWords) => [JSON.stringify(words.pays ?? NO_PAY), JSON.stringify(words.permits ?? { kinds: [], at: 0 })];
export const storedLook = (look: ShopLook) => JSON.stringify({ ...look, v: LOOK_VERSION });

/** Change what a shop says about itself (src/engine/shop.ts, readShopWords). */
export async function saveShopWords(db: D1Database, shopId: string, words: ShopWords, demo: boolean | undefined, changed: Set<string> | null): Promise<void> {
  // Only names from this list enter SQL. Keep both representations of a kind
  // and the attestation timestamp for a changed permit in sync.
  const [pays, permits] = factsOf(words);
  const fields: Record<string, string | number> = {};
  for (const key of ["name", "about", "contact", "pay", "permit", "tagline"] as const) {
    if (!changed || changed.has(key)) fields[key] = words[key];
  }
  if (!changed || changed.has("kind")) {
    fields.kind = legacyKind(words.kind);
    fields.category = words.kind;
  }
  if (!changed || changed.has("pays")) fields.pays = pays;
  if (!changed || changed.has("permit") || changed.has("permits")) fields.permits = permits;
  if (demo !== undefined) fields.demo = Number(demo);
  const assignments = Object.keys(fields).map((key) => `${key} = ?`);
  if (assignments.length) await db.prepare(`UPDATE shops SET ${assignments.join(", ")} WHERE id = ?`).bind(...Object.values(fields), shopId).run();
}

/** Change how a shop's page is dressed (src/engine/look.ts, readLook). */
export async function saveShopLook(db: D1Database, shopId: string, look: ShopLook, changed: Set<string> | null): Promise<void> {
  if (!changed || changed.has("look")) {
    await db.prepare("UPDATE shops SET look = ? WHERE id = ?").bind(storedLook(look), shopId).run();
    return;
  }
  // Merge into the row at write time too. For an old layout, start from the
  // upgraded copy read by lookOf (which adds the shop's goods to its parts).
  const patch = Object.fromEntries(Object.entries(look).filter(([key]) => changed.has(`look.${key}`)));
  await db.prepare(`UPDATE shops SET look = json_patch(
    CASE WHEN json_valid(look) AND json_extract(look, '$.v') = ? THEN look ELSE ? END, ?
  ) WHERE id = ?`).bind(LOOK_VERSION, storedLook(look), JSON.stringify(patch), shopId).run();
}

/**
 * Whether every one of these pictures has been sent here. (A picture is named by what's in it, so
 * one sent by two shops is kept once, under the first: like an item's, a look's picture only has to
 * be there.)
 */
export async function knownPhotos(db: D1Database, ids: string[]): Promise<boolean> {
  if (!ids.length) return true;
  const row = await db.prepare(`SELECT COUNT(*) AS n FROM photos WHERE id IN (${ids.map(() => "?").join(", ")})`).bind(...ids).first<Row>();
  return num(row?.n) === ids.length;
}

/** The shops shown on the tool's home and taking orders, the newest first: their addresses (slugs, SLUG_RE). Not the example shops: a search engine would list them as real ones. */
export async function listedShops(db: D1Database, limit: number): Promise<string[]> {
  return (await db.prepare("SELECT slug FROM shops WHERE status = 'live' AND listed = 1 AND demo = 0 ORDER BY created_at DESC LIMIT ?").bind(limit).all<Row>()).results.map((row) => text(row.slug));
}

/** Whether a shop is shown on the tool's home: its own people choose (shown unless they say not). */
export async function shopListed(db: D1Database, shopId: string): Promise<boolean> {
  const row = await db.prepare("SELECT listed FROM shops WHERE id = ?").bind(shopId).first<Row>();
  return num(row?.listed ?? 1) === 1;
}

export async function setShopListed(db: D1Database, shopId: string, listed: boolean): Promise<void> {
  await db.prepare("UPDATE shops SET listed = ? WHERE id = ?").bind(listed ? 1 : 0, shopId).run();
}

/** Group buys put up ahead (定时开团) that home shows, at most: a place of their own, so the ones open now never crowd them out. */
const HOME_SOON_MAX = 12;
/** A shop's card on home with no cover of its own wears its goods' pictures, as its page does (Shop.tsx): this many at most. */
const HOME_SHOTS = 3;

/** Resolve slots once per offer, before applying directory, search and catalog limits.
 * Unfiltered pages include a compact index for changes on the phone. */
export async function pickupAvailability(db: D1Database, now: number, filter?: PickupFilter, shopId?: string) {
  const { results } = await db.prepare(`
    SELECT f.id, f.kind, f.shop_id, s.slug, f.closes_at, f.slots, s.away_from, s.away_until,
      (SELECT json_group_array(area) FROM pickup_points WHERE offer_id = f.id) AS areas,
      EXISTS (SELECT 1 FROM delivery_rules WHERE offer_id = f.id AND kind = 'area') AS delivery,
      (SELECT json_group_object(slot_at, n) FROM (
        SELECT slot_at, COUNT(*) AS n FROM orders
        WHERE offer_id = f.id AND slot_at >= ${vancouverTime(vancouverDay(now), 0)} AND status != 'cancelled' GROUP BY slot_at
      )) AS taken
    FROM offers f JOIN shops s ON s.id = f.shop_id
    WHERE s.status = 'live' AND ${shopId ? "s.id = ?2" : "s.listed = 1"}
      AND f.status = 'open' AND f.closes_at > ?1 AND (f.opens_at IS NULL OR f.opens_at <= ?1) AND ${HAD(now)}
      AND EXISTS (SELECT 1 FROM items i WHERE i.offer_id = f.id AND (i.stock IS NULL OR i.stock - i.sold >= i.least)${onDay(filter?.day)})
  `).bind(now, ...(shopId ? [shopId] : [])).all<Row>();
  const windows: Record<string, PickupWindow> = {};
  const offers = new Map<string, PickupMatch>();
  const shops = new Map<string, PickupMatch>();
  for (const row of results) {
    const plan = slotPlanIn(row.slots);
    const taken = new Map(Object.entries<number>(JSON.parse(text(row.taken))).map(([at, n]) => [Number(at), n]));
    const source = {
      state: "open", closesAt: num(row.closes_at), inStock: true,
      points: (JSON.parse(text(row.areas)) as (string | null)[]).map(area => ({ area: area ?? undefined })),
      rules: row.delivery ? [{ kind: "area" }] : [],
      slots: plan ? slotDays(plan, now, taken, true, row.kind === "store" ? awayIn(row.away_from, row.away_until, "") : null) : null,
    };
    const match = pickupMatch(source, filter ?? {}, now);
    if (!match) continue;
    if (!filter) {
      windows[text(row.id)] = {
        shop: text(row.slug), closesAt: source.closesAt,
        areas: [...new Set(source.points.map(point => point.area || "other"))],
        delivery: !!row.delivery,
        times: source.slots?.flatMap(({ slots }) => slots.filter(slot => !slot.full).slice(0, 1)) ?? null,
      };
      if (!plan) continue;
    }
    offers.set(text(row.id), match);
    const id = text(row.shop_id);
    const previous = shops.get(id);
    if (!previous || (match.slot && (!previous.slot || match.slot.at < previous.slot.at))) shops.set(id, match);
  }
  return { offers, shops, windows: filter ? undefined : windows, filtered: !!filter, day: filter?.day };
}
/** 哪几天有 (T155): only the goods had on a day that's asked for (`i`: how the statement calls them). */
const onDay = (day: string | undefined, i = "i."): string => (day ? ` AND (${i}days = 0 OR ${i}days & ${1 << weekdayOf(day)})` : "");
type Availability = Awaited<ReturnType<typeof pickupAvailability>>;

/** One JSON parameter for all matching IDs, even beyond D1's parameter limit. */
function matching(available?: Availability, column = "f.id", shops = false) {
  if (!available?.filtered) return { sql: "", args: [] };
  const ids = Array.from((shops ? available.shops : available.offers).keys());
  return { sql: `AND ${column} IN (SELECT value FROM json_each(?))`, args: [JSON.stringify(ids)] };
}

/**
 * The tool's home: the group buys open now at live shops that are shown there, soonest to close
 * first (40 at most), then the ones put up ahead, soonest to open first (12 at most), each with
 * what its card says; those shops, the most badges first, then the newest (60 at most); and the
 * ones of them whose own goods take orders, in the same order (`stores`: their group buy's id).
 * Only what the group buys' and shops' own pages show already.
 *
 * `when`: the times goods can be had, being read. What's asked for waits for them only where a day, an area or a way is
 * picked (`narrow`: them, read), and the rest goes in two trips (T125): what there is, then what belongs to it.
 */
export async function homeBook(db: D1Database, now: number, when: Promise<Availability>, narrow?: Availability, weekly = false): Promise<{ offers: HomeOffer[]; shops: HomeShop[]; stores: { id: string; shopId: string; slug: string; name: string }[]; turns: Turn[] }> {
  const offersIn = matching(narrow);
  const listed = `SELECT f.id, f.title, f.closes_at, f.opens_at, f.roster, f.deals, s.demo, s.slug, s.name, ${S_KIND} FROM offers f JOIN shops s ON s.id = f.shop_id WHERE f.status = 'open' AND f.kind = 'group' AND f.closes_at > ?1 AND s.status = 'live' AND s.listed = 1 ${weekly ? "AND s.demo = 0" : ""} ${offersIn.sql}`;
  const [available, [taking, coming, { results: shopRows }]] = await Promise.all([when, db.batch<Row>([
    db.prepare(`${listed} AND (f.opens_at IS NULL OR f.opens_at <= ?1) ORDER BY f.closes_at LIMIT 40`).bind(now, ...offersIn.args),
    db.prepare(`${listed} AND f.opens_at > ?1 ORDER BY f.opens_at LIMIT ${HOME_SOON_MAX}`).bind(now, ...offersIn.args),
    shownShops(db, now, narrow, weekly),
  ])]);
  const rows = [...taking.results, ...coming.results].sort(examplesLast);
  // (what buyers say about each: its stars added up, how many reviews)
  const saying = reviewSums(db, shopRows.map((row) => text(row.id)));
  const [said, facts, worn, storeWays, goodsOfThem] = await Promise.all([
    saying,
    shopFactsOf(db, shopRows.map(badgeInput), now, saying),
    wornBy(db, now, shopRows.filter((row) => !lookOf(text(row.look)).cover).map((row) => text(row.id)), narrow),
    waysOf(db, shopRows.map((row) => text(row.store_id)).filter(Boolean)),
    facesOf(db, rows.map((row) => text(row.id)), !!narrow),
  ]);
  const badges = new Map([...facts].map(([id, each]) => [id, shopBadges(each)]));
  inTurn(shopRows, badges, now);
  const open = new Map<string, number>();
  // (定时开团: one still to open isn't one open now)
  for (const row of rows) if (opened(row, now)) open.set(text(row.slug), (open.get(text(row.slug)) ?? 0) + 1);
  const shops = shopRows.map((row): HomeShop => {
    const look = lookOf(text(row.look));
    const earned = badges.get(text(row.id)) ?? [];
    const health = earned.find((badge) => badge.id === "health")?.level ?? 0;
    const count = earned.filter((badge) => badge.level > 0).length;
    return { pickup: available.shops.get(text(row.id)), demo: num(row.demo) === 1, slug: text(row.slug), name: text(row.name), kind: row.kind as ShopKind, about: text(row.about), tagline: text(row.tagline), cover: look.cover, logo: look.logo, color: look.color, since: num(row.created_at), open: open.get(text(row.slug)) ?? 0, ...sumsOf(said.get(text(row.id))), ...(health ? { health: health as 1 | 2 } : {}), ...(count ? { badges: count } : {}), ...(awayNow(row, now) ? { away: text(row.away_until) } : {}), ways: null, shots: [] };
  });
  for (const shop of shops) if (worn.has(shop.slug)) shop.shots = worn.get(shop.slug)!.slice(0, HOME_SHOTS);
  // how each shop's own goods get to the buyer, while they take orders
  for (const [index, shop] of shops.entries()) {
    const id = text(shopRows[index].store_id);
    if (id && (!narrow || narrow.offers.has(id))) shop.ways = storeWays.get(id) ?? null;
  }
  const stores = shopRows.map((row) => ({ id: text(row.store_id), shopId: text(row.id), slug: text(row.slug), name: text(row.name) })).filter(({ id }) => id && (!narrow || narrow.offers.has(id)));
  const [items, points, rules, orders] = goodsOfThem;
  const of = <T>(list: Row[], id: string, pick: (row: Row) => T): T[] => list.filter((row) => row.offer_id === id).map(pick);
  const offers = rows.map((row): HomeOffer => {
    const id = text(row.id);
    const goods = of(items.results, id, (item) => ({ name: text(item.name), unit: item.unit as Unit, photo: typeof item.photo === "string" && PHOTO_RE.test(item.photo) ? item.photo : null }));
    const areas = of(rules.results, id, (rule) => ({ label: text(rule.label), freeFrom: rule.free_from === null ? null : num(rule.free_from) }));
    const free = areas.map((area) => area.freeFrom).filter((cents): cents is number => cents !== null);
    return {
      id,
      pickup: available.offers.get(id),
      title: text(row.title),
      closesAt: num(row.closes_at),
      opensAt: opened(row, now) ? null : num(row.opens_at),
      demo: num(row.demo) === 1,
      shop: { slug: text(row.slug), name: text(row.name), kind: row.kind as ShopKind },
      orders: row.roster === "off" ? null : num(of(orders.results, id, (count) => count.n)[0] ?? 0),
      photo: goods.find((item) => item.photo)?.photo ?? null,
      // (each good once, whatever its options)
      goods: [...new Set(goods.map((item) => item.name))].slice(0, 12),
      // (a good's options are one good, here and below, as in the title: src/engine/title.ts)
      items: new Set(goods.map((item) => item.name)).size,
      weighed: goods.some((item) => weighed(item.unit)),
      pickups: num(of(points.results, id, (count) => count.n)[0] ?? 0),
      areas: areas.map((area) => area.label),
      freeFrom: free.length ? Math.min(...free) : null,
      // (its first 满减, the least goods it needs)
      spend: spendSteps(dealsIn(row.deals, MONEY_MAX))[0] ?? null,
    };
  });
  return { offers, shops, stores, turns: shopRows.map(turnOf) };
}

/** The shops shown on the site (at most this many; the newest, past that), and in what order they come. */
const SHOPS_SHOWN = 60;
const shownShops = (db: D1Database, now: number, narrow?: Availability, weekly = false): D1PreparedStatement => {
  const shopsIn = matching(narrow, "id", true);
  return db
    .prepare(`SELECT id, slug, name, ${KIND}, about, tagline, look, demo, answers, created_at, permit, permits, permit_checked_at, away_from, away_until,
      (SELECT f.id FROM offers f WHERE f.shop_id = shops.id AND f.kind = 'store' AND f.status = 'open' AND ${HAD(now, "shops")}) AS store_id
      FROM shops WHERE status = 'live' AND listed = 1 ${weekly ? "AND demo = 0" : ""} ${shopsIn.sql} ORDER BY created_at DESC LIMIT ${SHOPS_SHOWN}`)
    .bind(...shopsIn.args);
};
/** 示例店 after the real ones, whatever else. */
const examplesLast = (a: Row, b: Row): number => num(a.demo) - num(b.demo);
/** 休息几天 (T112): it's away today. */
const awayNow = (row: Row, now: number): boolean => isAway(awayIn(row.away_from, row.away_until, ""), now);
/** 勋章 (T75; Steve: "勋章多的店在首页靠前"): the more a shop has earned, the sooner it comes, one that's away today after those that aren't; then the newest. */
function inTurn(rows: Row[], badges: ReadonlyMap<string, ReturnType<typeof shopBadges>>, now: number): void {
  const score = (row: Row) => badgeScore(badges.get(text(row.id)) ?? []);
  rows.sort((a, b) => examplesLast(a, b) || Number(awayNow(a, now)) - Number(awayNow(b, now)) || score(b) - score(a));
}
/** A shop in its turn: who it is, what kind, and whether it's an example. */
export interface Turn {
  id: string;
  kind: ShopKind;
  demo: boolean;
}
const turnOf = (row: Row): Turn => ({ id: text(row.id), kind: row.kind as ShopKind, demo: num(row.demo) === 1 });
/** …by themselves, for the later pages of home's goods (home has them with everything else it reads). */
export async function shopTurns(db: D1Database, now: number, narrow?: Availability): Promise<Turn[]> {
  const { results } = await shownShops(db, now, narrow).all<Row>();
  const facts = await shopFactsOf(db, results.map(badgeInput), now, reviewSums(db, results.map((row) => text(row.id))));
  inTurn(results, new Map([...facts].map(([id, each]) => [id, shopBadges(each)])), now);
  return results.map(turnOf);
}

/** 全部商品 on home, a page: so many tiles (a good with its options is one). */
export const GOODS_PAGE = 24;
type FoundGood = { offerId: string; store: boolean; shop: { slug: string; name: string; kind: ShopKind } } & ShopGood;
/**
 * 全部商品 (T129; Steve, 2026-12-24: "这样首页就只有各种商品"): every good that can be had now at the shops shown, their own and
 * their group buys', from the `from`th tile on. One of each shop's in turn, in the shops' order (`turns`), so no shop
 * fills the page; of a shop's, the most sold first, then as its merchant put them; those without a picture after all
 * those with one, and 示例店's after all the real ones'. A good that's in the shop's own list and in a group buy of its
 * too is there once, as its own.
 */
export async function goodsInTurn(db: D1Database, turns: readonly Turn[], now: number, from = 0, available?: Availability): Promise<{ goods: FoundGood[]; total: number; /** the shop of each group buy they're in */ whose: Map<string, string> }> {
  if (!turns.length) return { goods: [], total: 0, whose: new Map() };
  const allow = matching(available);
  const had = goodsHad(now, allow.sql.replace("?", "?4") + onDay(available?.day));
  const { results } = await db
    .prepare(
      // (one SELECT with others in it and no WITH: together.ts sends those in one trip with whatever else is asked for)
      `SELECT page.total, page.shop_id, i.offer_id, i.id, i.name, i.variant, i.pack, i.meal, i.section, i.price, i.compare_at, i.sale_price, i.sale_from, i.sale_until, i.multi_n, i.multi_pct, i.days, i.daily, COALESCE(i.weight_unit, i.unit) AS unit, i.photo, i.step, i.least, i.stock, i.sold, i.per_buyer, page.offer_kind, s.slug, s.name AS shop_name, ${S_KIND}
       FROM (
         SELECT *, ROW_NUMBER() OVER (PARTITION BY shop_id ORDER BY pictured DESC, sold DESC, offer_kind = 'store' DESC, pos, one) AS round, COUNT(*) OVER () AS total
         FROM (
           SELECT t.key AS turn, s.demo, f.shop_id, f.id AS offer_id, f.kind AS offer_kind, i.name, CASE WHEN COALESCE(i.variant, '') = '' THEN i.id ELSE '' END AS one,
             FIRST_VALUE(f.id) OVER (PARTITION BY s.id, i.name ORDER BY f.kind = 'store' DESC, f.closes_at, f.id) AS said_in,
             MAX(i.photo IS NOT NULL) AS pictured, SUM(i.sold) AS sold, MIN(i.pos) AS pos
           FROM json_each(?2) t JOIN shops s ON s.id = t.value JOIN offers f ON f.shop_id = s.id JOIN items i ON i.offer_id = f.id
           WHERE ${had}
           GROUP BY f.id, one, i.name
         ) WHERE offer_id = said_in ORDER BY demo, pictured DESC, round, turn LIMIT ${GOODS_PAGE} OFFSET ?3
       ) page JOIN shops s ON s.id = page.shop_id JOIN items i ON i.offer_id = page.offer_id AND i.name = page.name AND (i.id = page.one OR (page.one = '' AND COALESCE(i.variant, '') != ''))${onDay(available?.day)}
       ORDER BY page.demo, page.pictured DESC, page.round, page.turn, i.pos`,
    )
    .bind(now, JSON.stringify(turns.map((turn) => turn.id)), from, ...allow.args)
    .all<Row>();
  return { goods: results.map((row) => foundGood(row, now)), total: num(results[0]?.total), whose: new Map(results.map((row) => [text(row.offer_id), text(row.shop_id)])) };
}
/** What can be had this moment: `f` a list taking orders, `s` its shop, `i` a good some of which is left (`?1`: now). */
export const goodsHad = (now: number, narrow: string): string => `f.status = 'open' AND (f.kind = 'store' OR f.closes_at > ?1) AND ${OPENED.replace("?", "?1")} AND ${HAD(now)} AND (i.stock IS NULL OR i.stock - i.sold >= i.least) ${narrow}`;
/** …the kinds of shop that have some, for home's row of them. */
export async function kindsSelling(db: D1Database, turns: readonly Turn[], now: number, available?: Availability): Promise<ShopKind[]> {
  if (!turns.length) return [];
  const allow = matching(available);
  const { results } = await db
    .prepare(`SELECT s.id FROM json_each(?2) t JOIN shops s ON s.id = t.value WHERE EXISTS (SELECT 1 FROM offers f JOIN items i ON i.offer_id = f.id WHERE f.shop_id = s.id AND ${goodsHad(now, allow.sql.replace("?", "?3") + onDay(available?.day))})`)
    .bind(now, JSON.stringify(turns.map((turn) => turn.id)), ...allow.args)
    .all<Row>();
  const selling = new Set(results.map((row) => text(row.id)));
  return [...new Set(turns.filter((turn) => selling.has(turn.id)).map((turn) => turn.kind))];
}
const foundGood = (row: Row, now: number): FoundGood => ({ offerId: text(row.offer_id), store: row.offer_kind === "store", shop: { slug: text(row.slug), name: text(row.shop_name), kind: row.kind as ShopKind }, ...shopGoodOf(row, now) });

/**
 * The pictures a shop with no cover of its own wears, by its address: its goods', as its page wears them (Shop.tsx): its own
 * goods, those still to be had first, then the first of each group buy's, those open now (soonest to close first) before
 * those to come (soonest to open first); a few more than shown, for pictures two goods share.
 */
async function wornBy(db: D1Database, now: number, bare: readonly string[], narrow?: Availability): Promise<Map<string, string[]>> {
  const worn = new Map<string, string[]>();
  if (!bare.length) return worn;
  const offersIn = matching(narrow);
  const { results } = await db
    .prepare(
      `SELECT slug, photo FROM (
         SELECT slug, photo, ROW_NUMBER() OVER (PARTITION BY slug ORDER BY rank, gone, due, offer_id, pos) AS k FROM (
           SELECT s.slug, f.kind, f.id AS offer_id, i.photo, i.pos,
             ROW_NUMBER() OVER (PARTITION BY f.id ORDER BY i.pos) AS nth,
             CASE WHEN f.kind = 'store' THEN 0 WHEN f.opens_at IS NULL OR f.opens_at <= ?1 THEN 1 ELSE 2 END AS rank,
             CASE WHEN f.kind = 'store' AND i.stock IS NOT NULL AND i.stock - i.sold < COALESCE(i.least, 0) THEN 1 ELSE 0 END AS gone,
             CASE WHEN f.opens_at IS NOT NULL AND f.opens_at > ?1 THEN f.opens_at ELSE f.closes_at END AS due
           FROM items i JOIN offers f ON f.id = i.offer_id JOIN shops s ON s.id = f.shop_id
           WHERE s.id IN (${bare.map((_, n) => `?${n + 2}`).join(", ")}) AND f.status = 'open' AND i.photo IS NOT NULL AND (f.kind = 'store' OR (f.kind = 'group' AND f.closes_at > ?1))
             ${offersIn.sql} ${narrow ? "AND (i.stock IS NULL OR i.stock - i.sold >= i.least)" : ""}
         ) WHERE kind = 'store' OR nth = 1
       ) WHERE k <= ${HOME_SHOTS * 3} ORDER BY slug, k`,
    )
    .bind(now, ...bare, ...offersIn.args)
    .all<Row>();
  for (const row of results) {
    const list = worn.get(text(row.slug)) ?? [];
    if (typeof row.photo === "string" && PHOTO_RE.test(row.photo) && !list.includes(row.photo)) worn.set(text(row.slug), [...list, row.photo]);
  }
  return worn;
}

/** How these shops' own goods get to the buyer, by their group buy. (The 60 cards on home at most: every listed shop's could be more than D1's 100 parameters.) */
async function waysOf(db: D1Database, ids: readonly string[]): Promise<Map<string, HomeShop["ways"]>> {
  if (!ids.length) return new Map();
  const marks = ids.map(() => "?").join(", ");
  const [points, rules] = await db.batch<Row>([
    db.prepare(`SELECT offer_id, COUNT(*) AS n FROM pickup_points WHERE offer_id IN (${marks}) GROUP BY offer_id`).bind(...ids),
    db.prepare(`SELECT offer_id, kind, label FROM delivery_rules WHERE offer_id IN (${marks}) ORDER BY offer_id, pos`).bind(...ids),
  ]);
  return new Map(ids.map((id) => {
    const its = rules.results.filter((rule) => rule.offer_id === id);
    return [id, { pickups: num(points.results.find((count) => count.offer_id === id)?.n ?? 0), areas: its.filter((rule) => rule.kind !== "post").map((rule) => text(rule.label)), post: its.some((rule) => rule.kind === "post") }];
  }));
}

/** What the cards of these group buys on home say of them: their goods, how many places to pick up at, where they're delivered, how many orders. */
async function facesOf(db: D1Database, ids: readonly string[], inStock: boolean): Promise<{ results: Row[] }[]> {
  if (!ids.length) return Array.from({ length: 4 }, () => ({ results: [] }));
  const marks = ids.map(() => "?").join(", ");
  return db.batch<Row>([
    db.prepare(`SELECT offer_id, name, COALESCE(weight_unit, unit) AS unit, photo FROM items WHERE offer_id IN (${marks}) ${inStock ? "AND (stock IS NULL OR stock - sold >= least)" : ""} ORDER BY offer_id, pos`).bind(...ids),
    db.prepare(`SELECT offer_id, COUNT(*) AS n FROM pickup_points WHERE offer_id IN (${marks}) GROUP BY offer_id`).bind(...ids),
    db.prepare(`SELECT offer_id, label, free_from FROM delivery_rules WHERE offer_id IN (${marks}) ORDER BY offer_id, pos`).bind(...ids),
    db.prepare(`SELECT offer_id, orders AS n FROM offer_tally WHERE offer_id IN (${marks})`).bind(...ids),
  ]);
}

/** …by the shop's address. */
export async function storeAt(db: D1Database, slug: string): Promise<{ id: string; status: OfferStatus } | null> {
  const row = await db.prepare("SELECT id, status FROM offers WHERE shop_id = (SELECT id FROM shops WHERE slug = ?) AND kind = 'store'").bind(slug).first<Row>();
  return row ? { id: text(row.id), status: row.status as OfferStatus } : null;
}

/** A shop's group buys as anyone may see them (no drafts), the one that closes last first. */
export async function shopOffers(db: D1Database, shopId: string, available?: Availability): Promise<Offer[]> {
  const allow = matching(available, "id");
  const rows = (await db.prepare(`SELECT id, shop_id, kind, title, note, status, closes_at, opens_at, roster, arrived_at, arrived_note FROM offers WHERE shop_id = ? AND status != 'draft' AND kind = 'group' ${allow.sql} ORDER BY closes_at DESC LIMIT 30`).bind(shopId, ...allow.args).all<Row>()).results;
  return rows.map((row) => ({ id: text(row.id), shopId: text(row.shop_id), kind: "group" as const, title: text(row.title), note: text(row.note), status: row.status as OfferStatus, closesAt: num(row.closes_at), opensAt: numOrNull(row.opens_at), roster: row.roster as Roster, arrived: arrivedOf(row) }));
}

/** A shop's own goods (its group buy of the kind "store"), if it has them: their id and whether they're taking orders. */
export async function storeOf(db: D1Database, shopId: string): Promise<{ id: string; status: OfferStatus } | null> {
  const row = await db.prepare("SELECT id, status FROM offers WHERE shop_id = ? AND kind = 'store'").bind(shopId).first<Row>();
  return row ? { id: text(row.id), status: row.status as OfferStatus } : null;
}

/** Start a shop's own goods: empty, not taking orders yet, closing never (src/engine/offer.ts STORE_CLOSES), no list of who's in. Its id, the new one or the one there was. */
export async function insertStore(db: D1Database, shopId: string, id: string, now: number): Promise<string> {
  await db.prepare("INSERT OR IGNORE INTO offers (id, shop_id, kind, title, note, status, closes_at, roster, created_at) VALUES (?, ?, 'store', ?, '', 'draft', ?, 'off', ?)").bind(id, shopId, STORE_TITLE, STORE_CLOSES, now).run();
  return (await storeOf(db, shopId))?.id ?? id;
}

/** An item's row as a shop's good: what a tap adds, the least and the most one buyer can take now, whether it can be had. */
function shopGoodOf(row: Row, now: number): ShopGood {
  const step = Math.max(1, num(row.step));
  // the most one buyer can take now, in whole steps (as the goods' page works it out)
  let most = QTY_MAX;
  if (row.stock !== null && row.stock !== undefined) most = Math.min(most, num(row.stock) - num(row.sold));
  if (row.per_buyer !== null && row.per_buyer !== undefined) most = Math.min(most, num(row.per_buyer));
  // (每天最多做几份, T156: an order is for one day)
  const aDay = perDay({ stock: numOrNull(row.stock), daily: numOrNull(row.daily) }) ? num(row.daily) : 0;
  if (aDay) most = Math.min(most, aDay);
  return {
    id: text(row.id),
    name: text(row.name),
    variant: text(row.variant),
    section: text(row.section),
    // (on sale, its sale's price, its price struck through: src/engine/sale.ts)
    ...pricedAt({ price: num(row.price), compareAt: numOrNull(row.compare_at), sale: saleOf(row), pack: text(row.pack) }, now),
    multi: multiFrom(row.multi_n, row.multi_pct),
    ...(row.meal ? { meal: mealOf(row.meal) } : {}),
    ...onDays(row.days),
    ...(aDay ? { aDay } : {}),
    ...(row.about ? { detail: text(row.about) } : {}),
    unit: row.unit as Unit,
    photo: typeof row.photo === "string" && PHOTO_RE.test(row.photo) ? row.photo : null,
    // (sold out: what's left is less than one may take)
    left: row.stock === null || row.stock === undefined || num(row.stock) - num(row.sold) >= num(row.least),
    step,
    least: num(row.least),
    most: Math.max(0, Math.floor(most / step) * step),
  };
}

/** The goods of these group buys (a shop's own: its page and home show them as a grid), each with its picture, price and unit, in their order. */
export async function goodsOf(db: D1Database, offerIds: string[], limit: number, now: number, after = "", ids?: string[], /** only what can be had, and on that day where one's said */ asked?: PickupFilter): Promise<({ offerId: string } & ShopGood)[]> {
  if (!offerIds.length) return [];
  // (its words: enough for the line under its price, in either language)
  const { results } = await db
    .prepare(`SELECT offer_id, id, name, variant, pack, meal, section, substr(detail, 1, 160) AS about, price, compare_at, sale_price, sale_from, sale_until, multi_n, multi_pct, days, daily, COALESCE(weight_unit, unit) AS unit, photo, step, least, stock, sold, per_buyer FROM items WHERE offer_id IN (${offerIds.map(() => "?").join(", ")})
      ${asked ? `AND (stock IS NULL OR stock - sold >= least)${onDay(asked.day, "")}` : ""}
      ${after ? "AND (pos, id) > (SELECT pos, id FROM items WHERE offer_id = ? AND id = ?)" : ""}
      ${ids ? "AND id IN (SELECT value FROM json_each(?))" : ""}
      ORDER BY offer_id, pos, id LIMIT ?`)
    .bind(...offerIds, ...(after ? [offerIds[0], after] : []), ...(ids ? [JSON.stringify(ids)] : []), limit)
    .all<Row>();
  return results.map((row) => ({ offerId: text(row.offer_id), ...shopGoodOf(row, now) }));
}

/** The most characters put in another's place: a database's expression may be a hundred deep, each of these makes it one deeper, and the rest of the search is sixty. (More only in a search of four long words: then the rare ones are left as they are.) */
const WRITINGS_MAX = 28;
/**
 * How a text of the database is compared with these (T127, src/engine/alike.ts; they're in simplified characters): its
 * traditional characters, those of them that matter here, count as the simplified ones, so 餃子 is found by 饺子, and letters
 * with a mark as the letters they are (T228). The characters come from the table, never from what's typed, so they stand in
 * the SQL as they are.
 */
function comparedWith(texts: readonly string[]): (expr: string) => string {
  const pairs = writings(texts).slice(0, WRITINGS_MAX);
  return (expr) => pairs.reduce((inner, [other, char]) => `replace(${inner}, '${other}', '${char === "'" ? "''" : char}')`, `lower(${expr})`);
}

/**
 * Goods taking orders now at the shops shown on home, found by what's typed: each of its words
 * somewhere in the good's name, option, part of the list or words, or its shop's name. The best
 * first: its name starting with all that's typed, then holding it, then calling it something else (土豆, 薯仔), then
 * holding more of its words (typing 饺子 finds every dumpling before the pancakes of a shop called 阿梅家的饺子); what can
 * be had before what can't; then the most sold. Each is looked for in its translation too (T82, src/server/words.ts):
 * "dumplings" finds 手工水饺. Traditional and simplified characters are the same here (T127).
 */
export async function findGoods(db: D1Database, words: string[], whole: string, now: number, limit: number, shopToo = true, available?: Availability): Promise<FoundGood[]> {
  // (what's bound, each value once: a statement takes a hundred)
  const bound: (string | number)[] = [];
  const put = (value: string | number): string => `?${(bound.indexOf(value) + 1) || bound.push(value)}`;
  const at = put(now);
  const allow = matching(available);
  const typed = plainOf(whole);
  // Chinese names that omit 子 or 儿 (包子, 鲜肉包): every full match also contains the stem. Filter once, then put full
  // matches (elsewhere than in the name too) first before applying the limit. Leave suggested terms and mixed queries alone.
  const shorten = shopToo && /^\p{Script=Han}+[子儿]$/u.test(typed);
  const terms = shorten ? [typed.slice(0, -1)] : words.map(plainOf);
  const called = otherNames(typed);
  const ways = terms.map((term) => [term, ...(shorten ? called : otherNames(term))]);
  const compared = comparedWith([typed, ...called, ...ways.flat()]);
  // (instr, not LIKE: D1 refuses a LIKE pattern over 50 bytes, 16 Chinese characters typed)
  const has = (expr: string, any: readonly string[]): string => `(${any.map((one) => `instr(${expr}, ${put(one)}) > 0`).join(" OR ")})`;
  // (shopToo false, for 聪明搜索's words: only the good's own words, or a shop called 乐乐包子 brings all its goods)
  const said = compared(`i.name || ' ' || COALESCE(wn.said, '') || ' ' || COALESCE(i.variant, '') || ' ' || COALESCE(i.section, '') || ' ' || COALESCE(i.detail, '')${shopToo ? " || ' ' || s.name" : ""}`);
  const where = (any: readonly string[]): string => `(${has(said, any)}
    OR EXISTS (SELECT 1 FROM words w WHERE w.shop_id = s.id AND w.src IN (i.variant, i.section, i.detail${shopToo ? ", s.name" : ""}) AND ${has(compared("w.said"), any)}))`;
  const named = compared("i.name || ' ' || COALESCE(wn.said, '')");
  const { results } = await db
    .prepare(
      `SELECT i.offer_id, i.id, i.name, i.variant, i.pack, i.meal, i.section, i.price, i.compare_at, i.sale_price, i.sale_from, i.sale_until, i.multi_n, i.multi_pct, i.days, i.daily, COALESCE(i.weight_unit, i.unit) AS unit, i.photo, i.step, i.least, i.stock, i.sold, i.per_buyer, f.kind AS offer_kind, s.slug, s.name AS shop_name, ${S_KIND}
       FROM items i JOIN offers f ON f.id = i.offer_id JOIN shops s ON s.id = f.shop_id LEFT JOIN words wn ON wn.shop_id = s.id AND wn.src = i.name
       WHERE s.status = 'live' AND s.listed = 1 AND f.status = 'open' AND (f.kind = 'store' OR f.closes_at > ${at}) AND ${OPENED.replace("?", at)} AND ${HAD(now)} AND ${ways.map(where).join(" AND ")}
         ${allow.args.length ? allow.sql.replace("?", put(allow.args[0])) : ""} ${available?.filtered ? "AND (i.stock IS NULL OR i.stock - i.sold >= i.least)" : ""}${onDay(available?.day)}
       ORDER BY CASE instr(${named}, ${put(typed)}) WHEN 1 THEN 0 WHEN 0 THEN ${called.length ? `CASE WHEN ${has(named, called)} THEN 2 ELSE 3 END` : "3"} ELSE 1 END, ${terms.map((term) => has(named, [term])).join(" + ")} DESC, ${shorten ? `${where([typed])} DESC,` : ""} (i.stock IS NOT NULL AND i.stock - i.sold < i.least), i.sold DESC, s.created_at DESC, i.pos
       LIMIT ${put(limit)}`,
    )
    .bind(...bound)
    .all<Row>();
  return results.map((row) => foundGood(row, now));
}

/**
 * 为你推荐 on home (src/engine/foryou.ts): from what a phone remembers (its orders that held, the
 * shops and goods it kept), the goods taking orders now at those shops that can be had, the likeliest
 * first, each with why. Shops that aren't live say nothing; forty shops at most are looked at.
 */
export async function forYouGoods(
  db: D1Database,
  phone: { codes: string[]; slugs: string[]; goods: { offerId: string; itemId: string }[] },
  now: number,
): Promise<ForYouPage["goods"]> {
  const offers = [...new Set(phone.goods.map((good) => good.offerId))];
  const marks = (list: readonly unknown[]) => list.map(() => "?").join(", ");
  const none = db.prepare("SELECT 1 WHERE 0");
  const [bought, shops, keptItems] = await db.batch<Row>([
    phone.codes.length
      ? db.prepare(`SELECT f.shop_id, l.name FROM order_items l JOIN orders o ON o.code = l.order_code JOIN offers f ON f.id = o.offer_id WHERE o.code IN (${marks(phone.codes)}) AND o.status != 'cancelled'`).bind(...phone.codes)
      : none,
    phone.slugs.length ? db.prepare(`SELECT id FROM shops WHERE slug IN (${marks(phone.slugs)}) AND status = 'live'`).bind(...phone.slugs) : none,
    offers.length ? db.prepare(`SELECT i.offer_id, i.id, i.name, f.shop_id FROM items i JOIN offers f ON f.id = i.offer_id WHERE i.offer_id IN (${marks(offers)}) LIMIT 2000`).bind(...offers) : none,
  ]);
  const remembered: Remembered = { bought: new Map(), kept: new Map(), keptGoods: new Set(phone.goods.map((good) => `${good.offerId}:${good.itemId}`)), keptShops: new Set(shops.results.map((row) => text(row.id))) };
  const add = (map: Map<string, Set<string>>, shop: string, name: string) => map.set(shop, (map.get(shop) ?? new Set()).add(baseName(name)));
  for (const row of bought.results) add(remembered.bought, text(row.shop_id), text(row.name));
  for (const row of keptItems.results) if (remembered.keptGoods.has(`${text(row.offer_id)}:${text(row.id)}`)) add(remembered.kept, text(row.shop_id), text(row.name));
  const shopIds = [...new Set([...remembered.bought.keys(), ...remembered.kept.keys(), ...remembered.keptShops])].slice(0, FOR_YOU_SHOPS);
  if (!shopIds.length) return [];
  const { results } = await db
    .prepare(
      `SELECT i.offer_id, i.id, i.name, i.variant, i.pack, i.meal, i.section, i.price, i.compare_at, i.sale_price, i.sale_from, i.sale_until, i.multi_n, i.multi_pct, i.days, i.daily, COALESCE(i.weight_unit, i.unit) AS unit, i.photo, i.step, i.least, i.stock, i.sold, i.per_buyer, i.created_at AS added_at,
         (i.sale_price IS NOT NULL AND i.sale_price < i.price AND i.sale_from <= ?1 AND i.sale_until > ?1) AS on_sale, f.kind AS offer_kind, s.id AS shop_id, s.slug, s.name AS shop_name
       FROM items i JOIN offers f ON f.id = i.offer_id JOIN shops s ON s.id = f.shop_id
       WHERE s.id IN (${shopIds.map((_, n) => `?${n + 2}`).join(", ")}) AND s.status = 'live' AND f.status = 'open' AND (f.kind = 'store' OR f.closes_at > ?1) AND (f.opens_at IS NULL OR f.opens_at <= ?1) AND ${HAD(now)}
         AND (i.stock IS NULL OR i.stock - i.sold >= i.least)
       ORDER BY i.sold DESC, i.pos LIMIT 400`,
    )
    .bind(now, ...shopIds)
    .all<Row>();
  const candidates = results.map((row) => ({ row, offerId: text(row.offer_id), id: text(row.id), name: text(row.name), shopId: text(row.shop_id), onSale: num(row.on_sale) === 1, addedAt: num(row.added_at), pictured: !!row.photo, sold: num(row.sold) }));
  return forYouOrder(candidates, remembered, now).map(({ row, why }) => ({
    offerId: text(row.offer_id),
    store: row.offer_kind === "store",
    shop: { slug: text(row.slug), name: text(row.shop_name) },
    ...shopGoodOf(row, now),
    why,
  }));
}
/** The shops 为你推荐 looks at, at most. */
const FOR_YOU_SHOPS = 40;

/**
 * 限时特价 on home: goods on sale this moment at the shops shown there that can be had, a group buy's
 * while it takes orders and a shop's own any day; the soonest to end first (a group buy's sale ends
 * for its buyers when it closes, so that's when it's said to end).
 */
export async function saleGoods(db: D1Database, now: number, limit: number, available?: Availability): Promise<({ offerId: string; store: boolean; shop: { slug: string; name: string } } & ShopGood)[]> {
  const allow = matching(available);
  const { results } = await db
    .prepare(
      `SELECT i.offer_id, i.id, i.name, i.variant, i.pack, i.meal, i.section, i.price, i.compare_at, i.sale_price, i.sale_from, i.sale_until, i.multi_n, i.multi_pct, i.days, i.daily, COALESCE(i.weight_unit, i.unit) AS unit, i.photo, i.step, i.least, i.stock, i.sold, i.per_buyer, f.kind AS offer_kind, f.closes_at, s.slug, s.name AS shop_name
       FROM items i JOIN offers f ON f.id = i.offer_id JOIN shops s ON s.id = f.shop_id
       WHERE s.status = 'live' AND s.listed = 1 AND f.status = 'open' AND (f.kind = 'store' OR f.closes_at > ?) AND ${OPENED} AND ${HAD(now)}
         AND i.sale_price IS NOT NULL AND i.sale_price < i.price AND i.sale_from <= ? AND i.sale_until > ?
         AND (i.stock IS NULL OR i.stock - i.sold >= i.least)${onDay(available?.day)}
         ${allow.sql}
       ORDER BY CASE WHEN f.kind = 'store' THEN i.sale_until ELSE MIN(i.sale_until, f.closes_at) END, s.created_at DESC, i.offer_id, i.pos
       LIMIT ?`,
    )
    .bind(now, now, now, now, ...allow.args, limit)
    .all<Row>();
  return results.map((row) => {
    const good = shopGoodOf(row, now);
    const store = row.offer_kind === "store";
    // (a group buy closing before its sale ends: the sale ends then, for its buyers)
    const sale = good.sale && !store ? { ...good.sale, until: Math.min(good.sale.until, num(row.closes_at)) } : good.sale;
    return { offerId: text(row.offer_id), store, shop: { slug: text(row.slug), name: text(row.shop_name) }, ...good, sale };
  });
}

/** Each of these group buys' first picture and the names of its first goods (its card on the shop's page). */
export async function offerFaces(db: D1Database, ids: string[], inStock = false): Promise<Map<string, { photo: string | null; goods: string[] }>> {
  const faces = new Map<string, { photo: string | null; goods: string[] }>(ids.map((id) => [id, { photo: null, goods: [] }]));
  if (!ids.length) return faces;
  const { results } = await db.prepare(`SELECT offer_id, name, photo FROM items WHERE offer_id IN (${ids.map(() => "?").join(", ")}) ${inStock ? "AND (stock IS NULL OR stock - sold >= least)" : ""} ORDER BY offer_id, pos`).bind(...ids).all<Row>();
  for (const row of results) {
    const face = faces.get(text(row.offer_id));
    if (!face) continue;
    // (each good once, whatever its options)
    if (face.goods.length < 6 && !face.goods.includes(text(row.name))) face.goods.push(text(row.name));
    if (!face.photo && typeof row.photo === "string" && PHOTO_RE.test(row.photo)) face.photo = row.photo;
  }
  return faces;
}

/** One of the shop's accounts: those that run it, and its helpers. */
export async function isMember(db: D1Database, shopId: string, email: string): Promise<boolean> {
  return (await db.prepare("SELECT 1 AS yes FROM shop_members WHERE shop_id = ? AND email = ?").bind(shopId, email).first()) !== null;
}
function storedRights(value: unknown): readonly Right[] {
  try {
    return readRights(JSON.parse(text(value))) ?? CLERK;
  } catch {
    return CLERK;
  }
}

export function membership(row: Row): { role: MemberRole; rights: readonly Right[] } {
  return row.role === "full" ? { role: "full", rights: RIGHTS } : { role: "helper", rights: storedRights(row.rights) };
}

export async function memberRole(db: D1Database, shopId: string, email: string) {
  const row = await db.prepare("SELECT role, rights FROM shop_members WHERE shop_id = ? AND email = ?").bind(shopId, email).first<Row>();
  return row ? membership(row) : null;
}
/** …at the shop of this address, or of this group buy: asked for along with it (T125). */
export async function memberBySlug(db: D1Database, slug: string, email: string) {
  const row = await db.prepare("SELECT role, rights FROM shop_members WHERE shop_id = (SELECT id FROM shops WHERE slug = ?) AND email = ?").bind(slug, email).first<Row>();
  return row ? membership(row) : null;
}
export async function memberByOffer(db: D1Database, offerId: string, email: string) {
  const row = await db.prepare("SELECT role, rights FROM shop_members WHERE shop_id = (SELECT shop_id FROM offers WHERE id = ?) AND email = ?").bind(offerId, email).first<Row>();
  return row ? membership(row) : null;
}

// ---------- 店员账号 (src/engine/helpers.ts) ----------

/** A shop's helpers, in the order they were added. */
export async function helpersOf(db: D1Database, shopId: string): Promise<Helper[]> {
  const { results } = await db.prepare("SELECT email, added_at, rights FROM shop_members WHERE shop_id = ? AND role = 'helper' ORDER BY added_at, rowid").bind(shopId).all<Row>();
  return results.map((row) => ({ email: text(row.email), addedAt: num(row.added_at), rights: storedRights(row.rights) }));
}
/** The accounts that run a shop, all of them. */
export async function fullMembers(db: D1Database, shopId: string): Promise<string[]> {
  return (await db.prepare("SELECT email FROM shop_members WHERE shop_id = ? AND role = 'full'").bind(shopId).all<{ email: string }>()).results.map((row) => row.email);
}
/** An account becomes a shop's helper (one that is already stays as it was). */
export async function addHelper(db: D1Database, shopId: string, email: string, now: number, rights: readonly Right[]): Promise<void> {
  await db.prepare("INSERT OR IGNORE INTO shop_members (shop_id, email, added_at, role, rights) VALUES (?, ?, ?, 'helper', ?)").bind(shopId, email, now, JSON.stringify(rights)).run();
}

/**
 * A helper taken out (null), or what they may do as `say` has it, given what it was. The role is matched in the write itself,
 * even if the account was just promoted; so is what it was, so that of two changes at once neither undoes the other.
 */
export async function changeHelper(db: D1Database, shopId: string, email: string, say: ((was: readonly Right[]) => readonly Right[]) | null): Promise<boolean> {
  const one = "WHERE shop_id = ? AND email = ? AND role = 'helper'";
  if (!say) return (await db.prepare(`DELETE FROM shop_members ${one}`).bind(shopId, email).run()).meta.changes > 0;
  for (let tries = 0; tries < 5; tries++) {
    const was = await db.prepare(`SELECT rights FROM shop_members ${one}`).bind(shopId, email).first<string>("rights");
    if (was === null) return false;
    const rights = JSON.stringify(say(storedRights(was)));
    if ((await db.prepare(`UPDATE shop_members SET rights = ? ${one} AND rights = ?`).bind(rights, shopId, email, was).run()).meta.changes > 0) return true;
  }
  return false;
}

// A shop with the application it came from, shared by the merchant and owner lists.
const shopApplied = (extra = "") => `SELECT ${extra} s.id, s.slug, s.name, ${S_KIND}, s.about, s.contact, s.pay, s.permit, s.pays, s.permits, s.status, s.tagline, s.look, s.first_order_at, s.created_at, s.listed, s.demo, s.answers, s.permit_checked_at, s.away_from, s.away_until, s.away_say,
    a.email AS a_email, a.note AS a_note, a.state AS a_state, a.reply AS a_reply, a.sent_at AS a_sent_at
  FROM shops s LEFT JOIN applications a ON a.shop_id = s.id`;

const SHOP_APPLIED = shopApplied();

// The shop can also change through its settings without a new sent_at. Use the
// same snapshot for the review token and the conditional write inside the batch.
const REVIEW_SNAPSHOT = `json_array(s.id, s.slug, s.name, s.kind, s.category, s.about, s.contact, s.pay,
  s.permit, s.pays, s.permits, s.tagline, s.look, s.demo, s.status,
  a.email, a.note, a.state, a.reply, a.declared, a.sent_at)`;
const REVIEW_LIST = shopApplied(`${REVIEW_SNAPSHOT} AS snapshot,`);

const applicationOf = (r: Row): Application => ({
  shop: { ...shopFacts(r), demo: num(r.demo) === 1, slug: text(r.slug), name: text(r.name), kind: r.kind as Application["shop"]["kind"], about: text(r.about), contact: text(r.contact), pay: text(r.pay), permit: text(r.permit), tagline: text(r.tagline), look: lookOf(text(r.look)) },
  email: text(r.a_email),
  note: text(r.a_note),
  state: r.a_state as ApplicationState,
  reply: text(r.a_reply),
  sentAt: num(r.a_sent_at),
});

// Same per-line rounding as lineAmount. A final already includes the fee. Leave
// the checkout goods untouched in storage, including when a scale reads zero.
const HOME_AMOUNT = `COALESCE(o.final, o.fee + (
  SELECT SUM((l.price * COALESCE(l.actual, l.qty) + 500) / 1000)
  FROM order_items l WHERE l.order_code = o.code
))`;

const PULSE_COLS = `o.status, o.goods, o.fee, ${HOME_AMOUNT} AS amount, o.off, o.refunded, o.paid_at, o.picked_at, o.created_at`;
/** A shop's pulse, read (src/engine/pulse.ts): its orders that stand, and goods with a limit on lists taking orders that are running low. (What sells best: bestLately, src/server/past.ts.) */
function pulseReads(db: D1Database, shopId: string, since: number, now: number): D1PreparedStatement[] {
  return [
    // (the week's orders, for its bars; of the ones before, only those that still wait for something)
    db.prepare(`SELECT * FROM (
        SELECT ${PULSE_COLS} FROM offers f CROSS JOIN orders o INDEXED BY orders_by_offer ON o.offer_id = f.id WHERE f.shop_id = ?1 AND o.created_at >= ?3 AND o.status != 'cancelled'
        UNION ALL
        SELECT ${PULSE_COLS} FROM offers f CROSS JOIN orders o INDEXED BY orders_open ON o.offer_id = f.id WHERE f.shop_id = ?1 AND o.created_at >= ?2 AND o.created_at < ?3 AND o.status != 'cancelled' AND (o.paid_at IS NULL OR o.picked_at IS NULL)
      ) LIMIT 5000`).bind(shopId, since, vancouverTime(vancouverDay(now - (PULSE_DAYS - 1) * 86_400_000), 0)),
    // (lowOf picks the ones running low)
    db.prepare(`SELECT i.id, i.offer_id, i.name, i.variant, COALESCE(i.weight_unit, i.unit) AS unit, i.stock, i.sold, i.least, i.step, (SELECT COUNT(*) FROM waits w WHERE w.item_id = i.id) AS waiting FROM offers f JOIN items i ON i.offer_id = f.id WHERE f.shop_id = ? AND f.status = 'open' AND f.closes_at > ? AND ${OPENED} AND i.stock IS NOT NULL AND i.stock - i.sold <= ${LOW_STEPS} * i.step ORDER BY i.stock - i.sold LIMIT 50`).bind(shopId, now, now),
    // 接下来 (T81): the next booked times to hand orders over at, from the start of today
    db.prepare(`SELECT o.slot_at, o.slot_end, o.how, COALESCE(json_extract(o.agreement, '$.point.name'), json_extract(o.agreement, '$.rule.label'), '') AS place, COUNT(*) AS n
      FROM offers f JOIN orders o ON o.offer_id = f.id WHERE f.shop_id = ? AND o.slot_at >= ? AND o.status != 'cancelled' AND o.picked_at IS NULL
      GROUP BY o.slot_at, o.slot_end, o.how, place ORDER BY o.slot_at, n DESC LIMIT ${NEXT_HANDS}`).bind(shopId, vancouverTime(vancouverDay(now), 0)),
    db.prepare(CUSTOMS_SOLD).bind(shopId, since),
  ];
}
const PULSE_READS = 4;
/** …and worked out. */
function pulseFrom([orders, low, next, made]: D1Result<Row>[], best: Best[] | undefined, now: number): Pulse {
  return pulseOf(
    orders.results.map((r): PulseOrder => ({ status: r.status as PulseOrder["status"], goods: num(r.goods), fee: num(r.fee), final: numOrNull(r.amount), off: num(r.off), refunded: num(r.refunded), paidAt: numOrNull(r.paid_at), pickedAt: numOrNull(r.picked_at), createdAt: num(r.created_at) })),
    best ?? [],
    now,
    low.results.map((r): StockedGood => ({ id: text(r.id), offerId: text(r.offer_id), waiting: num(r.waiting), name: text(r.name), variant: text(r.variant), unit: r.unit as Unit, stock: num(r.stock), sold: num(r.sold), least: num(r.least), step: Math.max(1, num(r.step)) })),
    next.results.map((r) => ({ at: num(r.slot_at), end: num(r.slot_end), how: r.how === "delivery" ? "delivery" : "pickup", place: text(r.place), orders: num(r.n) })),
    made.results.map((r) => ({ at: num(r.agreed_at), price: num(r.price) })),
  );
}
/** One shop's pulse, as its home shows it (for its 每日小结). */
export async function shopPulse(db: D1Database, shopId: string, now: number): Promise<Pulse> {
  const since = pulseSince(now);
  const [read, best] = await Promise.all([db.batch<Row>(pulseReads(db, shopId, since, now)), bestLately(db, [shopId], since, PULSE_BEST, now)]);
  return pulseFrom(read, best.get(shopId), now);
}

// ---------- 每日小结: yesterday's business, each morning, for the shops that ask ----------

/** Whether a shop's people asked for the 每日小结 (off unless they turn it on). */
export async function shopSummary(db: D1Database, shopId: string): Promise<boolean> {
  return num((await db.prepare("SELECT summary FROM shops WHERE id = ?").bind(shopId).first<Row>())?.summary ?? 0) === 1;
}
export async function setShopSummary(db: D1Database, shopId: string, on: boolean): Promise<void> {
  await db.prepare("UPDATE shops SET summary = ? WHERE id = ?").bind(on ? 1 : 0, shopId).run();
}
/** Open shops that asked for it and haven't had today's yet (`today`: Vancouver's day). */
export async function summaryDue(db: D1Database, today: string, limit: number): Promise<{ id: string; name: string }[]> {
  const { results } = await db.prepare("SELECT id, name FROM shops WHERE summary = 1 AND status = 'live' AND demo = 0 AND (summary_day IS NULL OR summary_day < ?) ORDER BY id LIMIT ?").bind(today, limit).all<Row>();
  return results.map((row) => ({ id: text(row.id), name: text(row.name) }));
}
/** Today's is done (sent, or nothing to say). */
export async function markSummary(db: D1Database, shopId: string, today: string): Promise<void> {
  await db.prepare("UPDATE shops SET summary_day = ? WHERE id = ?").bind(today, shopId).run();
}

const myOfferOf = (r: Row): MyOffer => ({ id: text(r.id), kind: r.kind === "store" ? "store" : "group", title: text(r.title), status: r.status as MyOffer["status"], closesAt: num(r.closes_at), opensAt: numOrNull(r.opens_at), ...(r.weekly ? { weekly: true as const } : {}), ...(r.rolled ? { rolled: true as const } : {}), orders: num(r.orders), fresh: num(r.fresh), issues: num(r.issues), total: num(r.total), unweighed: num(r.unweighed), orderable: num(r.orderable) === 1, photo: typeof r.photo === "string" && PHOTO_RE.test(r.photo) ? r.photo : null, goods: num(r.n_goods) });

/**
 * The shops an account runs or helps at, as its home shows them. `look`: 示例店的商家后台 (T72), the one example shop a visitor
 * looks at, with what they may see there. `parts`: what else is asked about them, as soon as it's known which they are.
 */
export async function shopsOf<More>(db: D1Database, email: string, all: boolean, now: number, look: { shopId: string; rights: readonly Right[] } | null, parts: (slugs: readonly string[]) => Promise<More>): Promise<{ shops: MyShop[]; more: More }> {
  const withCover = shopApplied(`(SELECT p.id FROM photos p WHERE p.shop_id = s.id
    AND p.id = json_extract(CASE WHEN json_valid(s.look) THEN s.look END, '$.cover')
    AND NOT EXISTS (SELECT 1 FROM review_uploads WHERE photo_id = p.id)) AS own_cover,`);
  const shops = (
    await (look
      ? db.prepare(`SELECT s.*, 'helper' AS role, ? AS rights FROM (${withCover}) s WHERE s.id = ?`).bind(JSON.stringify(look.rights), look.shopId)
      : all
      ? db.prepare(`${withCover} ORDER BY s.created_at DESC LIMIT 50`)
      : db.prepare(`SELECT s.*, m.role, m.rights FROM (${withCover}) s JOIN shop_members m ON m.shop_id = s.id WHERE m.email = ? ORDER BY s.created_at DESC LIMIT 50`).bind(email)
    ).all<Row>()
  ).results;
  const aside = parts(shops.map((shop) => text(shop.slug)));
  if (!shops.length) return { shops: [], more: await aside };
  // for each shop: its group buys with what's come in, and what its pulse is worked out from (src/engine/pulse.ts)
  const since = pulseSince(now);
  const ids = shops.map((shop) => text(shop.id));
  // 勋章 (T75): with its numbers, for those who see them
  const counted = shops.filter((shop) => shop.status !== "pending" && can(all ? RIGHTS : membership(shop).rights, "numbers"));
  const saying = reviewSums(db, ids);
  // (all of it in one trip, T125)
  const [bare, more, said, asked, wrote, best, facts, read] = await Promise.all([bareCounts(db, ids, now), aside, saying, questionSums(db, ids), freshCounts(db, ids), bestLately(db, ids, since, PULSE_BEST, now), shopFactsOf(db, counted.map(badgeInput), now, saying), db.batch<Row>(
    shops.flatMap((shop) => [
      db
        .prepare(
          `SELECT f.id, f.kind, f.title, f.status, f.closes_at, f.opens_at, f.weekly != '' AS weekly, f.client_key GLOB 'weekly:*' AND f.created_at > ${now - 3 * DAY_MS} AS rolled,
             t.orders,
             (SELECT COUNT(*) FROM orders o INDEXED BY orders_new WHERE o.offer_id = f.id AND o.status = 'new') AS fresh,
             (SELECT COUNT(*) FROM issues i WHERE i.offer_id = f.id AND i.closed_at IS NULL) AS issues,
             (SELECT COUNT(*) FROM orders o INDEXED BY orders_to_bring LEFT JOIN delivery_rules d ON d.id = o.rule_id WHERE o.offer_id = f.id AND o.how = 'delivery' AND o.status = 'confirmed' AND o.picked_at IS NULL
               AND COALESCE(json_extract(o.agreement, '$.rule.kind'), d.kind, 'area') != 'post') AS bring,
             (SELECT COUNT(*) FROM orders o INDEXED BY orders_unweighed WHERE o.offer_id = f.id AND o.final IS NULL AND o.status != 'cancelled') AS unweighed,
             t.due + (SELECT COALESCE(SUM(MAX(0, MAX(0, ${HOME_AMOUNT} - o.off) + o.gst + o.pst + o.tip - o.refunded)), 0) FROM orders o INDEXED BY orders_unweighed WHERE o.offer_id = f.id AND o.final IS NULL AND o.status != 'cancelled') AS total,
             (EXISTS (SELECT 1 FROM pickup_points p WHERE p.offer_id = f.id)
               OR EXISTS (SELECT 1 FROM delivery_rules d WHERE d.offer_id = f.id))
               AND EXISTS (SELECT 1 FROM items i WHERE i.offer_id = f.id AND i.price > 0
                 AND (i.stock IS NULL OR i.stock - i.sold >= i.least)) AS orderable,
             (SELECT i.photo FROM items i WHERE i.offer_id = f.id AND i.photo IS NOT NULL ORDER BY i.pos LIMIT 1) AS photo,
             (SELECT COUNT(DISTINCT i.name) FROM items i WHERE i.offer_id = f.id) AS n_goods
           FROM offers f JOIN offer_tally t ON t.offer_id = f.id WHERE f.shop_id = ? ORDER BY f.kind = 'store' DESC, f.created_at DESC LIMIT 30`,
        )
        .bind(text(shop.id)),
      ...pulseReads(db, text(shop.id), since, now),
    ]),
  )]);
  const each = 1 + PULSE_READS;
  const offers = shops.map((_, at) => read[at * each]);
  const pulses = shops.map((shop, at) => pulseFrom(read.slice(at * each + 1, (at + 1) * each), best.get(text(shop.id)), now));
  return { more, shops: shops.map((shop, at): MyShop => {
    const { role, rights } = all ? { role: "full" as const, rights: RIGHTS } : membership(shop);
    const { color, logo, cover, wechat, instagram, phone, email } = lookOf(text(shop.look));
    const { pays } = shopFacts(shop);
    const talk = can(rights, "talk");
    const earned = facts.get(text(shop.id));
    return {
      slug: text(shop.slug),
      name: text(shop.name),
      kind: shop.kind as MyShop["kind"],
      status: shop.status as MyShop["status"],
      since: num(shop.created_at),
      listed: num(shop.listed) === 1,
      // (休息几天, T112: on, or to come)
      ...((away) => (away ? { away } : {}))(awayLeft(awayIn(shop.away_from, shop.away_until, shop.away_say), now)),
      role,
      rights,
      ...(can(rights, "goods") && shop.own_cover ? { cover: text(shop.own_cover) } : {}),
      dressed: Boolean(cover || logo),
      tells: { pay: Boolean(pays?.ways.length || text(shop.pay).trim()), reach: Boolean(wechat || instagram || phone || email || text(shop.contact).trim()) },
      look: { color, logo, cover },
      firstAt: can(rights, "page") ? numOrNull(shop.first_order_at) : null,
      // (税和小费, T73: what it charges, for a new group buy's goods)
      ...(pays?.tax ? { tax: pays.tax } : {}),
      offers: offers[at].results.map(myOfferOf).filter((offer) => offer.status !== "draft" || can(rights, "goods")),
      pulse: can(rights, "numbers") ? pulses[at] : { days: [], week: { sales: 0, orders: 0 }, todo: pulses[at].todo, best: [], low: can(rights, "goods") ? pulses[at].low : [], next: pulses[at].next },
      reviews: ((sum) => ({ stars: starsOf(sum?.count ?? 0, sum?.total ?? 0), count: sum?.count ?? 0, waiting: sum?.waiting ?? 0 }))(talk ? said.get(text(shop.id)) : undefined),
      questions: (talk && asked.get(text(shop.id))) || { count: 0, waiting: 0 },
      // (订单留言, T144)
      ...((one) => (one && can(rights, "handle") ? { talks: one.n, ...(one.paid && { claims: one.paid }) } : {}))(wrote.get(text(shop.id))),
      // (送货路线, T115)
      ...((n) => (n && can(rights, "handle") ? { bring: { n } } : {}))(offers[at].results.reduce((sum, offer) => sum + num(offer.bring), 0)),
      ...((n) => (n && can(rights, "goods") ? { bare: n } : {}))(bare.get(text(shop.id)) ?? 0),
      ...(earned ? { badges: shopBadges(earned) } : {}),
      // (once let in, the asking is history: nothing more to show)
      ...(role === "full" && shop.a_state && shop.a_state !== "accepted" ? { application: applicationOf(shop) } : {}),
    };
  }) };
}

// ---------- applying to open a shop ----------

/** An account's application that is still open (waiting, or sent back), with its shop. */
export async function openApplicationOf(db: D1Database, email: string): Promise<{ shopId: string; state: ApplicationState; shop: Shop } | null> {
  const row = await db.prepare(`${SHOP_APPLIED} WHERE a.email = ? AND a.state IN ('waiting', 'returned') ORDER BY a.sent_at DESC LIMIT 1`).bind(email).first<Row>();
  return row ? { shopId: text(row.id), state: row.a_state as ApplicationState, shop: shopOf(row) } : null;
}

/** Does this account run a shop, or has it ever asked for one? (Helping at someone else's isn't running one: 店员账号.) */
export async function runsOrAsked(db: D1Database, email: string): Promise<boolean> {
  return (await db.prepare("SELECT 1 AS yes FROM shop_members WHERE email = ?1 AND role = 'full' UNION ALL SELECT 1 FROM applications WHERE email = ?1 LIMIT 1").bind(email).first()) !== null;
}

/** A new application: its shop, still pending and run by the account that asked, and the asking. False when the shop's address is taken. */
export async function insertApplication(db: D1Database, app: NewApplication, who: { id: string; email: string }, shopId: string, now: number): Promise<boolean> {
  const { slug, words, note, declared } = app;
  try {
    await db.batch([
      db
        .prepare("INSERT INTO shops (id, slug, name, kind, category, about, contact, pay, permit, tagline, status, created_at, pays, permits, look) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)")
        .bind(shopId, slug, words.name, legacyKind(words.kind), words.kind, words.about, words.contact, words.pay, words.permit, words.tagline, now, ...factsOf(words), app.look ? storedLook(app.look) : ""),
      db.prepare("INSERT INTO shop_members (shop_id, email, uid, added_at) VALUES (?, ?, ?, ?)").bind(shopId, who.email, who.id, now),
      db.prepare("INSERT INTO applications (shop_id, email, uid, note, declared, state, sent_at) VALUES (?, ?, ?, ?, ?, 'waiting', ?)").bind(shopId, who.email, who.id, note, declared, now),
    ]);
    return true;
  } catch (e) {
    return refusedByTable(e);
  }
}

/**
 * An open application sent again, changed: its shop's address and words, the note, the declaration
 * ticked again now. Waiting for the owner from now on. False when the new address is another shop's.
 */
export async function resendApplication(db: D1Database, shopId: string, app: NewApplication, now: number): Promise<boolean> {
  const { slug, words, note, declared } = app;
  try {
    await db.batch([
      db
        .prepare("UPDATE shops SET slug = ?2, name = ?3, kind = ?4, category = ?5, about = ?6, contact = ?7, pay = ?8, permit = ?9, tagline = ?10, pays = ?11, permits = ?12, look = COALESCE(?13, look) WHERE id = ?1 AND status = 'pending'")
        .bind(shopId, slug, words.name, legacyKind(words.kind), words.kind, words.about, words.contact, words.pay, words.permit, words.tagline, ...factsOf(words), app.look ? storedLook(app.look) : null),
      db.prepare("UPDATE applications SET note = ?2, declared = ?3, state = 'waiting', sent_at = ?4 WHERE shop_id = ?1 AND state IN ('waiting', 'returned')").bind(shopId, note, declared, now),
    ]);
    return true;
  } catch (e) {
    return refusedByTable(e);
  }
}

/** The applications for the site's owner to answer: those waiting, the oldest first, then those sent back. */
export async function openApplications(db: D1Database, limit: number): Promise<Application[]> {
  const rows = await db.prepare(`${REVIEW_LIST} WHERE a.state IN ('waiting', 'returned') ORDER BY a.state = 'returned', a.sent_at LIMIT ?`).bind(limit).all<Row>();
  return Promise.all(rows.results.map(async row => ({ ...applicationOf(row), revision: await sha256(text(row.snapshot)) })));
}

/** The application a shop came from, with who asked: null when it didn't come from one. */
export async function applicationAt(db: D1Database, slug: string) {
  return db.prepare(`SELECT s.id AS shopId, s.name, ${S_KIND}, a.email, a.state, ${REVIEW_SNAPSHOT} AS snapshot
    FROM shops s JOIN applications a ON a.shop_id = s.id WHERE s.slug = ?`).bind(slug)
    .first<{ shopId: string; name: string; kind: ShopKind; email: string; state: ApplicationState; snapshot: string }>();
}

/**
 * The owner's answer to an application that is still open. Letting it in opens the shop: it gets its
 * page, and its group buys take orders. False when it was answered already.
 */
export async function decideApplication(db: D1Database, shopId: string, decision: Decision, now: number, snapshot: string): Promise<boolean> {
  const state = decision.do === "accept" ? "accepted" : decision.do === "return" ? "returned" : "declined";
  const reply = decision.do === "accept" ? "" : decision.reply;
  const [answered] = await db.batch([
    db.prepare(`UPDATE applications SET state = ?2, reply = ?3, decided_at = ?4
      WHERE shop_id = ?1 AND state IN ('waiting', 'returned')
        AND EXISTS (SELECT 1 FROM shops s JOIN applications a ON a.shop_id = s.id
          WHERE s.id = ?1 AND ${REVIEW_SNAPSHOT} = ?5)`).bind(shopId, state, reply, now, snapshot),
    // (only when that was this answer, just now)
    db.prepare("UPDATE shops SET status = 'live' WHERE id = ?1 AND status = 'pending' AND EXISTS (SELECT 1 FROM applications WHERE shop_id = ?1 AND state = 'accepted' AND decided_at = ?2)").bind(shopId, now),
  ]);
  return (answered.meta.changes ?? 0) > 0;
}

// Reserve before sending. Both limits are checked in the same write, even across Workers.
export async function takeAiUse(db: D1Database, day: string, shopId: string): Promise<boolean> {
  const result = await db.prepare(`
    INSERT INTO ai_uses (day, shop_id, n)
    SELECT ?1, ?2, 1 WHERE (SELECT COALESCE(SUM(n), 0) FROM ai_uses WHERE day = ?1) < 400
    ON CONFLICT(day, shop_id) DO UPDATE SET n = n + 1 WHERE n < 40
  `).bind(day, shopId).run();
  return result.meta.changes > 0;
}

export async function monthlyAiUses(db: D1Database, day: string): Promise<number> {
  return num(await db.prepare("SELECT SUM(n) AS uses FROM ai_uses WHERE day BETWEEN ? AND ?")
    .bind(day.slice(0, 7) + "-01", day).first<number>("uses"));
}

/** The shop change and its daily increment commit together. Only the 1 → 2 transition asks,
 * even if two phones use a draft at once. Keep counting new items after that. */
export async function recordAiBulk(db: D1Database, shopId: string, input: AiBulkEvent, now: number): Promise<boolean> {
  const { event } = input;
  const count = db.prepare(`INSERT INTO ai_bulk_daily (day, ${event})
    SELECT ?, 1 WHERE ${event === "saved" ? "1" : "changes() = 1"}
    ON CONFLICT(day) DO UPDATE SET ${event} = ${event} + 1`).bind(vancouverDay(now));
  if (event === "used") {
    const [before, updated] = await db.batch<Row>([
      db.prepare("SELECT ai_drafts FROM shops WHERE id = ?").bind(shopId),
      db.prepare(`UPDATE shops SET ai_drafts = MIN(2, ai_drafts + 1), ai_last_item = ?2
        WHERE id = ?1 AND ai_last_item IS NOT ?2`).bind(shopId, input.item),
      count,
    ]);
    return before.results[0]?.ai_drafts === 1 && updated.meta.changes > 0;
  }
  if (event === "saved") {
    await count.run();
  } else {
    const change = event === "shown"
      ? db.prepare("UPDATE shops SET ai_bulk_shown = 1 WHERE id = ? AND ai_drafts = 2 AND ai_bulk_shown = 0").bind(shopId)
      : db.prepare("UPDATE shops SET ai_bulk = ?, ai_bulk_at = ? WHERE id = ? AND ai_drafts = 2 AND ai_bulk IS NULL").bind(event, now, shopId);
    await db.batch([change, count]);
  }
  return false;
}

/** Names come only from the shops that opted in, never from the daily totals. */
export async function aiBulkCounts(db: D1Database, growth: GrowthPage["growth"], now: number): Promise<AiBulkPeriod[]> {
  const { periods, by } = growth;
  const first = periods[0].day;
  const [days, shops] = await db.batch<Row>([
    db.prepare("SELECT * FROM ai_bulk_daily WHERE day BETWEEN ? AND ?").bind(first, vancouverDay(now)),
    db.prepare("SELECT name, ai_bulk_at FROM shops WHERE ai_bulk = 'yes' AND demo = 0 AND ai_bulk_at BETWEEN ? AND ? ORDER BY name")
      .bind(vancouverTime(first, 0), now),
  ]);
  const totals = new Map<string, AiBulkPeriod>(periods.map(p => [p.day, { shown: 0, yes: 0, no: 0, used: 0, saved: 0, shops: [] }]));
  for (const row of days.results) {
    const period = totals.get(periodOf(text(row.day), by))!;
    for (const key of ["shown", "yes", "no", "used", "saved"] as const) period[key] += num(row[key]);
  }
  for (const row of shops.results) {
    totals.get(periodOf(vancouverDay(num(row.ai_bulk_at)), by))!.shops.push(text(row.name));
  }
  return [...totals.values()];
}

export async function itemSections(db: D1Database, shopId: string): Promise<string[]> {
  const { results } = await db.prepare(`
    SELECT DISTINCT i.section FROM items i JOIN offers o ON o.id = i.offer_id
    WHERE o.shop_id = ? AND i.section != ''
  `).bind(shopId).all<{ section: string }>();
  return results.map(row => row.section);
}

export async function ownsPhoto(db: D1Database, shopId: string, id: string): Promise<boolean> {
  // Reviews and order issues also use the shop's id. Never send buyer uploads to Claude.
  return !!(await db.prepare(`
    SELECT 1 FROM photos WHERE shop_id = ? AND id = ?
    AND NOT EXISTS (SELECT 1 FROM review_uploads WHERE photo_id = photos.id)
  `).bind(shopId, id).first());
}

// ---------- pictures of the goods (src/server/photos.ts) ----------

/** A picture an order's buyer sent for its review (评价带照片): noted, so the review may name it. */
export async function noteReviewPhoto(db: D1Database, of: Reviewed, id: string, now: number): Promise<void> {
  const { uploads, column, value } = reviewed(of);
  await db.prepare(`INSERT OR IGNORE INTO ${uploads} (${column}, photo_id, created_at) VALUES (?, ?, ?)`).bind(value, id, now).run();
}

/** Whether these pictures are all ones its buyer sent for this review. */
export async function sentForReview(db: D1Database, of: Reviewed, ids: readonly string[]): Promise<boolean> {
  if (!ids.length) return true;
  const { uploads, column, value } = reviewed(of);
  const row = await db.prepare(`SELECT COUNT(*) AS n FROM ${uploads} WHERE ${column} = ? AND photo_id IN (${ids.map(() => "?").join(", ")})`).bind(value, ...ids).first<Row>();
  return num(row?.n) === ids.length;
}

export async function hasPhoto(db: D1Database, id: string): Promise<boolean> {
  return (await db.prepare("SELECT 1 AS yes FROM photos WHERE id = ?").bind(id).first()) !== null;
}

/** A picture now in KV: whose it is, how big its copies are, and whether a medium one came with it (T61). */
export async function keepPhoto(db: D1Database, id: string, shopId: string, bytes: number, now: number, medium = false): Promise<void> {
  await db.prepare("INSERT OR IGNORE INTO photos (id, shop_id, bytes, created_at, medium) VALUES (?, ?, ?, ?, ?)").bind(id, shopId, bytes, now, medium ? 1 : 0).run();
}

/** Whether a picture has its medium copy yet: null when there's no such picture. */
export async function photoMedium(db: D1Database, id: string): Promise<boolean | null> {
  const row = await db.prepare("SELECT medium FROM photos WHERE id = ?").bind(id).first<{ medium: number }>();
  return row ? num(row.medium) === 1 : null;
}

/** A picture's medium copy is kept now (its bytes counted with the rest). */
export async function noteMedium(db: D1Database, id: string, bytes: number): Promise<void> {
  await db.prepare("UPDATE photos SET medium = 1, bytes = bytes + ? WHERE id = ? AND medium = 0").bind(bytes, id).run();
}

/** The owner's 补上: up to `limit` pictures still without a medium copy, the newest first, and how many there are. */
export async function photosWithoutMedium(db: D1Database, limit: number): Promise<{ ids: string[]; left: number }> {
  const [rows, count] = await db.batch([
    db.prepare("SELECT id FROM photos WHERE medium = 0 ORDER BY created_at DESC, id LIMIT ?").bind(limit),
    db.prepare("SELECT COUNT(*) AS n FROM photos WHERE medium = 0"),
  ]);
  return { ids: (rows.results as { id: string }[]).map((row) => row.id), left: num((count.results[0] as { n: number } | undefined)?.n) };
}

// ---------- the site's owner ----------

const DAY_MS = 86_400_000;

/** Independent of the capped merchant home. Rank before paging so every kind gets a
 * count and its oldest three even when the first page is all one kind. */
export async function ownerTasks(db: D1Database, now: number, cursor: string | null): Promise<OwnerTasks | null> {
  const after = cursor === null ? null : /^(\d+):([a-z]+:[\w-]+)$/.exec(cursor);
  if (cursor !== null && (!after || !Number.isSafeInteger(Number(after[1])))) return null;
  const limit = 50;
  const { results } = await db.prepare(`
    WITH tasks(kind, id, shop_id, since, offer, code, good) AS (
      SELECT 'application', shop_id, shop_id, sent_at, NULL, NULL, NULL FROM applications WHERE state = 'waiting'
      UNION ALL
      SELECT 'issue', order_code, shop_id, created_at, offer_id, order_code, NULL FROM issues
        WHERE closed_at IS NULL AND replied_at IS NULL AND created_at <= ?1
      UNION ALL
      SELECT 'question', q.id, q.shop_id, q.created_at, NULL, NULL, q.good FROM questions q
        WHERE q.hidden = 0 AND q.created_at <= ?2
          AND NOT EXISTS (SELECT 1 FROM answers a WHERE a.question_id = q.id AND a.by_shop = 1)
      UNION ALL
      SELECT 'empty', s.id, s.id, COALESCE(a.decided_at, s.created_at), NULL, NULL, NULL
        FROM shops s LEFT JOIN applications a ON a.shop_id = s.id AND a.state = 'accepted'
        WHERE s.status = 'live' AND COALESCE(a.decided_at, s.created_at) <= ?3
          AND NOT EXISTS (SELECT 1 FROM offers f WHERE f.shop_id = s.id AND f.status != 'draft')
      UNION ALL
      -- (a shop's latest order, still to be confirmed: one that waits, with none after it at the shop)
      SELECT 'confirmation', o.code, f.shop_id, o.created_at, o.offer_id, o.code, NULL
        FROM orders o INDEXED BY orders_new JOIN offers f ON f.id = o.offer_id
        WHERE o.status = 'new' AND o.created_at < ?1 AND NOT EXISTS (
          SELECT 1 FROM offers g JOIN orders p ON p.offer_id = g.id AND p.created_at >= o.created_at
          WHERE g.shop_id = f.shop_id AND (p.created_at > o.created_at OR p.rowid > o.rowid))
    ), ranked AS (
      SELECT t.*, s.slug, s.name, t.kind || ':' || t.id AS task_key,
        COUNT(*) OVER (PARTITION BY t.kind) AS total,
        ROW_NUMBER() OVER (PARTITION BY t.kind ORDER BY since, t.id) AS position
      FROM tasks t JOIN shops s ON s.id = t.shop_id
    ), page AS (
      SELECT task_key FROM ranked WHERE (since, task_key) > (?4, ?5) ORDER BY since, task_key LIMIT ?6
    )
    SELECT ranked.*, page.task_key IS NOT NULL AS in_page FROM ranked LEFT JOIN page USING (task_key)
      WHERE position <= 3 OR page.task_key IS NOT NULL ORDER BY since, ranked.task_key
  `).bind(now - DAY_MS, now - 2 * DAY_MS, now - 7 * DAY_MS, after ? Number(after[1]) : -1, after?.[2] ?? "", limit + 1)
    .all<{ kind: OwnerTask["kind"]; task_key: string; since: number; slug: string; name: string; offer: string | null;
      code: string | null; good: string | null; total: number; position: number; in_page: number }>();

  const counts = { application: 0, issue: 0, question: 0, empty: 0, confirmation: 0 };
  const items: OwnerTask[] = [];
  const oldest: OwnerTask[] = [];
  let last = "";
  let next = null;
  for (const row of results) {
    const { kind, slug, name, code, good, offer } = row;
    counts[kind] = row.total;
    const href = {
      application: `${BASE}/my/owner#review-${slug}`,
      issue: `${BASE}/my/t/${offer}?issue=${code}`,
      question: `${BASE}/my/shop?shop=${slug}&open=questions`,
      empty: `${BASE}/my/new/${slug}`,
      confirmation: `${BASE}/my/t/${offer}?order=${code}`,
    }[kind];
    const item = { kind, slug, name, code, good, href, since: row.since, ageMs: now - row.since };
    if (row.position <= 3) oldest.push(item);
    if (!row.in_page) continue;
    if (items.length === limit) next = last;
    else {
      items.push(item);
      last = `${row.since}:${row.task_key}`;
    }
  }
  return { counts, oldest, items, next };
}

/** The owner opened their home here: keep their email for the mail about new applications (written at most once a day). */
export async function sawOwner(db: D1Database, email: string, now: number): Promise<void> {
  await db.prepare("INSERT INTO owners (email, seen_at) VALUES (?1, ?2) ON CONFLICT (email) DO UPDATE SET seen_at = excluded.seen_at WHERE owners.seen_at < ?3").bind(email, now, now - DAY_MS).run();
}

/** The owners seen here since `since`, the latest first. */
export async function ownersSince(db: D1Database, since: number, limit: number): Promise<string[]> {
  return (await db.prepare("SELECT email FROM owners WHERE seen_at >= ? ORDER BY seen_at DESC LIMIT ?").bind(since, limit).all<{ email: string }>()).results.map((r) => r.email);
}

// ---------- starting a group buy ----------

/** Match the validated items by position, as for pickup areas. A legacy save
 * without pack preserves the existing value by id. An explicit blank clears it. */
export function readPacks(input: Record<string, unknown> | null, items: (NewOffer["items"][number] & { id?: string | null; pack?: string })[],
  existing: (Item & { pack?: string })[] = []): boolean {
  const raw = input?.items;
  if (!Array.isArray(raw)) return false;
  const previous = new Map(existing.map(item => [item.id, item.pack]));
  return items.every((item, index) => {
    const value: unknown = raw[index]?.pack;
    const pack = value === undefined && item.id ? previous.get(item.id) : value;
    if (pack == null) return true;
    if (typeof pack !== "string" || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(pack) || [...pack.trim()].length > 20) return false;
    item.pack = pack.trim();
    return true;
  });
}

/** 套餐 (src/engine/meal.ts), matched by position as packs are: a save without them keeps each good's by id; an empty list
 * makes it a plain good again. A weighed good can't be one. */
export function readMeals(input: Record<string, unknown> | null, items: (NewOffer["items"][number] & { id?: string | null; meal?: MealLine[] })[],
  existing: (Item & { meal?: MealLine[] })[] = []): boolean {
  const raw = input?.items;
  if (!Array.isArray(raw)) return false;
  const previous = new Map(existing.map(item => [item.id, item.meal]));
  return items.every((item, index) => {
    const sent: unknown = raw[index]?.meal;
    const lines = sent === undefined ? (item.id ? previous.get(item.id) ?? [] : []) : readMeal(sent);
    if (lines === null || (lines.length && !mealFits(item.unit))) return false;
    if (lines.length) item.meal = lines;
    else delete item.meal;
    return true;
  });
}

/** 税 (T73, src/engine/tax.ts), matched by position as packs are: a save without them keeps each good's by id;
 * null gives a good back to the shop's own way. Bits: GST 1, PST 2. */
export function readTaxed(input: Record<string, unknown> | null, items: (NewOffer["items"][number] & { id?: string | null; taxed?: number | null })[],
  existing: (Item & { taxed?: number | null })[] = []): boolean {
  const raw = input?.items;
  if (!Array.isArray(raw)) return false;
  const previous = new Map(existing.map(item => [item.id, item.taxed ?? null]));
  return items.every((item, index) => {
    const sent: unknown = raw[index]?.taxed;
    const taxed = sent === undefined ? (item.id ? previous.get(item.id) ?? null : null) : sent;
    if (taxed !== null && (typeof taxed !== "number" || !Number.isInteger(taxed) || taxed < 0 || taxed > 3)) return false;
    if (taxed === null) delete item.taxed;
    else item.taxed = taxed;
    return true;
  });
}

/** 每天自动补 (T126, src/engine/stock.ts), matched by position as packs are: a save without it keeps each good's by id. Only a
 * shop's own goods (`shelf`: a group buy is over in days); in whole steps of the good. One that's counted is restocked in the
 * mornings; one that isn't, where buyers book a time (`times`), is so much for each day (每天最多做几份, T156). Where they no longer
 * do, that's what there is of it now, and again every morning. */
export function readDailies(input: Record<string, unknown> | null, items: (NewOffer["items"][number] & { id?: string | null; daily?: number | null })[],
  existing: Item[] = [], shelf = true, times = false): boolean {
  const raw = input?.items;
  if (!Array.isArray(raw)) return false;
  const previous = new Map(existing.map(item => [item.id, item]));
  return items.every((item, index) => {
    const sent: unknown = raw[index]?.daily;
    const was = item.id ? previous.get(item.id) : undefined;
    const daily = sent === undefined ? was?.daily ?? null : sent;
    if (daily !== null && (typeof daily !== "number" || !Number.isInteger(daily) || daily < item.step || daily > STOCK_MAX || daily % item.step !== 0)) return false;
    // (said even where there's none: turned off is a change another open editor must hear of)
    item.daily = shelf ? daily : null;
    if (item.daily && item.stock === null && !times) item.stock = (was?.sold ?? 0) + item.daily;
    return true;
  });
}

/** 哪几天有 (T155, src/engine/days.ts), matched by position as packs are: a save without it keeps each good's by id; a shop's own
 * goods only (`shelf`: a group buy's are all had on its own days). */
export function readOnDays(input: Record<string, unknown> | null, items: (NewOffer["items"][number] & { id?: string | null; days?: number[] })[],
  existing: Item[] = [], shelf = true): boolean {
  const raw = input?.items;
  if (!Array.isArray(raw)) return false;
  const previous = new Map(existing.map(item => [item.id, item.days]));
  return items.every((item, index) => {
    const sent: unknown = raw[index]?.days;
    const days = sent === undefined ? (item.id ? previous.get(item.id) : undefined) : readDays(sent);
    if (days === "bad") return false;
    // (said even where it's every day: that's a change another open editor must hear of)
    item.days = shelf ? days : undefined;
    return true;
  });
}

/** The original unit CHECK accepts only lb for weights. Order lines keep their real unit. The days it's had go as a number. */
function storedItem<T extends { unit: Unit; days?: number[] }>(item: T) {
  const weightUnit = weighed(item.unit) && item.unit !== "lb" ? item.unit : null;
  return { ...item, unit: weightUnit ? "lb" : item.unit, weightUnit, days: maskOf(item.days) };
}

export async function offerByKey(db: D1Database, shopId: string, key: string): Promise<string | null> {
  return db.prepare("SELECT id FROM offers WHERE shop_id = ? AND client_key = ?").bind(shopId, key).first<string>("id");
}

/** Keep a new group buy. `ids`: an id for the group buy, then one for each item, pickup point and delivery area. False when the group buy's id was taken. */
export async function insertOffer(db: D1Database, shopId: string, offer: NewOffer, id: string, newId: () => string, now: number, key: string | null): Promise<boolean> {
  const withIds = <T>(list: T[]) => JSON.stringify(list.map((one) => ({ ...one, id: newId() })));
  try {
    await db.batch([
      db
        .prepare("INSERT INTO offers (id, shop_id, title, note, status, closes_at, opens_at, roster, deals, slots, created_at, client_key, weekly, series) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(id, shopId, offer.title, offer.note, offer.open ? "open" : "draft", offer.closesAt, opensForNew(offer.opensAt, now), offer.roster, JSON.stringify(offer.deals), offer.slots ? JSON.stringify(offer.slots) : "", now, key, offer.weekly ? JSON.stringify(offer.weekly) : "", offer.series || (offer.weekly ? id : "")),
      db
        .prepare(
          `INSERT INTO items (id, offer_id, pos, section, name, variant, detail, photo, more_photos, price, compare_at, sale_price, sale_from, sale_until, multi_n, multi_pct, unit, weight_unit, step, least, stock, per_buyer, case_qty, allergens, pack, meal, taxed, daily, days, daily_on, created_at)
           SELECT json_extract(j.value, '$.id'), ?1, j.key, json_extract(j.value, '$.section'), json_extract(j.value, '$.name'), json_extract(j.value, '$.variant'), json_extract(j.value, '$.detail'), json_extract(j.value, '$.photo'), COALESCE(json_extract(j.value, '$.photos'), '[]'),
             json_extract(j.value, '$.price'), json_extract(j.value, '$.compareAt'), json_extract(j.value, '$.sale.price'), json_extract(j.value, '$.sale.from'), json_extract(j.value, '$.sale.until'), json_extract(j.value, '$.multi.n'), json_extract(j.value, '$.multi.pct'), json_extract(j.value, '$.unit'), json_extract(j.value, '$.weightUnit'), json_extract(j.value, '$.step'), json_extract(j.value, '$.least'), json_extract(j.value, '$.stock'), json_extract(j.value, '$.perBuyer'), json_extract(j.value, '$.case'), json_extract(j.value, '$.allergens'), COALESCE(json_extract(j.value, '$.pack'), ''), COALESCE(json_extract(j.value, '$.meal'), ''), json_extract(j.value, '$.taxed'), json_extract(j.value, '$.daily'), COALESCE(json_extract(j.value, '$.days'), 0), ?4, ?3
           FROM json_each(?2) AS j`,
        )
        .bind(id, withIds(offer.items.map(storedItem)), now, vancouverDay(now)),
      db
        .prepare("INSERT INTO pickup_points (id, offer_id, pos, name, address, hours, area, door) SELECT json_extract(j.value, '$.id'), ?1, j.key, json_extract(j.value, '$.name'), json_extract(j.value, '$.address'), json_extract(j.value, '$.hours'), json_extract(j.value, '$.area'), COALESCE(json_extract(j.value, '$.door'), '') FROM json_each(?2) AS j")
        .bind(id, withIds(offer.points)),
      db
        .prepare(
          "INSERT INTO delivery_rules (id, offer_id, pos, kind, label, min_total, fee, free_from, hours) SELECT json_extract(j.value, '$.id'), ?1, j.key, json_extract(j.value, '$.kind'), json_extract(j.value, '$.label'), json_extract(j.value, '$.min'), json_extract(j.value, '$.fee'), json_extract(j.value, '$.freeFrom'), json_extract(j.value, '$.hours') FROM json_each(?2) AS j",
        )
        .bind(id, withIds(offer.rules)),
    ]);
    return true;
  } catch (e) {
    return refusedByTable(e);
  }
}

/** How many orders that stand have each of a group buy's codes. */
/** 预约时间: how many orders that stand each time still to come has, by its start. */
export async function slotsTaken(db: D1Database, offerId: string, now: number): Promise<Map<number, number>> {
  const { results } = await db.prepare("SELECT slot_at, COUNT(*) AS n FROM orders WHERE offer_id = ? AND slot_at >= ? AND status != 'cancelled' GROUP BY slot_at").bind(offerId, vancouverTime(vancouverDay(now), 0)).all<Row>();
  return new Map(results.map((row) => [num(row.slot_at), num(row.n)]));
}

export async function codeUses(db: D1Database, offerId: string): Promise<Record<string, number>> {
  const { results } = await db.prepare("SELECT deal_code, COUNT(*) AS n FROM orders WHERE offer_id = ? AND deal_code != '' AND status != 'cancelled' GROUP BY deal_code").bind(offerId).all<Row>();
  return Object.fromEntries(results.map((row) => [text(row.deal_code), num(row.n)]));
}

/** The parts of a group buy that some order names, cancelled orders too. */
export async function usedOf(db: D1Database, offerId: string): Promise<Used> {
  const [items, points, rules] = await db.batch<Row>([
    db.prepare("SELECT i.id FROM items i WHERE i.offer_id = ? AND EXISTS (SELECT 1 FROM order_items l INDEXED BY order_items_by_item WHERE l.item_id = i.id)").bind(offerId),
    db.prepare("SELECT p.id FROM pickup_points p WHERE p.offer_id = ? AND EXISTS (SELECT 1 FROM orders o INDEXED BY orders_by_pickup WHERE o.pickup_id = p.id)").bind(offerId),
    db.prepare("SELECT r.id FROM delivery_rules r WHERE r.offer_id = ? AND EXISTS (SELECT 1 FROM orders o INDEXED BY orders_by_rule WHERE o.rule_id = r.id)").bind(offerId),
  ]);
  const ids = (rows: Row[]) => new Set(rows.map((row) => text(row.id)));
  return { items: ids(items.results), points: ids(points.results), rules: ids(rules.results) };
}

/**
 * Keep a merchant's change to a group buy (src/engine/edit.ts): the parts that stay are changed
 * where they are, so the orders that name them still do; new ones get an id; the ones that go, go.
 * One transaction. False, and nothing changed, when the tables turned it down: an order came in
 * meanwhile that names a part that would go, or takes more of an item than its new limit.
 */
export async function saveEdit(db: D1Database, offerId: string, edit: Edit, newId: () => string, now: number, revision = 0, changes: string[] = []): Promise<boolean> {
  const withIds = <T extends { id: string | null }>(list: T[]) => JSON.stringify(list.map((one) => ({ ...one, id: one.id ?? newId() })));
  const gone = (table: string, ids: string[]) => db.prepare(`DELETE FROM ${table} WHERE offer_id = ?1 AND id IN (SELECT value FROM json_each(?2))`).bind(offerId, JSON.stringify(ids));
  try {
    await db.batch([
      db
        // (定时开团: an opening time that moved is one its phones haven't been told of yet)
        // A stale writer must abort the entire batch, including the subsequent part upserts.
        // The doc_rev CHECK makes a failed comparison roll back even on a concurrent save.
        .prepare("UPDATE offers SET doc_rev = CASE WHEN doc_rev = ?10 THEN doc_rev + 1 ELSE -1 END, doc_fields = json_patch(doc_fields, ?11), title = ?2, note = ?3, closes_at = ?4, roster = ?5, deals = ?7, slots = ?8, opens_told = CASE WHEN opens_at IS ?9 THEN opens_told ELSE 0 END, opens_at = ?9, weekly = ?12, series = CASE WHEN ?12 != '' AND series = '' THEN id ELSE series END, status = CASE WHEN ?6 = 1 AND status = 'draft' THEN 'open' ELSE status END WHERE id = ?1")
        .bind(offerId, edit.title, edit.note, edit.closesAt, edit.roster, edit.publish ? 1 : 0, JSON.stringify(edit.deals), edit.slots ? JSON.stringify(edit.slots) : "", edit.opensAt, revision, JSON.stringify(Object.fromEntries(changes.map((key) => [key, revision + 1]))), edit.weekly ? JSON.stringify(edit.weekly) : ""),
      gone("items", edit.gone.items),
      gone("pickup_points", edit.gone.points),
      gone("delivery_rules", edit.gone.rules),
      // (WHERE true: without it SQLite reads the ON of ON CONFLICT as the join's. A picture stays as it is: the document has none.)
      db
        .prepare(
          `INSERT INTO items (id, offer_id, pos, section, name, variant, detail, photo, more_photos, price, compare_at, sale_price, sale_from, sale_until, multi_n, multi_pct, unit, weight_unit, step, least, stock, per_buyer, case_qty, allergens, pack, meal, taxed, daily, days, daily_on, created_at)
           SELECT json_extract(j.value, '$.id'), ?1, j.key, json_extract(j.value, '$.section'), json_extract(j.value, '$.name'), json_extract(j.value, '$.variant'), json_extract(j.value, '$.detail'),
             json_extract(j.value, '$.photo'), COALESCE(json_extract(j.value, '$.photos'), '[]'), json_extract(j.value, '$.price'), json_extract(j.value, '$.compareAt'), json_extract(j.value, '$.sale.price'), json_extract(j.value, '$.sale.from'), json_extract(j.value, '$.sale.until'), json_extract(j.value, '$.multi.n'), json_extract(j.value, '$.multi.pct'), json_extract(j.value, '$.unit'), json_extract(j.value, '$.weightUnit'), json_extract(j.value, '$.step'), json_extract(j.value, '$.least'), json_extract(j.value, '$.stock'), json_extract(j.value, '$.perBuyer'), json_extract(j.value, '$.case'), json_extract(j.value, '$.allergens'), COALESCE(json_extract(j.value, '$.pack'), ''), COALESCE(json_extract(j.value, '$.meal'), ''), json_extract(j.value, '$.taxed'), json_extract(j.value, '$.daily'), COALESCE(json_extract(j.value, '$.days'), 0), ?4, ?3
           FROM json_each(?2) AS j WHERE true
           ON CONFLICT (id) DO UPDATE SET pos = excluded.pos, section = excluded.section, name = excluded.name, variant = excluded.variant, detail = excluded.detail, photo = excluded.photo, more_photos = excluded.more_photos, price = excluded.price, compare_at = excluded.compare_at, sale_price = excluded.sale_price, sale_from = excluded.sale_from, sale_until = excluded.sale_until, multi_n = excluded.multi_n, multi_pct = excluded.multi_pct, unit = excluded.unit, weight_unit = excluded.weight_unit,
             step = excluded.step, least = excluded.least, stock = excluded.stock, per_buyer = excluded.per_buyer, case_qty = excluded.case_qty, allergens = excluded.allergens, pack = excluded.pack, meal = excluded.meal, taxed = excluded.taxed, days = excluded.days,
             daily = excluded.daily, daily_on = CASE WHEN items.daily IS excluded.daily THEN items.daily_on ELSE excluded.daily_on END
           WHERE items.offer_id = ?1`,
        )
        .bind(offerId, withIds(edit.items.map(storedItem)), now, vancouverDay(now)),
      db
        .prepare(
          `INSERT INTO pickup_points (id, offer_id, pos, name, address, hours, area, door)
           SELECT json_extract(j.value, '$.id'), ?1, j.key, json_extract(j.value, '$.name'), json_extract(j.value, '$.address'), json_extract(j.value, '$.hours'), json_extract(j.value, '$.area'), COALESCE(json_extract(j.value, '$.door'), '') FROM json_each(?2) AS j WHERE true
           ON CONFLICT (id) DO UPDATE SET pos = excluded.pos, name = excluded.name, address = excluded.address, hours = excluded.hours, area = excluded.area, door = excluded.door WHERE pickup_points.offer_id = ?1`,
        )
        .bind(offerId, withIds(edit.points)),
      db
        .prepare(
          `INSERT INTO delivery_rules (id, offer_id, pos, kind, label, min_total, fee, free_from, hours)
           SELECT json_extract(j.value, '$.id'), ?1, j.key, json_extract(j.value, '$.kind'), json_extract(j.value, '$.label'), json_extract(j.value, '$.min'), json_extract(j.value, '$.fee'), json_extract(j.value, '$.freeFrom'), json_extract(j.value, '$.hours') FROM json_each(?2) AS j WHERE true
           ON CONFLICT (id) DO UPDATE SET pos = excluded.pos, kind = excluded.kind, label = excluded.label, min_total = excluded.min_total, fee = excluded.fee, free_from = excluded.free_from, hours = excluded.hours WHERE delivery_rules.offer_id = ?1`,
        )
        .bind(offerId, withIds(edit.rules)),
    ]);
    return true;
  } catch (e) {
    return refusedByTable(e);
  }
}

/** The merchant's word that the goods are in (a time and a line), or its taking back (null). */
export async function setArrived(db: D1Database, offerId: string, arrived: Arrived | null): Promise<void> {
  await db.prepare("UPDATE offers SET arrived_at = ?, arrived_note = ? WHERE id = ?").bind(arrived?.at ?? null, arrived?.note ?? "", offerId).run();
}

/** Open a group buy for orders, or close it. */
export async function setOfferStatus(db: D1Database, offerId: string, status: "open" | "closed"): Promise<void> {
  await db.prepare("UPDATE offers SET status = ? WHERE id = ?").bind(status, offerId).run();
}

// ---------- 定时开团和开团提醒 (src/engine/opens.ts) ----------

/** A group buy whose opening its phones are to be told of. */
export interface OpeningDue {
  id: string;
  title: string;
  shop: string;
  opensAt: number;
  closesAt: number;
}

/**
 * The group buys put up ahead whose opening has come, or comes within `early`, that the phones
 * which asked haven't all been told of: taking orders by their status, not past their closing time,
 * at live shops. The soonest first.
 */
export async function opensDue(db: D1Database, now: number, early: number, limit: number): Promise<OpeningDue[]> {
  const { results } = await db
    .prepare(
      `SELECT f.id, f.title, f.opens_at, f.closes_at, s.name FROM offers f JOIN shops s ON s.id = f.shop_id
       WHERE f.opens_told = 0 AND f.opens_at IS NOT NULL AND f.opens_at <= ? AND f.status = 'open' AND f.closes_at > ? AND s.status = 'live' AND s.demo = 0
       ORDER BY f.opens_at LIMIT ?`,
    )
    .bind(now + early, now, limit)
    .all<Row>();
  return results.map((row) => ({ id: text(row.id), title: text(row.title), shop: text(row.name), opensAt: num(row.opens_at), closesAt: num(row.closes_at) }));
}

/**
 * 现在就开团: a group buy put up ahead opens now. Now is kept as its time (and its phones as not told
 * yet), so the ones that asked still hear. False, and nothing changed, when it wasn't waiting to open.
 */
export async function openNow(db: D1Database, offerId: string, now: number): Promise<boolean> {
  const done = await db.prepare("UPDATE offers SET opens_at = ?2, opens_told = 0 WHERE id = ?1 AND status = 'open' AND opens_at IS NOT NULL AND opens_at > ?2").bind(offerId, now).run();
  return (done.meta.changes ?? 0) > 0;
}

/** 开团提醒: how many phones asked to be told when this group buy opens. */
export async function remindersOf(db: D1Database, offerId: string): Promise<number> {
  return num((await db.prepare("SELECT COUNT(*) AS n FROM push_subs WHERE kind = 'offer' AND ref = ?").bind(offerId).first<Row>())?.n);
}

// ---------- what buyers say (src/engine/review.ts) ----------

const myReviewOf = (r: Row): MyReview => ({ code: text(r.order_code) || text(r.ref), stars: num(r.stars), words: text(r.words), name: text(r.name), goods: text(r.goods), reply: text(r.reply), photos: reviewPhotosIn(r.photos), at: num(r.created_at), ref: text(r.ref), helpful: num(r.helpful), hidden: num(r.hidden) === 1, ...((of) => of && { of })(visitKind(text(r.visit))) });
/** A review as anyone sees it: no order code, nothing about its being taken down. */
export const publicReview = ({ code: _code, hidden: _hidden, ...review }: MyReview): PublicReview => review;
const REVIEW_COLUMNS = "order_code, visit, stars, words, name, goods, reply, photos, hidden, created_at, ref, helpful";

/** What a review is of: an order by its code, or a visit by its name ("b:ABC234": src/engine/review.ts). */
export type Reviewed = { order: string } | { visit: string };
/** …as its row has it, and where the pictures sent for it are noted. */
const reviewed = (of: Reviewed) => ("order" in of ? ({ column: "order_code", uploads: "review_uploads", value: of.order } as const) : ({ column: "visit", uploads: "visit_uploads", value: of.visit } as const));

/** Keep a review: of what, its buyer's name as it shows ("" for whoever was there and left none) and what it was in a line. False when that has one already. */
export async function addReview(db: D1Database, of: Reviewed & { name: string; goods: string }, shopId: string, review: NewReview, now: number): Promise<boolean> {
  const done = await db
    .prepare(`INSERT INTO reviews (${reviewed(of).column}, shop_id, stars, words, name, goods, photos, created_at, ref) VALUES (?, ?, ?, ?, ?, ?, ?, ?, lower(hex(randomblob(6)))) ON CONFLICT DO NOTHING`)
    .bind(reviewed(of).value, shopId, review.stars, review.words, of.name, of.goods, JSON.stringify(review.photos), now)
    .run();
  return done.meta.changes > 0;
}

/** Of these visits, the ones somebody has reviewed. */
export async function visitsReviewed(db: D1Database, visits: readonly string[]): Promise<Set<string>> {
  if (!visits.length) return new Set();
  const { results } = await db.prepare(`SELECT visit FROM reviews WHERE visit IN (${visits.map(() => "?").join(", ")})`).bind(...visits).all<Row>();
  return new Set(results.map((row) => text(row.visit)));
}

/** The review of an order or a visit, or the one that goes by `ref`; taken down or not. Null when there's none. */
export async function reviewOf(db: D1Database, of: Reviewed | { ref: string }): Promise<(MyReview & { shopId: string }) | null> {
  const { column, value } = "ref" in of ? { column: "ref", value: of.ref } : reviewed(of);
  const row = await db.prepare(`SELECT ${REVIEW_COLUMNS}, shop_id FROM reviews WHERE ${column} = ?`).bind(value).first<Row>();
  return row ? { ...myReviewOf(row), shopId: text(row.shop_id) } : null;
}

/** A shop's reviews that are up, the newest first: `limit` of them, older than `before`. */
export async function shopReviews(db: D1Database, shopId: string, limit: number, before = Number.MAX_SAFE_INTEGER, shots = false): Promise<PublicReview[]> {
  const { results } = await db.prepare(`SELECT ${REVIEW_COLUMNS} FROM reviews WHERE shop_id = ? AND hidden = 0 AND created_at < ?${shots ? " AND photos != '[]'" : ""} ORDER BY created_at DESC LIMIT ?`).bind(shopId, before, limit).all<Row>();
  return results.map((row) => publicReview(myReviewOf(row)));
}

/** 有用: a shop's reviews the most helpful first (then the newest), skipping the ones shown already; with pictures only, or all. */
export async function helpfulReviews(db: D1Database, shopId: string, limit: number, skip: number, shots = false): Promise<PublicReview[]> {
  const { results } = await db.prepare(`SELECT ${REVIEW_COLUMNS} FROM reviews WHERE shop_id = ? AND hidden = 0${shots ? " AND photos != '[]'" : ""} ORDER BY helpful DESC, created_at DESC LIMIT ? OFFSET ?`).bind(shopId, limit, skip).all<Row>();
  return results.map((row) => publicReview(myReviewOf(row)));
}

/** 有用: a phone says a review helped it, or takes that back; how many have said so now. Null: no such review shown. */
export async function voteHelpful(db: D1Database, ref: string, voter: string, on: boolean, now: number): Promise<number | null> {
  const shown = await db.prepare("SELECT 1 AS ok FROM reviews WHERE ref = ? AND hidden = 0").bind(ref).first<Row>();
  if (!shown) return null;
  const [, , counted] = await db.batch<Row>([
    on ? db.prepare("INSERT INTO review_votes (ref, voter, created_at) VALUES (?, ?, ?) ON CONFLICT (ref, voter) DO NOTHING").bind(ref, voter, now) : db.prepare("DELETE FROM review_votes WHERE ref = ? AND voter = ?").bind(ref, voter),
    db.prepare("UPDATE reviews SET helpful = (SELECT COUNT(*) FROM review_votes WHERE ref = ?1) WHERE ref = ?1").bind(ref),
    db.prepare("SELECT helpful FROM reviews WHERE ref = ?").bind(ref),
  ]);
  return num(counted.results[0]?.helpful);
}

/** All of a shop's reviews, taken down too, the newest first (its people's list, 200 at most). */
export async function allReviews(db: D1Database, shopId: string): Promise<MyReview[]> {
  const { results } = await db.prepare(`SELECT ${REVIEW_COLUMNS} FROM reviews WHERE shop_id = ? ORDER BY created_at DESC LIMIT 200`).bind(shopId).all<Row>();
  return results.map(myReviewOf);
}

/** For each of these shops, its reviews that are up: how many, their stars together, how many still unanswered, how many with pictures. */
// ---------- 商品问答 (src/engine/questions.ts) ----------

/** A good's line on an order: the good's name, or the name of one of its options ("name · option"). */
const LINE_OF = (good: string) => `(l.name = ${good} OR substr(l.name, 1, length(${good}) + 3) = ${good} || ' · ')`;

/** A phone's question about a shop's good: as it shows on that phone, waiting. */
export async function addQuestion(db: D1Database, shopId: string, good: string, words: string, asker: string, now: number): Promise<PublicQuestion> {
  const row = await db
    .prepare("INSERT INTO questions (id, shop_id, good, words, asker, created_at) VALUES (lower(hex(randomblob(8))), ?, ?, ?, ?, ?) RETURNING id")
    .bind(shopId, good, words, asker, now)
    .first<Row>();
  return { id: text(row?.id), words, at: now, answers: [], count: 0, mine: true };
}

/** The visible answers of these questions, the shop's first, then the latest; ANSWERS_SHOWN of each, and how many each has. */
async function answersOf(db: D1Database, ids: readonly string[]): Promise<Map<string, { answers: PublicAnswer[]; count: number }>> {
  const of = new Map<string, { answers: PublicAnswer[]; count: number }>(ids.map((id) => [id, { answers: [], count: 0 }]));
  if (!ids.length) return of;
  const { results } = await db
    .prepare(`SELECT question_id, by_shop, name, words, created_at FROM answers WHERE hidden = 0 AND question_id IN (${ids.map(() => "?").join(", ")}) ORDER BY by_shop DESC, created_at DESC`)
    .bind(...ids)
    .all<Row>();
  for (const r of results) {
    const one = of.get(text(r.question_id));
    if (!one) continue;
    one.count++;
    if (one.answers.length < ANSWERS_SHOWN) one.answers.push({ shop: num(r.by_shop) === 1, name: text(r.name), words: text(r.words), at: num(r.created_at) });
  }
  return of;
}

/** A good's questions that have an answer (and those this phone asked, waiting), the latest first; and how many are answered. */
export async function goodQuestions(db: D1Database, shopId: string, good: string, asker: string, limit: number): Promise<{ questions: PublicQuestion[]; count: number }> {
  const answered = "EXISTS (SELECT 1 FROM answers a WHERE a.question_id = q.id AND a.hidden = 0)";
  const [listed, counted] = await db.batch<Row>([
    db.prepare(`SELECT q.id, q.words, q.created_at, q.asker FROM questions q WHERE q.shop_id = ?1 AND q.good = ?2 AND q.hidden = 0 AND (${answered} OR (?3 != '' AND q.asker = ?3)) ORDER BY q.created_at DESC LIMIT ?4`).bind(shopId, good, asker, limit),
    db.prepare(`SELECT COUNT(*) AS n FROM questions q WHERE q.shop_id = ?1 AND q.good = ?2 AND q.hidden = 0 AND ${answered}`).bind(shopId, good),
  ]);
  const said = await answersOf(db, listed.results.map((r) => text(r.id)));
  return {
    questions: listed.results.map((r) => ({ id: text(r.id), words: text(r.words), at: num(r.created_at), ...said.get(text(r.id))!, ...(asker && text(r.asker) === asker ? { mine: true } : {}) })),
    count: num(counted.results[0]?.n),
  };
}

/** 商品问答 on an order's page: questions about its goods, at its shop, that it hasn't answered (those with the fewest answers first). */
export async function orderQuestions(db: D1Database, code: string, limit: number): Promise<AskedQuestion[]> {
  const { results } = await db
    .prepare(
      `SELECT q.id, q.good, q.words, q.created_at, (SELECT COUNT(*) FROM answers a WHERE a.question_id = q.id AND a.hidden = 0) AS n
       FROM orders o JOIN offers f ON f.id = o.offer_id JOIN questions q ON q.shop_id = f.shop_id
       WHERE o.code = ?1 AND q.hidden = 0
         AND EXISTS (SELECT 1 FROM order_items l WHERE l.order_code = o.code AND ${LINE_OF("q.good")})
         AND NOT EXISTS (SELECT 1 FROM answers a WHERE a.question_id = q.id AND a.order_code = o.code)
       ORDER BY n, q.created_at DESC LIMIT ?2`,
    )
    .bind(code, limit)
    .all<Row>();
  return results.map((r) => ({ id: text(r.id), good: text(r.good), words: text(r.words), at: num(r.created_at), count: num(r.n) }));
}

/** A buyer's answer from their order: a question about one of its goods, at its shop, not hidden; once an order. True when it went in. */
export async function answerAsBuyer(db: D1Database, questionId: string, code: string, name: string, words: string, now: number): Promise<boolean> {
  try {
    const done = await db
      .prepare(
        `INSERT INTO answers (id, question_id, by_shop, order_code, name, words, created_at)
         SELECT lower(hex(randomblob(8))), q.id, 0, o.code, ?3, ?4, ?5
         FROM questions q JOIN offers f ON f.shop_id = q.shop_id JOIN orders o ON o.offer_id = f.id
         WHERE q.id = ?1 AND o.code = ?2 AND q.hidden = 0 AND EXISTS (SELECT 1 FROM order_items l WHERE l.order_code = o.code AND ${LINE_OF("q.good")})`,
      )
      .bind(questionId, code, name, words, now)
      .run();
    return (done.meta.changes ?? 0) > 0;
  } catch (e) {
    // (answered already)
    return refusedByTable(e);
  }
}

/** 商品问答, for a shop's people: its questions, the latest first, each with every answer, hidden ones too. */
export async function shopQuestions(db: D1Database, shopId: string, limit: number): Promise<MyQuestion[]> {
  const { results } = await db.prepare("SELECT id, good, words, created_at, hidden FROM questions WHERE shop_id = ? ORDER BY created_at DESC LIMIT ?").bind(shopId, limit).all<Row>();
  const ids = results.map((r) => text(r.id));
  const answers = ids.length
    ? (await db.prepare(`SELECT id, question_id, by_shop, name, words, created_at, hidden FROM answers WHERE question_id IN (${ids.map(() => "?").join(", ")}) ORDER BY by_shop DESC, created_at DESC`).bind(...ids).all<Row>()).results
    : [];
  return results.map((r) => ({
    id: text(r.id),
    good: text(r.good),
    words: text(r.words),
    at: num(r.created_at),
    hidden: num(r.hidden) === 1,
    answers: answers.filter((a) => text(a.question_id) === text(r.id)).map((a) => ({ id: text(a.id), shop: num(a.by_shop) === 1, name: text(a.name), words: text(a.words), at: num(a.created_at), hidden: num(a.hidden) === 1 })),
  }));
}

/** The shop's own answer to one of its questions, written or changed ("" takes it away); false when the question isn't the shop's. */
export async function answerAsShop(db: D1Database, questionId: string, shopId: string, words: string, now: number): Promise<boolean> {
  const mine = await db.prepare("SELECT 1 FROM questions WHERE id = ? AND shop_id = ?").bind(questionId, shopId).first();
  if (!mine) return false;
  if (!words) await db.prepare("DELETE FROM answers WHERE question_id = ? AND by_shop = 1").bind(questionId).run();
  else
    await db
      .prepare("INSERT INTO answers (id, question_id, by_shop, words, created_at) VALUES (lower(hex(randomblob(8))), ?1, 1, ?2, ?3) ON CONFLICT (question_id) WHERE by_shop = 1 DO UPDATE SET words = ?2, created_at = ?3, hidden = 0")
      .bind(questionId, words, now)
      .run();
  return true;
}

/** A shop hides one of its questions, or one of their answers, or shows it again; false when it isn't the shop's. */
export async function hideAsked(db: D1Database, kind: "question" | "answer", id: string, shopId: string, hidden: boolean): Promise<boolean> {
  const done =
    kind === "question"
      ? await db.prepare("UPDATE questions SET hidden = ? WHERE id = ? AND shop_id = ?").bind(hidden ? 1 : 0, id, shopId).run()
      : await db.prepare("UPDATE answers SET hidden = ? WHERE id = ? AND question_id IN (SELECT id FROM questions WHERE shop_id = ?)").bind(hidden ? 1 : 0, id, shopId).run();
  return (done.meta.changes ?? 0) > 0;
}

/** 商品问答 on the merchant's home: for each shop, its questions (not hidden), and those it hasn't answered. */
export async function questionSums(db: D1Database, shopIds: string[]): Promise<Map<string, { count: number; waiting: number }>> {
  if (!shopIds.length) return new Map();
  const { results } = await db
    .prepare(`SELECT q.shop_id, COUNT(*) AS n, COALESCE(SUM(NOT EXISTS (SELECT 1 FROM answers a WHERE a.question_id = q.id AND a.by_shop = 1)), 0) AS waiting FROM questions q WHERE q.hidden = 0 AND q.shop_id IN (${shopIds.map(() => "?").join(", ")}) GROUP BY q.shop_id`)
    .bind(...shopIds)
    .all<Row>();
  return new Map(results.map((r) => [text(r.shop_id), { count: num(r.n), waiting: num(r.waiting) }]));
}

export async function reviewSums(db: D1Database, shopIds: string[]): Promise<Map<string, { count: number; total: number; waiting: number; shots: number }>> {
  if (!shopIds.length) return new Map();
  const { results } = await db
    .prepare("SELECT shop_id, n, total, waiting, shots FROM review_tally WHERE n > 0 AND shop_id IN (SELECT value FROM json_each(?))")
    .bind(JSON.stringify(shopIds))
    .all<Row>();
  return new Map(results.map((row) => [text(row.shop_id), { count: num(row.n), total: num(row.total), waiting: num(row.waiting), shots: num(row.shots) }]));
}

// ---------- 勋章 (src/engine/badges.ts) ----------

/** 尝鲜: an order in a shop's first days. */
const EARLY_DAYS = 30;

/** 示例店: what an example hall has behind it, made up (its board is too: nobody has really been there). */
const SAMPLE_PAST = { visits: 236, took: 684_000, again: 19, buyers: 58 };

/** What a shop's row says for its badges (its permits, when it came, the owner's check). */
export const badgeInput = (row: Row) => ({ id: text(row.id), createdAt: num(row.created_at), permits: shopFacts(row).permits, permit: text(row.permit), checkedAt: numOrNull(row.permit_checked_at), answers: text(row.answers ?? "") });

/** What each of these shops has done, for its badges: from what's kept of its orders, visits and custom orders (offer_tally, came_tally, src/server/past.ts), not from the orders themselves. */
export async function shopFactsOf(
  db: D1Database,
  shops: readonly { id: string; createdAt: number; permits?: Permits; permit: string; checkedAt: number | null; answers?: string }[],
  now: number,
  said?: ReturnType<typeof reviewSums>,
): Promise<Map<string, ShopFacts>> {
  if (!shops.length) return new Map();
  const ids = shops.map((shop) => shop.id);
  const marks = ids.map(() => "?").join(", ");
  const [[handed, listed, came, written], reviews, pasts] = await Promise.all([db.batch<Row>([
    db.prepare(`SELECT f.shop_id, SUM(t.handed) AS orders, SUM(t.sales) AS sales FROM offers f JOIN offer_tally t ON t.offer_id = f.id WHERE f.shop_id IN (${marks}) GROUP BY f.shop_id`).bind(...ids),
    db.prepare(`SELECT f.shop_id, COUNT(DISTINCT i.name) AS goods, COUNT(DISTINCT CASE WHEN i.photo IS NOT NULL AND i.photo != '' THEN i.name END) AS pictured
      FROM offers f JOIN items i ON i.offer_id = f.id WHERE f.shop_id IN (${marks}) AND f.status = 'open' AND f.closes_at > ? AND i.price > 0 GROUP BY f.shop_id`).bind(...ids, now),
    // (预约和定制, T105: what it's there for, and what came of it)
    db.prepare(`SELECT c.shop_id, c.visits, c.took, c.made, c.made_for, s.demo, json_extract(NULLIF(s.booking, ''), '$.on') AS books, json_extract(NULLIF(s.custom, ''), '$.on') AS makes
      FROM came_tally c JOIN shops s ON s.id = c.shop_id WHERE c.shop_id IN (${marks})`).bind(...ids),
    // (记一单, T146: among the first, and no badge comes of what a shop wrote down itself)
    db.prepare(`SELECT f.shop_id, COUNT(*) AS orders, SUM(MAX(0, COALESCE(o.final, o.goods + o.fee) - o.off - o.refunded)) AS sales FROM offers f JOIN orders o INDEXED BY orders_written ON o.offer_id = f.id
      WHERE f.shop_id IN (${marks}) AND o.source = '${WRITTEN}' AND o.status != 'cancelled' AND o.picked_at IS NOT NULL GROUP BY f.shop_id`).bind(...ids),
  ]), said ?? reviewSums(db, ids), shopPasts(db, ids, now)]);
  const by = (rows: { results: Row[] }) => new Map(rows.results.map((row) => [text(row.shop_id), row]));
  const [h, l, c, w] = [by(handed), by(listed), by(came), by(written)];
  return new Map(shops.map((shop) => {
    const said = sumsOf(reviews.get(shop.id));
    const been = c.get(shop.id);
    const books = num(been?.books) === 1;
    const sample = books && num(been?.demo) === 1 ? SAMPLE_PAST : { visits: 0, took: 0, again: 0 };
    return [shop.id, {
      health: healthOf(shop.permits, shop.permit, shop.checkedAt),
      sales: num(h.get(shop.id)?.sales ?? 0) - num(w.get(shop.id)?.sales ?? 0) + num(been?.took) + num(been?.made_for) + sample.took,
      orders: num(h.get(shop.id)?.orders ?? 0) - num(w.get(shop.id)?.orders ?? 0),
      visits: num(been?.visits) + sample.visits,
      made: num(been?.made),
      books,
      makes: num(been?.makes) === 1,
      goods: num(l.get(shop.id)?.goods ?? 0),
      pictured: num(l.get(shop.id)?.pictured ?? 0),
      stars: said.stars,
      reviews: said.reviews,
      ...usualOf(shop.answers ?? ""),
      regulars: (pasts.get(shop.id)?.again ?? 0) + sample.again,
      days: Math.max(0, Math.floor((now - shop.createdAt) / DAY_MS)),
    } satisfies ShopFacts];
  }));
}

/** What the numbers these orders were placed with have done, for the buyer's badges: real shops only (not examples). */
export async function buyerFactsOf(db: D1Database, phoneKeys: readonly string[]): Promise<BuyerFacts> {
  const keys = [...new Set(phoneKeys.filter(Boolean))];
  if (!keys.length) return { orders: 0, shops: 0, reviews: 0, pictures: 0, invites: 0, early: 0 };
  const marks = keys.map(() => "?").join(", ");
  const mine = `SELECT o.code FROM orders o JOIN offers f ON f.id = o.offer_id JOIN shops s ON s.id = f.shop_id WHERE o.phone_key IN (${marks}) AND o.status != 'cancelled' AND s.demo = 0`;
  const [placed, said, brought] = await db.batch<Row>([
    db.prepare(`SELECT COUNT(*) AS orders, COUNT(DISTINCT f.shop_id) AS shops, COUNT(DISTINCT CASE WHEN o.created_at - s.created_at < ${EARLY_DAYS * DAY_MS} THEN f.shop_id END) AS early
      FROM orders o JOIN offers f ON f.id = o.offer_id JOIN shops s ON s.id = f.shop_id WHERE o.phone_key IN (${marks}) AND o.status != 'cancelled' AND s.demo = 0`).bind(...keys),
    db.prepare(`SELECT COUNT(*) AS reviews, SUM(r.photos != '[]') AS pictures FROM reviews r WHERE r.hidden = 0 AND r.order_code IN (${mine})`).bind(...keys),
    db.prepare(`SELECT COUNT(*) AS invites FROM orders o WHERE o.status != 'cancelled' AND o.invited_by IN (${mine})`).bind(...keys),
  ]);
  const one = (rows: { results: Row[] }) => rows.results[0] ?? {};
  return {
    orders: num(one(placed).orders ?? 0),
    shops: num(one(placed).shops ?? 0),
    early: num(one(placed).early ?? 0),
    reviews: num(one(said).reviews ?? 0),
    pictures: num(one(said).pictures ?? 0),
    invites: num(one(brought).invites ?? 0),
  };
}

/**
 * 卫生许可 · 已核实: the site's owner checked a shop's permits as they stood when stated at `at` (or
 * takes the check back: null). "busy": they've been stated anew since the owner read them.
 */
export async function checkPermits(db: D1Database, slug: string, at: number | null): Promise<"ok" | "notfound" | "busy"> {
  const shop = await shopBySlug(db, slug);
  if (!shop) return "notfound";
  if (at !== null && at !== (shop.permits?.at ?? 0)) return "busy";
  // (the statement checked still the one there as the check goes in)
  const done = await db
    .prepare(`UPDATE shops SET permit_checked_at = ?1 WHERE slug = ?2 AND (?1 IS NULL OR COALESCE(json_extract(CASE WHEN json_valid(permits) THEN permits END, '$.at'), 0) = ?1)`)
    .bind(at, slug)
    .run();
  return done.meta.changes > 0 ? "ok" : "busy";
}

/** The shops with health permits to check, the unchecked first (the newest of those first), for the owner. */
export async function permitsToCheck(db: D1Database, limit: number): Promise<{ slug: string; name: string; permit: string; permits: Permits; checkedAt: number | null }[]> {
  const { results } = await db
    .prepare(`SELECT slug, name, permit, permits, permit_checked_at FROM shops WHERE status = 'live' AND demo = 0 AND permits LIKE '%"kinds"%' ORDER BY created_at DESC LIMIT 200`)
    .all<Row>();
  return results
    .map((row) => ({ slug: text(row.slug), name: text(row.name), permit: text(row.permit), permits: shopFacts(row).permits ?? { kinds: [], at: 0 }, checkedAt: numOrNull(row.permit_checked_at) }))
    .filter((shop) => healthOf(shop.permits, shop.permit, null) > 0)
    .sort((a, b) => Number(healthOf(a.permits, a.permit, a.checkedAt) === 2) - Number(healthOf(b.permits, b.permit, b.checkedAt) === 2))
    .slice(0, limit);
}

/** A shop's stars and its count of reviews, as its card says them. */
export const sumsOf = (sum: { count: number; total: number } | undefined): { stars: number | null; reviews: number } => ({ stars: starsOf(sum?.count ?? 0, sum?.total ?? 0), reviews: sum?.count ?? 0 });

/** The merchant's answer to a review ("" takes it off). */
export async function answerReview(db: D1Database, ref: string, reply: string, now: number): Promise<void> {
  await db.prepare("UPDATE reviews SET reply = ?, replied_at = ? WHERE ref = ?").bind(reply, reply ? now : null, ref).run();
}

/**
 * A shop's reviews it hasn't been told of (up, not taken down): how many, the first `max` of them
 * (oldest first), when the newest was written, and the shop's name.
 */
export async function unnoticedReviews(db: D1Database, shopId: string, max: number): Promise<{ shop: string; slug: string; count: number; last: number; reviews: PublicReview[] }> {
  const [rows, counted] = await db.batch<Row>([
    db.prepare(`SELECT ${REVIEW_COLUMNS} FROM reviews INDEXED BY reviews_unnoticed WHERE shop_id = ? AND noticed = 0 AND hidden = 0 ORDER BY created_at LIMIT ?`).bind(shopId, max),
    db.prepare("SELECT s.name, s.slug, COUNT(r.ref) AS n, MAX(r.created_at) AS last FROM shops s LEFT JOIN reviews r INDEXED BY reviews_unnoticed ON r.shop_id = s.id AND r.noticed = 0 AND r.hidden = 0 WHERE s.id = ? GROUP BY s.id").bind(shopId),
  ]);
  const head = counted.results[0];
  return { shop: text(head?.name), slug: text(head?.slug), count: num(head?.n ?? 0), last: num(head?.last ?? 0), reviews: rows.results.map((row) => publicReview(myReviewOf(row))) };
}

/** A shop's reviews written up to `upTo` count as told of (a mail went out, or its people opened them). */
export async function markReviewsNoticed(db: D1Database, shopId: string, upTo: number): Promise<void> {
  await db.prepare("UPDATE reviews INDEXED BY reviews_unnoticed SET noticed = 1 WHERE shop_id = ? AND noticed = 0 AND created_at <= ?").bind(shopId, upTo).run();
}

/** Shops with reviews they haven't been told of and no review mail yet on `day` (the gate `reviewmail:<shop>`), for the timer. */
export async function shopsWithNewReviews(db: D1Database, day: string, max: number): Promise<string[]> {
  const { results } = await db
    .prepare("SELECT DISTINCT r.shop_id FROM reviews r WHERE r.noticed = 0 AND r.hidden = 0 AND NOT EXISTS (SELECT 1 FROM gates g WHERE g.key = 'reviewmail:' || r.shop_id AND g.day = ?) LIMIT ?")
    .bind(day, max)
    .all<Row>();
  return results.map((row) => text(row.shop_id));
}

/**
 * What a shop's buyers made of one of its goods, known by its name (every option of it, in every
 * group buy of the shop): the latest reviews of orders that had it. (An order's line keeps the
 * good's name, with its option after " · ".)
 */
export async function goodTalk(db: D1Database, shopId: string, name: string, limit: number, shots: number): Promise<{ reviews: PublicReview[]; shots: PublicReview[]; shotCount: number }> {
  // (its name, or its name and " · " and an option: compared as text, not with LIKE, which D1 refuses
  // past 50 bytes, a name of 16 Chinese characters)
  const had = "(l.name = ?2 OR substr(l.name, 1, length(?2) + 3) = ?2 || ' · ')";
  const theirs = `r.shop_id = ?1 AND r.hidden = 0 AND EXISTS (SELECT 1 FROM order_items l WHERE l.order_code = r.order_code AND ${had})`;
  const [said, shown, counted] = await db.batch<Row>([
    db.prepare(`SELECT ${REVIEW_COLUMNS} FROM reviews r WHERE ${theirs} ORDER BY r.created_at DESC LIMIT ?3`).bind(shopId, name, limit),
    // (大家晒的图: those with pictures)
    db.prepare(`SELECT ${REVIEW_COLUMNS} FROM reviews r INDEXED BY reviews_shown WHERE ${theirs} AND r.photos != '[]' ORDER BY r.created_at DESC LIMIT ?3`).bind(shopId, name, shots),
    db.prepare(`SELECT COUNT(*) AS n FROM reviews r INDEXED BY reviews_shown WHERE ${theirs} AND r.photos != '[]'`).bind(shopId, name),
  ]);
  const read = (rows: Row[]) => rows.map((row) => publicReview(myReviewOf(row)));
  return { reviews: read(said.results), shots: read(shown.results), shotCount: num(counted.results[0]?.n ?? 0) };
}

/**
 * 已售: for each good (its group buy, and its name), how many orders that stand at its shop have had
 * a good of that name (an option of it too), from any of the shop's group buys. Keyed
 * `${offerId}\n${name}`. `whose`: the shop of each group buy, where it's known; `pasts`: those
 * shops' pasts, where they've been read.
 */
export async function soldCounts(db: D1Database, goods: readonly { offerId: string; name: string }[], whose?: ReadonlyMap<string, string>, pasts?: ReadonlyMap<string, ShopPast>): Promise<Map<string, number>> {
  const wanted = [...new Map(goods.map((good) => [`${good.offerId}\n${good.name}`, [good.offerId, good.name]])).values()];
  if (!wanted.length) return new Map();
  const offers = [...new Set(wanted.map(([offerId]) => offerId))];
  const [shopOf, of] = await Promise.all([
    whose ?? db.prepare("SELECT id, shop_id FROM offers WHERE id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(offers)).all<Row>().then(({ results }) => new Map(results.map((row) => [text(row.id), text(row.shop_id)]))),
    pasts ?? (whose ? shopPasts(db, offers.flatMap((offerId) => whose.get(offerId) ?? [])) : shopPasts(db, offers, undefined, true)),
  ]);
  return new Map(wanted.map(([offerId, name]) => [`${offerId}\n${name}`, soldIn(of.get(shopOf.get(offerId) ?? ""), name)]));
}

/** 回头客: a shop's customers (phone numbers with an order that stands, a visit, something made for them), and how many of them have two or more; `sample`: an example shop that takes bookings. */
export async function repeatOf(db: D1Database, shopId: string, sampled: Promise<boolean>): Promise<{ buyers: number; again: number }> {
  const [pasts, sample] = await Promise.all([shopPasts(db, [shopId]), sampled]);
  const past = pasts.get(shopId);
  return { buyers: (past?.buyers ?? 0) + (sample ? SAMPLE_PAST.buyers : 0), again: (past?.again ?? 0) + (sample ? SAMPLE_PAST.again : 0) };
}

/** A shown shop's own goods (its shop's goods, not a group buy's), each good once (its first option): their pages, for the sitemap. */
export async function listedGoods(db: D1Database, limit: number): Promise<{ offerId: string; itemId: string }[]> {
  const { results } = await db
    .prepare(
      `SELECT i.offer_id, i.id FROM items i JOIN offers f ON f.id = i.offer_id JOIN shops s ON s.id = f.shop_id
       WHERE s.status = 'live' AND s.listed = 1 AND s.demo = 0 AND f.kind = 'store' AND f.status != 'draft'
         AND i.id = (SELECT j.id FROM items j WHERE j.offer_id = i.offer_id AND j.section = i.section AND j.name = i.name ORDER BY j.pos LIMIT 1)
       ORDER BY s.created_at DESC, i.pos LIMIT ?`,
    )
    .bind(limit)
    .all<Row>();
  return results.map((row) => ({ offerId: text(row.offer_id), itemId: text(row.id) }));
}

/**
 * What's new at shops a phone kept (补货和上新): their own goods put up since `since` (to order any
 * day, newest first, a few a shop) and their group buys opened since then and taking orders. Only
 * shops that are open; only those with news.
 */
export async function shopNews(db: D1Database, slugs: string[], since: number, now: number): Promise<ShopNews[]> {
  if (!slugs.length) return [];
  const marks = slugs.map(() => "?").join(", ");
  const [goods, offers, shops] = await db.batch<Row>([
    db
      .prepare(
        `SELECT i.offer_id, i.id, i.name, i.variant, i.pack, i.meal, i.section, i.price, i.compare_at, i.sale_price, i.sale_from, i.sale_until, i.multi_n, i.multi_pct, i.days, i.daily, COALESCE(i.weight_unit, i.unit) AS unit, i.photo, i.step, i.least, i.stock, i.sold, i.per_buyer, s.slug
         FROM items i JOIN offers f ON f.id = i.offer_id JOIN shops s ON s.id = f.shop_id
         WHERE s.slug IN (${marks}) AND s.status = 'live' AND f.kind = 'store' AND f.status = 'open' AND i.created_at >= ?
         ORDER BY i.created_at DESC, i.pos LIMIT 120`,
      )
      .bind(...slugs, since),
    db
      .prepare(
        `SELECT f.id, f.title, f.closes_at, f.opens_at, s.slug FROM offers f JOIN shops s ON s.id = f.shop_id
         WHERE s.slug IN (${marks}) AND s.status = 'live' AND f.kind = 'group' AND f.status = 'open' AND f.closes_at > ? AND f.created_at >= ?
         ORDER BY f.created_at DESC LIMIT 60`,
      )
      .bind(...slugs, now, since),
    db.prepare(`SELECT slug, name, look FROM shops WHERE slug IN (${marks}) AND status = 'live'`).bind(...slugs),
  ]);
  const news = new Map<string, ShopNews>();
  for (const row of shops.results) {
    const look = lookOf(text(row.look));
    news.set(text(row.slug), { slug: text(row.slug), name: text(row.name), logo: look.logo, color: look.color, store: null, goods: [], offers: [] });
  }
  for (const row of goods.results) {
    const shop = news.get(text(row.slug));
    if (!shop || shop.goods.length >= NEWS_GOODS_MAX) continue;
    shop.store = text(row.offer_id);
    shop.goods.push(shopGoodOf(row, now));
  }
  for (const row of offers.results) {
    const shop = news.get(text(row.slug));
    if (shop && shop.offers.length < NEWS_OFFERS_MAX) shop.offers.push({ id: text(row.id), title: text(row.title), closesAt: num(row.closes_at), opensAt: opened(row, now) ? null : num(row.opens_at) });
  }
  // (in the order the phone kept them; only the ones with something new)
  return slugs.map((slug) => news.get(slug)).filter((shop): shop is ShopNews => !!shop && (shop.goods.length > 0 || shop.offers.length > 0));
}
/** A shop's news: at most so many new goods, and so many new group buys. */
const NEWS_GOODS_MAX = 8;
const NEWS_OFFERS_MAX = 3;

/**
 * Goods as they stand now, by their group buy and id (what a phone kept): public ones only (not a
 * draft's, not a shop's still waiting), each with whether it can be had now. The rest aren't there.
 */
export async function lookGoods(db: D1Database, wanted: { offerId: string; itemId: string }[], now: number): Promise<Map<string, LookedGood>> {
  if (!wanted.length) return new Map();
  const { results } = await db
    .prepare(
      `SELECT i.id, i.offer_id, i.name, i.variant, i.photo, i.price, i.compare_at, i.sale_price, i.sale_from, i.sale_until, COALESCE(i.weight_unit, i.unit) AS unit, i.stock, i.sold, i.least, f.status AS offer_status, f.kind AS offer_kind, f.closes_at, f.opens_at, s.slug, s.name AS shop_name, s.status AS shop_status, s.demo
       FROM items i JOIN offers f ON f.id = i.offer_id JOIN shops s ON s.id = f.shop_id
       WHERE i.id IN (${wanted.map(() => "?").join(", ")}) AND f.status != 'draft' AND s.status != 'pending'`,
    )
    .bind(...wanted.map((good) => good.itemId))
    .all<Row>();
  const found = new Map<string, LookedGood>();
  for (const row of results) {
    const open = row.shop_status === "live" && row.offer_status === "open" && (row.offer_kind === "store" || num(row.closes_at) > now) && opened(row, now);
    const stocked = row.stock === null || row.stock === undefined || num(row.stock) - num(row.sold) >= num(row.least);
    found.set(`${text(row.offer_id)}:${text(row.id)}`, {
      offerId: text(row.offer_id),
      itemId: text(row.id),
      name: text(row.name),
      variant: text(row.variant),
      photo: typeof row.photo === "string" && PHOTO_RE.test(row.photo) ? row.photo : null,
      ...pricedAt({ price: num(row.price), compareAt: numOrNull(row.compare_at), sale: saleOf(row) }, now),
      unit: row.unit as Unit,
      left: open && stocked,
      shop: { slug: text(row.slug), name: text(row.shop_name), ...(num(row.demo) ? { demo: true as const } : {}) },
    });
  }
  return found;
}

/**
 * The coupons a phone claimed (我的券), by group buy: each one still public (not a draft, its shop not
 * waiting to be let in), whether it takes orders now, and of the codes asked, those still among its
 * coupons (shown on its page), each with whether it's used up.
 */
export async function lookCoupons(db: D1Database, wanted: { offerId: string; codes: string[] }[], now: number): Promise<CouponsPage["offers"]> {
  if (!wanted.length) return [];
  const ids = wanted.map((one) => one.offerId);
  const at = ids.map(() => "?").join(", ");
  const [offers, uses] = await db.batch<Row>([
    db.prepare(`SELECT f.id, f.title, f.kind, f.status, f.closes_at, f.opens_at, f.deals, s.slug, s.name, s.status AS shop_status FROM offers f JOIN shops s ON s.id = f.shop_id WHERE f.id IN (${at}) AND f.status != 'draft' AND s.status != 'pending'`).bind(...ids),
    db.prepare(`SELECT offer_id, deal_code, COUNT(*) AS n FROM orders WHERE offer_id IN (${at}) AND deal_code != '' AND status != 'cancelled' GROUP BY offer_id, deal_code`).bind(...ids),
  ]);
  const found = new Map(offers.results.map((row) => [text(row.id), row]));
  const out: CouponsPage["offers"] = [];
  for (const { offerId, codes } of wanted) {
    const row = found.get(offerId);
    if (!row) continue;
    const used = Object.fromEntries(uses.results.filter((use) => use.offer_id === offerId).map((use) => [text(use.deal_code), num(use.n)]));
    const coupons = couponsOf(dealsIn(row.deals, MONEY_MAX), used).filter((coupon) => codes.includes(coupon.code));
    if (!coupons.length) continue;
    const store = row.kind === "store";
    out.push({
      offerId,
      title: store ? "" : text(row.title),
      store,
      shop: { slug: text(row.slug), name: text(row.name) },
      open: row.shop_status === "live" && row.status === "open" && (store || num(row.closes_at) > now) && opened(row, now),
      closesAt: num(row.closes_at),
      coupons,
    });
  }
  return out;
}

/** The site's owner takes a review down, or puts it back. */
export async function hideReview(db: D1Database, ref: string, hidden: boolean): Promise<void> {
  await db.prepare("UPDATE reviews SET hidden = ? WHERE ref = ?").bind(hidden ? 1 : 0, ref).run();
}

const sqlDay = (column: string) => `date((${column} - ${vancouverTime("1970-01-01", 0)}) / 1000, 'unixepoch')`;

// Migration 0003 gave the original test shop a random suffix. A private shop can still be real.
const nonExample = "s.demo = 0 AND s.slug != 'damituan-test' AND s.slug NOT LIKE 'damituan-test-%'";
const realShop = `s.status != 'pending' AND ${nonExample}`;
const handovers = `FROM orders o JOIN offers f ON f.id=o.offer_id JOIN shops s ON s.id=f.shop_id
  LEFT JOIN delivery_rules r ON r.id=o.rule_id
  WHERE ${realShop} AND o.status!='cancelled' AND o.picked_at <= ?1 AND ${notRefunded}`;

async function followOf(db: D1Database, now: number): Promise<GrowthRows["follow"]> {
  const today = vancouverDay(now);
  const start = periodOf(today, "week");
  const monday = vancouverTime(start, 0);
  const midnight = vancouverTime(today, 0);
  const from = vancouverDay(midnight - 179 * DAY_MS);
  const through = vancouverDay(midnight - 31 * DAY_MS);
  const [weekly, approvals, buyers] = await db.batch<Row>([
    db.prepare(`WITH active AS (
      SELECT s.id, MAX(o.picked_at >= ?2 AND ${localOrder}) AS current,
        MAX(o.picked_at < ?2 AND ${localOrder}) AS prior,
        SUM(o.picked_at >= ?2 AND r.kind='post') AS posted
      ${handovers} AND o.picked_at >= ?3 GROUP BY s.id)
      SELECT SUM(current) AS shops, SUM(current AND prior) AS retained, SUM(posted) AS posted,
        (SELECT COUNT(*) FROM shops s WHERE ${realShop} AND s.created_at <= ?1) AS real FROM active`)
      .bind(now, monday, monday - 7 * DAY_MS),
    // No publication log exists. Use the first non-draft offer, respecting scheduled openings.
    db.prepare(`WITH approved AS (
      SELECT s.id, a.shop_id IS NULL AS owner, COALESCE(a.decided_at,s.created_at) AS admitted
      FROM shops s LEFT JOIN applications a ON a.shop_id=s.id
      WHERE ${realShop} AND (a.state='accepted' OR a.shop_id IS NULL)
    ), deliveries AS (
      SELECT s.id, o.picked_at AS at, ${sqlDay("o.picked_at")} AS day ${handovers} AND ${localOrder}
    ), milestones AS (
      SELECT a.id, a.owner, date(${sqlDay("a.admitted")},'-6 days','weekday 1') AS week,
        EXISTS (SELECT 1 FROM offers f WHERE f.shop_id=a.id AND f.status!='draft'
          AND MAX(f.created_at,COALESCE(f.opens_at,0)) >= a.admitted
          AND MAX(f.created_at,COALESCE(f.opens_at,0)) < a.admitted + 7 * ${DAY_MS}) AS listed,
        MIN(d.at) < a.admitted + 14 * ${DAY_MS} AS first,
        COUNT(DISTINCT d.day) >= 2 AS second
      FROM approved a LEFT JOIN deliveries d ON d.id=a.id AND d.at >= a.admitted AND d.at < a.admitted + 28 * ${DAY_MS}
      WHERE a.admitted BETWEEN ?2 AND ?1 GROUP BY a.id
    ) SELECT week, owner, COUNT(*) AS shops, SUM(listed) AS listed, SUM(first) AS first, SUM(second) AS second
      FROM milestones GROUP BY week, owner ORDER BY week`).bind(now, monday - 11 * 7 * DAY_MS),
    // Find the first ever handover before restricting its date. Both keys stay inside SQLite.
    db.prepare(`WITH days AS (
      SELECT DISTINCT s.id, o.phone_key, ${sqlDay("o.picked_at")} AS day
      ${handovers} AND ${localOrder} AND o.phone_key!=''
    ), visits AS (
      SELECT day, MIN(day) OVER buyer AS first, LEAD(day) OVER buyer AS next
      FROM days WINDOW buyer AS (PARTITION BY id, phone_key ORDER BY day)
    ) SELECT COUNT(*) AS eligible, COUNT(*) FILTER (WHERE next <= date(first,'+30 days')) AS returned
      FROM visits WHERE day=first AND first BETWEEN ?2 AND ?3`).bind(now, from, through),
  ]);
  const w = weekly.results[0];
  const b = buyers.results[0];
  const cohorts: GrowthRows["follow"]["cohorts"] = [];
  let ownerCreated = 0;
  for (const row of approvals.results) {
    if (row.owner) {
      ownerCreated += num(row.shops);
      continue;
    }
    const week = text(row.week);
    // Even Sunday's last approval must have had the full observation window.
    const mature = (days: number, count: unknown) =>
      vancouverTime(week, 0) + (7 + days) * DAY_MS <= now ? Number(count ?? 0) : null;
    cohorts.push({ week, shops: num(row.shops), listed: mature(7, row.listed), first: mature(14, row.first), second: mature(28, row.second) });
  }
  return {
    week: { start, shops: num(w.shops), retained: num(w.retained), posted: num(w.posted), real: num(w.real) },
    cohorts, ownerCreated,
    repeat: { from, through, eligible: num(b.eligible), returned: num(b.returned) },
  };
}

/** Whole-tool totals. Find first orders before filtering to the requested dates. */
export async function growthRowsOf(db: D1Database, since: number, now: number): Promise<GrowthRows & { sources: ReportSource[] }> {
  const period = since === reportFrom("month", now) ? "date(day,'start of month')" : "date(day,'-6 days','weekday 1')";
  const standing = `FROM orders o JOIN offers f ON f.id = o.offer_id JOIN shops s ON s.id = f.shop_id
    LEFT JOIN delivery_rules r ON r.id=o.rule_id
    WHERE ${realShop} AND o.status != 'cancelled'`;
  const span = `${standing} AND o.created_at BETWEEN ? AND ?`;
  const sums = "COUNT(*) AS orders, SUM(MAX(0, COALESCE(o.final, o.goods + o.fee) - o.off - o.refunded)) AS sales";
  const [days, buyers, applied, opened, sold, current, sources] = await db.batch<Row>([
    db.prepare(`SELECT ${sqlDay("o.created_at")} AS day, ${sums} ${span} GROUP BY day`).bind(since, now),
    db.prepare(`WITH history AS (
      SELECT DISTINCT o.phone_key, ${sqlDay("o.created_at")} AS day
      ${standing} AND o.phone_key != '' AND o.created_at <= ?1
    ), visits AS (
      SELECT phone_key, day, MIN(day) OVER (PARTITION BY phone_key) AS first FROM history
    ), buyers AS (
      SELECT phone_key, ${period} AS period, MAX(day=first) AS fresh, COUNT(*) AS days
      FROM visits WHERE day >= ?2 GROUP BY phone_key, period
    )
    SELECT period AS day, COUNT(*) AS buyers, SUM(fresh) AS fresh, SUM(days>1) AS again FROM buyers GROUP BY period
    UNION ALL SELECT NULL, COUNT(*), SUM(fresh), SUM(days>1) FROM (
      SELECT MAX(fresh) AS fresh, SUM(days) AS days FROM buyers GROUP BY phone_key
    )`).bind(now, vancouverDay(since)),
    db.prepare(`SELECT ${sqlDay("s.created_at")} AS day, COUNT(*) AS n
      FROM shops s JOIN applications a ON a.shop_id = s.id
      WHERE ${nonExample} AND s.created_at BETWEEN ? AND ? GROUP BY day`).bind(since, now),
    db.prepare(`SELECT ${sqlDay("opened_at")} AS day, COUNT(*) AS n FROM (
      SELECT a.decided_at AS opened_at FROM applications a JOIN shops s ON s.id=a.shop_id WHERE a.state = 'accepted' AND ${realShop}
      UNION ALL
      SELECT s.created_at FROM shops s WHERE ${realShop}
        AND NOT EXISTS (SELECT 1 FROM applications a WHERE a.shop_id = s.id)
    ) WHERE opened_at BETWEEN ? AND ? GROUP BY day`).bind(since, now),
    db.prepare(`SELECT ${sqlDay("first_order_at")} AS day, COUNT(*) AS n FROM shops s
      WHERE ${realShop} AND first_order_at BETWEEN ? AND ? GROUP BY day`).bind(since, now),
    db.prepare(`SELECT COUNT(*) FILTER (WHERE status = 'live') AS live,
      COUNT(*) FILTER (WHERE status = 'live' AND listed = 1) AS listed, COUNT(first_order_at) AS sold,
      (SELECT COUNT(*) FROM applications WHERE state = 'waiting') AS waiting
      FROM shops s WHERE ${realShop}`),
    db.prepare(`SELECT o.source, ${handedCount}, ${sums} ${span} GROUP BY o.source ORDER BY orders DESC, sales DESC`).bind(since, now),
  ]);
  const daily = (r: Row) => ({ day: text(r.day), n: num(r.n) });
  const counts = current.results[0];
  return {
    days: days.results.map(r => ({ day: text(r.day), orders: num(r.orders), sales: num(r.sales) })),
    follow: await followOf(db, now),
    buyers: buyers.results.map(r => ({ day: r.day === null ? null : text(r.day), buyers: num(r.buyers), newBuyers: num(r.fresh), again: num(r.again) })),
    applied: applied.results.map(daily),
    opened: opened.results.map(daily),
    sold: sold.results.map(daily),
    now: { live: num(counts.live), listed: num(counts.listed), sold: num(counts.sold), waiting: num(counts.waiting) },
    sources: sources.results.map(r => ({ source: keptSource(r.source), handed: num(r.handed), orders: num(r.orders), sales: num(r.sales) })),
  };
}

export async function saveEvents(db: D1Database, at: number, device: string, session: string, lang: string, source: Source, city: string | null, events: NewEvent[]) {
  // Both inserts see the same hourly allowance in one transaction. Visits go last.
  const allowance = "(SELECT count(*) FROM events WHERE device = ? AND at > ?) <= ?";
  const limit = [device, at - 3_600_000, 300 - events.length];
  const words = events.filter(e => e.kind === "search" && e.q && e.n != null);
  const visits = db.prepare(`INSERT INTO events (at, device, session, lang, source, city, kind, page, shop, offer, item, n, helped, what, batch_pos)
    SELECT ?, ?, ?, ?, ?, ?, value->>'kind', value->>'page', value->>'shop', value->>'offer',
      value->>'item', value->>'n', value->>'helped', value->>'what', key
    FROM json_each(?) WHERE ${allowance} ORDER BY key`)
    .bind(at, device, session, lang, source, city, JSON.stringify(events), ...limit);
  if (!words.length) {
    await visits.run();
    return;
  }
  await db.batch([
    db.prepare(`INSERT INTO search_words (day, device, q, n, helped)
      SELECT ?, ?, value->>'q', value->>'n', coalesce(value->>'helped', 0)
      FROM json_each(?) WHERE ${allowance}
      ON CONFLICT(day, device, q) DO UPDATE SET n=excluded.n, helped=excluded.helped`)
      .bind(vancouverDay(at), device, JSON.stringify(words), ...limit),
    visits,
  ]);
}

const firstSearchDay = (now: number) => vancouverDay(now - 29 * DAY_MS);

export async function expireEvents(db: D1Database, now: number) {
  await db.batch([
    db.prepare("DELETE FROM events WHERE at < ?").bind(now - 180 * DAY_MS),
    db.prepare("DELETE FROM search_words WHERE day < ?").bind(firstSearchDay(now)),
  ]);
}

export async function searchCounts(db: D1Database, now: number) {
  const { results } = await db.prepare(`SELECT q, helped > 0 AS found, count(DISTINCT device) AS devices
    FROM search_words WHERE day BETWEEN ? AND ? AND n = 0
    GROUP BY q, found HAVING count(DISTINCT device) >= 5 ORDER BY devices DESC, q`)
    .bind(firstSearchDay(now), vancouverDay(now)).all<{ q: string; found: number; devices: number }>();
  const list = (flag: number) => results.filter(row => row.found === flag).map(({ q, devices }) => ({ q, devices }));
  return { helped: list(1), missing: list(0) };
}

const COMING_DAYS = 30;
/** Who looks at the pages for merchants, and how far they go (T184): each phone or computer once, and once a source. */
export async function newcomersOf(db: D1Database, now: number): Promise<NewcomersPage> {
  const from = now - COMING_DAYS * DAY_MS;
  const { results } = await db
    .prepare(
      `WITH each AS (
        SELECT device, source, MAX(kind = 'view') AS seen, MAX(kind = 'sell' AND what = 'try') AS tried, MAX(kind = 'sell' AND what = 'open') AS opened
        FROM events WHERE at >= ?1 AND page = 'sell' AND kind IN ('view', 'sell') GROUP BY device, source
      ) SELECT NULL AS source, COUNT(DISTINCT CASE WHEN seen THEN device END) AS seen, COUNT(DISTINCT CASE WHEN tried THEN device END) AS tried,
          COUNT(DISTINCT CASE WHEN opened THEN device END) AS opened,
          (SELECT COUNT(*) FROM shops s JOIN applications a ON a.shop_id = s.id WHERE ${nonExample} AND s.created_at >= ?1) AS applied FROM each
        UNION ALL SELECT source, SUM(seen), SUM(tried), SUM(opened), 0 FROM each GROUP BY source`,
    )
    .bind(from)
    .all<Row>();
  const counts = (row: Row) => ({ seen: num(row.seen), tried: num(row.tried), opened: num(row.opened) });
  const all = results.find((row) => row.source === null)!;
  const sources = results.filter((row) => row.source !== null).map((row) => ({ source: text(row.source) as Source, ...counts(row) }));
  return { days: COMING_DAYS, ...counts(all), applied: num(all.applied), sources: sources.sort((a, b) => b.seen - a.seen || a.source.localeCompare(b.source)) };
}

type Panels = GrowthPage["events"][number];
export async function eventCounts(db: D1Database, periods: { day: string }[], now: number): Promise<Panels[]> {
  const starts = periods.map(p => vancouverTime(p.day, 0));
  const first = starts.findIndex(start => start >= now - 180 * DAY_MS);
  const unavailable: Panels = { funnel: null, directAdds: null, extra: null, sources: [], shops: [] };
  if (first < 0) return periods.map(() => unavailable);
  const rows = await db.batch(starts.flatMap((start, i) => {
    if (i < first) return [];
    const range = (fields: string, filter = "") => db.prepare(
      `SELECT ${fields} FROM events WHERE at >= ? AND at < ? ${filter}`
    ).bind(start, starts[i + 1] ?? now + 1);
    return [
      // Each window can only advance a path after its preceding step. Rowids break
      // ties between beacons in the same millisecond; JSON positions order a beacon.
      db.prepare(`WITH steps AS (
        SELECT device, session, offer, kind, page,
          ROW_NUMBER() OVER (PARTITION BY device,session,offer
            ORDER BY at, rowid-COALESCE(batch_pos,0), batch_pos) AS pos
        FROM events WHERE at>=? AND at<? AND kind IN ('view','add','checkout','order')
          AND (offer IS NOT NULL OR (kind='add' AND page IN ('good','shop')))
      ), viewed AS (
        SELECT *, MIN(pos) FILTER (WHERE kind='view' AND page='buy') OVER path AS v
        FROM steps WINDOW path AS (PARTITION BY device,session,offer)
      ), added AS (
        SELECT *, MIN(pos) FILTER (WHERE kind='add' AND page='buy' AND pos>v) OVER path AS a
        FROM viewed WINDOW path AS (PARTITION BY device,session,offer)
      ), paths AS (
        SELECT device,session,offer, v,a, MIN(pos) FILTER (WHERE kind='checkout' AND page='buy' AND pos>a) AS c,
          MAX(pos) FILTER (WHERE kind='order') AS last_order,
          MAX(kind='add' AND page IN ('good','shop')) AS direct
        FROM added GROUP BY device,session,offer
      ) SELECT COUNT(v) AS views, COUNT(a) AS adds, COUNT(c) AS checkouts,
        COUNT(*) FILTER (WHERE last_order>c) AS orders, COUNT(DISTINCT device) FILTER (WHERE direct) AS directAdds
      FROM paths`).bind(start, starts[i + 1] ?? now + 1),
      range("source, count(DISTINCT device) AS devices, sum(kind='order') AS orders, sum(kind='extrasee') AS seen, sum(kind='extraadd') AS added", "GROUP BY source ORDER BY source"),
      range("shop, (SELECT s.name FROM shops s WHERE s.slug = events.shop) AS label, sum(kind='view' AND page='shop') AS views, sum(kind='add') AS adds, sum(kind='order') AS orders",
        "AND shop IS NOT NULL GROUP BY shop HAVING count(DISTINCT CASE WHEN kind='view' AND page='shop' THEN device END) >= 5 ORDER BY views DESC, shop LIMIT 10"),
    ];
  }));
  const searches = await searchCounts(db, now);
  return periods.map((_, i) => {
    if (i < first) return unavailable;
    const offset = (i - first) * 3;
    const [counts, sources, shops] = rows.slice(offset, offset + 3);
    const { views, adds, checkouts, orders, directAdds } = counts.results[0] as Record<string, number>;
    const from = sources.results as (Panels["sources"][number] & { seen: number; added: number })[];
    return {
      funnel: [views, adds, checkouts, orders].map(Number), directAdds,
      extra: { seen: from.reduce((all, one) => all + one.seen, 0), added: from.reduce((all, one) => all + one.added, 0) },
      sources: from.map(({ source, devices, orders }) => ({ source, devices, orders })),
      searches: i === periods.length - 1 ? searches : undefined,
      shops: shops.results as Panels["shops"],
    };
  });
}

// Cache only the words. Each search still checks which goods are visible and taking orders.
const SEARCH_TTL = 30 * 86_400_000;

export async function cachedTerms(db: D1Database, q: string, now: number): Promise<string[] | null> {
  const row = await db.prepare("SELECT terms FROM search_terms WHERE q = ? AND at > ?").bind(q, now - SEARCH_TTL).first<{ terms: string }>();
  return row ? JSON.parse(row.terms) : null;
}

export async function saveTerms(db: D1Database, q: string, terms: string[], now: number) {
  await db.prepare("INSERT OR REPLACE INTO search_terms (q, terms, at) VALUES (?, ?, ?)").bind(q, JSON.stringify(terms), now).run();
}

export async function expireTerms(db: D1Database, now: number) {
  await db.prepare("DELETE FROM search_terms WHERE at <= ?").bind(now - SEARCH_TTL).run();
}
