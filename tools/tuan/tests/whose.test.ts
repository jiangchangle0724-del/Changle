// 店认人，不认邮箱 (src/server/whose.ts): a shop stays its people's when they move to another email, and whoever signs up
// with the one they left finds nothing of theirs. Made-up shops and accounts only.
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DECLARATION } from "../src/engine/apply";
import type { ApiError, HelpersPage, Made, MyHome } from "../src/api";
import { wasEmail } from "../src/engine/helpers";
import { makeCode } from "../src/engine/ids";
import { membersOf } from "../src/server/store";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";

async function call<T>(path: string, session: string, body?: unknown): Promise<{ status: number; data: T }> {
  const headers = { "cf-connecting-ip": "198.18.3.3", authorization: `Bearer ${session}`, ...(body ? { "content-type": "application/json", origin: "https://changle.ca" } : {}) };
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method: body ? "POST" : "GET", headers, body: body ? JSON.stringify(body) : undefined }), env as never);
  return { status: res.status, data: (await res.json()) as T };
}
const said = ({ status, data }: { status: number; data: unknown }) => (status < 400 ? "ok" : `${status} ${(data as ApiError).error}`);
const shops = async (session: string) => (await call<MyHome>("/my", session)).data.shops.map((shop) => shop.slug);
/** (each account is looked at again after five minutes, so time goes on from one test to the next) */
let clock = Date.now();
const later = () => vi.setSystemTime((clock += 6 * 60_000));
async function shopOf(members: string[]): Promise<string> {
  const slug = `whose-${makeCode(Math.random, 6, true)}`;
  expect(said(await call("/admin/shops", SESSION.owner, { slug, name: "谁的店（测试）", contact: "微信 whose-test", pay: "e-Transfer: pay@example.com", members }))).toBe("ok");
  return slug;
}
const rows = async (slug: string) => (await env.DB.prepare("SELECT email, uid, role FROM shop_members WHERE shop_id = (SELECT id FROM shops WHERE slug = ?) ORDER BY email").bind(slug).all<{ email: string; uid: string; role: string }>()).results;
const LEFT = "was moving@example.com umoving1";

describe("a shop's people, by their account", () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ["Date"], now: clock }));
  afterEach(async () => {
    vi.useRealTimers();
    await env.DB.batch([env.DB.prepare("DELETE FROM shop_members WHERE shop_id IN (SELECT id FROM shops WHERE slug LIKE 'whose-%')"), env.DB.prepare("DELETE FROM applications WHERE shop_id IN (SELECT id FROM shops WHERE slug LIKE 'whose-%')"), env.DB.prepare("DELETE FROM push_subs WHERE endpoint LIKE 'https://push.test/whose%'")]);
  });

  it("who moved to another email has the shop still, and who has the old one hasn't", async () => {
    later();
    const slug = await shopOf(["moving@example.com"]);
    expect(await shops(SESSION.moving)).toEqual([slug]);
    expect(await rows(slug)).toEqual([{ email: "moving@example.com", uid: "umoving1", role: "full" }]);
    expect(await shops(SESSION.moved)).toEqual([slug]);
    expect(said(await call(`/my/shops/${slug}`, SESSION.moved))).toBe("ok");
    expect(await shops(SESSION.nextOne)).toEqual([]);
    expect(said(await call(`/my/shops/${slug}`, SESSION.nextOne))).toBe("403 forbidden");
    expect(said(await call(`/my/shops/${slug}/orders`, SESSION.nextOne))).toBe("403 forbidden");
    expect(await rows(slug)).toEqual([{ email: "moved@example.com", uid: "umoving1", role: "full" }]);
  });

  it("nor when they're there first: it's put aside, nobody is written to, and it's its owner's again when they're back", async () => {
    later();
    const slug = await shopOf(["moving@example.com"]);
    await call("/my", SESSION.moving);
    const phone = (ref: string, n: number) => env.DB.prepare("INSERT INTO push_subs (kind, ref, endpoint, p256dh, auth, lang, created_at) VALUES ('merchant', ?, ?, 'k', 'a', 'zh', 1)").bind(ref, `https://push.test/whose-${n}`).run();
    await phone("moving@example.com", 1);
    expect(await shops(SESSION.nextOne)).toEqual([]);
    expect(said(await call(`/my/shops/${slug}`, SESSION.nextOne, { do: "x" }))).toBe("403 forbidden");
    expect(await rows(slug)).toEqual([{ email: LEFT, uid: "umoving1", role: "full" }]);
    const id = (await env.DB.prepare("SELECT id FROM shops WHERE slug = ?").bind(slug).first<string>("id"))!;
    expect([await membersOf(env.DB, id, 5), await membersOf(env.DB, id, 5, true)]).toEqual([[], []]);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM push_subs WHERE endpoint LIKE 'https://push.test/whose%'").first<number>("n"))).toBe(0);
    expect(await shops(SESSION.moved)).toEqual([slug]);
    expect(await rows(slug)).toEqual([{ email: "moved@example.com", uid: "umoving1", role: "full" }]);
  });

  it("their phones come along; a helper's row does too, and one with both emails there keeps the one that may do more", async () => {
    later();
    const [run, helped] = [await shopOf(["moving@example.com", "moved@example.com"]), await shopOf(["leader@example.com"])];
    const lead = (body: unknown) => call<HelpersPage>(`/my/shops/${helped}/helpers`, SESSION.leader, body);
    expect(said(await lead({ do: "add", email: "moving@example.com", rights: ["handle", "talk"] }))).toBe("ok");
    expect(new Set(await shops(SESSION.moving))).toEqual(new Set([run, helped]));
    await env.DB.prepare("UPDATE shop_members SET role = 'helper' WHERE email = 'moved@example.com'").run();
    await env.DB.prepare("INSERT INTO push_subs (kind, ref, endpoint, p256dh, auth, lang, created_at) VALUES ('merchant', 'moving@example.com', 'https://push.test/whose-2', 'k', 'a', 'zh', 1)").run();
    expect(new Set(await shops(SESSION.moved))).toEqual(new Set([run, helped]));
    expect(await rows(run)).toEqual([{ email: "moved@example.com", uid: "umoving1", role: "full" }]);
    expect((await call<HelpersPage>(`/my/shops/${helped}/helpers`, SESSION.leader)).data.helpers).toEqual([{ email: "moved@example.com", addedAt: expect.any(Number), rights: ["handle", "talk"] }]);
    expect(await env.DB.prepare("SELECT ref FROM push_subs WHERE endpoint = 'https://push.test/whose-2'").first("ref")).toBe("moved@example.com");
  });

  it("a helper put aside can be taken out by the shop, and a new one with that email added", async () => {
    later();
    const slug = await shopOf(["leader@example.com"]);
    const lead = (body: unknown) => call<HelpersPage>(`/my/shops/${slug}/helpers`, SESSION.leader, body);
    await lead({ do: "add", email: "moving@example.com" });
    expect(await shops(SESSION.moving)).toEqual([slug]);
    expect(await shops(SESSION.nextOne)).toEqual([]);
    const [there] = (await call<HelpersPage>(`/my/shops/${slug}/helpers`, SESSION.leader)).data.helpers;
    expect([there.email, wasEmail(there.email), wasEmail("moving@example.com")]).toEqual([LEFT, "moving@example.com", null]);
    expect(said(await lead({ do: "remove", email: "was somebody@example.com u1" }))).toBe("400 email");
    expect((await lead({ do: "remove", email: there.email })).data.helpers).toEqual([]);
    expect(said(await lead({ do: "add", email: "moving@example.com" }))).toBe("ok");
    expect(await shops(SESSION.nextOne)).toEqual([slug]);
    later();
    expect(await shops(SESSION.nextOne)).toEqual([slug]);
    expect(await shops(SESSION.moved)).toEqual([]);
  });

  it("an application still open is its asker's alone", async () => {
    later();
    const slug = `whose-${makeCode(Math.random, 6, true)}`;
    const asking = { slug, name: "小林的烘焙（测试）", kind: "bakery", about: "", contact: "微信 lin-test", pay: "e-Transfer: lin@example.com", permit: "", note: "先开着", declared: DECLARATION };
    expect((await call<Made>("/my/apply", SESSION.moving, asking)).status).toBe(201);
    expect((await call<MyHome>("/my", SESSION.nextOne)).data.shops).toEqual([]);
    // (its own asking, not a change to the other's)
    const other = `whose-${makeCode(Math.random, 6, true)}`;
    expect((await call<Made>("/my/apply", SESSION.nextOne, { ...asking, slug: other, name: "后来的人（测试）" })).status).toBe(201);
    const names = async (session: string) => (await call<MyHome>("/my", session)).data.shops.map((shop) => shop.name);
    expect(await names(SESSION.nextOne)).toEqual(["后来的人（测试）"]);
    expect(await names(SESSION.moved)).toEqual(["小林的烘焙（测试）"]);
    expect((await call<Made>("/my/apply", SESSION.moved, { ...asking, name: "小林的面包（测试）" })).status).toBe(200);
    expect(await names(SESSION.moved)).toEqual(["小林的面包（测试）"]);
  });

  it("costs one small question, and only once in a while", async () => {
    later();
    const slug = await shopOf(["moving@example.com"]);
    await call("/my", SESSION.moving);
    const asked: string[] = [];
    const seen = { ...env, DB: new Proxy(env.DB, { get: (db, name) => (name === "prepare" ? (sql: string) => (asked.push(sql), db.prepare(sql)) : (Reflect.get(db, name) as (...a: unknown[]) => unknown).bind(db)) }) };
    const open = () => worker.fetch(new Request(`https://changle.ca/tuan/api/my/shops/${slug}/helpers`, { headers: { authorization: `Bearer ${SESSION.moving}`, "cf-connecting-ip": "198.18.3.4" } }), seen as never);
    await open();
    expect(asked.filter((sql) => sql.includes("uid"))).toEqual([]);
    later();
    asked.length = 0;
    await open();
    expect(asked.filter((sql) => sql.includes("uid"))).toHaveLength(1);
  });
});
