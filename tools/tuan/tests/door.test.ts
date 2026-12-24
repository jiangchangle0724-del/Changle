// 门牌，点头以后才说 (T111): where exactly something is picked up, or somebody's to come, for a shop that keeps it to itself (a
// home kitchen, a home studio). It's told on the ticket of whoever the shop said yes to, until that's over, and nowhere
// else: every test here also looks for it in what anybody can read. The Worker with a local D1; made-up people and places.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { TAIL_HEADER, type ApiError, type BookingPage, type BookingSetup, type BookPage, type CustomOffer, type CustomPage, type CustomSetup, type HomePage, type Made, type MyOfferDoc, type OfferPage, type OrderPage, type ShopPage } from "../src/api";
import type { BookingPlan } from "../src/engine/booking";
import type { CustomPlan } from "../src/engine/custom";
import { makeCode } from "../src/engine/ids";
import { DOOR_DAYS, isAddress, whereTo } from "../src/engine/place";
import { vancouverDay } from "../src/engine/time";
import { shopWords } from "../src/server/words";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";

const DAY = 86_400_000;
/** Nobody's: what no page but one ticket may ever say. (No other test says it either: they share a database, and home has every shop.) */
const DOOR = "123 Paperboat Lane #5, Burnaby\n到了按纸船 0505";
const SECRET = /Paperboat|纸船 0505/;

describe("which of what's said of where a map is asked for", () => {
  it("is the most exact that's an address, and none where none is", () => {
    expect(whereTo("123 Paperboat Lane #5, Burnaby", "Metrotown 附近")).toBe("123 Paperboat Lane #5, Burnaby");
    // (its street and its city, not how to get in: a map asked for that too may find nothing)
    expect(whereTo(DOOR)).toBe("123 Paperboat Lane #5, Burnaby");
    expect(whereTo("8 Example Rd, Richmond, back door")).toBe("8 Example Rd, Richmond");
    expect(whereTo("Unit 5\n123 E 8th Ave 5 号，温哥华，V5T 1R7\n按两下铃")).toBe("123 E 8th Ave, 温哥华, V5T 1R7");
    expect(whereTo("1203-123 Example St")).toBe("1203-123 Example St");
    // (the door says only how to get in: the street's the public one)
    expect(whereTo("到了按 5", "8 Example Rd, Richmond")).toBe("8 Example Rd, Richmond");
    expect([whereTo("", "Metrotown 附近"), whereTo(undefined, undefined), whereTo()]).toEqual(["", "", ""]);
    expect(isAddress(DOOR)).toBe(true);
  });
});

// ---------- the Worker ----------

let nth = 0;
let network = "";
beforeEach(() => {
  network = `198.51.110.${++nth}`;
});
interface Sent {
  session?: string;
  tail?: string;
}
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, { session, tail }: Sent = {}): Promise<{ status: number; data: T }> {
  const headers = new Headers({ "cf-connecting-ip": network });
  if (session) headers.set("authorization", `Bearer ${session}`);
  if (tail) headers.set(TAIL_HEADER, tail);
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const said = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);
const key = () => makeCode(() => Math.random(), 24);
const LEADER: Sent = { session: SESSION.leader };
const OWNER: Sent = { session: SESSION.owner };

async function shop(): Promise<string> {
  const slug = `door-${makeCode(() => Math.random(), 8, true)}`;
  expect(said(await call<Made>("POST", "/admin/shops", { slug, name: "门牌私厨", kind: "kitchen", contact: "微信 door", pay: "现金", listed: true, members: ["leader@example.com"] }, OWNER))).toBe("ok");
  return slug;
}
/** Everything here anybody may read, as it's sent: its door is in none of it. */
async function nowhere(slug: string, more: string[] = []): Promise<void> {
  const paths = ["/tuan/", `/tuan/s/${slug}`, "/tuan/api/home", `/tuan/api/shops/${slug}`, `/tuan/api/shops/${slug}/custom`, `/tuan/api/shops/${slug}/booking`, ...more];
  for (const path of paths) {
    const res = await worker.fetch(new Request(`https://changle.ca${path}`, { headers: { "cf-connecting-ip": network } }), env);
    expect(await res.text(), path).not.toMatch(SECRET);
  }
}

const offer = (points: object[]) => ({
  title: "周六家宴",
  note: "",
  closesAt: Date.now() + DAY,
  roster: "names",
  open: true,
  items: [{ name: "红烧肉", variant: "", unit: "each", price: 1800, step: 1000, min: 1000, max: null, stock: null, detail: "", photo: null }],
  points,
  rules: [],
  deals: [],
});
const POINT = { name: "本拿比 · Metrotown", address: "天车站走路五分钟", hours: "周六 2–6pm", door: DOOR };

describe("取货点的门牌", () => {
  async function open(points: object[] = [POINT]) {
    const slug = await shop();
    const made = await call<Made>("POST", `/my/shops/${slug}/offers`, offer(points), LEADER);
    expect(said(made)).toBe("ok");
    const { id } = made.data;
    const page = (await call<OfferPage>("GET", `/offers/${id}`)).data;
    return { slug, id, page, open: [`/tuan/t/${id}`, `/tuan/api/offers/${id}`] };
  }
  const place = async ({ id, page }: Awaited<ReturnType<typeof open>>) =>
    (await call<OrderPage>("POST", `/offers/${id}/orders`, { key: key(), name: "王小美", phone: "604-555-0171", how: "pickup", pickupId: page.points[0].id, lines: [{ itemId: page.items[0].id, qty: 1000 }] })).data;
  const mine = async (code: string) => (await call<OrderPage>("GET", `/orders/${code}`, undefined, { tail: "0171" })).data;
  const move = async (code: string, body: object) => expect(said(await call("POST", `/my/orders/${code}`, body, LEADER))).toBe("ok");

  it("is told on the ticket once the shop has confirmed the order, and until it's picked up; anybody else reads only that there's one", async () => {
    const at = await open();
    expect(at.page.points[0]).toEqual({ id: at.page.points[0].id, name: POINT.name, address: POINT.address, hours: POINT.hours, exact: true });
    const placed = await place(at);
    // (waiting for the shop: there's one, told then)
    expect(placed.door).toBe("");
    const { code } = placed.order;
    expect((await mine(code)).door).toBe("");
    await move(code, { do: "confirm" });
    expect((await mine(code)).door).toBe(DOOR);
    await nowhere(at.slug, [...at.open, `/tuan/api/shops/${at.slug}/pickup.ics?day=${vancouverDay(Date.now() + DAY)}&point=${at.page.points[0].id}&how=pickup`]);
    // (it's in: still to be picked up)
    await move(code, { do: "picked", on: true });
    expect(await mine(code)).not.toHaveProperty("door");
  });

  it("isn't told to one that's cancelled, that's brought to them, or that nobody ticked off long after its time", async () => {
    const at = await open();
    const [off, late] = [await place(at), await place(at)];
    for (const { order } of [off, late]) await move(order.code, { do: "confirm" });
    await move(off.order.code, { do: "cancel" });
    expect(await mine(off.order.code)).not.toHaveProperty("door");
    const long = Date.now() - (DOOR_DAYS + 1) * DAY;
    await env.DB.prepare("UPDATE offers SET closes_at = ? WHERE id = ?").bind(long, at.id).run();
    expect((await mine(late.order.code)).door).toBe(DOOR);
    await env.DB.prepare("UPDATE orders SET created_at = ? WHERE code = ?").bind(long, late.order.code).run();
    expect(await mine(late.order.code)).not.toHaveProperty("door");
  });

  it("isn't spoken of where the shop gave none", async () => {
    const at = await open([{ ...POINT, door: undefined }]);
    expect(at.page.points[0]).not.toHaveProperty("exact");
    const { order } = await place(at);
    await move(order.code, { do: "confirm" });
    expect(await mine(order.code)).not.toHaveProperty("door");
  });

  it("is its merchant's to read and change; a page from before it was asked leaves it as it was", async () => {
    const at = await open();
    const doc = async () => (await call<MyOfferDoc>("GET", `/my/offers/${at.id}/doc`, undefined, LEADER)).data;
    const save = async (points: object[]) => {
      const { offer: { title, note, closesAt, roster }, items, rules, deals, revision } = await doc();
      expect(said(await call("POST", `/my/offers/${at.id}/doc`, { title, note, closesAt, roster, items: items.map(({ used: _used, sold: _sold, ...item }) => item), rules, deals, points, revision }, LEADER))).toBe("ok");
    };
    const [{ used: _used, ...point }] = (await doc()).points;
    expect(point).toMatchObject({ ...POINT });
    expect(point).not.toHaveProperty("exact");
    const { door: _door, ...older } = point;
    await save([{ ...older, hours: "周六 3–6pm" }]);
    expect((await doc()).points[0]).toMatchObject({ hours: "周六 3–6pm", door: DOOR });
    await save([{ ...point, door: "  5 号门  " }]);
    expect((await doc()).points[0].door).toBe("5 号门");
    // (moved while an order waits to be picked up: its ticket says where it is now)
    const { order } = await place(at);
    await move(order.code, { do: "confirm" });
    expect((await mine(order.code)).door).toBe("5 号门");
    await save([{ ...point, door: "" }]);
    expect((await doc()).points[0].door).toBe("");
    expect(await mine(order.code)).not.toHaveProperty("door");
    expect((await call<OfferPage>("GET", `/offers/${at.id}`)).data.points[0]).not.toHaveProperty("exact");
    // (nobody else's to read)
    expect(said(await call("GET", `/my/offers/${at.id}/doc`, undefined, { session: SESSION.visitor }))).toBe("403 forbidden");
  });

  it("is never among the words sent to be translated", async () => {
    const { slug } = await open();
    const { id } = (await env.DB.prepare("SELECT id FROM shops WHERE slug = ?").bind(slug).first<{ id: string }>())!;
    const words = JSON.stringify(await shopWords(env.DB, id, Date.now()));
    expect(words).toContain(POINT.address);
    expect(words).not.toMatch(SECRET);
  });
});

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
  delivery: true,
  address: "Metrotown 附近",
  note: "",
};

describe("定制的门牌", () => {
  const ask = async (slug: string, more: object = {}) =>
    (await call<CustomPage>("POST", `/shops/${slug}/customs`, { key: key(), kind: "cake", answers: {}, words: "一只小兔子", day: vancouverDay(Date.now() + 5 * DAY), how: "pickup", name: "王小美", phone: "604-555-0172", ...more })).data;
  const mine = async (code: string) => (await call<CustomPage>("GET", `/customs/${code}`, undefined, { tail: "0172" })).data;
  const does = async (code: string, body: object) => expect(said(await call("POST", `/my/customs/${code}`, body, LEADER))).toBe("ok");

  it("is told once it's agreed, and until they have it", async () => {
    const slug = await shop();
    const saved = await call<CustomSetup>("POST", `/my/shops/${slug}/custom`, { ...CAKES, door: DOOR }, LEADER);
    expect(saved.data.plan).toMatchObject({ address: "Metrotown 附近", door: DOOR, exact: true });
    const seen = (await call<CustomOffer>("GET", `/shops/${slug}/custom`)).data.plan;
    expect(seen).toMatchObject({ address: "Metrotown 附近", exact: true });
    expect(seen).not.toHaveProperty("door");
    const asked = await ask(slug);
    expect(asked.door).toBe("");
    const { code } = asked.custom;
    await does(code, { do: "quote", price: 8800, deposit: 0, words: "", days: 3 });
    expect((await mine(code)).door).toBe("");
    const agreed = await call<CustomPage>("POST", `/customs/${code}`, { do: "agree", price: 8800 }, { tail: "0172" });
    expect(agreed.data.door).toBe(DOOR);
    await does(code, { do: "making" });
    await does(code, { do: "ready" });
    expect((await mine(code)).door).toBe(DOOR);
    await nowhere(slug, [`/tuan/s/${slug}/custom`]);
    await does(code, { do: "done" });
    expect(await mine(code)).not.toHaveProperty("door");
    // (brought to them: nobody comes)
    expect(await ask(slug, { how: "delivery", address: "8 Example Rd, Burnaby" })).not.toHaveProperty("door");
  });

  it("stays as it was when a page from before it was asked saves, and goes when it's emptied", async () => {
    const slug = await shop();
    const save = async (plan: object) => (await call<CustomSetup>("POST", `/my/shops/${slug}/custom`, plan, LEADER)).data.plan;
    await save({ ...CAKES, door: DOOR });
    // (nor does saying there's one, or not, change it)
    expect(await save({ ...CAKES, note: "提前三天" })).toMatchObject({ door: DOOR, exact: true, note: "提前三天" });
    const emptied = await save({ ...CAKES, exact: true, door: " " });
    expect(emptied).toMatchObject({ door: "" });
    expect(emptied).not.toHaveProperty("exact");
    expect(await ask(slug)).not.toHaveProperty("door");
  });
});

const NAILS: BookingPlan = {
  on: true,
  unit: "seat",
  kinds: [{ id: "nails", name: "美甲", note: "", count: 1, price: 6000, seats: 1, minutes: 60 }],
  shared: 0,
  week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })),
  shut: [],
  step: 30,
  least: 60,
  most: 60,
  lead: 0,
  ahead: 14,
  hold: 15,
  gap: 0,
  ask: true,
  live: false,
  line: false,
  address: "列治文，Lansdowne 附近",
  note: "",
};

describe("预约的门牌", () => {
  const MIN = 60_000;
  const slot = () => Math.ceil((Date.now() + 5 * MIN) / (30 * MIN)) * 30 * MIN;
  const book = async (slug: string) => {
    const made = await call<BookingPage>("POST", `/shops/${slug}/bookings`, { key: key(), kind: "nails", at: slot(), minutes: 60, people: 1, name: "王小美", phone: "604-555-0173" });
    expect(said(made)).toBe("ok");
    return made.data;
  };
  const mine = async (code: string) => (await call<BookingPage>("GET", `/bookings/${code}`, undefined, { tail: "0173" })).data;
  const act = async (code: string, move: string) => expect(said(await call("POST", `/my/bookings/${code}`, { do: move }, LEADER))).toBe("ok");
  const open = async (more: object = {}) => {
    const slug = await shop();
    expect(said(await call<BookingSetup>("POST", `/my/shops/${slug}/booking`, { ...NAILS, door: DOOR, ...more }, LEADER))).toBe("ok");
    return slug;
  };

  it("is told once the shop has said yes, and until it's over", async () => {
    const slug = await open();
    const seen = (await call<BookPage>("GET", `/shops/${slug}/booking`)).data.plan;
    expect(seen).toMatchObject({ address: NAILS.address, exact: true });
    expect(seen).not.toHaveProperty("door");
    const waits = await book(slug);
    expect(waits.booking.status).toBe("new");
    expect(waits.door).toBe("");
    const { code } = waits.booking;
    await act(code, "confirm");
    expect((await mine(code)).door).toBe(DOOR);
    await nowhere(slug, [`/tuan/s/${slug}/book`, `/tuan/api/shops/${slug}/booking.ics?at=${waits.booking.at}&end=${waits.booking.end}&kind=nails`]);
    await act(code, "here");
    expect((await mine(code)).door).toBe(DOOR);
    await act(code, "done");
    expect(await mine(code)).not.toHaveProperty("door");
  });

  it("is theirs at once where every booking is, never once it's called off, nor once its time is past though nobody ticked it off", async () => {
    const slug = await open({ ask: false });
    const made = await book(slug);
    expect(made.door).toBe(DOOR);
    const { code } = made.booking;
    await env.DB.prepare("UPDATE bookings SET at = ?, end_at = ? WHERE code = ?").bind(Date.now() - 2 * 60 * MIN, Date.now() - 60 * MIN, code).run();
    expect(await mine(code)).not.toHaveProperty("door");
    const other = await book(slug);
    expect((await call<BookingPage>("POST", `/bookings/${other.booking.code}`, { do: "cancel" }, { tail: "0173" })).data).not.toHaveProperty("door");
  });

  it("stays as it was when a page from before it was asked saves", async () => {
    const slug = await open();
    const again = await call<BookingSetup>("POST", `/my/shops/${slug}/booking`, { ...NAILS, hold: 10 }, LEADER);
    expect(again.data.plan).toMatchObject({ hold: 10, door: DOOR, exact: true });
  });
});

describe("首页和店铺页", () => {
  it("say of a place only what everybody may know", async () => {
    const slug = await shop();
    await call<Made>("POST", `/my/shops/${slug}/offers`, offer([POINT]), LEADER);
    const home = (await call<HomePage>("GET", "/home")).data;
    expect(JSON.stringify(home)).not.toMatch(SECRET);
    expect(JSON.stringify((await call<ShopPage>("GET", `/shops/${slug}`)).data)).not.toMatch(SECRET);
  });
});
