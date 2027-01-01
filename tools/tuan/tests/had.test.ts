// 称重后金额变了 (T204), the Worker with a local D1: a paid order weighed again comes to something else. What its buyer had paid is
// kept while the shop looks at it: both are told the difference, weighed back it's paid for as it was, and called off then all of
// it is to be given back. Made-up shop and people.
import { env } from "cloudflare:workers";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { type DeskPage, type Made, type Moved, type MyOfferPage, type OfferPage, type OrderPage, type PaymentsPage, type StepsPage, TAIL_HEADER } from "../src/api";
import { dueOf } from "../src/engine/summary";
import { ensureSchema } from "../src/server/schema";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { talliesHold } from "./holds";
import { offerDoc } from "./sample";

let nth = 0;
beforeEach(async () => void (await ensureSchema(env.DB)));
afterAll(talliesHold);
async function call<T>(method: string, path: string, { session, body, tail }: { session?: string; body?: unknown; tail?: string } = {}): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = { "cf-connecting-ip": `198.51.133.${1 + (++nth % 250)}`, ...(session ? { authorization: `Bearer ${session}` } : {}), ...(tail ? { [TAIL_HEADER]: tail } : {}), "content-type": "application/json" };
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const mine = <T>(method: string, path: string, body?: unknown) => call<T>(method, path, { session: SESSION.leader, body });
const why = ({ status, data }: { status: number; data: unknown }) => (status < 400 ? "ok" : `${status} ${(data as { error: string }).error}`);

/** A pound and a half of lamb and a box of eggs, weighed at 1.5 lb and paid for: $25.49 and $13.50. */
async function paidFor() {
  const slug = `had-${crypto.randomUUID().slice(0, 6)}`;
  expect((await call("POST", "/admin/shops", { session: SESSION.owner, body: { slug, name: "羊肉铺", kind: "farm", contact: "微信 test", members: ["leader@example.com"] } })).status).toBe(200);
  const { id } = (await mine<Made>("POST", `/my/shops/${slug}/offers`, offerDoc(Date.now() + 86_400_000))).data;
  const { items, points } = (await call<OfferPage>("GET", `/offers/${id}`)).data;
  const item = (name: string) => items.find((one) => one.name.startsWith(name))!.id;
  const tail = String(1000 + ++nth);
  const placed = await call<OrderPage>("POST", `/offers/${id}/orders`, { body: { key: crypto.randomUUID().replaceAll("-", "").slice(0, 24), name: "王小美", phone: `604 555 ${tail}`, how: "pickup", pickupId: points[0].id, lines: [{ itemId: item("手切羊肉片"), qty: 1500 }, { itemId: item("土鸡蛋"), qty: 1000 }] } });
  expect(why(placed)).toBe("ok");
  const { code } = placed.data.order;
  const move = async (body: object) => {
    const got = await mine<Moved>("POST", `/my/orders/${code}`, body);
    expect(why(got)).toBe("ok");
    return got.data.order;
  };
  const weigh = (actual: number | null) => move({ do: "weigh", lines: [{ itemId: item("手切羊肉片"), actual }] });
  const now = async () => (await mine<MyOfferPage>("GET", `/my/offers/${id}`)).data.orders.find((one) => one.code === code)!;
  const pay = async (on = true) => {
    const at = await now();
    return move({ do: "paid", on, code, expectedRev: at.rev, expectedDue: dueOf(at) });
  };
  const desk = async () => (await mine<DeskPage>("GET", `/my/shops/${slug}/orders`)).data.orders.find((one) => one.code === code)!;
  const bank = async () => (await mine<PaymentsPage>("GET", `/my/shops/${slug}/payments`)).data.orders.find((one) => one.code === code)!;
  const page = async () => (await call<OrderPage>("GET", `/orders/${code}`, { tail })).data;
  const steps = async () => (await mine<StepsPage>("GET", `/my/orders/${code}/steps`)).data.steps.map(({ kind }) => kind);
  await weigh(1500);
  const paid = await pay();
  expect([dueOf(paid), paid.had]).toEqual([3899, undefined]);
  return { code, tail, move, weigh, pay, desk, bank, page, steps, paidAt: paid.paidAt! };
}

describe("a paid order weighed again", () => {
  it("tells the shop and its buyer what they had paid and the difference, either way", async () => {
    const its = await paidFor();
    const less = await its.weigh(1300);
    expect(less).toMatchObject({ paidAt: null, had: { cents: 3899, at: its.paidAt } });
    expect([dueOf(less), (await its.desk()).still]).toEqual([3559, -340]);
    expect(await its.page()).toMatchObject({ amountChanged: true, mayChange: false, order: { paid: false, had: 3899 } });
    // (weighed once more, it's still what they paid)
    const more = await its.weigh(1600);
    expect([more.had?.cents, dueOf(more), (await its.desk()).still]).toEqual([3899, 4068, 169]);
    // (收款对账 knows it too: the bank's notice of the rest is this one's)
    expect((await its.bank())).toMatchObject({ state: "unpaid", due: 4068, had: 3899 });
    // the difference settled, it's paid for, and there's nothing more to say
    const settled = await its.pay();
    expect([settled.paidAt !== null, settled.had, (await its.desk()).still, (await its.page()).order.had]).toEqual([true, undefined, undefined, undefined]);
  });

  it("weighed back to what they paid (a slip on the keys), it's paid for as it was", async () => {
    const its = await paidFor();
    await its.weigh(15_000);
    const back = await its.weigh(1500);
    expect([back.paidAt, back.had, dueOf(back)]).toEqual([its.paidAt, undefined, 3899]);
    expect(await its.page()).toMatchObject({ order: { paid: true } });
    expect((await its.page()).amountChanged).toBeUndefined();
    expect((await its.steps()).filter((kind) => kind === "paid" || kind === "unpaid")).toEqual(["paid", "unpaid", "paid"]);
    // (taken back by the shop, it isn't)
    const not = await its.pay(false);
    expect([not.paidAt, not.had, dueOf(await its.weigh(1500))]).toEqual([null, undefined, 3899]);
    expect((await its.page()).order.paid).toBe(false);
  });

  it("called off then, all they had paid is to be given back; and once it has been, nothing", async () => {
    const its = await paidFor();
    await its.weigh(1300);
    const gone = await its.move({ do: "cancel" });
    expect(gone).toMatchObject({ status: "cancelled", short: { back: 3899 } });
    expect([gone.had, (await its.desk()).owes]).toEqual([undefined, 3899]);
    expect((await its.page()).order).toMatchObject({ status: "cancelled", short: { back: 3899 } });
    await its.move({ do: "gaveback" });
    expect((await its.desk()).owes).toBeUndefined();
  });

  it("some of it off the order before that, and still to be given back: it's in what they had paid", async () => {
    const its = await paidFor();
    const eggs = (await its.page()).order.lines.find((line) => line.name.startsWith("土鸡蛋"))!;
    expect((await its.move({ do: "short", lines: [{ itemId: eggs.itemId, qty: 0 }], words: "", out: false })).short).toMatchObject({ back: 1350 });
    const again = await its.weigh(1300);
    expect([again.had?.cents, dueOf(again), again.short?.back]).toEqual([3899, 2209, undefined]);
    expect((await its.move({ do: "cancel" })).short).toMatchObject({ back: 3899 });
  });
});
