// 帮人开店 (T122): a shop the site's owner gets ready for somebody, who takes it by its link: the rules
// (src/engine/give.ts), then the Worker with a local D1. Made-up people and shops.
import { env } from "cloudflare:workers";
import { describe, expect, it, vi } from "vitest";
import type { ApiError, Made, MyHome, MyOfferDoc, MyShopPage, OfferPage, ShopGoods, ShopPage, TakePage } from "../src/api";
import { DECLARATION, PLACE_DECLARATION } from "../src/engine/apply";
import { GIVE_DAYS, giveLink, readGive, takenNotice, yoursNotice, type Give } from "../src/engine/give";
import { GIVE_RE } from "../src/engine/ids";
import { merchantRoute } from "../src/engine/routes";
import type { Notice } from "../src/server/mail";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { offerDoc } from "./sample";

const DAY = 86_400_000;

describe("what a shop for somebody starts from", () => {
  it("is a name and what it sells", () => {
    expect(readGive({ name: "  阿明\n台球 ", kind: "play" })).toEqual({ name: "阿明 台球", kind: "play" });
    expect(readGive({ name: " ", kind: "play" })).toBe("name");
    expect(readGive({ name: "阿明台球", kind: "bank" })).toBe("bad");
    expect(readGive(["阿明台球"])).toBe("bad");
  });
  it("has a link that is its page with a key, and a page of the merchant's to take it on", () => {
    const key = "k7m2pqk7m2pqk7m2pqk7m2pq";
    expect(giveLink("old-street-pool", key)).toBe(`/tuan/s/old-street-pool?take=${key}`);
    expect(merchantRoute(["my", "take", key])).toBe("take");
    expect(merchantRoute(["my", "take", "short"])).toBeNull();
    expect(merchantRoute(["my", "take", key.toUpperCase()])).toBeNull();
  });
  it("says it in both languages by mail, to each of them", () => {
    const taken = takenNotice("阿明台球", "ming@example.com");
    expect(taken.subject).toBe("温村好物 「阿明台球」收下了 · Shop handed over");
    expect(taken.text).toContain("ming@example.com 收下了");
    expect(taken.text).toContain("ming@example.com took it");
    expect(yoursNotice("阿明台球").text).toMatch(/「阿明台球」开门了[^]*Your shop "阿明台球" is open/);
  });
});

interface Sent {
  session?: string;
  body?: unknown;
}
async function call<T>(path: string, { session, body }: Sent = {}) {
  const headers = new Headers({ "cf-connecting-ip": "198.51.114.7" });
  if (session) headers.set("authorization", `Bearer ${session}`);
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method: body === undefined ? "GET" : "POST", headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const data = (await res.json()) as T;
  return { status: res.status, data, said: res.status < 400 ? "ok" : `${res.status} ${(data as ApiError).error}` };
}
const owner = SESSION.owner;
const home = async (session: string) => (await call<MyHome>("/my", { session })).data;
/** One got ready, with its link's key as the site's owner sees it. */
async function ready(name: string, kind = "kitchen") {
  const made = await call<Made>("/admin/gives", { session: owner, body: { name, kind } });
  expect(made.said).toBe("ok");
  const slug = made.data.id;
  return { slug, give: (await home(owner)).shops.find((shop) => shop.slug === slug)!.give! };
}
const pageOf = async (path: string) => {
  const res = await worker.fetch(new Request(`https://changle.ca${path}`, { headers: { "cf-connecting-ip": "198.51.114.7" } }), env);
  return { status: res.status, robots: res.headers.get("x-robots-tag"), html: await res.text() };
};
const mails = async () => (await env.ROOMS.fetch("https://rooms.test/test/mails")).json() as Promise<Notice[]>;
/** …as whoever takes it leaves its words. */
const words = (slug: string, more: Record<string, unknown> = {}) => ({ slug, name: "小雨家的厨房", kind: "kitchen", about: "", contact: "", pay: "", permit: "", tagline: "", pays: { ways: ["etransfer"], email: "rain@example.com", cardFee: 0 }, permits: [], declared: DECLARATION, ...more });

describe("a shop got ready for somebody", () => {
  it("is the site's owner's to make, and nobody else's to see", async () => {
    expect((await call("/admin/gives", { body: { name: "小雨家的厨房", kind: "kitchen" } })).said).toBe("401 signin");
    expect((await call("/admin/gives", { session: SESSION.visitor, body: { name: "小雨家的厨房", kind: "kitchen" } })).said).toBe("403 forbidden");
    expect((await call("/admin/gives", { session: owner, body: { name: "", kind: "kitchen" } })).said).toBe("400 name");
    const { slug, give } = await ready("Rainy Kitchen");
    expect(slug).toBe("rainy-kitchen");
    expect(give.key).toMatch(GIVE_RE);
    expect(give.seenAt).toBeNull();
    expect(give.until - Date.now()).toBeGreaterThan((GIVE_DAYS - 1) * DAY);
    // another by the same name: its address and a few letters
    expect((await ready("Rainy Kitchen")).slug).toMatch(/^rainy-kitchen-[2-9a-hjkmnp-z]{4}$/);
    expect((await call(`/shops/${slug}`)).said).toBe("404 notfound");
    expect((await pageOf(`/tuan/s/${slug}`)).status).toBe(404);
    expect((await call<{ shops: { slug: string }[] }>("/home")).data.shops.map((shop) => shop.slug)).not.toContain(slug);
    expect((await home(SESSION.visitor)).shops).toEqual([]);
  });

  it("is filled as any shop is, and shows itself to whoever has its link, as buyers will see it", async () => {
    const { slug, give } = await ready("小雨家的厨房");
    // the owner puts goods on its shelf and says how it's paid
    const store = (await call<Made>(`/my/shops/${slug}/store`, { session: owner, body: {} })).data.id;
    expect((await call<MyOfferDoc>(`/my/offers/${store}/doc`, { session: owner, body: { ...offerDoc(Date.now() + DAY), title: "小雨家的厨房", open: true } })).said).toBe("ok");
    const mine = (await call<MyShopPage>(`/my/shops/${slug}`, { session: owner })).data;
    expect((await call(`/my/shops/${slug}`, { session: owner, body: { ...mine.shop, tagline: "周末家常菜" } })).said).toBe("ok");
    // its page, to whoever has the key; not for another shop's, nor a made-up one
    const seen = await call<ShopPage>(`/shops/${slug}?take=${give.key}`);
    expect(seen.said).toBe("ok");
    expect(seen.data.shop).toMatchObject({ name: "小雨家的厨房", tagline: "周末家常菜" });
    expect(seen.data.store?.goods.length).toBeGreaterThan(3);
    expect(seen.data.waiting).toBe(true);
    expect((await call<ShopGoods>(`/shops/${slug}/goods?q=${encodeURIComponent("五常")}&take=${give.key}`)).data.goods.map((good) => good.name)).toEqual(["五常大米 10kg"]);
    expect((await call(`/shops/${slug}/goods?q=x`)).said).toBe("404 notfound");
    expect((await call(`/shops/${slug}?take=${"2".repeat(24)}`)).said).toBe("404 notfound");
    expect((await call(`/shops/${(await ready("别家的店")).slug}?take=${give.key}`)).said).toBe("404 notfound");
    // …which says a phone opened it; the page asked for alone, as a chat making the link's card does, doesn't
    expect((await home(owner)).shops.find((shop) => shop.slug === slug)!.give!.seenAt).toBeGreaterThan(Date.now() - 60_000);
    const other = await ready("还没打开的店");
    const card = await pageOf(giveLink(other.slug, other.give.key));
    expect([card.status, card.robots]).toEqual([200, "noindex, nofollow"]);
    expect(card.html).toContain("<title>还没打开的店 · 温村好物 Van Finds</title>");
    expect(card.html).toContain("给你开好的店");
    // (nor does the site's owner looking at it)
    expect((await call(`/shops/${other.slug}?take=${other.give.key}&own`)).said).toBe("ok");
    expect((await home(owner)).shops.find((shop) => shop.slug === other.slug)!.give!.seenAt).toBeNull();
    expect((await call<MyShopPage>(`/my/shops/${other.slug}`, { session: owner })).data.give).toEqual(other.give);
    // its goods can't be ordered yet
    expect((await call<OfferPage>(`/offers/${store}`)).said).toBe("404 notfound");
  });

  it("is theirs with one yes: open, run by their account, their declaration kept; the owner hears, and they have a mail to find it by", async () => {
    await mails();
    const { slug, give } = await ready("小雨家的厨房");
    const at = `/my/take/${give.key}`;
    expect((await call(at)).said).toBe("401 signin");
    // (whoever made it can't: it's for somebody else)
    expect((await call(at, { session: owner })).said).toBe("403 forbidden");
    expect((await call<TakePage>(at, { session: SESSION.helper })).data.shop).toMatchObject({ slug, name: "小雨家的厨房", kind: "kitchen" });
    // the same rules as any shop's: the declaration ticked, an address of its own
    expect((await call(at, { session: SESSION.helper, body: words("rain-kitchen", { declared: "" }) })).said).toBe("400 declare");
    expect((await call(at, { session: SESSION.helper, body: words("rainy-kitchen") })).said).toBe("409 taken");
    expect((await home(SESSION.helper)).shops).toEqual([]);

    const took = await call<Made>(at, { session: SESSION.helper, body: words("rain-kitchen", { reach: { wechat: "rain-test", phone: "", email: "" } }) });
    expect([took.status, took.data.id]).toEqual([201, "rain-kitchen"]);
    const [shop] = (await home(SESSION.helper)).shops;
    expect(shop).toMatchObject({ slug: "rain-kitchen", status: "live", role: "full", tells: { pay: true, reach: true } });
    expect([shop.application, shop.give]).toEqual([undefined, undefined]);
    expect((await call<ShopPage>("/shops/rain-kitchen")).data.shop.name).toBe("小雨家的厨房");
    const kept = await env.DB.prepare("SELECT a.email, a.declared, a.state FROM applications a JOIN shops s ON s.id = a.shop_id WHERE s.slug = 'rain-kitchen'").first();
    expect(kept).toEqual({ email: "helper@example.com", declared: DECLARATION, state: "accepted" });
    const sent = await mails();
    expect(sent.map((mail) => [mail.to, mail.link])).toEqual([["helper@example.com", "https://changle.ca/tuan/my"], ["owner@example.com", "https://changle.ca/tuan/my/owner"]]);

    // the link again: theirs already, to them; taken, to anybody else; and its page is the shop's
    expect((await call<Made>(at, { session: SESSION.helper })).data).toEqual({ id: "rain-kitchen" });
    expect((await call(at, { session: SESSION.helper2 })).said).toBe("409 given");
    expect((await call(at, { session: SESSION.helper2, body: words("another-kitchen") })).said).toBe("409 given");
    expect((await home(owner)).shops.find((one) => one.slug === "rain-kitchen")!.give).toBeUndefined();
    expect((await call(`/admin/gives/rain-kitchen`, { session: owner, body: {} })).said).toBe("404 notfound");
  });

  it("goes to one of two who say yes at once", async () => {
    const { give } = await ready("抢着要的店");
    const at = `/my/take/${give.key}`;
    const both = await Promise.all([SESSION.asker1, SESSION.asker2].map((session, n) => call<Made>(at, { session, body: words(`both-want-${n}`) })));
    expect(both.map((one) => one.said).sort()).toEqual(["409 given", "ok"]);
    const counts = await Promise.all([SESSION.asker1, SESSION.asker2].map(async (session) => (await home(session)).shops.length));
    expect(counts.sort()).toEqual([0, 1]);
  });

  it("has a link that runs out, and a new one that puts the last out of use", async () => {
    const { slug, give } = await ready("慢慢来的店", "play");
    vi.useFakeTimers({ now: give.until + 1, toFake: ["Date"] });
    try {
      expect((await call(`/shops/${slug}?take=${give.key}`)).said).toBe("409 over");
      expect((await call(`/my/take/${give.key}`, { session: SESSION.visitor })).said).toBe("409 over");
      expect((await call(`/my/take/${give.key}`, { session: SESSION.visitor, body: words("slow-pool", { kind: "play", declared: PLACE_DECLARATION }) })).said).toBe("409 over");
      expect((await call(`/admin/gives/${slug}`, { session: SESSION.visitor, body: {} })).said).toBe("403 forbidden");
      const again = await call<Give>(`/admin/gives/${slug}`, { session: owner, body: {} });
      expect(again.data.key).not.toBe(give.key);
      expect((await call(`/shops/${slug}?take=${give.key}`)).said).toBe("404 notfound");
      expect((await call<ShopPage>(`/shops/${slug}?take=${again.data.key}`)).said).toBe("ok");
      expect((await call<Made>(`/my/take/${again.data.key}`, { session: SESSION.visitor, body: words("slow-pool", { kind: "play", declared: PLACE_DECLARATION }) })).said).toBe("ok");
    } finally {
      vi.useRealTimers();
    }
  });
});
