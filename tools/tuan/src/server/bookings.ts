// 在线预约 (T80), kept: each shop's plan, and the bookings on its board (migrations/0070_bookings.sql;
// the rules are src/engine/booking.ts). Two that stand never hold one place at the same time: a booking
// goes in, or moves, only where nothing that stands is in its way, checked in the same statement that
// writes it, so two people taking the last table at once get one table between them.
import { rowsOf, type FloorExtras, type FloorRow } from "../engine/floor";
import { codesIn, linesIn, type At, type TableCodes } from "../engine/table";
import { vancouverDay } from "../engine/time";
import { awayIn, shutWith } from "../engine/away";
import { BOOKING_LENGTH_MAX, bookingPlanIn, dayNow, heldBy, MISSED_MS, PAST_MS, ratesIn, stretchOf, type Booking, type BookingChange, type BookingPlan, type BookingRate, type BookingSource, type BookingStatus, type Held, type Past, type Room } from "../engine/booking";

type Row = Record<string, unknown>;
const num = (v: unknown): number => (typeof v === "number" ? v : 0);
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const numOrNull = (v: unknown): number | null => (typeof v === "number" ? v : null);

const COLS = "code, shop_id, kind, what, price, rates, whole, place, at, end_at, loose, people, name, phone, note, status, source, here_at, done_at, billed, amount, extras, by_shop, rev, created_at, updated_at";
const STANDING = "('new', 'confirmed', 'here')";
/** No booking's time is longer than this: what touches a stretch of time began this long before it at most. */
const LONGEST = BOOKING_LENGTH_MAX * 60_000;

const bookingOf = (r: Row): Booking => ({
  code: text(r.code),
  shopId: text(r.shop_id),
  kind: text(r.kind),
  what: text(r.what),
  price: numOrNull(r.price),
  rates: ratesIn(r.rates),
  whole: num(r.whole) === 1,
  place: num(r.place),
  at: num(r.at),
  end: num(r.end_at),
  loose: num(r.loose) === 1,
  people: num(r.people),
  name: text(r.name),
  phone: text(r.phone),
  note: text(r.note),
  status: r.status as BookingStatus,
  source: r.source as BookingSource,
  hereAt: numOrNull(r.here_at),
  doneAt: numOrNull(r.done_at),
  billed: numOrNull(r.billed),
  amount: numOrNull(r.amount),
  extras: linesIn(r.extras),
  byShop: num(r.by_shop) === 1,
  rev: num(r.rev),
  createdAt: num(r.created_at),
  updatedAt: num(r.updated_at),
});

/** A shop's plan, on or off; null where it never made one. */
export async function planOf(db: D1Database, shopId: string, now = Date.now()): Promise<BookingPlan | null> {
  const row = await db.prepare("SELECT booking, away_from, away_until FROM shops WHERE id = ?").bind(shopId).first<Row>();
  return row ? planIn(row, now) : null;
}
/** …by the shop's address. */
export async function planAt(db: D1Database, slug: string, now = Date.now()): Promise<BookingPlan | null> {
  const row = await db.prepare("SELECT booking, away_from, away_until FROM shops WHERE slug = ?").bind(slug).first<Row>();
  return row ? planIn(row, now) : null;
}
/** …the days its shop is away among its days off (休息几天, T112). */
function planIn(row: Row, now: number): BookingPlan | null {
  const plan = bookingPlanIn(row.booking);
  return plan && { ...plan, shut: shutWith(plan.shut, awayIn(row.away_from, row.away_until, ""), now) };
}
/** …and as it was set, its own days off alone: for its settings. */
export async function ownPlanOf(db: D1Database, shopId: string): Promise<BookingPlan | null> {
  return bookingPlanIn((await db.prepare("SELECT booking FROM shops WHERE id = ?").bind(shopId).first<Row>())?.booking);
}

/** (`door`: 门牌, T111, kept beside the plan; the plan says only that there's one.) */
export async function savePlan(db: D1Database, shopId: string, plan: BookingPlan, door: string): Promise<void> {
  await db.prepare("UPDATE shops SET booking = ?, booking_door = ? WHERE id = ?").bind(JSON.stringify({ ...plan, exact: door ? true : undefined }), door, shopId).run();
}

/** Every booking at a shop whose time touches this stretch, or that's in use now however long ago it began; `asking`: and those that wait for the shop's word and end after it. The soonest first. */
export async function bookingsBetween(db: D1Database, shopId: string, from: number, until: number, asking = Infinity, limit = 1000): Promise<Booking[]> {
  // (each part by an index of its own, so none looks through the shop's whole past: T104, 0077_tallies.sql)
  const touches = `at > ?2 - ${LONGEST} AND at < ?3 AND end_at > ?2`;
  const { results } = await db
    .prepare(
      `SELECT * FROM (
         SELECT ${COLS} FROM bookings INDEXED BY bookings_by_shop WHERE shop_id = ?1 AND ${touches}
         UNION ALL SELECT ${COLS} FROM bookings INDEXED BY bookings_here WHERE shop_id = ?1 AND status = 'here' AND NOT (${touches})
         UNION ALL SELECT ${COLS} FROM bookings INDEXED BY bookings_standing WHERE shop_id = ?1 AND status IN ${STANDING} AND status = 'new' AND end_at > ?5 AND NOT (${touches})
       ) ORDER BY at, place LIMIT ?4`,
    )
    .bind(shopId, from, until, limit, Number.isFinite(asking) ? asking : Number.MAX_SAFE_INTEGER)
    .all<Row>();
  return results.map(bookingOf);
}

/** What's taken at a shop in a stretch of time: places and hours, nobody's name. `but`: without this one. */
export async function heldOf(db: D1Database, shopId: string, from: number, until: number, now: number, but = ""): Promise<Held[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM (
         SELECT kind, place, at, end_at, status FROM bookings INDEXED BY bookings_standing WHERE shop_id = ?1 AND status IN ${STANDING} AND end_at > ?2 AND at < ?3 AND code != ?4
         UNION ALL SELECT kind, place, at, end_at, status FROM bookings INDEXED BY bookings_here WHERE shop_id = ?1 AND status = 'here' AND NOT (end_at > ?2 AND at < ?3) AND code != ?4
       ) ORDER BY at LIMIT 5000`,
    )
    .bind(shopId, from, until, but)
    .all<Row>();
  return results.map((r) => heldBy({ status: r.status as BookingStatus, kind: text(r.kind), place: num(r.place), at: num(r.at), end: num(r.end_at) }, now)).filter((one): one is Held => one !== null);
}

export async function bookingByCode(db: D1Database, code: string): Promise<Booking | null> {
  const row = await db.prepare(`SELECT ${COLS} FROM bookings WHERE code = ?`).bind(code).first<Row>();
  return row ? bookingOf(row) : null;
}
export async function bookingByKey(db: D1Database, shopId: string, key: string): Promise<Booking | null> {
  const row = await db.prepare(`SELECT ${COLS} FROM bookings WHERE shop_id = ? AND client_key = ?`).bind(shopId, key).first<Row>();
  return row ? bookingOf(row) : null;
}

/** 桌码 (T91): whoever has a table now, and whoever had it last, if they left since a moment. */
export async function stayOf(db: D1Database, shopId: string, { kind, place }: At): Promise<Booking | null> {
  const row = await db.prepare(`SELECT ${COLS} FROM bookings INDEXED BY bookings_here WHERE shop_id = ?1 AND status = 'here' AND place = ?2 AND (?3 IS NULL OR kind = ?3) ORDER BY here_at DESC LIMIT 1`).bind(shopId, place, kind).first<Row>();
  return row ? bookingOf(row) : null;
}
export async function lastStay(db: D1Database, shopId: string, { kind, place }: At, since: number): Promise<Booking | null> {
  const row = await db.prepare(`SELECT ${COLS} FROM bookings INDEXED BY bookings_by_shop WHERE shop_id = ?1 AND at > ?4 - ${2 * LONGEST} AND status = 'done' AND done_at > ?4 AND place = ?2 AND (?3 IS NULL OR kind = ?3) ORDER BY done_at DESC LIMIT 1`).bind(shopId, place, kind, since).first<Row>();
  return row ? bookingOf(row) : null;
}

/** Who's been before (T92): each number's past at a shop, the ones with none left out. */
export async function pastOf(db: D1Database, shopId: string, phoneKeys: readonly string[], now: number): Promise<Map<string, Past>> {
  const past = new Map<string, Past>();
  const keys = [...new Set(phoneKeys)].filter(Boolean);
  // (D1 takes a hundred values in one question)
  const lots = Array.from({ length: Math.ceil(keys.length / 90) }, (_, n) => keys.slice(n * 90, (n + 1) * 90));
  for (const { results } of await Promise.all(
    lots.map((lot) =>
      db
        .prepare(
          `SELECT phone_key, SUM(status = 'done') AS came, MAX(CASE WHEN status = 'done' THEN at END) AS last, SUM(status = 'noshow' AND at > ?3) AS missed
           FROM bookings INDEXED BY bookings_by_phone WHERE shop_id = ?1 AND at > ?2 AND status IN ('done', 'noshow') AND phone_key IN (${lot.map((_, n) => `?${n + 4}`).join(", ")}) GROUP BY phone_key`,
        )
        .bind(shopId, now - PAST_MS, now - MISSED_MS, ...lot)
        .all<Row>(),
    ),
  ))
    for (const row of results) past.set(text(row.phone_key), { came: num(row.came), last: typeof row.last === "number" ? row.last : null, missed: num(row.missed) });
  return past;
}

/** How many of a number's bookings at a shop are still to come. */
export async function toComeOf(db: D1Database, shopId: string, phoneKey: string, now: number): Promise<number> {
  return num((await db.prepare("SELECT COUNT(*) AS n FROM bookings INDEXED BY bookings_by_phone WHERE shop_id = ? AND phone_key = ? AND status IN ('new', 'confirmed') AND end_at > ?").bind(shopId, phoneKey, now).first<Row>())?.n);
}

export interface NewRow {
  code: string;
  shopId: string;
  key: string;
  kind: string;
  what: string;
  price: number | null;
  rates?: BookingRate[];
  whole: boolean;
  at: number;
  end: number;
  loose: boolean;
  people: number;
  name: string;
  phone: string;
  phoneKey: string;
  note: string;
  status: BookingStatus;
  source: BookingSource;
  hereAt: number | null;
}

const ratesOut = (rates: BookingRate[] | undefined): string => (rates?.length ? JSON.stringify(rates) : "");

/** Nothing that stands is on this place in this time (`gap` minutes kept clear on both sides); `kind` null: every kind shares the places. */
const CLEAR = (code: string, shop: string, kind: string, place: string, at: string, end: string, gap: string) =>
  `NOT EXISTS (SELECT 1 FROM bookings o INDEXED BY bookings_standing WHERE o.shop_id = ${shop} AND o.status IN ${STANDING} AND o.end_at > ${at} - ${gap} AND o.at < ${end} + ${gap} AND (${kind} IS NULL OR o.kind = ${kind}) AND o.place = ${place} AND o.code != ${code})`;

/** A booking put on the board, on the first of these places of its room still free until `until`; null when none is (or it was sent before: see bookingByKey). */
export async function insertBooking(db: D1Database, row: NewRow, room: Room, places: readonly number[], gap: number, now: number, until = row.end): Promise<number | null> {
  for (const place of places) {
    try {
      const done = await db
        .prepare(
          `INSERT INTO bookings (code, shop_id, client_key, kind, what, price, whole, place, at, end_at, loose, people, name, phone, phone_key, note, status, source, here_at, told_at, created_at, updated_at, rates)
           SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?21, ?25
           WHERE ${CLEAR("?1", "?2", "?24", "?8", "?9", "?23", "?22")}`,
        )
        .bind(row.code, row.shopId, row.key, row.kind, row.what, row.price, row.whole ? 1 : 0, place, row.at, row.end, row.loose ? 1 : 0, row.people, row.name, row.phone, row.phoneKey, row.note, row.status, row.source, row.hereAt, row.source === "walkin" ? now : null, now, gap * 60_000, until, room.kind, ratesOut(row.rates))
        .run();
      if (done.meta.changes > 0) return place;
    } catch (e) {
      // (the same key twice at once: the other one went in)
      if (/UNIQUE/i.test(String(e))) return null;
      throw e;
    }
  }
  return null;
}

/** What a move changes, written if nobody moved it since it was read, and only where its place is free for its time. */
export async function changeBooking(db: D1Database, one: Booking, change: BookingChange & { kind?: string; what?: string; price?: number | null; rates?: BookingRate[]; whole?: boolean; people?: number }, room: Room, now: number, gap = 0): Promise<boolean> {
  const next = { ...one, ...change };
  const stands = next.status === "new" || next.status === "confirmed" || next.status === "here";
  const moved = stands && (next.place !== one.place || next.kind !== one.kind || next.at !== one.at || next.status !== one.status || (next.end !== one.end && next.status !== "here"));
  // (in use: free this minute is enough; a table opened late isn't in the way of what came before it, and what's booked there later is the shop's to mind)
  const from = next.status === "here" ? now : next.at;
  const until = next.status === "here" ? now + 60_000 : Math.max(next.end, next.at + 60_000);
  const done = await db
    .prepare(
      `UPDATE bookings SET status = ?3, place = ?4, at = ?5, end_at = ?6, loose = ?7, here_at = ?8, done_at = ?9, by_shop = ?10, kind = ?11, what = ?12, price = ?13, whole = ?14, people = ?15, billed = ?22, amount = ?23, rates = ?24, extras = ?25, told_at = CASE WHEN ?5 != at THEN NULL ELSE told_at END, rev = rev + 1, updated_at = ?16
       WHERE code = ?1 AND rev = ?2 AND ${moved ? CLEAR("?1", "?20", "?21", "?4", "?17", "?18", "?19") : "(?17 + ?18 + ?19) IS NOT NULL AND ?20 IS NOT NULL AND (?21 IS NULL OR ?21 != '')"}`,
    )
    .bind(one.code, one.rev, next.status, next.place, next.at, next.end, next.loose ? 1 : 0, next.hereAt, next.doneAt, next.byShop ? 1 : 0, next.kind, next.what, next.price, next.whole ? 1 : 0, next.people, now, from, until, gap * 60_000, one.shopId, room.kind, next.billed ?? null, next.amount ?? null, ratesOut(next.rates), next.extras?.length ? JSON.stringify(next.extras) : "")
    .run();
  return done.meta.changes > 0;
}

/** The newest booking someone made on the site, still to come: the shop's page says so when it changes. */
export async function newestOf(db: D1Database, shopId: string, now: number): Promise<Booking | null> {
  const row = await db.prepare(`SELECT ${COLS} FROM bookings WHERE shop_id = ? AND at > ? AND source = 'online' AND status IN ('new', 'confirmed') ORDER BY created_at DESC LIMIT 1`).bind(shopId, now).first<Row>();
  return row ? bookingOf(row) : null;
}

/** Bookings that stand, or stood, by the day's start each falls after: how many a day has, for the board's days. */
export async function countsOf(db: D1Database, shopId: string, days: readonly { day: string; from: number; until: number }[]): Promise<Map<string, number>> {
  if (!days.length) return new Map();
  const { results } = await db
    .prepare("SELECT at FROM bookings INDEXED BY bookings_booked WHERE shop_id = ? AND at >= ? AND at < ? AND status IN ('new', 'confirmed', 'here', 'done') AND source != 'walkin' LIMIT 5000")
    .bind(shopId, days[0].from, days[days.length - 1].until)
    .all<Row>();
  const out = new Map<string, number>();
  for (const row of results) {
    const at = num(row.at);
    const day = days.find((one) => at >= one.from && at < one.until);
    if (day) out.set(day.day, (out.get(day.day) ?? 0) + 1);
  }
  return out;
}

/** An evening goes on till six: what's before that counts to the day before. */
const EVENING = 6 * 60 * 60_000;
/** What a shop's tables came to since a moment, an evening and a kind at a time (src/engine/floor.ts): the ones closed, as they were settled (or to the minute, from before that was kept), and the ones in use up to now, by the plan's rule. */
export async function floorRowsOf(db: D1Database, shopId: string, since: number, now: number, plan: BookingPlan): Promise<FloorRow[]> {
  const [closed, open] = await db.batch<Row>([
    db
      .prepare(
        `SELECT day, what, COUNT(*) AS n, SUM(minutes) AS minutes, SUM(COALESCE(amount, CASE WHEN price IS NULL THEN 0 WHEN whole = 1 THEN price ELSE ROUND(price * minutes / 60.0) END)) AS amount
         FROM (SELECT date((at - 46800000) / 1000, 'unixepoch') AS day, what, price, whole, amount, MAX(0, ROUND((COALESCE(done_at, ?3) - COALESCE(here_at, at)) / 60000.0)) AS minutes
               FROM bookings WHERE shop_id = ?1 AND at >= ?2 AND status = 'done')
         GROUP BY day, what`,
      )
      .bind(shopId, since, now),
    db.prepare(`SELECT ${COLS} FROM bookings WHERE shop_id = ? AND at >= ? AND status = 'here'`).bind(shopId, since),
  ]);
  return [...closed.results.map((r) => ({ day: text(r.day), what: text(r.what), n: num(r.n), minutes: num(r.minutes), amount: num(r.amount) })), ...rowsOf(plan, open.results.map(bookingOf), now, (at) => vancouverDay(at - EVENING))];
}
/** …and what was brought to them (桌码, T91), the most money first. (An amount changed by hand is the whole bill's: what was brought is as it was priced.) */
export async function broughtOf(db: D1Database, shopId: string, since: number): Promise<FloorExtras> {
  const { results } = await db
    .prepare(
      `SELECT value->>'name' AS name, SUM(value->>'n') AS n, SUM((value->>'n') * (value->>'price')) AS amount
       FROM bookings, json_each(CASE extras WHEN '' THEN '[]' ELSE extras END) WHERE shop_id = ? AND bookings.at >= ? AND status IN ('done', 'here') GROUP BY 1 ORDER BY 3 DESC, 2 DESC`,
    )
    .bind(shopId, since)
    .all<Row>();
  const all = results.map((r) => ({ name: text(r.name), n: num(r.n), amount: num(r.amount) }));
  return { amount: all.reduce((sum, one) => sum + one.amount, 0), things: all.slice(0, BROUGHT_SHOWN) };
}
const BROUGHT_SHOWN = 8;
/** …and how many of them were opened in each hour of the day (24 numbers, midnight first). */
export async function floorHoursOf(db: D1Database, shopId: string, since: number): Promise<number[]> {
  const { results } = await db
    .prepare("SELECT CAST(strftime('%H', (COALESCE(here_at, at) - 25200000) / 1000, 'unixepoch') AS INTEGER) AS hour, COUNT(*) AS n FROM bookings WHERE shop_id = ? AND at >= ? AND status IN ('done', 'here') GROUP BY hour")
    .bind(shopId, since)
    .all<Row>();
  const out = Array.from({ length: 24 }, () => 0);
  for (const row of results) out[num(row.hour)] = num(row.n);
  return out;
}

/** For the merchant's home: each of these shops that takes bookings, what's on its board today (and whoever waits for its word, whatever their day), and whether anybody has ever booked with it on the site. */
export interface BoardToday {
  plan: BookingPlan;
  shopId: string;
  demo: boolean;
  bookings: Booking[];
  first: boolean;
  /** the few that come soonest after today (T106): a salon's next one is often tomorrow's */
  later: Booking[];
  /** 桌码 (T91): what its tables may ask for */
  codes: TableCodes | null;
}
const LATER = 3;
export async function boardsToday(db: D1Database, slugs: readonly string[], now: number): Promise<Map<string, BoardToday>> {
  const out = new Map<string, BoardToday>();
  if (!slugs.length) return out;
  const { results } = await db
    .prepare(
      `SELECT id, slug, booking, away_from, away_until, codes, demo,
         EXISTS (SELECT 1 FROM bookings INDEXED BY bookings_booked WHERE shop_id = shops.id AND source != 'walkin' AND source = 'online') OR EXISTS (SELECT 1 FROM line WHERE shop_id = shops.id AND phone != '') AS first
       FROM shops WHERE booking != '' AND slug IN (${slugs.map(() => "?").join(", ")})`,
    )
    .bind(...slugs)
    .all<Row>();
  const halls = results.flatMap((row) => {
    const plan = planIn(row, now);
    return plan ? [{ row, plan, shopId: text(row.id), ...stretchOf(plan, dayNow(plan, now)) }] : [];
  });
  if (!halls.length) return out;
  // (one question for all of them, a few rows each: the site's owner has every hall on his home)
  const [later, ...days] = await Promise.all([
    db
      .prepare(
        `SELECT ${COLS} FROM json_each(?1) AS hall JOIN bookings ON bookings.rowid IN
           (SELECT rowid FROM bookings INDEXED BY bookings_standing WHERE shop_id = hall.value->>'id' AND status IN ${STANDING} AND end_at > hall.value->>'until' AND at >= hall.value->>'until' ORDER BY end_at LIMIT ${LATER})`,
      )
      .bind(JSON.stringify(halls.map(({ shopId, until }) => ({ id: shopId, until }))))
      .all<Row>(),
    ...halls.map(({ shopId, from, until }) => bookingsBetween(db, shopId, from, until, now)),
  ]);
  const next = later.results.map(bookingOf);
  halls.forEach(({ row, plan, shopId }, n) => out.set(text(row.slug), { plan, shopId, demo: num(row.demo) === 1, bookings: days[n], first: num(row.first) === 1, later: next.filter((one) => one.shopId === shopId), codes: codesIn(row.codes) }));
  return out;
}

/** Home: every listed shop that takes bookings, with what's taken there now or within `soon` (nobody's name). */
export async function takenAtShops(db: D1Database, now: number, soon: number): Promise<{ slug: string; shopId: string; demo: boolean; plan: BookingPlan; taken: Pick<Booking, "status" | "kind" | "place" | "at" | "end">[] }[]> {
  const { results } = await db.prepare("SELECT id, slug, booking, away_from, away_until, demo FROM shops WHERE booking != '' AND status = 'live' AND listed = 1 ORDER BY created_at DESC LIMIT 60").all<Row>();
  const shops = results.flatMap((row) => {
    const plan = planIn(row, now);
    return plan?.on ? [{ slug: text(row.slug), shopId: text(row.id), demo: num(row.demo) === 1, plan, taken: [] as Pick<Booking, "status" | "kind" | "place" | "at" | "end">[] }] : [];
  });
  // (only the ones that say how many are free are counted)
  const says = shops.filter((one) => one.plan.live);
  if (!says.length) return shops;
  const rows = (
    await db
      .prepare(`SELECT shop_id, status, kind, place, at, end_at FROM bookings INDEXED BY bookings_standing WHERE shop_id IN (${says.map((_, n) => `?${n + 4}`).join(", ")}) AND status IN ${STANDING} AND end_at > ?1 - ?3 AND at < ?1 + ?2 AND (end_at > ?1 OR status = 'here') LIMIT 2000`)
      .bind(now, soon, 2 * 86_400_000, ...says.map((one) => one.shopId))
      .all<Row>()
  ).results;
  for (const row of rows) says.find((one) => one.shopId === text(row.shop_id))?.taken.push({ status: row.status as BookingStatus, kind: text(row.kind), place: num(row.place), at: num(row.at), end: num(row.end_at) });
  return shops;
}

/** 我的: this phone's bookings, by their codes (each checked against its last four by the caller). */
export async function bookingsByCodes(db: D1Database, codes: readonly string[]): Promise<Booking[]> {
  if (!codes.length) return [];
  const { results } = await db.prepare(`SELECT ${COLS} FROM bookings WHERE code IN (${codes.map(() => "?").join(", ")})`).bind(...codes).all<Row>();
  return results.map(bookingOf);
}

/** 预约提醒: those that start within `within`, booked at least `booked` before, standing, and not told yet; the soonest first. */
export async function bookingsSoon(db: D1Database, now: number, within: number, booked: number, limit: number): Promise<(Booking & { shop: { slug: string; name: string; demo: boolean } })[]> {
  const { results } = await db
    .prepare(
      `SELECT ${COLS.split(", ").map((col) => `b.${col}`).join(", ")}, s.slug, s.name AS shop_name, s.demo FROM bookings b JOIN shops s ON s.id = b.shop_id
       WHERE b.at > ?1 AND b.at <= ?1 + ?2 AND b.told_at IS NULL AND b.status IN ('new', 'confirmed') AND b.created_at <= b.at - ?3 ORDER BY b.at LIMIT ?4`,
    )
    .bind(now, within, booked, limit)
    .all<Row>();
  return results.map((r) => ({ ...bookingOf(r), shop: { slug: text(r.slug), name: text(r.shop_name), demo: num(r.demo) === 1 } }));
}
export async function markBookingsTold(db: D1Database, codes: readonly string[], now: number): Promise<void> {
  if (codes.length) await db.prepare(`UPDATE bookings SET told_at = ? WHERE code IN (${codes.map(() => "?").join(", ")})`).bind(now, ...codes).run();
}

/** 示例店: what visitors booked there more than so long ago goes (as their orders do: demo.ts). */
export async function clearDemoBookings(db: D1Database, before: number): Promise<void> {
  await db.prepare("DELETE FROM bookings WHERE created_at < ? AND shop_id IN (SELECT id FROM shops WHERE demo = 1)").bind(before).run();
}
