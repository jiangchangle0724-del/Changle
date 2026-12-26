// 送礼物 (T158): an order for somebody else, by a link they unwrap and take, or with when and where said by its giver. The
// rules (src/engine/present.ts), then the Worker with a local D1. Made-up people only.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type { ApiError, DeskPage, Made, MinePage, MyOfferDoc, MyOfferPage, OfferPage, OrderPage, PresentPage, RunPage } from "../src/api";
import { deskFinds } from "../src/engine/desk";
import { makeCode, PRESENT_LENGTH, PRESENT_RE } from "../src/engine/ids";
import { ORDERS_PER_PHONE } from "../src/engine/order";
import { askedOf, cardIn, comesFor, giftTrouble, PRESENT_MS, PRESENTS_PER_PHONE, presentRef, presentState, presentUntil, readTo, toIn } from "../src/engine/present";
import { orderByCode } from "../src/server/store";
import { clearPresents, presentAt } from "../src/server/presents";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { triesAt } from "./holds";
import { offerDoc } from "./sample";

describe("a gift's rules", () => {
  it("read who it's for and the card, and take no links in either", () => {
    expect(readTo({ name: " 妈妈 ", words: "生日快乐！\n多吃点", wrap: "rose", phone: "604 555 0123" })).toEqual({ ok: true, to: { name: "妈妈", phone: "6045550123", words: "生日快乐！\n多吃点" }, wrap: "rose" });
    expect(readTo({ name: "Tom", wrap: "gold" })).toEqual({ ok: true, to: { name: "Tom", phone: "", words: "" }, wrap: "coral" });
    expect([readTo({ words: "hi" }), readTo(null), readTo({ name: "  " })].map((read) => !read.ok && read.error)).toEqual(["to", "to", "to"]);
    for (const words of ["去 https://x.test 领奖", "www.x.test", "加我 free-money.shop", "点 abc.com/1"]) expect(readTo({ name: "Tom", words }), words).toEqual({ ok: false, error: "cardlink" });
    for (const words of ["Merry X.mas... see you at 5.30", "爱你。妈妈", "No.1 mum, co. of three"]) expect(readTo({ name: "Tom", words }).ok, words).toBe(true);
    expect(readTo({ name: "Tom", phone: "12" })).toEqual({ ok: false, error: "tophone" });
  });

  it("say what's wrong as it's typed, the same as once it's sent", () => {
    const gift = { name: "妈妈", words: "生日快乐！", wrap: "rose", phone: "", ask: false, door: true } as const;
    for (const change of [{}, { name: "  " }, { words: "看 www.example.com" }, { name: "a.com" }, { phone: "12" }, { phone: "778-555-0123" }, { phone: "  " }, { name: "", words: "http://x.y", phone: "1" }]) {
      const sent = readTo({ ...gift, ...change });
      expect(giftTrouble({ ...gift, ...change }), JSON.stringify(change)).toBe(sent.ok ? null : sent.error);
    }
    // (whoever it's for gives their own number: what's left in the field isn't asked about)
    expect(giftTrouble({ ...gift, ask: true, phone: "12" })).toBeNull();
  });

  it("say a card that's one of the usual in its reader's language, and any other as it was written", () => {
    expect([cardIn("生日快乐！", "en"), cardIn("Happy birthday!", "zh"), cardIn("Happy birthday!", "en"), cardIn("生日快乐，妈妈", "en"), cardIn("", "zh")]).toEqual(["Happy birthday!", "生日快乐！", "Happy birthday!", "生日快乐，妈妈", ""]);
  });

  it("can be taken for two weeks, or until its group buy closes", () => {
    const at = 1_800_000_000_000;
    expect([presentUntil(at, null) - at, presentUntil(at, at + 5) - at, presentUntil(at, at + 2 * PRESENT_MS) - at]).toEqual([PRESENT_MS, 5, PRESENT_MS]);
    const times = { createdAt: at, openedAt: null, takenAt: null, backAt: null };
    expect([presentState(times, at + 9, at), presentState(times, at + 9, at + 9), presentState({ ...times, backAt: 1 }, at + 9, at), presentState({ ...times, takenAt: 1 }, at + 9, at + 99)]).toEqual(["wrapped", "lapsed", "back", "taken"]);
  });

  it("know whose door it is, and what each of the two asked for", () => {
    const order = { name: "小明", phone: "6045550100", note: "少糖" };
    const to = { name: "妈妈", phone: "", words: "", took: true, note: "放门口" };
    expect([comesFor(order), comesFor({ ...order, to }), comesFor({ ...order, to: { ...to, phone: "7785550123" } })]).toEqual([{ name: "小明", phone: "6045550100" }, { name: "妈妈", phone: "6045550100" }, { name: "妈妈", phone: "7785550123" }]);
    expect([askedOf(order), askedOf({ ...order, to }), askedOf({ note: "", to })]).toEqual(["少糖", "少糖 · 放门口", "放门口"]);
    expect([toIn(null), toIn("{"), toIn("{}"), toIn(JSON.stringify(to)), toIn('{"name":"Tom"}')]).toEqual([null, null, null, to, { name: "Tom", phone: "", words: "", took: false, note: "" }]);
  });
});

// ---------- the Worker ----------

let nth = 0;
let network = "";
beforeEach(() => {
  network = `198.51.122.${100 + ++nth}`;
});
interface Sent {
  session?: string;
  account?: string;
  tail?: string;
  key?: string;
}
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, { session, account, tail, key }: Sent = {}, bindings: typeof env = env): Promise<{ status: number; data: T }> {
  const headers = new Headers({ "cf-connecting-ip": network });
  if (session) headers.set("authorization", `Bearer ${session}`);
  if (account) headers.set("x-account", account);
  if (tail) headers.set("x-tail", tail);
  if (key) headers.set("x-key", key);
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), bindings);
  return { status: res.status, data: (await res.json()) as T };
}
const said = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);
const LEADER: Sent = { session: SESSION.leader };
const OWNER: Sent = { session: SESSION.owner };
const EVERY_HOUR = { days: [0, 1, 2, 3, 4, 5, 6], from: 0, to: 1440, length: 60, cap: 0, lead: 0, ahead: 3 };
const newKey = () => makeCode(() => Math.random(), 24);

/** A bakery's own goods: a cake, of which there are three, and bread; `slots`: the times buyers book. Its codes: 减五块 five dollars off, once a number. */
async function bakery(slots: unknown = null, more: Record<string, unknown> = {}) {
  const slug = `gift-${makeCode(() => Math.random(), 8, true)}`;
  expect(said(await call<Made>("POST", "/admin/shops", { slug, name: `送礼小店 ${slug.slice(5)}`, kind: "bakery", contact: "微信 bake", pay: "现金", listed: true, members: ["leader@example.com"], ...more }, OWNER))).toBe("ok");
  const { id } = (await call<Made>("POST", `/my/shops/${slug}/store`, {}, LEADER)).data;
  const doc = async () => (await call<MyOfferDoc>("GET", `/my/offers/${id}/doc`, undefined, LEADER)).data;
  const save = async (items: unknown[], open = true) => {
    const { offer, points, rules, revision } = await doc();
    return call<MyOfferDoc>("POST", `/my/offers/${id}/doc`, {
      ...offerDoc(Date.now()), ...(points.length ? { points, rules } : {}), title: offer.title, note: "", items, slots, revision, open,
      deals: [{ kind: "code", code: "CAKE5", off: 500, percent: 0, min: 1000, uses: 1, once: false, shown: false }],
    }, LEADER);
  };
  const made = await save([{ name: "栗子蛋糕", price: 4000, unit: "each", stock: 3000 }, { name: "吐司", price: 900, unit: "each" }]);
  expect(said(made), JSON.stringify(made.data)).toBe("ok");
  const [cake, bread] = made.data.items;
  const page = async () => (await call<OfferPage>("GET", `/offers/${id}`)).data;
  const lines = (qty = 1) => [{ itemId: cake.id, qty: qty * 1000 }];
  /** wrapped by 小明 (604-555-0100) for 妈妈; its key is the giver's phone's */
  const wrap = async (change: Record<string, unknown> = {}, key = newKey()) => ({ key, ...(await call<PresentPage>("POST", `/offers/${id}/presents`, { key, name: "王小明", phone: "604-555-0100", note: "少糖", lines: lines(), to: { name: "妈妈", words: "生日快乐！", wrap: "rose" }, door: true, ...change })) });
  const take = async (token: string, change: Record<string, unknown> = {}, bindings?: typeof env) =>
    call<PresentPage>("POST", `/presents/${token}`, { name: "李阿姨", phone: "778-555-0123", how: "pickup", pickupId: (await page()).points[0].id, note: "周六下午来", ...change }, {}, bindings);
  return { slug, id, cake: cake.id, bread: bread.id, doc, save, page, lines, wrap, take };
}

describe("a gift by its link", () => {
  it("is wrapped, looked into without what it cost, and taken: only then an order, its giver's", async () => {
    const at = await bakery();
    const { key, status, data } = await at.wrap();
    expect(status, JSON.stringify(data)).toBe(201);
    expect(data.token).toMatch(PRESENT_RE);
    expect(data).toMatchObject({ state: "wrapped", from: "王小明", to: "妈妈", words: "生日快乐！", wrap: "rose", goods: [{ name: "栗子蛋糕", qty: 1000 }], mine: { openedAt: null, takenAt: null, goods: 4000, order: null } });
    // sent again, it's the same one; another's key can't be used at another shop
    expect((await at.wrap({}, key)).data.token).toBe(data.token);
    // nothing's been ordered
    expect((await call<MyOfferPage>("GET", `/my/offers/${at.id}`, undefined, LEADER)).data.orders).toEqual([]);

    // whoever has the link: what's in it, how it may be had; no price anywhere, nor its giver's number
    const seen = await call<PresentPage>("GET", `/presents/${data.token}`);
    expect(seen.data).toMatchObject({ state: "wrapped", take: { slots: null } });
    expect(seen.data.take!.points.length).toBeGreaterThan(0);
    expect(seen.data.take!.rules.length).toBeGreaterThan(0);
    expect(seen.data.mine).toBeUndefined();
    const text = JSON.stringify(seen.data);
    for (const secret of ["4000", "price", "fee", "0100", "少糖", key]) expect(text, secret).not.toContain(secret);

    // unwrapped: noted once; its giver looking at it doesn't count
    await call("POST", `/presents/${data.token}/open`, {}, { key });
    expect((await call<PresentPage>("GET", `/presents/${data.token}`, undefined, { key })).data.mine!.openedAt).toBeNull();
    await call("POST", `/presents/${data.token}/open`, {});
    const opened = (await call<PresentPage>("GET", `/presents/${data.token}`, undefined, { key })).data.mine!.openedAt;
    expect(opened).toBeGreaterThan(0);

    const taken = await at.take(data.token);
    expect(taken.status, JSON.stringify(taken.data)).toBe(201);
    expect(taken.data).toMatchObject({ state: "taken", ticket: { status: "new", how: "pickup", name: "李阿姨", picked: false } });
    expect(taken.data.take).toBeUndefined();
    expect(JSON.stringify(taken.data)).not.toContain("4000");
    const { code } = taken.data.ticket!;

    // an order now: 小明's to pay, for 李阿姨
    const order = (await orderByCode(env.DB, code))!;
    expect(order).toMatchObject({ name: "王小明", phone: "6045550100", note: "少糖", goods: 4000, to: { name: "李阿姨", phone: "7785550123", words: "生日快乐！", took: true, note: "周六下午来" } });
    // the giver's phone finds its order by its key, and the order says who it's for; not what they typed
    const mine = (await call<PresentPage>("GET", `/presents/${data.token}`, undefined, { key })).data;
    expect(mine).toMatchObject({ state: "taken", mine: { order: { code, tail: "0100" } } });
    expect(mine.ticket).toBeUndefined();
    const page = (await call<OrderPage>("GET", `/orders/${code}`, undefined, { tail: "0100" })).data;
    expect(page.order.to).toEqual({ name: "李阿姨", words: "生日快乐！", phone: "", took: true });
    expect(JSON.stringify(page)).not.toContain("0123");
    expect(JSON.stringify(page)).not.toContain("周六下午来");

    // once taken, the link says so and no more; whoever took it sees their ticket with their last four
    const after = (await call<PresentPage>("GET", `/presents/${data.token}`)).data;
    expect([after.state, after.ticket, after.mine, after.take]).toEqual(["taken", undefined, undefined, undefined]);
    expect((await call<PresentPage>("GET", `/presents/${data.token}`, undefined, { tail: "0123" })).data.ticket).toMatchObject({ code });
    expect(said(await call("GET", `/presents/${data.token}`, undefined, { tail: "0100" }))).toBe("404 notfound");
    expect(await triesAt(code)).toBe(1);
    // taken once
    expect(said(await at.take(data.token))).toBe("409 taken");
    expect(said(await call("POST", `/presents/${data.token}/back`, {}, { key }))).toBe("409 taken");
    // nothing of what was sent with it is kept twice
    expect((await presentAt(env.DB, data.token))!.input.lines).toEqual([]);
  });

  it("two who take it at once: one of them has it", async () => {
    const at = await bakery();
    const { data } = await at.wrap();
    const both = await Promise.all([at.take(data.token, { name: "甲" }), at.take(data.token, { name: "乙" })]);
    expect(both.map(said).sort()).toEqual(["409 taken", "ok"]);
    expect((await call<MyOfferPage>("GET", `/my/offers/${at.id}`, undefined, LEADER)).data.orders).toHaveLength(1);
  });

  it("goes to their door where its giver pays for that, and to an area its goods come to enough for", async () => {
    const at = await bakery();
    const { rules } = await at.page();
    const area = rules.find((rule) => rule.kind === "area")!;
    const some = await at.wrap({ lines: at.lines(3) });
    const shown = (await call<PresentPage>("GET", `/presents/${some.data.token}`)).data.take!;
    expect(shown.rules.map((rule) => rule.id)).toEqual(rules.filter((rule) => rule.min <= 12_000).map((rule) => rule.id));
    const taken = await at.take(some.data.token, { how: "delivery", ruleId: area.id, pickupId: undefined, address: "8888 Osler St" });
    expect(said(taken), JSON.stringify(taken.data)).toBe("ok");
    expect(taken.data.ticket).toMatchObject({ how: "delivery", address: "8888 Osler St", post: false });
    const order = (await orderByCode(env.DB, taken.data.ticket!.code))!;
    expect(order.address).toBe("8888 Osler St");
    // its giver isn't told where they live
    const page = (await call<OrderPage>("GET", `/orders/${order.code}`, undefined, { tail: "0100" })).data;
    expect([page.order.address, JSON.stringify(page).includes("Osler")]).toEqual(["", false]);
    // …the shop is, with whose door it is and who pays
    const run = (await call<RunPage>("GET", `/my/shops/${at.slug}/run`, undefined, LEADER)).data;
    const confirmed = await call("POST", `/my/orders/${order.code}`, { do: "confirm" }, LEADER);
    expect(said(confirmed)).toBe("ok");
    const stop = (await call<RunPage>("GET", `/my/shops/${at.slug}/run`, undefined, LEADER)).data.orders.find((one) => one.code === order.code)!;
    expect(run.fresh).toBeGreaterThan(0);
    expect(stop).toMatchObject({ name: "李阿姨", phone: "7785550123", address: "8888 Osler St", note: "少糖 · 周六下午来", gift: { from: "王小明", phone: "6045550100", words: "生日快乐！" } });

    // pickup only, where the giver says so
    const near = await at.wrap({ door: false, lines: [{ itemId: at.bread, qty: 6000 }] });
    expect((await call<PresentPage>("GET", `/presents/${near.data.token}`)).data.take!.rules).toEqual([]);
    expect(said(await at.take(near.data.token, { how: "delivery", ruleId: area.id, address: "1 A St" }))).toBe("400 how");
  });

  it("is booked for a time all of it can be had, by whoever takes it", async () => {
    const at = await bakery(EVERY_HOUR);
    const items = (await at.doc()).items;
    expect(said(await at.save(items.map((item) => (item.id === at.cake ? { ...item, stock: null, daily: 2000 } : item))))).toBe("ok");
    const { data } = await at.wrap({ lines: at.lines(2) });
    const { slots } = (await call<PresentPage>("GET", `/presents/${data.token}`)).data.take!;
    const last = slots!.at(-1)!;
    expect(said(await at.take(data.token, {}))).toBe("400 slot");
    expect(said(await at.take(data.token, { slot: last.slots.at(-1)!.at }))).toBe("ok");
    // that day's cakes are spoken for: another gift of one isn't offered it
    const next = await at.wrap();
    const days = (await call<PresentPage>("GET", `/presents/${next.data.token}`)).data.take!.slots!.map(({ day }) => day);
    expect(days).not.toContain(last.day);
    expect(days.length).toBeGreaterThan(0);
  });

  it("says when it can't be had any more, and is still there once it can", async () => {
    const at = await bakery();
    const { key, data } = await at.wrap({ lines: at.lines(2) });
    const items = (await at.doc()).items;
    const stock = (left: number) => at.save(items.map((item) => (item.id === at.cake ? { ...item, stock: left } : item)));
    expect(said(await stock(1000))).toBe("ok");
    const seen = (await call<PresentPage>("GET", `/presents/${data.token}`)).data;
    expect([seen.state, seen.trouble, seen.take]).toEqual(["wrapped", "soldout", undefined]);
    expect((await call<PresentPage>("GET", `/presents/${data.token}`, undefined, { key })).data.trouble).toBe("soldout");
    expect(said(await at.take(data.token))).toBe("409 soldout");
    expect(said(await stock(5000))).toBe("ok");
    expect(said(await at.take(data.token))).toBe("ok");
  });

  it("is taken back by its giver, with their phone's key only, while nobody has it", async () => {
    const at = await bakery();
    const { key, data } = await at.wrap();
    expect(said(await call("POST", `/presents/${data.token}/back`, {}, {}))).toBe("403 forbidden");
    expect(said(await call("POST", `/presents/${data.token}/back`, {}, { key: newKey() }))).toBe("403 forbidden");
    const back = await call<PresentPage>("POST", `/presents/${data.token}/back`, {}, { key });
    expect([back.data.state, back.data.goods]).toEqual(["back", []]);
    expect(said(await at.take(data.token))).toBe("409 over");
  });

  it("keeps its code, and goes without it where that was used up meanwhile", async () => {
    const at = await bakery();
    expect(said(await at.wrap({ code: "NOPE1" }))).toBe("400 code");
    const [first, second] = [await at.wrap({ code: "cake5" }), await at.wrap({ code: "cake5", phone: "604-555-0111" })];
    expect([first.data.mine!.goods, second.data.mine!.goods]).toEqual([3500, 3500]);
    const codes = [];
    for (const one of [first, second]) codes.push((await at.take(one.data.token)).data.ticket!.code);
    const orders = await Promise.all(codes.map((code) => orderByCode(env.DB, code)));
    expect(orders.map((order) => [order!.dealCode, order!.off])).toEqual([["CAKE5", 500], ["", 0]]);
  });

  it("is checked as it's wrapped", async () => {
    const at = await bakery();
    expect(said(await at.wrap({ to: { name: "" } }))).toBe("400 to");
    expect(said(await at.wrap({ to: { name: "妈妈", words: "看 abc.com" } }))).toBe("400 cardlink");
    expect(said(await at.wrap({ name: "" }))).toBe("400 name");
    expect(said(await at.wrap({ phone: "12" }))).toBe("400 phone");
    expect(said(await at.wrap({ lines: at.lines(9) }))).toBe("409 soldout");
    expect(said(await at.wrap({ lines: [] }))).toBe("400 empty");
    // (what the phone showed has moved: said, not taken)
    expect(said(await at.wrap({ lines: [{ itemId: at.cake, qty: 1000, price: 3000 }] }))).toBe("409 price");
    expect(said(await at.wrap({}, "short"))).toBe("400 bad");
    // as it's taken
    const { data } = await at.wrap();
    expect(said(await at.take(data.token, { phone: "" }))).toBe("400 phone");
    expect(said(await at.take(data.token, { name: " " }))).toBe("400 name");
    expect(said(await at.take(data.token, { pickupId: "nowhere1" }))).toBe("400 how");
    expect(said(await call("GET", `/presents/${makeCode(() => Math.random(), PRESENT_LENGTH, true)}`))).toBe("404 notfound");
    expect(said(await call("GET", "/presents/abc"))).toBe("404 notfound");
  });

  it("is its giver's account's, and tells their phone it's been taken", async () => {
    const at = await bakery();
    const key = newKey();
    const made = await call<PresentPage>("POST", `/offers/${at.id}/presents`, { key, name: "王小明", phone: "604-555-0100", lines: at.lines(), to: { name: "妈妈", words: "" }, door: false }, { account: SESSION.visitor });
    expect(said(made)).toBe("ok");
    const { token } = made.data;
    const pair = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
    const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
    const sub = { endpoint: `https://push.test/${token}`, keys: { p256dh: b64(new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer)), auth: b64(crypto.getRandomValues(new Uint8Array(16))) } };
    const heard: string[] = [];
    const told = { ...env, PUSH_SINK: { fetch: async (url: string) => (heard.push(url.split("/").pop()!), new Response(null, { status: 201 })) } } as unknown as typeof env;
    expect(said(await call("POST", `/presents/${token}/push`, { do: "on", sub, lang: "zh" }, {}, told))).toBe("404 notfound");
    expect(said(await call("POST", `/presents/${token}/push`, { do: "on", sub, lang: "zh" }, { key }, told))).toBe("ok");
    const taken = await at.take(token, {}, told);
    const { code } = taken.data.ticket!;
    expect(heard).toEqual([token]);
    // …and hears of the order after that, as its own page would have it
    const subs = (await env.DB.prepare("SELECT ref FROM push_subs WHERE endpoint = ?").bind(sub.endpoint).all<{ ref: string }>()).results.map((row) => row.ref);
    expect(subs).toEqual([code]);
    expect(presentRef(token)).not.toMatch(/^[2-9A-Z]{6}$/);
    expect((await env.DB.prepare("SELECT account, own FROM orders WHERE code = ?").bind(code).first())).toEqual({ account: "uvisit01", own: 0 });
    // its page on a phone's home: where every order stands
    expect((await call<MinePage>("POST", "/orders/mine", { orders: [{ code, tail: "0100" }] })).data.orders).toHaveLength(1);
  });

  it("goes to as many as its giver likes, and none of them is one more of the giver's own orders", async () => {
    const at = await bakery();
    const { points } = await at.page();
    const bread = [{ itemId: at.bread, qty: 1000 }];
    const own = () => call<OrderPage>("POST", `/offers/${at.id}/orders`, { key: newKey(), name: "王小明", phone: "604-555-0100", how: "pickup", pickupId: points[0].id, lines: bread });
    // (more than one number may order here for itself)
    const given = [];
    for (let n = 0; n <= ORDERS_PER_PHONE; n++) given.push(await at.wrap({ lines: bread }));
    for (const [n, one] of given.entries()) {
      expect(said(one)).toBe("ok");
      expect(said(await at.take(one.data.token, { phone: `778-555-01${n + 10}` })), `the ${n + 1}th to take one`).toBe("ok");
    }
    for (let n = 0; n < ORDERS_PER_PHONE; n++) expect(said(await own()), `the giver's own ${n + 1}th`).toBe("ok");
    expect(said(await own())).toBe("409 many");
    // …which is no reason not to give one more, and for them to have it
    const last = await at.wrap({ lines: bread });
    expect(said(last)).toBe("ok");
    expect(said(await at.take(last.data.token))).toBe("ok");
  });

  it("counts toward what one may buy as it's wrapped, so nobody unwraps what they can't have", async () => {
    const at = await bakery();
    const { items } = await at.doc();
    expect(said(await at.save(items.map((item) => (item.id === at.cake ? { ...item, perBuyer: 2000 } : item))))).toBe("ok");
    const first = await at.wrap();
    const second = await at.wrap();
    expect([said(first), said(second)]).toEqual(["ok", "ok"]);
    const third = await at.wrap();
    expect(said(third)).toBe("409 perbuyer");
    // the giver takes one for themselves meanwhile: what was promised is still theirs
    const { points } = await at.page();
    await call<OrderPage>("POST", `/offers/${at.id}/orders`, { key: newKey(), name: "王小明", phone: "604-555-0100", how: "pickup", pickupId: points[0].id, lines: at.lines() });
    expect(said(await at.take(first.data.token))).toBe("ok");
    expect(said(await at.take(second.data.token, { phone: "778-555-0124" }))).toBe("ok");
  });

  it("has only so many waiting at once from one number: taken back, or taken, there's room again", async () => {
    const at = await bakery();
    const bread = [{ itemId: at.bread, qty: 1000 }];
    const given = [];
    for (let n = 0; n < PRESENTS_PER_PHONE; n++) given.push(await at.wrap({ lines: bread }));
    expect(given.every((one) => said(one) === "ok")).toBe(true);
    expect(said(await at.wrap({ lines: bread }))).toBe("409 many");
    // (somebody else's number has its own)
    expect(said(await at.wrap({ lines: bread, phone: "604-555-0101" }))).toBe("ok");
    expect(said(await call("POST", `/presents/${given[0].data.token}/back`, {}, { key: given[0].key }))).toBe("ok");
    expect(said(await at.wrap({ lines: bread }))).toBe("ok");
    expect(said(await at.wrap({ lines: bread }))).toBe("409 many");
    expect(said(await at.take(given[1].data.token))).toBe("ok");
    expect(said(await at.wrap({ lines: bread }))).toBe("ok");
  });

  it("goes a month past its time, or with its order", async () => {
    const at = await bakery();
    const [old, fresh, taken] = [await at.wrap(), await at.wrap(), await at.wrap()];
    const { code } = (await at.take(taken.data.token)).data.ticket!;
    const now = Date.now();
    await env.DB.prepare("UPDATE presents SET created_at = ? WHERE token = ?").bind(now - 45 * 86_400_000, old.data.token).run();
    await clearPresents(env.DB, now);
    const there = async () => Promise.all([old, fresh, taken].map(async ({ data }) => (await presentAt(env.DB, data.token)) !== null));
    expect(await there()).toEqual([false, true, true]);
    await env.DB.batch([env.DB.prepare("DELETE FROM order_items WHERE order_code = ?").bind(code), env.DB.prepare("DELETE FROM orders WHERE code = ?").bind(code)]);
    await clearPresents(env.DB, now);
    expect(await there()).toEqual([false, true, false]);
  });
});

describe("a gift its giver sends themselves", () => {
  it("is an order with who it's for and the card, for the shop to see and find", async () => {
    const at = await bakery();
    const { points } = await at.page();
    const order = { name: "王小明", phone: "604-555-0100", how: "pickup", pickupId: points[0].id, lines: at.lines(), key: newKey() };
    expect(said(await call("POST", `/offers/${at.id}/orders`, { ...order, to: { name: "" } }))).toBe("400 to");
    const made = await call<OrderPage>("POST", `/offers/${at.id}/orders`, { ...order, to: { name: "李阿姨", words: "谢谢你！", phone: "778-555-0123" } });
    expect(said(made), JSON.stringify(made.data)).toBe("ok");
    const { code } = made.data.order;
    // what they typed themselves, their own page says
    expect(made.data.order.to).toEqual({ name: "李阿姨", words: "谢谢你！", phone: "7785550123", took: false });
    expect(made.data.mayChange).toBe(true);
    const desk = (await call<DeskPage>("GET", `/my/shops/${at.slug}/orders`, undefined, LEADER)).data.orders.find((one) => one.code === code)!;
    expect(desk).toMatchObject({ name: "王小明", tail: "0100", to: { name: "李阿姨", tail: "0123", words: "谢谢你！" } });
    expect(["李阿姨", "0123", "王小明", "0100"].map((typed) => deskFinds(desk, typed))).toEqual([true, true, true, true]);
    // changed by its giver, it's still for whoever it was for
    const changed = await call<OrderPage>("POST", `/orders/${code}`, { ...order, key: undefined, note: "不要蜡烛" }, { tail: "0100" });
    expect(changed.data.order).toMatchObject({ note: "不要蜡烛", to: { name: "李阿姨" } });
    // an order for oneself says nothing of it
    expect((await call<OrderPage>("POST", `/offers/${at.id}/orders`, { ...order, key: newKey() })).data.order.to).toBeUndefined();
  });

  it("one taken by its link is whoever took it's to say when and where: its giver can only call it off", async () => {
    const at = await bakery();
    const { data } = await at.wrap();
    const { code } = (await at.take(data.token)).data.ticket!;
    const { points } = await at.page();
    const change = { name: "王小明", phone: "604-555-0100", how: "pickup", pickupId: points[0].id, lines: at.lines(2) };
    expect(said(await call("POST", `/orders/${code}`, change, { tail: "0100" }))).toBe("403 forbidden");
    expect(said(await call("POST", `/orders/${code}/cancel`, {}, { tail: "0100" }))).toBe("ok");
    expect((await call<PresentPage>("GET", `/presents/${data.token}`, undefined, { tail: "0123" })).data.ticket!.status).toBe("cancelled");
  });

  it("is seen by a shop's helper as its buyer is: no name, no number, the card", async () => {
    const at = await bakery();
    const { points } = await at.page();
    await call("POST", `/my/shops/${at.slug}/helpers`, { do: "add", email: "helper@example.com", rights: ["handle"] }, LEADER);
    const made = await call<OrderPage>("POST", `/offers/${at.id}/orders`, { name: "王小明", phone: "604-555-0100", how: "pickup", pickupId: points[0].id, lines: at.lines(), key: newKey(), to: { name: "李阿姨", words: "谢谢你！", phone: "778-555-0123" } });
    const page = (await call<MyOfferPage>("GET", `/my/offers/${at.id}`, undefined, { session: SESSION.helper })).data;
    const seen = page.orders.find((one) => one.code === made.data.order.code)!;
    expect(seen.to).toEqual({ name: "", phone: "", words: "谢谢你！", took: false, note: "" });
  });
});
