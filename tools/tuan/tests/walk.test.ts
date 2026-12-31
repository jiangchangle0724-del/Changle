// A long walk (T204): buyers and a shop doing whatever comes next, hundreds of times over, from a number that makes each walk
// the same again. After every step the order it touched adds up; every so often everything does: the shelf holds what the
// orders that stand have, the money given and given back is what the orders say, nothing is over its limit, nothing is a fault
// of the server's. Made-up shop, goods and people.
import { env } from "cloudflare:workers";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { KEY_HEADER, TAIL_HEADER, type ApiError, type DeskPage, type Made, type MinePage, type MyOfferDoc, type MyOfferPage, type OfferPage, type OrderPage, type PartyPage, type PresentPage, type ReportPage, type Wrote } from "../src/api";
import { finalGoods, goodsOf } from "../src/engine/money";
import type { Quote } from "../src/engine/order";
import { dueOf, owesBack, taxesNow } from "../src/engine/summary";
import { weighed, type Order } from "../src/engine/types";
import { ensureSchema } from "../src/server/schema";
import { orderByCode } from "../src/server/store";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { talliesHold } from "./holds";

const DAY = 86_400_000;
beforeEach(async () => void (await ensureSchema(env.DB)));
afterAll(talliesHold);

/** The same numbers again for the same `seed`. */
function dice(seed: number) {
  let h = seed | 0;
  const roll = () => {
    h = (h + 0x6d2b79f5) | 0;
    let x = Math.imul(h ^ (h >>> 15), 1 | h);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 2 ** 32;
  };
  return { roll, upTo: (n: number) => Math.floor(roll() * n), one: <T>(of: readonly T[]): T => of[Math.floor(roll() * of.length)], odds: (p: number) => roll() < p };
}

let nth = 0;
async function call<T>(method: string, path: string, { session, body, tail, key }: { session?: string; body?: unknown; tail?: string; key?: string } = {}): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = { "cf-connecting-ip": `198.51.131.${1 + (++nth % 250)}`, ...(session ? { authorization: `Bearer ${session}` } : {}), ...(tail ? { [TAIL_HEADER]: tail } : {}), ...(key ? { [KEY_HEADER]: key } : {}), "content-type": "application/json" };
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const mine = <T>(method: string, path: string, body?: unknown) => call<T>(method, path, { session: SESSION.leader, body });

const GOODS = [
  { section: "米面", name: "大米", price: 3800, unit: "bag", stock: 60_000 },
  { section: "米面", name: "小米", price: 880, unit: "pack", perBuyer: 3000 },
  { section: "蛋肉", name: "鸡蛋", price: 1350, unit: "box", stock: 25_000, multi: { n: 2, pct: 50 } },
  { section: "蛋肉", name: "羊肉片", price: 1699, unit: "lb", least: 1000, stock: 40_000, taxed: 1 },
  { section: "点心", name: "水饺", variant: "三鲜", price: 1899, unit: "bag", stock: 20_000, taxed: 1 },
  { section: "点心", name: "水饺", variant: "韭菜", price: 1799, unit: "bag", taxed: 1 },
  { section: "用的", name: "竹筷", price: 333, unit: "each", taxed: 3 },
];
const DEALS = [{ kind: "spend", min: 5000, off: 500 }, { kind: "spend", min: 12_000, off: 1500 }, { kind: "code", code: "FIVE", off: 500, min: 3000, uses: 6, shown: true }, { kind: "code", code: "TEN", percent: 10, once: true, shown: true }];

interface Known { code: string; tail: string; who: number; /** what the shop has of theirs, in cents */ cash: number }

async function walk(seed: number, steps: number): Promise<string[]> {
  const { upTo, one, odds, roll } = dice(seed);
  const slug = `walk-${crypto.randomUUID().slice(0, 6)}`;
  const wrong: string[] = [];
  const log: string[] = [];
  expect((await call("POST", "/admin/shops", { session: SESSION.owner, body: { slug, name: "走一走", kind: "kitchen", contact: "微信 test", members: ["leader@example.com"] } })).status).toBe(200);
  const paid = await mine("POST", `/my/shops/${slug}`, { changed: ["pays"], pays: { ways: ["cash"], email: "", cardFee: 0, tax: { gst: true, gstNo: "", pst: true, pstNo: "", tips: true } } });
  expect(paid.status, JSON.stringify(paid.data)).toBe(200);
  const made = await mine<Made>("POST", `/my/shops/${slug}/offers`, {
    title: "走一走", note: "", closesAt: Date.now() + DAY, roster: "names", items: GOODS, deals: DEALS,
    points: [{ name: "西区", address: "", hours: "周五" }, { name: "东区", address: "", hours: "周六" }],
    rules: [{ label: "本拿比", min: 9800, hours: "周五" }, { label: "列治文", fee: 500, freeFrom: 6800, hours: "每天" }],
  });
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  const id = made.data.id;
  let start = (await call<OfferPage>("GET", `/offers/${id}`)).data;
  const newKey = () => crypto.randomUUID().replaceAll("-", "").slice(0, 24);
  const known: Known[] = [];
  const people = Array.from({ length: 14 }, (_, n) => ({ name: `客人${n + 1}`, phone: `604 555 ${String(1000 + n * 37).slice(-4)}` }));
  const order = (code: string) => orderByCode(env.DB, code) as Promise<Order & { amountChanged?: boolean }>;
  const said = (what: string, got: { status: number; data: unknown }) => {
    const line = `${log.length} ${what} → ${got.status < 400 ? "ok" : `${got.status} ${(got.data as { error?: string }).error}`}`;
    log.push(line);
    if (got.status >= 500) wrong.push(`the server's fault: ${line}`);
    return got.status < 400;
  };
  const tell = (what: string) => wrong.push(`${what}   [after ${log.at(-1)}]`);

  /** Lines, a way to get them, a code, a tip: as somebody's phone might send them. */
  const basket = async (who: number) => {
    const items = start.items;
    const lines = [...new Set(Array.from({ length: 1 + upTo(4) }, () => upTo(items.length)))].map((n) => ({ itemId: items[n].id, qty: weighed(items[n].unit) ? 1000 + 500 * upTo(5) : 1000 * (1 + upTo(3)) }));
    const how = odds(0.6) ? { how: "pickup", pickupId: one(start.points).id } : { how: "delivery", ruleId: one(start.rules).id, address: "1 Main St" };
    return { ...people[who], ...how, lines, ...(odds(0.25) ? { code: one(["FIVE", "TEN", "NOPE"]) } : {}), ...(odds(0.4) ? { tip: upTo(600) } : {}), ...(odds(0.3) ? { ifOut: one(["ask", "drop", "swap", "cancel"]) } : {}) };
  };
  const place = async () => {
    const who = upTo(people.length);
    const got = await call<OrderPage>("POST", `/offers/${id}/orders`, { body: { key: newKey(), ...(await basket(who)) } });
    if (said(`place ${who}`, got)) known.push({ code: got.data.order.code, tail: people[who].phone.slice(-4), who, cash: 0 });
    return got.status < 400 ? got.data.order.code : null;
  };
  const shop = (one: Known, body: object) => mine<{ changed?: unknown; order?: Order }>("POST", `/my/orders/${one.code}`, body);
  const pay = async (one: Known, on: boolean) => {
    const at = await order(one.code);
    return shop(one, { do: "paid", on, code: one.code, expectedRev: at.rev, expectedDue: dueOf(at) });
  };

  const adds = async (it: Known) => {
    const at = await order(it.code);
    const bad = (what: string) => tell(`${it.code} ${what}`);
    if (at.goods !== goodsOf(at.lines)) bad(`goods ${at.goods}, its lines ${goodsOf(at.lines)}`);
    const off = at.deals.reduce((sum, deal) => sum + deal.cents, 0);
    if (at.off !== off || off > at.goods || off < 0) bad(`off ${at.off}, its deals ${off}, of ${at.goods}`);
    const scale = finalGoods(at.lines);
    if (at.final !== (scale === null ? null : scale + at.fee)) bad(`final ${at.final}, the scale ${scale} and ${at.fee}`);
    const tax = taxesNow(at);
    if ((at.gst ?? 0) !== tax.gst || (at.pst ?? 0) !== tax.pst) bad(`tax ${at.gst}/${at.pst}, its lines ${tax.gst}/${tax.pst}`);
    if ((at.tip ?? 0) < 0 || (at.tip ?? 0) > at.goods - at.off) bad(`tip ${at.tip} of ${at.goods - at.off}`);
    if (new Set(at.lines.map((line) => line.itemId)).size !== at.lines.length || !at.lines.length || at.lines.some((line) => line.qty <= 0)) bad(`its lines ${JSON.stringify(at.lines.map((line) => [line.name, line.qty]))}`);
    // the money: what the shop has of theirs is what it comes to, and what it still has to give back
    const owes = owesBack(at);
    if (at.status === "cancelled" ? it.cash !== owes : at.paidAt !== null && it.cash !== dueOf(at) + owes) bad(`the shop has ${it.cash}: due ${at.status === "cancelled" ? "nothing" : dueOf(at)}, to give back ${owes} (${at.status}${at.amountChanged ? ", to be checked" : ""})`);
    if (at.had && (at.paidAt !== null || at.status === "cancelled" || !at.amountChanged || it.cash !== at.had.cents)) bad(`had ${at.had.cents} of the ${it.cash} the shop has (${at.status}, ${at.paidAt === null ? "not " : ""}paid)`);
    if (at.status !== "cancelled" && at.paidAt === null && !at.amountChanged && it.cash) bad(`the shop has ${it.cash} of one that isn't paid for`);
    // …and its buyer's page, their list and the shop's say the same
    if (!it.tail) return;
    const page = await call<OrderPage>("GET", `/orders/${it.code}`, { tail: it.tail });
    if (page.status !== 200) return bad(`its page: ${page.status}`);
    const seen = page.data.order;
    const due = dueOf({ ...seen, lines: seen.lines });
    if (due !== dueOf(at)) bad(`its page says ${due}, it comes to ${dueOf(at)}`);
    const list = (await call<MinePage>("POST", "/orders/mine", { body: { orders: [{ code: it.code, tail: it.tail }] } })).data.orders[0] as unknown as { due: number };
    if (at.status !== "cancelled" && list.due !== dueOf(at)) bad(`their list says ${list.due}, it comes to ${dueOf(at)}`);
  };
  const all = async () => {
    // the shelf
    const held = (await env.DB.prepare("SELECT i.id, i.name, i.variant, i.sold, i.stock, i.per_buyer AS most, (SELECT COALESCE(SUM(oi.qty), 0) FROM order_items oi JOIN orders o ON o.code = oi.order_code WHERE oi.item_id = i.id AND o.status != 'cancelled') AS had FROM items i WHERE i.offer_id = ?").bind(id).all<{ id: string; name: string; variant: string; sold: number; stock: number | null; most: number | null; had: number }>()).results;
    for (const good of held) {
      if (good.sold !== good.had) tell(`${good.name}${good.variant}: ${good.sold} off the shelf, the orders have ${good.had}`);
      if (good.stock !== null && good.sold > good.stock) tell(`${good.name}: ${good.sold} of ${good.stock} sold`);
    }
    // the codes
    for (const { code, n } of (await env.DB.prepare("SELECT deal_code AS code, COUNT(*) AS n FROM orders WHERE offer_id = ? AND deal_code != '' AND status != 'cancelled' GROUP BY deal_code").bind(id).all<{ code: string; n: number }>()).results) if (code === "FIVE" && n > 6) tell(`FIVE used ${n} times`);
    const twice = await env.DB.prepare("SELECT phone_key, COUNT(*) AS n FROM orders WHERE offer_id = ? AND deal_code = 'TEN' AND status != 'cancelled' GROUP BY phone_key HAVING n > 1").bind(id).all();
    if (twice.results.length) tell("TEN twice by one number");
    // the shop's pages
    const sheet = (await mine<MyOfferPage>("GET", `/my/offers/${id}`)).data;
    const desk = (await mine<DeskPage>("GET", `/my/shops/${slug}/orders`)).data;
    for (const at of sheet.orders) {
      const real = await order(at.code);
      if (dueOf(at) !== dueOf(real)) tell(`${at.code} on its sheet ${dueOf(at)}, it comes to ${dueOf(real)}`);
      const there = desk.orders.find((one) => one.code === at.code);
      if (real.status !== "cancelled" && !there) tell(`${at.code} isn't on the desk`);
      if (there && (there.status !== real.status || (real.status !== "cancelled" && there.due !== dueOf(real)) || (there.owes ?? 0) !== owesBack(real))) tell(`${at.code} on the desk ${there.status} ${there.due} owes ${there.owes}, it's ${real.status} ${dueOf(real)} owes ${owesBack(real)}`);
    }
    if (sheet.orders.length !== known.length) tell(`${sheet.orders.length} orders on the sheet, ${known.length} placed`);
    // what it sold
    const { report } = (await mine<ReportPage>("GET", `/my/shops/${slug}/report?by=day`)).data;
    const stand = sheet.orders.filter((at) => at.status !== "cancelled");
    const sales = stand.reduce((sum, at) => sum + Math.max(0, (at.final ?? at.goods + at.fee) - at.off - at.refunded), 0);
    if (report.total.orders !== stand.length || report.total.sales !== sales) tell(`the report says ${report.total.orders} orders, ${report.total.sales}; there are ${stand.length}, ${sales}`);
  };

  for (let step = 0; step < steps && wrong.length < 12; step++) {
    const it = known.length ? one(known) : null;
    const at = it && (await order(it.code));
    const turn = roll();
    if (!it || !at || turn < 0.24) {
      if (odds(0.15)) await Promise.all([place(), place(), place()]);
      else await place();
    } else if (turn < 0.33) {
      const got = await call("POST", `/orders/${it.code}`, { tail: it.tail, body: { ...(await basket(it.who)), rev: at.rev } });
      said(`${it.code} its buyer changes it`, got);
    } else if (turn < 0.37) said(`${it.code} its buyer calls it off`, await call("POST", `/orders/${it.code}/cancel`, { tail: it.tail }));
    else if (turn < 0.45) said(`${it.code} confirm`, await shop(it, { do: "confirm" }));
    else if (turn < 0.58) {
      const got = await pay(it, true);
      if (said(`${it.code} paid`, got) && !got.data.changed && at.paidAt === null) it.cash = dueOf(await order(it.code));
    } else if (turn < 0.61) {
      const got = await pay(it, false);
      if (said(`${it.code} not paid after all`, got) && !got.data.changed && at.paidAt !== null) it.cash = 0;
    } else if (turn < 0.68) said(`${it.code} handed over`, await shop(it, { do: "picked", on: true }));
    else if (turn < 0.71) said(`${it.code} not handed over`, await shop(it, { do: "picked", on: false }));
    else if (turn < 0.79) {
      const lines = at.lines.filter((line) => weighed(line.unit)).map((line) => ({ itemId: line.itemId, actual: odds(0.1) ? null : Math.max(0, line.qty - 300 + upTo(600)) }));
      if (lines.length) said(`${it.code} weigh ${lines.map((line) => line.actual)}`, await shop(it, { do: "weigh", lines }));
    } else if (turn < 0.89) {
      const line = one(at.lines);
      const other = one(start.items.filter((good) => good.id !== line.itemId));
      const qty = weighed(line.unit) || odds(0.5) ? 0 : 1000 * upTo(line.qty / 1000);
      const put = odds(0.4) ? { put: { itemId: other.id, qty: weighed(other.unit) ? Math.max(1000, line.qty - qty) : 1000 * (1 + upTo(2)) } } : {};
      const out = odds(0.15);
      const got = await shop(it, { do: "short", lines: [{ itemId: line.itemId, qty, ...put }], words: "", out });
      said(`${it.code} short ${line.name} ${line.qty}→${qty}${put.put ? ` + ${other.name}${other.variant ?? ""} ${put.put.qty}` : ""}${out ? " out" : ""}`, got);
    } else if (turn < 0.92) {
      const owed = owesBack(at);
      if (said(`${it.code} given back ${owed}`, await shop(it, { do: "gaveback" }))) it.cash -= owed;
    } else if (turn < 0.94) said(`${it.code} the shop calls it off`, await shop(it, { do: "cancel" }));
    else if (turn < 0.955) {
      // something was wrong with it, and what's given back for that
      if (it.tail && odds(0.6)) said(`${it.code} something's wrong`, await call("POST", `/orders/${it.code}/issue`, { tail: it.tail, body: { kind: "missing", items: [at.lines[0].itemId] } }));
      const refund = 1 + upTo(Math.max(1, dueOf(at) + at.refunded));
      if (said(`${it.code} answered, ${refund} back`, await mine("POST", `/my/orders/${it.code}/issue`, { reply: "抱歉", refund, closed: odds(0.5) })) && (at.paidAt !== null || at.had)) it.cash -= (await order(it.code)).refunded - at.refunded;
    } else if (turn < 0.965) {
      // the shop writes one down itself
      const who = upTo(people.length);
      const { code: _code, tip: _tip, ifOut: _if, address = "", ...rest } = (await basket(who)) as Record<string, unknown>;
      const phone = odds(0.5) ? people[who].phone : "";
      const got = await mine<Wrote>("POST", `/my/offers/${id}/write`, { key: newKey(), wechat: "", slot: null, note: "", less: odds(0.5) ? upTo(400) : 0, paid: odds(0.5), handed: odds(0.3), ...rest, address, phone });
      if (said(`written down for ${who}`, got)) {
        const made = await order(got.data.order.code);
        known.push({ code: made.code, tail: phone.slice(-4), who, cash: made.paidAt === null ? 0 : dueOf(made) });
      }
    } else if (turn < 0.975) {
      // the list changes: a price, how much there is, a deal, a good taken off it or put on
      const { offer, items, points, rules, revision, deals } = (await mine<MyOfferDoc>("GET", `/my/offers/${id}/doc`)).data as MyOfferDoc & { deals?: unknown };
      const n = upTo(items.length);
      const kind = one(["price", "stock", "multi", "off", "on"]);
      const next = items.flatMap((item, at) => (at !== n ? [item] : kind === "price" ? [{ ...item, price: item.price + upTo(400) - 200 }] : kind === "stock" ? [{ ...item, stock: odds(0.3) ? null : item.sold + 1000 * upTo(12) }] : kind === "multi" ? [{ ...item, multi: item.multi ? null : weighed(item.unit) ? null : { n: 2, pct: 50 } }] : kind === "off" ? [] : [item, { section: "新的", name: `新货${log.length}`, price: 700 + upTo(900), unit: "each", stock: 9000 }]));
      const got = await mine<MyOfferDoc>("POST", `/my/offers/${id}/doc`, { ...offer, items: next, points, rules, deals: deals ?? DEALS, revision, open: true });
      said(`the list changes: ${kind} ${items[n].name}`, got);
      start = (await call<OfferPage>("GET", `/offers/${id}`)).data;
    } else if (turn < 0.98) said("the list closes, or opens", await mine("POST", `/my/offers/${id}`, { do: start.offer.state === "open" ? "close" : "open" })), (start = (await call<OfferPage>("GET", `/offers/${id}`)).data);
    else if (turn < 0.985) {
      // a present: wrapped by one, taken by another
      const [who, whom] = [upTo(people.length), upTo(people.length)];
      const key = newKey();
      const { how: _how, pickupId: _p, ruleId: _r, address: _a, ...rest } = (await basket(who)) as Record<string, unknown>;
      const wrapped = await call<PresentPage>("POST", `/offers/${id}/presents`, { key, body: { key, ...rest, to: { name: "妈妈", words: "" }, door: false } });
      if (said(`a present wrapped by ${who}`, wrapped)) {
        const taken = await call<PresentPage>("POST", `/presents/${wrapped.data.token}`, { body: { name: people[whom].name, phone: people[whom].phone, how: "pickup", pickupId: start.points[0].id, note: "" } });
        if (said(`…and taken by ${whom}`, taken)) known.push({ code: taken.data.ticket!.code, tail: people[who].phone.slice(-4), who, cash: 0 });
      }
    } else if (turn < 0.99) {
      // one several people fill
      const who = upTo(people.length);
      const [key, other] = [newKey(), newKey()];
      const some = async () => (await basket(who)).lines;
      const begun = await call<PartyPage>("POST", `/offers/${id}/parties`, { key, body: { name: "甲", lines: await some() } });
      if (said("an order to fill together", begun)) {
        said("…somebody's part", await call("POST", `/parties/${begun.data.token}`, { key: other, body: { name: "乙", lines: await some() } }));
        const { lines: _l, ...rest } = await basket(who);
        const input = { key: newKey(), code: "", ...rest, lines: [], party: { token: begun.data.token, key } };
        const asked = await call<ApiError & { newQuote: Quote }>("POST", `/offers/${id}/orders`, { body: { ...input, quote: null } });
        const got = asked.data.error === "quote" ? await call<OrderPage>("POST", `/offers/${id}/orders`, { body: { ...input, quote: asked.data.newQuote } }) : (asked as unknown as { status: number; data: OrderPage });
        if (said(`…and ordered by ${who}`, got)) known.push({ code: got.data.order.code, tail: people[who].phone.slice(-4), who, cash: 0 });
      }
    }
    else {
      // two things at once, to one order
      const moves: [string, () => Promise<{ status: number; data: unknown }>][] = [
        ["confirm", () => shop(it, { do: "confirm" })],
        ["cancel", () => shop(it, { do: "cancel" })],
        ["its buyer calls it off", () => call("POST", `/orders/${it.code}/cancel`, { tail: it.tail })],
        ["short", () => shop(it, { do: "short", lines: [{ itemId: at.lines[0].itemId, qty: 0 }], words: "", out: false })],
        ["its buyer changes it", async () => call("POST", `/orders/${it.code}`, { tail: it.tail, body: { ...(await basket(it.who)), rev: at.rev } })],
        ["handed over", () => shop(it, { do: "picked", on: true })],
      ];
      const two = [one(moves), one(moves)];
      const got = await Promise.all(two.map(([, go]) => go()));
      got.forEach((each, n) => said(`${it.code} at once: ${two[n][0]}`, each));
    }
    if (it) await adds(it);
    if (step % 25 === 24) await all();
  }
  for (const it of known) await adds(it);
  await all();
  if (wrong.length) console.log(`LOG ${seed}\n${log.slice(-400).join("\n")}\nWRONG ${seed}\n${wrong.join("\n")}\nEND`);
  return wrong;
}

describe("a long walk", () => {
  it.each([2, 8, 11])("adds up all the way (%i)", async (seed) => {
    expect(await walk(seed, 250)).toEqual([]);
  }, 240_000);
});
