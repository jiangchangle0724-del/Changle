// 一起点 (T169): an order several people fill, by its link, with the Worker and a local D1. The rules are tried in
// tests/party.test.ts. Made-up people only.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type { ApiError, DeskPage, Made, MyOfferDoc, MyOfferPage, OfferPage, OrderPage, PartyPage, Same } from "../src/api";
import { makeCode, PARTY_RE } from "../src/engine/ids";
import type { Quote } from "../src/engine/order";
import { PARTY_KEPT, PARTY_MS, PARTY_NAMES, PARTY_PEOPLE } from "../src/engine/party";
import { orderByCode } from "../src/server/store";
import { clearParties, partyAt } from "../src/server/parties";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { offerDoc } from "./sample";

let nth = 0;
let network = "";
beforeEach(() => {
  network = `198.51.123.${100 + ++nth}`;
});
interface Sent {
  session?: string;
  tail?: string;
  key?: string;
  since?: string;
}
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, { session, tail, key, since }: Sent = {}): Promise<{ status: number; data: T }> {
  const headers = new Headers({ "cf-connecting-ip": network });
  if (session) headers.set("authorization", `Bearer ${session}`);
  if (tail) headers.set("x-tail", tail);
  if (key) headers.set("x-key", key);
  if (since) headers.set("x-since", since);
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const said = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);
const LEADER: Sent = { session: SESSION.leader };
const OWNER: Sent = { session: SESSION.owner };
const newKey = () => makeCode(() => Math.random(), 24);

/** A kitchen's own goods: cold noodles, buns (the second at half price), a soup there are three of, and a cake at most two of which go in one order. $5 off $40. */
async function kitchen(more: Record<string, unknown> = {}) {
  const slug = `party-${makeCode(() => Math.random(), 8, true)}`;
  expect(said(await call<Made>("POST", "/admin/shops", { slug, name: `一起点小店 ${slug.slice(6)}`, kind: "kitchen", contact: "微信 noodles", pay: "现金", listed: true, members: ["leader@example.com"], ...more }, OWNER))).toBe("ok");
  const { id } = (await call<Made>("POST", `/my/shops/${slug}/store`, {}, LEADER)).data;
  const doc = async () => (await call<MyOfferDoc>("GET", `/my/offers/${id}/doc`, undefined, LEADER)).data;
  const save = async (items: unknown[]) => {
    const { offer, points, rules, revision } = await doc();
    const sample = offerDoc(Date.now());
    // (brought to one area from $20 up, for $5)
    return call<MyOfferDoc>("POST", `/my/offers/${id}/doc`, { ...sample, ...(points.length ? { points, rules } : { rules: [{ label: "本拿比", min: 2000, fee: 500, hours: "周六" }] }), title: offer.title, note: "", items, slots: null, revision, open: true, deals: [{ kind: "spend", min: 4000, off: 500 }] }, LEADER);
  };
  const made = await save([
    { name: "凉皮", price: 900, unit: "each" },
    { name: "肉夹馍", price: 750, unit: "each", multi: { n: 2, pct: 50 } },
    { name: "羊肉汤", price: 1500, unit: "each", stock: 3000 },
    { name: "桂花糕", price: 600, unit: "box", perBuyer: 2000 },
  ]);
  expect(said(made), JSON.stringify(made.data)).toBe("ok");
  const [cold, bun, soup, cake] = made.data.items.map((item) => item.id);
  const shut = async () => expect(said(await call("POST", `/my/offers/${id}`, { do: "close" }, LEADER))).toBe("ok");
  const page = async () => (await call<OfferPage>("GET", `/offers/${id}`)).data;
  const lines = (wants: Record<string, number>) => Object.entries(wants).map(([itemId, qty]) => ({ itemId, qty: qty * 1000 }));
  const start = async (name = "小王", wants: Record<string, number> = {}, key = newKey()) => ({ key, ...(await call<PartyPage>("POST", `/offers/${id}/parties`, { name, lines: lines(wants) }, { key })) });
  const put = async (token: string, name: string, wants: Record<string, number>, key = newKey()) => ({ key, ...(await call<PartyPage>("POST", `/parties/${token}`, { name, lines: lines(wants) }, { key })) });
  const see = async (token: string, key?: string) => (await call<PartyPage>("GET", `/parties/${token}`, undefined, { key })).data;
  /** The host's checkout: what the server says it comes to is agreed to. */
  const order = async (token: string, key: string, more: Record<string, unknown> = {}) => {
    const input = { key: newKey(), name: "王小明", phone: "604-555-0100", how: "pickup", pickupId: (await page()).points[0].id, lines: [], code: "", party: { token, key }, ...more };
    const asked = await call<ApiError & { newQuote: Quote }>("POST", `/offers/${id}/orders`, { ...input, quote: null });
    if (asked.data.error !== "quote") return asked as unknown as { status: number; data: OrderPage };
    return call<OrderPage>("POST", `/offers/${id}/orders`, { ...input, quote: asked.data.newQuote });
  };
  return { slug, id, cold, bun, soup, cake, doc, save, shut, page, lines, start, put, see, order };
}
const names = (page: PartyPage) => page.parts.map(({ name, goods }) => `${name}: ${goods.map((good) => `${good.name}×${good.qty / 1000}`).join(" ")}`);

describe("one being filled", () => {
  it("takes everybody's part, says what they come to together, and whose is whose to their own phone alone", async () => {
    const at = await kitchen();
    const host = await at.start("小王", { [at.cold]: 1, [at.bun]: 1 });
    expect(host.status, JSON.stringify(host.data)).toBe(201);
    const { token } = host.data;
    expect(token).toMatch(PARTY_RE);
    expect(host.data).toMatchObject({ state: "open", me: { host: true }, goods: 1650, off: 0, pieces: 2, estimate: false, offer: { id: at.id, kind: "store" }, shop: { slug: at.slug, demo: false } });
    expect(host.data.until - host.data.now).toBeLessThanOrEqual(PARTY_MS);
    // sent again, it's the same one
    expect((await at.start("小王", {}, host.key)).data.token).toBe(token);

    // somebody with the link: everything but whose is theirs
    const seen = await at.see(token);
    expect(seen.me).toBeNull();
    expect(names(seen)).toEqual(["小王: 凉皮×1 肉夹馍×1"]);
    expect(seen.more).toEqual({ deals: [expect.objectContaining({ min: 4000, off: 500 })], left: 1650 });

    const li = await at.put(token, "小李", { [at.bun]: 1, [at.soup]: 2 });
    expect(said(li)).toBe("ok");
    expect(li.data.me).toEqual({ id: li.data.parts[1].id, host: false });
    // $9 + $7.50 + $7.50 + $30, the second bun at half price and $5 off over $40
    expect([li.data.goods, li.data.off, li.data.pieces]).toEqual([5400, 375 + 500, 5]);
    expect(li.data.parts.map(({ sum }) => sum)).toEqual([1650, 3750]);
    // changed, not put in twice; and no key is ever said
    const again = await at.put(token, "李哥", { [at.soup]: 1 }, li.key);
    expect(names(again.data)).toEqual(["小王: 凉皮×1 肉夹馍×1", "李哥: 羊肉汤×1"]);
    const text = JSON.stringify([again.data, await at.see(token), await at.see(token, host.key)]);
    for (const key of [host.key, li.key]) expect(text).not.toContain(key);

    // asked again with what it was at: nothing to read till somebody changes it
    const { rev } = again.data;
    expect((await call<Same>("GET", `/parties/${token}`, undefined, { since: rev })).data).toMatchObject({ same: true, rev });
    await at.put(token, "李哥", {}, li.key);
    const after = (await call<PartyPage>("GET", `/parties/${token}`, undefined, { since: rev, key: li.key })).data;
    expect([names(after), after.me]).toEqual([["小王: 凉皮×1 肉夹馍×1"], null]);
  });

  it("two who put theirs in at once are both in it", async () => {
    const at = await kitchen();
    const { data } = await at.start();
    const all = await Promise.all(["甲", "乙", "丙", "丁"].map((name) => at.put(data.token, name, { [at.cold]: 1 })));
    expect(all.map(said)).toEqual(["ok", "ok", "ok", "ok"]);
    expect((await at.see(data.token)).parts.map(({ name }) => name).sort()).toEqual(["丁", "丙", "乙", "小王", "甲"].sort());
  });

  it("takes no more than there is, or than one order may have, whoever asked first", async () => {
    const at = await kitchen();
    const { data } = await at.start("小王", { [at.soup]: 2, [at.cake]: 1 });
    const { token } = data;
    const soup = await at.put(token, "小李", { [at.soup]: 2 });
    expect([said(soup), (soup.data as unknown as ApiError).items]).toEqual(["409 soldout", [{ id: at.soup, left: 1000 }]]);
    const cake = await at.put(token, "小李", { [at.cake]: 2 });
    expect([said(cake), (cake.data as unknown as ApiError).items]).toEqual(["409 perbuyer", [{ id: at.cake, left: 1000 }]]);
    expect(said(await at.put(token, "小李", { [at.soup]: 1, [at.cake]: 1 }))).toBe("ok");
    expect(said(await at.put(token, "Amy", { nogood: 1 }))).toBe("400 item");
    expect(said(await at.put(token, "Amy", { [at.cold]: 0.5 }))).toBe("400 qty");
    expect(said(await at.put(token, "", { [at.cold]: 1 }))).toBe("400 name");
    expect(said(await call("POST", `/parties/${token}`, { name: "Amy", lines: [] }))).toBe("400 bad");

    // something sells out meanwhile: it says so, and which
    const items = (await at.doc()).items;
    expect(said(await at.save(items.map((item) => (item.id === at.soup ? { ...item, stock: 1000 } : item))))).toBe("ok");
    const seen = await at.see(token);
    expect([seen.trouble, seen.parts.map(({ goods }) => goods.filter((good) => good.short).map((good) => good.name))]).toEqual(["soldout", [["羊肉汤"], ["羊肉汤"]]]);
    // (which is no reason not to put something else in)
    expect(said(await at.put(token, "Amy", { [at.cold]: 1 }))).toBe("ok");
    // the shop stops taking orders: nothing goes in, and it says so
    await at.shut();
    expect((await at.see(token)).trouble).toBe("closed");
    expect(said(await at.put(token, "老张", { [at.cold]: 1 }))).toBe("409 closed");
    expect(said(await at.start("老张"))).toBe("409 closed");
  });

  it("has room for so many people", async () => {
    const at = await kitchen();
    const { data } = await at.start();
    for (let n = 1; n < PARTY_PEOPLE; n++) expect(said(await at.put(data.token, `第${n}个`, { [at.cold]: 1 }))).toBe("ok");
    expect(said(await at.put(data.token, "来晚了", { [at.cold]: 1 }))).toBe("409 crowd");
  }, 30_000);

  it("is its host's to call off, or to take somebody out of", async () => {
    const at = await kitchen();
    const host = await at.start("小王", { [at.cold]: 1 });
    const { token } = host.data;
    const li = await at.put(token, "小李", { [at.bun]: 1 });
    const id = li.data.parts[1].id;
    for (const move of ["end", "out", "paid"]) expect(said(await call("POST", `/parties/${token}/${move}`, { id }, { key: li.key })), move).toBe("403 forbidden");
    expect(said(await call("POST", `/parties/${token}/out`, { id: host.data.me!.id }, { key: host.key }))).toBe("400 bad");
    expect(said(await call("POST", `/parties/${token}/paid`, { id, on: true }, { key: host.key }))).toBe("409 notyet");
    const without = await call<PartyPage>("POST", `/parties/${token}/out`, { id }, { key: host.key });
    expect(names(without.data)).toEqual(["小王: 凉皮×1"]);
    expect((await call<PartyPage>("POST", `/parties/${token}/end`, {}, { key: host.key })).data.state).toBe("over");
    expect(said(await at.put(token, "小李", { [at.bun]: 1 }, li.key))).toBe("409 over");
    expect(said(await at.order(token, host.key))).toBe("409 over");
    expect(said(await call("GET", "/parties/23456789abcdefgh"))).toBe("404 notfound");
  });
});

describe("one ordered", () => {
  it("is one order, its host's, with everybody's goods; each sees what their part comes to, and nothing of the host's", async () => {
    const at = await kitchen();
    const host = await at.start("小王", { [at.cold]: 1, [at.bun]: 1 });
    const { token } = host.data;
    const li = await at.put(token, "小李", { [at.bun]: 1, [at.soup]: 2 });
    const { rules } = await at.page();
    const area = rules.find((rule) => rule.kind === "area")!;
    // only the phone that started it orders it
    expect(said(await at.order(token, li.key))).toBe("404 notfound");
    const placed = await at.order(token, host.key, { how: "delivery", ruleId: area.id, pickupId: undefined, address: "8888 Osler St" });
    expect(said(placed), JSON.stringify(placed.data)).toBe("ok");
    const { code } = placed.data.order;
    expect(placed.data.party).toEqual({ token, people: 2 });
    expect(placed.data.order.lines.map(({ name, qty }) => `${name}×${qty / 1000}`)).toEqual(["凉皮×1", "肉夹馍×2", "羊肉汤×2"]);

    const theirs = await at.see(token, li.key);
    expect(theirs).toMatchObject({ state: "ordered", me: { host: false }, order: { seq: 1, status: "new", how: "delivery", post: false, place: area.label, address: "" } });
    expect(theirs.order!.mine).toBeUndefined();
    const text = JSON.stringify(theirs);
    for (const secret of ["Osler", "0100", "王小明", code, host.key]) expect(text, secret).not.toContain(secret);
    const shares = theirs.parts.map(({ share }) => share!);
    expect(shares.reduce((sum, { total }) => sum + total, 0)).toBe(theirs.order!.total);
    expect(shares.map(({ goods, off }) => [goods, off])).toEqual([[1650, 188 + Math.round((500 * (1650 - 188)) / 5025)], [3750, 187 + Math.round((500 * (3750 - 187)) / 5025)]]);
    expect(shares[0].fee + shares[1].fee).toBe(area.fee);
    expect(Math.abs(shares[0].fee - shares[1].fee)).toBeLessThanOrEqual(1);

    // its host's phone has the order, and says who has paid: they see it, the others don't
    const amy = theirs.parts[1].id;
    const ours = await at.see(token, host.key);
    expect([ours.order!.mine, ours.parts.map(({ paid }) => paid)]).toEqual([{ code, tail: "0100" }, [undefined, false]]);
    const ticked = await call<PartyPage>("POST", `/parties/${token}/paid`, { id: amy, on: true }, { key: host.key });
    expect(ticked.data.parts.map(({ paid }) => paid)).toEqual([undefined, true]);
    expect((await at.see(token, li.key)).parts[1].paid).toBe(true);
    expect((await at.see(token)).parts[1].paid).toBeUndefined();
    expect((await call<PartyPage>("POST", `/parties/${token}/paid`, { id: amy, on: false }, { key: host.key })).data.parts[1].paid).toBe(false);

    // nobody puts anything in any more, nor calls it off, nor orders it again
    expect(said(await at.put(token, "来晚了", { [at.cold]: 1 }))).toBe("409 taken");
    expect(said(await call("POST", `/parties/${token}/end`, {}, { key: host.key }))).toBe("409 taken");
    expect(said(await at.order(token, host.key))).toBe("409 inuse");

    // the shop packs it by person; a phone looking again hears how it stands
    const book = (await call<MyOfferPage>("GET", `/my/offers/${at.id}`, undefined, LEADER)).data;
    expect(book.orders).toHaveLength(1);
    expect(book.orders[0].party).toMatchObject({ token: "", parts: [{ name: "小王" }, { name: "小李" }] });
    const desk = (await call<DeskPage>("GET", `/my/shops/${at.slug}/orders`, undefined, LEADER)).data;
    expect(desk.orders[0].party).toEqual(["小王", "小李"]);
    expect((await call<Same>("GET", `/parties/${token}`, undefined, { since: ticked.data.rev })).data.same).toBeUndefined();
    const { rev } = await at.see(token);
    expect(said(await call("POST", `/my/orders/${code}`, { do: "confirm" }, LEADER))).toBe("ok");
    expect((await call<PartyPage>("GET", `/parties/${token}`, undefined, { since: rev })).data.order!.status).toBe("confirmed");
  });

  it("asks its host again when somebody changed theirs after the page was read; sent twice, it's one order", async () => {
    const at = await kitchen();
    const host = await at.start("小王", { [at.cold]: 1 });
    const { token } = host.data;
    const input = { key: newKey(), name: "王小明", phone: "604-555-0100", how: "pickup", pickupId: (await at.page()).points[0].id, lines: at.lines({ [at.cold]: 1 }), code: "", party: { token, key: host.key } };
    const post = (body: unknown) => call<OrderPage & ApiError & { newQuote: Quote }>("POST", `/offers/${at.id}/orders`, body);
    const first = (await post({ ...input, quote: null })).data.newQuote;
    expect(first.lines.map(({ name, qty }) => `${name}×${qty / 1000}`)).toEqual(["凉皮×1"]);
    await at.put(token, "小李", { [at.cold]: 1, [at.bun]: 1 });
    const changed = await post({ ...input, quote: first });
    expect(said(changed)).toBe("409 quote");
    const { newQuote } = changed.data;
    expect(newQuote.lines.map(({ name, qty }) => `${name}×${qty / 1000}`)).toEqual(["凉皮×2", "肉夹馍×1"]);
    const both = await Promise.all([post({ ...input, quote: newQuote }), post({ ...input, quote: newQuote })]);
    expect(both.map(said)).toEqual(["ok", "ok"]);
    expect(both[0].data.order.code).toBe(both[1].data.order.code);
    expect((await call<MyOfferPage>("GET", `/my/offers/${at.id}`, undefined, LEADER)).data.orders).toHaveLength(1);
    expect((await partyAt(env.DB, token))!.orderCode).toBe(both[0].data.order.code);
  });

  it("nobody it was sent to can take its place with an order of their own", async () => {
    const { id, cold, start, put, order, page, lines } = await kitchen();
    const host = await start("小王", { [cold]: 1 });
    const { token } = host.data;
    await put(token, "小李", { [cold]: 1 });
    const own = { name: "李小红", phone: "604-555-0101", how: "pickup", pickupId: (await page()).points[0].id, lines: lines({ [cold]: 1 }), code: "" };
    expect(said(await call("POST", `/offers/${id}/orders`, { ...own, key: `party-${token}` }))).toBe("400 bad");
    expect(said(await call("POST", `/offers/${id}/orders`, { ...own, key: newKey() }))).toBe("ok");
    const placed = await order(token, host.key);
    expect(said(placed)).toBe("ok");
    expect(placed.data.order.lines.map(({ qty }) => qty)).toEqual([2000]);
  });

  it("an empty one can't be ordered, nor one at another shop's", async () => {
    const at = await kitchen();
    const host = await at.start();
    expect(said(await at.order(host.data.token, host.key))).toBe("400 empty");
    const other = await kitchen();
    expect(said(await other.order(host.data.token, host.key))).toBe("404 notfound");
    expect(said(await at.order("nothing", host.key))).toBe("400 bad");
  });

  it("goes with what its buyer changes and cancels", async () => {
    const at = await kitchen();
    const host = await at.start("小王", { [at.cold]: 2 });
    const { token } = host.data;
    await at.put(token, "小李", { [at.cold]: 1 });
    const { code } = (await at.order(token, host.key)).data.order;
    const { points } = await at.page();
    const change = { name: "王小明", phone: "", how: "pickup", pickupId: points[0].id, code: "", lines: at.lines({ [at.cold]: 2, [at.soup]: 1 }) };
    expect(said(await call("POST", `/orders/${code}`, change, { tail: "0100" }))).toBe("ok");
    const seen = await at.see(token);
    expect(names(seen)).toEqual(["小王: 凉皮×1 羊肉汤×1", "小李: 凉皮×1"]);
    expect(seen.parts.reduce((sum, { share }) => sum + share!.total, 0)).toBe(seen.order!.total);
    expect(said(await call("POST", `/orders/${code}/cancel`, {}, { tail: "0100" }))).toBe("ok");
    expect((await at.see(token)).order!.status).toBe("cancelled");
  });
});

describe("who may see the names", () => {
  it("not a helper who may not see the customers, nor a visitor to an example shop's back office", async () => {
    const at = await kitchen({ demo: true });
    const host = await at.start("赵钱孙", { [at.cold]: 1 });
    // (nobody's friends come along there: two made-up ones have picked something)
    expect(host.data.parts.map(({ name }) => name)).toEqual(["赵钱孙", "小李", "Amy"]);
    expect(host.data.parts.slice(1).every(({ goods }) => goods.length > 0)).toBe(true);
    const placed = await at.order(host.data.token, host.key);
    expect(said(placed), JSON.stringify(placed.data)).toBe("ok");
    const look = { session: `tuan-look--${at.slug}${"-".repeat(12)}` };
    const desk = await call<DeskPage>("GET", `/my/shops/${at.slug}/orders`, undefined, look);
    const theirs = JSON.stringify([desk.data, (await call<MyOfferPage>("GET", `/my/offers/${at.id}`, undefined, look)).data]);
    expect(desk.status, theirs.slice(0, 200)).toBe(200);
    expect(theirs).not.toContain("赵钱孙");
    expect(theirs).not.toContain(host.data.token);
  });
});

describe("its link", () => {
  const open = async (path: string, lang = "zh-CN") => {
    const res = await worker.fetch(new Request(`https://changle.ca/tuan${path}`, { headers: { "cf-connecting-ip": network, "accept-language": lang } }), env);
    return { status: res.status, robots: res.headers.get("x-robots-tag"), html: await res.text() };
  };
  it("says who asks and where on its card, in either language; the ways through it are pages too", async () => {
    const at = await kitchen();
    const { data } = await at.start("小王", { [at.cold]: 1 });
    const zh = await open(`/p/${data.token}`);
    expect([zh.status, zh.html.includes("小王喊你一起点 · 一起点小店")]).toEqual([200, true]);
    expect((await open(`/p/${data.token}`, "en-CA")).html).toContain("小王 is ordering from");
    expect(zh.robots).toContain("noindex");
    for (const path of [`/p/${data.token}/pick`, `/p/${data.token}/pay`, `/p/new/${at.id}`]) expect((await open(path)).status, path).toBe(200);
    for (const path of ["/p/23456789abcdefgh", "/p/short", `/p/${data.token}/else`]) expect((await open(path)).status, path).toBe(404);
  });
});

describe("the daily clean-up", () => {
  it("takes the ones nobody ordered, those whose order is gone, and after some weeks everybody's names", async () => {
    const at = await kitchen();
    const now = Date.now();
    const left = await at.start("小王", { [at.cold]: 1 });
    const placed = await at.start("小陈", { [at.cold]: 1 });
    await at.put(placed.data.token, "小李", { [at.bun]: 1 });
    const { code } = (await at.order(placed.data.token, placed.key)).data.order;
    await clearParties(env.DB, now + PARTY_KEPT - 60_000);
    expect([!!(await partyAt(env.DB, left.data.token)), !!(await partyAt(env.DB, placed.data.token))]).toEqual([true, true]);
    await clearParties(env.DB, now + PARTY_KEPT + 60_000);
    expect([!!(await partyAt(env.DB, left.data.token)), !!(await partyAt(env.DB, placed.data.token))]).toEqual([false, true]);
    expect((await orderByCode(env.DB, code))!.party!.parts.map(({ name }) => name)).toEqual(["小陈", "小李"]);
    await clearParties(env.DB, now + PARTY_NAMES + 60_000);
    expect(await partyAt(env.DB, placed.data.token)).toBeNull();
    const order = (await orderByCode(env.DB, code))!;
    expect([order.party, order.lines.length]).toEqual([undefined, 2]);
  });
});
