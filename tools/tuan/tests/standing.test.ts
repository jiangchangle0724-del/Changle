// 一样的只算一次 (2027-01-01): home, its list of goods and the sitemap are the same for everybody, so they're put together once and
// stand until something at a shop changes, or for two minutes (src/server/standing.ts). Made-up shops only.
import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import type { GoodsPage, HomePage, Made } from "../src/api";
import { makeCode } from "../src/engine/ids";
import { photoKey } from "../src/server/photos";
import { ensureSchema } from "../src/server/schema";
import { anew, expireStanding, stands, STANDS_MS } from "../src/server/standing";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { offerDoc } from "./sample";

const DAY = 86_400_000;
let nth = 0;
const call = (path: string, { session, body, from = `198.51.117.${++nth % 250}` }: { session?: string; body?: unknown; from?: string } = {}) =>
  worker.fetch(new Request(`https://changle.ca/tuan${path}`, {
    method: body ? "POST" : "GET",
    headers: { "cf-connecting-ip": from, origin: "https://changle.ca", ...(body ? { "content-type": "application/json" } : {}), ...(session ? { authorization: `Bearer ${session}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  }), env as unknown as Env);
const made = async <T>(path: string, body: unknown, session: string = SESSION.leader): Promise<T> => {
  const res = await call(`/api${path}`, { body, session });
  expect(res.ok, `${path} ${res.status} ${await res.clone().text()}`).toBe(true);
  return res.json();
};
const home = async () => (await (await call("/api/home")).json()) as HomePage;
const row = (name: string) => env.DB.prepare("SELECT rev, at, body FROM standing WHERE name = ?").bind(name).first<{ rev: string; at: number; body: string }>();

/** A shop with a store of its own goods. */
async function shop(names: string[]): Promise<{ slug: string; store: string }> {
  const slug = `stand-${makeCode(Math.random, 6, true)}`;
  await made("/admin/shops", { slug, name: `小店 ${slug}`, contact: "微信 stand-test", pay: "现金", members: ["leader@example.com"] }, SESSION.owner);
  const store = (await made<Made>(`/my/shops/${slug}/store`, {})).id;
  await made(`/my/offers/${store}/doc`, { ...offerDoc(Date.now() + DAY), items: names.map((name) => ({ name, price: 1200, unit: "each" })), open: true });
  return { slug, store };
}
beforeAll(() => ensureSchema(env.DB));

describe("what's the same for everybody", () => {
  it("is home put together once, by this moment's clock for each who opens it, and again the moment anything at a shop changes", async () => {
    const { slug, store } = await shop(["水饺", "扣肉"]);
    const first = await home();
    expect(first.all?.goods.map((good) => good.name).sort()).toEqual(["扣肉", "水饺"]);
    const kept = (await row("home"))!;
    await new Promise((on) => setTimeout(on, 5));
    const again = await home();
    expect(await row("home")).toEqual(kept);
    expect(again.now).toBeGreaterThan(first.now);
    expect({ ...again, now: 0 }).toEqual({ ...first, now: 0 });
    // (the page itself has the same in it, and so has 商家)
    for (const page of ["/", "/shops"]) expect(await (await call(page)).text()).toContain(slug);
    expect(await row("home")).toEqual(kept);

    // another price, as its merchant saves it; then another shop
    await made(`/my/offers/${store}/doc`, { ...offerDoc(Date.now() + DAY), items: [{ name: "水饺", price: 1500, unit: "each" }], open: true });
    expect((await home()).all?.goods.map((good) => [good.name, good.price])).toEqual([["水饺", 1500]]);
    const next = await shop(["可颂"]);
    expect((await home()).shops.map((one) => one.slug)).toEqual(expect.arrayContaining([slug, next.slug]));
  });

  it("is the list of goods too, each page that starts where the one before it ends; nothing else is kept", async () => {
    await shop(Array.from({ length: 30 }, (_, n) => `点心 ${n}`));
    const page = async (query: string) => (await (await call(`/api/goods${query}`)).json()) as GoodsPage;
    const one = await page("");
    const two = await page(`?from=${one.next}`);
    expect(one.goods.length + two.goods.length).toBeGreaterThan(30);
    expect(await page(`?from=${one.next}`)).toEqual(two);
    expect((await page("?from=7")).goods).toHaveLength(24);
    await page("?method=pickup");
    const { results } = await env.DB.prepare("SELECT name FROM standing ORDER BY name").all<{ name: string }>();
    expect(results.map((one) => one.name)).toEqual(["goods  0", `goods  ${one.next}`, "home"]);
  });

  it("is the sitemap", async () => {
    const before = await (await call("/sitemap.xml")).text();
    const kept = await row("sitemap");
    expect(await (await call("/sitemap.xml")).text()).toBe(before);
    expect(await row("sitemap")).toEqual(kept);
    const { slug } = await shop(["麻花"]);
    expect(before).not.toContain(slug);
    expect(await (await call("/sitemap.xml")).text()).toContain(slug);
  });

  it("grows old: one of all those who ask then puts it together, the others have the last one; another release's is nobody's", async () => {
    const now = Date.now();
    let worked = 0;
    const work = async () => ({ n: ++worked, at: await new Promise<number>((on) => setTimeout(() => on(1), 30)) });
    const ask = (at: number, build = "a") => stands(env.DB, "test", at, build, work);
    expect((await ask(now)).n).toBe(1);
    expect((await ask(now + STANDS_MS - 1)).n).toBe(1);
    const old = now + STANDS_MS;
    const all = await Promise.all(Array.from({ length: 12 }, () => ask(old)));
    expect(all.map((one) => one.n).sort()).toEqual([...Array<number>(11).fill(1), 2]);
    expect((await ask(old)).n).toBe(2);
    await anew(env.DB, "test");
    expect((await ask(old)).n).toBe(3);
    expect((await ask(old, "b")).n).toBe(4);
    // (whoever began and never finished is waited for a few seconds)
    await env.DB.prepare("UPDATE standing SET at = 0, busy = ?1 WHERE name = 'test'").bind(old).run();
    expect((await ask(old + 1000, "b")).n).toBe(4);
    expect((await ask(old + 6000, "b")).n).toBe(5);
    await expireStanding(env.DB, old + 2 * DAY);
    expect(await row("test")).toBeNull();
  });
});

describe("what's put together for whoever asks", () => {
  it("is so many a minute for one network: home by a day, an area or a way, its list so narrowed, the search; home itself isn't", async () => {
    const [from, other] = ["198.51.118.7", "198.51.118.8"];
    const codes: number[] = [];
    for (const path of ["/api/home?method=pickup", "/api/goods?method=pickup", "/api/search?q=a"]) for (let i = 0; i < 45; i++) codes.push((await call(path, { from })).status);
    expect(codes.slice(0, 120).every((code) => code === 200)).toBe(true);
    expect(codes.slice(120)).toEqual(Array(15).fill(429));
    expect((await call("/api/home", { from })).status).toBe(200);
    expect((await call("/api/search?q=a", { from: other })).status).toBe(200);
  });
});

it("a picture is one picture, whatever is written after its address", async () => {
  const id = "ab".repeat(16);
  await env.PHOTOS.put(photoKey(id, false), new Uint8Array([0xff, 0xd8, 0xff, 1]), { metadata: { type: "image/jpeg" } });
  const see = async (after: string) => {
    const ctx = createExecutionContext();
    const res = await worker.fetch(new Request(`https://changle.ca/tuan/img/${id}${after}`, { headers: { "cf-connecting-ip": "198.51.118.9" } }), env as unknown as Env, ctx);
    const bytes = new Uint8Array(await res.arrayBuffer());
    await waitOnExecutionContext(ctx);
    return [res.status, bytes.length];
  };
  expect(await see("")).toEqual([200, 4]);
  // (out of the store: what's given from here on is the copy at the edge)
  await env.PHOTOS.delete(photoKey(id, false));
  expect(await see("?1")).toEqual([200, 4]);
  expect(await see("?a=b&c=d")).toEqual([200, 4]);
});
