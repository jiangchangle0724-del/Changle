// 早上一条 (T119): what's due today, in one word on the phone at eight in the morning. The rules (src/engine/morning.ts) and how
// it's said, then the Worker with a local D1. Made-up people only.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { type ApiError, type Made, type OfferPage, type OrderPage, type PushState, type ShopCustomPage } from "../src/api";
import { makeCode } from "../src/engine/ids";
import { morningNow, NOTHING_DUE, quietDay, together, toHand, type Morning } from "../src/engine/morning";
import { morningMessage } from "../src/engine/push";
import { vancouverDay, vancouverTime } from "../src/engine/time";
import { morningsDue, morningsOf } from "../src/server/morning";
import { tellMornings } from "../src/server/push";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { offerDoc } from "./sample";

const DAY = "2026-12-24";
const at = (hour: number, minute = 0) => vancouverTime(DAY, hour, minute);
const day = (more: Partial<Morning>): Morning => ({ ...NOTHING_DUE, ...more });

describe("a morning's word", () => {
  it("goes from eight to ten, and only on a day with something in it", () => {
    expect([7, 8, 9, 10, 20].map((hour) => morningNow(at(hour, 50)))).toEqual([false, true, true, false, false]);
    expect([quietDay(NOTHING_DUE), quietDay(day({ waiting: 1 })), quietDay(day({ closing: 1 })), toHand(day({ pick: 5, bring: 3, made: 1, booked: 9 }))]).toEqual([true, false, false, 9]);
  });

  it("says how much there is to hand over, then what it's made of", () => {
    const full = day({ pick: 5, pickAt: at(11, 30), bring: 3, made: 1, booked: 2, bookedAt: at(13), closing: 1, closes: { title: "周日烘焙", at: at(20) }, waiting: 2 });
    expect(morningMessage("zh", full)).toEqual({ t: "今天要交 9 单", b: "5 单来取，11:30 起 · 3 单要送 · 1 个定制 · 2 个预约，13:00 起 · 周日烘焙 20:00 截单 · 2 单等你确认", u: "/tuan/my", g: "morning" });
    expect(morningMessage("en", full)).toMatchObject({ t: "9 to hand over today", b: "5 pickups from 11:30 · 3 deliveries · 1 made to order · 2 bookings from 13:00 · 周日烘焙 closes at 20:00 · 2 to confirm" });
    expect(morningMessage("en", day({ pick: 1, pickAt: at(9), bring: 1, closing: 2, closes: { title: "a", at: at(18) } })).b).toBe("1 pickup from 09:00 · 1 delivery · 2 group buys close");
  });

  it("or what else the day holds: bookings, group buys closing, what waits to be confirmed", () => {
    expect(morningMessage("zh", day({ booked: 6, bookedAt: at(13), waiting: 1 }))).toMatchObject({ t: "今天有 6 个预约", b: "第一个 13:00 · 1 单等你确认" });
    expect(morningMessage("en", day({ booked: 1, bookedAt: at(13) }))).toMatchObject({ t: "1 booking today", b: "The first at 13:00" });
    expect(morningMessage("zh", day({ closing: 2, closes: { title: "周日烘焙", at: at(20) } }))).toMatchObject({ t: "今天有 2 个团截单", b: "周日烘焙 20:00 截单" });
    expect(morningMessage("en", day({ closing: 1, closes: { title: "Sunday bake", at: at(20) }, waiting: 3 }))).toMatchObject({ t: "1 group buy closes today", b: "Sunday bake closes at 20:00 · 3 to confirm" });
    expect([morningMessage("zh", day({ waiting: 2 })), morningMessage("en", day({ waiting: 1 }))].map(({ t, b }) => [t, b])).toEqual([["有 2 单等你确认", "点开看看"], ["1 waiting for your word", "Tap to have a look"]]);
    // (到货告诉我, T126: said along with the rest; by itself it's no reason to ring)
    expect(morningMessage("zh", day({ pick: 2, wanted: 5 })).b).toBe("2 单来取 · 5 人等到货");
    expect(morningMessage("en", day({ pick: 1, wanted: 1 })).b).toBe("1 pickup · 1 waiting for a restock");
    expect(quietDay(day({ wanted: 9 }))).toBe(true);
  });

  it("two shops of one person's are one word", () => {
    const [a, b] = [day({ pick: 2, pickAt: at(15), closes: { title: "晚的", at: at(21) }, closing: 1 }), day({ pick: 1, pickAt: at(10), bring: 1, closes: { title: "早的", at: at(18) }, closing: 1, waiting: 4 })];
    expect(together(a, b)).toEqual(day({ pick: 3, pickAt: at(10), bring: 1, closing: 2, closes: { title: "早的", at: at(18) }, waiting: 4 }));
    expect(together(b, a)).toEqual(together(a, b));
    expect(together(NOTHING_DUE, a)).toEqual(a);
  });
});

// ---------- the Worker ----------

let nth = 0;
let network = "";
beforeEach(() => {
  network = `198.51.113.${1 + (++nth % 250)}`;
});
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, session?: string): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = { "cf-connecting-ip": network };
  if (session) headers.authorization = `Bearer ${session}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const said = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);
const KEYS = { p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", auth: "BTBZMqHH6r4Tts7J_aSIgg" };
const pushed = async () => ((await (await env.ROOMS.fetch("https://rooms.test/test/pushes")).json()) as { endpoint: string }[]).map((one) => one.endpoint.split("/").at(-1)!);

describe("early in the day, at the shops there are", () => {
  // (now, whatever the clock says: the orders below are put on this very day)
  const now = Date.now();
  const today = vancouverDay(now);
  const eight = vancouverTime(today, 8, 5);
  const LEADER = SESSION.leader;

  /** A shop of the leader's with an order for later today, one to bring, one nobody confirmed, and a cake; everybody else's phones put away. */
  async function shop() {
    const slug = `early-${makeCode(() => Math.random(), 8, true)}`;
    const shop = await call<Made>("POST", "/admin/shops", { slug, name: "早安小铺", kind: "bakery", contact: "微信 early", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] }, SESSION.owner);
    expect(said(shop)).toBe("ok");
    await env.DB.prepare("DELETE FROM push_subs WHERE kind = 'merchant'").run();
    const doc = offerDoc(eight + 5 * 86_400_000);
    const made = await call<Made>("POST", `/my/shops/${slug}/offers`, { ...doc, rules: [{ label: "列治文", fee: 500, hours: "每天 6–9pm" }] }, LEADER);
    const { offer, items, points, rules } = (await call<OfferPage>("GET", `/offers/${made.data.id}`)).data;
    const order = async (how: "pickup" | "delivery", confirm = true) => {
      network = `198.51.113.${1 + (++nth % 250)}`;
      const sent = await call<OrderPage>("POST", `/offers/${offer.id}/orders`, { key: makeCode(() => Math.random(), 24), name: `客人 ${nth}`, phone: `604-555-0${100 + (nth % 899)}`, how, ...(how === "pickup" ? { pickupId: points[0].id } : { ruleId: rules[0].id, address: "88 Example Ave, Richmond V6Y 1A1" }), lines: [{ itemId: items.find((one) => one.name.startsWith("东北"))!.id, qty: 1000 }] });
      expect(said(sent)).toBe("ok");
      if (confirm) expect(said(await call("POST", `/my/orders/${sent.data.order.code}`, { do: "confirm" }, LEADER))).toBe("ok");
      return sent.data.order.code;
    };
    const its = (days: Map<string, Morning>) => days.get("leader@example.com");
    return { slug, id: (await env.DB.prepare("SELECT id FROM shops WHERE slug = ?").bind(slug).first<string>("id"))!, offer, order, its };
  }
  const phoneOf = (name: string, more: Record<string, unknown> = {}, session: string = LEADER) => call<PushState>("POST", "/my/push", { do: "on", sub: { endpoint: `https://push.test/${name}`, keys: KEYS }, lang: "zh", ...more }, session);

  it("counts what has a day: booked for today, in and to be brought, made to order, closing, waiting for a word", async () => {
    const here = await shop();
    // (the leader runs the other tests' shops too: what this one adds is what's looked at)
    const before = here.its(await morningsOf(env.DB, ["leader@example.com"], eight)) ?? NOTHING_DUE;
    const [slot, tomorrow, done] = [await here.order("pickup"), await here.order("pickup"), await here.order("pickup")];
    const put = (code: string, set: string, ...binds: unknown[]) => env.DB.prepare(`UPDATE orders SET ${set} WHERE code = ?`).bind(...binds, code).run();
    await put(slot, "slot_at = ?, slot_end = ?", vancouverTime(today, 8, 30), vancouverTime(today, 9));
    await put(tomorrow, "slot_at = ?, slot_end = ?", vancouverTime(today, 8, 30) + 86_400_000, vancouverTime(today, 9) + 86_400_000);
    await put(done, "slot_at = ?, slot_end = ?, picked_at = 1", vancouverTime(today, 8, 30), vancouverTime(today, 9));
    await here.order("delivery");
    await here.order("pickup", false);
    const sum = async () => here.its(await morningsOf(env.DB, ["leader@example.com"], eight))!;
    let was = await sum();
    // (to be brought, once the goods are in)
    expect([was.pick - before.pick, was.bring - before.bring, was.waiting - before.waiting]).toEqual([1, 0, 1]);
    expect(was.pickAt).toBeLessThanOrEqual(vancouverTime(today, 8, 30));
    expect(said(await call("POST", `/my/offers/${here.offer.id}`, { do: "arrived", note: "" }, LEADER))).toBe("ok");
    expect((await sum()).bring - before.bring).toBe(1);

    const cakes = { on: true, kinds: [{ id: "cake", name: "定制蛋糕", note: "", from: 6800, photos: [], asks: [] }], lead: 1, ahead: 60, week: Array.from({ length: 7 }, () => true), shut: [], most: 0, deposit: 0, pickup: true, delivery: false, address: "", note: "" };
    expect(said(await call("POST", `/my/shops/${here.slug}/custom`, cakes, LEADER))).toBe("ok");
    expect(said(await call<ShopCustomPage>("POST", `/my/shops/${here.slug}/customs`, { key: makeCode(() => Math.random(), 24), kind: "cake", name: "妮妮妈妈", phone: "", day: today, price: 16800, deposit: 0, got: "none", how: "pickup", address: "", words: "" }, LEADER))).toBe("ok");
    was = await sum();
    expect(was.made - before.made).toBe(1);
    // it closes tonight
    await env.DB.prepare("UPDATE offers SET closes_at = ?, title = '今晚截单' WHERE id = ?").bind(vancouverTime(today, 20), here.offer.id).run();
    was = await sum();
    expect(was.closing - before.closing).toBe(1);
    expect(was.closes!.at).toBeLessThanOrEqual(vancouverTime(today, 20));
    // someone who may not handle its orders hears nothing of them
    expect(await morningsOf(env.DB, ["nobody@example.com"], eight)).toEqual(new Map());
  });

  it("each phone hears once a day, in the morning; not one that turned it off, nor on a day with nothing in it", async () => {
    const here = await shop();
    await here.order("pickup", false);
    expect(said(await phoneOf("early-a"))).toBe("ok");
    expect(said(await phoneOf("early-b", { morning: false }))).toBe("ok");
    // (another account, that runs nothing)
    expect(said(await phoneOf("early-c", {}, SESSION.visitor))).toBe("ok");
    await pushed();
    expect(await tellMornings(env, vancouverTime(today, 7, 50))).toBe(0);
    expect(await tellMornings(env, eight)).toBe(1);
    expect(await pushed()).toEqual(["early-a"]);
    expect(await tellMornings(env, eight + 600_000)).toBe(0);
    expect(await morningsDue(env.DB, today, 10)).toEqual([]);
    expect(await pushed()).toEqual([]);

    // tomorrow again; and on it goes for the one that asked for it back
    expect(said(await phoneOf("early-b", { morning: true }))).toBe("ok");
    expect(await tellMornings(env, eight + 86_400_000)).toBe(2);
    expect((await pushed()).sort()).toEqual(["early-a", "early-b"]);
    // (asked for again with nothing said of mornings, as an older page does: it stays as it was)
    expect(said(await phoneOf("early-b", { morning: false }))).toBe("ok");
    expect(said(await phoneOf("early-b"))).toBe("ok");
    expect(await tellMornings(env, eight + 2 * 86_400_000)).toBe(1);
    expect(await pushed()).toEqual(["early-a"]);
    await env.DB.prepare("DELETE FROM push_subs WHERE kind = 'merchant'").run();
  });
});
