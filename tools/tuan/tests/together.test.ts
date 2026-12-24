// 一趟问完 (T125): what's asked of the database at the same moment goes in one trip (src/server/together.ts), and a page asks in
// a few of them, whatever's on it. Made-up shops only.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { TAIL_HEADER, type Made, type OfferPage, type OrderPage } from "../src/api";
import { makeCode } from "../src/engine/ids";
import { together } from "../src/server/together";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { offerDoc } from "./sample";

/** The database, with its trips counted: one for each question put to it, or each batch of them. */
function counted(db: D1Database) {
  const real = new WeakMap<object, D1PreparedStatement>();
  const trips: string[] = [];
  const wrap = (statement: D1PreparedStatement, sql: string): D1PreparedStatement => {
    const going = <T>(go: () => T): T => (trips.push(sql), go());
    const self = {
      bind: (...args: unknown[]) => wrap(statement.bind(...args), sql),
      all: () => going(() => statement.all()),
      first: (column?: string) => going(() => (column === undefined ? statement.first() : statement.first(column))),
      run: () => going(() => statement.run()),
      raw: () => going(() => statement.raw()),
    } as unknown as D1PreparedStatement;
    real.set(self, statement);
    return self;
  };
  const far = {
    prepare: (sql: string) => wrap(db.prepare(sql), sql),
    batch: (list: D1PreparedStatement[]) => (trips.push(`${list.length} together`), db.batch(list.map((one) => real.get(one)!))),
    exec: (sql: string) => (trips.push(sql), db.exec(sql)),
  } as unknown as D1Database;
  return { db: far, trips };
}

describe("what's asked at the same moment", () => {
  beforeEach(async () => {
    await env.DB.batch(["DROP TABLE IF EXISTS pets", "CREATE TABLE pets (name TEXT PRIMARY KEY, legs INTEGER)", "INSERT INTO pets VALUES ('cat', 4), ('bird', 2)"].map((sql) => env.DB.prepare(sql)));
  });
  const legs = (db: D1Database, name: string) => db.prepare("SELECT legs FROM pets WHERE name = ?").bind(name);

  it("goes in one trip, each to its own asker, whatever comes between the asking and the first answer", async () => {
    const { db: far, trips } = counted(env.DB);
    const db = together(far);
    const late = async () => {
      await Promise.resolve();
      return legs(db, "bird").first<{ legs: number }>();
    };
    const [all, cat, nobody, bird, two] = await Promise.all([
      db.prepare("SELECT name FROM pets ORDER BY name").all<{ name: string }>(),
      legs(db, "cat").first<number>("legs"),
      legs(db, "fish").first(),
      late(),
      db.batch<{ legs: number }>([legs(db, "cat"), db.prepare("SELECT SUM(legs) AS legs FROM pets")]),
    ]);
    expect([all.results.map((row) => row.name), cat, nobody, bird, two.map((one) => one.results[0].legs)]).toEqual([["bird", "cat"], 4, null, { legs: 2 }, [4, 6]]);
    // (the cat's legs were asked for twice, and once of the database)
    expect(trips).toEqual(["5 together"]);
    await legs(db, "cat").first();
    expect(trips).toHaveLength(1);
    // what the answer leads to is the next trip
    await db.prepare("SELECT COUNT(*) AS n FROM pets").first();
    expect(trips).toHaveLength(2);
  });

  it("is asked again after something was written, by itself or in a batch", async () => {
    const { db: far, trips } = counted(env.DB);
    const db = together(far);
    expect(await legs(db, "cat").first("legs")).toBe(4);
    await db.prepare("UPDATE pets SET legs = 3 WHERE name = 'cat'").run();
    expect(await legs(db, "cat").first("legs")).toBe(3);
    await db.batch([db.prepare("UPDATE pets SET legs = 5 WHERE name = 'cat'"), legs(db, "cat")]);
    expect(await legs(db, "cat").first("legs")).toBe(5);
    expect(await db.prepare("INSERT INTO pets VALUES ('dog', 4) RETURNING legs").first("legs")).toBe(4);
    expect((await db.prepare("SELECT COUNT(*) AS n FROM pets").first<{ n: number }>())?.n).toBe(3);
    expect(trips).toHaveLength(7);
  });

  it("fails only whoever asked what can't be answered, and isn't remembered", async () => {
    const db = together(env.DB);
    const [bad, good] = await Promise.allSettled([db.prepare("SELECT wings FROM pets").all(), legs(db, "bird").first("legs")]);
    expect([bad.status, good]).toEqual(["rejected", { status: "fulfilled", value: 2 }]);
    await env.DB.prepare("ALTER TABLE pets ADD COLUMN wings INTEGER").run();
    expect((await db.prepare("SELECT wings FROM pets").all()).results).toHaveLength(2);
  });
});

// ---------- the pages ----------

const ask = (path: string, { db = env.DB, method = "GET", body, session, tail }: { db?: D1Database; method?: string; body?: unknown; session?: string; tail?: string } = {}) =>
  worker.fetch(new Request(`https://changle.ca${path}`, {
    method,
    headers: { "cf-connecting-ip": "198.51.114.8", ...(body ? { "content-type": "application/json", origin: "https://changle.ca" } : {}), ...(session ? { authorization: `Bearer ${session}` } : {}), ...(tail ? { [TAIL_HEADER]: tail } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  }), { ...env, DB: db } as typeof env);
const made = async <T>(path: string, body: unknown, session: string): Promise<T> => {
  const res = await ask(path, { method: "POST", body, session });
  expect(res.ok, `${path} ${res.status}`).toBe(true);
  return res.json();
};

it("a page asks the database in a few trips, however much is on it", async () => {
  const slugs: string[] = [];
  let store = "";
  let group = "";
  for (let n = 0; n < 3; n++) {
    const slug = `few-${makeCode(Math.random, 6, true)}`;
    slugs.push(slug);
    await made("/tuan/api/admin/shops", { slug, name: `少跑几趟 ${n}`, contact: "微信 few-trips", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] }, SESSION.owner);
    group = (await made<Made>(`/tuan/api/my/shops/${slug}/offers`, offerDoc(Date.now() + 86_400_000), SESSION.leader)).id;
    store = (await made<Made>(`/tuan/api/my/shops/${slug}/store`, {}, SESSION.leader)).id;
    await made(`/tuan/api/my/offers/${store}/doc`, { ...offerDoc(Date.now() + 86_400_000), open: true }, SESSION.leader);
  }
  const offer = (await (await ask(`/tuan/api/offers/${store}`)).json()) as OfferPage;
  const { order } = await made<OrderPage>(`/tuan/api/offers/${store}/orders`, { key: makeCode(Math.random, 24), name: "王小明", phone: "604-555-0148", how: "pickup", pickupId: offer.points[0].id, lines: [{ itemId: offer.items[0].id, qty: 1000 }], note: "" }, SESSION.visitor);
  const mine = { orders: [{ code: order.code, tail: "0148" }] };
  const slug = slugs[2];
  for (const [path, most, how] of [
    ["/tuan/", 4], ["/tuan/shops", 4], [`/tuan/s/${slug}`, 4], [`/tuan/t/${group}`, 3], [`/tuan/t/${store}/${offer.items[0].id}`, 3],
    ["/tuan/api/home", 4], ["/tuan/api/home?area=richmond", 5], ["/tuan/api/goods?kind=kitchen", 5], ["/tuan/api/goods?from=24&area=richmond", 5], [`/tuan/api/shops/${slug}`, 4], [`/tuan/api/offers/${group}`, 3], ["/tuan/api/search?q=大米", 3],
    [`/tuan/api/orders/${order.code}`, 3, { tail: "0148" }], ["/tuan/api/orders/mine", 3, { method: "POST", body: mine }], ["/tuan/api/foryou", 5, { method: "POST", body: { ...mine, shops: slugs, goods: [] } }],
    ["/tuan/api/my", 3, { session: SESSION.leader }], [`/tuan/api/my/shops/${slug}`, 2, { session: SESSION.leader }], [`/tuan/api/my/shops/${slug}/orders`, 3, { session: SESSION.leader }], [`/tuan/api/my/offers/${store}`, 4, { session: SESSION.leader }],
    // (what never asks it anything doesn't start to)
    ["/tuan/my", 0], ["/tuan/me", 0], ["/tuan/sell", 0],
  ] as [string, number, Parameters<typeof ask>[1]?][]) {
    // (the first look works out what's kept for the next: src/server/past.ts)
    await (await ask(path, how)).text();
    const { db, trips } = counted(env.DB);
    const res = await ask(path, { ...how, db });
    expect([path, res.status]).toEqual([path, 200]);
    await res.text();
    expect(trips.length, `${path}\n${trips.map((one) => one.replace(/\s+/g, " ").slice(0, 120)).join("\n")}`).toBeLessThanOrEqual(most);
  }
});
