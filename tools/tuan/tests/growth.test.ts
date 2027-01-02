import { env } from "cloudflare:workers";
import { ensureSchema } from "../src/server/schema";
import { eventCounts, growthRowsOf, expireEvents, newcomersOf, saveEvents, searchCounts } from "../src/server/store";
import { describe, expect, it } from "vitest";
import { growthOf, type GrowthRows } from "../src/engine/growth";
import { reportOf } from "../src/engine/report";
import { vancouverTime } from "../src/engine/time";

const now = vancouverTime("2026-01-06", 23);
const empty: GrowthRows = {
  follow: {
    week: { start: "2026-01-05", shops: 0, retained: 0, posted: 0, real: 0 },
    cohorts: [], ownerCreated: 0, repeat: { from: "", through: "", eligible: 0, returned: 0 },
  },
  days: [], buyers: [], applied: [], opened: [], sold: [], now: { live: 0, listed: 0, sold: 0, waiting: 0 },
};

describe("T32 search lists", () => {
  it("counts distinct devices per outcome across 30 days and expires older words", async () => {
    await ensureSchema(env.DB);
    for (let i = 0; i < 6; i++) {
      const save = (age: number, q: string, n: number, helped: number) =>
        saveEvents(env.DB, now - age * 86_400_000, "mint" + i, "test", "zh", "home", null,
          [{ kind: "search", page: "home", q, n, helped }]);
      await save(0, "雾桃", 0, 0);
      await save(0, "月梨", 2, 0);
      await save(31, "冰云", 0, 0);
      if (i < 5) {
        await save(i, "星饼", 0, 2);
        await save(29, "云糖", 0, 0);
      }
      await save(0, "雪豆", 0, i < 4 ? 1 : 0);
      await save(1, "雪豆", 0, i < 4 ? 1 : 0);
    }
    expect(await searchCounts(env.DB, now)).toEqual({
      helped: [{ q: "星饼", devices: 5 }],
      missing: [{ q: "雾桃", devices: 6 }, { q: "云糖", devices: 5 }],
    });
    await expireEvents(env.DB, now);
    expect(await env.DB.prepare("SELECT count(*) FROM search_words WHERE q='冰云'").first("count(*)")).toBe(0);
    expect(await env.DB.prepare("SELECT count(*) FROM search_words WHERE q='云糖'").first("count(*)")).toBe(5);
  });
});

describe("T184 · who looks at the pages for merchants", () => {
  it("each phone once, however often it came, by how far it got and what brought it; the last thirty days", async () => {
    await ensureSchema(env.DB);
    await env.DB.prepare("DELETE FROM events WHERE page = 'sell'").run();
    const save = (device: string, source: "friend" | "wechat" | "other", did: ("view" | "try" | "open" | "play")[], age = 0) =>
      saveEvents(env.DB, now - age * 86_400_000, device, "one", "zh", source, null, did.map((what) => (what === "view" ? { kind: "view", page: "sell" } : { kind: "sell", page: "sell", what })));
    expect(await newcomersOf(env.DB, now)).toMatchObject({ days: 30, seen: 0, tried: 0, opened: 0, sources: [] });
    await save("a", "friend", ["view", "view", "play", "try"]);
    await save("a", "friend", ["view", "try", "open"], 3);
    // (the same phone again, from a chat this time)
    await save("a", "wechat", ["view"], 5);
    await save("b", "friend", ["view"], 29);
    await save("c", "wechat", ["view", "open"], 1);
    await save("d", "other", ["view", "try"], 31);
    // (what else people look at doesn't count)
    await saveEvents(env.DB, now, "e", "one", "zh", "friend", null, [{ kind: "view", page: "home" }]);
    const page = await newcomersOf(env.DB, now);
    expect([page.seen, page.tried, page.opened]).toEqual([3, 1, 2]);
    expect(page.sources).toEqual([{ source: "friend", seen: 2, tried: 1, opened: 1 }, { source: "wechat", seen: 2, tried: 0, opened: 1 }]);
  });
});

describe("T47 · growth from known orders", () => {
  it("keeps direct adds separate and follows one session and offer in order", async () => {
    await ensureSchema(env.DB);
    const send = (device: string, session: string, offer: string, kinds: ("view" | "add" | "checkout" | "order")[]) =>
      saveEvents(env.DB, now, device, session, "zh", "home", null, kinds.map(kind => ({ kind, page: "buy", offer })));
    await send("a", "one", "tea", ["add", "view", "checkout", "order"]);
    await send("a", "two", "tea", ["add"]);
    await send("a", "one", "rice", ["add"]);
    for (const page of ["good", "shop"] as const)
      await saveEvents(env.DB, now, page, "one", "zh", "home", null, [{ kind: "add", page, offer: "tea" }]);
    const counts = () => eventCounts(env.DB, [{ day: "2025-01-01" }, { day: "2026-01-05" }], now);
    const [old, current] = await counts();
    expect(current).toMatchObject({ funnel: [1, 0, 0, 0], directAdds: 2 });
    expect(old.funnel).toBeNull();
    const partial = (await eventCounts(env.DB, [{ day: "2025-07-10" }], now))[0];
    expect(partial).toMatchObject({ funnel: null, directAdds: null, sources: [], shops: [] });
    await send("b", "one", "tea", ["view", "view", "add", "checkout", "order"]);
    expect((await counts())[1].funnel).toEqual([2, 1, 1, 1]);
  });

  it("T249 · counts how often the page before checkout came up, and how often something of it went along", async () => {
    await ensureSchema(env.DB);
    await env.DB.prepare("DELETE FROM events").run();
    const counts = async () => (await eventCounts(env.DB, [{ day: "2025-01-01" }, { day: "2026-01-05" }], now)).map(({ extra }) => extra);
    expect(await counts()).toEqual([null, { seen: 0, added: 0 }]);
    const saw = { page: "buy", shop: "tea", offer: "abcdefgh" } as const;
    await saveEvents(env.DB, now, "a", "one", "zh", "friend", null, [{ kind: "extrasee", ...saw }, { kind: "extraadd", ...saw }, { kind: "checkout", ...saw }]);
    await saveEvents(env.DB, now, "b", "one", "en", "xhs", null, [{ kind: "extrasee", ...saw }, { kind: "checkout", ...saw }]);
    expect(await counts()).toEqual([null, { seen: 2, added: 1 }]);
    // (where they came from says no more than it did)
    expect((await eventCounts(env.DB, [{ day: "2026-01-05" }], now))[0].sources).toEqual([{ source: "friend", devices: 1, orders: 0 }, { source: "xhs", devices: 1, orders: 0 }]);
  });

  it("uses approval and local handover days, with a mature denominator per shop", async () => {
    await ensureSchema(env.DB);
    const day = 86_400_000;
    const start = vancouverTime("2026-11-02", 0);
    const run = (sql: string, ...args: (string | number | null)[]) => env.DB.prepare(sql).bind(...args).run();
    for (const id of ["a", "b", "demo", "damituan-test-abcdef12", "recent"]) {
      const approved = start + (id === "recent" ? 35 : 0) * day;
      await run("INSERT INTO shops(id,slug,name,status,demo,created_at) VALUES(?1,?1,?1,'live',?2,?3)", id, Number(id === "demo"), start - 5 * day);
      await run("INSERT INTO applications(shop_id,email,declared,state,sent_at,decided_at) VALUES(?,'','','accepted',?,?)", id, start - 5 * day, approved);
      await run("INSERT INTO offers(id,shop_id,title,status,created_at,closes_at) VALUES(?1,?1,'','open',?2,?3)", id, approved + (id === "b" ? 8 : 0) * day, start + 60 * day);
    }
    await run("INSERT INTO delivery_rules(id,offer_id,pos,label,kind) VALUES('mail','b',0,'','post')");
    let seq = 0;
    const order = (shop: string, offset: number, key = "shared", refund = 0, rule: string | null = null, status = "confirmed") =>
      run(`INSERT INTO orders(code,offer_id,seq,client_key,name,phone,phone_key,how,rule_id,status,goods,refunded,pieces,created_at,updated_at,picked_at)
        VALUES(?1,?2,?3,?1,'','',?4,?5,?6,?7,100,?8,1,?9,?10,?10)`,
        "order" + ++seq, shop, seq, key, rule ? "delivery" : "pickup", rule, status, refund, start, start + offset);
    await order("a", day - 1);
    await run("INSERT INTO delivery_rules(id,offer_id,pos,label,kind) VALUES('local','a',0,'','area')");
    await order("a", day, "shared", 20, "local");
    await order("b", 15 * day);
    await order("b", 15 * day + 1);
    await order("a", 34 * day, "late");
    await order("a", 35 * day, "late");
    await order("b", 35 * day, "refund", 100);
    await order("b", 35 * day, "cancel", 0, null, "cancelled");
    await order("b", 35 * day, "post", 0, "mail");
    await order("demo", 35 * day);
    await order("damituan-test-abcdef12", 35 * day);
    const end = start + 36 * day;
    const rows = await growthRowsOf(env.DB, start, end);
    expect(JSON.stringify(rows)).not.toContain("shared");
    const { follow } = growthOf(rows, "week", end);
    expect(follow.week).toEqual({ start: "2026-12-07", shops: 1, retained: 1, posted: 1, real: 3 });
    expect(rows.sources[0].handed).toBe(6);
    expect(follow.cohorts).toEqual([
      { week: "2026-11-02", shops: 2, listed: 1, first: 1, second: 1 },
      { week: "2026-12-07", shops: 1, listed: null, first: null, second: null },
    ]);
    expect(follow.repeat).toMatchObject({ eligible: 1, returned: 1 });
    // The 30th day counts through its last millisecond. The 31st is too late.
    await order("a", 0, "last");
    await order("a", 31 * day - 1, "last");
    await order("a", 0, "expired");
    await order("a", 31 * day, "expired");
    const later = start + 46 * day;
    expect(growthOf(await growthRowsOf(env.DB, start, later), "week", later).follow.repeat)
      .toMatchObject({ eligible: 4, returned: 2 });
  });
});

for (const by of ["week", "month"] as const) {
  describe(by, () => {
    it("fills all twelve periods even with nothing to count", () => {
      const growth = growthOf(empty, by, now);
      expect(growth.periods).toHaveLength(12);
      expect(growth.periods).toEqual(reportOf([], by, now).periods.map(p => ({ ...p, buyers: 0, newBuyers: 0, shops: 0, applied: 0, opened: 0, sold: 0 })));
      expect(growth.total).toEqual({ orders: 0, sales: 0, shops: 0, applied: 0, opened: 0, sold: 0, buyers: 0, newBuyers: 0, again: 0 });
    });

    it("ignores shop events outside the twelve periods and after today", () => {
      const outside = [{ day: "2025-01-31", n: 1 }, { day: "2026-01-07", n: 2 }];
      expect(growthOf({ ...empty, applied: outside, opened: outside, sold: outside }, by, now))
        .toEqual(growthOf(empty, by, now));
    });

    it("uses the separate period and whole-span buyer totals", () => {
      const growth = growthOf({
        follow: empty.follow,
        days: [
          { day: "2025-12-31", orders: 1, sales: 100 },
          { day: "2026-01-05", orders: 3, sales: 500 },
          { day: "2026-01-06", orders: 2, sales: 200 },
        ],
        buyers: [
          { day: by === "week" ? "2025-12-29" : "2025-12-01", buyers: 1, newBuyers: 1, again: 0 },
          { day: by === "week" ? "2026-01-05" : "2026-01-01", buyers: 3, newBuyers: 1, again: 1 },
          { day: null, buyers: 3, newBuyers: 2, again: 1 },
        ],
        applied: [{ day: "2025-12-31", n: 4 }, { day: "2026-01-05", n: 1 }],
        opened: [{ day: "2025-12-31", n: 2 }, { day: "2026-01-06", n: 1 }],
        sold: [{ day: "2026-01-05", n: 1 }, { day: "2026-01-06", n: 2 }],
        now: { live: 2, listed: 1, sold: 3, waiting: 2 },
      }, by, now);
      for (const period of growth.periods) expect(period.shops).toBe(period.opened);
      expect(growth.periods.slice(-2)).toEqual([
        { day: by === "week" ? "2025-12-29" : "2025-12-01", orders: 1, sales: 100, buyers: 1, newBuyers: 1, shops: 2, applied: 4, opened: 2, sold: 0 },
        { day: by === "week" ? "2026-01-05" : "2026-01-01", orders: 5, sales: 700, buyers: 3, newBuyers: 1, shops: 1, applied: 1, opened: 1, sold: 3 },
      ]);
      expect(growth.total).toEqual({ orders: 6, sales: 800, buyers: 3, newBuyers: 2, again: 1, shops: 3, applied: 5, opened: 3, sold: 3 });
      expect(growth.now).toEqual({ live: 2, listed: 1, sold: 3, waiting: 2 });
    });
  });
}
