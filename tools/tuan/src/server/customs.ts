// 定制 (T83), kept: what each shop makes to order, and what has been asked of it (migrations/0072_customs.sql;
// the rules are src/engine/custom.ts). A change goes in only where nobody changed it since it was read, and a yes
// only while its day still has room, checked in the statement that writes it: two people saying yes to the last
// cake of a day at once get one cake between them.
import { awayIn, shutWith } from "../engine/away";
import { CUSTOM_NOTES_MAX, CUSTOM_TAKEN, customPlanIn, deskPart, sampleCustoms, type CustomAnswer, type CustomChange, type CustomNote, type CustomPlan, type CustomRequest, type CustomStatus, type NewCustom, type WrittenCustom } from "../engine/custom";
import { MILLI } from "../engine/money";
import type { ReportDay, ReportGood } from "../engine/report";
import { vancouverDay } from "../engine/time";
import type { MyShop } from "../api";

type Row = Record<string, unknown>;
const num = (v: unknown): number => (typeof v === "number" ? v : 0);
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const numOrNull = (v: unknown): number | null => (typeof v === "number" ? v : null);
const listOf = <T>(v: unknown): T[] => {
  try {
    const read: unknown = JSON.parse(text(v) || "[]");
    return Array.isArray(read) ? (read as T[]) : [];
  } catch {
    return [];
  }
};
const marks = (n: number): string => Array.from({ length: n }, () => "?").join(", ");

const COLS =
  "code, shop_id, kind, what, answers, words, likes, day, asked_day, how, address, name, phone, status, price, deposit, quote_words, quoted_at, quote_until, agreed_at, deposit_at, paid_at, got, back_at, by_shop, why, buyer_at, shop_at, buyer_seen, shop_seen, rev, created_at, updated_at";
const TAKEN = `(${CUSTOM_TAKEN.map((one) => `'${one}'`).join(", ")})`;
const OPEN = "('new', 'quoted', 'agreed', 'making', 'ready')";
/** 送货路线 (T118): to be brought to somebody's door (src/engine/custom.ts customToBring; the index customs_to_bring), and by the day in ?2 or ready before it (customDue). */
const TO_BRING = "how = 'delivery' AND status IN ('agreed', 'making', 'ready')";
const DUE_THERE = `${TO_BRING} AND (day <= ?2 OR status = 'ready')`;

/** One as it's kept, with who has something to look at: the shop did or wrote something its buyer hasn't seen (`forBuyer`), or the other way round. */
export interface KeptCustom extends CustomRequest {
  forBuyer: boolean;
  forShop: boolean;
}
/** (its pictures are read apart: customPhotosOf) */
const customOf = (r: Row): KeptCustom => ({
  code: text(r.code),
  shopId: text(r.shop_id),
  kind: text(r.kind),
  what: text(r.what),
  answers: listOf<CustomAnswer>(r.answers),
  words: text(r.words),
  photos: [],
  like: listOf<string>(r.likes),
  day: text(r.day),
  askedDay: text(r.asked_day),
  how: r.how as CustomRequest["how"],
  address: text(r.address),
  name: text(r.name),
  phone: text(r.phone),
  status: r.status as CustomStatus,
  quote: r.price === null ? null : { price: num(r.price), deposit: num(r.deposit), words: text(r.quote_words), at: num(r.quoted_at), until: text(r.quote_until) },
  agreedAt: numOrNull(r.agreed_at),
  depositAt: numOrNull(r.deposit_at),
  paidAt: numOrNull(r.paid_at),
  got: numOrNull(r.got),
  backAt: numOrNull(r.back_at),
  byShop: num(r.by_shop) === 1,
  why: text(r.why),
  rev: num(r.rev),
  createdAt: num(r.created_at),
  updatedAt: num(r.updated_at),
  forBuyer: num(r.shop_at) > num(r.buyer_seen),
  forShop: num(r.buyer_at) > num(r.shop_seen),
});

/** What a shop makes to order, on or off; null where it never said. */
export async function customPlanOf(db: D1Database, shopId: string, now = Date.now()): Promise<CustomPlan | null> {
  return planIn(await db.prepare("SELECT custom, away_from, away_until FROM shops WHERE id = ?").bind(shopId).first<Row>(), now);
}
/** …by the shop's address. */
export async function customPlanAt(db: D1Database, slug: string, now = Date.now()): Promise<CustomPlan | null> {
  return planIn(await db.prepare("SELECT custom, away_from, away_until FROM shops WHERE slug = ?").bind(slug).first<Row>(), now);
}
function planIn(row: Row | null, now: number): CustomPlan | null {
  const plan = customPlanIn(row?.custom);
  // (休息几天, T112: nothing for the days its shop is away, nor for so many after it's back as it needs to make one)
  return plan && { ...plan, shut: shutWith(plan.shut, awayIn(row?.away_from, row?.away_until, ""), now, plan.lead) };
}
/** …as it was set, its own days off alone: for its settings. */
export async function ownCustomPlanOf(db: D1Database, shopId: string): Promise<CustomPlan | null> {
  return customPlanIn((await db.prepare("SELECT custom FROM shops WHERE id = ?").bind(shopId).first<Row>())?.custom);
}
/** (`door`: 门牌, T111, kept beside the plan; the plan says only that there's one.) */
export async function saveCustomPlan(db: D1Database, shopId: string, plan: CustomPlan, door: string): Promise<void> {
  await db.prepare("UPDATE shops SET custom = ?, custom_door = ? WHERE id = ?").bind(JSON.stringify({ ...plan, exact: door ? true : undefined }), door, shopId).run();
}

/** How many a shop has agreed to make for each day from this one on. */
export async function takenDays(db: D1Database, shopId: string, from: string): Promise<Record<string, number>> {
  const { results } = await db.prepare(`SELECT day, COUNT(*) AS n FROM customs WHERE shop_id = ? AND day >= ? AND status IN ${TAKEN} GROUP BY day LIMIT 400`).bind(shopId, from).all<Row>();
  return Object.fromEntries(results.map((row) => [text(row.day), num(row.n)]));
}

export async function customByCode(db: D1Database, code: string): Promise<KeptCustom | null> {
  const row = await db.prepare(`SELECT ${COLS} FROM customs WHERE code = ?`).bind(code).first<Row>();
  return row ? customOf(row) : null;
}
export async function customByKey(db: D1Database, shopId: string, key: string): Promise<KeptCustom | null> {
  const row = await db.prepare(`SELECT ${COLS} FROM customs WHERE shop_id = ? AND client_key = ?`).bind(shopId, key).first<Row>();
  return row ? customOf(row) : null;
}
/** How many of a number's at a shop aren't over yet. */
export async function openOf(db: D1Database, shopId: string, phoneKey: string): Promise<number> {
  return num((await db.prepare(`SELECT COUNT(*) AS n FROM customs WHERE shop_id = ? AND phone_key = ? AND status IN ${OPEN}`).bind(shopId, phoneKey).first<Row>())?.n);
}
/** …and of everyone's: said before the shop stops taking them. */
export async function openAtShop(db: D1Database, shopId: string): Promise<number> {
  return num((await db.prepare(`SELECT COUNT(*) AS n FROM customs WHERE shop_id = ? AND status IN ${OPEN}`).bind(shopId).first<Row>())?.n);
}

/** One asked for, kept; false where this phone sent it before (see customByKey) or the code is taken. */
export async function insertCustom(db: D1Database, shopId: string, code: string, key: string, one: NewCustom, now: number): Promise<boolean> {
  try {
    await db
      .prepare(
        `INSERT INTO customs (code, shop_id, client_key, kind, what, answers, words, likes, day, asked_day, how, address, name, phone, phone_key, buyer_at, buyer_seen, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?15, ?15, ?15)`,
      )
      .bind(code, shopId, key, one.kind.id, one.kind.name, JSON.stringify(one.answers), one.words, JSON.stringify(one.like), one.day, one.how, one.address, one.name, one.phone, one.phoneKey, now)
      .run();
    return true;
  } catch (e) {
    if (/UNIQUE/i.test(String(e))) return false;
    throw e;
  }
}

/** 记一单 (T84): one the shop wrote down itself, agreed already; false where it was sent before, or the code is taken. */
export async function insertWritten(db: D1Database, shopId: string, code: string, key: string, one: WrittenCustom, now: number): Promise<boolean> {
  try {
    await db
      .prepare(
        `INSERT INTO customs (code, shop_id, client_key, kind, what, words, day, asked_day, how, address, name, phone, phone_key, status, price, deposit, quoted_at, quote_until, agreed_at, deposit_at, paid_at,
           buyer_at, shop_at, buyer_seen, shop_seen, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7, ?8, ?9, ?10, ?11, ?12, 'agreed', ?13, ?14, ?15, ?7, ?15, ?16, ?17, ?15, ?15, ?15, ?15, ?15, ?15)`,
      )
      .bind(code, shopId, key, one.kind.id, one.kind.name, one.words, one.day, one.how, one.address, one.name, one.phone, one.phoneKey, one.quote.price, one.quote.deposit, now, one.depositAt, one.paidAt)
      .run();
    return true;
  } catch (e) {
    if (/UNIQUE/i.test(String(e))) return false;
    throw e;
  }
}

/** What a move changes, written if nobody changed it since it was read; `most`: and only while its day has fewer than this many (0: no matter). */
export async function changeCustom(db: D1Database, one: KeptCustom, change: CustomChange, by: "shop" | "buyer", now: number, most = 0): Promise<boolean> {
  const next = { ...one, ...change };
  const done = await db
    .prepare(
      `UPDATE customs SET agreed_at = CASE WHEN status = 'quoted' AND ?3 = 'agreed' THEN ?14 ELSE agreed_at END, status = ?3, day = ?4, price = ?5, deposit = ?6, quote_words = ?7, quoted_at = ?8, quote_until = ?9, deposit_at = ?10, paid_at = ?11, got = ?17, back_at = ?18, by_shop = ?12, why = ?13,
         ${by === "shop" ? "shop_at = ?14, shop_seen = ?14" : "buyer_at = ?14, buyer_seen = ?14"}, rev = rev + 1, updated_at = ?14
       WHERE code = ?1 AND rev = ?2 AND (?15 = 0 OR (SELECT COUNT(*) FROM customs o WHERE o.shop_id = ?16 AND o.day = ?4 AND o.code != ?1 AND o.status IN ${TAKEN}) < ?15)`,
    )
    .bind(one.code, one.rev, next.status, next.day, next.quote?.price ?? null, next.quote?.deposit ?? 0, next.quote?.words ?? "", next.quote?.at ?? null, next.quote?.until ?? null, next.depositAt, next.paidAt, next.byShop ? 1 : 0, next.why, now, most, one.shopId, next.got ?? null, next.backAt ?? null)
    .run();
  return done.meta.changes > 0;
}

/** One of the two looked at it: what the other did isn't new any more. */
export async function sawCustom(db: D1Database, code: string, by: "shop" | "buyer", now: number): Promise<void> {
  await db.prepare(`UPDATE customs SET ${by === "shop" ? "shop_seen" : "buyer_seen"} = ? WHERE code = ?`).bind(now, code).run();
}

/** A shop's list: everything that isn't over, and what ended since then; the newest first. */
export async function customsOf(db: D1Database, shopId: string, since: number, limit = 300): Promise<KeptCustom[]> {
  const { results } = await db.prepare(`SELECT ${COLS} FROM customs WHERE shop_id = ?1 AND (status IN ${OPEN} OR updated_at > ?2) ORDER BY created_at DESC LIMIT ?3`).bind(shopId, since, limit).all<Row>();
  const customs = results.map(customOf);
  const photos = await customPhotosOf(db, customs.map((one) => one.code));
  return customs.map((one) => ({ ...one, photos: (photos.get(one.code) ?? []).filter((photo) => photo.note === THE_THING).map((photo) => photo.id) }));
}
/** 我的: this phone's, by their codes (each checked against its last four by the caller). */
export async function customsByCodes(db: D1Database, codes: readonly string[]): Promise<KeptCustom[]> {
  if (!codes.length) return [];
  const { results } = await db.prepare(`SELECT ${COLS} FROM customs WHERE code IN (${marks(codes.length)})`).bind(...codes).all<Row>();
  return results.map(customOf);
}

/** 送货路线 (T118): what a shop is to bring to people's doors by today of what was made to order, and these of its whatever became of them (`also`: codes); the earliest day first. */
export async function customsToBring(db: D1Database, shopId: string, today: string, also: readonly string[], limit: number): Promise<KeptCustom[]> {
  const { results } = await db
    .prepare(`SELECT ${COLS} FROM customs WHERE shop_id = ?1 AND code IN (SELECT code FROM customs WHERE shop_id = ?1 AND ${DUE_THERE} UNION SELECT value FROM json_each(?3)) ORDER BY day, created_at LIMIT ?4`)
    .bind(shopId, today, JSON.stringify(also), limit)
    .all<Row>();
  return results.map(customOf);
}
/** …and how many that is. */
export async function customsBring(db: D1Database, shopId: string, today: string): Promise<number> {
  return num((await db.prepare(`SELECT COUNT(*) AS n FROM customs WHERE shop_id = ?1 AND ${DUE_THERE}`).bind(shopId, today).first<Row>())?.n);
}

// ---------- pictures and notes ----------

/** What a picture came with: what it should look like. (Else a note's id, or "" while it hasn't been sent.) */
export const THE_THING = "it";
export interface CustomPhoto {
  id: string;
  code: string;
  byShop: boolean;
  note: string;
}
/** The pictures of these, in the order they came. */
export async function customPhotosOf(db: D1Database, codes: readonly string[]): Promise<Map<string, CustomPhoto[]>> {
  const out = new Map<string, CustomPhoto[]>();
  // (a statement takes a hundred values at most)
  for (let from = 0; from < codes.length; from += 90) {
    const some = codes.slice(from, from + 90);
    const { results } = await db.prepare(`SELECT id, code, by_shop, note FROM custom_photos WHERE code IN (${marks(some.length)}) ORDER BY at, id LIMIT 3000`).bind(...some).all<Row>();
    for (const row of results) {
      const one = { id: text(row.id), code: text(row.code), byShop: num(row.by_shop) === 1, note: text(row.note) };
      out.set(one.code, [...(out.get(one.code) ?? []), one]);
    }
  }
  return out;
}
export async function keepCustomPhoto(db: D1Database, code: string, id: string, byShop: boolean, note: string, now: number): Promise<void> {
  await db.prepare("INSERT INTO custom_photos (id, code, by_shop, note, at) VALUES (?, ?, ?, ?, ?)").bind(id, code, byShop ? 1 : 0, note, now).run();
}

/** What's been written on it, the oldest first, each with its pictures. */
export async function notesOf(db: D1Database, code: string, photos: readonly CustomPhoto[]): Promise<CustomNote[]> {
  const { results } = await db.prepare("SELECT id, by_shop, words, at FROM custom_notes WHERE code = ? ORDER BY at, id LIMIT ?").bind(code, CUSTOM_NOTES_MAX).all<Row>();
  return results.map((row) => ({ id: text(row.id), byShop: num(row.by_shop) === 1, words: text(row.words), photos: photos.filter((photo) => photo.note === row.id).map((photo) => photo.id), at: num(row.at) }));
}
/** A note, with the pictures sent ahead of it (only ones its writer sent for this one, and that came with nothing yet); false once there are as many as one may have. */
export async function addNote(db: D1Database, code: string, id: string, by: "shop" | "buyer", note: { words: string; photos: readonly string[] }, now: number): Promise<boolean> {
  const mine = by === "shop" ? 1 : 0;
  const [put] = await db.batch([
    db.prepare("INSERT INTO custom_notes (id, code, by_shop, words, at) SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT COUNT(*) FROM custom_notes WHERE code = ?2) < ?6").bind(id, code, mine, note.words, now, CUSTOM_NOTES_MAX),
    ...(note.photos.length ? [db.prepare(`UPDATE custom_photos SET note = ?1 WHERE code = ?2 AND by_shop = ?3 AND note = '' AND id IN (${marks(note.photos.length)}) AND EXISTS (SELECT 1 FROM custom_notes WHERE id = ?1)`).bind(id, code, mine, ...note.photos)] : []),
    db.prepare(`UPDATE customs SET ${by === "shop" ? "shop_at = ?1, shop_seen = ?1" : "buyer_at = ?1, buyer_seen = ?1"} WHERE code = ?2 AND EXISTS (SELECT 1 FROM custom_notes WHERE id = ?3)`).bind(now, code, id),
  ]);
  return put.meta.changes > 0;
}

/** The pictures a shop has of its own (its goods', its page's, never one a buyer sent): to show its work with. */
export async function shopPhotos(db: D1Database, shopId: string, limit: number): Promise<string[]> {
  const { results } = await db.prepare("SELECT id FROM photos p WHERE shop_id = ? AND NOT EXISTS (SELECT 1 FROM review_uploads WHERE photo_id = p.id) ORDER BY created_at DESC LIMIT ?").bind(shopId, limit).all<Row>();
  return results.map((row) => text(row.id));
}
/** …and whether all of these are. */
export async function theirPhotos(db: D1Database, shopId: string, ids: readonly string[]): Promise<boolean> {
  if (!ids.length) return true;
  const row = await db.prepare(`SELECT COUNT(*) AS n FROM photos p WHERE shop_id = ? AND id IN (${marks(ids.length)}) AND NOT EXISTS (SELECT 1 FROM review_uploads WHERE photo_id = p.id)`).bind(shopId, ...ids).first<Row>();
  return num(row?.n) === ids.length;
}

// ---------- among the shop's sales ----------

/** Agreed to and not called off: what a shop made with it is its price, on the day of the yes. */
export const CUSTOMS_SOLD = `SELECT agreed_at, price FROM customs WHERE shop_id = ? AND agreed_at >= ? AND status IN ${TAKEN} LIMIT 2000`;
/** 销售报表 (src/engine/report.ts): those since `since`, added up a Vancouver day and a way of getting them at a time, as the orders are. */
export async function customDaysOf(db: D1Database, shopId: string, since: number): Promise<ReportDay[]> {
  const { results } = await db
    .prepare(
      `SELECT date((agreed_at - 25200000) / 1000, 'unixepoch') AS on_day, how, COUNT(*) AS n, SUM(price) AS sales, SUM(CASE WHEN paid_at IS NOT NULL THEN price WHEN deposit_at IS NOT NULL THEN deposit ELSE 0 END) AS paid
       FROM customs WHERE shop_id = ? AND agreed_at >= ? AND status IN ${TAKEN} GROUP BY on_day, how`,
    )
    .bind(shopId, since)
    .all<Row>();
  return results.map((r) => ({ day: text(r.on_day), how: r.how === "delivery" ? "delivery" : "pickup", orders: num(r.n), sales: num(r.sales), paid: num(r.paid), off: 0, refunded: 0, fee: 0, cancelled: 0 }));
}
/** …and what they were (定制蛋糕, 花束), the most money first. */
export async function customGoodsOf(db: D1Database, shopId: string, since: number, limit: number): Promise<ReportGood[]> {
  const { results } = await db.prepare(`SELECT what, COUNT(*) AS n, SUM(price) AS amount FROM customs WHERE shop_id = ? AND agreed_at >= ? AND status IN ${TAKEN} GROUP BY what ORDER BY amount DESC, what LIMIT ?`).bind(shopId, since, limit).all<Row>();
  return results.map((r) => ({ name: text(r.what), unit: "each", qty: num(r.n) * MILLI, orders: num(r.n), amount: num(r.amount) }));
}

// ---------- for the shop's home, and the site's ----------

/** What of these shops' waits: how many want a price or an answer (`fresh`), and how many are to be made or handed over by the end of a day (`due`), an example shop's made-up ones too; and `bring`: to people's doors by today (T118). Only shops that make things to order. */
export async function customSums(db: D1Database, slugs: readonly string[], by: string, now: number): Promise<Map<string, NonNullable<MyShop["custom"]> & { bring: number }>> {
  const out = new Map<string, NonNullable<MyShop["custom"]> & { bring: number }>();
  if (!slugs.length) return out;
  const { results } = await db.prepare(`SELECT id, slug, custom, demo, EXISTS (SELECT 1 FROM customs WHERE shop_id = shops.id) AS asked FROM shops WHERE custom != '' AND slug IN (${marks(slugs.length)})`).bind(...slugs).all<Row>();
  await Promise.all(results.map(async (row) => {
    const plan = customPlanIn(row.custom);
    if (!plan) return;
    const sums = await db
      .prepare(
        `SELECT COALESCE(SUM(status = 'new' OR buyer_at > shop_seen), 0) AS fresh, COALESCE(SUM(status IN ('agreed', 'making', 'ready') AND day <= ?3), 0) AS due, COALESCE(SUM(${DUE_THERE}), 0) AS bring, COUNT(*) AS open
         FROM customs WHERE shop_id = ?1 AND status IN ${OPEN}`,
      )
      .bind(text(row.id), vancouverDay(now), by)
      .first<Row>();
    const made = num(row.demo) === 1 ? sampleCustoms(plan, text(row.id), now) : [];
    out.set(text(row.slug), {
      on: plan.on,
      // (an example shop's: only its own made-up ones, which can be answered; a visitor's is answered by itself)
      fresh: (num(row.demo) === 1 ? 0 : num(sums?.fresh)) + made.filter(({ one }) => one.status === "new").length,
      due: num(sums?.due) + made.filter(({ one }) => deskPart(one) === "make" && one.day <= by).length,
      open: num(sums?.open) + made.length,
      asked: num(row.asked) === 1 || made.length > 0,
      bring: num(row.demo) === 1 ? 0 : num(sums?.bring),
    });
  }));
  return out;
}

/** Home: the listed shops that make things to order, each with what it calls them. */
export async function customShops(db: D1Database): Promise<Map<string, CustomPlan>> {
  const { results } = await db.prepare("SELECT slug, custom FROM shops WHERE custom != '' AND status = 'live' AND listed = 1 ORDER BY created_at DESC LIMIT 100").all<Row>();
  return new Map(results.flatMap((row): [string, CustomPlan][] => {
    const plan = customPlanIn(row.custom);
    return plan?.on ? [[text(row.slug), plan]] : [];
  }));
}

/** 示例店: what visitors asked of it more than so long ago goes, with all that's written on it (its pictures leave KV by themselves). */
export async function clearDemoCustoms(db: D1Database, before: number): Promise<void> {
  const old = "code IN (SELECT code FROM customs WHERE created_at < ?1 AND shop_id IN (SELECT id FROM shops WHERE demo = 1))";
  await db.batch([
    db.prepare(`DELETE FROM custom_photos WHERE ${old}`).bind(before),
    db.prepare(`DELETE FROM custom_notes WHERE ${old}`).bind(before),
    db.prepare("DELETE FROM customs WHERE created_at < ?1 AND shop_id IN (SELECT id FROM shops WHERE demo = 1)").bind(before),
  ]);
}
