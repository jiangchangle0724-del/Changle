// A phone that isn't the newest (T219, scripts/older-phone.mjs): an iPhone 7 stays at iOS 15.8, where one pattern that looks
// behind itself stops the whole script it's in, a canvas has no roundRect and no colour can be mixed on the page. Its home was
// white on white with a black half-moon over the headline, and 贴清单, 贴名单 and 收款对账 each said it couldn't connect.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
// @ts-expect-error (a script of the build's: it has no types)
import { before, unread } from "../../scripts/older-phone.mjs";
import { order, ORDER_URL, phone, putAway, shopOnly, start, typeWho } from "./help.ts";

test.afterEach(putAway);

async function older(browser: Browser, session?: string): Promise<Page> {
  const page = await phone(browser, { session, viewport: { width: 375, height: 667 } });
  page.on("pageerror", (error) => expect(error.message).not.toMatch(/regular expression|is not a function|undefined/i));
  await page.addInitScript(before);
  await page.route(/\/tuan\/assets\/[^/]+\.css/, async (route) => {
    const answer = await route.fetch();
    await route.fulfill({ response: answer, body: unread(await answer.text()) });
  });
  return page;
}
/** What's under this, if it has a ground of its own. */
const ground = (page: Page, what: string) => page.locator(what).first().evaluate((el) => getComputedStyle(el).backgroundColor);
const CLEAR = "rgba(0, 0, 0, 0)";

test("an iPhone 7 buys: every field and bar on a ground of its own, the sun amber, and an order in", async ({ browser, request }) => {
  const at = await start(request);
  const page = await older(browser);
  await page.goto("/tuan/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => [typeof AbortSignal.timeout, CSS.supports("color", "color-mix(in srgb, red, blue)")])).toEqual(["undefined", false]);
  for (const what of [".search", ".tabbar"]) expect(await ground(page, what), what).not.toBe(CLEAR);
  const sun = await page.locator(".home-sun-disc").evaluate((el) => getComputedStyle(el).fill);
  expect(sun).toMatch(/^rgba?\((?:2[0-5]\d|1\d\d), /);

  await page.goto(`/tuan/t/${at.id}`);
  await page.getByRole("button", { name: "加一份 五常大米 10kg" }).click();
  await page.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await page.locator(".choice", { hasText: "温哥华西区" }).click();
  await typeWho(page, "王小美", "604 555 0166");
  for (const what of ['input[name="name"]', ".checkout-ticket"]) expect(await ground(page, what), what).not.toBe(CLEAR);
  await page.locator('form.page button[type="submit"]').click();
  await expect(page).toHaveURL(ORDER_URL);
  await expect(page.getByText("下单成功")).toBeVisible();
});

test("an iPhone 7 runs a shop: a list and a roster pasted, the bank's notices read, a poster drawn", async ({ browser, request }) => {
  const { slug: fresh } = await shopOnly(request);
  const page = await older(browser, SESSION.leader);
  await page.goto(`/tuan/my/new/${fresh}`);
  await page.getByRole("button", { name: /群里有现成的接龙/ }).click();
  await page.locator('[name="paste"]').fill("1. 手工水饺（50个/袋）$22\n2. 红烧狮子头 4个 原价$20 特价$16\n⏰周五晚8点截单\n📍列治文自提");
  await expect(page.getByRole("dialog").getByRole("status")).toHaveText("认出 2 样");

  const { id, slug } = await start(request);
  const { order: one } = await order(request, id, { name: "李雷", phone: "604 555 0167" }, [["五常大米 10kg", 1000]]);
  await page.goto(`/tuan/my/orders?shop=${slug}`);
  await page.getByRole("button", { name: "记一单" }).click();
  await page.getByRole("button", { name: "有接龙？整段贴进来" }).click();
  await page.getByLabel("接龙", { exact: true }).fill("1. 王小美 大米2\n2. 张姐 大米1");
  await page.getByRole("button", { name: "看看谁要什么" }).click();
  await expect(page.locator(".chain-row")).toHaveCount(2);

  await page.goto(`/tuan/my/s/${slug}/pay`);
  await page.fill('textarea[name="paste"]', `INTERAC e-Transfer: You've received $38.00 from LEI LI and it has been automatically deposited.\nMessage:\n${one.code}`);
  await page.getByRole("button", { name: "对一对" }).click();
  await expect(page.locator(".pay-row-sure, .pay-row")).toHaveCount(1);

  await page.goto(`/tuan/my/shop?shop=${slug}`);
  await page.getByRole("button", { name: "店铺海报" }).click();
  await expect(page.getByRole("dialog", { name: "分享海报" }).locator(".poster-img")).toBeVisible({ timeout: 15_000 });
});
