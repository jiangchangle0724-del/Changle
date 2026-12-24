// 进行中的订单在购物车里 (T113): what this phone ordered and isn't over is on the cart's page, over what isn't ordered yet;
// the cart's tab says there's some. Made-up people only.
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, fits, offerOf, order, phone, putAway, start } from "./help.ts";

test.afterEach(putAway);

const act = async (request: APIRequestContext, code: string, data: object) => expect((await request.post(`/tuan/api/my/orders/${code}`, { headers: as(SESSION.leader), data })).ok()).toBe(true);
/** Orders placed from this phone, as it remembers them, before it has seen where they stand. */
const remember = (page: Page, orders: { code: string; offerId: string }[]) =>
  page.evaluate((mine) => localStorage.setItem("tuan.orders", JSON.stringify(mine.map((one) => ({ ...one, tail: "0131", title: "本周大米团", shop: "大米团（测试）", at: Date.now() })))), orders);

test("the cart has what's under way first, two of three shown, the rest at a tap; then what isn't ordered yet; and what's handed over leaves it", async ({ browser, request }) => {
  const at = await start(request);
  const codes: string[] = [];
  for (let n = 0; n < 3; n++) codes.push((await order(request, at.id, { name: "王小美", phone: "604 555 0131" }, [["五常大米 10kg", 1000]])).order.code);
  const page = await phone(browser);
  await page.goto("/tuan/cart");
  await expect(page.locator(".me-none")).toContainText("购物车是空的。");
  await expect(page.locator(".tabbar .tabbar-dot")).toHaveCount(0);
  await remember(page, codes.map((code) => ({ code, offerId: at.id })));

  // nothing in the cart: all three, and in a line that the cart itself is empty
  await page.goto("/tuan/cart");
  const going = page.locator("section[aria-labelledby='cart-going']");
  await expect(going.locator(".mine-ticket")).toHaveCount(3);
  await expect(going.locator(".home-title")).toHaveText("进行中的订单3");
  await expect(page.locator(".cart-empty")).toContainText("购物车是空的。");
  await expect(page.locator(".me-none")).toHaveCount(0);
  await expect(page.locator(".tabbar .tabbar-dot")).toBeVisible();
  await fits(page, "the cart, with orders under way and nothing in it");

  // something in it: two of them over it, the third at a tap
  const item = (await offerOf(request, at.id)).items.find((one) => one.name.startsWith("五常大米"))!.id;
  await page.evaluate(([offer, id]) => localStorage.setItem(`tuan.cart.${offer}`, JSON.stringify({ [id]: 1000 })), [at.id, item]);
  await page.goto("/tuan/cart");
  await expect(going.locator(".mine-ticket")).toHaveCount(2);
  const inCart = page.locator("section[aria-labelledby='cart-in']");
  await expect(inCart.locator(".home-title")).toHaveText("还没下单的");
  await expect(inCart.locator(".me-cart")).toHaveCount(1);
  expect((await going.boundingBox())!.y).toBeLessThan((await inCart.boundingBox())!.y);
  // (the tab says how many goods are in it, and no dot)
  await expect(page.locator(".tabbar .tabbar-badge")).toHaveText("1");
  await expect(page.locator(".tabbar .tabbar-dot")).toHaveCount(0);
  await expect(page.locator(".tabbar").getByRole("link", { name: /^购物车\s*，里面有 1 样\s*，3 个进行中$/ })).toBeVisible();
  await fits(page, "the cart, with orders under way and something in it");
  await going.getByRole("button", { name: "全部 3 单" }).click();
  await expect(going.locator(".mine-ticket")).toHaveCount(3);

  // home has none of them; a tap on one here opens it
  await page.goto("/tuan/");
  await expect(page.locator(".home-title").first()).toBeVisible();
  await expect(page.locator(".mine-ticket")).toHaveCount(0);
  await page.goto("/tuan/cart");
  await going.locator(".mine-ticket", { hasText: codes[2] }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/o/${codes[2]}$`));
  await expect(page.locator(".page-order .ticket .code")).toHaveText(codes[2]);

  // handed over, all of them: gone from the cart, and the tab says nothing of them
  for (const code of codes) {
    await act(request, code, { do: "confirm" });
    await act(request, code, { do: "picked", on: true });
  }
  await page.goto("/tuan/cart");
  await expect(inCart.or(page.locator("section[aria-label='购物车']")).locator(".me-cart")).toHaveCount(1);
  await expect(going).toHaveCount(0);
  await expect(page.locator("#cart-in")).toHaveCount(0);
  await page.goto("/tuan/");
  await expect(page.locator(".tabbar").getByRole("link", { name: /^购物车\s*，里面有 1 样$/ })).toBeVisible();
});

test("in English, on a small phone", async ({ browser, request }) => {
  const at = await start(request);
  const { code } = (await order(request, at.id, { name: "Mia", phone: "604 555 0131" }, [["五常大米 10kg", 1000]])).order;
  const page = await phone(browser, { viewport: { width: 320, height: 640 }, locale: "en-CA" });
  await page.goto("/tuan/");
  await remember(page, [{ code, offerId: at.id }]);
  await page.goto("/tuan/cart");
  await expect(page.locator("#cart-going")).toHaveText("Orders under way");
  await expect(page.locator(".cart-empty")).toContainText("The cart is empty.");
  await expect(page.locator(".tabbar").getByRole("link", { name: /^Cart\s*, 1 under way$/ })).toBeVisible();
  await fits(page, "the cart in English at 320");
  await page.goto("/tuan/");
  await expect(page.locator(".home-wish")).toHaveText("Free, and here to help you build your dream.");
  await fits(page, "home in English at 320");
});
