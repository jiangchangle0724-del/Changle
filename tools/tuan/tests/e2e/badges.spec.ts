import { expect, test, type APIRequestContext } from "@playwright/test";
import type { Made, OfferPage, OrderPage, PermitCheck } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { offerDoc } from "../sample.ts";
import { as, DAY, phone, putAway, word } from "./help.ts";

test.afterEach(putAway);

// 勋章 (T75): a shop's health permit (registered, then checked by the site's owner) on its page and its card
// on home, its badges on its page and its own people's home, and a buyer's badges on 我的, a new one cheered
// once. Made-up data only.

// (orders here come from a network of their own: the day's cap per network is shared by the whole run)
const NET = { "cf-connecting-ip": "198.51.100.75" };

/** A shop of its own name with a group buy in it, its health permit registered and vouched for. */
async function permitted(request: APIRequestContext): Promise<{ id: string; slug: string; name: string }> {
  const slug = `badge-${word()}`;
  const name = `勋章小店 ${slug.slice(6)}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name, contact: "微信 badge-test", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const saved = await request.post(`/tuan/api/my/shops/${slug}`, { headers: as(SESSION.leader), data: { name, kind: "kitchen", permits: ["health", "foodsafe"], permit: "VCH 24680", vouch: true } });
  expect(saved.status(), await saved.text()).toBe(200);
  const offer = await request.post(`/tuan/api/my/shops/${slug}/offers`, { headers: as(SESSION.leader), data: offerDoc(Date.now() + DAY) });
  expect(offer.status(), await offer.text()).toBe(201);
  return { id: ((await offer.json()) as Made).id, slug, name };
}

/** An order placed and handed over. */
async function handed(request: APIRequestContext, id: string, who = { name: "王阿姨", phone: "604-555-0175" }): Promise<OrderPage> {
  const offer = (await (await request.get(`/tuan/api/offers/${id}`)).json()) as OfferPage;
  const sent = await request.post(`/tuan/api/offers/${id}/orders`, { headers: NET, data: { key: `${word()}${word()}${word()}`, ...who, how: "pickup", pickupId: offer.points[0].id, lines: [{ itemId: offer.items[0].id, qty: 1000 }] } });
  expect(sent.status(), await sent.text()).toBe(201);
  const placed = (await sent.json()) as OrderPage;
  const moved = await request.post(`/tuan/api/my/orders/${placed.order.code}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } });
  expect(moved.status(), await moved.text()).toBe(200);
  return placed;
}

test("a shop's page wears its health permit and badges; the site's owner checks the permit, and its page and its card in 商家 say so", async ({ browser, request }) => {
  const { id, slug, name } = await permitted(request);
  await handed(request, id);

  const buyer = await phone(browser);
  await buyer.goto(`/tuan/s/${slug}`);
  const chips = buyer.locator(".shop-chips");
  const mark = chips.locator(".shop-chip").first();
  const sheet = buyer.getByRole("dialog");
  await expect(mark).toHaveText("卫生许可");
  await mark.click();
  await expect(sheet).toContainText("已登记卫生许可");
  await expect(sheet).toContainText("温村好物还没有核实");
  await expect(sheet).toContainText("VCH 24680");
  await sheet.getByRole("button", { name: "关闭" }).click();
  await expect(sheet).toHaveCount(0);
  await chips.getByRole("button", { name: "1 枚勋章" }).click();
  await expect(sheet.locator(".badge-name")).toHaveText(["第一单"]);
  await sheet.getByRole("button", { name: "关闭" }).click();
  await expect(sheet).toHaveCount(0);

  // the owner checks the number against the records, and marks it
  const owner = await phone(browser, { session: SESSION.owner });
  await owner.goto("/tuan/my/owner");
  const checks = owner.locator(".permit-checks");
  await checks.locator("summary").click();
  const row = checks.locator(".permit-row", { hasText: name });
  await expect(row).toContainText("VCH 24680");
  await row.getByRole("button", { name: "核实" }).click();
  await expect(row.locator(".chip-good")).toHaveText("已核实");
  await expect(row.getByRole("button", { name: "撤销核实" })).toBeVisible();
  const listed = ((await (await request.get("/tuan/api/owner/permits", { headers: as(SESSION.owner) })).json()) as { shops: PermitCheck[] }).shops;
  expect(listed.find((one) => one.slug === slug)?.checked).toBe(true);

  await buyer.reload();
  await expect(mark).toHaveText("卫生已核实");
  await mark.click();
  await expect(sheet.locator(".fact .hint")).toContainText("卫生许可已由温村好物核实");
  await buyer.goto("/tuan/shops");
  const card = buyer.locator(`a.store[href="/tuan/s/${slug}"]`);
  await expect(card.locator(".store-health")).toHaveText("卫生已核实");
  await expect(card.getByRole("img", { name: "2 枚勋章" })).toBeVisible();
});

test("我的: a buyer's badges with the way to each, and a new one cheered once", async ({ browser, request }) => {
  const { id } = await permitted(request);
  // (a number no other test orders with)
  const number = `250-555-${String(1000 + Math.floor(Math.random() * 8999)).slice(-4)}`;
  const placed = await handed(request, id, { name: "林小姐", phone: number });
  const page = await phone(browser);
  await page.addInitScript(
    ({ code, tail, offerId }) => {
      // (a person's phone, not a script's: it cheers)
      Object.defineProperty(navigator, "webdriver", { get: () => false });
      if (!localStorage.getItem("tuan.orders")) localStorage.setItem("tuan.orders", JSON.stringify([{ code, tail, offerId, title: "", shop: "", at: Date.now() }]));
    },
    { code: placed.order.code, tail: number.slice(-4), offerId: id },
  );
  await page.goto("/tuan/me");
  const cheer = page.getByRole("dialog");
  await expect(cheer).toContainText("新勋章！");
  await expect(cheer.locator(".badge-cheer-big")).toHaveText("第一单");
  await cheer.getByRole("button", { name: "太棒了" }).click();
  await expect(cheer).toHaveCount(0);

  const wall = page.locator(".badge-wall");
  await expect(page.locator("#me-badges")).toContainText("我的勋章");
  await expect(wall.locator(".badge-cell")).toHaveCount(6);
  await wall.locator(".badge-cell", { hasText: "第一单" }).click();
  const detail = page.getByRole("dialog");
  await expect(detail).toContainText("下一枚：5 单");
  await expect(detail).toContainText("1 / 5");
  await detail.getByRole("button", { name: "关闭" }).click();

  // seen: not cheered again
  await page.reload();
  await expect(wall.locator(".badge-cell")).toHaveCount(6);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the merchant's home: its badges, and the wall of them all with the way to each", async ({ browser, request }) => {
  const { id, name } = await permitted(request);
  await handed(request, id);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto("/tuan/my/shop");
  await expect(page.locator(".wb-card-name")).toHaveText(name);
  const chip = page.locator(".badge-chip");
  await expect(chip).toContainText("店铺勋章");
  await expect(chip).toContainText("2/8");
  await chip.click();
  const wall = page.getByRole("dialog");
  await expect(wall.locator(".badge-cell")).toHaveCount(8);
  await expect(wall.locator(".badge-cell", { hasText: "已登记卫生许可" })).toBeVisible();
  await wall.locator(".badge-cell", { hasText: "销售额" }).click();
  const detail = page.getByRole("dialog").last();
  await expect(detail).toContainText("下一枚：卖出 $1,000");
  await expect(detail).toContainText("$38 / $1,000");
  await expect(detail).toContainText("不含税和小费");
});

test("the merchant's home cheers a badge newly earned, on a phone that saw the shop before (the first look only notes)", async ({ browser, request }) => {
  const { slug, name } = await permitted(request);
  const page = await phone(browser, { session: SESSION.leader });
  // (a person's phone, not a script's: it cheers)
  await page.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
  await page.goto("/tuan/my");
  await expect(page.locator(".wb-name")).toHaveText(name);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // the site's owner checks its permit
  const owner = { headers: as(SESSION.owner) };
  const listed = ((await (await request.get("/tuan/api/owner/permits", owner)).json()) as { shops: PermitCheck[] }).shops.find((one) => one.slug === slug)!;
  const checked = await request.post(`/tuan/api/owner/permits/${slug}`, { ...owner, data: { checked: true, at: listed.at } });
  expect(checked.status(), await checked.text()).toBe(200);

  await page.reload();
  const cheer = page.getByRole("dialog");
  await expect(cheer.locator(".badge-cheer-big")).toHaveText("卫生许可 · 已核实");
  await expect(cheer).toContainText(`${name} 拿到了新勋章`);
  await cheer.getByRole("button", { name: "看全部勋章" }).click();
  await expect(page.getByRole("dialog").locator(".badge-cell")).toHaveCount(8);
  await expect(page.getByRole("dialog").locator(".badge-cell", { hasText: "卫生许可 · 已核实" })).toBeVisible();
  // seen: not cheered again
  await page.reload();
  await expect(page.locator(".wb-name")).toHaveText(name);
  await page.locator(".tabbar-tab", { hasText: "店铺" }).click();
  await expect(page.locator(".badge-chip")).toContainText("1/8");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
