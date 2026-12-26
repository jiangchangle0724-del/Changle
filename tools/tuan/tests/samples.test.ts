// 示例店每天都像在开门 (T145): an example shop's sample orders keep up with the days, what's said of it is never more than a
// week old, and its report has the months before. Other shops' orders never move. Made-up shops, people and goods only.
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import m0092 from "../migrations/0092_example_days.sql";
import type { ReportPage } from "../src/api";
import { awakeBack, goodsTogether, sampleTimes, samplesDue, soldBefore, waysTogether, type PastOrder, type Sample } from "../src/engine/samples";
import { vancouverClock, vancouverDay, vancouverTime } from "../src/engine/time";
import { freshenSamples, freshenTalk, samplesSold } from "../src/server/demo";
import { ensureSchema, statements } from "../src/server/schema";
import worker from "../src/server/worker";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const db = env.DB;

describe("when the samples were placed", () => {
  it("counts back the hours people order in", () => {
    const at = (now: string, minutes: number) => vancouverClock(awakeBack(vancouverTime(now.slice(0, 10), Number(now.slice(11, 13)), Number(now.slice(14))), minutes));
    expect(at("2026-12-25 17:00", 35)).toBe("2026-12-25 16:25");
    expect(at("2026-12-25 09:10", 35)).toBe("2026-12-24 20:05");
    expect(at("2026-12-25 02:00", 35)).toBe("2026-12-24 19:55");
    expect(at("2026-12-25 23:00", 35)).toBe("2026-12-25 19:55");
    expect(at("2026-12-25 09:00", 0)).toBe("2026-12-25 09:00");
    expect(at("2026-12-25 12:00", 180 + 690 + 60)).toBe("2026-12-23 19:30");
  });

  it("moves them every two hours of the day, in the timer's first run of the hour", () => {
    const due = Array.from({ length: 24 * 6 }, (_, n) => vancouverTime("2026-12-25", 0, n * 10)).filter(samplesDue).map((at) => vancouverClock(at).slice(11));
    expect(due).toEqual(["09:00", "11:00", "13:00", "15:00", "17:00", "19:00", "21:00"]);
  });

  // (a Saturday's half past two, as 示例私厨 has; and a shelf of six, as each example shop does)
  const saturday = vancouverTime("2026-12-26", 14, 30);
  const six: Sample[] = [
    { code: "F", status: "new", paid: false, handed: false, slotAt: saturday, slotEnd: saturday + 30 * MINUTE },
    { code: "E", status: "confirmed", paid: false, handed: false, slotAt: saturday + HOUR, slotEnd: saturday + 90 * MINUTE },
    { code: "D", status: "confirmed", paid: false, handed: false, slotAt: null, slotEnd: null },
    { code: "C", status: "confirmed", paid: true, handed: false, slotAt: saturday + 2 * HOUR, slotEnd: saturday + 150 * MINUTE },
    { code: "B", status: "new", paid: false, handed: true, slotAt: saturday, slotEnd: saturday + 30 * MINUTE },
    { code: "A", status: "confirmed", paid: true, handed: true, slotAt: saturday + 3 * HOUR, slotEnd: saturday + 210 * MINUTE },
  ];
  it("holds at any hour of any day: the newest first, none in the future, and the booked times to come or gone as they should be", () => {
    for (const kind of ["store", "group"] as const)
      for (let now = vancouverTime("2027-02-01", 0); now < vancouverTime("2027-02-15", 0); now += 47 * MINUTE) {
        const times = sampleTimes("abcd2345", kind, [...six, { code: "0", status: "cancelled", paid: false, handed: false, slotAt: null, slotEnd: null }], now);
        const when = vancouverClock(now);
        times.forEach((one, n) => {
          const was = six[n];
          if (n) expect(times[n - 1].at - one.at, when).toBeGreaterThanOrEqual(20 * MINUTE);
          expect(one.at, when).toBeLessThanOrEqual(now - 20 * MINUTE);
          for (const time of [one.confirmed, one.paid, one.updated]) expect(time, when).toBeLessThan(now);
          for (const time of [one.confirmed, one.paid, one.handed, one.cancelled]) expect(time, when).toBeGreaterThan(one.at);
          if (!was?.slotAt) return expect(one.slotAt).toBeNull();
          expect((one.slotAt! - was.slotAt) % WEEK, when).toBe(0);
          expect(one.slotEnd! - one.slotAt!).toBe(30 * MINUTE);
          expect(one.slotAt! - one.at, when).toBeGreaterThanOrEqual(20 * HOUR);
          if (was.handed) {
            expect(one.slotEnd! <= now - 20 * MINUTE && one.slotAt! > now - WEEK - HOUR, when).toBe(true);
            expect(one.handed, when).toBe(one.slotAt! + 10 * MINUTE);
          } else expect(one.slotAt! >= now + 30 * MINUTE && one.slotAt! < now + 8 * DAY, when).toBe(true);
        });
        // the newest is of the last two hours, from eleven in the morning to eight at night
        if (now % DAY > 18 * HOUR || now % DAY < 3 * HOUR) expect(now - times[0].at, when).toBeLessThan(2 * HOUR);
        // and all but what was handed over at its booked time is of this week
        expect(now - times[3].at, when).toBeLessThan(4 * DAY);
      }
  });

  it("keeps the older ones where they are all day long, and has no two lists at the same minute", () => {
    const at = (offerId: string, hour: number) => sampleTimes(offerId, "store", six, vancouverTime("2027-02-03", hour)).map((one) => one.at);
    expect(at("abcd2345", 10).slice(2)).toEqual(at("abcd2345", 20).slice(2));
    expect(at("abcd2345", 10)[0]).not.toBe(at("abcd2345", 20)[0]);
    expect(new Set(["xa", "xb", "xc", "xd"].map((id) => at(id, 15)[0])).size).toBeGreaterThan(2);
  });
});

describe("what an example shop sold before this week", () => {
  const orders: PastOrder[] = [
    { how: "pickup", source: "wechat", sales: 3600, fee: 0, off: 0, lines: [{ name: "饺子", unit: "bag", qty: 2000, amount: 3600 }] },
    { how: "delivery", source: "friend", sales: 5300, fee: 500, off: 200, lines: [{ name: "饺子", unit: "bag", qty: 1000, amount: 1800 }, { name: "排骨汤", unit: "portion", qty: 1000, amount: 3200 }] },
  ];
  const now = vancouverTime("2027-02-10", 15);
  const sum = (list: readonly { sales: number }[]) => list.reduce((all, one) => all + one.sales, 0);

  it("is the same for the same day, adds up, and climbs", () => {
    const past = soldBefore("shop1", orders, "2026-01-01", "2026-11-20", now);
    expect(soldBefore("shop1", orders, "2026-01-01", "2026-11-20", now)).toEqual(past);
    expect(soldBefore("shop2", orders, "2026-01-01", "2026-11-20", now)).not.toEqual(past);
    // none of this week's days (its samples have those), and none from before it opened
    expect(past.days.map((one) => one.day).sort().at(-1)! <= "2027-02-03").toBe(true);
    expect(past.days.every((one) => one.day >= "2026-06-05")).toBe(true);
    // the goods and the ways in are those of the periods shown
    const shown = past.days.filter((one) => one.day >= "2026-11-20");
    expect(sum(past.sources)).toBe(sum(shown));
    expect(past.goods.reduce((all, one) => all + one.amount, 0)).toBe(shown.reduce((all, one) => all + one.sales + one.off - one.fee, 0));
    expect(past.sources.reduce((all, one) => all + one.orders, 0)).toBe(shown.reduce((all, one) => all + one.orders, 0));
    // ten weeks now against ten weeks half a year ago
    const between = (from: string, to: string) => sum(past.days.filter((one) => one.day >= from && one.day <= to));
    expect(between("2026-11-26", "2027-02-03")).toBeGreaterThan(1.5 * between("2026-07-01", "2026-09-08"));
    expect(past.days.some((one) => one.cancelled > 0)).toBe(true);
    // a day at a time: nothing of tomorrow changes what's been
    const tomorrow = soldBefore("shop1", orders, "2026-12-01", "2026-12-01", now + DAY).days.filter((one) => one.day <= "2027-02-03");
    const same = soldBefore("shop1", orders, "2026-12-01", "2026-12-01", now).days;
    expect(tomorrow.length).toBeGreaterThan(same.length - 3);
  });

  it("has what the goods cost as well, where the shop has said (T151)", () => {
    const said = orders.map((order) => ({ ...order, lines: order.lines.map((line) => (line.name === "饺子" ? { ...line, cost: line.amount / 2 } : line)) }));
    const past = soldBefore("shop1", said, "2026-01-01", "2026-11-20", now);
    const [dumplings, soup] = ["饺子", "排骨汤"].map((name) => past.goods.find((one) => one.name === name)!);
    expect(dumplings.known).toEqual({ sold: dumplings.amount, cost: dumplings.amount / 2 });
    expect(soup).not.toHaveProperty("known");
    const all = (what: "sold" | "cost" | "lackSold") => past.costs.reduce((sum, one) => sum + one[what], 0);
    expect([all("sold"), all("cost"), all("lackSold")]).toEqual([dumplings.amount, dumplings.amount / 2, soup.amount]);
    expect(past.costs.every((one) => one.day >= "2026-11-20")).toBe(true);
  });

  it("is nothing without samples", () => {
    expect(soldBefore("shop1", [], "2026-01-01", "2026-01-01", now)).toEqual({ days: [], costs: [], goods: [], sources: [] });
  });

  it("puts lists together", () => {
    expect(goodsTogether([{ name: "a", unit: "bag", qty: 1000, orders: 1, amount: 100 }, { name: "b", unit: "bag", qty: 1000, orders: 1, amount: 900 }, { name: "a", unit: "bag", qty: 2000, orders: 2, amount: 300 }, { name: "a", unit: "box", qty: 1000, orders: 1, amount: 50 }]))
      .toEqual([{ name: "b", unit: "bag", qty: 1000, orders: 1, amount: 900 }, { name: "a", unit: "bag", qty: 3000, orders: 3, amount: 400 }, { name: "a", unit: "box", qty: 1000, orders: 1, amount: 50 }]);
    expect(waysTogether([{ source: null, handed: 1, orders: 1, sales: 5 }, { source: "xhs", handed: 0, orders: 2, sales: 5 }, { source: null, handed: 0, orders: 2, sales: 5 }]))
      .toEqual([{ source: null, handed: 1, orders: 3, sales: 10 }, { source: "xhs", handed: 0, orders: 2, sales: 5 }]);
  });
});

/** A shop with a shelf and a group buy, six samples in each as they were first placed, all in one minute; one visitor's order. */
const PLACED = vancouverTime("2026-12-20", 16, 18);
const SAT = vancouverTime("2026-12-26", 14, 30);
const STORE = [["new", 0, 0], ["confirmed", 0, 0], ["confirmed", 1, 0], ["confirmed", 1, 1], ["new", 0, 1], ["confirmed", 0, 0]] as const;
const GROUP = [["new", 0, 0], ["new", 0, 0], ["new", 0, 0], ["confirmed", 1, 0], ["confirmed", 1, 1], ["cancelled", 0, 0]] as const;
async function shop(id: string, slug: string, demo: boolean) {
  const order = (list: string, slot: boolean) => ([status, paid, picked]: readonly [string, number, number], n: number) => {
    const code = `${id}${list}${n + 1}`;
    return [
      db.prepare(`INSERT INTO orders (code, offer_id, seq, client_key, name, phone, phone_key, how, pickup_id, note, goods, final, pieces, created_at, updated_at, status, paid_at, picked_at, slot_at, slot_end, sample)
        VALUES (?1, ?2, ?3, ?1, '王小美', '6045550100', '6045550100', 'pickup', NULL, '请放门口，谢谢', 1800, 1800, 1, ?4, ?4, ?5, ?6, ?7, ?8, ?9, 1)`)
        .bind(code, `${id}-${list}`, n + 1, PLACED, status, paid ? PLACED : null, picked ? PLACED : null, slot ? SAT + n * HOUR : null, slot ? SAT + n * HOUR + 30 * MINUTE : null),
      db.prepare("INSERT INTO order_items (order_code, item_id, pos, name, unit, price, qty) VALUES (?, ?, 0, '梅菜扣肉', 'portion', 1800, 1000)").bind(code, `${id}-item`),
      ...["placed", ...(status === "confirmed" ? ["confirmed"] : []), ...(paid ? ["paid"] : []), ...(picked ? ["picked"] : []), ...(status === "cancelled" ? ["cancelled"] : [])]
        .map((kind) => db.prepare("INSERT INTO order_steps (order_code, at, kind, who) VALUES (?, ?, ?, 'shop')").bind(code, PLACED, kind)),
    ];
  };
  await db.batch([
    db.prepare("INSERT INTO shops (id, slug, name, status, created_at, demo) VALUES (?, ?, ?, 'live', 1, ?)").bind(id, slug, `Made-up ${id}`, demo ? 1 : 0),
    ...["store", "group"].map((kind) => db.prepare("INSERT INTO offers (id, shop_id, title, status, closes_at, kind, created_at) VALUES (?, ?, 'Made-up', 'open', ?, ?, 1)").bind(`${id}-${kind}`, id, PLACED + 3650 * DAY, kind)),
    db.prepare("INSERT INTO items (id, offer_id, pos, name, price) VALUES (?, ?, 0, '梅菜扣肉', 1800)").bind(`${id}-item`, `${id}-store`),
    ...STORE.flatMap(order("store", true)),
    ...GROUP.flatMap(order("group", false)),
    // (a visitor's, that's nobody's sample)
    db.prepare(`INSERT INTO orders (code, offer_id, seq, client_key, name, phone, phone_key, how, note, goods, final, pieces, created_at, updated_at, sample) VALUES (?1, ?2, 7, ?1, '李雷', '6045550101', '6045550101', 'pickup', '请放门口，谢谢', 1800, 1800, 1, ?3, ?3, 0)`).bind(`${id}visit`, `${id}-store`, PLACED + DAY),
    db.prepare("INSERT INTO order_items (order_code, item_id, pos, name, unit, price, qty) VALUES (?, ?, 0, '梅菜扣肉', 'portion', 1800, 1000)").bind(`${id}visit`, `${id}-item`),
    // what was written on the second (T144), forty minutes after it was placed
    db.prepare("INSERT INTO order_notes (id, code, by_shop, ready, at) VALUES (?, ?, 0, 'late', ?)").bind(`${id}note`, `${id}store2`, PLACED + 40 * MINUTE),
    db.prepare("INSERT INTO order_talks (code, shop_id, offer_id, n, by_shop, ready, at, buyer_at, buyer_seen) VALUES (?1, ?2, ?3, 1, 0, 'late', ?4, ?4, ?4)").bind(`${id}store2`, id, `${id}-store`, PLACED + 40 * MINUTE),
  ]);
}
interface Row { code: string; seq: number; status: string; note: string; source: string | null; created_at: number; updated_at: number; paid_at: number | null; picked_at: number | null; slot_at: number | null; slot_end: number | null }
const rows = async (offer: string) => (await db.prepare("SELECT * FROM orders WHERE offer_id = ? ORDER BY seq").bind(offer).all<Row>()).results;
const steps = async (code: string) => Object.fromEntries((await db.prepare("SELECT kind, at FROM order_steps WHERE order_code = ? ORDER BY id").bind(code).all<{ kind: string; at: number }>()).results.map((row) => [row.kind, row.at]));

describe("in the database", () => {
  beforeAll(async () => {
    await ensureSchema(db);
    await shop("dm", "demo-granny", true);
    await shop("pl", "made-up-shop", false);
    // (as a release finds them: 0092 after they were placed)
    await db.batch(statements(m0092).map((sql) => db.prepare(sql)));
  });

  it("0092: the ones that wait to be confirmed have the last numbers, and what they ask for makes sense; nobody else's order is touched", async () => {
    expect((await rows("dm-store")).map((one) => one.code)).toEqual(["dmstore4", "dmstore5", "dmstore3", "dmstore6", "dmstore2", "dmstore1", "dmvisit"]);
    expect((await rows("dm-group")).map((one) => one.code)).toEqual(["dmgroup5", "dmgroup6", "dmgroup4", "dmgroup3", "dmgroup2", "dmgroup1"]);
    expect((await rows("pl-store")).map((one) => one.code)).toEqual(["plstore1", "plstore2", "plstore3", "plstore4", "plstore5", "plstore6", "plvisit"]);
    expect((await rows("dm-store")).map((one) => one.note)).toEqual([...Array(6).fill("汤汁多一点，谢谢"), "请放门口，谢谢"]);
    expect((await rows("pl-store")).every((one) => one.note === "请放门口，谢谢" && one.source === null)).toBe(true);
    expect((await rows("dm-store")).map((one) => one.source)).toEqual(["home", "wechat", "friend", "xhs", "poster", "wechat", null]);
    // what's said of it, and asked: made up, one of each unanswered, and nobody is mailed about any
    const { results: said } = await db.prepare("SELECT order_code, visit, reply, noticed FROM reviews WHERE shop_id = 'dm' ORDER BY created_at DESC").all<{ order_code: string | null; visit: string | null; reply: string; noticed: number }>();
    expect(said.map((one) => one.order_code ?? one.visit)).toEqual(["dmstore4", "dmstore5", "dmgroup5", "s:SAMPLE1", "s:SAMPLE2"]);
    expect(said.filter((one) => !one.reply)).toHaveLength(1);
    expect(said.every((one) => one.noticed === 1)).toBe(true);
    expect((await db.prepare("SELECT COUNT(*) AS n, SUM(NOT EXISTS (SELECT 1 FROM answers a WHERE a.question_id = q.id AND a.by_shop = 1)) AS waiting FROM questions q WHERE shop_id = 'dm'").first())).toEqual({ n: 3, waiting: 1 });
    expect((await db.prepare("SELECT (SELECT COUNT(*) FROM reviews WHERE shop_id = 'pl') + (SELECT COUNT(*) FROM questions WHERE shop_id = 'pl') AS n").first())).toEqual({ n: 0 });
  });

  const now = vancouverTime("2027-02-04", 15, 2);
  it("the samples are this week's, with their steps and what was written on them; a visitor's and another shop's stay where they are", async () => {
    const [plain, visit] = [[await rows("pl-store"), await rows("pl-group")], (await rows("dm-store"))[6]];
    const rev = async () => (await db.prepare("SELECT rev FROM shop_revs WHERE shop_id = 'dm'").first<{ rev: number }>())!.rev;
    const before = await rev();
    expect(await freshenSamples(db, now)).toBe(12);
    expect(await rev()).toBeGreaterThan(before);
    const store = (await rows("dm-store")).slice(0, 6);
    const group = await rows("dm-group");
    for (const list of [store, group]) for (let n = 1; n < list.length; n++) expect(list[n].created_at).toBeGreaterThan(list[n - 1].created_at);
    expect(vancouverDay(store[5].created_at)).toBe("2027-02-04");
    expect([store[5].created_at, store[4].created_at].every((at) => at < now && at > now - 4 * HOUR)).toBe(true);
    // what had happened to each still has, and nothing more
    expect(store.map((one) => [one.status, one.paid_at !== null, one.picked_at !== null])).toEqual([["confirmed", true, true], ["new", false, true], ["confirmed", true, false], ["confirmed", false, false], ["confirmed", false, false], ["new", false, false]]);
    for (const one of [...store, ...group]) {
      expect(one.updated_at).toBeLessThan(now);
      expect(one.updated_at).toBeGreaterThanOrEqual(one.created_at);
      const at = await steps(one.code);
      expect(at.placed).toBe(one.created_at);
      if (one.paid_at !== null) expect(at.paid).toBe(one.paid_at);
      if (one.picked_at !== null) expect(at.picked).toBe(one.picked_at);
      if (one.status === "confirmed") expect(at.confirmed > at.placed && at.confirmed < now).toBe(true);
      if (one.status === "cancelled") expect(at.cancelled).toBe(one.updated_at);
    }
    // booked for a Saturday still, the next one, or the last for those handed over at it
    expect(store.map((one) => vancouverDay(one.slot_at!))).toEqual(["2027-01-30", "2027-01-30", "2027-02-06", "2027-02-06", "2027-02-06", "2027-02-06"]);
    expect(group.every((one) => one.slot_at === null && one.slot_end === null)).toBe(true);
    // what its buyer wrote, forty minutes after it was placed, unread as ever
    const late = store[4];
    expect(await db.prepare("SELECT at FROM order_notes WHERE id = 'dmnote'").first()).toEqual({ at: late.created_at + 40 * MINUTE });
    expect(await db.prepare("SELECT at, buyer_at, buyer_seen, shop_at, shop_seen FROM order_talks WHERE code = ?").bind(late.code).first()).toEqual({ at: late.created_at + 40 * MINUTE, buyer_at: late.created_at + 40 * MINUTE, buyer_seen: late.created_at + 40 * MINUTE, shop_at: 0, shop_seen: 0 });

    expect((await rows("dm-store"))[6]).toEqual(visit);
    expect([await rows("pl-store"), await rows("pl-group")]).toEqual(plain);
    expect(await db.prepare("SELECT at FROM order_notes WHERE id = 'plnote'").first()).toEqual({ at: PLACED + 40 * MINUTE });

    // the same minute again: nothing to move. Two hours on: only the two newest of each list
    expect(await freshenSamples(db, now)).toBe(0);
    expect(await freshenSamples(db, now + 2 * HOUR)).toBe(4);
  });

  it("what's said and asked is never more than a week old, and keeps its order", async () => {
    const said = async () => (await db.prepare("SELECT created_at, replied_at FROM reviews WHERE shop_id = 'dm' ORDER BY created_at DESC").all<{ created_at: number; replied_at: number | null }>()).results;
    const was = await said();
    const later = was[0].created_at + 40 * DAY;
    await freshenTalk(db, later);
    const is = await said();
    expect(is.map((one, n) => one.created_at - was[n].created_at)).toEqual(Array(5).fill(5 * WEEK));
    expect(is.map((one, n) => (one.replied_at ?? 0) - (was[n].replied_at ?? 0))).toEqual(was.map((one) => (one.replied_at === null ? 0 : 5 * WEEK)));
    expect(later - is[0].created_at).toBeLessThan(WEEK);
    const { results: asked } = await db.prepare("SELECT q.created_at AS asked, a.created_at AS told FROM questions q JOIN answers a ON a.question_id = q.id WHERE q.shop_id = 'dm'").all<{ asked: number; told: number }>();
    expect(asked.length).toBe(3);
    expect(asked.every((one) => one.told > one.asked && one.told - one.asked < DAY && later - one.asked < 2 * WEEK)).toBe(true);
    await freshenTalk(db, later + HOUR);
    expect(await said()).toEqual(is);
  });

  it("its report has the months before, says it's an example's, and adds up; another shop's has only what it sold", async () => {
    expect(await samplesSold(db, "dm")).toHaveLength(11);
    const report = async (slug: string, by: string): Promise<ReportPage> => {
      const res = await worker.fetch(new Request(`https://changle.ca/tuan/api/my/shops/${slug}/report?by=${by}`, { headers: { authorization: `Bearer tuan-look--${slug}` } }), env);
      expect(res.status, await res.clone().text()).toBe(200);
      return res.json();
    };
    await freshenSamples(db, Date.now());
    for (const by of ["day", "week", "month"]) {
      const { report: made, goods, sources, demo } = await report("demo-granny", by);
      expect(demo).toBe(true);
      expect(made.periods.filter((one) => one.sales > 0).length, by).toBeGreaterThan(by === "month" ? 7 : 9);
      expect(made.periods.reduce((all, one) => all + one.sales, 0)).toBe(made.total.sales);
      expect(sources.reduce((all, one) => all + one.sales, 0)).toBe(made.total.sales);
      expect(goods.reduce((all, one) => all + one.amount, 0)).toBe(made.total.sales);
      expect(goods).toHaveLength(1);
      if (by === "week") expect(made.before.sales).toBeLessThan(made.total.sales);
    }
    // (whoever isn't an example's can't be looked at, and gives nothing made up)
    expect((await worker.fetch(new Request("https://changle.ca/tuan/api/my/shops/made-up-shop/report?by=week", { headers: { authorization: "Bearer tuan-look--made-up-shop" } }), env)).status).toBe(401);
  });
});
