// 热门 15 (Steve, 2026-12-21): the rules (src/engine/top.ts), then the Worker with a local D1 (src/server/top.ts): the best
// sellers by how many different people bought, the places merchants take a day at a time, and what comes of them.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { ACCOUNT_HEADER, type ApiError, type HomePage, type Made, type OfferPage, type OrderPage, type TopPage, type TopPut } from "../src/api";
import { AHEAD, EACH_SHOP, KEPT_SPOTS, MEMBER_DAYS, pickedDays, shuffled, SPOTS, spotOn, topDays } from "../src/engine/top";
import { dayAfter, vancouverDay } from "../src/engine/time";
import { ensureSchema } from "../src/server/schema";
import { forgetAccount } from "../src/server/store";
import { countBest, expireTop } from "../src/server/top";
import worker from "../src/server/worker";
import { ACCOUNTS, SESSION } from "./accounts";
import { offerDoc } from "./sample";

const DAY = 86_400_000;
const today = vancouverDay(Date.now());
const day = (n: number) => dayAfter(today, n);

describe("the rules of 热门 15", () => {
  it("nine places a day are anybody's, three wait for members, and on the day what's left is anybody's", () => {
    expect(spotOn({ free: 0, member: 0 }, false, 0)).toBe("free");
    expect(spotOn({ free: 8, member: 3 }, false, 0)).toBe("free");
    expect(spotOn({ free: 9, member: 0 }, false, 0)).toBeNull();
    expect(spotOn({ free: 9, member: 0 }, false, 1)).toBe("member");
    expect(spotOn({ free: 9, member: 3 }, false, 3)).toBeNull();
    expect(spotOn({ free: 9, member: 0 }, true, 0)).toBe("free");
    expect(spotOn({ free: 11, member: 1 }, true, 3)).toBeNull();
    expect(SPOTS - KEPT_SPOTS).toBe(9);
  });
  it("the days are today and the thirteen after it, over a month's end and the clocks' change", () => {
    expect(topDays("2026-12-24")).toHaveLength(AHEAD);
    expect(topDays("2026-12-24").slice(6, 9)).toEqual(["2026-12-30", "2026-12-31", "2027-01-01"]);
    expect(dayAfter("2027-03-13", 1)).toBe("2027-03-14");
    expect(pickedDays(["2026-12-25", "2026-12-24"], "2026-12-24")).toEqual(["2026-12-24", "2026-12-25"]);
    for (const bad of [null, [], "2026-12-24", ["2026-12-23"], ["2027-01-07"], ["2026-12-24", "2026-12-24"], [1]]) expect(pickedDays(bad, "2026-12-24"), JSON.stringify(bad)).toBeNull();
  });
  it("each phone has an order of its own, a new one each day, and nobody is always last", () => {
    const list = Array.from({ length: 12 }, (_, i) => i);
    expect(shuffled(list, "2026-12-24 a")).toEqual(shuffled(list, "2026-12-24 a"));
    expect([...shuffled(list, "2026-12-24 a")].sort((a, b) => a - b)).toEqual(list);
    const lasts = new Set(Array.from({ length: 200 }, (_, i) => shuffled(list, `2026-12-24 ${i}`).at(-1)));
    expect(lasts.size).toBe(12);
  });
});

let nth = 0;
let network = "";
beforeEach(() => {
  network = `198.51.106.${1 + (++nth % 250)}`;
});
async function call<T>(method: string, path: string, { session, account, body }: { session?: string; account?: string; body?: unknown } = {}): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = { "cf-connecting-ip": network };
  if (session) headers.authorization = `Bearer ${session}`;
  if (account) headers[ACCOUNT_HEADER] = account;
  if (body !== undefined) headers["content-type"] = "application/json";
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const PICTURE = "a".repeat(32);
/** A shop shown on home with a group buy open for days, all its goods pictured but the lamb. */
async function shop(name = "小安的厨房", members = ["leader@example.com"], runs: string = SESSION.leader, more: Record<string, unknown> = {}) {
  const slug = `top-${crypto.randomUUID().slice(0, 6)}`;
  expect((await call("POST", "/admin/shops", { session: SESSION.owner, body: { slug, name, contact: "微信 test", pay: "e-Transfer: pay@example.com", members } })).status).toBe(200);
  const made = await call<Made>("POST", `/my/shops/${slug}/offers`, { session: runs, body: { ...offerDoc(Date.now() + 20 * DAY), ...more } });
  expect(made.status).toBe(201);
  await env.DB.prepare("UPDATE items SET photo = ? WHERE offer_id = ? AND name != '手切羊肉片'").bind(PICTURE, made.data.id).run();
  const offer = (await call<OfferPage>("GET", `/offers/${made.data.id}`)).data;
  return { slug, offer, item: (start: string) => offer.items.find((one) => one.name.startsWith(start))!.id, top: `/my/shops/${slug}/top` };
}
type Shop = Awaited<ReturnType<typeof shop>>;
const buy = (at: Shop, phone: string, what = "五常", more: Record<string, unknown> = {}, account?: string) =>
  call<OrderPage>("POST", `/offers/${at.offer.offer.id}/orders`, { account, body: { key: crypto.randomUUID().replaceAll("-", "").slice(0, 24), name: "小林", phone, how: "pickup", pickupId: at.offer.points[0].id, lines: [{ itemId: at.item(what), qty: 1000 }], ...more } });
const home = async () => (await call<HomePage>("GET", "/home")).data.top!;
const clear = async () => {
  await ensureSchema(env.DB);
  await env.DB.batch([env.DB.prepare("DELETE FROM promos"), env.DB.prepare("DELETE FROM top_best")]);
};
beforeEach(clear);

describe("推上首页", () => {
  it("a merchant puts a pictured good there for some days, home shows it, and it comes down again", async () => {
    const at = await shop();
    const page = await call<TopPage>("GET", at.top, { session: SESSION.leader });
    expect(page.status).toBe(200);
    expect(page.data.why).toBeNull();
    expect(page.data.goods.map((good) => good.name)).toEqual(["五常大米 10kg", "东北珍珠米 15lb", "黄小米 2lb", "土鸡蛋 30 枚"]);
    expect(page.data.days).toHaveLength(AHEAD);
    expect(page.data.days[0]).toEqual({ day: today, spot: "free", left: SPOTS, mine: 0 });
    expect(await home()).toEqual({ best: [], picks: [] });

    const put = await call<TopPut>("POST", at.top, { session: SESSION.leader, body: { offerId: at.offer.offer.id, itemId: at.item("土鸡蛋"), days: [today, day(1)] } });
    expect([put.status, put.data.got, put.data.full]).toEqual([200, [today, day(1)], []]);
    expect(put.data.page.up).toEqual([{ offerId: at.offer.offer.id, itemId: at.item("土鸡蛋"), name: "土鸡蛋 30 枚", photo: PICTURE, days: [{ day: today, kind: "free" }, { day: day(1), kind: "free" }], seen: 0, opened: 0, sold: 0 }]);
    expect((await home()).picks.map((good) => [good.name, good.shop.slug, good.buyers])).toEqual([["土鸡蛋 30 枚", at.slug, undefined]]);

    // (asked for again, it's there; a third good of one shop on one day isn't)
    expect((await call<TopPut>("POST", at.top, { session: SESSION.leader, body: { offerId: at.offer.offer.id, itemId: at.item("土鸡蛋"), days: [today] } })).data.got).toEqual([today]);
    expect((await call<TopPut>("POST", at.top, { session: SESSION.leader, body: { offerId: at.offer.offer.id, itemId: at.item("黄小米"), days: [today] } })).status).toBe(200);
    expect(await call<ApiError>("POST", at.top, { session: SESSION.leader, body: { offerId: at.offer.offer.id, itemId: at.item("五常"), days: [today] } })).toEqual({ status: 409, data: { error: "full" } });
    expect((await call<TopPut>("POST", at.top, { session: SESSION.leader, body: { offerId: at.offer.offer.id, itemId: at.item("五常"), days: [today, day(1)] } })).data).toMatchObject({ got: [day(1)], full: [today] });
    expect((await call<TopPage>("GET", at.top, { session: SESSION.leader })).data.days[0]).toEqual({ day: today, spot: null, left: SPOTS - EACH_SHOP, mine: EACH_SHOP });

    const off = await call<TopPage>("POST", `${at.top}/off`, { session: SESSION.leader, body: { offerId: at.offer.offer.id, name: "土鸡蛋 30 枚", days: [today, day(1)] } });
    expect(off.data.up.map((one) => one.name).sort()).toEqual(["五常大米 10kg", "黄小米 2lb"].sort());
    expect((await home()).picks.map((good) => good.name)).toEqual(["黄小米 2lb"]);
  });

  it("is for whoever may change what the shop sells, and for goods with a picture that can be had", async () => {
    const at = await shop();
    const ask = (body: Record<string, unknown>, session: string = SESSION.leader) => call<ApiError>("POST", at.top, { session, body: { offerId: at.offer.offer.id, itemId: at.item("五常"), days: [today], ...body } });
    expect((await call("GET", at.top)).status).toBe(401);
    expect((await call("GET", at.top, { session: SESSION.visitor })).status).toBe(403);
    expect((await ask({}, SESSION.visitor)).status).toBe(403);
    expect((await ask({ itemId: at.item("手切羊肉片") })).data.error).toBe("item");
    expect((await ask({ days: ["2020-01-01"] })).data.error).toBe("bad");
    expect((await ask({ offerId: "nope" })).data.error).toBe("bad");
    // sold out, it steps aside; back, it's there again
    expect((await ask({})).status).toBe(200);
    await env.DB.prepare("UPDATE items SET stock = 0 WHERE id = ?").bind(at.item("五常")).run();
    expect((await home()).picks).toEqual([]);
    await env.DB.prepare("UPDATE items SET stock = NULL WHERE id = ?").bind(at.item("五常")).run();
    expect((await home()).picks).toHaveLength(1);
    // closed, or taken off home, nothing of it is there, and its page says why
    await call("POST", `/my/offers/${at.offer.offer.id}`, { session: SESSION.leader, body: { do: "close" } });
    await env.DB.prepare("UPDATE shops SET listed = 0 WHERE slug = ?").bind(at.slug).run();
    expect((await home()).picks).toEqual([]);
    expect((await call<TopPage>("GET", at.top, { session: SESSION.leader })).data).toMatchObject({ why: "unlisted", goods: [] });
  });

  it("a shop on its days off (休息几天): what it sells any day waits until it's back, and takes no place for those days", async () => {
    const at = await shop();
    // (its own goods, ordered any day, with no times to book)
    await env.DB.prepare("UPDATE offers SET kind = 'store', slots = '', closes_at = 4102473600000 WHERE id = ?").bind(at.offer.offer.id).run();
    expect((await call("POST", `/my/shops/${at.slug}/away`, { session: SESSION.leader, body: { from: day(1), until: day(2), say: "" } })).status).toBe(200);
    const page = (await call<TopPage>("GET", at.top, { session: SESSION.leader })).data;
    expect(page.days.slice(0, 4).map((one) => one.away ?? false)).toEqual([false, true, true, false]);
    expect(page.goods.every((good) => good.rests)).toBe(true);
    const ask = (days: string[]) => call<TopPut>("POST", at.top, { session: SESSION.leader, body: { offerId: at.offer.offer.id, itemId: at.item("五常"), days } });
    expect((await ask([today, day(1), day(3)])).data).toMatchObject({ got: [today, day(3)], full: [day(1)] });
    expect((await ask([day(1), day(2)])).status).toBe(409);
    const days = (from: string, until: string) => env.DB.prepare("UPDATE shops SET away_from = ?, away_until = ? WHERE slug = ?").bind(from, until, at.slug).run();
    expect((await home()).picks).toHaveLength(1);
    await days(day(-1), today);
    expect((await home()).picks).toEqual([]);
    await days(day(-2), day(-1));
    expect((await home()).picks).toHaveLength(1);
    // a group buy goes by its own times: it stands there all the same
    await env.DB.prepare("UPDATE offers SET kind = 'group' WHERE id = ?").bind(at.offer.offer.id).run();
    await days(today, day(1));
    expect((await home()).picks).toHaveLength(1);
    expect((await ask([day(1)])).data.got).toEqual([day(1)]);
  });

  it("an example shop isn't there: its page is made up, says so, and takes nothing", async () => {
    const at = await shop();
    await env.DB.prepare("UPDATE shops SET demo = 1 WHERE slug = ?").bind(at.slug).run();
    for (const place of ["home", "near"] as const) {
      const path = `${at.top}${place === "near" ? "?at=near" : ""}`;
      // (whoever looks round its back office sees the same)
      for (const session of [SESSION.leader, `tuan-look--${at.slug}`.padEnd(20, "-")]) {
        const { status, data } = await call<TopPage>("GET", path, { session });
        expect([status, data.why, data.sample, data.place, data.goods.length]).toEqual([200, null, true, place, 4]);
        expect(data.days.every((one) => one.spot === "free" && one.left > 0)).toBe(true);
        expect(data.up.map((one) => one.days.some((its) => its.day === today))).toEqual([true, false]);
        expect(data.up.every((one) => one.seen > one.opened && one.opened > one.sold && one.sold > 0)).toBe(true);
      }
      expect(await call<ApiError>("POST", path, { session: SESSION.leader, body: { offerId: at.offer.offer.id, itemId: at.item("五常"), days: [today] } })).toEqual({ status: 409, data: { error: "demo" } });
    }
    expect(await home()).toEqual({ best: [], picks: [] });
    expect((await env.DB.prepare("SELECT (SELECT COUNT(*) FROM promos WHERE offer_id = ?1) + (SELECT COUNT(*) FROM near_promos WHERE offer_id = ?1) AS n").bind(at.offer.offer.id).first())!.n).toBe(0);
  });

  it("a full day keeps three places for members, three a month each", async () => {
    const at = await shop("小安的厨房");
    const members = await shop("小唐的厨房", ["member@example.com"], SESSION.member);
    const others = await shop("别家");
    const busy = [1, 2, 3, 4].map(day);
    await env.DB.batch(busy.flatMap((d) => Array.from({ length: SPOTS - KEPT_SPOTS }, (_, i) => env.DB.prepare("INSERT INTO promos (day, shop_id, offer_id, name, kind, account, at) SELECT ?, shop_id, id, ?, 'free', 'x', 1 FROM offers WHERE id = ?").bind(d, `别的 ${i}`, others.offer.offer.id))));
    const mine = await call<ApiError>("POST", at.top, { session: SESSION.leader, body: { offerId: at.offer.offer.id, itemId: at.item("五常"), days: busy } });
    expect([mine.status, mine.data.error]).toEqual([409, "full"]);
    const page = (await call<TopPage>("GET", members.top, { session: SESSION.member })).data;
    expect([page.member, page.memberLeft, page.days[1].spot, page.days[0].spot]).toEqual([true, MEMBER_DAYS, "member", "free"]);
    const theirs = await call<TopPut>("POST", members.top, { session: SESSION.member, body: { offerId: members.offer.offer.id, itemId: members.item("五常"), days: busy } });
    // (three in a calendar month, so the fourth only when the month turns among these days)
    const months = new Map<string, number>();
    const may = busy.filter((d) => { const n = (months.get(d.slice(0, 7)) ?? 0) + 1; months.set(d.slice(0, 7), n); return n <= MEMBER_DAYS; });
    expect(theirs.data.got).toEqual(may);
    expect(theirs.data.page.up[0].days.every((one) => one.kind === "member")).toBe(true);
  });

  it("the numbers: seen, opened, and the orders that came of it", async () => {
    const at = await shop();
    await call("POST", at.top, { session: SESSION.leader, body: { offerId: at.offer.offer.id, itemId: at.item("五常"), days: [today] } });
    const seen = (kind: string, session: string) => env.DB.prepare("INSERT INTO events (at, kind, page, shop, offer, item, device, session, lang, source) VALUES (?, ?, 'home', ?, ?, ?, 'd', ?, 'zh', 'home')").bind(Date.now(), kind, at.slug, at.offer.offer.id, at.item("五常"), session);
    await env.DB.batch([seen("topsee", "a"), seen("topsee", "a"), seen("topsee", "b"), seen("topopen", "b")]);
    expect((await buy(at, "604-555-0170", "五常", { top: [at.item("五常"), at.item("黄小米")] })).status).toBe(201);
    expect((await buy(at, "604-555-0171")).status).toBe(201);
    const [one] = (await call<TopPage>("GET", at.top, { session: SESSION.leader })).data.up;
    expect([one.seen, one.opened, one.sold]).toEqual([2, 1, 1]);
  });

  it("what's older than any page shows goes, and a deleted account leaves its name on nothing", async () => {
    const at = await shop();
    await call("POST", at.top, { session: SESSION.leader, body: { offerId: at.offer.offer.id, itemId: at.item("五常"), days: [today] } });
    expect((await buy(at, "604-555-0172", "五常", { top: [at.item("五常")] })).status).toBe(201);
    await env.DB.prepare("INSERT INTO promos (day, shop_id, offer_id, name, kind, account, at) SELECT ?, shop_id, id, '旧的', 'free', 'x', 1 FROM offers WHERE id = ?").bind(day(-61), at.offer.offer.id).run();
    const kept = async () => (await env.DB.prepare("SELECT (SELECT COUNT(*) FROM promos WHERE offer_id = ?1) AS up, (SELECT COUNT(*) FROM promo_sales WHERE offer_id = ?1) AS sold, (SELECT MAX(account) FROM promos WHERE offer_id = ?1) AS who").bind(at.offer.offer.id).first())!;
    await expireTop(env.DB, Date.now());
    expect(await kept()).toMatchObject({ up: 1, sold: 1 });
    await forgetAccount(env.DB, (ACCOUNTS[SESSION.leader] as { id: string }).id);
    expect(await kept()).toMatchObject({ up: 1, who: "" });
    await expireTop(env.DB, Date.now() + 61 * DAY);
    expect(await kept()).toMatchObject({ up: 0, sold: 0 });
  });
});

describe("卖得最好", () => {
  it("is by how many different people bought it lately, and not the shop's own people, one twice, or an order called off", async () => {
    await env.DB.prepare("UPDATE orders SET created_at = 1").run();
    const at = await shop("云朵烘焙");
    const other = await shop("菲沙小农场");
    for (const phone of ["604-555-0151", "604-555-0152", "604-555-0153"]) expect((await buy(at, phone, "土鸡蛋")).status).toBe(201);
    for (const phone of ["604-555-0151", "604-555-0152", "604-555-0154", "604-555-0155"]) expect((await buy(other, phone)).status).toBe(201);
    // the same person twice, and the shop's own: neither makes a third
    for (const phone of ["604-555-0161", "604-555-0161", "604-555-0162"]) expect((await buy(at, phone, "黄小米")).status).toBe(201);
    expect((await buy(at, "604-555-0163", "黄小米", {}, SESSION.leader)).status).toBe(201);
    // one of the four at the farm is called off
    const last = await buy(other, "604-555-0156");
    await env.DB.prepare("UPDATE orders SET status = 'cancelled' WHERE code = ?").bind(last.data.order.code).run();

    await countBest(env.DB, Date.now());
    const { best } = await home();
    expect(best.map((good) => [good.name, good.shop.name, good.buyers])).toEqual([["五常大米 10kg", "菲沙小农场", 4], ["土鸡蛋 30 枚", "云朵烘焙", 3]]);

    // a best seller that's promoted too stands once
    await call("POST", at.top, { session: SESSION.leader, body: { offerId: at.offer.offer.id, itemId: at.item("土鸡蛋"), days: [today] } });
    expect((await home()).picks).toEqual([]);
    // each hour it's counted again only if there's been an order since
    const counted = async () => (await env.DB.prepare("SELECT at FROM top_best").first<{ at: number }>())!.at;
    const first = await counted();
    await countBest(env.DB, Date.now() + 1000, true);
    expect(await counted()).toBe(first);
    await env.DB.prepare("UPDATE top_best SET at = 1").run();
    expect((await buy(at, "604-555-0157", "土鸡蛋")).status).toBe(201);
    await countBest(env.DB, Date.now() + 1000, true);
    expect(await counted()).toBeGreaterThan(first);
    // (as many each: the one bought last stands first)
    expect((await home()).best.map((good) => [good.name, good.buyers])).toEqual([["土鸡蛋 30 枚", 4], ["五常大米 10kg", 4]]);
    // a month later nobody bought it lately
    await countBest(env.DB, Date.now() + 31 * DAY);
    expect((await home()).best).toEqual([]);
  });
});
