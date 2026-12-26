import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext } from "@playwright/test";
import type { MyOfferDoc } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { offerDoc } from "../sample.ts";
import { as, DAY, fits, phone, putAway, shopOnly, still, storeOf, typeWho } from "./help.ts";

test.afterEach(putAway);

// T141: what's in the cart opens over the shop's own page, where it was picked; it used to be a page away, and a tap more.
const headers = as(SESSION.leader);
async function shop(request: APIRequestContext, deals: object[] = []): Promise<{ slug: string; store: string }> {
  const { slug } = await shopOnly(request);
  const store = await storeOf(request, slug);
  if (deals.length) {
    const { offer } = (await (await request.get(`/tuan/api/my/offers/${store}/doc`, { headers })).json()) as MyOfferDoc;
    const saved = await request.post(`/tuan/api/my/offers/${store}/doc`, { headers, data: { ...offerDoc(Date.now() + DAY), title: offer.title, open: true, deals } });
    expect(saved.ok(), await saved.text()).toBe(true);
  }
  return { slug, store };
}

test("the bar at the foot of a shop's page opens what's in it there: more, less, none; then checkout, and back to the shop", async ({ browser, request }) => {
  const { slug, store } = await shop(request);
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}`);
  const tile = (name: string) => page.locator(".good-cell", { hasText: name }).first();
  await tile("东北珍珠米").getByRole("button", { name: /^加/ }).click();
  await tile("土鸡蛋").getByRole("button", { name: /^加/ }).click();
  await page.locator(".dock-cart").click();
  const cart = page.getByRole("dialog", { name: "购物车" });
  await expect(cart.locator(".cart-name")).toHaveText(["东北珍珠米 15lb", "土鸡蛋 30 枚"]);
  await expect(page).toHaveURL(`/tuan/s/${slug}`);
  await fits(page, "the cart over a shop's page");
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.map(({ id, nodes }) => `${id}: ${nodes[0].html.slice(0, 120)}`)).toEqual([]);
  // one more there is one more on the page under it
  await cart.locator(".cart-line", { hasText: "东北珍珠米" }).getByRole("button", { name: /^增加/ }).click();
  await expect(cart.getByRole("link", { name: /^去结算/ })).toHaveText("去结算 · $58.50");
  await expect(tile("东北珍珠米").locator(".step-n")).toHaveText("2");
  await cart.locator(".cart-line", { hasText: "土鸡蛋" }).getByRole("button", { name: /^减少/ }).click();
  await expect(cart.locator(".cart-name")).toHaveText(["东北珍珠米 15lb"]);
  // back closes it, on the same page
  await page.goBack();
  await expect(cart).toHaveCount(0);
  await expect(page).toHaveURL(`/tuan/s/${slug}`);
  await expect(page.locator(".dock-count")).toHaveText("2 件");
  // to checkout from it, with what was picked; and back is the shop, not the cart
  await page.locator(".dock-cart").click();
  await cart.getByRole("link", { name: /^去结算/ }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/t/${store}(\\?go=checkout)?$`));
  await expect(page.locator(".page")).toContainText("东北珍珠米 15lb");
  await page.goBack();
  await expect(page).toHaveURL(`/tuan/s/${slug}`);
  await expect(page.locator(".shop-head h1")).toBeVisible();
  await expect(cart).toHaveCount(0);
});

test("emptied there, it can be put back at once; the goods that fill it up to the next 满减 go in from it", async ({ browser, request }) => {
  const { slug } = await shop(request, [{ kind: "spend", min: 5000, off: 500 }]);
  const page = await phone(browser, { viewport: { width: 320, height: 640 } });
  await page.goto(`/tuan/s/${slug}`);
  await page.locator(".good-cell", { hasText: "五常大米" }).first().getByRole("button", { name: /^加/ }).click();
  await page.locator(".dock-cart").click();
  const cart = page.getByRole("dialog", { name: "购物车" });
  await expect(cart.locator(".save-nudge")).toHaveText("再买 $12.00 减 $5.00");
  await still(page);
  await fits(page, "the cart with what fills it up, at 320 px");
  // (the nearest above what it's short of comes first)
  const first = cart.locator(".fill-good").first();
  await expect(first).toContainText("土鸡蛋 30 枚");
  await first.getByRole("button").click();
  await expect(cart.locator(".save-nudge")).toHaveText("已减 $5.00");
  await expect(cart.getByRole("link", { name: /^去结算/ })).toHaveText("去结算 · $46.50");
  // (the bar under it says the same: what's off is off its sum as well, T187)
  await expect(page.locator(".dock-total")).toHaveText("$46.50");
  await expect(page.locator(".dock-goal")).toHaveText("已减 $5");
  await cart.getByRole("button", { name: "清空" }).click();
  await expect(cart.getByText("清空了")).toBeVisible();
  await expect(cart.locator(".cart-line")).toHaveCount(0);
  await cart.getByRole("button", { name: "撤销" }).click();
  await expect(cart.locator(".cart-name")).toHaveText(["五常大米 10kg", "土鸡蛋 30 枚"]);
  await expect(page.locator(".dock-count")).toHaveText("2 件");
});

test("checkout tapped on a shop's page goes back to the shop; an order placed takes its place, on a group buy's page too", async ({ browser, request }) => {
  const { slug } = await shop(request);
  const made = await request.post(`/tuan/api/my/shops/${slug}/offers`, { headers, data: offerDoc(Date.now() + DAY) });
  expect(made.status(), await made.text()).toBe(201);
  const { id: group } = (await made.json()) as { id: string };
  const page = await phone(browser);
  const pay = async () => {
    await page.locator(".choice", { hasText: "大学区" }).click();
    await typeWho(page, "王小美", "604 555 0188");
    await page.locator('form.page button[type="submit"]').click();
    await expect(page).toHaveURL(/\/tuan\/o\/[A-Z0-9]+/);
    await expect(page.locator(".stage-title")).toHaveText("等商家确认");
  };
  await page.goto(`/tuan/s/${slug}`);
  await page.locator(".good-cell", { hasText: "东北珍珠米" }).first().getByRole("button", { name: /^加/ }).click();
  await page.locator(".dock").getByRole("link", { name: "去结算" }).click();
  await expect(page.locator("form.page")).toBeVisible();
  // its own way back, and the phone's
  await page.getByRole("button", { name: "返回" }).click();
  await expect(page).toHaveURL(`/tuan/s/${slug}`);
  await page.locator(".dock").getByRole("link", { name: "去结算" }).click();
  await pay();
  await page.goBack();
  await expect(page).toHaveURL(`/tuan/s/${slug}`);
  await expect(page.locator(".shop-head h1")).toBeVisible();
  await expect(page.locator(".dock")).toHaveCount(0);
  // a group buy's own checkout comes over its page: the order takes its place, and back is the group buy
  await page.goto(`/tuan/t/${group}`);
  await page.locator(".item", { hasText: "东北珍珠米" }).getByRole("button", { name: /^加/ }).click();
  await page.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(page.locator("form.page")).toBeVisible();
  await pay();
  await page.goBack();
  await expect(page).toHaveURL(`/tuan/t/${group}`);
  await expect(page.locator(".item")).toHaveCount(5);
  await expect(page.locator("form.page")).toHaveCount(0);
});
