// 照上次的来一份 (T187): whoever has ordered at a shop finds that order over its goods, one tap from the cart: on the shop's
// page and in its next group buy, once the last one is in their hands. What it's kept of: this phone alone. The rules
// (names, amounts, what's gone): tests/again.test.ts.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { Made, MyOfferDoc } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { offerDoc } from "../sample.ts";
import { as, DAY, fits, order, phone, putAway, start, storeOf } from "./help.ts";

test.afterEach(putAway);
const headers = as(SESSION.leader);
const strip = (page: Page) => page.locator(".last-time");
const handOver = async (request: APIRequestContext, code: string) => expect((await request.post(`/tuan/api/my/orders/${code}`, { headers, data: { do: "picked", on: true } })).ok()).toBe(true);
/** The order opened on this phone, by the number it was placed with: from here on it's this phone's. */
async function opened(page: Page, code: string, tail: string): Promise<void> {
  await page.goto(`/tuan/o/${code}`);
  await page.fill('input[name="tail"]', tail);
  await page.locator('form button[type="submit"]').click();
  await expect(page.locator(".ticket-code, .code").first()).toContainText(code);
}

test("on a shop's page: what was in it, for what it comes to now and what's gone; one tap, and it's in the cart", async ({ browser, request }) => {
  const { slug } = await start(request);
  const store = await storeOf(request, slug);
  const { order: placed } = await order(request, store, { name: "小麦", phone: "604 555 0171" }, [["五常大米", 2000], ["黄小米", 1000], ["土鸡蛋", 1000]]);
  const page = await phone(browser, { viewport: { width: 320, height: 640 } });
  await opened(page, placed.code, "0171");
  // still on its way: nothing's offered again
  await page.goto(`/tuan/s/${slug}`);
  await expect(page.locator(".shop-head")).toBeVisible();
  await expect(strip(page)).toHaveCount(0);

  await handOver(request, placed.code);
  await page.goto(`/tuan/o/${placed.code}`);
  await expect(page.getByRole("button", { name: "再来一单" })).toBeVisible();
  // …and the eggs have run out since
  const doc = (await (await request.get(`/tuan/api/my/offers/${store}/doc`, { headers })).json()) as MyOfferDoc;
  const items = doc.items.map((item) => ({ ...item, ...(item.name.startsWith("土鸡蛋") && { stock: 1000 }) }));
  expect((await request.post(`/tuan/api/my/offers/${store}/doc`, { headers, data: { ...doc.offer, items, points: doc.points, rules: doc.rules, deals: doc.deals, open: true } })).ok()).toBe(true);
  await page.goto(`/tuan/s/${slug}`);
  await expect(strip(page)).toContainText("照上次的来一份");
  await expect(strip(page).locator(".last-names")).toHaveText("五常大米 10kg ×2、黄小米 2lb");
  await expect(strip(page).locator(".last-sum")).toHaveText("$84.80");
  await expect(strip(page).locator(".hint")).toHaveText("土鸡蛋 30 枚没有了");
  await fits(page, "the last order over a shop's goods");
  const found = await new AxeBuilder({ page }).include(".last-time").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(found.violations.map((one) => one.id)).toEqual([]);

  await strip(page).click();
  await expect(strip(page)).toContainText("已加入购物车");
  await expect(strip(page)).toBeDisabled();
  await expect(page.locator(".dock")).toContainText("$84.80");
  expect(Object.values(await page.evaluate((id) => JSON.parse(localStorage.getItem(`tuan.cart.${id}`)!) as Record<string, number>, store)).sort()).toEqual([1000, 2000]);
  // with something in the cart it isn't offered over it; with the cart empty it is again
  await page.reload();
  await expect(page.locator(".dock")).toContainText("$84.80");
  await expect(strip(page)).toHaveCount(0);
  await page.evaluate((id) => localStorage.removeItem(`tuan.cart.${id}`), store);
  await page.reload();
  await expect(strip(page)).toBeVisible();
});

test("next week's group buy has last week's, and the very one it was in doesn't; an order kept from before this is asked for once", async ({ browser, request }) => {
  const { slug, id } = await start(request);
  const { order: placed } = await order(request, id, { name: "Leo", phone: "604 555 0172" }, [["五常大米", 1000], ["手切羊肉片", 1500]]);
  await handOver(request, placed.code);
  const made = await request.post(`/tuan/api/my/shops/${slug}/offers`, { headers, data: { ...offerDoc(Date.now() + 2 * DAY), title: "下周的大米团", open: true } });
  expect(made.status(), await made.text()).toBe(201);
  const next = ((await made.json()) as Made).id;
  const page = await phone(browser, { viewport: { width: 390, height: 844 }, locale: "en-CA" });
  await opened(page, placed.code, "0172");
  await page.goto(`/tuan/t/${id}`);
  await expect(page.locator(".items").first()).toBeVisible();
  await expect(strip(page)).toHaveCount(0);

  // (a phone that ordered before this was kept has only the order's code)
  await page.evaluate(() => localStorage.removeItem("tuan.last"));
  await page.goto(`/tuan/t/${next}`);
  await expect(page.locator(".items").first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("tuan.last"))).toContain(placed.code);
  await page.reload();
  await expect(strip(page)).toContainText("Same as last time");
  await expect(strip(page).locator(".last-sum")).toHaveText("about $63.49");
  await fits(page, "last week's, in this week's group buy");
  await strip(page).click();
  await expect(page.locator(".dock-total")).toHaveText("about $63.49");
  await expect(page.getByRole("button", { name: "1.5 lb · Choose a weight: " })).toHaveText("1.5 lb");
});

test("a shop with more goods than its page has at first: what isn't on it yet isn't said to be gone, and the tap brings all of it", async ({ browser, request }) => {
  const { slug } = await start(request);
  const store = await storeOf(request, slug, 60);
  const { order: placed } = await order(request, store, { name: "小麦", phone: "604 555 0173" }, [["五常大米", 1000], ["小料 58", 2000]]);
  await handOver(request, placed.code);
  const page = await phone(browser, { viewport: { width: 390, height: 844 } });
  await opened(page, placed.code, "0173");
  await page.goto(`/tuan/s/${slug}`);
  await expect(strip(page).locator(".last-names")).toHaveText("五常大米 10kg");
  await expect(strip(page).locator(".hint")).toHaveCount(0);
  await strip(page).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/t/${store}`));
  await expect(page.locator(".page")).toContainText("小料 58");
});
