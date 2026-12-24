// 评价：来过的、定做的也能评 (T100): a time booked and over, whoever walked in and has just paid, and something made to
// order, each reviewed once by whoever had it. The rules (src/engine/review.ts), then the Worker with a local D1.
// 顾客名单 of such places (T101): times booked and things made to order make customers as orders do, and what a shop notes
// about one is on its board and on what they asked for. Made-up people only.
import { env } from "cloudflare:workers";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { TAIL_HEADER, type ApiError, type BoardMoved, type BoardPage, type BookingPage, type BookingSetup, type CodesSetup, type CustomPage, type CustomSetup, type CustomersPage, type GiftsPage, type HelpersPage, type HomePage, type Made, type MyBookingsPage, type MyHome, type MyCustomsPage, type MyReview, type PublicReview, type ReviewsPage, type ShopCustomPage, type ShopPage, type TablePage } from "../src/api";
import type { BookingPlan } from "../src/engine/booking";
import type { CustomPlan } from "../src/engine/custom";
import { makeCode } from "../src/engine/ids";
import { visitAskMessage } from "../src/engine/push";
import { REVIEW_ASK_AFTER_MS, REVIEW_ASK_WITHIN_MS, VISIT_LEAST_MS, visitKind, visitShut } from "../src/engine/review";
import { vancouverDay } from "../src/engine/time";
import { markVisitsAsked, visitsDue } from "../src/server/store";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { sameAsCounted, talliesHold } from "./holds";
import { JPEG_BASE64 } from "./photo";

const MIN = 60_000;
const DAY = 86_400_000;
const HALL: BookingPlan = {
  on: true,
  unit: "table",
  kinds: [{ id: "pool", name: "中式八球", note: "", count: 3, price: 1800, seats: 6, minutes: null }],
  shared: 0,
  week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })),
  shut: [],
  step: 30,
  least: 60,
  most: 240,
  lead: 0,
  ahead: 14,
  hold: 15,
  gap: 0,
  ask: false,
  live: true,
  line: false,
  address: "",
  note: "",
};
const CAKES: CustomPlan = {
  on: true,
  kinds: [{ id: "cake", name: "定制蛋糕", note: "", from: 6800, photos: [], asks: [] }],
  week: Array.from({ length: 7 }, () => true),
  shut: [],
  lead: 1,
  ahead: 60,
  most: 0,
  deposit: 0,
  pickup: true,
  delivery: false,
  address: "",
  note: "",
};

describe("a visit that may be reviewed", () => {
  it("is over: they came and left, or have what was made; never one called off, or missed", () => {
    expect((["new", "confirmed", "here", "done", "noshow", "cancelled"] as const).map(visitShut)).toEqual(["notyet", "notyet", "notyet", null, "cancelled", "cancelled"]);
    expect((["quoted", "agreed", "making", "ready", "declined"] as const).map(visitShut)).toEqual(["notyet", "notyet", "notyet", "notyet", "cancelled"]);
    expect(["b:ABC234", "c:ABC234", "ABC234", ""].map(visitKind)).toEqual(["booking", "custom", null, null]);
  });
  it("is asked about with the place and what it was, and leads to its own page", () => {
    expect(visitAskMessage("zh", "b:ABC234", { code: "ABC234", what: "中式八球", shop: "八号台球" })).toEqual({ t: "这次来得怎么样？", b: "八号台球 · 中式八球 · 点一下写评价", u: "/tuan/b/ABC234?review=1", g: "review-b:ABC234" });
    expect(visitAskMessage("en", "c:ABC234", { code: "ABC234", what: "Cake", shop: "Cloud" })).toEqual({ t: "How did it turn out?", b: "Cloud · Cake · Tap to review it", u: "/tuan/c/ABC234?review=1", g: "review-c:ABC234" });
  });
});

// ---------- the Worker ----------

let nth = 0;
// (whatever the tests did, what is kept is what counting again gives: T104)
afterAll(talliesHold);

let network = "";
beforeEach(() => {
  network = `198.51.107.${++nth}`;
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
  const data = (await res.json()) as T;
  if (method === "GET") sameAsCounted(path, session, data);
  return { status: res.status, data };
}
const said = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);
const key = () => makeCode(() => Math.random(), 24);
const LEADER: Sent = { session: SESSION.leader };
const OWNER: Sent = { session: SESSION.owner };
const picture = (bytes = Uint8Array.from(atob(JPEG_BASE64), (c) => c.charCodeAt(0))) => {
  const form = new FormData();
  for (const size of ["large", "small"]) form.set(size, new File([bytes], `${size}.jpg`, { type: "image/jpeg" }));
  return form;
};

async function shop(more: { demo?: boolean; codes?: boolean } = {}): Promise<{ slug: string; mark: string }> {
  const slug = `visit-${makeCode(() => Math.random(), 8, true)}`;
  expect(said(await call<Made>("POST", "/admin/shops", { slug, demo: more.demo === true, name: "八号台球", kind: "play", contact: "微信 hall", pay: "现金", listed: true, members: ["leader@example.com"] }, OWNER))).toBe("ok");
  expect(said(await call<BookingSetup>("POST", `/my/shops/${slug}/booking`, HALL, LEADER))).toBe("ok");
  const made = await call<CodesSetup>("POST", `/my/shops/${slug}/codes`, { on: true, menu: [{ id: "coke", name: "可乐", price: 250 }] }, LEADER);
  return { slug, mark: made.data.codes!.mark };
}
const slot = () => Math.ceil((Date.now() + 5 * MIN) / (30 * MIN)) * 30 * MIN;
const book = async (slug: string, name = "王小明", phone = "604-555-0101") => {
  const made = await call<BookingPage>("POST", `/shops/${slug}/bookings`, { key: key(), kind: "pool", at: slot(), minutes: 60, people: 2, name, phone });
  expect(said(made)).toBe("ok");
  return made.data.booking.code;
};
const act = async (code: string, ...moves: string[]) => {
  for (const move of moves) expect(said(await call<BoardMoved>("POST", `/my/bookings/${code}`, { do: move }, LEADER))).toBe("ok");
};
const mine = async (code: string, tail = "0101") => (await call<BookingPage>("GET", `/bookings/${code}`, undefined, { tail })).data;
const say = (code: string, review: object, tail = "0101") => call<BookingPage>("POST", `/bookings/${code}/review`, review, { tail });

describe("a time booked", () => {
  it("is reviewed once it's over, once, by whoever booked it; it shows on the shop's page, its card and its people's list, and is answered there", async () => {
    const { slug } = await shop();
    const code = await book(slug);
    expect(await mine(code)).not.toHaveProperty("mayReview");
    expect(said(await say(code, { stars: 5 }))).toBe("409 notyet");
    await act(code, "here");
    expect(said(await say(code, { stars: 5 }))).toBe("409 notyet");
    await act(code, "done");
    expect(await mine(code)).toMatchObject({ review: null, mayReview: true });
    const held = async () => (await call<MyBookingsPage>("POST", "/bookings/mine", { bookings: [{ code, tail: "0101" }] })).data.bookings[0];
    expect((await held()).mayReview).toBe(true);
    // (only with their own last four, and with stars)
    expect(said(await say(code, { stars: 5 }, "0199"))).toBe("404 notfound");
    expect(said(await say(code, { words: "很好" }))).toBe("400 bad");
    const done = await say(code, { stars: 5, words: "台面很平，灯也亮" });
    expect(done.status).toBe(201);
    expect(done.data).toMatchObject({ booking: { code, status: "done" }, mayReview: false, review: { stars: 5, words: "台面很平，灯也亮", name: "王*明", goods: "中式八球", of: "booking" } });
    expect(said(await say(code, { stars: 1 }))).toBe("409 reviewed");
    expect((await held()).mayReview).toBe(false);

    const page = (await call<ShopPage>("GET", `/shops/${slug}`)).data;
    expect(page.reviews).toMatchObject({ stars: null, count: 1, latest: [{ stars: 5, of: "booking", goods: "中式八球", name: "王*明" }] });
    expect(JSON.stringify(page.reviews)).not.toMatch(new RegExp(`${code}|王小明|0101`));
    expect((await call<HomePage>("GET", "/home")).data.shops.find((one) => one.slug === slug)?.reviews).toBe(1);
    // its people answer it by its own name
    const list = async () => (await call<{ reviews: MyReview[] }>("GET", `/my/shops/${slug}/reviews`, undefined, LEADER)).data.reviews;
    const [one] = await list();
    expect(one).toMatchObject({ code: one.ref, of: "booking", reply: "" });
    expect((await call<MyReview>("POST", `/my/reviews/${one.code}`, { reply: "谢谢，下次还来" }, LEADER)).data.reply).toBe("谢谢，下次还来");
    expect((await mine(code)).review).toMatchObject({ reply: "谢谢，下次还来" });
    expect(said(await call("POST", `/my/reviews/${one.code}`, { reply: "x" }, { session: SESSION.helper2 }))).toBe("404 notfound");
    // the site's owner takes it down
    expect(said(await call("POST", `/my/reviews/${one.code}`, { hidden: true }, LEADER))).toBe("403 forbidden");
    expect((await call<MyReview>("POST", `/my/reviews/${one.code}`, { hidden: true }, OWNER)).data.hidden).toBe(true);
    expect((await call<ShopPage>("GET", `/shops/${slug}`)).data.reviews.count).toBe(0);
    expect((await list())[0].hidden).toBe(true);
  });

  it("adds up with the others, and is found helpful like them", async () => {
    const { slug } = await shop();
    for (const [n, stars] of [[1, 5], [2, 4], [3, 5]]) {
      const code = await book(slug, "李雷", `604555010${n}`);
      await act(code, "here", "done");
      expect(said(await say(code, { stars, words: `第 ${n} 次` }, `010${n}`))).toBe("ok");
    }
    const { reviews } = (await call<ReviewsPage>("GET", `/shops/${slug}/reviews`)).data;
    expect(reviews.map((one: PublicReview) => one.stars)).toEqual([5, 4, 5]);
    expect((await call<ShopPage>("GET", `/shops/${slug}`)).data.reviews.stars).toBe(4.7);
    expect((await call<{ helpful: number }>("POST", `/reviews/${reviews[1].ref}/helpful`, { voter: "voterbbbbbbbbbbbbbb", on: true })).data.helpful).toBe(1);
    expect((await call<ReviewsPage>("GET", `/shops/${slug}/reviews?sort=helpful&skip=0`)).data.reviews[0].ref).toBe(reviews[1].ref);
  });

  it("isn't, where they didn't come or called it off; nor at an example shop", async () => {
    const { slug } = await shop();
    const missed = await book(slug);
    await act(missed, "noshow");
    expect(said(await say(missed, { stars: 1 }))).toBe("409 cancelled");
    expect(await mine(missed)).not.toHaveProperty("mayReview");
    const off = await book(slug, "李雷", "604-555-0102");
    expect(said(await call("POST", `/bookings/${off}`, { do: "cancel" }, { tail: "0102" }))).toBe("ok");
    expect(said(await say(off, { stars: 1 }, "0102"))).toBe("409 cancelled");
    const demo = await shop({ demo: true });
    // (its evening is made up, and may be full)
    let code = "";
    for (let later = 0; !code && later < 40; later++) code = (await call<BookingPage>("POST", `/shops/${demo.slug}/bookings`, { key: key(), kind: "pool", at: slot() + later * 30 * MIN, minutes: 60, people: 2, name: "王小明", phone: "604-555-0103" })).data.booking?.code ?? "";
    await env.DB.prepare("UPDATE bookings SET status = 'done', done_at = ? WHERE code = ?").bind(Date.now(), code).run();
    expect(await mine(code, "0103")).not.toHaveProperty("mayReview");
    expect(said(await say(code, { stars: 5 }, "0103"))).toBe("409 demo");
  });

  it("has its pictures sent first, and only its own", async () => {
    const { slug } = await shop();
    const [first, second] = [await book(slug), await book(slug, "李雷", "604-555-0102")];
    const send = (code: string, tail: string) => call<Made>("POST", `/bookings/${code}/shots`, picture(), { tail });
    expect(said(await send(first, "0101"))).toBe("409 notyet");
    await act(first, "here", "done");
    await act(second, "here", "done");
    const { id } = (await send(first, "0101")).data;
    expect((await send(first, "0101")).data.id).toBe(id);
    expect(said(await say(second, { stars: 5, photos: [id] }, "0102"))).toBe("400 photo");
    expect((await say(first, { stars: 5, photos: [id] })).data.review?.photos).toEqual([id]);
    expect(said(await send(first, "0101"))).toBe("409 reviewed");
    expect((await call<ShopPage>("GET", `/shops/${slug}`)).data.reviews.shots).toBe(1);
  });
});

describe("whoever walked in", () => {
  it("says how it was from the table's page as the bill is closed: once, for that visit, and nobody's name", async () => {
    const { slug, mark } = await shop();
    const ref = `${mark}-pool-2`;
    const table = async () => (await call<TablePage>("GET", `/shops/${slug}/table/${ref}`)).data;
    const rate = (review: object) => call<TablePage>("POST", `/shops/${slug}/table/${ref}`, { key: key(), what: "review", ...review });
    const code = (await call<BoardMoved>("POST", `/my/shops/${slug}/bookings`, { key: key(), kind: "pool", place: 2, walkin: true }, LEADER)).data.booking.code;
    expect(said(await rate({ stars: 5, at: Date.now() }))).toBe("409 notyet");
    await env.DB.prepare("UPDATE bookings SET at = at - 4000000, here_at = here_at - 4000000 WHERE code = ?").bind(code).run();
    await act(code, "done");
    const { over } = await table();
    expect(over).toMatchObject({ stars: null });
    expect(said(await rate({ stars: 0, at: over!.at }))).toBe("400 bad");
    // (the visit they saw, not another)
    expect(said(await rate({ stars: 5, at: over!.at - 1 }))).toBe("409 notyet");
    const done = await rate({ stars: 4, words: "可乐送得很快", photos: ["a".repeat(32)], at: over!.at });
    expect(done.status).toBe(201);
    expect(done.data.over).toMatchObject({ stars: 4 });
    expect(said(await rate({ stars: 1, at: over!.at }))).toBe("409 reviewed");
    expect((await call<ShopPage>("GET", `/shops/${slug}`)).data.reviews.latest).toMatchObject([{ stars: 4, words: "可乐送得很快", name: "", goods: "中式八球", of: "booking", photos: [] }]);
  });

  it("not who only sat down and got up again", async () => {
    const { slug, mark } = await shop();
    const code = (await call<BoardMoved>("POST", `/my/shops/${slug}/bookings`, { key: key(), kind: "pool", place: 1, walkin: true }, LEADER)).data.booking.code;
    await env.DB.prepare("UPDATE bookings SET here_at = here_at - ? WHERE code = ?").bind(VISIT_LEAST_MS - MIN, code).run();
    await act(code, "done");
    const { over } = (await call<TablePage>("GET", `/shops/${slug}/table/${mark}-pool-1`)).data;
    expect(over).not.toBeNull();
    expect(over).not.toHaveProperty("stars");
    expect(said(await call("POST", `/shops/${slug}/table/${mark}-pool-1`, { key: key(), what: "review", stars: 5, at: over!.at }))).toBe("409 notyet");
  });
});

describe("something made to order", () => {
  it("is reviewed once they have it, with a picture anyone may see", async () => {
    const { slug } = await shop();
    expect(said(await call<CustomSetup>("POST", `/my/shops/${slug}/custom`, CAKES, LEADER))).toBe("ok");
    const asked = await call<CustomPage>("POST", `/shops/${slug}/customs`, { key: key(), kind: "cake", answers: {}, words: "一只小兔子", day: vancouverDay(Date.now() + 5 * DAY), how: "pickup", name: "王小美", phone: "604-555-0104" });
    expect(said(asked)).toBe("ok");
    const { code } = asked.data.custom;
    const rate = (review: object) => call<CustomPage>("POST", `/customs/${code}/review`, review, { tail: "0104" });
    const does = async (move: object) => expect(said(await call<ShopCustomPage>("POST", `/my/customs/${code}`, move, LEADER))).toBe("ok");
    await does({ do: "quote", price: 8800, deposit: 0, words: "", days: 3 });
    expect(said(await call("POST", `/customs/${code}`, { do: "agree", price: 8800 }, { tail: "0104" }))).toBe("ok");
    expect(said(await rate({ stars: 5 }))).toBe("409 notyet");
    for (const step of ["making", "ready", "done"]) await does({ do: step });
    const held = async () => (await call<MyCustomsPage>("POST", "/customs/mine", { customs: [{ code, tail: "0104" }] })).data.customs[0].mayReview;
    expect(await held()).toBe(true);
    const { id } = (await call<Made>("POST", `/customs/${code}/shots`, picture(), { tail: "0104" })).data;
    expect((await rate({ stars: 5, words: "和图上一模一样", photos: [id] })).data).toMatchObject({ mayReview: false, review: { stars: 5, of: "custom", goods: "定制蛋糕", name: "王*美", photos: [id] } });
    expect(await held()).toBe(false);
    expect((await call<ShopPage>("GET", `/shops/${slug}`)).data.reviews).toMatchObject({ count: 1, shots: 1, latest: [{ of: "custom", goods: "定制蛋糕" }] });
  });
});

describe("评价提醒", () => {
  it("is of visits over three hours or more and not long ago, with a number and no review; each once", async () => {
    const { slug } = await shop();
    const now = Date.now();
    const ended = async (name: string, phone: string, ago: number) => {
      const code = await book(slug, name, phone);
      await act(code, "here", "done");
      await env.DB.prepare("UPDATE bookings SET done_at = ? WHERE code = ?").bind(now - ago, code).run();
      return code;
    };
    const due = await ended("王小明", "604-555-0121", REVIEW_ASK_AFTER_MS + MIN);
    await ended("李雷", "604-555-0122", REVIEW_ASK_AFTER_MS - MIN);
    await ended("韩梅", "604-555-0123", REVIEW_ASK_WITHIN_MS + MIN);
    const reviewed = await ended("小松", "604-555-0124", REVIEW_ASK_AFTER_MS + 2 * MIN);
    expect(said(await say(reviewed, { stars: 5 }, "0124"))).toBe("ok");
    // (nobody to ask: walked in, no number)
    const walked = (await call<BoardMoved>("POST", `/my/shops/${slug}/bookings`, { key: key(), kind: "pool", walkin: true }, LEADER)).data.booking.code;
    await act(walked, "done");
    await env.DB.prepare("UPDATE bookings SET done_at = ? WHERE code = ?").bind(now - REVIEW_ASK_AFTER_MS - MIN, walked).run();
    const ours = async () => (await visitsDue(env.DB, now, 100)).filter((one) => one.shop === "八号台球" && [due, reviewed, walked].includes(one.code));
    const found = await ours();
    expect(found).toEqual([{ visit: `b:${due}`, code: due, what: "中式八球", shop: "八号台球" }]);
    await markVisitsAsked(env.DB, found, now);
    expect(await ours()).toEqual([]);
    await markVisitsAsked(env.DB, [], now);
  });
});

describe("顾客名单 of a place people come to", () => {
  const list = async (slug: string) => (await call<CustomersPage>("GET", `/my/shops/${slug}/customers`, undefined, LEADER)).data;
  const note = (slug: string, number: string, body: object, sent: Sent = LEADER) => call("POST", `/my/shops/${slug}/customers/${number}`, body, sent);

  it("has everybody who booked and wasn't a no: how often they came, what they paid, and those still on their way", async () => {
    const { slug } = await shop();
    const first = await book(slug, "王小明", "604-555-0131");
    await act(first, "here", "done");
    expect(said(await call("POST", `/my/bookings/${first}`, { do: "charge", amount: 3600 }, LEADER))).toBe("ok");
    const again = await book(slug, "小明", "(604) 555-0131");
    await act(again, "here");
    await book(slug, "李阿姨", "604-555-0132");
    const missed = await book(slug, "赵六", "604-555-0133");
    await act(missed, "noshow");
    const page = await list(slug);
    expect({ total: page.total, again: page.again }).toEqual({ total: 2, again: 1 });
    expect(page.customers.map(({ key, name, orders, visits, made, coming, spent }) => ({ key, name, orders, visits, made, coming, spent }))).toEqual(
      expect.arrayContaining([
        { key: "6045550131", name: "小明", orders: 0, visits: 2, made: 0, coming: false, spent: 3600 },
        { key: "6045550132", name: "李阿姨", orders: 0, visits: 0, made: 0, coming: true, spent: 0 },
      ]),
    );
    expect(page.customers).toHaveLength(2);
    // a coupon is for goods, and goes to a phone with an order: it says it reaches nobody here
    const gifts = `/my/shops/${slug}/gifts`;
    expect((await call<GiftsPage>("GET", gifts, undefined, LEADER)).data.buyers).toEqual({ all: 0, again: 0, recent: 0 });
  });

  it("notes about one are on the board, for those who may see customers", async () => {
    const { slug } = await shop();
    const code = await book(slug, "王小明", "604-555-0134");
    expect(said(await note(slug, "6045550199", { note: "", tags: ["VIP"] }))).toBe("404 notfound");
    expect(said(await note(slug, "6045550134", { note: "喜欢靠窗那张", tags: ["VIP", "教练"] }))).toBe("ok");
    const board = async (sent: Sent) => (await call<BoardPage>("GET", `/my/shops/${slug}/bookings`, undefined, sent)).data;
    expect((await board(LEADER)).notes).toEqual({ "6045550134": { note: "喜欢靠窗那张", tags: ["VIP", "教练"] } });
    expect(said(await call<HelpersPage>("POST", `/my/shops/${slug}/helpers`, { do: "add", email: "helper@example.com", rights: ["handle"] }, LEADER))).toBe("ok");
    const theirs = await board({ session: SESSION.helper });
    expect(theirs.bookings.some((one) => one.code === code)).toBe(true);
    expect(theirs.notes).toEqual({});
    expect(JSON.stringify(await mine(code, "0134"))).not.toMatch(/靠窗|教练/);
    // whoever didn't come has one too: it's worth writing down
    await act(code, "noshow");
    expect(said(await note(slug, "6045550134", { note: "放过一次鸽子", tags: [] }))).toBe("ok");
  });

  it("counts what was made for them once they've said yes, and their order's page has the note", async () => {
    const { slug } = await shop();
    expect(said(await call<CustomSetup>("POST", `/my/shops/${slug}/custom`, CAKES, LEADER))).toBe("ok");
    const { code } = (await call<CustomPage>("POST", `/shops/${slug}/customs`, { key: key(), kind: "cake", answers: {}, words: "一只小兔子", day: vancouverDay(Date.now() + 5 * DAY), how: "pickup", name: "王小美", phone: "604-555-0135" })).data.custom;
    expect((await list(slug)).customers).toMatchObject([{ key: "6045550135", made: 0, coming: false, spent: 0 }]);
    expect(said(await call("POST", `/my/customs/${code}`, { do: "quote", price: 8800, deposit: 0, words: "", days: 3 }, LEADER))).toBe("ok");
    expect(said(await call("POST", `/customs/${code}`, { do: "agree", price: 8800 }, { tail: "0135" }))).toBe("ok");
    expect((await list(slug)).customers).toMatchObject([{ key: "6045550135", name: "王小美", made: 1, spent: 8800 }]);
    const page = async () => (await call<ShopCustomPage>("GET", `/my/customs/${code}`, undefined, LEADER)).data;
    expect((await page()).about).toBeNull();
    expect(said(await note(slug, "6045550135", { note: "对花生过敏的朋友一起来", tags: ["熟客"] }))).toBe("ok");
    expect((await page()).about).toEqual({ note: "对花生过敏的朋友一起来", tags: ["熟客"] });
    expect(said(await call("POST", `/my/customs/${code}`, { do: "cancel", words: "" }, LEADER))).toBe("ok");
    expect((await list(slug)).customers).toEqual([]);
  });
});

describe("勋章 and 回头客 of a place people come to (T105)", () => {
  const badges = async (slug: string) => (await call<MyHome>("GET", "/my", undefined, LEADER)).data.shops.find((one) => one.slug === slug)!.badges!;
  const levels = async (slug: string) => Object.fromEntries((await badges(slug)).map(({ id, level }) => [id, level]));

  it("are earned by visits and what they came to, not by goods it never lists; a regular is whoever came twice", async () => {
    const { slug } = await shop();
    expect(await levels(slug)).toEqual({ health: 0, sales: 0, visits: 0, stars: 0, regulars: 0, years: 0 });
    // somebody who booked, and a table opened on the spot: each counts once it's over
    const first = await book(slug, "王小明", "604-555-0136");
    await act(first, "here");
    expect((await badges(slug)).find((one) => one.id === "visits")).toMatchObject({ level: 0, next: { need: 1, have: 0 } });
    await act(first, "done");
    const walked = (await call<BoardMoved>("POST", `/my/shops/${slug}/bookings`, { key: key(), kind: "pool", walkin: true }, LEADER)).data.booking.code;
    await act(walked, "done");
    expect(said(await call("POST", `/my/bookings/${first}`, { do: "charge", amount: 120_000 }, LEADER))).toBe("ok");
    expect((await badges(slug)).find((one) => one.id === "visits")).toMatchObject({ level: 1, next: { need: 100, have: 2 } });
    expect(await levels(slug)).toMatchObject({ sales: 1 });
    const regulars = async () => (await badges(slug)).find((one) => one.id === "regulars")!.next!.have;
    expect(await regulars()).toBe(0);
    await act(await book(slug, "小明", "(604) 555-0136"), "here", "done");
    expect(await regulars()).toBe(1);
    // buyers see the ones it has, on its page
    expect((await call<ShopPage>("GET", `/shops/${slug}`)).data.badges).toEqual([{ id: "sales", level: 1, top: 4 }, { id: "visits", level: 1, top: 4 }]);
    // ended by mistake and taken back: they're still here, so it isn't one yet
    await act(walked, "back");
    expect((await badges(slug)).find((one) => one.id === "visits")!.next).toEqual({ need: 100, have: 2 });
  });

  it("an example hall has made-up ones: nobody has really been there", async () => {
    const { slug } = await shop({ demo: true });
    const page = (await call<ShopPage>("GET", `/shops/${slug}`)).data;
    expect(page.badges).toEqual(expect.arrayContaining([{ id: "visits", level: 2, top: 4 }, { id: "regulars", level: 1, top: 3 }]));
    expect(page.again).toBe(33);
  });
});
