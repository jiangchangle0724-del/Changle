// 订单留言 (T144): what a buyer and the shop write to each other on an order. The rules (src/engine/talk.ts), then the
// Worker with a local D1. Made-up people only.
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TAIL_HEADER, type ApiError, type DeskPage, type Made, type MinePage, type MyHome, type MyOfferDoc, type MyOfferPage, type OfferPage, type OrderPage, type TalkPage } from "../src/api";
import { deskCounts, deskGroups, partOf, type DeskOrder } from "../src/engine/desk";
import { makeCode } from "../src/engine/ids";
import { talksNotice } from "../src/engine/notice";
import { talkMessage } from "../src/engine/push";
import { hushed, isReady, READY, readThrough, readTalk, readyFor, saidPaidIn, TALK_AFTER, TALK_A_DAY, TALK_KEPT, TALK_PICTURES, TALK_UNTICKED, TALK_WORDS, talkOpen, type Said } from "../src/engine/talk";
import { vancouverDay } from "../src/engine/time";
import m0091 from "../migrations/0091_talks.sql";
import m0094 from "../migrations/0094_said_paid.sql";
import { statements } from "../src/server/schema";
import worker from "../src/server/worker";
import { notifyTalks, TALK_WAIT_MS } from "../src/server/notify";
import { dropTalkPhotos, talkPhotoKey } from "../src/server/photos";
import { clearTalks, clearUnsent } from "../src/server/talks";
import { SESSION } from "./accounts";
import { JPEG_BASE64 } from "./photo";
import { offerDoc, sampleBook } from "./sample";

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 26, 20, 0);
const said = (byShop: boolean, more: Partial<Said> = {}): Said => ({ byShop, ready: null, words: "在吗", at: NOW, ...more });

describe("a message on an order", () => {
  it("is one of that side's own lines, or words of theirs", () => {
    expect(readTalk({ ready: "late" }, "buyer")).toEqual({ ready: "late", words: "" });
    expect(readTalk({ ready: "yes" }, "shop")).toEqual({ ready: "yes", words: "" });
    // (not the other's, nor the example shop's own)
    for (const bad of [{ ready: "yes" }, { ready: "demo" }, { ready: "toString" }, { ready: 5 }, { words: " \n " }, { words: 7 }, {}, null]) expect(readTalk(bad as Record<string, unknown> | null, "buyer"), JSON.stringify(bad)).toBeNull();
    expect(readTalk({ ready: "late" }, "shop")).toBeNull();
    expect(readTalk({ words: "  可以放\r\n门口吗？ " }, "buyer")).toEqual({ ready: null, words: "可以放\n门口吗？" });
    expect(readTalk({ words: "长".repeat(400) }, "buyer")?.words).toHaveLength(TALK_WORDS);
    expect([isReady("demo"), isReady("nothing"), isReady(null)]).toEqual([true, false, false]);
    for (const line of Object.values(READY)) expect(line.zh && line.en).toBeTruthy();
  });

  it("may be pictures, a few at a time, with words or without (T162)", () => {
    const ids = Array.from({ length: TALK_PICTURES + 1 }, (_, n) => String(n).repeat(32));
    expect(readTalk({ words: "", photos: ids.slice(0, 1) }, "buyer")).toEqual({ ready: null, words: "", photos: ids.slice(0, 1) });
    expect(readTalk({ words: " 转了 ", photos: [ids[0], ids[0], ids[1]] }, "shop")).toEqual({ ready: null, words: "转了", photos: ids.slice(0, 2) });
    expect(readTalk({ words: "转了", photos: [] }, "buyer")).toEqual({ ready: null, words: "转了" });
    // (a line that was ready goes by itself)
    expect(readTalk({ ready: "late", photos: ids.slice(0, 1) }, "buyer")).toEqual({ ready: "late", words: "" });
    for (const photos of [ids, ["x"], [5], "x", {}, ["../".repeat(10)]]) expect(readTalk({ words: "看", photos }, "buyer"), JSON.stringify(photos)).toBeNull();
    expect(readTalk({ photos: [] }, "buyer")).toBeNull();
    const last = said(false, { words: "" });
    expect(readThrough([])).toBeNull();
    expect(readThrough([{ id: "a", ...said(true) }, { id: "b", ...last, photos: ids.slice(0, 2) }])).toMatchObject({ n: 2, fresh: false, last: { byShop: false, pics: 2 } });
    // (somebody else's, in an example shop: that there's something, not what)
    expect(hushed({ ...last, words: "我家的事", pics: 2 })).toEqual({ byShop: false, ready: null, words: "", at: NOW });
  });

  it("can be written while the order's on, and for two weeks after", () => {
    const order = { status: "confirmed" as const, createdAt: NOW, pickedAt: null, updatedAt: NOW };
    expect(talkOpen(order, NOW + TALK_UNTICKED - 1)).toBe(true);
    expect(talkOpen(order, NOW + TALK_UNTICKED)).toBe(false);
    const had = { ...order, pickedAt: NOW + HOUR };
    expect([talkOpen(had, NOW + HOUR + TALK_AFTER - 1), talkOpen(had, NOW + HOUR + TALK_AFTER)]).toEqual([true, false]);
    const off = { ...order, status: "cancelled" as const, updatedAt: NOW + HOUR };
    expect([talkOpen(off, NOW + HOUR + TALK_AFTER - 1), talkOpen(off, NOW + HOUR + TALK_AFTER)]).toEqual([true, false]);
  });

  it("has lines ready for where the order stands, the answer first where one's waited for", () => {
    const order = { status: "confirmed" as const, how: "pickup" as const, pickedAt: null as number | null, paidAt: null as number | null };
    expect(readyFor("buyer", order, null)).toEqual(["paid", "late", "time", "where", "change"]);
    expect(readyFor("buyer", { ...order, status: "new" }, null)).toEqual(["late", "time", "where", "change"]);
    expect(readyFor("buyer", { ...order, how: "delivery", paidAt: NOW }, said(true))).toEqual(["ok", "when", "door", "change"]);
    expect(readyFor("buyer", { ...order, pickedAt: NOW }, said(true))).toEqual(["thanks"]);
    expect(readyFor("buyer", { ...order, status: "cancelled" }, null)).toEqual([]);
    expect(readyFor("shop", order, said(false))).toEqual(["yes", "no", "ready", "pay", "out"]);
    expect(readyFor("shop", order, said(true))).toEqual(["ready", "pay", "out"]);
    expect(readyFor("shop", { ...order, how: "delivery", paidAt: NOW }, null)).toEqual(["way", "left", "got", "out"]);
    expect(readyFor("shop", { ...order, how: "delivery", pickedAt: NOW }, null)).toEqual(["left", "bye"]);
    expect(readyFor("shop", { ...order, status: "cancelled" }, null)).toEqual([]);
    // (they say they've paid: what the shop asks if it isn't in; once it is, that's as any answer)
    expect(readyFor("shop", order, said(false, { ready: "paid", words: "" }))).toEqual(["nopay", "yes", "ready", "pay", "out"]);
    expect(readyFor("shop", { ...order, paidAt: NOW }, said(false, { ready: "paid", words: "" }))).toEqual(["yes", "no", "ready", "got", "out"]);
    // every one of them is that side's to send
    for (const how of ["pickup", "delivery"] as const)
      for (const status of ["new", "confirmed", "cancelled"] as const)
        for (const pickedAt of [null, NOW])
          for (const last of [null, said(true), said(false)])
            for (const side of ["buyer", "shop"] as const) for (const ready of readyFor(side, { how, status, pickedAt, paidAt: null }, last)) expect(readTalk({ ready }, side), `${side} ${ready}`).not.toBeNull();
  });

  it("has a buyer saying they've paid till the shop answers that it isn't in (T150)", () => {
    const paid = said(false, { ready: "paid", words: "" });
    expect([[], [said(false)], [paid], [paid, said(false, { at: NOW + 1 })], [paid, said(true, { ready: "yes" })]].map(saidPaidIn)).toEqual([undefined, undefined, NOW, NOW, NOW]);
    expect([[paid, said(true, { ready: "nopay" })], [paid, said(true, { ready: "nopay" }), { ...paid, at: NOW + 9 }]].map(saidPaidIn)).toEqual([undefined, NOW + 9]);
  });

  it("is said on a phone, a ready line in its own language, words of somebody's never", () => {
    const book = sampleBook(NOW);
    const order = { code: "K7M2QX", seq: 8 };
    expect(talkMessage("shop", "zh", book, order, { ready: "late" })).toEqual({ t: "第 8 单的顾客留言了", b: "我会晚一点到", u: `/tuan/my/t/${book.offer.id}?order=K7M2QX&talk=1`, g: "talk-K7M2QX", w: 1 });
    expect(talkMessage("shop", "en", book, order, { ready: null })).toMatchObject({ t: "A message on order 8", b: "Tap to read it" });
    expect(talkMessage("shop", "zh", book, order, { ready: "paid" })).toMatchObject({ t: "第 8 单说付过了", u: `/tuan/my/t/${book.offer.id}?order=K7M2QX`, g: "talk-K7M2QX" });
    expect(talkMessage("buyer", "en", book, order, { ready: "ready" })).toEqual({ t: "大米团（测试） wrote to you", b: "It's ready to pick up", u: "/tuan/o/K7M2QX?talk=1", g: "talk-K7M2QX" });
    expect(talkMessage("buyer", "zh", book, order, { ready: null })).toMatchObject({ t: "大米团（测试） 给你留言了", b: "点开看看" });
    expect([{ words: "" }, { words: "门口这里" }].map((more) => talkMessage("buyer", "zh", book, order, { ready: null, photos: ["a"], ...more }).b)).toEqual(["发来了图片，点开看看", "点开看看"]);
  });

  it("is what the shop does first after whoever's at the door", () => {
    const order = { code: "A", status: "confirmed", paidAt: null, pickedAt: null, hereAt: null, slotAt: null, slotEnd: null, issue: false, weigh: false, createdAt: NOW } as unknown as DeskOrder;
    expect(partOf(order, NOW)).toBe("paid");
    expect(partOf({ ...order, said: said(false) }, NOW)).toBe("said");
    expect(partOf({ ...order, status: "cancelled", said: said(false) }, NOW)).toBe("said");
    expect(partOf({ ...order, issue: true, said: said(false) }, NOW)).toBe("said");
    const list = [order, { ...order, code: "B", said: said(false, { at: NOW }) }, { ...order, code: "C", said: said(false, { at: NOW - HOUR }) }];
    expect(deskGroups(list, "do", NOW).map((group) => [group.part, group.orders.map((one) => one.code)])).toEqual([["said", ["C", "B"]], ["paid", ["A"]]]);
    expect(deskCounts(list, NOW).do).toBe(3);
  });

  it("我付好了 (T150): is looked for before anything's confirmed, first among those to be paid, till the shop marks it", () => {
    const order = { code: "A", status: "confirmed", paidAt: null, pickedAt: null, hereAt: null, slotAt: null, slotEnd: null, issue: false, weigh: false, createdAt: NOW } as unknown as DeskOrder;
    const claims = { ...order, claimed: NOW, said: said(false, { ready: "paid", words: "" }) };
    expect(partOf(claims, NOW)).toBe("claimed");
    // (read already, or placed only just: the same; with words of theirs after it, it's to be answered)
    expect([partOf({ ...claims, said: undefined }, NOW), partOf({ ...claims, status: "new" }, NOW), partOf({ ...claims, said: said(false) }, NOW)]).toEqual(["claimed", "claimed", "said"]);
    // paid, called off or still to be weighed, it isn't waiting for that
    expect([{ paidAt: NOW }, { status: "cancelled" as const, said: undefined }, { weigh: true, said: undefined }].map((more) => partOf({ ...claims, ...more }, NOW))).toEqual(["later", null, "weigh"]);
    // (…but somebody has to read that, of one called off, or with no sum yet)
    expect([{ status: "cancelled" as const }, { weigh: true }].map((more) => partOf({ ...claims, ...more }, NOW))).toEqual(["said", "said"]);
    const list = [{ ...order, createdAt: NOW - HOUR }, { ...claims, code: "B", claimed: NOW }, { ...claims, code: "C", claimed: NOW - HOUR }];
    expect(deskGroups(list, "pay", NOW).map((group) => [group.key, group.orders.map((one) => one.code)])).toEqual([["claimed", ["C", "B"]], ["pay", ["A"]]]);
    expect(deskGroups(list, "do", NOW).map((group) => group.part)).toEqual(["claimed", "paid"]);
  });
});

// ---------- the Worker ----------

let nth = 0;
let network = "";
beforeEach(() => void (network = `198.51.117.${++nth}`));
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

interface Sent {
  session?: string;
  tail?: string;
}
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, { session, tail }: Sent = {}): Promise<{ status: number; data: T }> {
  const headers = new Headers({ "cf-connecting-ip": network });
  if (session) headers.set("authorization", `Bearer ${session}`);
  if (tail) headers.set(TAIL_HEADER, tail);
  if (body !== undefined && !(body instanceof FormData)) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body) }), env);
  // (a picture: how it came, and how it's kept on the way)
  if (res.headers.get("content-type")?.startsWith("image/")) return { status: res.status, data: `${res.headers.get("cache-control")} ${(await res.arrayBuffer()).byteLength > 0}` as T };
  return { status: res.status, data: (await res.json()) as T };
}
const picture = () => {
  const bytes = Uint8Array.from(atob(JPEG_BASE64), (c) => c.charCodeAt(0));
  const form = new FormData();
  for (const size of ["large", "small"]) form.set(size, new File([bytes], `${size}.jpg`, { type: "image/jpeg" }));
  return form;
};
const how = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);
const LEADER: Sent = { session: SESSION.leader };
const key = () => makeCode(() => Math.random(), 24);
const b64 = (data: Uint8Array) => btoa(String.fromCharCode(...data)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** A group buy at a shop of the leader's, open for a day. (`members`: whose shop it is.) */
async function group(demo = false, members = ["leader@example.com"]): Promise<{ slug: string; id: string }> {
  const slug = `talk-${makeCode(() => Math.random(), 8, true)}`;
  expect(how(await call<Made>("POST", "/admin/shops", { slug, demo, name: `留言小厨 ${slug.slice(5)}`, kind: "leader", contact: "微信 talk", members: ["leader@example.com"] }, { session: SESSION.owner }))).toBe("ok");
  const made = await call<Made>("POST", `/my/shops/${slug}/offers`, offerDoc(Date.now() + 86_400_000), LEADER);
  expect(how(made), JSON.stringify(made.data)).toBe("ok");
  const { revision, offer, items, points, rules } = (await call<MyOfferDoc>("GET", `/my/offers/${made.data.id}/doc`, undefined, LEADER)).data;
  if (offer.status !== "open") expect(how(await call("POST", `/my/offers/${made.data.id}/doc`, { ...offer, items, points, rules, deals: [], revision, open: true }, LEADER))).toBe("ok");
  if (members[0] !== "leader@example.com") await env.DB.prepare("UPDATE shop_members SET email = ?1 WHERE shop_id = (SELECT id FROM shops WHERE slug = ?2)").bind(members[0], slug).run();
  return { slug, id: made.data.id };
}
let people = 200;
async function placed(id: string, who: Sent = {}): Promise<{ code: string; tail: string; seq: number }> {
  const page = (await call<OfferPage>("GET", `/offers/${id}`)).data;
  const tail = String(++people).padStart(4, "0");
  const res = await call<OrderPage>("POST", `/offers/${id}/orders`, { key: key(), name: "王小美", phone: `604555${tail}`, how: "pickup", pickupId: page.points[0].id, lines: [{ itemId: page.items[0].id, qty: 1000 }] }, who);
  expect(how(res), JSON.stringify(res.data)).toBe("ok");
  return { code: res.data.order.code, tail, seq: res.data.order.seq };
}
const mine = (one: { code: string; tail: string }) => call<TalkPage>("GET", `/orders/${one.code}/talk`, undefined, { tail: one.tail });
const write = (one: { code: string; tail: string }, body: unknown) => call<TalkPage>("POST", `/orders/${one.code}/talk`, body, { tail: one.tail });
const theirs = (code: string, who: Sent = LEADER) => call<TalkPage>("GET", `/my/orders/${code}/talk`, undefined, who);
const answer = (code: string, body: unknown, who: Sent = LEADER) => call<TalkPage>("POST", `/my/orders/${code}/talk`, body, who);
const words = (page: TalkPage) => page.notes.map((note) => `${note.byShop ? "shop" : "buyer"}: ${note.ready ?? note.words}`);
const sent: string[] = [];
/** A phone, and how often it was told. */
async function phone(name: string) {
  const pair = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
  const endpoint = `https://push.test/talk-${name}-${makeCode(() => Math.random(), 8, true)}`;
  const sub = { endpoint, keys: { p256dh: b64(new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer)), auth: b64(crypto.getRandomValues(new Uint8Array(16))) } };
  const told = async () => {
    sent.push(...((await (await env.ROOMS.fetch("https://rooms.test/test/pushes")).json()) as { endpoint: string }[]).map((one) => one.endpoint));
    return sent.filter((one) => one === endpoint).length;
  };
  return { sub, told };
}

describe("a buyer and a shop writing to each other", () => {
  it("each reads what the other wrote, sees that it was read, and is told once while they haven't looked", async () => {
    const { slug, id } = await group();
    const one = await placed(id);
    const [buyer, shop] = [await phone("buyer"), await phone("shop")];
    expect(how(await call("POST", "/my/push", { do: "on", sub: shop.sub, lang: "zh" }, LEADER))).toBe("ok");
    const page = async () => (await call<OrderPage>("GET", `/orders/${one.code}`, undefined, { tail: one.tail })).data.talk;
    const desk = async () => (await call<DeskPage>("GET", `/my/shops/${slug}/orders`, undefined, LEADER)).data.orders.find((order) => order.code === one.code)!;
    const home = async () => (await call<MyHome>("GET", "/my", undefined, LEADER)).data.shops.find((each) => each.slug === slug)!.talks;
    const list = async () => (await call<MyOfferPage>("GET", `/my/offers/${id}`, undefined, LEADER)).data.talks;
    expect(await page()).toEqual({ open: true, state: null });
    expect((await mine(one)).data).toMatchObject({ notes: [], open: true, seen: false });
    expect([await home(), (await desk()).said, await list()]).toEqual([undefined, undefined, {}]);
    const before = await shop.told();

    // the buyer writes twice: the shop's phone rings once
    const first = await write(one, { ready: "late" });
    expect(first.status).toBe(201);
    expect(words(first.data)).toEqual(["buyer: late"]);
    expect(words((await write(one, { words: "大概五点半" })).data)).toEqual(["buyer: late", "buyer: 大概五点半"]);
    expect((await shop.told()) - before).toBe(1);
    expect(await home()).toBe(1);
    expect((await desk()).said).toMatchObject({ byShop: false, ready: null, words: "大概五点半" });
    expect(await list()).toEqual({ [one.code]: { n: 2, last: expect.objectContaining({ words: "大概五点半" }), fresh: true } });
    // (their own isn't news to them)
    expect(await page()).toMatchObject({ state: { n: 2, fresh: false } });

    // the shop opens it: nothing waits any more, and the buyer sees it was read
    expect((await mine(one)).data.seen).toBe(false);
    const opened = await theirs(one.code);
    expect(opened.data).toMatchObject({ open: true, hears: false });
    expect(words(opened.data)).toEqual(["buyer: late", "buyer: 大概五点半"]);
    expect([await home(), (await desk()).said, (await list())![one.code].fresh]).toEqual([undefined, undefined, false]);
    expect((await mine(one)).data.seen).toBe(true);

    // it answers: the buyer's phone is told, their order's page and 我的 say so, till they look
    expect(how(await call("POST", `/orders/${one.code}/push`, { do: "on", sub: buyer.sub, lang: "en" }, { tail: one.tail }))).toBe("ok");
    const quiet = await buyer.told();
    const back = await answer(one.code, { ready: "yes" });
    expect(back.status).toBe(201);
    expect(back.data).toMatchObject({ hears: true, seen: false });
    expect(words(back.data)).toEqual(["buyer: late", "buyer: 大概五点半", "shop: yes"]);
    expect((await buyer.told()) - quiet).toBe(1);
    expect(await page()).toMatchObject({ state: { n: 3, fresh: true, last: { byShop: true, ready: "yes" } } });
    const cards = async () => (await call<MinePage>("POST", "/orders/mine", { orders: [{ code: one.code, tail: one.tail }] })).data.orders[0].told;
    expect(await cards()).toBe(true);
    expect(words((await mine(one)).data)).toHaveLength(3);
    expect([await cards(), (await page())!.state!.fresh]).toEqual([undefined, false]);
    expect((await theirs(one.code)).data.seen).toBe(true);
  });

  it("我付好了 (T150): the shop hears it, its lists say so till it's marked paid, and that's the answer", async () => {
    const { slug, id } = await group();
    const [one, two] = [await placed(id), await placed(id)];
    const desk = async () => (await call<DeskPage>("GET", `/my/shops/${slug}/orders`, undefined, LEADER)).data.orders.find((order) => order.code === one.code)!;
    const home = async () => (await call<MyHome>("GET", "/my", undefined, LEADER)).data.shops.find((each) => each.slug === slug)!.talks;
    expect(how(await write(one, { ready: "paid" }))).toBe("ok");
    const claimed = (await desk()).claimed!;
    expect(claimed).toBeGreaterThan(Date.now() - HOUR);
    expect((await call<OrderPage>("GET", `/orders/${one.code}`, undefined, { tail: one.tail })).data.talk!.state).toMatchObject({ saidPaid: claimed, last: { ready: "paid" } });
    // (what's written after it doesn't hide it; and the other order says nothing of the kind)
    expect(how(await write(one, { words: "名字是我先生的" }))).toBe("ok");
    expect((await desk()).claimed).toBe(claimed);
    expect((await call<MyOfferPage>("GET", `/my/offers/${id}`, undefined, LEADER)).data.talks![one.code].saidPaid).toBe(claimed);
    expect(how(await write(two, { ready: "late" }))).toBe("ok");
    expect((await call<MyOfferPage>("GET", `/my/offers/${id}`, undefined, LEADER)).data.talks![two.code]).not.toHaveProperty("saidPaid");
    // said again, and marked paid: nothing of it waits any more
    expect(how(await write(one, { ready: "paid" }))).toBe("ok");
    expect(await home()).toBe(2);
    const order = await desk();
    expect(how(await call("POST", `/my/orders/${one.code}`, { do: "paid", on: true, expectedRev: order.rev, expectedDue: order.due }, LEADER))).toBe("ok");
    expect([await home(), (await desk()).claimed, (await desk()).said]).toEqual([1, undefined, undefined]);
    // …and not marked after all: they still say so, till the shop answers that it isn't in
    const again = await desk();
    expect(how(await call("POST", `/my/orders/${one.code}`, { do: "paid", on: false, expectedRev: again.rev, expectedDue: again.due }, LEADER))).toBe("ok");
    expect((await desk()).claimed).toBeGreaterThanOrEqual(claimed);
    expect(how(await answer(one.code, { ready: "nopay" }))).toBe("ok");
    expect((await desk()).claimed).toBeUndefined();
    const state = async () => (await call<OrderPage>("GET", `/orders/${one.code}`, undefined, { tail: one.tail })).data.talk!.state;
    expect(await state()).toMatchObject({ fresh: true, last: { byShop: true, ready: "nopay" } });
    expect(await state()).not.toHaveProperty("saidPaid");
    // (and they say it again, once it's mended)
    expect(how(await write(one, { ready: "paid" }))).toBe("ok");
    expect((await desk()).claimed).toBeGreaterThanOrEqual(claimed);
  });

  it("is only theirs: the order's own number, and whoever works the shop's orders", async () => {
    const { id } = await group();
    const one = await placed(id);
    await write(one, { words: "只有店家看得到" });
    expect(how(await mine({ ...one, tail: "9999" }))).toBe("404 notfound");
    expect(how(await write({ ...one, tail: "9999" }, { ready: "late" }))).toBe("404 notfound");
    expect(how(await call("GET", `/my/orders/${one.code}/talk`))).toBe("401 signin");
    expect(how(await theirs(one.code, { session: SESSION.visitor }))).toBe("404 notfound");
    expect(how(await answer(one.code, { ready: "yes" }, { session: SESSION.visitor }))).toBe("404 notfound");
    expect(how(await theirs("ZZZZZZ"))).toBe("404 notfound");
    // each side has its own lines
    expect(how(await write(one, { ready: "yes" }))).toBe("400 bad");
    expect(how(await answer(one.code, { ready: "late" }))).toBe("400 bad");
    expect(how(await answer(one.code, { words: "  " }))).toBe("400 bad");
    expect(words((await theirs(one.code)).data)).toEqual(["buyer: 只有店家看得到"]);
  });

  it("a picture is kept before it's sent, seen by the two of them alone, and goes with one message (T162)", async () => {
    const { slug, id } = await group();
    const [one, other] = [await placed(id), await placed(id)];
    const shop = await phone("pictures");
    expect(how(await call("POST", "/my/push", { do: "on", sub: shop.sub, lang: "zh" }, LEADER))).toBe("ok");
    const keep = (order = one) => call<Made>("POST", `/orders/${order.code}/pictures`, picture(), { tail: order.tail });
    const see = (photo: string, who: Sent, order = one, small = "/s") => call<string>("GET", `/orders/${order.code}/pictures/${photo}${small}`, undefined, who);
    const [first, second] = [(await keep()).data.id, (await keep()).data.id];
    expect(first).toMatch(/^[0-9a-f]{32}$/);
    // (not sent yet: its sender's alone)
    expect((await see(first, { tail: one.tail })).data).toBe("private, no-store true");
    expect(how(await see(first, LEADER))).toBe("404 notfound");
    expect((await mine(one)).data.notes).toEqual([]);

    // sent, without a word: both see it, and the lists say it's a picture
    const sent = await write(one, { words: "", photos: [first] });
    expect(sent.status).toBe(201);
    expect(sent.data.notes).toMatchObject([{ byShop: false, words: "", photos: [first] }]);
    for (const small of ["", "/s"]) expect((await see(first, LEADER, one, small)).data).toBe("private, no-store true");
    const desk = (await call<DeskPage>("GET", `/my/shops/${slug}/orders`, undefined, LEADER)).data.orders.find((order) => order.code === one.code)!;
    expect(desk.said).toMatchObject({ words: "", pics: 1 });
    expect((await call<MyOfferPage>("GET", `/my/offers/${id}`, undefined, LEADER)).data.talks![one.code].last).toMatchObject({ pics: 1 });
    expect((await call<OrderPage>("GET", `/orders/${one.code}`, undefined, { tail: one.tail })).data.talk!.state).toMatchObject({ n: 1, last: { pics: 1 } });
    // …till something else is
    expect(how(await write(one, { words: "转了，看截图" }))).toBe("ok");
    expect((await call<OrderPage>("GET", `/orders/${one.code}`, undefined, { tail: one.tail })).data.talk!.state!.last).not.toHaveProperty("pics");

    // nobody else's: another order, a wrong number, a stranger, no sign-in, a name that isn't one
    expect(how(await see(first, { tail: other.tail }, other))).toBe("404 notfound");
    expect(how(await see(first, { tail: "9999" }))).toBe("404 notfound");
    expect(how(await see(first, { session: SESSION.visitor }))).toBe("404 notfound");
    expect(how(await see(first, {}))).toBe("401 signin");
    expect(how(await see("f".repeat(32), LEADER))).toBe("404 notfound");
    expect(how(await see("nothing", LEADER))).toBe("404 notfound");
    // once each, on its own order, by whoever kept it
    expect(how(await write(one, { words: "", photos: [first] }))).toBe("400 photo");
    expect(how(await write(other, { words: "", photos: [second] }))).toBe("400 photo");
    expect(how(await answer(one.code, { words: "", photos: [second] }))).toBe("400 photo");
    expect((await mine(one)).data.notes).toHaveLength(2);

    // the shop sends some of its own
    const door = (await call<Made>("POST", `/my/orders/${one.code}/pictures`, picture(), LEADER)).data.id;
    expect(how(await see(door, { tail: one.tail }))).toBe("404 notfound");
    expect((await answer(one.code, { words: "从这个门进", photos: [door] })).data.notes.at(-1)).toMatchObject({ byShop: true, words: "从这个门进", photos: [door] });
    expect((await see(door, { tail: one.tail })).data).toBe("private, no-store true");
    expect(how(await call("POST", `/my/orders/${one.code}/pictures`, picture(), { session: SESSION.visitor }))).toBe("404 notfound");
    expect(how(await call("POST", `/orders/${one.code}/pictures`, picture(), { tail: "9999" }))).toBe("404 notfound");
    // (what isn't a picture)
    const text = picture();
    text.set("large", new File(["<svg/>"], "large.jpg", { type: "image/jpeg" }));
    expect(how(await call("POST", `/orders/${one.code}/pictures`, text, { tail: one.tail }))).toBe("400 photo");

    // one that never went with a message goes the next day; the rest with what was written
    expect(await clearUnsent(env.DB, Date.now())).toEqual([]);
    expect((await see(second, { tail: one.tail })).data).toBe("private, no-store true");
    expect(await clearUnsent(env.DB, Date.now() + 25 * HOUR)).toContain(second);
    expect(how(await see(second, { tail: one.tail }))).toBe("404 notfound");
    expect((await see(first, LEADER)).data).toBe("private, no-store true");
    await env.DB.prepare("UPDATE order_talks SET at = ? WHERE code = ?").bind(Date.now() - TALK_KEPT - 1, one.code).run();
    const gone = await clearTalks(env.DB, Date.now() - TALK_KEPT);
    expect(gone.sort()).toEqual([first, door].sort());
    expect(how(await see(first, LEADER))).toBe("404 notfound");
    const kept = async () => Promise.all([false, true].map(async (small) => (await env.PHOTOS.get(talkPhotoKey(first, small), "arrayBuffer")) !== null));
    expect(await kept()).toEqual([true, true]);
    await dropTalkPhotos(env, gone);
    expect(await kept()).toEqual([false, false]);
  });

  it("so many pictures a day, and none once the order's over with (T162)", async () => {
    const { id } = await group();
    const one = await placed(id);
    const keep = () => call<Made>("POST", `/orders/${one.code}/pictures`, picture(), { tail: one.tail });
    let kept = 0;
    while (kept < 100 && (await keep()).status === 201) kept++;
    expect(kept).toBeGreaterThanOrEqual(TALK_PICTURES);
    expect(how(await keep())).toBe("429 limit");
    expect(how(await call("POST", `/my/orders/${one.code}/pictures`, picture(), LEADER))).toBe("ok");
    expect(how(await call("POST", `/orders/${one.code}/cancel`, {}, { tail: one.tail }))).toBe("ok");
    await env.DB.prepare("UPDATE orders SET updated_at = ? WHERE code = ?").bind(Date.now() - TALK_AFTER, one.code).run();
    expect(how(await call("POST", `/my/orders/${one.code}/pictures`, picture(), LEADER))).toBe("409 closed");
  });

  it("goes on for so much a day, and ends two weeks after the order does", async () => {
    const { id } = await group();
    const one = await placed(id);
    for (let n = 0; n < TALK_A_DAY; n++) expect((await write(one, { words: `第 ${n} 句` })).status).toBe(201);
    expect(how(await write(one, { words: "还有" }))).toBe("429 limit");
    expect((await answer(one.code, { ready: "no" })).data.notes).toHaveLength(TALK_A_DAY + 1);
    expect(how(await call("POST", `/orders/${one.code}/cancel`, {}, { tail: one.tail }))).toBe("ok");
    expect((await mine(one)).data.open).toBe(true);
    await env.DB.prepare("UPDATE orders SET updated_at = ? WHERE code = ?").bind(Date.now() - TALK_AFTER, one.code).run();
    expect((await mine(one)).data).toMatchObject({ open: false, notes: { length: TALK_A_DAY + 1 } });
    expect(how(await answer(one.code, { ready: "yes" }))).toBe("409 closed");
    // …and what was written goes in time, all of it together
    await clearTalks(env.DB, Date.now() - TALK_KEPT);
    expect((await mine(one)).data.notes).toHaveLength(TALK_A_DAY + 1);
    await env.DB.prepare("UPDATE order_talks SET at = ? WHERE code = ?").bind(Date.now() - TALK_KEPT - 1, one.code).run();
    await clearTalks(env.DB, Date.now() - TALK_KEPT);
    expect((await mine(one)).data.notes).toEqual([]);
  });

  it("an example shop answers by itself, and nobody who looks around it reads a visitor's words", async () => {
    const { slug, id } = await group(true);
    const one = await placed(id);
    const shop = await phone("demo");
    expect(how(await call("POST", "/my/push", { do: "on", sub: shop.sub, lang: "zh" }, LEADER))).toBe("ok");
    expect(words((await write(one, { words: "我家的事" })).data)).toEqual(["buyer: 我家的事"]);
    expect(words((await mine(one)).data)).toEqual(["buyer: 我家的事", "shop: demo"]);
    await write(one, { ready: "late" });
    expect(await shop.told()).toBe(0);
    const look: Sent = { session: `tuan-look--${slug}` };
    const seen = (await theirs(one.code, look)).data;
    expect(seen.notes.map((note) => [note.words, note.ready, note.hid ?? false])).toEqual([["", null, true], ["", "demo", false], ["", "late", false], ["", "demo", false]]);
    expect(JSON.stringify((await call("GET", `/my/offers/${id}`, undefined, look)).data)).not.toContain("我家的事");
    expect(how(await answer(one.code, { ready: "yes" }, look))).toBe("409 demo");
    // (nor sees what they sent, T162)
    const photo = (await call<Made>("POST", `/orders/${one.code}/pictures`, picture(), { tail: one.tail })).data.id;
    expect(how(await write(one, { words: "", photos: [photo] }))).toBe("ok");
    const { notes } = (await theirs(one.code, look)).data;
    expect(notes.find((note) => note.hid && note.at === notes.at(-2)!.at)).toMatchObject({ words: "", hid: true });
    for (const path of [`/my/orders/${one.code}/talk`, `/my/offers/${id}`, `/my/shops/${slug}/orders`]) expect(JSON.stringify((await call("GET", path, undefined, look)).data), path).not.toMatch(new RegExp(`${photo}|"pics"`));
    expect(how(await call("GET", `/orders/${one.code}/pictures/${photo}`, undefined, look))).toBe("409 demo");
    expect(how(await call("POST", `/my/orders/${one.code}/pictures`, picture(), look))).toBe("409 demo");
  });

  it("mails a shop whose phones are told of nothing, once a message has been unread ten minutes: once a day, and never the words", async () => {
    const mails = async () => ((await (await env.ROOMS.fetch("https://rooms.test/test/mails")).json()) as { to: string; subject: string; text: string; link?: string }[]).filter((one) => one.subject.includes("留言"));
    // (in the day's last half hour it would be tomorrow before the end of this: an hour earlier, then)
    if (vancouverDay(Date.now() + 3 * TALK_WAIT_MS) !== vancouverDay(Date.now())) vi.useFakeTimers({ toFake: ["Date"], now: Date.now() - HOUR });
    const { slug, id } = await group(false, ["visitor@example.com"]);
    const [one, two] = [await placed(id), await placed(id)];
    await write(one, { words: "只有店家看得到的话" });
    const now = Date.now();
    await mails();
    expect(await notifyTalks(env, now)).toBe("none");
    await write(two, { ready: "late" });
    expect(await notifyTalks(env, now + TALK_WAIT_MS + 60_000)).toBe("sent");
    const [mail, ...more] = await mails();
    expect(more).toEqual([]);
    expect(mail).toMatchObject({ to: "visitor@example.com", link: `https://changle.ca/tuan/my/orders?shop=${slug}` });
    expect(mail.subject).toContain("有 2 位顾客留言 · 2 customers wrote to you");
    expect(mail.text).toContain(`第 ${one.seq} 单：王小美`);
    expect(mail.text).not.toContain("只有店家看得到的话");
    // once a day; and one that's been read is nobody's news
    await write(one, { words: "还在吗" });
    expect(await notifyTalks(env, now + 3 * TALK_WAIT_MS)).toBe("none");
    // a shop with a phone that's told is left to it, and an example shop is nobody's
    const told = await group();
    const theirs = await placed(told.id);
    expect(how(await call("POST", "/my/push", { do: "on", sub: (await phone("mail")).sub, lang: "zh" }, LEADER))).toBe("ok");
    await write(theirs, { ready: "late" });
    expect(await notifyTalks(env, now + 2 * TALK_WAIT_MS)).toBe("none");
    expect(await mails()).toEqual([]);
    expect(talksNotice("小店", Array.from({ length: 7 }, (_, n) => ({ seq: n + 1, name: `顾客${n}` })))).toMatchObject({ subject: "温村好物 有 7 位顾客留言 · 7 customers wrote to you · 小店", text: expect.stringMatching(/第 5 单：顾客4\n还有 2 位没列出来。[\s\S]*2 more not listed here\./) });
  });

  /** An example shop with goods of its own on its shelf. */
  async function example(): Promise<{ slug: string; id: string }> {
    const { slug } = await group(true);
    const made = await call<Made>("POST", `/my/shops/${slug}/store`, {}, LEADER);
    expect(how(made)).toBe("ok");
    const { offer, revision } = (await call<MyOfferDoc>("GET", `/my/offers/${made.data.id}/doc`, undefined, LEADER)).data;
    expect(how(await call("POST", `/my/offers/${made.data.id}/doc`, { ...offerDoc(Date.now()), title: offer.title, note: "", deals: [], slots: null, revision, open: true }, LEADER))).toBe("ok");
    return { slug, id: made.data.id };
  }
  it("two of an example shop's own sample orders come with something written on them (0091_talks)", async () => {
    const { slug, id } = await example();
    // (a sample is one its own people place there; a visitor's isn't one, wherever it stands)
    const orders = [await placed(id, LEADER), await placed(id, LEADER), await placed(id, LEADER), await placed(id)];
    for (const one of statements(m0091).filter((sql) => /^\s*INSERT/.test(sql))) await env.DB.prepare(one).run();
    const look: Sent = { session: `tuan-look--${slug}` };
    const desk = (await call<DeskPage>("GET", `/my/shops/${slug}/orders`, undefined, look)).data.orders;
    expect(desk.flatMap((one) => (one.said ? [[one.seq, one.said.ready]] : []))).toEqual([[2, "late"]]);
    expect((await call<MyHome>("GET", "/my", undefined, look)).data.shops[0].talks).toBe(1);
    expect((await Promise.all(orders.map(async (one) => words((await theirs(one.code, look)).data))))).toEqual([[], ["buyer: late"], ["buyer: 我大概到得早一点，可以先来取吗？", "shop: yes"], []]);
    expect((await theirs(orders[2].code, look)).data.seen).toBe(true);
  });

  it("…and one whose buyer says they've paid (0094_said_paid): the last that waits for its money, with nothing written on it", async () => {
    const { slug, id } = await example();
    const orders = [await placed(id, LEADER), await placed(id, LEADER), await placed(id, LEADER), await placed(id, LEADER), await placed(id)];
    // (the third has been written on, the fourth isn't confirmed, the fifth is a visitor's)
    for (const at of [0, 1, 2, 4]) expect(how(await call("POST", `/my/orders/${orders[at].code}`, { do: "confirm" }, LEADER))).toBe("ok");
    expect(how(await write(orders[2], { ready: "late" }))).toBe("ok");
    for (const one of statements(m0094).filter((sql) => /^\s*INSERT/.test(sql))) await env.DB.prepare(one).run();
    const look: Sent = { session: `tuan-look--${slug}` };
    const desk = (await call<DeskPage>("GET", `/my/shops/${slug}/orders`, undefined, look)).data.orders;
    expect(desk.flatMap((one) => (one.claimed ? [one.seq] : []))).toEqual([2]);
    expect(words((await theirs(orders[1].code, look)).data)).toEqual(["buyer: paid"]);
    expect((await call<MyHome>("GET", "/my", undefined, look)).data.shops[0].claims).toBe(1);
  });
});
