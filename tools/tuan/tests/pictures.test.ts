// 一次加好照片 (T132): which of a shop's goods have no picture, on whatever it sells or will, and theirs put in at once.
// Made-up shops only.
import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import type { Made, MyHome, MyOfferDoc, OfferPage, PicturesPage } from "../src/api";
import { makeCode } from "../src/engine/ids";
import { readPictured } from "../src/engine/pictures";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { JPEG_BASE64 } from "./photo";
import { offerDoc } from "./sample";

const DAY = 86_400_000;
const call = (path: string, { session = SESSION.leader, body, form }: { session?: string; body?: unknown; form?: FormData } = {}) =>
  worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, {
    method: body || form ? "POST" : "GET",
    headers: { "cf-connecting-ip": "198.51.115.40", origin: "https://changle.ca", ...(body ? { "content-type": "application/json" } : {}), ...(session ? { authorization: `Bearer ${session}` } : {}) },
    body: form ?? (body ? JSON.stringify(body) : undefined),
  }), env as unknown as Env);
const made = async <T>(path: string, body: unknown, session?: string): Promise<T> => {
  const res = await call(path, { body, session });
  expect(res.ok, `${path} ${res.status} ${await res.clone().text()}`).toBe(true);
  return res.json();
};
const seen = async (slug: string) => ((await (await call(`/my/shops/${slug}/pictures`)).json()) as PicturesPage).goods.map((good) => good.name);
const good = (name: string, more: object = {}) => ({ name, price: 1200, unit: "each", ...more });

/** A picture of the shop's, by its name; `n`: another one each time. */
async function photoOf(slug: string, n: number): Promise<string> {
  const bytes = Uint8Array.from(atob(JPEG_BASE64), (c) => c.charCodeAt(0));
  const file = () => new File([bytes, new Uint8Array([n])], "a.jpg", { type: "image/jpeg" });
  const form = new FormData();
  form.set("large", file());
  form.set("small", file());
  const res = await call(`/my/shops/${slug}/photos`, { form });
  expect(res.ok, await res.clone().text()).toBe(true);
  return ((await res.json()) as Made).id;
}

it("reads what a phone sends: each good once, each with a picture's name", () => {
  const photo = "0".repeat(32);
  expect(readPictured([{ name: "水饺", photo }, { name: "扣肉", photo }])).toEqual([{ name: "水饺", photo }, { name: "扣肉", photo }]);
  for (const bad of [null, [], {}, [{ name: "", photo }], [{ name: "水饺", photo: "x" }], [{ name: "水饺" }], [{ name: "水饺", photo }, { name: "水饺", photo }], [null], Array.from({ length: 201 }, (_, n) => ({ name: `${n}`, photo }))]) expect(readPictured(bad), JSON.stringify(bad)?.slice(0, 60)).toBeNull();
});

it("a shop's goods without a picture are on one list, and get theirs wherever they're sold; one that has one keeps it", async () => {
  const slug = `pics-${makeCode(Math.random, 6, true)}`;
  await made("/admin/shops", { slug, name: `加照片 ${slug}`, contact: "微信 pics-test", pay: "现金", members: ["leader@example.com"] }, SESSION.owner);
  const [one, two, three] = [await photoOf(slug, 1), await photoOf(slug, 2), await photoOf(slug, 3)];
  const store = (await made<Made>(`/my/shops/${slug}/store`, {})).id;
  await made(`/my/offers/${store}/doc`, { ...offerDoc(Date.now() + DAY), items: [good("水饺"), good("扣肉", { photo: one }), good("蛋糕", { variant: "六寸" }), good("蛋糕", { variant: "八寸" })], open: true });
  const group = (await made<Made>(`/my/shops/${slug}/offers`, { ...offerDoc(Date.now() + DAY), items: [good("包子"), good("水饺")] })).id;
  // its own list's first, a good with options once, one with a picture not at all; and its merchant's home says how many
  expect(await seen(slug)).toEqual(["水饺", "蛋糕", "包子"]);
  const home = async () => ((await (await call("/my")).json()) as MyHome).shops.find((shop) => shop.slug === slug)!;
  expect((await home()).bare).toBe(3);
  // (a list that's over sells nothing more)
  await env.DB.prepare("UPDATE offers SET closes_at = ? WHERE id = ?").bind(Date.now() - 1000, group).run();
  expect(await seen(slug)).toEqual(["水饺", "蛋糕"]);
  await env.DB.prepare("UPDATE offers SET closes_at = ? WHERE id = ?").bind(Date.now() + DAY, group).run();

  const before = ((await (await call(`/my/offers/${store}/doc`)).json()) as MyOfferDoc).revision;
  const left = await made<PicturesPage>(`/my/shops/${slug}/pictures`, { pictures: [{ name: "水饺", photo: two }, { name: "蛋糕", photo: three }, { name: "扣肉", photo: two }, { name: "没有这样东西", photo: two }] });
  expect(left.goods.map((one) => one.name)).toEqual(["包子"]);
  const items = async (id: string) => ((await (await call(`/offers/${id}`)).json()) as OfferPage).items.map((item) => [item.name, item.variant, item.photo]);
  // (its options share one picture, the first of them has it; what had one already keeps its own)
  expect(await items(store)).toEqual([["水饺", "", two], ["扣肉", "", one], ["蛋糕", "六寸", three], ["蛋糕", "八寸", null]]);
  expect(await items(group)).toEqual([["包子", "", null], ["水饺", "", two]]);
  expect((await home()).bare).toBe(1);
  // (an editor left open hears of it)
  expect(((await (await call(`/my/offers/${store}/doc`)).json()) as MyOfferDoc).revision).not.toBe(before);
});

it("only whoever may change what a shop sells, and only with pictures that were sent", async () => {
  const slug = `pics-${makeCode(Math.random, 6, true)}`;
  await made("/admin/shops", { slug, name: `加照片 ${slug}`, contact: "微信 pics-test", pay: "现金", members: ["leader@example.com"] }, SESSION.owner);
  const put = (body: unknown, session?: string) => call(`/my/shops/${slug}/pictures`, { body, session });
  expect((await call(`/my/shops/${slug}/pictures`, { session: "" })).status).toBe(401);
  expect((await call(`/my/shops/${slug}/pictures`, { session: SESSION.visitor })).status).toBe(403);
  expect((await put({ pictures: [{ name: "水饺", photo: "0".repeat(32) }] }, SESSION.visitor)).status).toBe(403);
  expect((await put({ pictures: [{ name: "水饺", photo: "0".repeat(32) }] })).status).toBe(400);
  expect((await put({ pictures: "all" })).status).toBe(400);
  expect((await call("/my/shops/nobody-here/pictures")).status).toBe(404);
});
