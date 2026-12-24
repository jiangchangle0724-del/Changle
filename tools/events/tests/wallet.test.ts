import { createExecutionContext, env } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";
import { ensureSchema } from "../src/schema";
import { vanParts } from "../src/time";
import { asKept, wallet, WALLET_MAX, type Kept } from "../src/wallet";
import worker, { Internal } from "../src/worker";

// 收藏跟着账号 (src/wallet.ts): what someone signed in keeps, from any phone. The rooms server is the stand-in (tests/rooms).
const VISITOR = "test-session-visitor-00000";
const FRIEND = "test-session-friend-000000";
const day = (n: number) => vanParts(Date.now() + n * 86_400_000).date;
const one = (id: string, n = 1, more: Partial<Kept> = {}): Kept => ({ id, d: day(n), e: day(n), w: "19:30", t: `Show ${id}`, v: "Orpheum", u: "https://example.org/show", ...more });
const tell = async (token: string | null, body: unknown) => {
  const res = await worker.fetch(new Request("https://changle.ca/go/api/saved", { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) }) as Request<unknown, IncomingRequestCfProperties>, env);
  return { status: res.status, body: (await res.json()) as { list?: Kept[]; error?: string } };
};
beforeEach(async () => {
  await ensureSchema(env.DB);
  await env.DB.prepare("DELETE FROM saved").run();
});

describe("收藏跟着账号", () => {
  it("only for someone signed in", async () => {
    expect(await tell(null, { add: [one("a")] })).toEqual({ status: 401, body: { error: "signin" } });
    expect((await tell("test-session-nobody-000000", { add: [] })).status).toBe(401);
    expect((await tell(VISITOR, null)).status).toBe(400);
  });

  it("what one phone keeps, the next one has; what's taken out is out; nobody else sees it", async () => {
    expect((await tell(VISITOR, { add: [one("b", 3), one("a", 1)] })).body.list!.map((k) => k.id)).toEqual(["a", "b"]);
    expect((await tell(VISITOR, {})).body.list).toEqual([one("a", 1), one("b", 3)]);
    expect((await tell(FRIEND, {})).body.list).toEqual([]);
    expect((await tell(FRIEND, { remove: ["a"] })).body.list).toEqual([]);
    expect((await tell(VISITOR, { remove: ["a"], add: [one("b", 4)] })).body.list).toEqual([one("b", 4)]);
  });

  it("goes with its account, and nobody else's does", async () => {
    await tell(VISITOR, { add: [one("a"), one("b")] });
    await tell(FRIEND, { add: [one("a")] });
    const door = new Internal(createExecutionContext(), env);
    expect(await door.accountGone("uvisit01")).toEqual({ saved: 2 });
    expect(await door.accountGone(null)).toEqual({ saved: 0 });
    expect((await tell(VISITOR, {})).body.list).toEqual([]);
    expect((await tell(FRIEND, {})).body.list).toHaveLength(1);
  });

  it("a past one isn't given back, and goes a month after its last day", async () => {
    await tell(VISITOR, { add: [one("long", -3, { e: day(2) }), one("over", -2), one("old", -40)] });
    expect((await tell(VISITOR, {})).body.list!.map((k) => k.id)).toEqual(["long"]);
    expect((await env.DB.prepare("SELECT id FROM saved ORDER BY id").all<{ id: string }>()).results.map((r) => r.id)).toEqual(["long", "over"]);
  });

  it("takes only what an event kept is, and so many", async () => {
    for (const bad of [null, 7, {}, { ...one("x"), id: "" }, { ...one("x"), id: "y".repeat(201) }, { ...one("x"), d: "soon" }]) expect(asKept(bad)).toBeNull();
    expect(asKept({ ...one("x"), u: "javascript:alert(1)", e: "1999-01-01", more: 1 })).toEqual({ ...one("x"), u: "" });
    const now = Date.now();
    const ask = (body: Record<string, unknown>, at: number) => wallet(new Request("https://changle.ca/go/api/saved", { headers: { authorization: `Bearer ${VISITOR}` } }), env, body, at);
    for (let n = 0; n < 4; n++) await ask({ add: Array.from({ length: 100 }, (_, i) => one(`e${n}-${String(i).padStart(3, "0")}`)) }, now + n);
    const kept = ((await ask({}, now + 9)).body as { list: Kept[] }).list;
    expect(kept).toHaveLength(WALLET_MAX);
    expect(kept.some((k) => k.id.startsWith("e0-")), "the latest kept stay").toBe(false);
  });
});
