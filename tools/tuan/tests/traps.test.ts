// The site's traps as this tool minds them (site/worker/trapsTool.ts): a network that's shut out looks around, and does no
// more without a sign-in; and the box nobody sees on the form for a shop. The rooms server is a stand-in (tests/rooms).
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import { ACCOUNT_HEADER, TAIL_HEADER, type ApiError, type HomePage, type Made, type OfferPage, type OrderPage } from "../src/api";
import { DECLARATION } from "../src/engine/apply";
import { makeCode } from "../src/engine/ids";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { offerDoc } from "./sample";

const OUT = "203.0.113.77";
const HOME = "198.18.5.5";
const traps = async (...shut: string[]) => (await env.ROOMS.fetch(`https://rooms.test/test/traps?${shut.map((net) => `shut=${net}`).join("&")}`)).json() as Promise<{ trap: string; net: string; ua: string }[]>;
async function call<T>(from: string, path: string, o: { body?: unknown; headers?: Record<string, string>; door?: false } = {}): Promise<{ status: number; data: T }> {
  const waiting: Promise<unknown>[] = [];
  const ctx = { waitUntil: (p: Promise<unknown>) => void waiting.push(p), passThroughOnException: () => {} } as unknown as ExecutionContext;
  const res = await worker.fetch(
    new Request(`https://changle.ca/tuan/api${path}`, { method: o.body ? "POST" : "GET", headers: { "cf-connecting-ip": from, ...(o.body ? { "content-type": "application/json", origin: "https://changle.ca" } : {}), ...o.headers }, body: o.body ? JSON.stringify(o.body) : undefined }),
    (o.door === false ? { ...env, TRAPS: undefined } : env) as never,
    ctx,
  );
  await Promise.all(waiting);
  return { status: res.status, data: (await res.json()) as T };
}
const said = ({ status, data }: { status: number; data: unknown }) => (status < 400 ? "ok" : `${status} ${(data as ApiError).error}`);
const as = (session: string) => ({ authorization: `Bearer ${session}` });

describe("a network the site has shut out", () => {
  let [slug, offer] = ["", ""];
  let order: (from: string, headers?: Record<string, string>, door?: false) => Promise<{ status: number; data: OrderPage }>;
  beforeAll(async () => {
    await caches.default.delete("https://rooms.changle.ca/__shut/v1");
    await traps(OUT);
    slug = `traps-${makeCode(Math.random, 6, true)}`;
    expect(said(await call(HOME, "/admin/shops", { headers: as(SESSION.owner), body: { slug, name: "门外（测试）", contact: "微信 traps-test", pay: "现金", members: ["leader@example.com"] } }))).toBe("ok");
    offer = (await call<Made>(HOME, `/my/shops/${slug}/offers`, { headers: as(SESSION.leader), body: offerDoc(Date.now() + 86_400_000) })).data.id;
    const page = (await call<OfferPage>(HOME, `/offers/${offer}`)).data;
    order = (from, headers, door) => call<OrderPage>(from, `/offers/${offer}/orders`, { headers, door, body: { key: makeCode(Math.random, 24), name: "王小明", phone: "604-555-0171", how: "pickup", pickupId: page.points[0].id, lines: [{ itemId: page.items[0].id, qty: 1000 }], note: "" } });
  });

  it("looks around as anyone, and neither orders nor opens an order", async () => {
    expect((await call<HomePage>(OUT, "/home")).status).toBe(200);
    expect(said(await call(OUT, `/offers/${offer}`))).toBe("ok");
    expect(said(await call(OUT, "/foryou", { body: {} }))).not.toBe("429 limit");
    expect(said(await order(OUT))).toBe("429 limit");
    const { code } = (await order(HOME)).data.order;
    expect(said(await call(OUT, `/orders/${code}`, { headers: { [TAIL_HEADER]: "0171" } }))).toBe("429 limit");
    expect(said(await call(OUT, "/orders/mine", { body: { orders: [{ code, tail: "0171" }] } }))).toBe("429 limit");
    expect(said(await call(HOME, `/orders/${code}`, { headers: { [TAIL_HEADER]: "0171" } }))).toBe("ok");
  });

  it("goes on as before where somebody is signed in, as a shop's or as a buyer", async () => {
    expect(said(await order(OUT, { [ACCOUNT_HEADER]: SESSION.visitor }))).toBe("ok");
    expect(said(await order(OUT, { [ACCOUNT_HEADER]: SESSION.nobody }))).toBe("429 limit");
    expect(said(await call(OUT, `/my/shops/${slug}`, { headers: as(SESSION.leader), body: { changed: ["tagline"], tagline: "照常" } }))).toBe("ok");
    expect(said(await call(OUT, `/my/shops/${slug}/orders`, { headers: as(SESSION.leader) }))).toBe("ok");
  });

  it("is let in where there's no list to ask", async () => {
    expect(said(await order(OUT, {}, false))).toBe("ok");
  });
});

describe("the box nobody sees, on the form for a shop", () => {
  it("filled in, nothing is asked for and it's told; empty, the asking goes", async () => {
    await traps();
    const slug = `traps-${makeCode(Math.random, 6, true)}`;
    const asking = { slug, name: "机器人的店（测试）", kind: "bakery", about: "", contact: "微信 traps-2", pay: "现金", permit: "", note: "", declared: DECLARATION };
    const send = (more: object) => call<Made>(HOME, "/my/apply", { headers: { ...as(SESSION.asker5), "user-agent": "HeadlessChrome/140" }, body: { ...asking, ...more } });
    expect(said(await send({ subject: "Best SEO offers" }))).toBe("400 again");
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM shops WHERE slug = ?").bind(slug).first("n")).toBe(0);
    expect(await traps()).toEqual([expect.objectContaining({ trap: "shop", net: HOME, ua: "HeadlessChrome/140", weight: 1 })]);
    expect((await send({ subject: "" })).status).toBe(201);
    expect(await traps()).toEqual([]);
  });
});
