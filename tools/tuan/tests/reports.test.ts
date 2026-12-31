// 告诉温村好物 (T201), the Worker with a local D1: a buyer tells the site of a shop, of a good of it, or of an order nobody answers;
// the site's owner alone reads it, stops the shop or puts it back, and is done with it. Made-up shops and people.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { type Made, type OfferPage, type OrderPage, type ReportsPage, TAIL_HEADER } from "../src/api";
import { reportNotice } from "../src/engine/notice";
import { readReport } from "../src/engine/reports";
import { expireReports } from "../src/server/reports";
import { ensureSchema } from "../src/server/schema";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { offerDoc } from "./sample";

const DAY = 86_400_000;
let nth = 0;
beforeEach(async () => {
  await ensureSchema(env.DB);
  await env.DB.prepare("DELETE FROM reports").run();
});
async function call<T>(method: string, path: string, { session, body, tail, from = `198.51.129.${1 + (++nth % 250)}` }: { session?: string; body?: unknown; tail?: string; from?: string } = {}): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = { "cf-connecting-ip": from, ...(session ? { authorization: `Bearer ${session}` } : {}), ...(tail ? { [TAIL_HEADER]: tail } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }) };
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const why = ({ status, data }: { status: number; data: unknown }) => (status < 400 ? "ok" : `${status} ${(data as { error: string }).error}`);
const seen = async () => (await call<ReportsPage>("GET", "/owner/reports", { session: SESSION.owner })).data.reports;
async function shop() {
  const slug = `told-${crypto.randomUUID().slice(0, 6)}`;
  expect((await call("POST", "/admin/shops", { session: SESSION.owner, body: { slug, name: "示例小馆", kind: "kitchen", contact: "微信 test", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] } })).status).toBeLessThan(300);
  const { data } = await call<Made>("POST", `/my/shops/${slug}/offers`, { session: SESSION.leader, body: offerDoc(Date.now() + DAY) });
  const { items, points } = (await call<OfferPage>("GET", `/offers/${data.id}`)).data;
  return { slug, id: data.id, items, points };
}

describe("telling the site that something's wrong with a shop", () => {
  it("what's taken: one of the reasons, and for another one, what it is", () => {
    expect(readReport({ why: "fake", words: "  冒充\n\n\n\n别人  ", reach: " 604 555 0100 " })).toEqual({ why: "fake", words: "冒充\n\n别人", reach: "604 555 0100" });
    expect(readReport({ why: "scam" })).toEqual({ why: "scam", words: "", reach: "" });
    expect(readReport({ why: "other", words: " " })).toBeNull();
    expect(readReport({ why: "whatever", words: "x" })).toBeNull();
    expect(reportNotice("示例小馆", "photos", "五常大米 10kg").text).toContain("有人反映「示例小馆」的「五常大米 10kg」：照片或文字是别人的。");
  });

  it("of a shop, of a good of it, and of an order: only the site's owner reads them, and is done with one at a time", async () => {
    const at = await shop();
    expect(why(await call("POST", `/shops/${at.slug}/report`, { body: { why: "fake", words: "同一个人开了三家", reach: "微信 abc" } }))).toBe("ok");
    expect(why(await call("POST", `/shops/${at.slug}/report`, { body: { why: "photos", good: `${at.id}.${at.items[0].id}` } }))).toBe("ok");
    // (a good that isn't this shop's is left out of it)
    const other = await shop();
    expect(why(await call("POST", `/shops/${other.slug}/report`, { body: { why: "unsafe", good: `${at.id}.${at.items[0].id}` } }))).toBe("ok");
    const placed = await call<OrderPage>("POST", `/offers/${at.id}/orders`, { body: { key: crypto.randomUUID().replaceAll("-", "").slice(0, 24), name: "王小美", phone: "604 555 7788", how: "pickup", pickupId: at.points[0].id, note: "", lines: [{ itemId: at.items[0].id, qty: 1000, price: at.items[0].price, multi: "" }] } });
    const { code } = placed.data.order;
    expect(why(await call("POST", `/orders/${code}/report`, { tail: "0000", body: { why: "silent" } }))).toBe("404 notfound");
    expect(why(await call("POST", `/orders/${code}/report`, { tail: "7788", body: { why: "silent", words: "三天没人回" } }))).toBe("ok");
    const all = await seen();
    expect(all.map((one) => [one.shop.slug, one.good, one.order, one.why, one.words, one.reach, one.same])).toEqual([
      [at.slug, "", code, "silent", "三天没人回", "", 3],
      [other.slug, "", "", "unsafe", "", "", 1],
      [at.slug, at.items[0].name, "", "photos", "", "", 3],
      [at.slug, "", "", "fake", "同一个人开了三家", "微信 abc", 3],
    ]);
    for (const session of [undefined, SESSION.leader, SESSION.visitor]) expect((await call("GET", "/owner/reports", { session })).status).toBeGreaterThanOrEqual(401);
    const left = (await call<ReportsPage>("POST", `/owner/reports/${all[0].id}`, { session: SESSION.owner, body: { do: "close" } })).data.reports;
    expect(left).toHaveLength(3);
    expect(left.find((one) => one.shop.slug === at.slug)!.same).toBe(2);
    expect(why(await call("POST", `/owner/reports/${all[1].id}`, { session: SESSION.leader, body: { do: "close" } }))).toBe("403 forbidden");
    expect(why(await call("POST", `/owner/reports/${all[1].id}`, { session: SESSION.owner, body: { do: "whatever" } }))).toBe("400 bad");
  });

  it("its shop stopped: nobody can order there till it's put back", async () => {
    const at = await shop();
    expect(why(await call("POST", `/shops/${at.slug}/report`, { body: { why: "scam" } }))).toBe("ok");
    const [{ id, shop: before }] = await seen();
    expect(before.live).toBe(true);
    const stopped = (await call<ReportsPage>("POST", `/owner/reports/${id}`, { session: SESSION.owner, body: { do: "stop" } })).data.reports;
    expect(stopped[0].shop.live).toBe(false);
    expect((await call<OfferPage>("GET", `/offers/${at.id}`)).data.offer.state).toBe("paused");
    expect(why(await call("POST", `/owner/reports/${id}`, { session: SESSION.owner, body: { do: "stop" } }))).toBe("404 notfound");
    expect((await call<ReportsPage>("POST", `/owner/reports/${id}`, { session: SESSION.owner, body: { do: "open" } })).data.reports[0].shop.live).toBe(true);
    expect((await call<OfferPage>("GET", `/offers/${at.id}`)).data.offer.state).toBe("open");
  });

  it("not of an example or a shop still asking; so many a day from one network; gone after half a year", async () => {
    const at = await shop();
    await env.DB.prepare("UPDATE shops SET demo = 1 WHERE slug = ?").bind(at.slug).run();
    expect(why(await call("POST", `/shops/${at.slug}/report`, { body: { why: "fake" } }))).toBe("409 demo");
    await env.DB.prepare("UPDATE shops SET demo = 0, status = 'pending' WHERE slug = ?").bind(at.slug).run();
    expect(why(await call("POST", `/shops/${at.slug}/report`, { body: { why: "fake" } }))).toBe("404 notfound");
    expect(why(await call("POST", "/shops/nobody-here/report", { body: { why: "fake" } }))).toBe("404 notfound");
    await env.DB.prepare("UPDATE shops SET status = 'live' WHERE slug = ?").bind(at.slug).run();
    const from = "198.51.130.9";
    const got = await Promise.all(Array.from({ length: 9 }, () => call("POST", `/shops/${at.slug}/report`, { from, body: { why: "fake" } })));
    expect(got.filter((one) => one.status === 201)).toHaveLength(6);
    expect(why(got.find((one) => one.status !== 201)!)).toBe("429 limit");
    expect(await seen()).toHaveLength(6);
    await expireReports(env.DB, Date.now() + 184 * DAY);
    expect(await seen()).toHaveLength(0);
  });
});
