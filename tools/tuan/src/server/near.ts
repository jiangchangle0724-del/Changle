// 类似商品 · 为你推荐 (T170), read: under a good, six of other shops' goods, the promoted first (src/engine/near.ts). What a shop
// promotes there is kept beside what it puts at the top of home (src/server/top.ts).
import type { NearPage, TopGood } from "../api";
import { ALIKE, fair, likeness, NEAR_ADS, nearBy, type NearGood, type Ranked } from "../engine/near";
import { vancouverDay } from "../engine/time";
import type { ShopKind } from "../engine/types";
import { goodsHad, goodsOf } from "./store";

type Row = Record<string, unknown>;
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number => (typeof v === "number" ? v : 0);
/** The goods looked through, at the most. */
const LOOKED = 3000;

interface Found extends NearGood {
  offerId: string;
  /** every option of it */
  ids: string[];
  store: boolean;
  shop: TopGood["shop"];
}

/**
 * What stands under this good: what can be had now at the other shops shown on home; under an example shop's, the other
 * examples', four of them as if they were promoted (`example`: its page says so). null: there's no such good.
 */
export async function nearGoods(db: D1Database, offerId: string, itemId: string, now: number, dice: () => number = Math.random): Promise<NearPage | null> {
  const [mine, others] = await db.batch<Row>([
    db.prepare("SELECT i.name, i.section, i.price, s.kind AS trade, s.demo FROM items i JOIN offers f ON f.id = i.offer_id JOIN shops s ON s.id = f.shop_id WHERE i.id = ?1 AND i.offer_id = ?2 AND f.status != 'draft' AND s.status != 'pending'").bind(itemId, offerId),
    db
      .prepare(
        `SELECT s.id AS shop_id, s.slug, s.name AS shop, s.kind AS trade, f.id AS offer_id, f.kind, i.name, MAX(COALESCE(i.section, '')) AS section, MIN(i.price) AS price, MAX(i.photo IS NOT NULL) AS pictured, SUM(i.sold) AS sold,
           json_group_array(i.id) AS ids, EXISTS (SELECT 1 FROM near_promos p WHERE p.day = ?3 AND p.offer_id = f.id AND p.name = i.name) AS promoted
         FROM offers o JOIN shops h ON h.id = o.shop_id JOIN shops s ON s.id != h.id AND s.demo = h.demo AND s.status = 'live' AND s.listed = 1 JOIN offers f ON f.shop_id = s.id JOIN items i ON i.offer_id = f.id
         WHERE o.id = ?2 AND ${goodsHad(now, "")}
         GROUP BY f.id, i.name LIMIT ${LOOKED}`,
      )
      .bind(now, offerId, vancouverDay(now)),
  ]);
  const row = mine.results[0];
  if (!row) return null;
  const here: NearGood = { name: text(row.name), section: text(row.section), trade: text(row.trade), price: num(row.price) };
  const demo = !!row.demo;
  // (one that's in a group buy of its shop's too is said once: as it's promoted, else as the shop's own, which can be had any day)
  const once = new Map<string, Ranked<Found>>();
  const better = (a: Ranked<Found>, b: Ranked<Found>) => Number(a.promoted) - Number(b.promoted) || Number(a.good.store) - Number(b.good.store);
  for (const other of others.results) {
    const good: Found = {
      name: text(other.name), section: text(other.section), trade: text(other.trade), price: num(other.price), offerId: text(other.offer_id), ids: JSON.parse(text(other.ids)) as string[], store: other.kind === "store",
      shop: { slug: text(other.slug), name: text(other.shop), kind: text(other.trade) as ShopKind },
    };
    const one: Ranked<Found> = { good, shop: text(other.shop_id), like: likeness(here, good), promoted: !demo && !!other.promoted && !!other.pictured, pictured: !!other.pictured, sold: num(other.sold) };
    const key = `${one.shop}\n${good.name}`;
    const had = once.get(key);
    if (!had || better(one, had) > 0) once.set(key, one);
  }
  const goods = [...once.values()];
  if (demo) for (const one of fair(goods.filter((good) => good.pictured).sort((x, y) => y.like - x.like), NEAR_ADS)) one.promoted = true;
  const { ads, rest } = nearBy(goods, dice);
  const shown = [...ads, ...rest];
  const read = shown.length ? await goodsOf(db, [...new Set(shown.map(({ good }) => good.offerId))], 1000, now, "", shown.flatMap(({ good }) => good.ids)) : [];
  const tiles = (list: Ranked<Found>[]): TopGood[] =>
    list.flatMap(({ good }) => read.filter((one) => one.offerId === good.offerId && good.ids.includes(one.id)).map(({ detail: _, ...one }) => ({ ...one, store: good.store, shop: good.shop })));
  return { ads: tiles(ads), rest: tiles(rest), alike: shown.some(({ like }) => like >= ALIKE), ...(demo ? { example: true as const } : {}), now };
}
