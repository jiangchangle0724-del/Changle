// 热门 15 (src/engine/top.ts), kept: the best sellers counted every hour, the places merchants take a day at a time, and
// what came of them. Home asks for what stands at the front of 为你推荐 (`homeTop`), a merchant's page for its own side of
// it (`topPage`). What merchants put under others' goods like theirs (类似商品, src/server/near.ts) is kept the same way, in
// tables of its own (`KEPT`).
import type { HomeTop, PromoNews, PromosPage, ShopGood, TopGood, TopPage } from "../api";
import { isAway } from "../engine/away";
import { AHEAD, BEST, BEST_DAYS, BEST_LEAST, EACH_DAY, KEPT_SPOTS, MEMBER_DAYS, PLACES, SPOTS, spotOn, topDays, type AdPlace, type Spot, type Taken } from "../engine/top";
import { dayAfter, vancouverDay, vancouverTime } from "../engine/time";
import type { Shop, ShopKind } from "../engine/types";
import { anew } from "./standing";
import { goodsOf, HAD } from "./store";
import type { Who } from "./who";

type Row = Record<string, unknown>;
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number => (typeof v === "number" ? v : 0);
const DAY = 86_400_000;
/** More than are shown, for those that can't be had just now. */
const COUNTED = 12;
/** How far back a merchant's page looks at what came of it. */
const BACK_DAYS = 30;
/** What was there and what came of it is kept this long, and then gone. */
const KEPT_DAYS = 60;
/** Where each place's are kept, and what's counted of them (src/engine/events.ts). */
const KEPT: Record<AdPlace, { up: string; sales: string; seen: string; opened: string }> = {
  home: { up: "promos", sales: "promo_sales", seen: "topsee", opened: "topopen" },
  near: { up: "near_promos", sales: "near_sales", seen: "nearsee", opened: "nearopen" },
};
/** Taking orders at `?1`, at a shop that's shown on home; at the top of it, a real one's: nothing else stands there. */
const SHOWN = "f.status = 'open' AND f.closes_at > ?1 AND (f.opens_at IS NULL OR f.opens_at <= ?1) AND s.status = 'live' AND s.listed = 1";
const STANDS = `${SHOWN} AND s.demo = 0`;

/**
 * Orders in the last thirty days, from which on the best sellers are counted once a day and not each hour: counting reads
 * each of them some twenty times over, and D1's free plan reads five million rows a day for all of changle.ca (T104).
 */
const BUSY = 500;

/**
 * What the most different people bought lately (by phone number), counted afresh. An order called off, a sample, or one of
 * the shop's own people doesn't count. `hourly`: only if there's been an order since the last count, and not in a busy month.
 */
export async function countBest(db: D1Database, now: number, hourly = false): Promise<void> {
  if (hourly) {
    const last = await db.prepare("SELECT (SELECT at FROM top_best WHERE id = 1) AS counted, (SELECT MAX(created_at) FROM orders) AS ordered").first<Row>();
    if (typeof last?.counted === "number" && num(last.ordered) < last.counted) return;
    const lately = await db.prepare(`SELECT COUNT(*) AS n FROM (SELECT 1 FROM orders WHERE created_at >= ?1 LIMIT ${BUSY + 1})`).bind(now - BEST_DAYS * DAY).first<Row>();
    if (num(lately?.n) > BUSY) return;
  }
  const { results } = await db
    .prepare(
      `SELECT f.shop_id AS shop, i.name AS name, COUNT(DISTINCT o.phone_key) AS buyers, MAX(o.created_at) AS last
       FROM orders o JOIN offers f ON f.id = o.offer_id JOIN shops s ON s.id = f.shop_id JOIN order_items l ON l.order_code = o.code JOIN items i ON i.id = l.item_id
       WHERE o.created_at >= ?1 AND o.status != 'cancelled' AND o.sample = 0 AND o.own = 0 AND s.demo = 0 AND s.status = 'live' AND s.listed = 1
       GROUP BY f.shop_id, i.name HAVING buyers >= ?2 ORDER BY buyers DESC, last DESC LIMIT ?3`,
    )
    .bind(now - BEST_DAYS * DAY, BEST_LEAST, COUNTED)
    .all<Row>();
  const goods = results.map((row) => ({ shop: text(row.shop), name: text(row.name), buyers: num(row.buyers) }));
  await db.prepare("INSERT INTO top_best (id, at, goods) VALUES (1, ?1, ?2) ON CONFLICT(id) DO UPDATE SET at = excluded.at, goods = excluded.goods").bind(now, JSON.stringify(goods)).run();
  await anew(db, "home");
}

/** The front as it stands: the best sellers that can be had, and today's promoted ones in the order they were put there (each phone puts them in an order of its own). What a shop on its days off (休息几天) sells any day waits until it's back. */
export async function homeTop(db: D1Database, now: number): Promise<HomeTop> {
  const [counted, put] = await db.batch<Row>([db.prepare("SELECT goods FROM top_best WHERE id = 1"), db.prepare("SELECT offer_id AS offer, name FROM promos WHERE day = ?1 ORDER BY at").bind(vancouverDay(now))]);
  const sold = JSON.parse(text(counted.results[0]?.goods) || "[]") as { shop: string; name: string; buyers: number }[];
  if (!sold.length && !put.results.length) return { best: [], picks: [] };
  const where = "SELECT i.id, i.offer_id, i.name, f.shop_id, f.kind, s.slug, s.name AS shop, s.kind AS trade FROM json_each(?2) w";
  const [bests, picked] = await db.batch<Row>([
    // (a good sold in last week's group buy is this week's good of that name; the shop's own goods first, they stay)
    db.prepare(`${where} JOIN offers f ON f.shop_id = w.value->>'shop' JOIN shops s ON s.id = f.shop_id JOIN items i ON i.offer_id = f.id AND i.name = w.value->>'name' WHERE ${STANDS} AND ${HAD(now)} ORDER BY w.key, f.kind = 'store' DESC, f.closes_at DESC, i.pos`).bind(now, JSON.stringify(sold)),
    db.prepare(`${where} JOIN offers f ON f.id = w.value->>'offer' JOIN shops s ON s.id = f.shop_id JOIN items i ON i.offer_id = f.id AND i.name = w.value->>'name' WHERE ${STANDS} AND ${HAD(now)} ORDER BY w.key, i.pos`).bind(now, JSON.stringify(put.results)),
  ]);
  const rows = [...bests.results, ...picked.results];
  if (!rows.length) return { best: [], picks: [] };
  const goods = new Map((await goodsOf(db, [...new Set(rows.map((row) => text(row.offer_id)))], 1000, now, "", [...new Set(rows.map((row) => text(row.id)))])).map((good) => [good.id, good]));
  // each good whole, its options together; one with no picture, or sold out, stands aside until it can be had again
  const whole = (list: Row[]): TopGood[][] => {
    const byGood = new Map<string, TopGood[]>();
    for (const row of list) {
      const good = goods.get(text(row.id));
      if (!good) continue;
      const key = `${text(row.offer_id)}\n${text(row.name)}`;
      const { detail: _, ...tile } = good as ShopGood & { offerId: string };
      byGood.set(key, [...(byGood.get(key) ?? []), { ...tile, store: text(row.kind) === "store", shop: { slug: text(row.slug), name: text(row.shop), kind: text(row.trade) as ShopKind } }]);
    }
    return [...byGood.values()].filter((options) => options.some((one) => one.left) && options.some((one) => one.photo));
  };
  const shopOf = new Map(bests.results.map((row) => [`${text(row.offer_id)}\n${text(row.name)}`, text(row.shop_id)]));
  const seen = new Set<string>();
  const best: TopGood[] = [];
  for (const options of whole(bests.results)) {
    const shop = shopOf.get(`${options[0].offerId}\n${options[0].name}`);
    const one = sold.find((each) => each.shop === shop && each.name === options[0].name);
    if (!one || seen.has(`${shop}\n${one.name}`)) continue;
    seen.add(`${shop}\n${one.name}`);
    best.push(...options.map((good) => ({ ...good, buyers: one.buyers })));
    if (seen.size === BEST) break;
  }
  const stands = new Set(best.map((good) => `${good.offerId}\n${good.name}`));
  return { best, picks: whole(picked.results).flat().filter((good) => !stands.has(`${good.offerId}\n${good.name}`)) };
}

/** The kept places an account may still take in a day's month; none without a membership. */
const memberLeft = (who: Who, used: ReadonlyMap<string, number>, day: string): number => (who.member ? MEMBER_DAYS - (used.get(day.slice(0, 7)) ?? 0) : 0);

/** Seen, opened and sold, made up. */
const SAMPLE: Record<AdPlace, readonly (readonly [number, number, number])[]> = { home: [[214, 31, 5], [143, 22, 3]], near: [[96, 18, 3], [71, 9, 1]] };
/** 示例店: nothing it puts there is anywhere. Its back office shows how the page looks in use (it says so): one of its goods there now, one that was, fewer places left the sooner the day. */
function sampleOf(page: TopPage): TopPage {
  const up = page.goods.slice(0, SAMPLE[page.place].length).map(({ offerId, id: itemId, name, photo }, n) => {
    const [seen, opened, sold] = SAMPLE[page.place][n];
    return { offerId, itemId, name, photo, days: (n ? [-6, -5, -4] : [-1, 0, 1]).map((at) => ({ day: dayAfter(page.today, at), kind: "free" as const })), seen, opened, sold };
  });
  const days = page.days.map(({ day }, n) => ({ day, spot: "free" as const, left: Math.min(SPOTS, 3 + 2 * n), mine: up.filter((one) => one.days.some((its) => its.day === day)).length }));
  return { ...page, sample: true, up, days, member: false, memberLeft: 0 };
}

/** How many a count has for a good (of one kind, where it has several). */
const countIn = (rows: readonly Row[], offerId: string, name: string, kind?: string): number => num(rows.find((row) => row.offer_id === offerId && row.name === name && (!kind || row.kind === kind))?.n);

/** A merchant's side of it: what it may put there and when, and what came of what it did. */
export async function topPage(db: D1Database, shop: Shop & { listed: boolean }, who: Who, place: AdPlace, now: number): Promise<TopPage> {
  const { up: promos, sales, seen, opened } = KEPT[place];
  const today = vancouverDay(now);
  const days = topDays(today);
  const since = dayAfter(today, -BACK_DAYS);
  const from = now - BACK_DAYS * DAY;
  const why: TopPage["why"] = shop.status !== "live" ? "closed" : !shop.listed && !shop.demo ? "unlisted" : null;
  const [offers, taken, mine, used, looked, sold] = await db.batch<Row>([
    db.prepare(`SELECT f.id, f.title, f.kind, f.slots, f.closes_at FROM offers f JOIN shops s ON s.id = f.shop_id WHERE f.shop_id = ?2 AND ${SHOWN} ORDER BY f.kind = 'store' DESC, f.closes_at LIMIT 10`).bind(now, shop.id),
    db.prepare(`SELECT day, kind, COUNT(*) AS n FROM ${promos} WHERE day >= ?1 GROUP BY day, kind`).bind(today),
    db.prepare(`SELECT p.day, p.kind, p.offer_id, p.name, (SELECT i.id FROM items i WHERE i.offer_id = p.offer_id AND i.name = p.name ORDER BY i.photo IS NULL, i.pos LIMIT 1) AS item FROM ${promos} p WHERE p.shop_id = ?1 AND p.day >= ?2 ORDER BY p.day`).bind(shop.id, since),
    db.prepare("SELECT substr(day, 1, 7) AS month, COUNT(*) AS n FROM promos WHERE account = ?1 AND kind = 'member' AND day >= ?2 GROUP BY month").bind(who.id, `${today.slice(0, 7)}-01`),
    // (by the phones that saw it and opened it, each once a visit)
    db.prepare("SELECT i.offer_id, i.name, e.kind, COUNT(DISTINCT e.session) AS n FROM events e JOIN items i ON i.id = e.item WHERE e.shop = ?1 AND e.at >= ?2 AND e.kind IN (?3, ?4) GROUP BY i.offer_id, i.name, e.kind").bind(shop.slug, from, seen, opened),
    db.prepare(`SELECT p.offer_id, p.name, COUNT(*) AS n FROM ${sales} p JOIN orders o ON o.code = p.order_code JOIN offers f ON f.id = p.offer_id WHERE f.shop_id = ?1 AND p.at >= ?2 AND o.status != 'cancelled' GROUP BY p.offer_id, p.name`).bind(shop.id, from),
  ]);
  const ids = offers.results.map((row) => text(row.id));
  // (the shop's own first, then its group buys', the soonest to close first)
  const goods = why ? [] : (await goodsOf(db, ids, 1000, now)).sort((a, b) => ids.indexOf(a.offerId) - ids.indexOf(b.offerId));
  const titles = new Map(offers.results.map((row) => [text(row.id), text(row.kind) === "store" ? "" : text(row.title)]));
  // (休息几天: what it sells any day isn't to be had then, so it wouldn't stand there; where buyers book a time, it would)
  const rests = new Set(offers.results.filter((row) => text(row.kind) === "store" && !text(row.slots)).map((row) => text(row.id)));
  const takenOf = (day: string, kind: Spot): number => num(taken.results.find((row) => row.day === day && row.kind === kind)?.n);
  const takenOn = (day: string): Taken => ({ free: takenOf(day, "free"), member: takenOf(day, "member") });
  const usedIn = new Map(used.results.map((row) => [text(row.month), num(row.n)]));
  const up = new Map<string, TopPage["up"][number]>();
  const photos = new Map(goods.filter((good) => good.photo).map((good) => [`${good.offerId}\n${good.name}`, good.photo]));
  for (const row of mine.results) {
    const offerId = text(row.offer_id);
    const name = text(row.name);
    const key = `${offerId}\n${name}`;
    const one = up.get(key) ?? { offerId, itemId: text(row.item), name, photo: photos.get(key) ?? null, days: [], seen: countIn(looked.results, offerId, name, seen), opened: countIn(looked.results, offerId, name, opened), sold: countIn(sold.results, offerId, name) };
    one.days.push({ day: text(row.day), kind: text(row.kind) as Spot });
    up.set(key, one);
  }
  // (under others' goods there's a place for everybody)
  const spotFor = (day: string): Spot | null => (place === "near" ? "free" : spotOn(takenOn(day), day === today, memberLeft(who, usedIn, day)));
  const page: TopPage = {
    name: shop.name,
    place,
    why,
    today,
    days: days.map((day) => {
      const its = mine.results.filter((row) => row.day === day).length;
      return { day, spot: its >= EACH_DAY[place] ? null : spotFor(day), left: SPOTS - takenOn(day).free - takenOn(day).member, mine: its, ...(isAway(shop.away, now, day) ? { away: true as const } : {}) };
    }),
    // (one a good, with a picture: what's put at the top of home has to be worth looking at)
    goods: [...new Map(goods.filter((good) => good.photo && good.left).reverse().map((good) => [`${good.offerId}\n${good.name}`, good])).values()].reverse().map(({ detail: _, ...good }) => ({ ...good, title: titles.get(good.offerId) ?? "", ...(rests.has(good.offerId) ? { rests: true as const } : {}) })),
    up: [...up.values()],
    member: who.member === true,
    memberLeft: Math.max(0, memberLeft(who, usedIn, today)),
    now,
  };
  return shop.demo && !why ? sampleOf(page) : page;
}

/** A good put forward there on these days, each while there's a place for it. The days it got, and those it didn't. */
export async function putUp(db: D1Database, shop: Shop, who: Who, place: AdPlace, offerId: string, name: string, days: readonly string[], now: number): Promise<{ got: string[]; full: string[] }> {
  const today = vancouverDay(now);
  const got: string[] = [];
  const full: string[] = [];
  const { up: promos } = KEPT[place];
  const rules =
    place === "near"
      ? "?8 = ?8"
      : `(SELECT COUNT(*) FROM promos WHERE day = ?1) < ${SPOTS} AND CASE ?5
           WHEN 'free' THEN ?8 = 1 OR (SELECT COUNT(*) FROM promos WHERE day = ?1 AND kind = 'free') < ${SPOTS - KEPT_SPOTS}
           ELSE (SELECT COUNT(*) FROM promos WHERE day = ?1 AND kind = 'member') < ${KEPT_SPOTS}
             AND (SELECT COUNT(*) FROM promos WHERE account = ?6 AND kind = 'member' AND substr(day, 1, 7) = substr(?1, 1, 7)) < ${MEMBER_DAYS}
         END`;
  for (const day of days) {
    // (the places are counted in the same statement that takes one: two merchants at once can't both have the last)
    const take = (kind: Spot) =>
      db
        .prepare(
          `INSERT INTO ${promos} (day, shop_id, offer_id, name, kind, account, at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7
           WHERE (SELECT COUNT(*) FROM ${promos} WHERE day = ?1 AND shop_id = ?2) < ${EACH_DAY[place]} AND ${rules}
           ON CONFLICT(day, offer_id, name) DO NOTHING`,
        )
        .bind(day, shop.id, offerId, name, kind, who.id, now, day === today ? 1 : 0)
        .run();
    let done = (await take("free")).meta.changes > 0;
    if (!done && place === "home" && who.member && day !== today) done = (await take("member")).meta.changes > 0;
    // (there already: that's what was asked for)
    if (!done) done = !!(await db.prepare(`SELECT 1 FROM ${promos} WHERE day = ?1 AND offer_id = ?2 AND name = ?3`).bind(day, offerId, name).first());
    (done ? got : full).push(day);
  }
  if (got.length && place === "home") await anew(db, "home");
  return { got, full };
}

/** Once a day: what's too old for any page goes. */
export async function expireTop(db: D1Database, now: number): Promise<void> {
  await db.batch(
    PLACES.flatMap((place) => [
      db.prepare(`DELETE FROM ${KEPT[place].up} WHERE day < ?1`).bind(dayAfter(vancouverDay(now), -KEPT_DAYS)),
      db.prepare(`DELETE FROM ${KEPT[place].sales} WHERE at < ?1`).bind(now - KEPT_DAYS * DAY),
    ]),
  );
}

/** Taken down, from today on (what has been stays, for the numbers). */
export async function takeDown(db: D1Database, shop: Shop, place: AdPlace, offerId: string, name: string, days: readonly string[], now: number): Promise<void> {
  await db.prepare(`DELETE FROM ${KEPT[place].up} WHERE shop_id = ?1 AND offer_id = ?2 AND name = ?3 AND day >= ?4 AND day IN (SELECT value FROM json_each(?5))`).bind(shop.id, offerId, name, vancouverDay(now), JSON.stringify(days.slice(0, AHEAD))).run();
  if (place === "home") await anew(db, "home");
}

/** One of a promoted good's own: of its options the first with a photo. */
const its = (what: "id" | "photo"): string => `(SELECT i.${what} FROM items i WHERE i.offer_id = p.offer_id AND i.name = p.name ORDER BY i.photo IS NULL, i.pos LIMIT 1)`;
/** Nothing there for so many days, and 今天 says there's room. */
const IDLE_DAYS = 14;

/** 今天 (T183): what came of what the shop had there yesterday, or has since today; with nothing there lately, how much room home has. */
export async function promoNews(db: D1Database, shop: Shop & { listed: boolean }, now: number): Promise<PromoNews> {
  const today = vancouverDay(now);
  const yesterday = dayAfter(today, -1);
  if (shop.demo) {
    // (示例店: nothing of it is anywhere; numbers as its 推广商品 page makes up)
    const { results } = await db.prepare(`SELECT i.id, i.offer_id, i.name, i.photo FROM items i JOIN offers f ON f.id = i.offer_id JOIN shops s ON s.id = f.shop_id WHERE f.shop_id = ?2 AND i.photo IS NOT NULL AND ${SHOWN} ORDER BY f.kind = 'store' DESC, i.pos LIMIT 2`).bind(now, shop.id).all<Row>();
    const goods = results.map((row, n) => {
      const place = PLACES[n];
      const [seen, opened, sold] = SAMPLE[place][0];
      return { place, offerId: text(row.offer_id), itemId: text(row.id), name: text(row.name), photo: text(row.photo), whole: true, until: n ? yesterday : dayAfter(today, 1), seen, opened, sold };
    });
    return { goods, left: null, today, sample: true };
  }
  const from = vancouverTime(yesterday, 0);
  const midnight = vancouverTime(today, 0);
  const kinds = PLACES.flatMap((place) => [KEPT[place].seen, KEPT[place].opened]);
  const [looked, room, ...kept] = await db.batch<Row>([
    db.prepare("SELECT i.offer_id, i.name, e.kind, e.at >= ?3 AS late, COUNT(DISTINCT e.session) AS n FROM events e JOIN items i ON i.id = e.item WHERE e.shop = ?1 AND e.at >= ?2 AND e.kind IN (?4, ?5, ?6, ?7) GROUP BY i.offer_id, i.name, e.kind, late").bind(shop.slug, from, midnight, ...kinds),
    db.prepare(`SELECT (SELECT COUNT(*) FROM promos WHERE day = ?2) AS taken, EXISTS (SELECT 1 FROM items i JOIN offers f ON f.id = i.offer_id JOIN shops s ON s.id = f.shop_id WHERE f.shop_id = ?3 AND i.photo IS NOT NULL AND ${STANDS}) AS some`).bind(now, today, shop.id),
    ...PLACES.flatMap((place) => [
      db.prepare(`SELECT p.day, p.offer_id, p.name, ${its("id")} AS item, ${its("photo")} AS photo FROM ${KEPT[place].up} p WHERE p.shop_id = ?1 AND p.day >= ?2 ORDER BY p.day`).bind(shop.id, dayAfter(today, -IDLE_DAYS)),
      db.prepare(`SELECT p.offer_id, p.name, p.at >= ?3 AS late, COUNT(*) AS n FROM ${KEPT[place].sales} p JOIN orders o ON o.code = p.order_code JOIN offers f ON f.id = p.offer_id WHERE f.shop_id = ?1 AND p.at >= ?2 AND o.status != 'cancelled' GROUP BY p.offer_id, p.name, late`).bind(shop.id, from, midnight),
    ]),
  ]);
  const goods = PLACES.flatMap((place, n) => {
    const [there, sold] = [kept[n * 2].results, kept[n * 2 + 1].results];
    const byGood = new Map<string, Row[]>();
    for (const row of there) byGood.set(`${text(row.offer_id)}\n${text(row.name)}`, [...(byGood.get(`${text(row.offer_id)}\n${text(row.name)}`) ?? []), row]);
    return [...byGood.values()].flatMap((rows): PromoNews["goods"] => {
      const days = rows.map((row) => text(row.day));
      const whole = days.includes(yesterday);
      if (!whole && !days.includes(today)) return [];
      const [offerId, name] = [text(rows[0].offer_id), text(rows[0].name)];
      const then = (list: readonly Row[]) => list.filter((row) => num(row.late) === (whole ? 0 : 1));
      return [{ place, offerId, itemId: text(rows[0].item), name, photo: text(rows[0].photo) || null, whole, until: days[days.length - 1], seen: countIn(then(looked.results), offerId, name, KEPT[place].seen), opened: countIn(then(looked.results), offerId, name, KEPT[place].opened), sold: countIn(then(sold), offerId, name) }];
    });
  });
  const lately = PLACES.some((_, n) => kept[n * 2].results.length > 0);
  return { goods: goods.sort((a, b) => b.seen - a.seen), left: lately || !num(room.results[0]?.some) ? null : Math.max(0, SPOTS - num(room.results[0]?.taken)), today };
}

/** 站长 (T179): what every shop has in either place from today on, and what came of it. */
export async function promosPage(db: D1Database, now: number): Promise<PromosPage> {
  const today = vancouverDay(now);
  const from = now - BACK_DAYS * DAY;
  const read = await Promise.all(
    PLACES.map(async (place) => {
      const { up, sales, seen, opened } = KEPT[place];
      const [there, looked, sold] = await db.batch<Row>([
        db.prepare(`SELECT p.day, p.offer_id, p.name, s.slug, s.name AS shop, ${its("id")} AS item, ${its("photo")} AS photo FROM ${up} p JOIN shops s ON s.id = p.shop_id WHERE p.day >= ?1 ORDER BY p.day, p.at`).bind(today),
        db.prepare(`SELECT i.offer_id, i.name, e.kind, COUNT(DISTINCT e.session) AS n FROM events e JOIN items i ON i.id = e.item
          WHERE e.shop IN (SELECT s.slug FROM ${up} p JOIN shops s ON s.id = p.shop_id WHERE p.day >= ?1) AND e.at >= ?2 AND e.kind IN (?3, ?4) GROUP BY i.offer_id, i.name, e.kind`).bind(today, from, seen, opened),
        db.prepare(`SELECT p.offer_id, p.name, COUNT(*) AS n FROM ${sales} p JOIN orders o ON o.code = p.order_code WHERE p.at >= ?1 AND o.status != 'cancelled' GROUP BY p.offer_id, p.name`).bind(from),
      ]);
      const goods = new Map<string, PromosPage["goods"][number]>();
      for (const row of there.results) {
        const [offerId, name] = [text(row.offer_id), text(row.name)];
        const one = goods.get(`${offerId}\n${name}`);
        if (one) one.days.push(text(row.day));
        else
          goods.set(`${offerId}\n${name}`, {
            place,
            shop: { slug: text(row.slug), name: text(row.shop) },
            offerId,
            itemId: text(row.item),
            name,
            photo: text(row.photo) || null,
            days: [text(row.day)],
            seen: countIn(looked.results, offerId, name, seen),
            opened: countIn(looked.results, offerId, name, opened),
            sold: countIn(sold.results, offerId, name),
          });
      }
      return [...goods.values()];
    }),
  );
  return { today, goods: read.flat(), now };
}

/** …and one of them taken down by the site's owner, from today on. */
export async function dropPromo(db: D1Database, place: AdPlace, offerId: string, name: string, now: number): Promise<void> {
  await db.prepare(`DELETE FROM ${KEPT[place].up} WHERE offer_id = ?1 AND name = ?2 AND day >= ?3`).bind(offerId, name, vancouverDay(now)).run();
}

/** An order with goods its buyer opened from there lately: noted for the merchant's numbers, for the goods that are promoted there these days. */
export async function noteTopSale(db: D1Database, place: AdPlace, code: string, itemIds: readonly string[], now: number): Promise<void> {
  if (!itemIds.length) return;
  const { up: promos, sales } = KEPT[place];
  await db
    .prepare(
      `INSERT INTO ${sales} (order_code, offer_id, name, at) SELECT DISTINCT o.code, i.offer_id, i.name, ?3
       FROM orders o JOIN order_items l ON l.order_code = o.code JOIN items i ON i.id = l.item_id
       WHERE o.code = ?1 AND o.own = 0 AND o.sample = 0 AND i.id IN (SELECT value FROM json_each(?2))
         AND EXISTS (SELECT 1 FROM ${promos} p WHERE p.offer_id = i.offer_id AND p.name = i.name AND p.day IN (?4, ?5))
       ON CONFLICT DO NOTHING`,
    )
    .bind(code, JSON.stringify(itemIds.slice(0, 60)), now, vancouverDay(now), vancouverDay(now - DAY))
    .run();
}
