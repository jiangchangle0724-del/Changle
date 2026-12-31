// Wrong tries at what opens with a code and four digits (src/server/gate.ts, `tried`), and at a coupon's code: however many
// come at the same moment, and however far off the database is, only the day's thirty are looked at. Made-up shops only.
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import { TAIL_HEADER, type ApiError, type Made, type OfferPage, type OrderPage } from "../src/api";
import { makeCode } from "../src/engine/ids";
import { take, tried } from "../src/server/gate";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { triesAt } from "./holds";
import { offerDoc } from "./sample";

/** The database as a Worker has it, some way off: every answer takes a moment to come back, and whatever else was sent meanwhile is there before what's asked next. */
function far(db: D1Database): D1Database {
  const real = new WeakMap<object, D1PreparedStatement>();
  const later = async <T>(answer: Promise<T>): Promise<T> => {
    const got = await answer;
    await scheduler.wait(20);
    return got;
  };
  const wrap = (statement: D1PreparedStatement): D1PreparedStatement => {
    const self = {
      bind: (...args: unknown[]) => wrap(statement.bind(...args)),
      all: () => later(statement.all()),
      first: (column?: string) => later(column === undefined ? statement.first() : statement.first(column)),
      run: () => later(statement.run()),
      raw: () => later(statement.raw()),
    } as unknown as D1PreparedStatement;
    real.set(self, statement);
    return self;
  };
  return { prepare: (sql: string) => wrap(db.prepare(sql)), batch: (list: D1PreparedStatement[]) => later(db.batch(list.map((one) => real.get(one)!))) } as unknown as D1Database;
}

interface Sent {
  body?: unknown;
  session?: string;
  tail?: string;
  from?: string;
}
async function call<T>(path: string, { body, session, tail, from = "198.18.9.9" }: Sent = {}, db: D1Database = env.DB): Promise<{ status: number; data: T }> {
  const headers = { "cf-connecting-ip": from, ...(body ? { "content-type": "application/json", origin: "https://changle.ca" } : {}), ...(session ? { authorization: `Bearer ${session}` } : {}), ...(tail ? { [TAIL_HEADER]: tail } : {}) };
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method: body ? "POST" : "GET", headers, body: body ? JSON.stringify(body) : undefined }), { ...env, DB: db } as typeof env);
  return { status: res.status, data: (await res.json()) as T };
}
const said = ({ status, data }: { status: number; data: unknown }) => (status < 400 ? "ok" : `${status} ${(data as ApiError).error}`);
const tally = (answers: { status: number; data: unknown }[]) => answers.map(said).reduce<Record<string, number>>((sum, one) => ({ ...sum, [one]: (sum[one] ?? 0) + 1 }), {});
const each = <T>(length: number, make: (n: number) => T): T[] => Array.from({ length }, (_, n) => make(n));

describe("wrong tries, sixty at the same moment", () => {
  let offer = "";
  let place: (phone: string) => Promise<string>;
  beforeAll(async () => {
    const slug = `tries-${makeCode(Math.random, 6, true)}`;
    expect(said(await call("/admin/shops", { session: SESSION.owner, body: { slug, name: "数得清（测试）", contact: "微信 tries-test", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] } }))).toBe("ok");
    offer = (await call<Made>(`/my/shops/${slug}/offers`, { session: SESSION.leader, body: { ...offerDoc(Date.now() + 86_400_000), deals: [{ kind: "code", code: "RIGHT", off: 100 }] } })).data.id;
    const page = (await call<OfferPage>(`/offers/${offer}`)).data;
    place = async (phone) => (await call<OrderPage>(`/offers/${offer}/orders`, { body: { key: makeCode(Math.random, 24), name: "王小明", phone, how: "pickup", pickupId: page.points[0].id, lines: [{ itemId: page.items[0].id, qty: 1000 }], note: "" } })).data.order.code;
  });

  it("at one order, from all over: thirty are looked at, and it's locked", async () => {
    const code = await place("604-555-0151");
    expect(tally(await Promise.all(each(60, (n) => call(`/orders/${code}`, { tail: String(1000 + n), from: `198.18.7.${n}` }, far(env.DB)))))).toEqual({ "404 notfound": 30, "429 locked": 30 });
    expect(said(await call(`/orders/${code}`, { tail: "0151" }))).toBe("429 locked");
  });

  it("at one order after another, from one place: thirty, and that network is let in no further", async () => {
    const codes = each(60, () => makeCode(Math.random, 6));
    expect(tally(await Promise.all(codes.map((code) => call(`/orders/${code}`, { tail: "0151", from: "198.18.8.1" }, far(env.DB)))))).toEqual({ "404 notfound": 30, "429 limit": 30 });
    // (several in one go, as 我的 asks for them)
    const theirs = [await place("604-555-0153"), await place("604-555-0154"), await place("604-555-0155")];
    const many = (n: number) => call("/orders/mine", { body: { orders: theirs.map((code) => ({ code, tail: String(2000 + n) })) }, from: "198.18.8.2" }, far(env.DB));
    expect(tally(await Promise.all(each(15, many)))).toEqual({ ok: 10, "429 limit": 5 });
  });

  it("what a phone remembers that's gone since is one try a day each, however often it asks", async () => {
    const code = await place("604-555-0156");
    const gone = each(9, () => ({ code: makeCode(Math.random, 6), tail: "0156" }));
    const mine = () => call<{ orders: { code: string }[] }>("/orders/mine", { body: { orders: [...gone, { code, tail: "0156" }] }, from: "198.18.8.5" }, far(env.DB));
    for (const { data } of await Promise.all(each(12, mine))) expect(data.orders.map((one) => one.code)).toEqual([code]);
    for (let opened = 0; opened < 5; opened++) expect(said(await call("/foryou", { body: { orders: gone, shops: [], goods: [] }, from: "198.18.8.5" }))).toBe("ok");
    expect(await triesAt(gone[0].code)).toBe(1);
    expect(said(await call(`/orders/${code}`, { tail: "0156", from: "198.18.8.5" }))).toBe("ok");
  });

  it("a page left open on one that's gone, or with digits that aren't its, asks all evening: that's one try", async () => {
    const [code, gone] = [await place("604-555-0157"), makeCode(Math.random, 6)];
    for (const one of [code, gone]) expect(tally(await Promise.all(each(40, () => call(`/orders/${one}`, { tail: "9999", from: "198.18.8.6" }, far(env.DB)))))).toEqual({ "404 notfound": 40 });
    expect([await triesAt(code), await triesAt(gone)]).toEqual([1, 1]);
    expect(said(await call(`/orders/${code}`, { tail: "0157", from: "198.18.8.6" }))).toBe("ok");
    // (from another network it's another one's guess)
    await call(`/orders/${code}`, { tail: "9999", from: "198.18.8.7" });
    expect(await triesAt(code)).toBe(2);
  });

  it("at a coupon's code: thirty", async () => {
    const check = (code: string) => call(`/offers/${offer}/code`, { body: { code }, from: "198.18.8.4" }, far(env.DB));
    expect(tally(await Promise.all(each(60, (n) => check(`WRONG${n}`))))).toEqual({ "400 code": 30, "429 limit": 30 });
  });

  it("the right ones add nothing, however often they're sent", async () => {
    const code = await place("604-555-0152");
    expect(tally(await Promise.all(each(40, () => call(`/orders/${code}`, { tail: "0152", from: "198.18.8.3" }, far(env.DB)))))).toEqual({ ok: 40 });
    expect(tally(await Promise.all(each(40, () => call("/orders/mine", { body: { orders: [{ code, tail: "0152" }] }, from: "198.18.8.3" }, far(env.DB)))))).toEqual({ ok: 40 });
    expect(await triesAt(code)).toBe(0);
  });
});

describe("the counting itself", () => {
  const now = Date.now();
  it("says how many there were before, and counts a code nobody was ever given as well", async () => {
    const code = makeCode(Math.random, 6);
    expect([...(await tried(env.DB, "orders", "find:tries-1", [[code, "0101"]], 30, now))]).toEqual([]);
    expect(Object.fromEntries(await tried(env.DB, "orders", "find:tries-1", [[code, "0102"], ["not a code", "0101"]], 30, now))).toEqual({ "find:tries-1": 1, [`tail:${code}`]: 1 });
    expect(Object.fromEntries(await tried(env.DB, "orders", "find:tries-1", [[code, "0103"]], 30, now))).toEqual({ "find:tries-1": 3, [`tail:${code}`]: 2 });
    // (what isn't a code counts for its network alone)
    expect(await triesAt("not a code")).toBe(0);
  });
  it("counts no further for a network that has had its day's worth, nor against the code it aims at", async () => {
    const code = makeCode(Math.random, 6);
    const guesses = async () => (await env.DB.prepare("SELECT COUNT(*) AS n FROM gates WHERE key LIKE 'guess:%'").first<number>("n")) ?? 0;
    const before = await guesses();
    for (const [n, had] of [undefined, 1, 2, 2, 2, 2].entries()) expect((await tried(env.DB, "orders", "find:tries-2", [[code, `010${n}`]], 2, now)).get("find:tries-2")).toBe(had);
    expect(await triesAt(code)).toBe(2);
    // (and writes nothing more down for it)
    expect((await guesses()) - before).toBeLessThanOrEqual(2);
  });
  it("neither the code nor the digits of a guess are in what's kept of it", async () => {
    const code = makeCode(Math.random, 6);
    await tried(env.DB, "orders", "find:tries-4", [[code, "4711"]], 30, now);
    const { results } = await env.DB.prepare("SELECT key FROM gates WHERE key LIKE 'guess:%'").all<{ key: string }>();
    expect(results.length).toBeGreaterThan(0);
    for (const { key } of results) expect(key).toMatch(/^guess:[0-9a-f]{32}$/);
  });
  it("takes one while there's one left", async () => {
    expect((await Promise.all(each(9, () => take(far(env.DB), "code:tries-3", 4, now)))).filter(Boolean)).toHaveLength(4);
  });
});
