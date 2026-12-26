// 下单先登录 (Steve, 2026-12-22): with the owner's switch on, an order needs a changle.ca account and is found again from
// any phone signed in to it; with it off, or with no word from the rooms server, anyone orders as before. The Worker with
// a local D1; the rooms server is the stand-in (tests/rooms/worker.ts). Made-up people only.
import { createExecutionContext } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ACCOUNT_HEADER, TAIL_HEADER, type AccountOrders, type ApiError, type Made, type OfferPage, type OrderPage } from "../src/api";
import { ACCOUNTS, SESSION } from "./accounts";
import { offerDoc } from "./sample";

const DAY = 86_400_000;
const rooms = (path: string) => env.ROOMS.fetch(`https://rooms.changle.ca${path}`);
/** The Worker as it is just after it starts: it asks the rooms server how the door stands afresh. */
async function fresh(): Promise<{ fetch(req: Request, env: Env): Promise<Response> }> {
  vi.resetModules();
  return (await import("../src/server/worker")).default as never;
}
let worker: Awaited<ReturnType<typeof fresh>>;
let nth = 0;
async function call<T>(method: string, path: string, { session, account, tail, body }: { session?: string; account?: string; tail?: string; body?: unknown } = {}): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = { "cf-connecting-ip": `198.51.103.${1 + (nth++ % 250)}` };
  if (session) headers.authorization = `Bearer ${session}`;
  if (account) headers[ACCOUNT_HEADER] = account;
  if (tail) headers[TAIL_HEADER] = tail;
  if (body !== undefined) headers["content-type"] = "application/json";
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const key = () => crypto.randomUUID().replaceAll("-", "").slice(0, 24);

/** A shop with a group buy open for a day. */
async function groupBuy(demo = false): Promise<OfferPage> {
  const slug = `acct-${crypto.randomUUID().slice(0, 6)}`;
  expect((await call("POST", "/admin/shops", { session: SESSION.owner, body: { slug, demo, name: "小安的厨房", contact: "微信 test", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] } })).status).toBe(200);
  const made = await call<Made>("POST", `/my/shops/${slug}/offers`, { session: SESSION.leader, body: offerDoc(Date.now() + DAY) });
  expect(made.status).toBe(201);
  return (await call<OfferPage>("GET", `/offers/${made.data.id}`)).data;
}
const send = <T = OrderPage>(offer: OfferPage, phone: string, account?: string) =>
  call<T>("POST", `/offers/${offer.offer.id}/orders`, { account, body: { key: key(), name: "小安", phone, how: "pickup", pickupId: offer.points[0].id, lines: [{ itemId: offer.items[0].id, qty: 1000 }] } });

afterEach(async () => {
  await rooms("/test/doors");
});

describe("下单先登录", () => {
  it("asks for a sign-in while the owner's switch is on, and a stale one isn't one", async () => {
    await rooms("/test/doors?order=1");
    worker = await fresh();
    const offer = await groupBuy();
    expect(await send<ApiError>(offer, "604-555-0141")).toEqual({ status: 401, data: { error: "signin" } });
    expect(await send<ApiError>(offer, "604-555-0141", SESSION.nobody)).toEqual({ status: 401, data: { error: "signin" } });
    const got = await send(offer, "604-555-0141", SESSION.visitor);
    expect(got.status).toBe(201);
    // the shop hears of the buyer as before, and nothing of the account
    const sheet = await call<Record<string, unknown>>("GET", `/my/offers/${offer.offer.id}`, { session: SESSION.leader });
    expect(JSON.stringify(sheet.data)).toContain("小安");
    const who = ACCOUNTS[SESSION.visitor] as { id: string; email: string };
    expect([who.id, who.email].filter((word) => JSON.stringify(sheet.data).includes(word))).toEqual([]);
  });

  it("an example shop asks nobody: anyone may see how an order goes there", async () => {
    await rooms("/test/doors?order=1");
    worker = await fresh();
    const offer = await groupBuy(true);
    expect((await send(offer, "604-555-0149")).status).toBe(201);
    expect((await send(offer, "604-555-0149", SESSION.nobody)).status).toBe(201);
  });

  it("lets anyone order with the switch off, and when the rooms server doesn't say", async () => {
    worker = await fresh();
    const offer = await groupBuy();
    expect((await send(offer, "604-555-0142")).status).toBe(201);
    expect((await send(offer, "604-555-0143", SESSION.nobody)).status, "a stale sign-in doesn't stop an order").toBe(201);
    await rooms("/test/doors?down");
    worker = await fresh();
    expect((await send(offer, "604-555-0144")).status).toBe(201);
    await rooms("/test/doors?order=1");
    worker = await fresh();
    expect((await send(offer, "604-555-0145", SESSION.down)).status, "nor does a rooms server that can't say whose it is").toBe(201);
  });

  it("an account's orders are found from another phone, and the ones a phone had before it signed in join them", async () => {
    worker = await fresh();
    const offer = await groupBuy();
    const before = (await send(offer, "604-555-0146")).data.order;
    const after = (await send(offer, "604-555-0147", SESSION.helper)).data.order;
    const orders = (account: string | undefined, mine: { code: string; tail: string }[] = []) => call<AccountOrders>("POST", "/orders/account", { account, body: { orders: mine } });
    expect((await orders(undefined)).status).toBe(401);
    expect((await orders(SESSION.nobody)).status).toBe(401);
    const other = (await orders(SESSION.helper)).data.orders;
    expect(other).toEqual([{ code: after.code, tail: "0147", offerId: offer.offer.id, title: offer.offer.title, shop: "小安的厨房", at: after.createdAt }]);
    // (a wrong last four claims nothing)
    expect((await orders(SESSION.helper, [{ code: before.code, tail: "9999" }])).data.orders.map((one) => one.code)).toEqual([after.code]);
    expect((await orders(SESSION.helper, [{ code: before.code, tail: "0146" }])).data.orders.map((one) => one.code).sort()).toEqual([before.code, after.code].sort());
    // what's one account's never becomes another's
    expect((await orders(SESSION.helper2, [{ code: after.code, tail: "0147" }])).data.orders).toEqual([]);
    expect((await orders(SESSION.helper)).data.orders).toHaveLength(2);

    // the account deleted at changle.ca: its orders stay with the shop, and are nobody's account's
    const { Internal } = (await import("../src/server/worker")) as unknown as { Internal: new (ctx: unknown, env: Env) => { accountGone(account: unknown): Promise<{ orders: number }> } };
    const door = new Internal(createExecutionContext(), env);
    expect(await door.accountGone((ACCOUNTS[SESSION.helper] as { id: string }).id)).toEqual({ orders: 2 });
    expect(await door.accountGone({ id: "x" })).toEqual({ orders: 0 });
    expect((await orders(SESSION.helper)).data.orders).toEqual([]);
    expect((await call<OrderPage>("GET", `/orders/${after.code}`, { tail: "0147" })).status).toBe(200);
    // …nor do they become anybody else's, whoever has the code and the digits
    expect((await orders(SESSION.helper2, [{ code: after.code, tail: "0147" }])).data.orders).toEqual([]);
    expect((await call<OrderPage>("GET", `/orders/${after.code}`, { tail: "0147", account: SESSION.helper2 })).data).toMatchObject({ hidden: "other", order: { name: "小**" } });
  });
});

describe("你的单，只认你的账号 (T174)", () => {
  const PHONE = "604-555-0171";
  const tail = "0171";
  /** An order brought to somebody's door, with something on every line of it that's theirs alone. */
  const mine = async (offer: OfferPage, account?: string) => {
    const rule = offer.rules.find((one) => one.kind === "area")!;
    const got = await call<OrderPage>("POST", `/offers/${offer.offer.id}/orders`, {
      account,
      body: { key: key(), name: "王小美", wechat: "xiaomei_w", phone: PHONE, how: "delivery", ruleId: rule.id, address: "1234 Kingsway, Vancouver", note: "门禁 0420", lines: [{ itemId: offer.items[0].id, qty: 10_000 }] },
    });
    expect(got.status, JSON.stringify(got.data)).toBe(201);
    return got.data.order.code;
  };
  const see = (code: string, account?: string) => call<OrderPage>("GET", `/orders/${code}`, { tail, account });
  /** Everything a request about it can say, looked through for whose it is. */
  // (the note whole: "0420" alone turns up in a time of day by itself, 1798298104203, about once in a thousand runs)
  const theirs = (said: unknown) => ["王小美", "xiaomei_w", "Kingsway", "门禁 0420", "你好，我姓王"].filter((word) => JSON.stringify(said).includes(word));

  it("the account it was placed from sees all of it; its code and four digits, where it stands", async () => {
    worker = await fresh();
    const offer = await groupBuy();
    const code = await mine(offer, SESSION.visitor);
    const own = await see(code, SESSION.visitor);
    expect(own.data).toMatchObject({ mayChange: true, order: { name: "王小美", wechat: "xiaomei_w", address: "1234 Kingsway, Vancouver", note: "门禁 0420" }, talk: { open: true } });
    expect(own.data.hidden).toBeUndefined();

    // a friend, one of the shop's people (signed in as themselves, or as nobody), a sign-in that ran out, a rooms server that can't say
    for (const [account, hidden] of [[undefined, "out"], [SESSION.nobody, "out"], [SESSION.helper, "other"], [SESSION.leader, "other"], [SESSION.down, "busy"]] as const) {
      const { status, data } = await see(code, account);
      expect(status).toBe(200);
      expect(theirs(data), String(account)).toEqual([]);
      expect(data).toMatchObject({ hidden, mayChange: false, mayIssue: false, mayReview: false, issue: null, review: null, order: { code, name: "王**", tail, wechat: "", address: "", note: "" } });
      expect(data).not.toHaveProperty("talk");
      expect(data).not.toHaveProperty("party");
      // what they came to see is there: what's in it, what it comes to, where it is
      expect(data.order.lines).toEqual(own.data.order.lines);
      expect(data.order).toMatchObject({ status: "new", goods: own.data.order.goods, fee: own.data.order.fee });
      expect(data.rule?.id).toBe(own.data.rule?.id);
    }
    // (and the digits are still asked for, wrong ones still answered as a code that never was)
    expect((await call("GET", `/orders/${code}`, { tail: "9999", account: SESSION.visitor })).status).toBe(404);
  });

  it("is changed, called off, written on and reviewed by that account alone", async () => {
    worker = await fresh();
    const offer = await groupBuy();
    const code = await mine(offer, SESSION.visitor);
    const as = (account?: string) => (method: string, path: string, body?: unknown) => call<Record<string, unknown>>(method, `/orders/${code}${path}`, { tail, account, body });
    expect((await as(SESSION.visitor)("POST", "/talk", { words: "你好，我姓王" })).status).toBe(201);

    const rule = offer.rules.find((one) => one.kind === "area")!;
    const asks: [string, string, unknown?][] = [
      ["POST", "", { key: key(), name: "别人", phone: PHONE, how: "delivery", ruleId: rule.id, address: "1 Other St, Vancouver", lines: [{ itemId: offer.items[0].id, qty: 10_000 }] }],
      ["POST", "/cancel", {}],
      ["GET", "/talk"],
      ["POST", "/talk", { words: "我不要了" }],
      ["POST", "/review", { stars: 5, words: "好吃", photos: [] }],
      ["POST", "/answers", { question: "abc", words: "好吃" }],
      ["POST", "/issue", { kind: "short", words: "少了", photos: [] }],
      ["POST", "/received", {}],
      ["GET", `/pictures/${"a".repeat(32)}`],
      ["GET", `/issue/photos/${"a".repeat(32)}`],
      ["POST", "/promo", { do: "on" }],
    ];
    for (const [account, status, error] of [[undefined, 401, "signin"], [SESSION.nobody, 401, "signin"], [SESSION.leader, 403, "forbidden"]] as const)
      for (const [method, path, sent] of asks) {
        const said = await as(account)(method, path, sent);
        expect([path, said.status, said.data.error]).toEqual([path, status, error]);
      }
    expect((await as(SESSION.down)("POST", "/cancel", {})).data, "whose it is can't be told: later, then").toEqual({ error: "down" });
    expect((await see(code, SESSION.visitor)).data).toMatchObject({ mayChange: true, order: { status: "new", name: "王小美", address: "1234 Kingsway, Vancouver" } });
    expect(theirs((await as(SESSION.visitor)("GET", "/talk")).data)).toEqual(["你好，我姓王"]);

    // whoever comes for it may say they're there, and hears no more by it
    const pickup = (await send(offer, PHONE, SESSION.visitor)).data.order.code;
    const here = await call<OrderPage>("POST", `/orders/${pickup}/here`, { tail, body: { note: "帮小安来取" } });
    expect(here.data).toMatchObject({ hidden: "out", order: { name: "小**" } });
    expect(here.data.order.here).not.toBeNull();

    // the account itself does as ever
    expect((await as(SESSION.visitor)("POST", "/cancel", {})).data).toMatchObject({ order: { status: "cancelled", name: "王小美" } });
  });

  it("one placed with nobody signed in is opened by its code and digits as before, and by whoever's phone took it along", async () => {
    worker = await fresh();
    const offer = await groupBuy();
    const code = await mine(offer);
    expect((await see(code)).data).toMatchObject({ mayChange: true, order: { name: "王小美", address: "1234 Kingsway, Vancouver" } });
    // (it follows the account of a phone that held it; its code and digits still open it, since anybody could have done that)
    expect((await call("POST", "/orders/account", { account: SESSION.helper, body: { orders: [{ code, tail }] } })).status).toBe(200);
    const { data } = await see(code);
    expect(data.hidden).toBeUndefined();
    expect(data.order.name).toBe("王小美");
  });
});
