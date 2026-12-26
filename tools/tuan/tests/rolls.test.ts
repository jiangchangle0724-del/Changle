// 每周都开 (T154). The rules (src/engine/rolls.ts), then the Worker with a local D1. Made-up goods and people only.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { TAIL_HEADER, type ApiError, type Made, type MyHome, type MyOfferDoc, type MyOfferPage, type OfferPage, type OrderPage, type PushState } from "../src/api";
import { makeCode } from "../src/engine/ids";
import { nextUpMessage } from "../src/engine/push";
import { heldOf, heldWhy, nextAt, nextTimes, nextTitle, opensOf, opensParts, readWeekly, shiftDates, weeklyIn, weekMinute, type Weekly } from "../src/engine/rolls";
import { vancouverTime } from "../src/engine/time";
import { autoTitle } from "../src/engine/title";
import { rollOffers } from "../src/server/rolls";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { offerDoc } from "./sample";

const DAY = 86_400_000;
/** Friday the 25th, at eight in the evening. */
const FRIDAY = vancouverTime("2026-12-25", 20);
const MONDAY_TEN = 1 * 1440 + 600;

describe("when the next one closes and opens", () => {
  it("is a week on, and takes orders at once or from the day and hour that was said", () => {
    expect(weekMinute(FRIDAY)).toBe(5 * 1440 + 1200);
    expect(nextTimes(FRIDAY, { opens: null }, FRIDAY + 600_000)).toEqual({ closesAt: FRIDAY + 7 * DAY, opensAt: null, days: 7 });
    expect(nextTimes(FRIDAY, { opens: MONDAY_TEN }, FRIDAY + 600_000)).toEqual({ closesAt: FRIDAY + 7 * DAY, opensAt: vancouverTime("2026-12-28", 10), days: 7 });
    // (looked at while this one's still on: the same)
    expect(nextTimes(FRIDAY, { opens: MONDAY_TEN }, FRIDAY - 3 * DAY)).toEqual(nextTimes(FRIDAY, { opens: MONDAY_TEN }, FRIDAY + 600_000));
    expect(nextTimes(FRIDAY, { opens: null }, FRIDAY - 3 * DAY)).toEqual({ closesAt: FRIDAY + 7 * DAY, opensAt: FRIDAY, days: 7 });
    // (put up late, past its opening: at once; past the day before it closes: the week after)
    expect(nextTimes(FRIDAY, { opens: MONDAY_TEN }, vancouverTime("2026-12-28", 11)).opensAt).toBeNull();
    expect(nextTimes(FRIDAY, { opens: null }, FRIDAY + 6 * DAY + 1)).toMatchObject({ closesAt: FRIDAY + 14 * DAY, opensAt: FRIDAY + 7 * DAY, days: 14 });
    // (its opening the very minute it closes is as good as at once)
    expect(nextTimes(FRIDAY, { opens: 5 * 1440 + 1200 }, FRIDAY + 1).opensAt).toBeNull();
    expect([nextAt(FRIDAY, 5 * 1440 + 1201) - FRIDAY, nextAt(FRIDAY, 5 * 1440 + 1199) - FRIDAY]).toEqual([60_000, 7 * DAY - 60_000]);
  });

  it("leaves a week out where that was said, and the days its shop is off; that week it's still to open", () => {
    expect(nextTimes(FRIDAY, { opens: null, skip: true }, FRIDAY + 1)).toEqual({ closesAt: FRIDAY + 14 * DAY, opensAt: FRIDAY + 7 * DAY, days: 14 });
    expect(nextTimes(FRIDAY, { opens: MONDAY_TEN, skip: true }, FRIDAY + 1)).toEqual({ closesAt: FRIDAY + 14 * DAY, opensAt: vancouverTime("2027-01-04", 10), days: 14 });
    expect(nextTimes(FRIDAY, { opens: null }, FRIDAY + 1, { from: "2026-12-30", until: "2027-01-08", say: "" })).toMatchObject({ closesAt: FRIDAY + 21 * DAY, opensAt: FRIDAY + 14 * DAY });
  });

  it("is read only where it holds, and kept with how quiet it's been", () => {
    expect([readWeekly(undefined), readWeekly(null), readWeekly({ opens: null }), readWeekly({ opens: 0, skip: true, quiet: 9 }), readWeekly({ opens: 10_079, skip: false })]).toEqual([null, null, { opens: null }, { opens: 0, skip: true }, { opens: 10_079 }]);
    for (const bad of [true, "weekly", [], {}, { opens: -1 }, { opens: 10_080 }, { opens: 1.5 }, { opens: "600" }]) expect(readWeekly(bad), JSON.stringify(bad)).toBe("bad");
    expect([weeklyIn(""), weeklyIn("{"), weeklyIn('{"opens":"x"}'), weeklyIn('{"opens":600,"quiet":2}')]).toEqual([null, null, null, { opens: 600, quiet: 2 }]);
    expect([opensOf(1, "10:00"), opensOf(7, "10:00"), opensOf(0, "ten"), opensParts(MONDAY_TEN), opensParts(5)]).toEqual([MONDAY_TEN, null, null, { day: 1, clock: "10:00" }, { day: 0, clock: "00:05" }]);
  });

  it("waits until somebody has looked at the last one's orders, and stops after three weeks without any", () => {
    expect(heldWhy({ standing: 5, answered: 0 })).toBe("unseen");
    expect(heldWhy({ standing: 5, answered: 1, quiet: 2 })).toBeNull();
    expect([0, 1, 2].map((quiet) => heldWhy({ standing: 0, answered: 0, quiet }))).toEqual([null, null, "quiet"]);
  });
});

describe("the dates in its words", () => {
  const on = (text: string, days = 7) => shiftDates(text, FRIDAY, days);
  it("move on with it, however they're written", () => {
    expect(on("12月26日 周六 2–6pm 取货")).toBe("1月2日 周六 2–6pm 取货");
    expect(on("周六大米团 12/26")).toBe("周六大米团 1/2");
    expect(on("12/26-27 两天都能取")).toBe("1/2-3 两天都能取");
    expect(on("12月24-25日截单，12 月 26 号取")).toBe("12月31-1月1日截单，1 月 2 号取");
    expect(on("12月26日到12月27日")).toBe("1月2日到1月3日");
    expect(on("12.26周六取")).toBe("1.2周六取");
    expect(on("Order by Dec 25, pick up Saturday, December 26th")).toBe("Order by Jan 1, pick up Saturday, January 2nd");
    expect(on("26 Dec, 2pm · DEC 27 · Sat Dec. 26")).toBe("2 Jan, 2pm · JAN 3 · Sat Jan. 2");
    expect(on("2026-12-26")).toBe("2027-01-02");
    // (written with noughts, it stays so)
    expect(on("12/19 开，01/02 取")).toBe("12/26 开，01/09 取");
    expect(shiftDates("1/2 周六取", vancouverTime("2027-01-01", 20), 7)).toBe("1/9 周六取");
  });
  it("and nothing else does: amounts, prices, hours, shares, other days", () => {
    for (const same of ["1/2 磅一份", "半只 1/2 只鸭", "3/4 lb", "每份 $12.26", "$12/26 oz", "24/7", "周六 2–6pm", "11:30-12:30", "9/11 那天", "5月1日成立", "12 个装", "2–3 天内送到", "满 50 减 5", "604-555-0112", "V6B 1A1", "买 2 送 1", "May I have 10?", "100/200"])
      expect(on(same), same).toBe(same);
    // (just past New Year half a pound is still half a pound)
    for (const same of ["1/2 磅", "1/2 lb", "1/3 份", "1/2 price", "1.2 磅", "加 1/2 杯水"]) expect(shiftDates(same, vancouverTime("2027-01-01", 20), 7), same).toBe(same);
    expect(on("12/26 取", 0)).toBe("12/26 取");
  });

  it("give it its name: its own goods and day where nobody wrote one, and the ninth after the eighth", () => {
    const goods = ["红烧狮子头", "梅菜扣肉"];
    for (const lang of ["zh", "en"] as const) expect(nextTitle(autoTitle(goods, FRIDAY, lang), goods, FRIDAY, FRIDAY + 7 * DAY)).toBe(autoTitle(goods, FRIDAY + 7 * DAY, lang));
    expect(nextTitle("大米团第 8 期 · 12/26 取", goods, FRIDAY, FRIDAY + 7 * DAY)).toBe("大米团第 9 期 · 1/2 取");
    expect(nextTitle("周六家宴 · 每周五晚截单", goods, FRIDAY, FRIDAY + 7 * DAY)).toBe("周六家宴 · 每周五晚截单");
  });
});

// ---------- the Worker ----------

let nth = 0;
let network = "";
beforeEach(() => void (network = `198.51.120.${++nth}`));
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, session?: string, tail?: string): Promise<{ status: number; data: T; raw: string }> {
  const headers = new Headers({ "cf-connecting-ip": network });
  if (session) headers.set("authorization", `Bearer ${session}`);
  if (tail) headers.set(TAIL_HEADER, tail);
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const raw = await res.text();
  return { status: res.status, data: JSON.parse(raw) as T, raw };
}
const how = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);
const { leader, owner, helper } = SESSION;

async function shop(demo = false): Promise<string> {
  const slug = `roll-${makeCode(() => Math.random(), 8, true)}`;
  expect(how(await call("POST", "/admin/shops", { slug, demo, name: `每周小店 ${slug.slice(5)}`, kind: "leader", contact: "微信 weekly", members: ["leader@example.com"] }, owner))).toBe("ok");
  return slug;
}
const document = (weekly: Weekly | null, more: Record<string, unknown> = {}) => ({ ...offerDoc(Date.now() + DAY), title: "周六家宴", weekly, ...more });
async function group(slug: string, weekly: Weekly | null = { opens: null }, more: Record<string, unknown> = {}): Promise<string> {
  const made = await call<Made>("POST", `/my/shops/${slug}/offers`, document(weekly, more), leader);
  expect(how(made), made.raw).toBe("ok");
  return made.data.id;
}
let people = 700;
async function placed(id: string, seen = true): Promise<string> {
  const page = (await call<OfferPage>("GET", `/offers/${id}`)).data;
  const phone = `604555${String(++people).padStart(4, "0")}`;
  const res = await call<OrderPage>("POST", `/offers/${id}/orders`, { key: makeCode(() => Math.random(), 24), name: "王小美", phone, how: "pickup", pickupId: page.points[0].id, lines: [{ itemId: page.items[0].id, qty: 1000 }] });
  expect(how(res), res.raw).toBe("ok");
  if (seen) expect(how(await call("POST", `/my/orders/${res.data.order.code}`, { do: "confirm" }, leader))).toBe("ok");
  return res.data.order.code;
}
/** It closes, ten minutes ago unless said, as it would have: what's in it was made a week before. */
async function over(id: string, ago = 600_000): Promise<number> {
  const at = Date.now() - ago - (Date.now() % 60_000);
  await env.DB.prepare("UPDATE offers SET closes_at = ?2, created_at = created_at - ?3 WHERE id = ?1").bind(id, at, 7 * DAY).run();
  return at;
}
/** The timer's part, as often as it finds any. */
async function run(now = Date.now(), on: typeof env = env): Promise<number> {
  let up = 0;
  for (let n = await rollOffers(on, now); n; n = await rollOffers(on, now)) up += n;
  return up;
}
const mine = async (id: string) => (await call<MyOfferPage>("GET", `/my/offers/${id}`, undefined, leader)).data;
const docOf = async (id: string) => (await call<MyOfferDoc>("GET", `/my/offers/${id}/doc`, undefined, leader)).data;
const seen = async (id: string) => (await call<OfferPage>("GET", `/offers/${id}`)).data;

describe("a group buy that comes every week", () => {
  it("puts up its next one once it has closed: the same goods, places and deals, its dates moved on, its limits full again", async () => {
    const slug = await shop();
    const days = (n: number) => new Date(Date.now() + n * DAY);
    // (its words name the day it's fetched, tomorrow or the day after on Vancouver's clock)
    const day = new Date(Date.now() + DAY - 7 * 3_600_000);
    const says = `${day.getUTCMonth() + 1}月${day.getUTCDate()}日取货`;
    const id = await group(slug, { opens: null }, {
      note: says, deals: [{ kind: "spend", min: 10000, off: 500 }],
      points: [{ name: "温哥华西区", address: "下单后发具体门牌", door: "白杨街 88 号", hours: says, area: "burnaby" }],
      items: [{ section: "", name: "五常大米", price: 3800, unit: "bag", stock: 2000, pack: "10 公斤", sale: { price: 3500, from: days(-1).getTime(), until: days(1).getTime() } }, { section: "", name: "羊肉片", price: 1699, unit: "lb", least: 1000 }],
    });
    await placed(id);
    // (while this one's on, the next opens as it closes)
    expect((await mine(id)).coming).toMatchObject({ title: "周六家宴", opensAt: (await seen(id)).offer.closesAt });
    expect(await run()).toBe(0);
    const closed = await over(id);
    // (a second run, or one cut short before it told anybody, puts up no other)
    expect([await run(), await run()]).toEqual([1, 0]);

    const { next, coming } = await mine(id);
    expect(coming).toBeUndefined();
    expect(next).toMatchObject({ title: "周六家宴", closesAt: closed + 7 * DAY, opensAt: null });
    const page = await seen(next!.id);
    const was = await seen(id);
    expect(page.offer).toMatchObject({ state: "open", weekly: true, closesAt: closed + 7 * DAY });
    expect(page.items.map((one) => [one.name, one.price, one.left, one.unit])).toEqual([["五常大米", 3800, 2000, "bag"], ["羊肉片", 1699, null, "lb"]]);
    expect(page.items.some((one) => was.items.some((old) => old.id === one.id))).toBe(false);
    const later = new Date(day.getTime() + 7 * DAY);
    // (the note is near enough to the day it closes; it closed a day early here, which changes nothing)
    expect(page.offer.note).toBe(`${later.getUTCMonth() + 1}月${later.getUTCDate()}日取货`);
    expect(page.deals).toEqual([{ kind: "spend", min: 10000, off: 500 }]);
    const doc = await docOf(next!.id);
    expect(doc.points[0]).toMatchObject({ door: "白杨街 88 号", hours: page.offer.note, area: "burnaby" });
    expect(doc.items[0]).toMatchObject({ pack: "10 公斤", sold: 0, stock: 2000, sale: { price: 3500 } });
    expect(doc.offer.weekly).toEqual({ opens: null });
    // its merchant's home says that it put itself up (and of the one they put up themselves, nothing)
    const listed = (await call<MyHome>("GET", "/my", undefined, leader)).data.shops.find((one) => one.slug === slug)!.offers;
    expect(listed.map((one) => [one.id, one.weekly, one.rolled, one.orders])).toEqual([[next!.id, true, true, 0], [id, true, undefined, 1]]);
    // the old one's page leads to it
    expect(was.offer.state).toBe("closed");
    expect(was.next).toEqual({ id: next!.id, closesAt: closed + 7 * DAY, opensAt: null });

    // …and so on, week after week: the first one's page leads to the one that's on now
    await placed(next!.id);
    const again = await over(next!.id);
    expect(await run()).toBe(1);
    expect((await seen(id)).next).toMatchObject({ closesAt: again + 7 * DAY });
    expect((await mine(id)).next!.id).toBe(next!.id);
  });

  it("waits while nobody has looked at the last one's orders, and isn't put up after three without any", async () => {
    const slug = await shop();
    const id = await group(slug);
    const code = await placed(id, false);
    await over(id);
    expect(await run()).toBe(0);
    const waiting = await mine(id);
    expect(waiting.coming).toBeDefined();
    expect(heldOf(waiting.orders, waiting.offer.weekly!)).toBe("unseen");
    // (a buyer hears that there'll be one)
    expect((await seen(id)).next).toMatchObject({ id: null, opensAt: null });
    expect(how(await call("POST", `/my/orders/${code}`, { do: "confirm" }, leader))).toBe("ok");
    expect(await run()).toBe(1);

    let at = (await mine(id)).next!.id;
    for (const quiet of [1, 2]) {
      await over(at);
      expect(await run(), `week ${quiet}`).toBe(1);
      at = (await mine(at)).next!.id;
    }
    await over(at);
    expect(await run()).toBe(0);
    const stopped = await mine(at);
    expect(stopped.coming).toBeDefined();
    expect([heldOf(stopped.orders, stopped.offer.weekly!), stopped.offer.weekly]).toEqual(["quiet", { opens: null, quiet: 2 }]);
    expect((await seen(at)).next).toBeUndefined();
    // (one order, and it goes on)
    await env.DB.prepare("UPDATE offers SET closes_at = ? WHERE id = ?").bind(Date.now() + DAY, at).run();
    await placed(at);
    await env.DB.prepare("UPDATE offers SET closes_at = ? WHERE id = ?").bind(Date.now() - 60_000, at).run();
    expect(await run()).toBe(1);
  });

  it("opens on the day that was said, for those who asked on the old one's page to be told", async () => {
    const slug = await shop();
    // (two days on from now, on the hour)
    const opens = Math.floor(weekMinute(Date.now() + 2 * DAY) / 60) * 60;
    const id = await group(slug, { opens });
    await placed(id);
    const keys = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
    const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
    const p256dh = b64(new Uint8Array((await crypto.subtle.exportKey("raw", keys.publicKey)) as ArrayBuffer));
    const sub = (who: string) => ({ endpoint: `https://push.test/${slug}-${who}`, keys: { p256dh, auth: b64(crypto.getRandomValues(new Uint8Array(16))) } });
    const ask = async (offer: string, who: string) => (await call<PushState>("POST", `/offers/${offer}/push`, { do: "on", sub: sub(who), lang: "zh" })).data.on;
    // (one that's on has nothing to tell of yet)
    expect(await ask(id, "early")).toBe(false);
    const closed = await over(id);
    expect((await seen(id)).next).toEqual({ id: null, closesAt: closed + 7 * DAY, opensAt: nextAt(closed, opens) });
    expect(await ask(id, "buyer")).toBe(true);
    expect(how(await call("POST", "/my/push", { do: "on", sub: sub("shop"), lang: "zh" }, leader))).toBe("ok");

    const heard: string[] = [];
    const told = { ...env, PUSH_SINK: { fetch: async (url: string) => (heard.push(url.split("/").pop()!), new Response(null, { status: 201 })) } } as unknown as typeof env;
    // (a run that isn't the day's first, nor on the hour)
    await worker.scheduled({ scheduledTime: Math.floor(Date.now() / DAY) * DAY + 20 * 3_600_000 + 20 * 60_000 } as ScheduledController, told);
    // its merchant hears that it's up; the buyer when it opens
    expect(heard).toEqual([`${slug}-shop`]);
    const { next } = await mine(id);
    expect(next).toMatchObject({ opensAt: nextAt(closed, opens) });
    expect((await seen(next!.id)).offer).toMatchObject({ state: "soon" });
    expect((await mine(next!.id)).reminders).toBe(1);
    expect(nextUpMessage("zh", { ...next!, shop: "每周小店" })).toMatchObject({ t: "下一团开好了：周六家宴", u: `/tuan/my/t/${next!.id}?new`, g: `weekly-${next!.id}` });
    expect(nextUpMessage("en", { ...next!, opensAt: null, shop: "每周小店" }).b).toMatch(/^每周小店 · Closes .+\. Tap to send it on$/);
    // (once it's up, the old page's bell has nothing to wait for)
    expect(await ask(id, "late")).toBe(false);
  });

  it("tells them at once where it opens at once", async () => {
    const slug = await shop();
    const id = await group(slug);
    await placed(id, false);
    await over(id);
    const sub = { endpoint: `https://push.test/${slug}-now`, keys: { p256dh: "B".repeat(87), auth: "A".repeat(22) } };
    expect((await call<PushState>("POST", `/offers/${id}/push`, { do: "on", sub, lang: "zh" })).data.on).toBe(true);
    await env.DB.prepare("UPDATE orders SET status = 'confirmed' WHERE offer_id = ?").bind(id).run();
    expect(await run()).toBe(1);
    const next = (await mine(id)).next!.id;
    expect(await env.DB.prepare("SELECT opens_told AS told, opens_at IS NOT NULL AS said FROM offers WHERE id = ?").bind(next).first()).toEqual({ told: 0, said: 1 });
    expect((await seen(next)).offer).toMatchObject({ state: "open", opensAt: null });
  });

  it("leaves out a week, the days its shop is off, a shop that isn't open, an example shop, and one that has its next already", async () => {
    const [skips, off, shut, demo, hand] = [await shop(), await shop(), await shop(), await shop(true), await shop()];
    const ids = Object.fromEntries(await Promise.all([["skips", skips], ["off", off], ["shut", shut], ["demo", demo], ["hand", hand]].map(async ([name, slug]) => [name, await group(slug, name === "skips" ? { opens: null, skip: true } : { opens: null })] as const)));
    for (const name of ["skips", "off", "shut", "hand"]) await placed(ids[name]);
    // (its merchant started the next one by hand, from this one)
    const { offer, points, rules, items } = await docOf(ids.hand);
    const by = await call<Made>("POST", `/my/shops/${hand}/offers`, { ...document(offer.weekly ?? null), points, rules, items: items.map(({ id: _id, ...item }) => item), closesAt: Date.now() + 6 * DAY, from: ids.hand }, leader);
    expect(how(by), by.raw).toBe("ok");
    const closed: Record<string, number> = {};
    for (const name of Object.keys(ids)) closed[name] = await over(ids[name]);
    const day = (n: number) => new Date(Date.now() + n * DAY - 7 * 3_600_000).toISOString().slice(0, 10);
    expect(how(await call("POST", `/my/shops/${off}/away`, { from: day(1), until: day(8) }, leader))).toBe("ok");
    await env.DB.prepare("UPDATE shops SET status = 'paused' WHERE slug = ?").bind(shut).run();
    expect(await run()).toBe(2);
    expect((await mine(ids.skips)).next).toMatchObject({ closesAt: closed.skips + 14 * DAY, opensAt: closed.skips + 7 * DAY });
    expect((await docOf((await mine(ids.skips)).next!.id)).offer.weekly).toEqual({ opens: null });
    expect((await mine(ids.off)).next).toMatchObject({ closesAt: closed.off + 14 * DAY });
    expect((await mine(ids.shut)).next).toBeUndefined();
    expect((await mine(ids.demo)).next).toBeUndefined();
    expect((await mine(ids.hand)).next!.id).toBe(by.data.id);
    // (its old page leads there too)
    expect((await seen(ids.hand)).next).toMatchObject({ id: by.data.id });
  });

  it("is its merchant's to say: with the rest, by itself, or taken back; a page from before it was asked changes nothing", async () => {
    const slug = await shop();
    const id = await group(slug, null);
    const say = (weekly: unknown, session: string = leader) => call<MyOfferPage>("POST", `/my/offers/${id}`, { do: "weekly", weekly }, session);
    expect((await mine(id)).coming).toBeUndefined();
    expect((await seen(id)).offer.weekly).toBeUndefined();
    expect((await say({ opens: MONDAY_TEN })).data.coming).toMatchObject({ title: "周六家宴" });
    expect((await seen(id)).offer.weekly).toBe(true);
    expect((await say({ opens: MONDAY_TEN, skip: true })).data.offer.weekly).toEqual({ opens: MONDAY_TEN, skip: true });
    expect([how(await say({ opens: "monday" })), how(await say({ opens: null }, SESSION.visitor)), how(await say({ opens: null }, helper))]).toEqual(["400 bad", "403 forbidden", "403 forbidden"]);
    // the editor's save says it with the rest; without a word of it, it stays
    const doc = await docOf(id);
    expect(doc.offer.weekly).toEqual({ opens: MONDAY_TEN, skip: true });
    const send = async (more: object) => {
      const now = await docOf(id);
      return call<MyOfferDoc>("POST", `/my/offers/${id}/doc`, { ...now.offer, weekly: undefined, items: now.items, points: now.points, rules: now.rules, deals: now.deals, revision: now.revision, ...more }, leader);
    };
    expect((await send({ title: "周六大家宴" })).data.offer).toMatchObject({ title: "周六大家宴", weekly: { opens: MONDAY_TEN, skip: true } });
    expect((await send({ weekly: { opens: null } })).data.offer.weekly).toEqual({ opens: null });
    expect(how(await send({ weekly: { opens: 99_999 } }))).toBe("400 bad");
    expect((await send({ weekly: null })).data.offer.weekly).toBeNull();
    await over(id);
    expect(await run()).toBe(0);
    // (a shop's own goods never close, so they've no next)
    const store = (await call<Made>("POST", `/my/shops/${slug}/store`, {}, leader)).data.id;
    expect((await call<MyOfferPage>("POST", `/my/offers/${store}`, { do: "weekly", weekly: { opens: null } }, leader)).data.offer.weekly).toBeNull();
  });
});
