// 收款方式只有店主能改 (T171), and those who run the shop hear of every change; and a picture's copies come from its own
// shop. Made-up shops and accounts only.
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import { TAIL_HEADER, type ApiError, type HelpersPage, type Made, type MyShopPage, type OfferPage, type OrderPage } from "../src/api";
import { makeCode } from "../src/engine/ids";
import { paidNotice, SUBJECT_MAX, TEXT_MAX } from "../src/engine/notice";
import { NO_PAY, paidAnew, type PayWays } from "../src/engine/pay";
import worker from "../src/server/worker";
import type { Notice } from "../src/server/mail";
import { SESSION } from "./accounts";
import { offerDoc } from "./sample";

async function call<T>(path: string, session: string, body?: unknown, headers: Record<string, string> = {}): Promise<{ status: number; data: T }> {
  const form = body instanceof FormData;
  const res = await worker.fetch(
    new Request(`https://changle.ca/tuan/api${path}`, {
      method: body ? "POST" : "GET",
      headers: { "cf-connecting-ip": "198.18.4.4", ...(session ? { authorization: `Bearer ${session}` } : {}), ...(body ? { origin: "https://changle.ca", ...(form ? {} : { "content-type": "application/json" }) } : {}), ...headers },
      body: body ? (form ? body : JSON.stringify(body)) : undefined,
    }),
    env as never,
  );
  return { status: res.status, data: (await res.json()) as T };
}
const said = ({ status, data }: { status: number; data: unknown }) => (status < 400 ? "ok" : `${status} ${(data as ApiError).error}`);
const rooms = async <T>(path: string): Promise<T> => (await env.ROOMS.fetch(`https://rooms.test${path}`)).json() as Promise<T>;
const mails = () => rooms<Notice[]>("/test/mails");
const WAY: PayWays = { ways: ["cash", "etransfer"], email: "shop@example.com", cardFee: 0 };

describe("how a shop is paid", () => {
  let slug = "";
  const save = (session: string, body: Record<string, unknown>) => call<MyShopPage>(`/my/shops/${slug}`, session, body);
  beforeAll(async () => {
    slug = `paid-${makeCode(Math.random, 6, true)}`;
    expect(said(await call("/admin/shops", SESSION.owner, { slug, name: "收款（测试）", contact: "微信 paid-test", pay: "转账写订单号", members: ["leader@example.com", "member@example.com"] }))).toBe("ok");
    expect(said(await call<HelpersPage>(`/my/shops/${slug}/helpers`, SESSION.leader, { do: "add", email: "helper@example.com", rights: ["handle", "page", "goods"] }))).toBe("ok");
    await mails();
  });

  it("is changed by those who run it: each of them hears by mail, with what buyers see now and whose account it was", async () => {
    expect((await save(SESSION.leader, { changed: ["pays"], pays: WAY })).data.shop.pays).toEqual(WAY);
    const sent = await mails();
    expect(sent.map((mail) => mail.to)).toEqual(["leader@example.com", "member@example.com"]);
    expect(sent[0].subject).toBe("温村好物 收款方式改了 · How you're paid has changed · 收款（测试）");
    expect(sent[0].text).toContain("是 团长 改的。顾客现在看到的是：\n现金、e-Transfer shop@example.com\n转账写订单号\n");
    expect(sent[0].text).toContain("was changed just now, by 团长. Buyers now see:\nCash, e-Transfer shop@example.com\n转账写订单号\n");
    expect(sent[0].link).toBe(`https://changle.ca/tuan/my/s/${slug}`);
    // (their phones too, at once)
    const pushed = await env.DB.prepare("SELECT COUNT(*) AS n FROM push_subs WHERE kind = 'merchant'").first<number>("n");
    expect(pushed).toBe(0);
  });

  it("says nothing where it stays as it was, however it's sent, and nothing of the rest", async () => {
    expect(said(await save(SESSION.leader, { changed: ["pays", "about"], pays: { ...WAY }, about: "每周三开团" }))).toBe("ok");
    // (a page from before sends all of it)
    const { shop } = (await call<MyShopPage>(`/my/shops/${slug}`, SESSION.leader)).data;
    expect(said(await save(SESSION.leader, { ...shop, tagline: "新的一句" }))).toBe("ok");
    expect(await mails()).toEqual([]);
  });

  it("isn't a helper's to change, with 店铺设置 or not; the rest of the settings are", async () => {
    const page = (await call<MyShopPage>(`/my/shops/${slug}`, SESSION.helper)).data;
    expect([page.helps, (await call<MyShopPage>(`/my/shops/${slug}`, SESSION.leader)).data.helps]).toEqual([true, undefined]);
    for (const body of [{ changed: ["pays"], pays: { ...WAY, email: "mine@example.com" } }, { changed: ["pay"], pay: "转到 mine@example.com" }, { ...page.shop, pay: "" }, { changed: ["tagline", "pays"], tagline: "x", pays: { ...WAY, tax: { gst: true, gstNo: "", pst: false, pstNo: "", tips: false } } }])
      expect(said(await save(SESSION.helper, body))).toBe("403 payown");
    expect(said(await save(SESSION.helper, { changed: ["tagline"], tagline: "店员改的一句" }))).toBe("ok");
    const { shop } = (await call<MyShopPage>(`/my/shops/${slug}`, SESSION.leader)).data;
    expect([shop.pays, shop.pay, shop.tagline]).toEqual([WAY, "转账写订单号", "店员改的一句"]);
    expect(await mails()).toEqual([]);
  });

  it("told so many times a day, and never by an example shop", async () => {
    for (let n = 0; n < 9; n++) await save(SESSION.leader, { changed: ["pay"], pay: `第 ${n} 种` });
    expect((await mails()).length).toBe(2 * 5);
    expect(said(await save(SESSION.owner, { changed: ["demo", "pay"], demo: true, pay: "示例" }))).toBe("ok");
    expect(await mails()).toEqual([]);
  });

  it("the mail fits the door, whatever a shop has written", () => {
    const { subject, text } = paidNotice("长".repeat(40), "长".repeat(60), { pay: "字".repeat(600), pays: { ways: ["cash", "etransfer", "wechat", "alipay", "card"], email: `${"a".repeat(64)}@${"b".repeat(120)}.com`, cardFee: 250 } });
    expect(subject.length).toBeLessThanOrEqual(SUBJECT_MAX);
    expect(text.length).toBeLessThanOrEqual(TEXT_MAX);
    expect(paidNotice("店", "我", { pay: "" }).text).toContain("（没写怎么付款）");
    expect([paidAnew({ pay: "a" }, { pay: "a", pays: NO_PAY }), paidAnew({ pay: "a" }, { pay: "b" }), paidAnew({ pay: "", pays: WAY }, { pay: "", pays: { ...WAY, email: "x@example.com" } })]).toEqual([false, true, true]);
  });
});

describe("a picture's copies", () => {
  /** (only what a picture starts with is looked at) */
  const jpeg = (...body: number[]) => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...body, ...crypto.getRandomValues(new Uint8Array(24)), 0xff, 0xd9]);
  const form = (copies: Record<string, Uint8Array>) => {
    const sent = new FormData();
    for (const [name, bytes] of Object.entries(copies)) sent.append(name, new File([bytes], name, { type: "image/jpeg" }));
    return sent;
  };
  const shop = async (member: string) => {
    const slug = `pics-${makeCode(Math.random, 6, true)}`;
    expect(said(await call("/admin/shops", SESSION.owner, { slug, name: "图（测试）", contact: "微信 pics-test", pay: "现金", members: [member] }))).toBe("ok");
    return slug;
  };
  const shown = async (id: string) => new Uint8Array(await (await worker.fetch(new Request(`https://changle.ca/tuan/img/${id}/m`), env as never)).arrayBuffer());

  it("come from its own shop: another shop, or a buyer's review, that has the same picture can't put its own over it", async () => {
    const [mine, theirs] = [await shop("leader@example.com"), await shop("member@example.com")];
    const large = jpeg(1);
    const { id } = (await call<Made>(`/my/shops/${mine}/photos`, SESSION.leader, form({ large, small: jpeg(2) }))).data;
    expect((await call<Made>(`/my/shops/${theirs}/photos`, SESSION.member, form({ large, small: jpeg(3), medium: jpeg(4) }))).data).toEqual({ id });
    expect(await shown(id)).toEqual(large);
    const own = jpeg(7);
    await call(`/my/shops/${mine}/photos`, SESSION.leader, form({ large, small: jpeg(8), medium: own }));
    expect(await shown(id)).toEqual(own);

    // somebody who bought something at the other one
    const another = jpeg(9);
    const { id: next } = (await call<Made>(`/my/shops/${mine}/photos`, SESSION.leader, form({ large: another, small: jpeg(10) }))).data;
    const offer = (await call<Made>(`/my/shops/${theirs}/offers`, SESSION.member, offerDoc(Date.now() + 86_400_000))).data.id;
    const page = (await call<OfferPage>(`/offers/${offer}`, "")).data;
    const { code } = (await call<OrderPage>(`/offers/${offer}/orders`, "", { key: makeCode(Math.random, 24), name: "王小明", phone: "604-555-0163", how: "pickup", pickupId: page.points[0].id, lines: [{ itemId: page.items[0].id, qty: 1000 }], note: "" })).data.order;
    for (const move of [{ do: "confirm" }, { do: "picked", on: true }]) expect(said(await call(`/my/orders/${code}`, SESSION.member, move))).toBe("ok");
    expect((await call<Made>(`/orders/${code}/photos`, "", form({ large: another, small: jpeg(5), medium: jpeg(6) }), { [TAIL_HEADER]: "0163" })).data).toEqual({ id: next });
    expect(await shown(next)).toEqual(another);
  });
});
