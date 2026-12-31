// 定制 (T83): the rules (src/engine/custom.ts), then the Worker with a local D1: a cake shop's plan, someone
// asking with a picture, the price, the yes, two after the last cake of a day at once, and who may see what.
import { env } from "cloudflare:workers";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { TAIL_HEADER, type ApiError, type CustomOffer, type CustomPage, type CustomSetup, type CustomsPage, type HomePage, type Made, type MyCustomsPage, type MyHome, type PushState, type ReportPage, type ShopCustomPage, type ShopPage, type WordsPage } from "../src/api";
import { customDays, customFrom, customOver, customBack, customGot, customOwed, customPlanIn, customRef, CUSTOMS_PER_PHONE, daysTo, deskPart, exampleMove, moveCustom, quoteOver, readCustom, readCustomMove, readCustomNote, readCustomPlan, sampleCustoms, type CustomMove, type CustomPlan, type CustomRequest } from "../src/engine/custom";
import { makeCode } from "../src/engine/ids";
import { customNotice } from "../src/engine/notice";
import { customMessage, shopCustomMessage } from "../src/engine/push";
import { vancouverDay } from "../src/engine/time";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { sameAsCounted, talliesHold, triesAt } from "./holds";
import { JPEG_BASE64 } from "./photo";

const DAY = 86_400_000;
/** A home bakery: cakes to order from $68, three days ahead, none on Mondays, two a day, half of it down. */
const CAKES: CustomPlan = {
  on: true,
  kinds: [
    {
      id: "cake",
      name: "定制蛋糕",
      note: "图案可以照着你的图来做",
      from: 6800,
      photos: [],
      asks: [
        { id: "size", kind: "one", name: "尺寸", must: true, choices: [{ name: "6 寸", add: 0 }, { name: "8 寸", add: 2000 }] },
        { id: "extra", kind: "many", name: "加点什么", must: false, choices: [{ name: "蜡烛", add: 0 }, { name: "金箔", add: 500 }, { name: "鲜花", add: 1200 }] },
        { id: "says", kind: "text", name: "蛋糕上写什么", must: false, choices: [] },
      ],
    },
    { id: "cookie", name: "定制饼干", note: "", from: null, photos: [], asks: [] },
  ],
  lead: 3,
  ahead: 60,
  week: [true, false, true, true, true, true, true],
  shut: [],
  most: 2,
  deposit: 50,
  pickup: true,
  delivery: true,
  address: "123 Example St, Burnaby",
  note: "取货前一天会联系你",
};
// Saturday, 26 December 2026, noon in Vancouver
const NOW = Date.parse("2026-12-26T19:00:00Z");
const [cake] = CAKES.kinds;
const [size, extra, says] = cake.asks;
const request = (more: Partial<CustomRequest> = {}): CustomRequest => ({
  code: "ABC234", shopId: "s", kind: "cake", what: "定制蛋糕", answers: [], words: "一只小兔子", photos: [], like: [], day: "2027-01-02", askedDay: "2027-01-02", how: "pickup", address: "", name: "王小明", phone: "6045550101",
  status: "new", quote: null, agreedAt: null, depositAt: null, paidAt: null, byShop: false, why: "", rev: 0, createdAt: NOW, updatedAt: NOW, ...more,
});
const PRICE: CustomMove = { do: "quote", price: 8800, deposit: 4400, words: "可以做", days: 3 };

describe("what a shop makes to order", () => {
  it("is kept as it was sent, and one that doesn't hold says why", () => {
    expect(readCustomPlan(CAKES)).toEqual(CAKES);
    expect(customPlanIn(JSON.stringify(CAKES))).toEqual(CAKES);
    expect(customPlanIn("")).toBeNull();
    expect(customPlanIn("{")).toBeNull();
    expect(customPlanIn(null)).toBeNull();
    const but = (more: object) => readCustomPlan({ ...CAKES, ...more });
    const kind = (more: object) => but({ kinds: [{ ...cake, ...more }] });
    expect(readCustomPlan(null)).toBe("bad");
    expect(but({ on: 1 })).toBe("bad");
    expect(but({ kinds: [] })).toBe("kinds");
    expect(but({ kinds: Array.from({ length: 9 }, (_, n) => ({ ...cake, id: `cake${n}` })) })).toBe("kinds");
    expect(but({ kinds: [cake, cake] })).toBe("bad");
    expect(kind({ name: "  " })).toBe("kindname");
    expect(kind({ from: -1 })).toBe("bad");
    expect(kind({ photos: ["../secret"] })).toBe("bad");
    expect(kind({ asks: [{ ...size, name: "" }] })).toBe("ask");
    expect(kind({ asks: [{ ...size, choices: [] }] })).toBe("choices");
    expect(kind({ asks: [{ ...size, choices: [size.choices[0], size.choices[0]] }] })).toBe("choices");
    expect(kind({ asks: [size, size] })).toBe("bad");
    expect(but({ pickup: false, delivery: false })).toBe("ways");
    expect(but({ week: CAKES.week.map(() => false) })).toBe("days");
    expect(but({ lead: 30, ahead: 14 })).toBe("days");
    expect(but({ deposit: 101 })).toBe("bad");
    // (a price of nothing is no price; a day named twice is one)
    expect(kind({ from: 0 })).toMatchObject({ kinds: [{ from: null }] });
    expect(but({ shut: ["2026-12-31", "2026-12-25", "2026-12-31"] })).toMatchObject({ shut: ["2026-12-25", "2026-12-31"] });
  });

  it("says which days one can be had, and why the others can't", () => {
    const days = customDays({ ...CAKES, shut: ["2027-01-01"] }, { "2026-12-30": 2, "2026-12-31": 1 }, NOW);
    expect(days).toHaveLength(61);
    expect(days.slice(0, 10).map((one) => [one.day.slice(5), one.state])).toEqual([
      ["12-26", "soon"], ["12-27", "soon"], ["12-28", "soon"], ["12-29", "open"], ["12-30", "full"], ["12-31", "open"], ["01-01", "shut"], ["01-02", "open"], ["01-03", "open"], ["01-04", "shut"],
    ]);
    // the same day is fine for some, and so is any number of them
    expect(customDays({ ...CAKES, lead: 0, most: 0 }, { "2026-12-26": 40 }, NOW)[0]).toEqual({ day: "2026-12-26", state: "open" });
    expect([daysTo("2026-12-26", NOW), daysTo("2027-01-02", NOW), daysTo("2026-12-24", NOW)]).toEqual([0, 7, -2]);
    // half past eleven at night is still that day, in summer time or not
    expect(daysTo("2026-12-27", Date.parse("2026-12-27T06:30:00Z"))).toBe(1);
  });
});

describe("what someone asks for", () => {
  const sent = { kind: "cake", answers: { size: "8 寸", extra: ["金箔", "鲜花"], says: "生日快乐" }, words: "一只小兔子，粉色的", day: "2027-01-02", how: "pickup", name: "王小明", phone: "604-555-0101" };
  const ask = (more: object = {}, plan = CAKES, taken = {}) => readCustom({ ...sent, ...more }, plan, taken, NOW);

  it("is read against the shop's questions, each answer with what it adds", () => {
    const one = ask();
    expect(one).toMatchObject({
      answers: [{ name: "尺寸", value: "8 寸", add: 2000 }, { name: "加点什么", value: "金箔、鲜花", add: 1700 }, { name: "蛋糕上写什么", value: "生日快乐", add: 0, own: true }],
      words: "一只小兔子，粉色的", day: "2027-01-02", how: "pickup", address: "", phone: "6045550101",
    });
    expect(typeof one === "object" && customFrom(cake, one.answers)).toBe(10_500);
    expect(customFrom({ from: null }, [])).toBeNull();
  });

  it("says what's missing, or can't be", () => {
    expect(ask({ answers: {} })).toBe("answers");
    expect(ask({ answers: { size: ["6 寸", "8 寸"] } })).toBe("answers");
    // (the shop took that choice away meanwhile)
    expect(ask({ answers: { size: "10 寸" } })).toBe("answers");
    expect(ask({ kind: "pie" })).toBe("kind");
    expect(ask({ words: "" })).toBe("words");
    expect(ask({ words: "", photos: true })).toMatchObject({ words: "" });
    expect(ask({ day: "2026-12-27" })).toBe("day");
    expect(ask({ day: "2027-01-04" })).toBe("day");
    expect(ask({}, CAKES, { "2027-01-02": 2 })).toBe("day");
    expect(ask({ how: "delivery" })).toBe("address");
    expect(ask({ how: "delivery", address: "1 Sample Ave" })).toMatchObject({ how: "delivery", address: "1 Sample Ave" });
    expect(ask({ how: "delivery", address: "1 Sample Ave" }, { ...CAKES, delivery: false })).toBe("bad");
    expect(ask({ name: "" })).toBe("name");
    expect(ask({ phone: "12" })).toBe("phone");
    expect(ask({}, { ...CAKES, on: false })).toBe("off");
    // a picture of the shop's own it should be like is enough said
    const shown = { ...CAKES, kinds: [{ ...cake, photos: ["a".repeat(32), "b".repeat(32)] }] };
    expect(ask({ words: "", like: ["b".repeat(32), "c".repeat(32)] }, shown)).toMatchObject({ like: ["b".repeat(32)] });
    void [extra, says];
  });
});

describe("back and forth", () => {
  const after = (one: CustomRequest, move: CustomMove, by: "shop" | "buyer" = "shop", now = NOW, full = false): CustomRequest => {
    const change = moveCustom(one, move, by, now, full);
    if (typeof change === "string") throw new Error(change);
    return { ...one, ...change };
  };
  const quoted = after(request(), PRICE);
  const agreed = after(quoted, { do: "agree", price: 8800 }, "buyer");

  it("goes from a price to a yes to being handed over, and a step back", () => {
    expect(quoted).toMatchObject({ status: "quoted", quote: { price: 8800, deposit: 4400, until: "2026-12-29" }, day: "2027-01-02" });
    expect(agreed.status).toBe("agreed");
    const having = after(after(agreed, { do: "deposit", on: true }), { do: "making" });
    expect(customOwed(having)).toBe(4400);
    const ready = after(having, { do: "ready" });
    expect(after(ready, { do: "back" }).status).toBe("making");
    const done = after(after(ready, { do: "paid", on: true }), { do: "done" });
    expect([done.status, customOwed(done), customOver(done.status)]).toEqual(["done", 0, true]);
    expect(after(done, { do: "back" }).status).toBe("ready");
    expect(moveCustom(agreed, { do: "back" }, "shop", NOW)).toBe("state");
  });

  it("yes is to the price they saw, while it holds and its day has room", () => {
    const yes = (more: { price?: number; now?: number; full?: boolean; by?: "shop" | "buyer" } = {}) => moveCustom(quoted, { do: "agree", price: more.price ?? 8800 }, more.by ?? "buyer", more.now ?? NOW, more.full);
    expect(yes()).toEqual({ status: "agreed" });
    expect(yes({ price: 6800 })).toBe("price");
    expect(yes({ full: true })).toBe("day");
    expect(yes({ now: NOW + 3 * DAY })).toEqual({ status: "agreed" });
    expect(yes({ now: NOW + 4 * DAY })).toBe("gone");
    expect([quoteOver(quoted, NOW + 3 * DAY), quoteOver(quoted, NOW + 4 * DAY)]).toEqual([false, true]);
    // said on WeChat a day late: the shop writes it down
    expect(yes({ now: NOW + 4 * DAY, by: "shop" })).toEqual({ status: "agreed" });
    expect(moveCustom(request(), { do: "agree", price: 8800 }, "buyer", NOW)).toBe("state");
  });

  it("the shop may name another day with its price, which then holds to that day at most", () => {
    const other = after(request(), { ...PRICE, day: "2026-12-28", days: 7 } as CustomMove);
    expect(other).toMatchObject({ day: "2026-12-28", askedDay: "2027-01-02", quote: { until: "2026-12-28" } });
    expect(moveCustom(request(), { ...PRICE, day: "2026-12-25" } as CustomMove, "shop", NOW)).toBe("day");
    // priced again after a yes: they're asked again
    expect(after(agreed, PRICE).status).toBe("quoted");
    expect(moveCustom(after(agreed, { do: "making" }), PRICE, "shop", NOW)).toBe("state");
  });

  it("each side does only its own part", () => {
    for (const move of [PRICE, { do: "decline", words: "" }, { do: "making" }, { do: "paid", on: true }] as CustomMove[]) expect(moveCustom(quoted, move, "buyer", NOW)).toBe("bad");
    expect(moveCustom(agreed, { do: "cancel", words: "" }, "buyer", NOW)).toMatchObject({ status: "cancelled", byShop: false });
    expect(moveCustom(after(agreed, { do: "making" }), { do: "cancel", words: "" }, "buyer", NOW)).toBe("state");
    expect(moveCustom(after(agreed, { do: "making" }), { do: "cancel", words: "烤箱坏了" }, "shop", NOW)).toEqual({ status: "cancelled", byShop: true, why: "烤箱坏了" });
    expect(moveCustom(request(), { do: "decline", words: "那天休息" }, "shop", NOW)).toEqual({ status: "declined", why: "那天休息" });
    expect(moveCustom(agreed, { do: "decline", words: "" }, "shop", NOW)).toBe("state");
    // no deposit to have where none was asked
    expect(moveCustom({ ...agreed, quote: { ...agreed.quote!, deposit: 0 } }, { do: "deposit", on: true }, "shop", NOW)).toBe("state");
  });

  it("what they had paid stays what they had paid, whatever it's priced at after (T205)", () => {
    const money = (one: CustomRequest) => [customGot(one), customOwed(one), customBack(one)];
    const paid = after(agreed, { do: "deposit", on: true });
    expect(money(paid)).toEqual([4400, 4400, 0]);
    // bigger, with more of a deposit: $44 is in, and the deposit isn't all there yet
    const dearer = after(paid, { ...PRICE, price: 12_000, deposit: 6000 } as CustomMove);
    expect([dearer.depositAt, ...money(dearer)]).toEqual([null, 4400, 7600, 0]);
    const yes = after(dearer, { do: "agree", price: 12_000 }, "buyer");
    expect(money(after(yes, { do: "deposit", on: true }))).toEqual([6000, 6000, 0]);
    expect(money(after(yes, { do: "paid", on: true }))).toEqual([12_000, 0, 0]);
    // cheaper than what's in already: all of it is, and the rest is to go back
    const cheaper = after(paid, { ...PRICE, price: 4000, deposit: 1000 } as CustomMove);
    expect([cheaper.paidAt !== null, cheaper.depositAt !== null, ...money(after(cheaper, { do: "agree", price: 4000 }, "buyer"))]).toEqual([true, true, 4400, 0, 400]);
    expect(money(after(after(cheaper, { do: "agree", price: 4000 }, "buyer"), { do: "gaveback" }))).toEqual([4000, 0, 0]);
    // paid whole, then a higher price: the difference is still to come
    const whole = after(after(agreed, { do: "paid", on: true }), { ...PRICE, price: 10_000, deposit: 0 } as CustomMove);
    expect([whole.paidAt, ...money(whole)]).toEqual([null, 8800, 1200, 0]);
  });

  it("called off with their money still here, it's to go back, unless the two of them said not (T205)", () => {
    const paid = after(agreed, { do: "deposit", on: true });
    for (const gone of [after(paid, { do: "cancel", words: "" }), after(paid, { do: "cancel", words: "" }, "buyer"), after(after(paid, PRICE), { do: "decline", words: "" })]) {
      expect(customBack(gone)).toBe(4400);
      const back = after(gone, { do: "gaveback" });
      expect([customGot(back), customBack(back), back.backAt]).toEqual([4400, 0, NOW]);
      expect(moveCustom(back, { do: "gaveback" }, "shop", NOW)).toBe("state");
      expect([customGot(after(gone, { do: "keep" })), customBack(after(gone, { do: "keep" }))]).toEqual([0, 0]);
      expect(moveCustom(gone, { do: "gaveback" }, "buyer", NOW)).toBe("bad");
    }
    expect(moveCustom(after(agreed, { do: "cancel", words: "" }), { do: "gaveback" }, "shop", NOW)).toBe("state");
    expect(moveCustom(paid, { do: "keep" }, "shop", NOW)).toBe("state");
    expect(readCustomMove({ do: "gaveback", more: 1 })).toEqual({ do: "gaveback" });
  });

  it("reads a move and a note as they're sent", () => {
    expect(readCustomMove(PRICE)).toEqual(PRICE);
    expect(readCustomMove({ ...PRICE, deposit: 9000 })).toBeNull();
    expect(readCustomMove({ ...PRICE, price: 50 })).toBeNull();
    expect(readCustomMove({ ...PRICE, days: 30 })).toBeNull();
    expect(readCustomMove({ do: "paid" })).toBeNull();
    expect(readCustomMove({ do: "explode" })).toBeNull();
    expect(readCustomNote({ words: " 可以大一点吗 " })).toEqual({ words: "可以大一点吗", photos: [] });
    expect(readCustomNote({ words: "" })).toBeNull();
    expect(readCustomNote({ photos: ["x"] })).toBeNull();
  });
});

describe("an example shop, and what's said", () => {
  it("answers a visitor by itself, a step at a time", () => {
    const step = (status: CustomRequest["status"], ago: number) => exampleMove({ status, createdAt: NOW - ago, updatedAt: NOW - ago }, 8800, 50, NOW, "可以");
    expect(step("new", 2_000)).toBeNull();
    expect(step("new", 7_000)).toMatchObject({ do: "quote", price: 8800, deposit: 4400 });
    expect(step("quoted", 60_000)).toBeNull();
    expect(step("agreed", 9_000)).toEqual({ do: "making" });
    expect(step("making", 13_000)).toEqual({ do: "ready" });
    expect(step("ready", 60_000)).toBeNull();
  });

  it("has one of each to see, on days it makes them", () => {
    const made = sampleCustoms(CAKES, "s", NOW);
    expect(made.map(({ one }) => one.status)).toEqual(["new", "new", "making", "agreed", "quoted", "ready"]);
    expect(new Set(made.map(({ one }) => deskPart(one)))).toEqual(new Set(["answer", "make", "wait"]));
    const open = new Set(customDays(CAKES, {}, NOW).filter((day) => day.state === "open").map((day) => day.day));
    for (const { one } of made) expect(open.has(one.day)).toBe(true);
    expect(sampleCustoms({ ...CAKES, week: CAKES.week.map(() => false) }, "s", NOW)).toEqual([]);
  });

  it("tells a phone what and for when, never whose nor what they wrote", () => {
    const one = request({ quote: { price: 8800, deposit: 4400, words: "", at: NOW, until: "2026-12-29" } });
    expect(shopCustomMessage("new", "zh", "cakes", one)).toEqual({ t: "新的定制，等你报价", b: "定制蛋糕 · 1月2日 周六", u: "/tuan/my/s/cakes/customs/ABC234", g: "custom-ABC234", w: 1 });
    expect(customMessage("quoted", "en", "Cloud Bakery", one)).toMatchObject({ t: "The shop named its price", b: "Cloud Bakery · 定制蛋糕 · $88.00", u: "/tuan/c/ABC234" });
    expect(customMessage("ready", "en", "Cloud Bakery", { ...one, how: "delivery" }).t).toBe("Ready: coming on the day");
    const mail = customNotice("云朵", one, "new");
    expect(mail.text).toContain("定制蛋糕，1月2日 周六要");
    for (const said of [mail, shopCustomMessage("note", "zh", "cakes", one), customMessage("note", "zh", "云朵", one)]) expect(JSON.stringify(said)).not.toMatch(/王小明|6045550101|小兔子/);
  });
});

// ---------- the Worker ----------

let nth = 0;
// (whatever the tests did, what is kept is what counting again gives: T104)
afterAll(talliesHold);

let network = "";
beforeEach(() => {
  network = `198.51.100.${++nth}`;
});
interface Sent {
  session?: string;
  tail?: string;
  from?: string;
}
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, sent: Sent = {}): Promise<{ status: number; data: T }> {
  const headers = new Headers({ "cf-connecting-ip": sent.from ?? network });
  if (sent.session) headers.set("authorization", `Bearer ${sent.session}`);
  if (sent.tail) headers.set(TAIL_HEADER, sent.tail);
  if (body !== undefined && !(body instanceof FormData)) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body) }), env);
  const data = (await res.json()) as T;
  if (method === "GET") sameAsCounted(path, sent.session, data);
  return { status: res.status, data };
}
const said = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);
const key = () => makeCode(() => Math.random(), 24);
const LEADER: Sent = { session: SESSION.leader };
const picture = () => {
  const bytes = Uint8Array.from(atob(JPEG_BASE64), (c) => c.charCodeAt(0));
  const form = new FormData();
  for (const size of ["large", "small"]) form.set(size, new File([bytes], `${size}.jpg`, { type: "image/jpeg" }));
  return form;
};

/** A bakery of its own, making cakes every day of the week so the tests don't mind which it is. */
async function bakery(plan: Partial<CustomPlan> = {}, demo = false) {
  const slug = `cake-${makeCode(() => Math.random(), 8, true)}`;
  expect(said(await call<Made>("POST", "/admin/shops", { slug, demo, name: "云朵烘焙", kind: "bakery", contact: "微信 cloud", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] }, { session: SESSION.owner }))).toBe("ok");
  expect(said(await call<CustomSetup>("POST", `/my/shops/${slug}/custom`, { ...CAKES, week: CAKES.week.map(() => true), ...plan }, LEADER))).toBe("ok");
  return slug;
}
const day = (n: number) => vancouverDay(Date.now() + n * DAY);
const asked = (more: Record<string, unknown> = {}) => ({ key: key(), kind: "cake", answers: { size: "8 寸" }, words: "一只小兔子", day: day(7), how: "pickup", name: "王小明", phone: "604-555-0101", ...more });
const ask = (slug: string, more: Record<string, unknown> = {}) => call<CustomPage>("POST", `/shops/${slug}/customs`, asked(more));
const shopDoes = (code: string, move: unknown, session: string = SESSION.leader) => call<ShopCustomPage>("POST", `/my/customs/${code}`, move, { session });
const price = { do: "quote", price: 8800, deposit: 4400, words: "可以做", days: 3 };

describe("asking for a cake", () => {
  it("goes all the way: asked, priced, agreed, made, handed over, each side seeing what the other did", async () => {
    const slug = await bakery();
    const offer = (await call<CustomOffer>("GET", `/shops/${slug}/custom`)).data;
    expect(offer.plan.kinds.map((kind) => kind.name)).toEqual(["定制蛋糕", "定制饼干"]);
    expect(offer.days.find((one) => one.day === day(7))?.state).toBe("open");
    const made = await ask(slug);
    expect(made.status).toBe(201);
    expect(made.data.custom).toMatchObject({ what: "定制蛋糕", status: "new", tail: "0101", answers: [{ name: "尺寸", value: "8 寸", add: 2000 }], quote: null });
    expect(JSON.stringify(made.data)).not.toContain("6045550101");
    const { code } = made.data.custom;
    // it's the shop's to answer: on its list, on its home, and new until someone looks
    const list = async () => (await call<CustomsPage>("GET", `/my/shops/${slug}/customs`, undefined, LEADER)).data.customs[0];
    const home = async () => (await call<MyHome>("GET", "/my", undefined, LEADER)).data.shops.find((one) => one.slug === slug)?.custom;
    expect(await list()).toMatchObject({ code, fresh: true, phone: "6045550101", words: "一只小兔子" });
    expect(await home()).toEqual({ on: true, fresh: 1, due: 0, open: 1, asked: true });
    expect((await call<ShopCustomPage>("GET", `/my/customs/${code}`, undefined, LEADER)).data.custom.code).toBe(code);
    expect((await list()).fresh).toBe(false);

    expect((await shopDoes(code, price)).data.custom).toMatchObject({ status: "quoted", quote: { price: 8800, deposit: 4400 }, unseen: true });
    const mine = async () => (await call<MyCustomsPage>("POST", "/customs/mine", { customs: [{ code, tail: "0101" }] })).data.customs[0];
    expect(await mine()).toMatchObject({ status: "quoted", price: 8800, fresh: true, shop: { slug } });
    expect((await call<CustomPage>("GET", `/customs/${code.toLowerCase()}`, undefined, { tail: "0101" })).data.shop.pay).toContain("pay@example.com");
    expect((await mine()).fresh).toBe(false);
    expect((await list()).unseen).toBe(false);

    // yes, to the price they saw
    const say = (body: unknown) => call<CustomPage>("POST", `/customs/${code}`, body, { tail: "0101" });
    expect(said(await say({ do: "agree", price: 6800 }))).toBe("409 price");
    expect(said(await say({ do: "making" }))).toBe("400 bad");
    expect((await say({ do: "agree", price: 8800 })).data.custom.status).toBe("agreed");
    expect((await list()).fresh).toBe(true);
    expect((await shopDoes(code, { do: "deposit", on: true })).data.custom.depositAt).toBeTypeOf("number");
    for (const [step, status] of [["making", "making"], ["ready", "ready"], ["done", "done"], ["back", "ready"]]) expect((await shopDoes(code, { do: step })).data.custom.status).toBe(status);
    expect(said(await say({ do: "cancel", words: "" }))).toBe("409 state");
    // the shop's page and home say it makes things to order
    expect((await call<ShopPage>("GET", `/shops/${slug}`)).data.custom?.kinds).toHaveLength(2);
    expect((await call<HomePage>("GET", "/home")).data.shops.find((one) => one.slug === slug)?.makes).toEqual(["定制蛋糕", "定制饼干"]);
  });

  it("priced again and called off after its deposit was in: both of them see what was paid, till it's given back (T205)", async () => {
    const slug = await bakery();
    const { code } = (await ask(slug)).data.custom;
    const theirs = async () => (await call<CustomPage>("GET", `/customs/${code}`, undefined, { tail: "0101" })).data.custom;
    await shopDoes(code, price);
    await call("POST", `/customs/${code}`, { do: "agree", price: 8800 }, { tail: "0101" });
    await shopDoes(code, { do: "deposit", on: true });
    expect((await shopDoes(code, { ...price, price: 12_000, deposit: 6000 })).data.custom).toMatchObject({ status: "quoted", got: 4400, depositAt: null });
    expect(await theirs()).toMatchObject({ status: "quoted", got: 4400, depositAt: null, quote: { price: 12_000 } });
    await shopDoes(code, { do: "agree", price: 12_000 });
    expect((await shopDoes(code, { do: "cancel", words: "烤箱坏了" })).data.custom).toMatchObject({ status: "cancelled", got: 4400, backAt: null });
    const back = (await shopDoes(code, { do: "gaveback" })).data.custom;
    expect(back.backAt).toBeTypeOf("number");
    expect(await theirs()).toMatchObject({ status: "cancelled", got: 4400, backAt: back.backAt });
    expect(said(await shopDoes(code, { do: "gaveback" }))).toBe("409 state");
  });

  it("gives the last cake of a day to one of them, however many say yes at once", async () => {
    const slug = await bakery({ most: 1 });
    const codes: { code: string; tail: string }[] = [];
    for (const n of [1, 2, 3, 4]) {
      const { code } = (await ask(slug, { phone: `604555010${n}` })).data.custom;
      expect(said(await shopDoes(code, price))).toBe("ok");
      codes.push({ code, tail: `010${n}` });
    }
    const yes = await Promise.all(codes.map(({ code, tail }) => call<CustomPage>("POST", `/customs/${code}`, { do: "agree", price: 8800 }, { tail })));
    expect(yes.filter((one) => one.status === 200)).toHaveLength(1);
    for (const one of yes) expect(["ok", "409 busy", "409 day"]).toContain(said(one));
    expect((await call<CustomOffer>("GET", `/shops/${slug}/custom`)).data.days.find((one) => one.day === day(7))?.state).toBe("full");
    expect(said(await ask(slug, { phone: "6045550109" }))).toBe("409 day");
    // the shop may fit one more in, for someone who said yes on WeChat
    const other = codes.find((_, n) => yes[n].status !== 200)!;
    expect((await call<ShopCustomPage>("GET", `/my/customs/${other.code}`, undefined, LEADER)).data.custom.agreedAt).toBeNull();
    const pressed = await shopDoes(other.code, { do: "agree", price: 8800 });
    expect(pressed.data).toMatchObject({ custom: { status: "agreed" }, thatDay: 1 });
    // when they said yes is kept, whatever step is taken after it, or taken back
    const { agreedAt } = pressed.data.custom;
    expect(agreedAt).toBeGreaterThan(Date.now() - 60_000);
    await shopDoes(other.code, { do: "making" });
    expect((await shopDoes(other.code, { do: "back" })).data.custom).toMatchObject({ status: "agreed", agreedAt });
  });

  it("sent twice is one; a number has only so many going; a wrong one is refused", async () => {
    const slug = await bakery({ most: 0 });
    const once = asked();
    const a = await call<CustomPage>("POST", `/shops/${slug}/customs`, once);
    const b = await call<CustomPage>("POST", `/shops/${slug}/customs`, once);
    expect(b.data.custom.code).toBe(a.data.custom.code);
    expect(said(await call("POST", `/shops/${slug}/customs`, { ...once, phone: "6045550199" }))).toBe("409 inuse");
    for (let n = 1; n < CUSTOMS_PER_PHONE; n++) expect(said(await ask(slug))).toBe("ok");
    expect(said(await ask(slug))).toBe("409 many");
    expect(said(await ask(slug, { answers: {}, phone: "6045550102" }))).toBe("409 answers");
    expect(said(await ask(slug, { day: day(1), phone: "6045550102" }))).toBe("409 day");
    expect(said(await ask(slug, { words: "", phone: "6045550102" }))).toBe("400 words");
    expect(said(await call("GET", "/shops/nobody-here/custom"))).toBe("404 notfound");
    const { code } = a.data.custom;
    expect(said(await call("GET", `/customs/${code}`, undefined, { tail: "9999" }))).toBe("404 notfound");
    expect(said(await call("GET", `/customs/${code}`))).toBe("404 notfound");
    expect((await call<MyCustomsPage>("POST", "/customs/mine", { customs: [{ code, tail: "9998" }] })).data.customs).toEqual([]);
    expect(await triesAt(code)).toBe(3);
    expect(said(await call("GET", `/customs/${code}`, undefined, { tail: "0101" }))).toBe("ok");
    expect((await call<MyCustomsPage>("POST", "/customs/mine", { customs: [{ code, tail: "0101" }] })).data.customs).toHaveLength(1);
    expect(await triesAt(code)).toBe(3);
  });

  it("isn't there while the shop has it off", async () => {
    const slug = await bakery({ on: false });
    expect(said(await call("GET", `/shops/${slug}/custom`))).toBe("503 off");
    expect(said(await ask(slug))).toBe("503 off");
    expect((await call<ShopPage>("GET", `/shops/${slug}`)).data.custom).toBeUndefined();
    expect((await call<HomePage>("GET", "/home")).data.shops.find((one) => one.slug === slug)?.makes).toBeUndefined();
  });
});

describe("记一单: one agreed on somewhere else, written down by the shop", () => {
  const taken = (more: Record<string, unknown> = {}) => ({ key: key(), kind: "cake", name: "妮妮妈妈", phone: "604-555-0177", day: day(1), price: 16800, deposit: 5000, got: "deposit", how: "pickup", address: "", words: "8 寸，草莓夹心", ...more });
  const write = (slug: string, more: Record<string, unknown> = {}, session: string = SESSION.leader) => call<ShopCustomPage>("POST", `/my/shops/${slug}/customs`, taken(more), { session });

  it("goes straight among the ones to be made, on any day from today, and takes its day's place", async () => {
    // (one a day, three days ahead: the shop's own rules are for whoever asks)
    const slug = await bakery({ most: 1 });
    const one = await write(slug, { day: day(7) });
    expect(one.status).toBe(201);
    expect(one.data.custom).toMatchObject({ what: "定制蛋糕", name: "妮妮妈妈", phone: "6045550177", status: "agreed", quote: { price: 16800, deposit: 5000 }, paidAt: null, fresh: false, unseen: false });
    expect(one.data.custom.depositAt).toBeGreaterThan(0);
    expect(customOwed(one.data.custom)).toBe(11800);
    expect((await call<CustomsPage>("GET", `/my/shops/${slug}/customs`, undefined, LEADER)).data.customs.map((each) => each.code)).toEqual([one.data.custom.code]);
    expect((await call<CustomOffer>("GET", `/shops/${slug}/custom`)).data.days.find((each) => each.day === day(7))?.state).toBe("full");
    expect((await write(slug, { day: day(0), got: "all", phone: "" })).data.custom).toMatchObject({ status: "agreed", phone: "", day: day(0) });
    expect((await call<MyHome>("GET", "/my", undefined, LEADER)).data.shops.find((each) => each.slug === slug)?.custom).toMatchObject({ fresh: 0, due: 1, open: 2 });
    // it's made and handed over like any other
    expect((await shopDoes(one.data.custom.code, { do: "making" })).data.custom.status).toBe("making");
  });

  it("whoever it's for follows it with the number they left, and nobody can where none was", async () => {
    const slug = await bakery();
    const { code } = (await write(slug)).data.custom;
    expect((await call<CustomPage>("GET", `/customs/${code}`, undefined, { tail: "0177" })).data.custom).toMatchObject({ status: "agreed", words: "8 寸，草莓夹心", tail: "0177" });
    const bare = (await write(slug, { phone: "" })).data.custom.code;
    for (const tail of ["0000", "0177", ""]) expect(said(await call("GET", `/customs/${bare}`, undefined, { tail }))).toBe("404 notfound");
    // pictures it was sent on WeChat are what it should look like, on both sides
    const { id } = (await call<Made>("POST", `/my/customs/${code}/photos?for=it`, picture(), LEADER)).data;
    expect((await call<CustomPage>("GET", `/customs/${code}`, undefined, { tail: "0177" })).data.custom.photos).toEqual([id]);
    expect((await call<ShopCustomPage>("GET", `/my/customs/${code}`, undefined, LEADER)).data.custom.photos).toEqual([id]);
  });

  it("sent twice it's written once; only the shop's people may; what's missing is said", async () => {
    const slug = await bakery();
    const once = taken();
    const a = await call<ShopCustomPage>("POST", `/my/shops/${slug}/customs`, once, LEADER);
    const b = await call<ShopCustomPage>("POST", `/my/shops/${slug}/customs`, once, LEADER);
    expect([a.status, b.status, b.data.custom.code]).toEqual([201, 200, a.data.custom.code]);
    expect(said(await write(slug, {}, SESSION.visitor))).toBe("403 forbidden");
    expect(said(await call("POST", `/my/shops/${slug}/customs`, taken()))).toBe("401 signin");
    for (const [more, error] of [[{ name: " " }, "name"], [{ day: day(-1) }, "day"], [{ day: "2026-13-01" }, "day"], [{ price: 50 }, "price"], [{ deposit: 16900 }, "price"], [{ phone: "123" }, "phone"], [{ kind: "none" }, "kind"], [{ got: "some" }, "bad"]] as const) expect(said(await write(slug, more)).slice(4), error).toBe(error);
    expect(said(await call("POST", `/my/shops/${(await call<Made>("POST", "/admin/shops", { slug: `none-${makeCode(() => Math.random(), 8, true)}`, name: "没有定制", kind: "bakery", contact: "微信 x", pay: "现金", members: ["leader@example.com"] }, { session: SESSION.owner })).data.id}/customs`, taken(), LEADER))).toBe("404 notfound");
  });

  it("is a sale on the day of the yes: in the report, among its goods, and in the week's numbers", async () => {
    const slug = await bakery();
    await write(slug, { got: "deposit" });
    await write(slug, { got: "all", price: 10000, deposit: 0, how: "delivery", address: "本拿比" });
    // one only asked for, and one called off, are none
    await ask(slug);
    await shopDoes((await write(slug)).data.custom.code, { do: "cancel", words: "" });
    const report = (await call<ReportPage>("GET", `/my/shops/${slug}/report?by=day`, undefined, LEADER)).data;
    expect(report.report.total).toMatchObject({ sales: 26800, orders: 2, paid: 15000 });
    expect(report.report.periods.at(-1)).toEqual({ day: day(0), sales: 26800, orders: 2 });
    expect(report.report.how).toEqual({ pickup: { sales: 16800, orders: 1 }, delivery: { sales: 10000, orders: 1 } });
    expect(report.goods).toEqual([{ name: "定制蛋糕", unit: "each", qty: 2000, orders: 2, amount: 26800 }]);
    const { pulse } = (await call<MyHome>("GET", "/my", undefined, LEADER)).data.shops.find((each) => each.slug === slug)!;
    expect(pulse.week).toEqual({ sales: 26800, orders: 2 });
    // (what's to be done with them is on their own list)
    expect(pulse.todo).toEqual({ confirm: 0, pay: 0, hand: 0 });
  });
});

describe("what the two of them write and show each other", () => {
  it("their pictures are for the two of them alone", async () => {
    const slug = await bakery();
    const { code } = (await ask(slug, { words: "", photos: true })).data.custom;
    const send = (sent: Sent, more = "?for=it", path = `/customs/${code}`) => call<Made>("POST", `${path}/photos${more}`, picture(), sent);
    expect(said(await send({ tail: "9999" }))).toBe("404 notfound");
    const first = await send({ tail: "0101" });
    expect(first.status).toBe(201);
    const { id } = first.data;
    const page = (await call<CustomPage>("GET", `/customs/${code}`, undefined, { tail: "0101" })).data;
    expect(page.custom.photos).toEqual([id]);
    const see = async (headers: Record<string, string>, which = `/customs/${code}/photos/${id}`) => (await worker.fetch(new Request(`https://changle.ca/tuan/api${which}`, { headers: { "cf-connecting-ip": network, ...headers } }), env)).status;
    expect(await see({ [TAIL_HEADER]: "0101" })).toBe(200);
    expect(await see({ [TAIL_HEADER]: "0101" }, `/customs/${code}/photos/${id}/s`)).toBe(200);
    expect(await see({ authorization: `Bearer ${SESSION.leader}` })).toBe(200);
    expect(await see({ [TAIL_HEADER]: "9999" })).toBe(404);
    expect(await see({})).toBe(401);
    expect(await see({ authorization: `Bearer ${SESSION.visitor}` })).toBe(403);
    // not by the address a shop's own pictures have, nor on another's
    expect(await see({}, `/photos/${id}`)).toBe(404);
    const other = (await ask(slug, { phone: "6045550102" })).data.custom.code;
    expect(await see({ [TAIL_HEADER]: "0102" }, `/customs/${other}/photos/${id}`)).toBe(404);
    // the shop's list shows them on its card
    expect((await call<CustomsPage>("GET", `/my/shops/${slug}/customs`, undefined, LEADER)).data.customs.find((one) => one.code === code)?.photos).toEqual([id]);
    // six are enough, and what it should look like is settled with the yes
    for (let n = 1; n < 6; n++) expect(said(await send({ tail: "0101" }))).toBe("ok");
    expect(said(await send({ tail: "0101" }))).toBe("429 limit");
    await shopDoes(code, price);
    await call("POST", `/customs/${code}`, { do: "agree", price: 8800 }, { tail: "0101" });
    expect(said(await send({ tail: "0101" }))).toBe("409 state");
    expect(said(await send({ tail: "0101" }, ""))).toBe("ok");
  });

  it("notes go both ways, each with its own pictures", async () => {
    const slug = await bakery();
    const { code } = (await ask(slug)).data.custom;
    const theirs = (await call<Made>("POST", `/customs/${code}/photos`, picture(), { tail: "0101" })).data.id;
    const wrote = await call<CustomPage>("POST", `/customs/${code}/notes`, { words: "耳朵想要长一点", photos: [theirs] }, { tail: "0101" });
    expect(wrote.data.notes).toMatchObject([{ byShop: false, words: "耳朵想要长一点", photos: [theirs] }]);
    const ours = (await call<Made>("POST", `/my/customs/${code}/photos`, picture(), LEADER)).data.id;
    // (a picture is its sender's to use: the shop can't put theirs in its own note)
    const back = await call<ShopCustomPage>("POST", `/my/customs/${code}/notes`, { words: "这样可以吗", photos: [ours, theirs] }, LEADER);
    expect(back.data.notes.map((note) => [note.byShop, note.photos])).toEqual([[false, [theirs]], [true, [ours]]]);
    expect(said(await call("POST", `/customs/${code}/notes`, { words: " " }, { tail: "0101" }))).toBe("400 bad");
    expect(said(await call("POST", `/customs/${code}/notes`, { words: "你好" }, { tail: "1111" }))).toBe("404 notfound");
    expect(said(await call("POST", `/my/customs/${code}/notes`, { words: "你好" }, { session: SESSION.visitor }))).toBe("403 forbidden");
  });

  it("a phone told of it is kept apart from orders, and only with the right four", async () => {
    const slug = await bakery();
    const { code } = (await ask(slug)).data.custom;
    const sub = { endpoint: "https://push.test/cake", keys: { p256dh: `B${"A".repeat(86)}`, auth: "A".repeat(22) } };
    expect(said(await call("POST", `/customs/${code}/push`, { do: "on", sub, lang: "zh" }, { tail: "0000" }))).toBe("404 notfound");
    expect((await call<PushState>("POST", `/customs/${code}/push`, { do: "on", sub, lang: "zh" }, { tail: "0101" })).data).toEqual({ on: true });
    const kept = await env.DB.prepare("SELECT ref FROM push_subs WHERE kind = 'order' AND endpoint = ?").bind(sub.endpoint).all<{ ref: string }>();
    expect(kept.results.map((row) => row.ref)).toContain(customRef(code));
  });
});

describe("the shop's side", () => {
  it("is for its own people, and shows only pictures of its own", async () => {
    const slug = await bakery();
    const { code } = (await ask(slug)).data.custom;
    expect(said(await call("GET", `/my/shops/${slug}/customs`))).toBe("401 signin");
    for (const path of [`/my/shops/${slug}/customs`, `/my/shops/${slug}/custom`, `/my/customs/${code}`]) expect(said(await call("GET", path, undefined, { session: SESSION.visitor }))).toBe("403 forbidden");
    expect(said(await shopDoes(code, price, SESSION.visitor))).toBe("403 forbidden");
    const save = (plan: object, session: string = SESSION.leader) => call<CustomSetup>("POST", `/my/shops/${slug}/custom`, { ...CAKES, ...plan }, { session });
    expect(said(await save({}, SESSION.visitor))).toBe("403 forbidden");
    expect(said(await save({ kinds: [] }))).toBe("400 kinds");
    expect(said(await save({ kinds: [{ ...cake, photos: ["f".repeat(32)] }] }))).toBe("400 photo");
    const photo = (await call<Made>("POST", `/my/shops/${slug}/photos`, picture(), LEADER)).data.id;
    const saved = (await save({ kinds: [{ ...cake, photos: [photo] }] })).data;
    expect(saved).toMatchObject({ open: 1, photos: [photo], plan: { kinds: [{ photos: [photo] }] } });
    expect((await call<ShopPage>("GET", `/shops/${slug}`)).data.custom?.kinds[0].photos).toEqual([photo]);
  });

  it("what the shop asks is translated, and nothing anyone asked for is", async () => {
    const slug = await bakery();
    const { code } = (await ask(slug, { answers: { size: "8 寸", says: "小雨生日快乐" } })).data.custom;
    await call("POST", `/customs/${code}/notes`, { words: "耳朵想要长一点" }, { tail: "0101" });
    const { words } = (await call<WordsPage>("GET", `/my/shops/${slug}/words`, undefined, LEADER)).data;
    const texts = words.map((one) => one.text);
    for (const text of ["定制蛋糕", "图案可以照着你的图来做", "尺寸", "8 寸", "蛋糕上写什么", "取货前一天会联系你"]) expect(texts).toContain(text);
    expect(texts.join()).not.toMatch(/小兔子|小雨|耳朵|王小明/);
  });

  it("two at the shop at once: the second is told it changed", async () => {
    const slug = await bakery();
    const { code } = (await ask(slug)).data.custom;
    const both = await Promise.all([shopDoes(code, price), shopDoes(code, { ...price, price: 9900 })]);
    expect(both.filter((one) => one.status === 200).length).toBeGreaterThan(0);
    for (const one of both) expect(["ok", "409 busy"]).toContain(said(one));
    expect(said(await shopDoes(code, { do: "making" }))).toBe("409 state");
    expect(said(await shopDoes(code, { do: "quote", price: 1 }))).toBe("400 bad");
  });

  it("an example shop answers by itself, and shows a visitor nothing another one wrote", async () => {
    const slug = await bakery({}, true);
    const { code, tail } = (await ask(slug, { answers: { size: "6 寸", says: "给小雨的" } })).data.custom;
    const look: Sent = { session: `tuan-look--${slug}` };
    const list = (await call<CustomsPage>("GET", `/my/shops/${slug}/customs`, undefined, look)).data;
    expect(list.demo).toBe(true);
    expect(list.customs[0]).toMatchObject({ code, hidden: true, words: "", name: "王**", phone: "••••••••••", answers: [{ name: "尺寸", value: "6 寸" }] });
    expect(JSON.stringify(list)).not.toMatch(/小兔子|小雨|王小明/);
    expect((await call<ShopCustomPage>("GET", `/my/customs/${code}`, undefined, look)).data.notes).toEqual([]);
    expect(said(await shopDoes(code, price, look.session))).toBe("409 demo");
    // (its home counts its made-up ones too)
    expect((await call<MyHome>("GET", "/my", undefined, look)).data.shops[0].custom).toMatchObject({ on: true, open: 7 });
    const open = async () => (await call<CustomPage>("GET", `/customs/${code}?lang=en`, undefined, { tail })).data.custom;
    const later = (seconds: number) => env.DB.prepare("UPDATE customs SET created_at = created_at - ?1, updated_at = updated_at - ?1 WHERE code = ?2").bind(seconds * 1000, code).run();
    expect((await open()).status).toBe("new");
    await later(7);
    const quoted = await open();
    expect(quoted).toMatchObject({ status: "quoted", quote: { price: 6800, deposit: 3400 } });
    expect(quoted.quote?.words).toContain("answers by itself");
    expect((await call<CustomPage>("POST", `/customs/${code}`, { do: "agree", price: 6800 }, { tail })).data.custom.status).toBe("agreed");
    await later(9);
    expect(await open()).toMatchObject({ status: "making", depositAt: expect.any(Number) });
    await later(13);
    expect((await open()).status).toBe("ready");
  });
});
