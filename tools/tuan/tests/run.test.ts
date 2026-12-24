// 送货路线 (T115): the order a day's deliveries are gone to in (src/engine/route.ts), and one round of them
// (src/engine/run.ts); then the Worker with a local D1. Made-up people at made-up doors.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TAIL_HEADER, type ApiError, type CustomPage, type CustomsPage, type DeskPage, type Made, type MinePage, type MyCustomsPage, type MyHome, type OfferPage, type OrderPage, type RunPage, type ShopCustomPage, type StepsPage } from "../src/api";
import { customDue, customRef, customSaid, customToBring, refCustom } from "../src/engine/custom";
import { areaAt } from "../src/engine/fsa";
import { makeCode } from "../src/engine/ids";
import { runMessage } from "../src/engine/push";
import { farOf, pathOf, placeOf, routeOf, sketchOf } from "../src/engine/route";
import { vancouverDay } from "../src/engine/time";
import { moveRun, readRunMove, RUN_MS, runOver, sampleDrops, SAMPLE_STOPS, standsAt, startRun, toGo, type Run, type RunMove } from "../src/engine/run";
import { forgetAccount } from "../src/server/store";
import { expireRuns } from "../src/server/runs";
import worker from "../src/server/worker";
import { ACCOUNTS, SESSION } from "./accounts";
import { offerDoc } from "./sample";

const NOW = Date.parse("2026-12-26T23:00:00Z");

describe("about where an address is", () => {
  it("by its postal code, written any way; by the city it names last; or nowhere", () => {
    expect(placeOf("8181 Example Rd, Richmond, BC V6Y 1A1")).toEqual({ ...areaAt("V6Y"), side: "richmond" });
    expect(placeOf("1203-88 示例街\n温哥华 v5r3k2 到了按 1203")).toEqual({ ...areaAt("V5R"), side: "main" });
    expect(placeOf("Ｖ７Ｍ ２Ｂ３")).toEqual({ ...areaAt("V7M"), side: "north" });
    // (a street called after a city isn't it: the last one named is)
    expect(placeOf("1234 Burnaby St, Vancouver")).toMatchObject({ lat: 49.25, side: "main" });
    expect(placeOf("88 Example Ave, North Vancouver")).toMatchObject({ side: "north" });
    expect(placeOf("88 Example Ave, Port Coquitlam")).toMatchObject({ lng: -122.775 });
    expect(placeOf("列治文 3 号路 88 号")).toMatchObject({ side: "richmond" });
    expect(placeOf("88 Example Ave, unit 5")).toBeNull();
    // the table: every code in it is in BC, and one from elsewhere isn't there
    expect(areaAt("V6T")!.lng).toBeLessThan(-123.2);
    expect(areaAt("M5V")).toBeNull();
    expect(areaAt("V0N")).toBeNull();
  });
  it("the water counts: Richmond is nearer to Marpole than North Vancouver is to the West End, and neither is as near as it looks", () => {
    const [marpole, richmond, westEnd, lonsdale] = ["V6P", "V6X", "V6E", "V7M"].map((code) => placeOf(`${code} 1A1`)!);
    expect(farOf(marpole, richmond)).toBeGreaterThan(6);
    expect(farOf(lonsdale, richmond)).toBeGreaterThan(farOf(lonsdale, westEnd) + 6);
    expect(farOf(marpole, marpole)).toBe(0);
  });
});

const at = (address: string, slotAt: number | null = null) => ({ address, slotAt });
const route = (stops: { address: string; slotAt: number | null }[], from: string | null = null) => routeOf(stops, from ? placeOf(from) : null).stops.map((stop) => stop.address);

describe("the order to go in", () => {
  it("near ones together, from where the shop is, and the same whatever order they came in", () => {
    const day = ["V7M 1A1", "V6Y 2B2", "V5R 1A1", "V7L 1B1", "V6X 1A1", "V5K 1A1", "V6Y 1A1"].map((address) => at(address));
    const gone = route(day, "V6X 9Z9");
    // (Richmond, its two in one area side by side; the city on the way north; the North Shore last)
    expect(gone.slice(0, 3).sort()).toEqual(["V6X 1A1", "V6Y 1A1", "V6Y 2B2"]);
    expect(Math.abs(gone.indexOf("V6Y 1A1") - gone.indexOf("V6Y 2B2"))).toBe(1);
    expect(gone.slice(3, 5)).toEqual(["V5R 1A1", "V5K 1A1"]);
    expect(gone.slice(5).sort()).toEqual(["V7L 1B1", "V7M 1A1"]);
    expect(route([...day].reverse(), "V6X 9Z9")).toEqual(gone);
    // from the North Shore, the other way round
    expect(route(day, "V7M 9Z9").slice(0, 2).sort()).toEqual(["V7L 1B1", "V7M 1A1"]);
  });
  it("a time that's booked is kept to; one without is fitted in where it's least out of the way", () => {
    const [four, five] = [NOW, NOW + 3_600_000];
    const day = [at("V7M 1A1", four), at("V6Y 1A1", five), at("V7L 1A1"), at("V6Y 2A1", five), at("V7M 2A1", four), at("V6X 1A1")];
    expect(route(day, "V5T 1A1").filter((address) => address.startsWith("V7M"))).toHaveLength(2);
    const gone = route(day, "V5T 1A1");
    expect(gone.indexOf("V7M 2A1")).toBeLessThan(gone.indexOf("V6Y 1A1"));
    expect(gone.slice(0, 3).sort()).toEqual(["V7L 1A1", "V7M 1A1", "V7M 2A1"]);
    expect(gone.slice(3).sort()).toEqual(["V6X 1A1", "V6Y 1A1", "V6Y 2A1"]);
  });
  it("an address that says nothing of where it is comes last, and is said; with a time, at its time", () => {
    const { stops, lost } = routeOf([at("老地方"), at("V6Y 1A1"), at("V5R 1A1")], placeOf("V6X 1A1"));
    expect(stops.map((stop) => stop.address)).toEqual(["V6Y 1A1", "V5R 1A1", "老地方"]);
    expect(lost.map((stop) => stop.address)).toEqual(["老地方"]);
    expect(route([at("老地方", NOW), at("V6Y 1A1", NOW - 1), at("V5R 1A1", NOW + 1)])).toEqual(["V6Y 1A1", "老地方", "V5R 1A1"]);
    expect(routeOf([], null)).toEqual({ stops: [], lost: [] });
  });
  it("is as short as any for a handful, and quick for a car full", () => {
    const codes = ["V5K", "V6R", "V6P", "V5S", "V6G", "V5T", "V6N"].map((code) => placeOf(`${code} 1A1`)!);
    const long = (path: number[]) => path.reduce((sum, one, n) => sum + (n ? farOf(codes[path[n - 1]], codes[one]) : farOf(codes[5], codes[one])), 0);
    const every = (left: number[]): number[][] => (left.length ? left.flatMap((one) => every(left.filter((other) => other !== one)).map((rest) => [one, ...rest])) : [[]]);
    const best = Math.min(...every([0, 1, 2, 3, 4, 5, 6]).map(long));
    expect(long(pathOf(codes, codes[5]))).toBeLessThan(best * 1.02 + 1e-6);
    const full = Array.from({ length: 25 }, (_, n) => placeOf(`V${5 + (n % 3)}${"KLMNPRSTVW"[n % 10]} 1A1`)!);
    const began = performance.now();
    expect(pathOf(full, null)).toHaveLength(25);
    expect(performance.now() - began).toBeLessThan(2000);
  });
});

describe("one round", () => {
  const run = startRun("r1", "小安", ["a", "b", "c", "d"], NOW);
  const go = (from: Run, ...moves: RunMove[]): Run => moves.reduce((was, move) => moveRun(was, move, NOW + 60_000)!, from);
  const said = (one: Run) => one.stops.map((stop) => `${stop.code}:${stop.state}`).join(" ");
  it("goes on a door at a time, and is over with the last", () => {
    expect(standsAt(run, "c", NOW)).toEqual({ gone: 0, ahead: 2 });
    const first = go(run, { do: "done", code: "a" });
    expect(standsAt(first, "c", NOW)).toEqual({ gone: 1, ahead: 1 });
    expect(standsAt(first, "a", NOW)).toBeNull();
    // (sent twice, as a phone with no signal may: nothing more)
    expect(moveRun(first, { do: "done", code: "a" }, NOW)).toBe(first);
    const all = go(first, { do: "done", code: "b" }, { do: "missed", code: "c" }, { do: "done", code: "d" });
    expect(said(all)).toBe("a:done b:done c:missed d:done");
    expect(all.endedAt).toBe(NOW + 60_000);
    expect(standsAt(all, "d", NOW)).toBeNull();
    // the last one taken back: it's on again
    const again = go(all, { do: "undo", code: "d" });
    expect([again.endedAt, toGo(again).map((stop) => stop.code)]).toEqual([null, ["d"]]);
  });
  it("nobody in: last of the round; another order; a door gone to out of turn; and one that's taken back is next", () => {
    expect(said(go(run, { do: "later", code: "a" }))).toBe("b:to c:to d:to a:to");
    expect(said(go(run, { do: "done", code: "c" }, { do: "order", codes: ["d", "a", "b"] }))).toBe("c:done d:to a:to b:to");
    expect(said(go(run, { do: "done", code: "a" }, { do: "done", code: "b" }, { do: "undo", code: "a" }))).toBe("b:done a:to c:to d:to");
    for (const codes of [["a", "b", "c"], ["a", "b", "c", "c"], ["a", "b", "c", "x"]]) expect(moveRun(run, { do: "order", codes }, NOW)).toBeNull();
    expect(moveRun(run, { do: "done", code: "x" }, NOW)).toBeNull();
    expect(moveRun(go(run, { do: "done", code: "a" }), { do: "later", code: "a" }, NOW)).toBeNull();
  });
  it("ended by its driver, it takes no more; one nobody ended is over by itself", () => {
    const ended = go(run, { do: "done", code: "a" }, { do: "end" });
    expect(standsAt(ended, "b", NOW)).toBeNull();
    expect(moveRun(ended, { do: "done", code: "b" }, NOW)).toBeNull();
    expect(moveRun(ended, { do: "end" }, NOW)).toBe(ended);
    expect([runOver(run, NOW + RUN_MS - 1), runOver(run, NOW + RUN_MS)]).toEqual([false, true]);
    expect(standsAt(run, "b", NOW + RUN_MS)).toBeNull();
  });
  it("a move as it's sent", () => {
    expect(readRunMove({ do: "done", code: "ABC234" })).toEqual({ do: "done", code: "ABC234" });
    expect(readRunMove({ do: "order", codes: ["a", "b"] })).toEqual({ do: "order", codes: ["a", "b"] });
    expect(readRunMove({ do: "end", code: 5 })).toEqual({ do: "end" });
    for (const bad of [null, "done", { do: "fly", code: "a" }, { do: "done" }, { do: "order", codes: "a" }, { do: "order", codes: [1] }, { do: "order", codes: Array.from({ length: 26 }, () => "a") }]) expect(readRunMove(bad)).toBeNull();
  });
});

describe("what whoever waits hears", () => {
  it("in their language: on its way and how many doors before theirs, theirs the next, and there", () => {
    const one = { code: "ABC234", shop: "阿婆私房菜", ahead: 2 };
    expect(runMessage("out", "zh", one)).toEqual({ t: "出发送货了", b: "阿婆私房菜 · 前面还有 2 家", u: "/tuan/o/ABC234", g: "order-ABC234" });
    expect(runMessage("out", "en", { ...one, ahead: 1 })).toMatchObject({ t: "Out for delivery", b: "阿婆私房菜 · 1 stop before you" });
    expect(runMessage("out", "zh", { ...one, ahead: 0 })).toMatchObject({ t: "出发了，下一家就是你", b: "阿婆私房菜" });
    expect([runMessage("next", "en", one).t, runMessage("there", "zh", one).t, runMessage("there", "en", one).b]).toEqual(["On its way: you're next", "送到了", "阿婆私房菜"]);
    // (定制, T118: to its own page, in the place of what was said of it before)
    expect(runMessage("out", "zh", { ...one, code: customRef("ABC234") })).toEqual({ t: "出发送货了", b: "阿婆私房菜 · 前面还有 2 家", u: "/tuan/c/ABC234", g: "custom-ABC234" });
  });
});

describe("what was made to order, on a round (T118)", () => {
  it("goes when it's ready, or its day is here; by a name no order's code can be; and says what it is", () => {
    const one = { how: "delivery", status: "making", day: "2026-12-26" } as const;
    const today = "2026-12-26";
    expect([customToBring(one), customToBring({ ...one, status: "quoted" }), customToBring({ ...one, status: "done" }), customToBring({ ...one, how: "pickup" })]).toEqual([true, false, false, false]);
    expect([customDue(one, today), customDue({ ...one, day: "2026-12-27" }, today), customDue({ ...one, day: "2026-12-30", status: "ready" }, today), customDue({ ...one, day: "2026-12-24" }, today)]).toEqual([true, false, true, true]);
    expect([customRef("ABC234"), refCustom("c:ABC234"), refCustom("ABC234")]).toEqual(["c:ABC234", "ABC234", null]);
    expect(customSaid({ what: "定制蛋糕", answers: [{ name: "尺寸", value: "8 寸", add: 0 }, { name: "写什么", value: "妮妮 5 岁", add: 0, own: true }, { name: "夹心", value: "草莓", add: 0 }] })).toBe("定制蛋糕 · 8 寸 · 草莓");
  });
});

// ---------- the Worker ----------

let nth = 0;
let network = "";
beforeEach(() => {
  network = `198.51.112.${1 + (++nth % 250)}`;
});
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, session?: string, more: Record<string, string> = {}): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = { "cf-connecting-ip": network, ...more };
  if (session) headers.authorization = `Bearer ${session}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const said = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);
const LEADER = SESSION.leader;

describe("the sketch of it", () => {
  const places = (...codes: string[]) => codes.map((code) => placeOf(`${code} 1A1`)!);
  const apart = (spots: { x: number; y: number }[]) => Math.min(...spots.flatMap((a, n) => spots.slice(n + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y))));
  it("north is up and west is left; those in one neighbourhood stand side by side, all of them in the picture", () => {
    const { spots } = sketchOf(places("V6Y", "V7M", "V5K", "V3T"), null, 320, 148, 20);
    const [richmond, lonsdale, hastings, surrey] = spots;
    expect(lonsdale.y).toBeLessThan(hastings.y);
    expect(hastings.y).toBeLessThan(richmond.y);
    expect(surrey.x).toBeGreaterThan(hastings.x);
    for (const many of [places(...Array.from({ length: 8 }, () => "V5H")), places("V5H", "V5G", "V5G", "V6X", "V6Y", "V6Y", "V6B", "V6Z")]) {
      const { spots: all } = sketchOf(many, null, 320, 148, 20);
      expect(all.every(({ x, y }) => x >= 20 && x <= 300 && y >= 20 && y <= 128)).toBe(true);
      expect(apart(all)).toBeGreaterThan(20);
    }
  });
  it("a start from far off is at its edge and leaves them their room; one among them is beside them", () => {
    const doors = places("V6B", "V5Y", "V6M", "V5K");
    const near = sketchOf(doors, null, 320, 148, 20).spots;
    const far = sketchOf(doors, placeOf("V2X 1A1"), 320, 148, 20);
    const width = (spots: { x: number }[]) => Math.max(...spots.map((spot) => spot.x)) - Math.min(...spots.map((spot) => spot.x));
    expect(far.from!.x).toBe(300);
    expect(width(far.spots)).toBeGreaterThan(width(near) * 0.5);
    const { spots, from } = sketchOf(doors, placeOf("V5Y 1A1"), 320, 148, 20);
    expect(apart([...spots, from!])).toBeGreaterThan(15);
    expect(sketchOf([], null, 320, 148, 20)).toEqual({ spots: [], from: null });
  });
});

describe("示例店's made-up deliveries", () => {
  it("doors that are known, in Burnaby, with the shop's own goods in them; some paid and some not", () => {
    const drops = sampleDrops(["土鸡蛋", "蜂蜜"], [{ name: "张小姐", note: "放前台" }], NOW);
    expect(drops).toHaveLength(SAMPLE_STOPS);
    expect(new Set(drops.map((drop) => drop.code)).size).toBe(SAMPLE_STOPS);
    expect(drops.every((drop) => placeOf(drop.address) !== null && drop.address.includes("Burnaby") && /^60455501\d\d$/.test(drop.phone) && drop.lines.length > 0)).toBe(true);
    expect(drops[0]).toMatchObject({ name: "张小姐", note: "放前台" });
    expect(new Set(drops.map((drop) => drop.paidAt === null)).size).toBe(2);
    expect(sampleDrops([], [], NOW).every((drop) => drop.lines.length === 0)).toBe(true);
    // (one that makes things to order has one of those along, T118)
    expect(sampleDrops(["土鸡蛋"], [], NOW, ["定制蛋糕"]).flatMap((drop) => (drop.made ? [[drop.made.day, drop.lines[0].name]] : []))).toEqual([["2026-12-26", "定制蛋糕"]]);
  });
});

/** A shop whose people drive: its group buy delivers to Richmond, and by post; made-up doors. */
async function shop(helpers: string[] = []) {
  const slug = `run-${makeCode(() => Math.random(), 8, true)}`;
  expect(said(await call("POST", "/admin/shops", { slug, name: "阿婆私房菜", kind: "kitchen", contact: "微信 run", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] }, SESSION.owner))).toBe("ok");
  const doc = offerDoc(Date.now() + 5 * 86_400_000);
  const made = await call<Made>("POST", `/my/shops/${slug}/offers`, { ...doc, points: [{ ...doc.points[0], address: "8181 Example Rd, Richmond V6X 1A1" }], rules: [{ label: "列治文", fee: 500, hours: "每天 6–9pm" }, { kind: "post", label: "加拿大邮政", fee: 1500, hours: "" }] }, LEADER);
  expect(said(made)).toBe("ok");
  const { offer, items, rules } = (await call<OfferPage>("GET", `/offers/${made.data.id}`)).data;
  for (const email of helpers) expect(said(await call("POST", `/my/shops/${slug}/helpers`, { do: "add", email }, LEADER))).toBe("ok");
  const order = async (address: string, { confirm = true, post = false, paid = false } = {}) => {
    const phone = `604-555-0${100 + (++nth % 899)}`;
    network = `198.51.112.${1 + (nth % 250)}`;
    const sent = await call<OrderPage>("POST", `/offers/${offer.id}/orders`, { key: makeCode(() => Math.random(), 24), name: `客人 ${nth}`, phone, how: "delivery", ruleId: rules[post ? 1 : 0].id, address, note: "到了按 5", lines: [{ itemId: items.find((one) => one.name.startsWith("东北"))!.id, qty: 1000 }] });
    expect(said(sent)).toBe("ok");
    const { code } = sent.data.order;
    if (confirm) expect(said(await call("POST", `/my/orders/${code}`, { do: "confirm" }, LEADER))).toBe("ok");
    if (paid) await env.DB.prepare("UPDATE orders SET paid_at = 1, rev = rev + 1 WHERE code = ?").bind(code).run();
    return { code, tail: phone.slice(-4) };
  };
  const page = async (session: string = LEADER) => (await call<RunPage>("GET", `/my/shops/${slug}/run`, undefined, session)).data;
  const go = (codes: string[], session: string = LEADER) => call<RunPage>("POST", `/my/shops/${slug}/run`, { codes }, session);
  const move = (id: string, body: RunMove, session: string = LEADER) => call<RunPage>("POST", `/my/shops/${slug}/run/${id}`, body, session);
  const ticket = async ({ code, tail }: { code: string; tail: string }) => (await call<OrderPage>("GET", `/orders/${code}`, undefined, undefined, { [TAIL_HEADER]: tail })).data;
  const home = async (session: string = LEADER) => (await call<MyHome>("GET", "/my", undefined, session)).data.shops.find((one) => one.slug === slug)!;
  return { slug, offer, order, page, go, move, ticket, home };
}
const pushed = async () => ((await (await env.ROOMS.fetch("https://rooms.test/test/pushes")).json()) as { endpoint: string }[]).map((one) => one.endpoint.split("/").at(-1)!);

describe("送货路线 at a shop", () => {
  it("what's to be brought: agreed to and not mailed; where the shop is; and what waits to be confirmed", async () => {
    const at = await shop();
    const [near, far] = [await at.order("88 Example Ave, Richmond V6Y 1A1"), await at.order("99 Example St, Vancouver V5K 1A1", { paid: true })];
    await at.order("1 Example St, Toronto M5V 1A1", { post: true });
    await at.order("7 Example St, Burnaby V5H 1A1", { confirm: false });
    const page = await at.page();
    expect(page.orders.map((order) => order.code).sort()).toEqual([near.code, far.code].sort());
    const one = page.orders.find((order) => order.code === near.code)!;
    expect(one).toMatchObject({ address: "88 Example Ave, Richmond V6Y 1A1", note: "到了按 5", area: "列治文", due: 2250 + 500, paidAt: null, pickedAt: null, gone: false, here: false, lines: [{ name: "东北珍珠米 15lb", qty: 1000 }] });
    expect(one.phone).toMatch(/604/);
    // (by its address; one that isn't said, by its name)
    expect(page.from).toEqual([expect.objectContaining({ name: "温哥华西区", side: "richmond" })]);
    expect(page.goods).toBeUndefined();
    expect([page.fresh, page.run, page.others]).toEqual([1, null, []]);
    // (今天 says how many, by post and unconfirmed left out)
    expect((await at.home()).bring).toEqual({ n: 2 });
    // whoever isn't the shop's sees nothing of it
    expect(said(await call("GET", `/my/shops/${at.slug}/run`, undefined, SESSION.visitor))).toBe("403 forbidden");
    expect(said(await call("GET", `/my/shops/${at.slug}/run`))).toBe("401 signin");
  });

  it("off they go: each buyer sees how many doors are before theirs, and hears; a door at a time to the last", async () => {
    const at = await shop();
    const all = [await at.order("1 Example Ave V6Y 1A1"), await at.order("2 Example Ave V6X 1A1"), await at.order("3 Example Ave V5K 1A1", { paid: true })];
    const [a, b, c] = all;
    const keys = { p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", auth: "BTBZMqHH6r4Tts7J_aSIgg" };
    for (const [n, { code, tail }] of all.entries()) expect(said(await call("POST", `/orders/${code}/push`, { do: "on", sub: { endpoint: `https://push.test/run-${at.slug}-${n}`, keys }, lang: "zh" }, undefined, { [TAIL_HEADER]: tail }))).toBe("ok");
    await pushed();
    const mine = async () => (await pushed()).filter((name) => name.startsWith(`run-${at.slug}`)).map((name) => Number(name.at(-1))).sort();
    expect((await at.ticket(a)).run).toBeUndefined();

    const began = await at.go([a.code, b.code, c.code]);
    expect(said(began)).toBe("ok");
    const { id } = began.data.run!;
    expect(began.data.run).toMatchObject({ endedAt: null, stops: all.map(({ code }) => ({ code, state: "to", at: null })) });
    expect(await mine()).toEqual([0, 1, 2]);
    expect([(await at.ticket(a)).run, (await at.ticket(c)).run]).toEqual([{ gone: 0, ahead: 0 }, { gone: 0, ahead: 2 }]);
    // (in the cart too, where what's under way is)
    const cards = (await call<MinePage>("POST", "/orders/mine", { orders: [c] })).data.orders;
    expect(cards[0].run).toEqual({ gone: 0, ahead: 2 });
    // the shop's list says so, and an order's own story
    expect((await call<DeskPage>("GET", `/my/shops/${at.slug}/orders`, undefined, LEADER)).data.runs).toEqual([{ who: "团长", gone: 0, of: 3, mine: true }]);
    expect((await at.home()).bring).toEqual({ n: 3, runs: [{ who: "团长", gone: 0, of: 3, mine: true }] });
    expect((await call<StepsPage>("GET", `/my/orders/${a.code}/steps`, undefined, LEADER)).data.steps.at(-1)).toMatchObject({ kind: "out", who: "shop" });

    // at the first door: handed over and its money taken; the next one hears
    const first = await at.move(id, { do: "done", code: a.code, paid: 2750 });
    expect(said(first)).toBe("ok");
    expect(first.data.orders.find((order) => order.code === a.code)).toMatchObject({ pickedAt: expect.any(Number), paidAt: expect.any(Number) });
    expect(await mine()).toEqual([0, 1]);
    expect((await at.ticket(a)).run).toBeUndefined();
    expect((await at.ticket(a)).order).toMatchObject({ picked: true, paid: true });
    expect((await at.ticket(c)).run).toEqual({ gone: 1, ahead: 1 });
    // (sent again: nothing more)
    expect((await at.move(id, { do: "done", code: a.code })).data.run).toEqual(first.data.run);
    expect(await mine()).toEqual([]);

    // nobody in at the second: the last of the round, and the third is next
    const later = await at.move(id, { do: "later", code: b.code });
    expect(toGo(later.data.run!).map((stop) => stop.code)).toEqual([c.code, b.code]);
    expect(await mine()).toEqual([2]);
    // one that's paid for already; then the last, left for another day: the round is over, and it's on the shop's list again
    expect(said(await at.move(id, { do: "done", code: c.code }))).toBe("ok");
    const over = await at.move(id, { do: "missed", code: b.code });
    expect(over.data.run!.endedAt).not.toBeNull();
    expect(over.data.run!.stops.map((stop) => stop.state)).toEqual(["done", "done", "missed"]);
    expect((await at.ticket(b)).run).toBeUndefined();
    const again = await at.page();
    expect([again.run, again.orders.map((order) => order.code)]).toEqual([null, [b.code]]);
    expect((await call<DeskPage>("GET", `/my/shops/${at.slug}/orders`, undefined, LEADER)).data.runs).toBeUndefined();
    expect((await at.home()).bring).toEqual({ n: 1 });
  });

  it("taken back, with the money taken at that door; and one that came to something else is said first", async () => {
    const at = await shop();
    const [a, b] = [await at.order("1 Example Ave V6Y 1A1"), await at.order("2 Example Ave V6X 1A1")];
    const { id } = (await at.go([a.code, b.code])).data.run!;
    expect(said(await at.move(id, { do: "done", code: a.code, paid: 100 }))).toBe("409 price");
    expect(said(await at.move(id, { do: "done", code: a.code, paid: 2750 }))).toBe("ok");
    const back = await at.move(id, { do: "undo", code: a.code });
    expect(back.data.orders.find((order) => order.code === a.code)).toMatchObject({ pickedAt: null, paidAt: null });
    expect(toGo(back.data.run!).map((stop) => stop.code)).toEqual([a.code, b.code]);
    // handed over with nothing said of money: taken back, only that
    expect(said(await at.move(id, { do: "done", code: b.code }))).toBe("ok");
    expect((await at.move(id, { do: "undo", code: b.code })).data.orders.find((order) => order.code === b.code)).toMatchObject({ pickedAt: null, paidAt: null });
    // handed over or called off on the shop's list meanwhile: gone to no more
    expect(said(await call("POST", `/my/orders/${b.code}`, { do: "picked", on: true }, LEADER))).toBe("ok");
    expect(said(await call("POST", `/my/orders/${a.code}`, { do: "cancel" }, LEADER))).toBe("ok");
    const page = await at.page();
    expect(page.run!.stops.map((stop) => `${stop.code}:${stop.state}`).sort()).toEqual([`${a.code}:missed`, `${b.code}:done`].sort());
    expect(page.run!.endedAt).not.toBeNull();
    expect((await at.page()).run).toBeNull();
  });

  it("two drivers: each their own round, nobody's door twice; a helper sees the door and the number, not the name", async () => {
    const at = await shop(["helper@example.com"]);
    const [a, b, c] = [await at.order("1 Example Ave V6Y 1A1"), await at.order("2 Example Ave V6X 1A1"), await at.order("3 Example Ave V5K 1A1")];
    const mine = await at.go([a.code]);
    expect(said(mine)).toBe("ok");
    expect(said(await at.go([b.code]))).toBe("409 busy");
    const theirs = await at.page(SESSION.helper);
    expect(theirs.others).toEqual([{ who: "团长", gone: 0, of: 1, codes: [a.code] }]);
    expect(theirs.orders.find((order) => order.code === b.code)).toMatchObject({ name: "", address: "2 Example Ave V6X 1A1", phone: expect.stringMatching(/604/) });
    expect(said(await at.go([a.code, b.code], SESSION.helper))).toBe("409 busy");
    const round = await at.go([b.code, c.code], SESSION.helper);
    expect(said(round)).toBe("ok");
    // (a round is moved by whoever drives it)
    expect(said(await at.move(round.data.run!.id, { do: "end" }))).toBe("404 notfound");
    expect((await at.move(round.data.run!.id, { do: "order", codes: [c.code, b.code] }, SESSION.helper)).data.run!.stops[0].code).toBe(c.code);
    const ended = await at.move(round.data.run!.id, { do: "end" }, SESSION.helper);
    expect(ended.data.run!.endedAt).not.toBeNull();
    expect(said(await at.move(round.data.run!.id, { do: "done", code: b.code }, SESSION.helper))).toBe("409 state");
    // what's left of it may be gone to again
    expect(said(await at.go([b.code], SESSION.helper))).toBe("ok");
    for (const codes of [[], ["nope"], [c.code, c.code], "x"]) expect(said(await at.go(codes as string[]))).toBe("400 bad");
  });

  it("one nobody ended is over by itself, and after two months it's gone; a deleted account leaves its name on none", async () => {
    const at = await shop();
    const a = await at.order("1 Example Ave V6Y 1A1");
    const { id } = (await at.go([a.code])).data.run!;
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + RUN_MS + 1000 });
    try {
      expect((await at.ticket(a)).run).toBeUndefined();
      expect((await at.page()).run).toBeNull();
    } finally {
      vi.useRealTimers();
    }
    await forgetAccount(env.DB, (ACCOUNTS[LEADER] as { id: string }).id);
    expect(await env.DB.prepare("SELECT account, who, ended_at IS NOT NULL AS ended FROM runs WHERE id = ?").bind(id).first()).toEqual({ account: "", who: "", ended: 1 });
    await expireRuns(env.DB, Date.now() + 61 * 86_400_000);
    expect(await env.DB.prepare("SELECT 1 FROM runs WHERE id = ?").bind(id).first()).toBeNull();
  });
});

describe("定制 on a round, at a shop (T118)", () => {
  const day = (days: number) => vancouverDay(Date.now() + days * 86_400_000);
  const CAKES = {
    on: true, kinds: [{ id: "cake", name: "定制蛋糕", note: "", from: 6800, photos: [], asks: [] }], lead: 1, ahead: 60, week: [true, true, true, true, true, true, true], shut: [], most: 0, deposit: 50, pickup: true, delivery: true,
    address: "8181 Example Rd, Richmond V6X 1A1", note: "",
  };
  /** The shop makes cakes too; one written down by it, to be brought: `due` days from now, half of it paid ahead. */
  async function bakery(helpers: string[] = []) {
    const at = await shop(helpers);
    expect(said(await call("POST", `/my/shops/${at.slug}/custom`, CAKES, LEADER))).toBe("ok");
    const cake = async (due: number, more: Record<string, unknown> = {}) => {
      const phone = `604-555-0${100 + (++nth % 899)}`;
      const made = await call<ShopCustomPage>("POST", `/my/shops/${at.slug}/customs`, { key: makeCode(() => Math.random(), 24), kind: "cake", name: "妮妮妈妈", phone, day: day(due), price: 16800, deposit: 5000, got: "deposit", how: "delivery", address: "77 Example Ave, Richmond V6Y 1A1", words: "写妮妮 5 岁", ...more }, LEADER);
      expect(said(made)).toBe("ok");
      return { code: made.data.custom.code, tail: phone.slice(-4) };
    };
    const does = async (code: string, move: unknown) => expect(said(await call("POST", `/my/customs/${code}`, move, LEADER))).toBe("ok");
    const theirs = async ({ code, tail }: { code: string; tail: string }) => (await call<CustomPage>("GET", `/customs/${code}`, undefined, undefined, { [TAIL_HEADER]: tail })).data;
    const ours = async (code: string) => (await call<ShopCustomPage>("GET", `/my/customs/${code}`, undefined, LEADER)).data.custom;
    return { ...at, cake, does, theirs, ours };
  }

  it("is on the list with the goods: ready, or its day come; counted on 今天, among the orders and among the 定制", async () => {
    const at = await bakery(["helper@example.com"]);
    const good = await at.order("88 Example Ave, Richmond V6Y 1A1");
    const [today, early] = [await at.cake(0), await at.cake(5)];
    // next week's, one that's fetched, and one still being talked about: not on it
    const [, fetched] = [await at.cake(6), await at.cake(0, { how: "pickup", address: "" })];
    await at.does(early.code, { do: "ready" });
    const page = await at.page();
    expect(page.orders.map((order) => order.code).sort()).toEqual([good.code, customRef(today.code), customRef(early.code)].sort());
    expect(page.orders.find((order) => order.code === customRef(today.code))).toMatchObject({ made: { day: day(0) }, name: "妮妮妈妈", address: "77 Example Ave, Richmond V6Y 1A1", note: "", due: 11800, paidAt: null, pickedAt: null, gone: false, here: false, lines: [{ name: "定制蛋糕", unit: "each", qty: 1000 }] });
    expect(page.orders.find((order) => order.code === customRef(early.code))).toMatchObject({ made: { day: day(5) }, here: true });
    // (it may start from where its cakes are fetched, too)
    expect(page.from.map((one) => one.name)).toEqual(["温哥华西区", CAKES.address]);
    expect((await at.home()).bring).toEqual({ n: 3 });
    expect((await at.home()).custom).toMatchObject({ due: 2, open: 4 });
    expect((await at.home()).custom).not.toHaveProperty("bring");
    expect((await call<DeskPage>("GET", `/my/shops/${at.slug}/orders`, undefined, LEADER)).data.made).toBe(2);
    expect((await call<CustomsPage>("GET", `/my/shops/${at.slug}/customs`, undefined, LEADER)).data.bring).toEqual({ n: 3 });
    // whoever only helps sees the door and the number, as with an order
    expect((await at.page(SESSION.helper)).orders.find((order) => order.code === customRef(today.code))).toMatchObject({ name: "", address: "77 Example Ave, Richmond V6Y 1A1", phone: expect.stringMatching(/604/) });
    expect(said(await at.go([customRef(fetched.code)]))).toBe("409 busy");
  });

  it("on its way: whoever asked for it sees how many doors are before theirs; at the door it's theirs, what was left of its price taken; and all of that taken back", async () => {
    const at = await bakery();
    const [good, cake] = [await at.order("88 Example Ave, Richmond V6Y 1A1"), await at.cake(0)];
    await at.does(cake.code, { do: "ready" });
    const ref = customRef(cake.code);
    const keys = { p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", auth: "BTBZMqHH6r4Tts7J_aSIgg" };
    expect(said(await call("POST", `/customs/${cake.code}/push`, { do: "on", sub: { endpoint: `https://push.test/cake-${at.slug}`, keys }, lang: "zh" }, undefined, { [TAIL_HEADER]: cake.tail }))).toBe("ok");
    await pushed();
    const heard = async () => (await pushed()).filter((name) => name === `cake-${at.slug}`).length;
    expect((await at.theirs(cake)).run).toBeUndefined();

    const began = await at.go([good.code, ref]);
    expect(said(began)).toBe("ok");
    const { id } = began.data.run!;
    expect(await heard()).toBe(1);
    expect((await at.theirs(cake)).run).toEqual({ gone: 0, ahead: 1 });
    expect((await call<MyCustomsPage>("POST", "/customs/mine", { customs: [cake] })).data.customs[0].run).toEqual({ gone: 0, ahead: 1 });
    expect((await call<CustomsPage>("GET", `/my/shops/${at.slug}/customs`, undefined, LEADER)).data.bring).toEqual({ n: 2, runs: [{ who: "团长", gone: 0, of: 2, mine: true }] });
    expect(said(await at.move(id, { do: "done", code: good.code, paid: 2750 }))).toBe("ok");
    expect(await heard()).toBe(1);
    expect((await at.theirs(cake)).run).toEqual({ gone: 1, ahead: 0 });

    // (a price that isn't what's left of it is said before any money is written down)
    expect(said(await at.move(id, { do: "done", code: ref, paid: 16800 }))).toBe("409 price");
    const there = await at.move(id, { do: "done", code: ref, paid: 11800 });
    expect(said(there)).toBe("ok");
    expect(there.data.run!.endedAt).not.toBeNull();
    expect(there.data.orders.find((order) => order.code === ref)).toMatchObject({ pickedAt: expect.any(Number), paidAt: expect.any(Number), due: 0 });
    expect(await at.ours(cake.code)).toMatchObject({ status: "done", paidAt: expect.any(Number) });
    expect((await at.theirs(cake)).run).toBeUndefined();
    expect(await heard()).toBe(1);

    const back = await at.move(id, { do: "undo", code: ref });
    expect(toGo(back.data.run!).map((stop) => stop.code)).toEqual([ref]);
    expect(await at.ours(cake.code)).toMatchObject({ status: "ready", paidAt: null, depositAt: expect.any(Number) });
    // …handed over on its own page meanwhile: gone to no more; and what was paid before stays paid, whatever's taken back
    await at.does(cake.code, { do: "paid", on: true });
    expect(said(await at.move(id, { do: "done", code: ref }))).toBe("ok");
    expect(said(await at.move(id, { do: "undo", code: ref }))).toBe("ok");
    expect(await at.ours(cake.code)).toMatchObject({ status: "ready", paidAt: expect.any(Number) });
    await at.does(cake.code, { do: "done" });
    expect((await at.page()).run!.stops.map((stop) => stop.state)).toEqual(["done", "done"]);
  });

  it("one called off, or that another shop makes, is gone to by nobody", async () => {
    const [at, other] = [await bakery(), await bakery()];
    const [cake, theirs] = [await at.cake(0), await other.cake(0)];
    expect(said(await at.go([customRef(theirs.code)]))).toBe("409 busy");
    const { id } = (await at.go([customRef(cake.code)])).data.run!;
    await at.does(cake.code, { do: "cancel", words: "" });
    const page = await at.page();
    expect([page.run!.id, page.run!.stops[0].state, page.run!.endedAt !== null]).toEqual([id, "missed", true]);
    expect(page.orders[0]).toMatchObject({ code: customRef(cake.code), gone: true });
    expect((await at.page()).orders).toEqual([]);
  });
});
