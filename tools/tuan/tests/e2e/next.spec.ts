// 一家接一家 (T131): goods of several shops in the cart make an order each. One placed, its page leads to the next one's
// checkout, where what was typed is there already; the last one's page has those before it, as each is to be paid.
// Made-up shops only.
import { expect, test } from "@playwright/test";
import { fits, ORDER_URL, phone, putAway, shopOf, still, word } from "./help.ts";

test.afterEach(putAway);
const NET = { "cf-connecting-ip": "198.51.100.96" };
/** One place to pick up: nothing to choose at checkout. */
const HERE = { points: [{ name: "本拿比 · Metrotown", address: "", hours: "周六 2–5pm" }], rules: [] };

for (const viewport of [{ width: 320, height: 640 }, { width: 390, height: 844 }])
  test(`three shops' goods, one order after the other, at ${viewport.width}`, async ({ browser, request }) => {
    const w = word();
    const shops = [];
    for (const name of [`甲油 ${w}`, `发圈 ${w}`, `香皂 ${w}`]) shops.push(await shopOf(request, "salon", [name], {}, HERE));
    const page = await phone(browser, { viewport, extraHTTPHeaders: NET });
    await page.goto("/tuan/?kind=salon");
    for (const name of ["甲油", "发圈", "香皂"]) await page.locator(".home-all .good-cell", { hasText: `${name} ${w}` }).getByRole("button", { name: `加一份 ${name} ${w}` }).click();
    await page.locator(".tabbar").getByRole("link", { name: /^购物车/ }).click();
    await expect(page.locator(".me-cart")).toHaveCount(3);
    await expect(page.locator(".me-head")).toContainText("分开下单，分别付给各家。");
    await fits(page, "the cart, three shops'");
    await page.locator(".me-cart", { hasText: shops[0].name }).getByRole("link", { name: "去结算" }).click();
    await page.fill('input[name="name"]', "林小姐");
    await page.fill('input[name="phone"]', "604 555 0142");
    const order = page.locator('form.page button[type="submit"]');
    const next = page.locator(".dock").getByRole("link", { name: "接着下单" });
    const before = page.getByRole("region", { name: /^这次一共/ });
    const placed: string[] = [];
    for (const left of [2, 1, 0]) {
      await order.click();
      await expect(page).toHaveURL(ORDER_URL);
      await expect(page.locator(".placed")).toBeVisible();
      placed.push(new URL(page.url()).pathname);
      if (left) {
        await expect(page.locator(".dock")).toContainText(`还有 ${left} 单没下`);
        await expect(page.locator(".dock")).toContainText("$12.00");
      }
      if (placed.length > 1) {
        await expect(before).toContainText(`这次一共 ${placed.length} 单`);
        await expect(before.getByRole("link")).toHaveCount(placed.length - 1);
      } else await expect(before).toHaveCount(0);
      await fits(page, `an order placed, ${left} to go`);
      if (!left) break;
      await next.click();
      // (who it's for is there already: straight to the button)
      await expect(page.locator("form.page")).toContainText("林小姐");
      await expect(page.locator('input[name="name"]')).toHaveCount(0);
      await still(page);
    }
    // nothing left to order: no bar; the ones before are a tap away, as they are
    await expect(page.locator(".dock")).toHaveCount(0);
    await before.getByRole("link").last().click();
    await expect(page).toHaveURL(placed[0]);
    await expect(page.locator(".placed")).toHaveCount(0);
    await expect(before).toHaveCount(0);
    // looked at again later, an order says nothing of the others
    await page.goto(placed[2]);
    await expect(page.locator(".receipt-head")).toBeVisible();
    await expect(before).toHaveCount(0);
  });

test("one shop's goods: nothing about others; a cart that can't be ordered any more isn't offered", async ({ browser, request }) => {
  const w = word();
  const one = await shopOf(request, "salon", [`甲油 ${w}`], {}, HERE);
  const page = await phone(browser, { viewport: { width: 390, height: 844 }, extraHTTPHeaders: NET });
  await page.goto("/tuan/?kind=salon");
  await page.locator(".home-all .good-cell", { hasText: `甲油 ${w}` }).getByRole("button", { name: `加一份 甲油 ${w}` }).click();
  // (one that's gone since: its shop took it down)
  await page.evaluate(() => localStorage.setItem("tuan.cart.gonegone", JSON.stringify({ i1: 1000 })));
  await page.goto(`/tuan/t/${one.id}?go=checkout`);
  await expect(page.locator("form.page")).toBeVisible();
  await page.fill('input[name="name"]', "林小姐");
  await page.fill('input[name="phone"]', "604 555 0142");
  await page.locator('form.page button[type="submit"]').click();
  await expect(page).toHaveURL(ORDER_URL);
  await expect(page.locator(".placed")).toBeVisible();
  await still(page);
  await expect(page.locator(".dock")).toHaveCount(0);
  await expect(page.getByRole("region", { name: /^这次一共/ })).toHaveCount(0);
});
